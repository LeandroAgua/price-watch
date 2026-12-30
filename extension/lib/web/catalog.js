import { AppError } from "../errors.js";
import { siteFor } from "../sites.js";
import { DAY, sleep } from "../time.js";
import { gameName } from "../match/games.js";
import { compare } from "../match/compare.js";
import { getPage, readList } from "./fetcher.js";

// Shops ask robots not to use their search, but publish a list of all their
// products (a sitemap) for them. We download it once a week and look in our copy.

const WEEK = 7 * DAY;
const PAUSE = 1500;
const MAX_FILES = 80;
const keyOf = (site) => `https://lists.pricewatch.invalid/${site.domain}`;

/** The file is XML or, in some shops, plain text with one address per line. */
export const addresses = (text) =>
  text.trimStart().startsWith("https://")
    ? text.trim().split(/\s+/)
    : [...text.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/g)].map((m) => m[1].replace(/&amp;/g, "&"));

async function download(site) {
  const { map, files = /./, only = /./, page = (url) => url } = site.list;
  const queue = [map];
  const found = new Set();
  const seen = new Set(queue); // some lists name the same file many times
  for (let read = 0; queue.length && read < MAX_FILES; read += 1) {
    if (read) await sleep(PAUSE);
    const xml = await readList(queue.shift());
    const urls = addresses(xml);
    if (/<sitemapindex/i.test(xml)) {
      for (const url of urls.filter((one) => files.test(one) && !seen.has(one))) {
        seen.add(url);
        queue.push(url);
      }
    } else {
      for (const url of urls) if (URL.canParse(url) && siteFor(url).domain === site.domain && only.test(url)) found.add(page(url));
    }
  }
  if (!found.size) throw new AppError("errNoResults");
  return [...found];
}

/** The pages with the name of this product, in a shop that lets us use its search. */
export async function searchIn({ list: { search } }, page) {
  const text = await getPage(search.source(gameName(page.title)), "find");
  return search.read(JSON.parse(text)).filter((one) => compare(page, one) !== "different").map((one) => one.url);
}

/** The addresses of everything a shop sells. */
export async function listOf(site) {
  const cache = await caches.open("lists");
  const saved = await cache.match(keyOf(site));
  if (saved && Date.now() - Number(saved.headers.get("saved-at")) < WEEK) return (await saved.text()).split("\n");
  const urls = await download(site);
  await cache.put(keyOf(site), new Response(urls.join("\n"), { headers: { "saved-at": String(Date.now()) } }));
  return urls;
}
