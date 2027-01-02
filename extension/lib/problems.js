import { errorText } from "./errors.js";
import { dateTime } from "./format.js";
import { t } from "./i18n.js";
import { canCheck } from "./items.js";
import { pausedUntil } from "./pauses.js";
import { siteFor } from "./sites.js";

// What is wrong with a page we follow, and when it is tried again.

/** Minutes to wait after an error that usually goes away by itself. After these, it waits for its usual check. */
const RETRIES = [15, 60];
const PASSING = ["errUnreachable", "errServer", "errIgnavUnreachable", "errFuelAnswer", "errOtherCurrency"];

/** A site that is down or slow, and not a page that is gone. It gets an error as it is saved (see errors.js). */
export const isPassing = (error) => PASSING.includes(error?.key) || (error?.key === "errStatus" && (error.params.status >= 500 || error.params.status === 408));

/** Minutes until a page that failed is tried again, or null to wait for its usual check. */
export const retryIn = (error, retries = 0) => (isPassing(error) && RETRIES[retries]) || null;

/**
 * Null when the page is fine, or can't be checked at all. `next` is when it is tried again, if that is ahead.
 * `waiting` is an error that will most likely be gone by then.
 */
export function problemOf(page, paused, now = Date.now()) {
  if (!canCheck(page)) return null;
  const pause = pausedUntil(paused, page.url);
  if (pause > now) return { page, error: page.error ?? null, pause, next: pause, waiting: false };
  if (!page.error) return null;
  return { page, error: page.error, pause: null, next: page.nextCheck > now ? page.nextCheck : null, waiting: page.retries > 0 };
}

export const problemsOf = (item, paused, now) => (item.offers ?? [item]).map((page) => problemOf(page, paused, now)).filter(Boolean);

/** When no shop of the item can be read: then its price is an old one. */
export const isStuck = (item, problems) => problems.length > 0 && problems.length === (item.offers ?? [item]).filter(canCheck).length;

/** What happened. */
const problemText = ({ error }) => (error ? errorText(error) : t("refusedBefore"));

/** What happened, and what comes next: "Could not reach the site. Next try: 3 Jan, 16:05". */
export const problemStory = (problem) =>
  [problemText(problem), problem.pause ? t("pausedUntil", { date: dateTime(problem.pause) }) : problem.next && t("nextTry", { date: dateTime(problem.next) })]
    .filter(Boolean).join(" ");

/** One line for an item: the shop and what happened there, or how many shops failed. */
export function problemsLine(item, problems) {
  if (problems.length > 1) return t("shopsFailed", { n: problems.length });
  const text = problemText(problems[0]);
  return item.offers?.length > 1 ? `${siteFor(problems[0].page.url).name}: ${text}` : text;
}
