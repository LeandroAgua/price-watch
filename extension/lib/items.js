import { lowest } from "./engine.js";
import { codesOf, compare, isOneOff, kindOf } from "./match.js";
import { EVERYDAY, siteFor, SITES } from "./sites.js";

// An item is one product, followed in one or more shops. Each shop keeps its own
// record ("watch") with its own history; those of the same item share `item`.

export const itemKey = (watch) => watch.item ?? watch.id;
/** Products, homes, cars and flights are shown apart. */
export function tabOf(watch) {
  if (watch.kind === "flight") return "flights";
  const { group, homes } = siteFor(watch.url);
  if (watch.home || group === "homes") return "homes";
  // A site that has homes too sells anything: there, a car is what has a year or kilometres.
  return watch.car || (group === "cars" && (!homes || watch.km || watch.year)) ? "cars" : "products";
}
export const offersOf = (watches, key) => Object.values(watches).filter((w) => itemKey(w) === key);

const FAILED = 3;
export const canBuy = (offer) => offer.available !== false && (offer.failures ?? 0) < FAILED && offer.price != null;

/**
 * The lowest price over time. A shop found later counts from the start at its
 * first known price, or finding it would look like the price had dropped.
 */
function bestHistory(offers) {
  const at = (offer, time) => (offer.history.findLast((h) => h.t <= time) ?? offer.history[0]).p;
  const times = [...new Set(offers.flatMap((o) => o.history.map((h) => h.t)))].sort((a, b) => a - b);
  const all = times.map((t) => ({ t, p: Math.min(...offers.map((o) => at(o, t))) }));
  return all.filter((h, i) => !i || h.p !== all[i - 1].p);
}

/** Joins the shops of each item. The result looks like a watch, at the best price you can get now. */
export function toItems(watches) {
  const groups = new Map();
  for (const watch of watches) {
    const key = itemKey(watch);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(watch);
  }
  return [...groups].map(([key, list]) => {
    if (list.length === 1) return { ...list[0], key, offers: list };
    const offers = [...list].sort((a, b) => canBuy(b) - canBuy(a) || (a.price ?? Infinity) - (b.price ?? Infinity));
    const first = list.reduce((a, b) => (b.createdAt < a.createdAt ? b : a));
    const best = offers[0];
    const open = offers.filter(canBuy);
    return {
      ...best, key, offers,
      photo: best.photo ?? offers.find((o) => o.photo)?.photo,
      id: first.id, title: first.title, target: first.target, createdAt: first.createdAt,
      history: bestHistory(open.length ? open : offers),
      targetMet: first.target != null && open.length > 0 && best.price <= first.target,
      error: offers.every((o) => o.error) ? best.error : null,
      lastChecked: Math.max(...offers.map((o) => o.lastChecked ?? 0)),
    };
  });
}

/** What a shop says about a product that helps to recognise it elsewhere. */
export const TRAITS = ["gtin", "brand", "mpn", "color", "year", "km", "home", "car"];

/** What we know about the product from one shop. `name` is what the shop calls it, even if you renamed the item. */
export const pageOf = (watch) => ({ title: watch.name ?? watch.title, url: watch.url, price: watch.price, ...Object.fromEntries(TRAITS.map((key) => [key, watch[key]])) });

/** The shop that identifies the product best. */
export function bestPage(offers) {
  const pages = offers.map(pageOf);
  const score = (page) => (codesOf(page).gtin ? 4 : 0) + (codesOf(page).set ? 2 : 0) + (codesOf(page).mpn || typeof page.km === "number" ? 1 : 0);
  return pages.reduce((a, b) => (score(b) > score(a) ? b : a));
}

export function sameAs(offers, page) {
  return offers.some((o) => compare(pageOf(o), page) === "same") ? "same" : compare(bestPage(offers), page);
}

/** Puts the item of `other` inside the item of `watch`. */
export function join(watches, watch, other) {
  const key = itemKey(watch);
  const mine = offersOf(watches, key);
  const added = itemKey(other) === key ? [other] : offersOf(watches, itemKey(other));
  const target = watch.target ?? other.target ?? null;
  for (const offer of new Set([...mine, ...added, other])) {
    offer.item = key;
    offer.title = watch.title;
    if (offer.target === target) continue;
    offer.target = target;
    offer.targetMet = target != null && offer.available !== false && offer.price <= target; // nothing new to announce
  }
}

/** Something you already follow in another shop. */
export const twinOf = (watches, watch) =>
  Object.values(watches).find((w) => w.kind === "product" && itemKey(w) !== itemKey(watch) && w.currency === watch.currency && compare(pageOf(w), pageOf(watch)) === "same");

/** The shops worth looking in: those that sell this kind of thing and publish what they sell. */
export function shopsFor(offers) {
  if (offers.some((o) => o.kind !== "product")) return [];
  const page = bestPage(offers);
  const kind = kindOf(page);
  if (isOneOff(kind)) return [];
  if (kind === "cars" && !(page.year && page.km)) return []; // nothing to recognise the car by
  const kinds = kind === "any" ? EVERYDAY : [kind];
  const here = new Set(offers.map((o) => siteFor(o.url).domain));
  const name = page.brand || page.title;
  return SITES.filter(({ domain, list }) => list?.sells.some((k) => kinds.includes(k)) && !here.has(domain) && (!list.brand || list.brand.test(name))).map((s) => s.domain);
}

/** Car searches from before version 1.9 no longer work. What is left is their address, with a message that says so. */
export function withoutSearches(watches) {
  for (const watch of Object.values(watches).filter((w) => w.kind === "search")) {
    const { id, url, title, price, currency, createdAt } = watch;
    if (price == null) delete watches[id];
    else watches[id] = { id, kind: "product", used: true, url, title, price, currency, createdAt, target: null, history: [{ t: createdAt, p: price }], lastChecked: watch.lastChecked, nextCheck: watch.nextCheck, failures: FAILED, error: { key: "errSingleAd", params: { site: siteFor(url).name } }, paired: true };
  }
  return watches;
}

export const lowestOf = (offers) => Math.min(...offers.map((o) => lowest(o.history)));
