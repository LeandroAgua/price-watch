import { FARE_VERSION } from "../lib/flights/service.js";
import { bestPage, canCheck, tabOf, toItems, withoutSearches } from "../lib/items.js";
import { kindOf } from "../lib/match/kinds.js";
import { isPaused } from "../lib/pauses.js";
import { isActiveHour, PAUSE_BETWEEN_REQUESTS_MS, siteFor } from "../lib/sites.js";
import { load, save } from "../lib/storage.js";
import { MINUTE, sleep } from "../lib/time.js";
import { sendPending } from "./alerts.js";
import { checksLeft, loadChecksLeft, runChecks } from "./check-many.js";
import { checkWatch } from "./checks.js";
import { findShops } from "./same-product.js";
import { runSearches } from "./searches.js";
import { exclusive } from "./store.js";

// What happens every minute.

const WORK_TIME = 3 * MINUTE; // Chrome stops long jobs; the rest runs next minute

/** A flight saved by an older version has no options or no purchase links, so it is checked once right away. */
const isOldFlight = (w) => !!w.fare && w.fare.v !== FARE_VERSION && !w.error;

let checking = false;

async function checkDue(deadline) {
  const due = Object.values(await load("watches", {}))
    .filter((w) => (w.nextCheck <= Date.now() || isOldFlight(w)) && canCheck(w) && isActiveHour(siteFor(w.url), new Date()))
    .sort((a, b) => a.nextCheck - b.nextCheck);
  for (const watch of due) {
    if (Date.now() > deadline || checksLeft()) break;
    if (isPaused(await load("paused", {}), watch.url)) continue;
    await checkWatch(watch.id).catch(() => {}); // the error is saved on the watch
    await sleep(PAUSE_BETWEEN_REQUESTS_MS);
  }
}

async function runDue() {
  if (checking) return;
  checking = true;
  const deadline = Date.now() + WORK_TIME;
  try {
    await checkDue(deadline);
  } finally {
    checking = false;
  }
  await runSearches(deadline);
  await sendPending();
  await findShops(deadline);
  await sendPending();
}

/** What you asked for comes first. */
export const tick = async () => ((await loadChecksLeft()) ? runChecks() : runDue());

const isBefore = (version, other) => !!version && version.localeCompare(other, "en", { numeric: true }) < 0;

/** Brings what an older version saved up to date. */
export const upgrade = ({ previousVersion } = {}) =>
  exclusive(async () => {
    const stored = await chrome.storage.local.get(null);
    const watches = withoutSearches(stored.watches ?? {});
    // Homes and cars from before version 1.25 have no photo, so they are read again soon.
    for (const watch of Object.values(watches)) if (!watch.photo && ["homes", "cars"].includes(tabOf(watch))) watch.nextCheck = 0;
    const finds = stored.finds ?? {};
    if (isBefore(previousVersion, "1.36.0")) { // the first with Steam and GOG, so games are looked for again
      for (const { key, offers } of toItems(Object.values(watches))) if (finds[key] && kindOf(bestPage(offers)) === "games") finds[key].at = 0;
    }
    await save({ watches, finds });
    await chrome.storage.local.remove(Object.keys(stored).filter((key) => key.startsWith("items:")));
  });
