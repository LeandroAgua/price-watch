import { BlockedError } from "../lib/errors.js";
import { canCheck, tabOf } from "../lib/items.js";
import { siteFor } from "../lib/sites.js";
import { load } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { checkOnline, isOffline } from "../lib/web/online.js";
import { sendPending } from "./alerts.js";
import { checkWatch } from "./checks.js";
import { politely } from "./pace.js";

// The pages you asked to check now. The list is kept for the session, because
// Chrome can stop this script half way: the next minute goes on with what is left.

const CHECK_TIME = 3 * MINUTE;
const SITES_AT_ONCE = 6;

let checks = null; // ids: { left, all }, where `all` also has those already done
let lines = 0; // how many are working
let deadline = 0;
const domains = new Map(); // the site of each page to check
const busy = new Set(); // the sites being read now

const loadChecks = async () => (checks ??= (await chrome.storage.session.get("checks")).checks ?? { left: [], all: [] });

async function keepChecks(left, all = checks.all) {
  checks = { left, all };
  await chrome.storage.session.set({ checks });
}

/** What you asked for that is still to check. */
export const checksLeft = () => checks?.left.length ?? 0;

export async function loadChecksLeft() {
  await loadChecks();
  return checksLeft();
}

/** Reads one page. True when its site refused us. */
async function checkOne(id, domain) {
  await politely(domain);
  if (!checks.left.includes(id)) return false;
  return checkWatch(id, true).then(() => false, (error) => error instanceof BlockedError); // the error is saved on the watch
}

/** Checks one page after the other, from any site that no other line is reading. */
async function checkLine() {
  lines += 1;
  try {
    while (Date.now() < deadline && !isOffline()) {
      const id = checks.left.find((one) => !busy.has(domains.get(one)));
      if (!id) return;
      const domain = domains.get(id);
      busy.add(domain);
      try {
        const refused = !!domain && (await checkOne(id, domain));
        if (isOffline()) return; // the rest is checked when you are back
        // A site that refuses is not asked again for its other pages.
        await keepChecks(checks.left.filter((one) => one !== id && !(refused && domains.get(one) === domain)));
      } finally {
        busy.delete(domain);
      }
    }
  } finally {
    lines -= 1;
  }
}

/** Several sites at the same time, but one page at a time in each. Can be called again when there is more to check. */
export async function runChecks() {
  await loadChecks();
  const watches = await load("watches", {});
  for (const id of checks.left) domains.set(id, watches[id] && siteFor(watches[id].url).domain);
  if (!lines) deadline = Date.now() + CHECK_TIME;
  await Promise.all(Array.from({ length: SITES_AT_ONCE - lines }, checkLine));
  if (!lines) await sendPending();
}

/** Checks all these pages now, even in sites that are paused. The page follows `checks` to show how it goes. */
export async function checkMany({ ids }) {
  checkOnline();
  const watches = await load("watches", {});
  await loadChecks();
  const asked = ids.filter((id) => watches[id] && canCheck(watches[id]) && !checks.left.includes(id));
  // Each tab shows how its own goes, so what an earlier check of these tabs left behind goes away.
  const tabs = new Set(asked.map((id) => tabOf(watches[id])));
  const others = checks.all.filter((id) => checks.left.includes(id) || (watches[id] && !tabs.has(tabOf(watches[id]))));
  await keepChecks([...checks.left, ...asked], [...others, ...asked]);
  runChecks();
}

/** Leaves out the ones not checked yet. */
export async function stopChecks({ ids }) {
  await loadChecks();
  const others = (list) => list.filter((id) => !ids.includes(id));
  await keepChecks(others(checks.left), others(checks.all));
}

/** Leaves out all of them, when you go offline. */
export async function stopAllChecks() {
  await loadChecks();
  await keepChecks([], []);
}
