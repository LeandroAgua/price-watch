import { clearlyLower } from "../engine.js";
import { DAY } from "../time.js";
import { adId } from "./ads.js";

// What a saved search has to tell.

const SEEN_LIMIT = 1500;
const CLOCKS = 2 * DAY; // an ad can show up a little after it was written

/**
 * What is new since the last check. An older ad can move up into the first page
 * when others are removed, so it has to be recent, by its date or its number. A
 * site that gives neither only tells you about lower prices. `read` are the
 * sites that answered now: nothing is new in a site we had never read.
 */
export function news(search, ads, read) {
  const fresh = [];
  const cheaper = [];
  const seen = { ...search.seen };
  const since = (search.lastChecked ?? Infinity) - CLOCKS;
  // Each site counts its ads its own way. Before version 1.30 only Supercasa was counted.
  const serials = typeof search.serial === "number" ? { "supercasa.pt": search.serial } : { ...search.serial };
  const last = { ...serials };
  for (const ad of ads) {
    const ids = ad.urls.map(adId);
    const before = ids.map((id) => seen[id]).find((p) => p != null);
    const site = new URL(ad.url).hostname;
    const recent = ad.at ? ad.at >= since : ad.serial > (last[site] ?? Infinity);
    if (ad.serial) serials[site] = Math.max(serials[site] ?? 0, ad.serial);
    if (before == null) {
      if (recent && ad.from.some((domain) => search.read?.includes(domain))) fresh.push(ad);
    } else if (clearlyLower(ad.price, before)) cheaper.push({ ...ad, before });
    // Small drops leave the old price there, so several of them add up to one alert.
    const price = before != null && ad.price < before && !clearlyLower(ad.price, before) ? before : ad.price;
    for (const id of ids) {
      delete seen[id]; // so the ones still there stay last
      seen[id] = price;
    }
  }
  return {
    fresh, cheaper,
    seen: Object.fromEntries(Object.entries(seen).slice(-SEEN_LIMIT)),
    serial: serials,
    read: [...new Set([...(search.read ?? []), ...read])],
  };
}
