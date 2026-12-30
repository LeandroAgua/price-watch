// Tries the real shops: finds a product the way the extension does, and reads its price.
//   npm run check-sites                 every product shop
//   npm run check-sites worten.pt gog   only those
// It asks each shop for a few pages, so there is no need to run it often. Shops that
// refuse automatic checks are never asked, and a shop that refuses is left alone.
import fs from "node:fs";
import { BlockedError } from "../extension/lib/errors.js";
import { setLanguage } from "../extension/lib/i18n.js";
import { cleanUrl, siteFor, SITES } from "../extension/lib/sites.js";
import { addresses, searchIn } from "../extension/lib/web/catalog.js";
import { readList, readUrl } from "../extension/lib/web/fetcher.js";

const AT_ONCE = 30; // shops, never two pages of the same one
const PAUSE = 700;
const LONGEST = 60_000;
const PAGES = 4; // some products are gone
const FILES = 3;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const samples = JSON.parse(fs.readFileSync(new URL("../tests/products.json", import.meta.url), "utf8"));

/** Some addresses from different parts of a list, as neighbours are often alike. */
const spread = (list, n) => [...new Set(Array.from({ length: n }, (_, i) => list[Math.floor(((i + 0.5) * list.length) / n)]))].filter(Boolean);

/** Some products of the list a shop publishes, without reading all its files. */
async function fromList(site) {
  const { map, files = /./, only = /./, page = (url) => url } = site.list;
  let queue = [map];
  for (let read = 0; queue.length && read < FILES + 2; read += 1) {
    if (read) await sleep(PAUSE);
    const text = await readList(queue.shift());
    const urls = addresses(text);
    if (/<sitemapindex/i.test(text)) queue = [...spread(urls.filter((url) => files.test(url)), FILES), ...queue];
    else {
      const products = urls.filter((url) => URL.canParse(url) && siteFor(url).domain === site.domain && only.test(url));
      if (products.length) return spread(products, PAGES).map(page);
    }
  }
  throw new Error("no products in its list");
}

async function productsOf(site) {
  if (site.list?.search) return searchIn(site, { title: "RimWorld", url: "https://store.epicgames.com/p/rimworld" });
  if (site.list) return fromList(site);
  if (samples[site.domain]) return [samples[site.domain]];
  throw new Error("no product to try, add one to tests/products.json");
}

/** What happened: ok, refused, visit (only read when you open it), list or page (what failed). */
async function checkSite(site) {
  if (site.visitOnly) return { state: "visit" };
  let urls;
  try {
    urls = await productsOf(site);
  } catch (error) {
    return { state: error instanceof BlockedError ? "refused" : "list", about: error.message };
  }
  let about = "no product found";
  for (const url of urls) {
    await sleep(PAUSE);
    try {
      const { title, price, currency } = await readUrl(cleanUrl(url), "check");
      if (title && price > 0) return { state: "ok", url, about: `${price} ${currency} · ${title}` };
      about = "no title or price";
    } catch (error) {
      if (error instanceof BlockedError) return { state: "refused", url, about: error.message };
      about = `${error.message} ${url}`;
    }
  }
  return { state: "page", about };
}

setLanguage("en");
const [json, ...asked] = process.argv.slice(2).sort((a, b) => b.startsWith("--json=") - a.startsWith("--json="));
const file = json?.startsWith("--json=") ? json.slice(7) : null;
const wanted = file ? asked : [json, ...asked].filter(Boolean);
const shops = SITES.filter(({ domain, group }) => !["homes", "cars"].includes(group) && (!wanted.length || wanted.some((name) => domain.includes(name))));
const results = {};
const queue = [...shops];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let site = queue.shift(); site; site = queue.shift()) {
    const late = sleep(LONGEST).then(() => ({ state: "slow", about: "more than a minute" }));
    results[site.domain] = await Promise.race([checkSite(site), late]);
    if (file) fs.writeFileSync(file, JSON.stringify(results, null, 1));
  }
}));

const by = Object.groupBy?.(shops, (s) => results[s.domain].state) ?? shops.reduce((all, s) => ({ ...all, [results[s.domain].state]: [...(all[results[s.domain].state] ?? []), s] }), {});
for (const [state, list] of Object.entries(by)) {
  console.log(`\n${state}: ${list.length}`);
  if (state === "visit") console.log("  " + list.map((s) => s.domain).join(", "));
  else for (const { domain } of list) console.log(`  ${domain} · ${results[domain].about}`);
}
process.exit(Object.keys(by).some((state) => ["list", "page"].includes(state)) ? 1 : 0);
