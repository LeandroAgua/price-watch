import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { tabOf } from "../extension/lib/items.js";
import { READERS } from "../extension/lib/readers/index.js";
import { cleanUrl, siteFor, SITES } from "../extension/lib/sites.js";
import { readPage } from "../extension/lib/web/fetcher.js";
import { ld } from "./helpers.mjs";

// Every shop of the products section, without using the internet. products.json has
// the address of a real product of each. `npm run check-sites` tries the real pages.

const file = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const samples = file("./products.json");
const allowed = file("../extension/manifest.json").host_permissions;
const shops = SITES.filter((site) => !["homes", "cars", "fuel"].includes(site.group) && site.reader in READERS);

test("every shop can be tried: by its list, by a real product, or when you open it", () => {
  assert.ok(shops.length >= 200);
  for (const { domain, list, visitOnly } of shops) assert.ok(list || visitOnly || samples[domain], domain);
  for (const domain of Object.keys(samples)) assert.ok(shops.some((s) => s.domain === domain), domain);
});

for (const [domain, url] of Object.entries(samples)) {
  test(`${domain}: the address of a product`, () => {
    const site = siteFor(url);
    assert.equal(site.domain, domain);
    assert.ok(allowed.includes(new URL(url).origin + "/*"), "permission in the manifest");
    const clean = cleanUrl(url);
    assert.equal(cleanUrl(clean), clean);
    assert.equal(siteFor(clean), site);
    if (site.ad) assert.match(new URL(clean).pathname, site.ad);
    if (site.list?.only && !site.list.page) assert.match(url, site.list.only);
    assert.equal(tabOf({ kind: "product", url }), "products");
    if (site.reader !== "jsonld") return; // the others have their own tests
    const { title, price } = readPage(site, ld({ "@type": "Product", name: "Coisa X1", offers: { price: 12.5, priceCurrency: "EUR" } }), clean);
    assert.deepEqual([title, price], ["Coisa X1", 12.5]);
  });
}

test("the lists of the shops are in places we may read, and say what they sell", () => {
  for (const { domain, list, visitOnly } of shops.filter((s) => s.list)) {
    const source = list.map ?? list.search.source("Coisa X1");
    assert.ok(allowed.some((one) => source.startsWith(one.slice(0, -1))), `${domain}: ${source}`);
    assert.ok(list.sells.length, domain);
    assert.ok(!visitOnly, `${domain} is never asked by itself`);
    for (const rule of [list.files, list.only, list.brand]) assert.ok(!rule?.global, domain); // it would skip every other address
  }
});
