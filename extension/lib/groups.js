import { priceLevel } from "./engine.js";
import { GROUPS, siteFor } from "./sites.js";

// Pure rules to keep long lists readable: search and grouping.

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** True when every word of the query is somewhere in the texts, ignoring accents. */
export function matches(query, ...texts) {
  const all = plain(texts.join(" "));
  return plain(query).split(/\s+/).every((word) => all.includes(word));
}

/** What deserves a look comes first; what did not move comes last. */
export const STATUSES = ["reached", "record", "down", "up", "problem", "same"];

export function statusOf(watch, paused, now) {
  if (watch.error || paused[siteFor(watch.url).domain] > now) return "problem";
  return watch.targetMet ? "reached" : priceLevel(watch, now);
}

function collect(list, keyOf) {
  const groups = new Map();
  for (const entry of list) {
    const key = keyOf(entry);
    if (!groups.has(key)) groups.set(key, { key, items: [] });
    groups.get(key).items.push(entry);
  }
  return [...groups.values()];
}

const inOrder = (order) => (a, b) => order.indexOf(a.key) - order.indexOf(b.key);
/** The type of a shop, among those of products. A site that sells anything, homes too, is second-hand. */
export const typeOf = (site) => (site.goods ? "resale" : site.group ?? "other");

/** Splits items by "status", "shop" or "type". Items keep their order inside a group. */
export function groupWatches(watches, by, paused, now) {
  if (by === "status") return collect(watches, (w) => statusOf(w, paused, now)).sort(inOrder(STATUSES));
  if (by === "type") return collect(watches, (w) => typeOf(siteFor(w.url))).sort(inOrder(Object.keys(GROUPS)));
  return collect(watches, (w) => siteFor(w.url).domain).sort((a, b) => b.items.length - a.items.length || a.key.localeCompare(b.key));
}

export const groupSites = (sites) => collect(sites, typeOf).sort(inOrder(Object.keys(GROUPS)));

/** The shops you follow something in, busiest first. */
export const followedSites = (watches) =>
  groupWatches(watches, "shop").map(({ items }) => ({ site: siteFor(items[0].url), count: items.length }));
