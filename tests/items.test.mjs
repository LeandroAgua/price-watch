import assert from "node:assert/strict";
import test from "node:test";
import { applyProduct, trend } from "../extension/lib/engine.js";
import { errorText } from "../extension/lib/errors.js";
import { followedSites, groupSites, groupWatches, matches } from "../extension/lib/groups.js";
import { setLanguage } from "../extension/lib/i18n.js";
import { join, shopsFor, toItems, twinOf, withoutSearches } from "../extension/lib/items.js";
import { kindOf } from "../extension/lib/match/kinds.js";
import { readJsonLd } from "../extension/lib/readers/jsonld.js";
import { siteFor, SITES } from "../extension/lib/sites.js";
import { ld, product, read, at } from "./helpers.mjs";

setLanguage("en");

test("the new types of shop look for an item only in shops of that type", () => {
  const offer = (url, title, more) => ({ kind: "product", url, title, currency: "EUR", history: [], ...more });
  assert.equal(kindOf({ url: "https://www.garrafeiranacional.com/2016-tinto.html", title: "2016 Tinto" }), "drinks");
  assert.equal(kindOf({ url: "https://www.salaomusical.com/pt/1-x.html", title: "Hohner Corona II" }), "music");
  assert.equal(kindOf({ url: "https://bikezone.pt/meias/1-x.html", title: "Meias Troy Lee" }), "clothes");
  assert.deepEqual(shopsFor([offer("https://www.garrafeiranacional.com/2016-tinto.html", "2016 Tinto")]), ["garrafeirasoares.pt", "portugalvineyards.com"]);
  assert.deepEqual(shopsFor([offer("https://www.santogal.pt/bmw/ix/3118410/", "BMW iX", { used: true })]), []);
});

test("search ignores accents and word order", () => {
  assert.ok(matches("japones booster", "Booster Pack (Japonês)", "PokeBox Store"));
  assert.ok(matches("pokebox elite", "Elite Trainer Box", "PokeBox Store"));
  assert.ok(!matches("elite worten", "Elite Trainer Box", "PokeBox Store"));
});

test("groups", () => {
  const D = 86_400_000;
  const w = (id, url, prices, more) => ({ id, url, kind: "product", price: prices.at(-1), history: prices.map((p, i) => ({ t: (95 + i) * D, p })), ...more });
  const list = [
    w("same", "https://www.worten.pt/a", [10]),
    w("down", "https://pokeboxstore.pt/b", [10, 8]),
    w("up", "https://pokeboxstore.pt/c", [10, 12]),
    w("met", "https://unknown.example/d", [10, 8], { targetMet: true }),
    w("bad", "https://unknown.example/e", [10, 8], { error: { key: "errGone" } }),
    w("wait", "https://diver.pt/f", [10]),
    w("cars", "https://www.standvirtual.com/carros/anuncio/x", [3000]),
  ];
  const keys = (by, paused = {}) => groupWatches(list, by, paused, 100 * D).map((g) => `${g.key}:${g.items.map((i) => i.id)}`);
  assert.deepEqual(keys("status"), ["reached:met", "down:down", "up:up", "problem:bad", "same:same,wait,cars"]);
  assert.deepEqual(keys("status", { "diver.pt": 101 * D })[3], "problem:bad,wait");
  assert.deepEqual(keys("type"), ["cards:down,up,wait", "cars:cars", "tech:same", "other:met,bad"]);
  assert.deepEqual(keys("shop").slice(0, 2), ["pokeboxstore.pt:down,up", "unknown.example:met,bad"]);
  assert.deepEqual(followedSites(list)[0], { site: siteFor("https://pokeboxstore.pt/"), count: 2 });
  assert.deepEqual(groupSites(SITES).map((g) => g.key), ["cards", "lego", "games", "books", "clothes", "cars", "homes", "tech", "beauty", "home", "sport", "jewels", "music", "drinks", "pets", "resale", "other"]);
});

