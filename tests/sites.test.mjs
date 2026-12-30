import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { highlights, priceLevel } from "../extension/lib/engine.js";
import { followedSites, typeOf } from "../extension/lib/groups.js";
import { LANGUAGES } from "../extension/lib/i18n.js";
import { canBuy, canCheck, shopsFor, tabOf, toItems } from "../extension/lib/items.js";
import { compare } from "../extension/lib/match/compare.js";
import { plays } from "../extension/lib/match/games.js";
import { kindOf } from "../extension/lib/match/kinds.js";
import refused from "../extension/lib/shops/refused.js";
import { cleanUrl, GROUPS, intervalFor, INTERVALS, isActiveHour, pastedUrl, siteFor, SITES } from "../extension/lib/sites.js";
import { readUrl } from "../extension/lib/web/fetcher.js";
import { product, page } from "./helpers.mjs";

test("every listed shop has a link, a description and permission in the manifest", () => {
  const manifest = JSON.parse(fs.readFileSync(new URL("../extension/manifest.json", import.meta.url), "utf8"));
  for (const site of SITES) {
    assert.ok(manifest.host_permissions.includes(new URL(site.home).origin + "/*"), site.name);
    assert.equal(siteFor(site.home), site);
    assert.ok(GROUPS[site.group] in LANGUAGES.pt);
  }
  assert.ok(!manifest.content_scripts); // nothing runs in the pages you open
});

test("an ad keeps the part of its address that says which one it is", () => {
  assert.equal(cleanUrl("https://comprarcasa.pt/imovel/moradia/t3/usado?id=110661&utm_source=x"), "https://comprarcasa.pt/imovel/moradia/t3/usado?id=110661");
  assert.equal(cleanUrl("https://www.santogal.pt/honda/zr-v/3040825/?ref=1"), "https://www.santogal.pt/honda/zr-v/3040825/");
});

test("sites that refuse automatic checks are never asked, listed or allowed", async (t) => {
  const fetched = t.mock.method(globalThis, "fetch", async () => new Response(""));
  const { host_permissions: allowed } = JSON.parse(fs.readFileSync(new URL("../extension/manifest.json", import.meta.url), "utf8"));
  assert.equal(refused.length, 25);
  for (const site of refused) {
    const url = `https://www.${site.domain}/x/1`;
    assert.equal(siteFor(url), site);
    assert.ok(site.name && site.group in GROUPS && !SITES.some((s) => s.domain === site.domain), site.domain);
    assert.ok(!allowed.some((one) => [site.domain, "www." + site.domain].includes(new URL(one.slice(0, -1)).hostname)), site.domain);
    await assert.rejects(readUrl(url), (e) => e.key === "errRefuses");
    const page = { kind: "product", title: "X", url, price: 9 };
    assert.deepEqual([canCheck(page), canBuy(page)], [false, false]);
  }
  assert.equal(fetched.mock.callCount(), 0);
});

test("what you followed in a site that refuses keeps its type, and gives way to a shop that is checked", () => {
  const at = (url, price) => ({ id: url, kind: "product", title: "O Principezinho", url, price, currency: "EUR", history: [{ t: 1, p: price }], item: "a" });
  const [ebay, facebook] = ["https://www.ebay.es/itm/318301240560", "https://www.facebook.com/marketplace/item/1/"].map((url) => at(url, 5));
  for (const ad of [ebay, facebook]) assert.deepEqual([kindOf(ad), tabOf(ad), shopsFor([ad]), siteFor(ad.url).resale], ["ads", "products", [], true]);
  assert.equal(tabOf({ ...facebook, home: true }), "homes");
  assert.equal(tabOf(at("https://casa.sapo.pt/x.html", 5)), "homes");
  assert.equal(kindOf(at("https://store.epicgames.com/p/rimworld", 5)), "games");
  assert.deepEqual(plays(at("https://store.epicgames.com/p/rimworld", 5)), ["pc"]);
  const [item] = toItems([at("https://www.fnac.pt/a1", 5), at("https://www.bertrand.pt/livro/x/1", 9)]);
  assert.deepEqual([item.price, item.offers.map((o) => o.price)], [9, [9, 5]]);
  assert.equal(toItems([at("https://www.fnac.pt/a1", 5)])[0].price, 5); // alone, it still shows its last price
  const fell = (url) => ({ ...at(url, 5), history: [{ t: 1, p: 9 }, { t: 2, p: 5 }] });
  const [old, now] = [fell("https://www.fnac.pt/a1"), fell("https://www.bertrand.pt/livro/x/1")];
  assert.deepEqual([old, now].map((one) => priceLevel(one, 40 * 864e5)), ["same", "record"]); // an old drop is no news
  assert.deepEqual(highlights([old], 3), []);
  assert.deepEqual(followedSites([old, now]).map(({ site }) => site.name), ["Bertrand"]);
});

test("sites and urls", () => {
  assert.equal(siteFor("https://www.worten.pt/a").name, "Worten");
  assert.equal(siteFor("https://notworten.pt/a").name, "notworten.pt");
  assert.equal(cleanUrl("https://www.worten.pt/p?utm_source=x&id=1#top"), "https://www.worten.pt/p?id=1");
  assert.throws(() => cleanUrl("http://a.pt"));
  const stand = siteFor("https://www.standvirtual.com/carros");
  assert.equal(isActiveHour(stand, new Date(2026, 0, 1, 7)), false);
  assert.equal(isActiveHour(stand, new Date(2026, 0, 1, 8)), true);
  assert.equal(isActiveHour(stand, new Date(2026, 0, 1, 23)), false);
});

