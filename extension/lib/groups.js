import { priceLevel } from "./engine.js";
import { bestPage } from "./items.js";
import { kindOf } from "./match/kinds.js";
import { isStuck, problemsOf } from "./problems.js";
import { GROUPS, siteFor } from "./sites.js";
import { groupBy, plain } from "./text.js";

// Pure rules to keep long lists readable: search and grouping.

/** True when every word of the query is somewhere in the texts, ignoring accents. */
export function matches(query, ...texts) {
  const all = plain(texts.join(" "));
  return plain(query).split(/\s+/).every((word) => all.includes(word));
}

/** What deserves a look comes first; what did not move comes last. */
const STATUSES = ["reached", "record", "down", "up", "problem", "same"];

function statusOf(watch, paused, now) {
  if (isStuck(watch, problemsOf(watch, paused, now))) return "problem";
  return watch.targetMet ? "reached" : priceLevel(watch, now);
}

const collect = (list, keyOf) => [...groupBy(list, keyOf)].map(([key, items]) => ({ key, items }));

const inOrder = (order) => (a, b) => order.indexOf(a.key) - order.indexOf(b.key);
/** The type of a shop, among those of products. A site that sells anything, homes too, is second-hand. */
export const typeOf = (site) => (site.goods ? "resale" : site.group ?? "other");

const TYPE_OF_KIND = { toys: "lego", ads: "resale" };
/** The type of a product: a LEGO set is one wherever it is sold. When we can't tell, it is the type of the shop. */
export function itemType(item) {
  const kind = kindOf(bestPage(item.offers ?? [item]));
  const type = TYPE_OF_KIND[kind] ?? kind;
  return GROUPS[type] ? type : typeOf(siteFor(item.url));
}

/** Splits items by "status", "shop" or "type". Items keep their order inside a group. */
export function groupWatches(watches, by, paused, now) {
  if (by === "status") return collect(watches, (w) => statusOf(w, paused, now)).sort(inOrder(STATUSES));
  if (by === "type") return collect(watches, (w) => w.type ?? itemType(w)).sort(inOrder(Object.keys(GROUPS)));
  return collect(watches, (w) => siteFor(w.url).domain).sort((a, b) => b.items.length - a.items.length || a.key.localeCompare(b.key));
}

export const groupSites = (sites) => collect(sites, typeOf).sort(inOrder(Object.keys(GROUPS)));

/** The shops you follow something in, busiest first. */
export const followedSites = (watches) =>
  groupWatches(watches, "shop").map(({ items }) => ({ site: siteFor(items[0].url), count: items.length })).filter(({ site }) => !site.refuses);