test("one item, several shops: the best price you can get", () => {
  const watches = { a: at("a", 100, { target: 85 }), b: at("b", 80, { createdAt: 2 }), c: at("c", 60, { createdAt: 3, available: false }), d: at("d", 5) };
  join(watches, watches.a, watches.b);
  join(watches, watches.b, watches.c);
  const [item, alone] = toItems(Object.values(watches));
  assert.deepEqual([item.id, item.title, item.price, item.url, item.offers.length, item.target, item.targetMet], ["a", "TV a", 80, "https://b.pt/x", 3, 85, true]);
  assert.equal(alone.offers.length, 1);
  // Finding a cheaper shop is not a price drop.
  assert.equal(trend(item, 10).ratio, 0);
  watches.b.history.push({ t: 5, p: 90 });
  watches.b.price = 90;
  assert.equal(trend(toItems(Object.values(watches))[0], 10).from, 80);
});

test("only the best shop raises an alert", () => {
  const a = at("a", 100, { target: 70 });
  const b = at("b", 80, { target: 70 });
  assert.equal(applyProduct(a, read(90), 1, [b]).length, 0); // 80 was already seen
  assert.match(applyProduct(b, read(65), 2, [a])[0].text, /TV b \(b\.pt\)/);
  assert.equal(applyProduct(a, read(68), 3, [b]).length, 0);
  assert.equal(applyProduct(a, read(60), 4, [b]).length, 1);
});

test("what you already follow is recognised, and only some things are looked for", () => {
  const gtin = "5702017829173";
  const watches = { a: at("a", 9, { gtin }), b: at("b", 8, { gtin }), c: at("c", 7, { gtin, currency: "USD" }) };
  assert.equal(twinOf(watches, watches.a), watches.b);
  assert.equal(twinOf(watches, watches.c), undefined);
  assert(shopsFor([at("a", 9, { name: "LEGO Bonsai 10281" })]).includes("gstuds.pt"));
  assert(!shopsFor([at("a", 9, { name: "Pokémon ETB" })]).includes("gstuds.pt"));
  assert(!shopsFor([at("a", 9, { name: "LEGO Bonsai 10281", url: "https://gstuds.pt/products/x" })]).includes("gstuds.pt"));
  // Clothes: shops with many brands, and the brand's own.
  const shoe = shopsFor([at("a", 9, { url: "https://www.jdsports.pt/product/x/1_jdsportspt/", brand: "Nike" })]);
  assert(["nike.com", "footlocker.pt", "elcorteingles.pt"].every((d) => shoe.includes(d)));
  assert(!shoe.some((d) => ["jdsports.pt", "salsajeans.com", "pcdiga.com", "lego.com"].includes(d)));
  // A car needs its year and kilometres.
  const car = { url: "https://www.olx.pt/d/anuncio/x.html", used: true };
  assert.deepEqual(shopsFor([at("a", 9, car)]), []);
  assert.deepEqual(shopsFor([at("a", 9, { ...car, year: 2019, km: 42123 })]).sort(), ["auto.moto.pt", "auto.pt", "auto.sapo.pt", "benecar.pt", "carmine.pt", "custojusto.pt", "santogal.pt"]);
  // When the kind is unknown we look in every shop with everyday things, but not in those with clothes only.
  const any = shopsFor([at("a", 9)]);
  assert(any.includes("darty.pt") && any.includes("notino.pt") && !any.includes("nike.com") && !any.includes("biridama.pt"));
  assert(!shopsFor([at("a", 9, { url: "https://www.notino.pt/x/y/" })]).includes("darty.pt"));
});

test("books are products too", () => {
  const book = readJsonLd(ld({ "@type": "Book", name: "Os Maias", isbn: "9789720049582", offers: { price: "12.50", priceCurrency: "EUR" } }));
  assert.equal(book.price, 12.5);
});

test("an old car search becomes an item that says it no longer works", () => {
  const url = "https://www.standvirtual.com/carros?search=1";
  const all = withoutSearches({ a: { id: "a", kind: "search", url, title: "Cars", price: 3000, currency: "EUR", createdAt: 5 }, b: { id: "b", kind: "search", url, price: null }, c: { id: "c", kind: "product" } });
  assert.deepEqual(Object.keys(all), ["a", "c"]);
  assert.match(errorText(all.a.error), /a single ad/);
  assert.equal(toItems([all.a])[0].history.length, 1);
});
