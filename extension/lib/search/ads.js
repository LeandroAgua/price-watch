// The ads of several sites, in one list.

/** What identifies an ad. OLX links to those of other sites with a slightly different address. */
export const adId = (url) => /-(ID\w+)(\.html)?$/.exec(url)?.[1] ?? url;

/** The same home or car in two sites: same price, and the same size and rooms, or year and kilometres. */
function sameKey(ad) {
  if (ad.km && ad.year) return `${ad.price}|${ad.year}|${ad.km}`;
  return ad.size && ad.rooms != null ? `${ad.price}|${Math.round(ad.size)}|${ad.rooms}` : null;
}

/** One list from every site: one of each in turn, so no site hides the others. The same ad in two sites is one line. */
export function mergeAds(lists) {
  const merged = [];
  const byKey = new Map();
  const byId = new Map();
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.ads.length)); i += 1) {
    for (const { domain, ads } of lists) {
      const ad = ads[i];
      if (!ad) continue;
      const known = byId.get(adId(ad.url));
      if (known) {
        if (!known.from.includes(domain)) known.from.push(domain);
        continue;
      }
      const host = new URL(ad.url).hostname;
      const key = sameKey(ad);
      const twin = key && byKey.get(key)?.find((other) => !other.urls.some((url) => new URL(url).hostname === host));
      if (twin) {
        twin.urls.push(ad.url);
        if (!twin.from.includes(domain)) twin.from.push(domain);
        if (!twin.photos?.length) twin.photos = ad.photos;
        byId.set(adId(ad.url), twin);
        continue;
      }
      const entry = { ...ad, urls: [ad.url], from: [domain] };
      merged.push(entry);
      byId.set(adId(ad.url), entry);
      if (key) byKey.set(key, [...(byKey.get(key) ?? []), entry]);
    }
  }
  return merged;
}

/** Adds the next page to what is on the screen, without repeating ads. */
export function addPage(ads, next) {
  const have = new Set(ads.flatMap((ad) => ad.urls.map(adId)));
  return [...ads, ...next.filter((ad) => !ad.urls.some((url) => have.has(adId(url))))];
}
