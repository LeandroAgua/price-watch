import { AppError, BlockedError, storeError } from "../lib/errors.js";
import { t } from "../lib/i18n.js";
import { itemKey, offersOf } from "../lib/items.js";
import { isPaused, PAUSE } from "../lib/pauses.js";
import { retryIn } from "../lib/problems.js";
import { siteFor } from "../lib/sites.js";
import { load, save } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { readUrl } from "../lib/web/fetcher.js";
import { checkOnline, isOffline } from "../lib/web/online.js";
import { addAlerts, sendPending } from "./alerts.js";
import { askFlight } from "./flights.js";
import { exclusive } from "./store.js";
import { applyReading, nextCheckOf, pair } from "./watches.js";

// Reading again the pages you follow.

const FAILURES_BEFORE_ALERT = 3;

async function readAgain({ url, flight, price, currency }) {
  const reading = flight ? await askFlight(flight) : await readUrl(url);
  // Some sites now and then answer with the page for another country.
  if (price != null && reading.currency !== currency) throw new AppError("errOtherCurrency");
  return reading;
}

async function noteReading(watches, watch, reading) {
  const events = await applyReading(watch, reading, watches);
  pair(watches, watch);
  const { [siteFor(watch.url).domain]: pause, ...others } = await load("paused", {});
  if (pause) await save({ paused: others }); // it answers again
  return events;
}

async function noteFailure(watches, watch, error, asked) {
  const { url } = watch;
  const site = siteFor(url);
  watch.error = storeError(error);
  const usual = nextCheckOf(watches, watch, await load("settings", {}));
  const soon = retryIn(watch.error, watch.retries);
  if (soon) { // it does not count as a failure until these are over
    watch.retries = (watch.retries ?? 0) + 1;
    watch.nextCheck = Math.min(usual, Date.now() + soon * MINUTE);
    return [];
  }
  watch.retries = 0;
  watch.failures = asked ? Math.max(watch.failures ?? 0, 1) : (watch.failures ?? 0) + 1;
  watch.nextCheck = usual;
  if (error instanceof BlockedError) {
    const paused = await load("paused", {});
    const isKnown = isPaused(paused, url);
    await save({ paused: { ...paused, [site.domain]: Date.now() + PAUSE } });
    if (asked || isKnown) return [];
    return [{ priority: "low", title: t("evBlocked", { site: site.name }), text: t("evBlockedText", { error: error.message }), url }];
  }
  if (asked || watch.failures !== FAILURES_BEFORE_ALERT) return [];
  return [{ priority: "low", title: t("evFailing"), text: t("evFailingText", { title: watch.title, site: site.name, error: error.message, n: FAILURES_BEFORE_ALERT }), url }];
}

/** Reads one page again. `asked` when it was your click: you see the errors on the page, so there is no alert. */
export async function checkWatch(id, asked = false) {
  const saved = (await load("watches", {}))[id];
  if (!saved) return;
  let reading;
  let error;
  try {
    reading = await readAgain(saved);
  } catch (e) {
    if (isOffline()) throw e; // you turned it off, or have no internet: the site did not fail
    error = e;
  }
  await exclusive(async () => {
    const watches = await load("watches", {});
    const watch = watches[id];
    if (watch?.url !== saved.url) return; // removed, or a flight moved to another time, while we were reading
    const events = reading ? await noteReading(watches, watch, reading) : await noteFailure(watches, watch, error, asked);
    await save({ watches });
    await addAlerts(events);
  });
  if (error) throw error;
}

/** Checks an item in every shop that allows it, because you asked. Fails only if all of them do. */
export async function check({ id }) {
  checkOnline();
  const watches = await load("watches", {});
  if (!watches[id]) throw new AppError("errNotTracked");
  const offers = offersOf(watches, itemKey(watches[id])).filter((o) => !siteFor(o.url).refuses);
  const results = await Promise.allSettled(offers.map((o) => checkWatch(o.id, true)));
  sendPending();
  if (results.length && results.every((r) => r.status === "rejected")) throw results[0].reason;
}
