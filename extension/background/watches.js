import { applyProduct, clearlyLower } from "../lib/engine.js";
import { money } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { canBuy, itemKey, join, offersOf, TRAITS, twinOf } from "../lib/items.js";
import { minutesFor, paceOf, periodFor } from "../lib/paces.js";
import { siteFor } from "../lib/sites.js";
import { load } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";

// What we follow: each page is a "watch", and those of the same product are one item.

export const RULES = 3; // add one when the search learns something new, so every item is read and looked for again

export const byUrl = (watches, url) => Object.values(watches).find((w) => w.url === url);
/** A page with the others of its item: together they say better what it is. */
const itemIn = (watches, watch) => ({ ...watch, offers: [...new Set([...offersOf(watches, itemKey(watch)), watch])] });
export const nextCheckOf = (watches, watch, settings, from = Date.now()) => from + minutesFor(itemIn(watches, watch), settings) * MINUTE;

export function newWatch(url, reading, more = {}) {
  return {
    id: crypto.randomUUID(), kind: "product", used: !!(siteFor(url).ad || reading.home), url, title: reading.title.slice(0, 200),
    target: null, history: [], createdAt: Date.now(), ...more,
  };
}

/** Puts what was read in the watch, and says what is worth telling. */
export async function applyReading(watch, reading, watches = {}) {
  const now = Date.now();
  // Prices in another currency can't be compared.
  const others = offersOf(watches, itemKey(watch)).filter((w) => w.id !== watch.id && w.currency === reading.currency);
  const settings = await load("settings", {});
  const events = applyProduct(watch, reading, now, others, periodFor(paceOf(itemIn(watches, watch)), settings));
  watch.name = reading.title;
  for (const key of TRAITS) watch[key] = reading[key] ?? watch[key];
  if (reading.fare) watch.fare = reading.fare;
  if (reading.fuel) watch.fuel = reading.fuel;
  if (reading.photo) watch.photo = reading.photo;
  const nextCheck = nextCheckOf(watches, watch, settings, now);
  Object.assign(watch, { rules: RULES, lastChecked: now, nextCheck, failures: 0, retries: 0, error: null });
  return events;
}

/** Once per shop page: joins it with the same product in a shop you already follow. */
export function pair(watches, watch) {
  if (watch.kind !== "product" || watch.paired) return;
  watch.paired = true;
  const twin = twinOf(watches, watch);
  if (!twin) return;
  // The one you followed first keeps its name.
  if (twin.createdAt <= watch.createdAt) join(watches, twin, watch);
  else join(watches, watch, twin);
}

/** Adds a shop to the item of `watch`, and tells you if it is cheaper there. */
export async function addShop(watches, watch, { url, reading }) {
  const existing = byUrl(watches, url);
  if (existing) {
    join(watches, watch, existing);
    return [];
  }
  const before = offersOf(watches, itemKey(watch)).filter(canBuy);
  const best = before.length ? Math.min(...before.map((o) => o.price)) : null;
  watch.item = itemKey(watch);
  const added = newWatch(url, reading, { item: watch.item, title: watch.title, target: watch.target, paired: true });
  const events = await applyReading(added, reading, watches);
  watches[added.id] = added;
  if (!events.length && added.available && best != null && clearlyLower(added.price, best)) {
    const text = t("evCheaperText", { title: added.title, site: siteFor(url).name, price: money(added.price, added.currency), before: money(best, added.currency) });
    events.push({ title: t("evCheaper"), text, url });
  }
  return events;
}
