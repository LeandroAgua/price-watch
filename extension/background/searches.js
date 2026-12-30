import { errorText } from "../lib/errors.js";
import { t } from "../lib/i18n.js";
import { adId, mergeAds } from "../lib/search/ads.js";
import { cleanFilters, searchKey } from "../lib/search/filters.js";
import { news } from "../lib/search/news.js";
import { plan, readAds } from "../lib/search/sources.js";
import { adLine, adPrice, nameOf } from "../lib/search/words.js";
import { isActiveHour, siteFor } from "../lib/sites.js";
import { load, remember, remembered, save } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { checkOnline, isOffline } from "../lib/web/online.js";
import { addAlerts } from "./alerts.js";
import { askSite } from "./ask-site.js";
import { change, exclusive } from "./store.js";

// Searches for homes and cars. A saved one keeps `seen`, the ads it knows and their
// prices, and `news`, what turned up since you last opened it.

export const SEARCH_EVERY = 180; // minutes, unless you chose another time
const SEARCH_TTL = 10 * MINUTE;
const NEWS_LIMIT = 100;
const ADS_IN_ALERT = 5;

/** Asks every site at the same time, one page each. A site that fails does not stop the others. */
async function askSites(filters, page = 1, byItself = false) {
  const paused = await load("paused", {});
  const answers = await Promise.all(plan(filters, page).map(async ({ source, domain, url }) => {
    if (!url || (byItself && !isActiveHour(siteFor(url), new Date()))) return { domain, name: siteFor(`https://${domain}/`).name, state: "left" };
    return askSite(domain, url, paused, "search", (html) => readAds(source, html, filters));
  }));
  return {
    ads: mergeAds(answers.filter((a) => a.ads)),
    sites: answers.map(({ ads, ...site }) => ({ ...site, count: ads?.length ?? 0 })),
  };
}

/** One alert for everything that is new or cheaper in a search. */
function newsAlert({ filters }, fresh, cheaper) {
  const lines = [
    ...fresh.map((ad) => t("evSearchNew", { ad: adLine(ad), url: ad.url })),
    ...cheaper.map((ad) => t("evSearchDrop", { ad: adLine(ad), before: adPrice({ ...ad, price: ad.before }), url: ad.url })),
  ];
  const more = lines.length > ADS_IN_ALERT ? [t("moreInApp", { n: lines.length - ADS_IN_ALERT })] : [];
  const text = [...lines.slice(0, ADS_IN_ALERT), ...more].join("\n");
  return { title: `🔎 ${nameOf(filters)}`, text, url: (fresh[0] ?? cheaper[0]).url, tab: filters.kind };
}

/** Puts what the sites answered into a saved search, and says what is worth telling. */
async function noteSearch(search, { ads, sites }) {
  const read = sites.filter((s) => s.state === "ok").map((s) => s.domain);
  const { fresh, cheaper, ...known } = news(search, ads, read);
  const now = Date.now();
  if (read.length) Object.assign(search, known, { lastChecked: now, error: null });
  else search.error = sites.find((s) => s.error)?.error ?? null;
  search.nextCheck = now + ((await load("settings", {})).interval ?? SEARCH_EVERY) * MINUTE;
  const ids = [...fresh, ...cheaper].map((ad) => adId(ad.url));
  search.news = [...new Set([...ids, ...(search.news ?? [])])].slice(0, NEWS_LIMIT);
  return ids.length ? [newsAlert(search, fresh, cheaper)] : [];
}

/** Repeats the saved searches whose time has come. */
export async function runSearches(deadline) {
  const due = Object.values(await load("searches", {})).filter((s) => s.nextCheck <= Date.now()).sort((a, b) => a.nextCheck - b.nextCheck);
  for (const { id, filters } of due) {
    if (Date.now() > deadline) break;
    const found = await askSites(filters, 1, true);
    if (isOffline()) break;
    await exclusive(async () => {
      const searches = await load("searches", {});
      if (!searches[id]) return; // removed while we were asking
      const events = await noteSearch(searches[id], found);
      await save({ searches });
      await addAlerts(events);
    });
  }
}

/** Looks for homes or cars in several sites. `page` 2 and up bring more of the same. */
export async function search({ filters, page = 1 }) {
  checkOnline();
  const f = cleanFilters(filters);
  const found = await askSites(f, page);
  if (page === 1) await remember("searched", { key: searchKey(f), found }, SEARCH_TTL); // only the last one
  return { filters: f, ...found, sites: found.sites.map((s) => ({ ...s, error: errorText(s.error) })) };
}

/** Keeps a search, to look for new ads from now on. What you just saw is not news. */
export async function saveSearch({ filters }) {
  checkOnline();
  const f = cleanFilters(filters);
  const same = (searches) => Object.values(searches).find((s) => searchKey(s.filters) === searchKey(f));
  const existing = same(await load("searches", {}));
  if (existing) return existing.id;
  const recent = await remembered("searched");
  const found = recent?.key === searchKey(f) ? recent.found : await askSites(f);
  return exclusive(async () => {
    const searches = await load("searches", {});
    const again = same(searches);
    if (again) return again.id;
    const added = { id: crypto.randomUUID(), filters: f, createdAt: Date.now(), seen: {}, news: [] };
    await noteSearch(added, found); // the first time there is nothing to compare with
    searches[added.id] = added;
    await save({ searches });
    return added.id;
  });
}

export const removeSearch = ({ id }) => change("searches", (searches) => void delete searches[id]);

/** You opened it, so its news are seen. */
export const seenSearch = ({ id }) =>
  change("searches", (searches) => {
    if (searches[id]) searches[id].news = [];
  });