test("how often: one choice for every site, or what suits each", () => {
  const [shop, cars] = ["https://www.worten.pt/", "https://www.standvirtual.com/"].map(siteFor);
  assert.deepEqual([intervalFor(shop, {}), intervalFor(cars, {})], [720, 60]);
  assert.deepEqual([intervalFor(shop, { interval: 180 }), intervalFor(cars, { interval: 180 })], [180, 180]);
  assert.equal(intervalFor(shop, { intervals: { "worten.pt": 30 } }), 720); // the old setting, one per site
  assert(Math.min(...INTERVALS) >= 30);
});

test("car sites take the address of one ad, not of a search", async (t) => {
  const ads = {
    "standvirtual.com": "https://www.standvirtual.com/carros/anuncio/audi-a3-ID8Q1zWA.html",
    "olx.pt": "https://www.olx.pt/d/anuncio/carrinha-megane-ano-99-IDJG8QD.html",
    "custojusto.pt": "https://www.custojusto.pt/coimbra/veiculos/carros-usados/sedan/bmw-725-tds-45605307",
    "piscapisca.pt": "https://www.piscapisca.pt/carros/usados/fiat-punto-evo-diesel/5rZzg",
    "autouncle.pt": "https://www.autouncle.pt/pt/d/6762108-usado-2002-audi-a4-131-cv",
    "auto.sapo.pt": "https://auto.sapo.pt/carro-usado/6a6861e76e0117c97da1cafc/peugeot-2008",
    "carmine.pt": "https://carmine.pt/carros-usados/audi-a3/0c0470a5-61f2-4ccc-84b6-f7bb2608d34f",
    "auto.pt": "https://www.auto.pt/carros-usados/fiat-500-1-3-id-UJ5ogp3D",
    "auto.moto.pt": "https://auto.moto.pt/carros/utilitario/mini/cooper/santarem/6941747",
    "santogal.pt": "https://www.santogal.pt/honda/zr-v/3040825/",
    "benecar.pt": "https://benecar.pt/carros/Peugeot/308/allure-12-puretech-gasolina-2024-121530",
  };
  const fetched = t.mock.method(globalThis, "fetch", async () => new Response("", { status: 404 }));
  const cars = SITES.filter((s) => s.group === "cars");
  assert.deepEqual(cars.map((s) => s.domain).sort(), Object.keys(ads).sort());
  for (const site of cars) {
    assert.equal(siteFor(ads[site.domain]), site);
    assert.ok(site.ad.test(new URL(ads[site.domain]).pathname), site.name);
    assert.equal(cleanUrl(ads[site.domain] + "?utm=1&vw=2"), ads[site.domain]);
    await assert.rejects(readUrl(site.home), (e) => e.key === "errSingleAd");
  }
  assert.equal(fetched.mock.callCount(), 0);
});

test("pasted addresses", () => {
  assert.equal(pastedUrl(" www.worten.pt/tv "), "https://www.worten.pt/tv");
  assert.equal(pastedUrl("Olha isto: http://www.olx.pt/d/anuncio/x-ID1.html?reason=share"), "https://www.olx.pt/d/anuncio/x-ID1.html");
  for (const bad of ["", "um carro", "carro"]) assert.throws(() => pastedUrl(bad), (e) => e.key === "errBadUrl", bad);
});

test("addresses keep only what sets the colour", () => {
  assert.equal(cleanUrl("https://eu.puma.com/pt/en/pd/trinity/400230?swatch=26&size=1"), "https://eu.puma.com/pt/en/pd/trinity/400230?swatch=26");
});

test("second-hand sites: one ad has one address, and is never taken for a product of a shop", () => {
  const ads = {
    "vinted.pt": "https://www.vinted.pt/items/11369245439-camisa",
    "wallapop.com": "https://pt.wallapop.com/item/lego-speed-champions-77255-1338899060",
    "micolet.pt": "https://www.micolet.pt/roupa-homem-segunda-mao/mango/8744415",
  };
  for (const [domain, url] of Object.entries(ads)) {
    const site = siteFor(url);
    assert.deepEqual([site.domain, site.resale, cleanUrl(url + "?referrer=x&_trkparms=1")], [domain, true, url]);
    const page = { kind: "product", title: "LEGO 77255", url, price: 9 };
    assert.deepEqual([kindOf(page), tabOf(page), shopsFor([page])], ["ads", "products", []]);
    assert.equal(compare(page, { title: "LEGO 77255", url: "https://www.lego.com/pt-pt/product/x-77255", price: 30 }), "different");
    assert.ok(!site.ad.test(new URL(site.home).pathname));
  }
  // The sites of cars that sell everything are among the second-hand ones too. A shop of its own brand is not.
  assert.deepEqual(["olx.pt", "custojusto.pt", "worten.pt", "standvirtual.com"].map((d) => typeOf(siteFor(`https://${d}/`))), ["resale", "resale", "tech", "cars"]);
  assert.deepEqual(["eneba.com", "driffle.com", "steampowered.com", "worten.pt", "nike.com"].map((d) => !!siteFor(`https://${d}/`).resale), [true, true, false, false, false]);
});

