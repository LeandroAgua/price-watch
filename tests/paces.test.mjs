import assert from "node:assert/strict";
import test from "node:test";
import { applyProduct } from "../extension/lib/engine.js";
import { LANGUAGES, setLanguage } from "../extension/lib/i18n.js";
import { cleanPaces, everyFor, hasPeriod, INTERVALS, minutesFor, PACES, paceOf, periodFor, PERIODS } from "../extension/lib/paces.js";
import { DAY, isoDay } from "../extension/lib/time.js";
import { product, read } from "./helpers.mjs";

setLanguage("en");

/** The alerts of a story of [day, price]. */
function story(steps, period, make = product) {
  const watch = make();
  return steps.map(([day, price]) => applyProduct(watch, read(price), day * DAY, [], period)[0]?.title ?? "");
}

test("a sale that comes back is worth an alert when it is the lowest of the period", () => {
  const sales = [[0, 60], [10, 30], [24, 60], [100, 30]];
  assert.deepEqual(story(sales, 30), ["", "New lowest price", "", "Lowest price in 30 days"]);
  assert.deepEqual(story(sales, 90), ["", "New lowest price", "", ""]); // it was 30 only 76 days before
  assert.deepEqual(story(sales, 0), ["", "New lowest price", "", ""]); // any time
});

test("the price at the start of the period counts, even if it is older", () => {
  assert.deepEqual(story([[0, 50], [100, 70], [110, 60]], 30), ["", "", ""]); // it was 50 until 10 days ago
  assert.deepEqual(story([[0, 50], [100, 70], [140, 60]], 30), ["", "", "Lowest price in 30 days"]);
  assert.deepEqual(story([[0, 50], [100, 70], [140, 69]], 30), ["", "", ""]); // too small a drop
});

test("inside the period, small drops add up and nothing is told twice", () => {
  const prices = [100, 99, 98.5, 97.9, 97, 99, 97, 95].map((price, day) => [day, price]);
  assert.deepEqual(story(prices, 30).map((title) => (title ? 1 : 0)), [0, 0, 0, 1, 0, 0, 0, 1]);
});

test("another shop that had it cheaper in the period keeps the alert away", () => {
  const other = (days) => ({ ...product(), price: 40, history: [{ t: 0, p: 20 }, { t: days * DAY, p: 40 }] });
  const drop = (days) => {
    const watch = product();
    applyProduct(watch, read(50), 0);
    return applyProduct(watch, read(30), 100 * DAY, [other(days)], 30).map((e) => e.title);
  };
  assert.deepEqual([drop(90), drop(10)], [[], ["Lowest price in 30 days"]]);
});

test("each type has its own pace, and yours comes first", () => {
  assert.deepEqual(["books", "homes", "cars", "tech", "games", "flights", "flightsSoon", "fuel", "searches"].map((type) => everyFor(type, {})), [1440, 1440, 180, 720, 720, 720, 360, 360, 180]);
  const mine = { every: { books: 60 }, period: { games: 0 } };
  assert.deepEqual([everyFor("books", mine), everyFor("homes", mine), periodFor("games", mine), periodFor("books", mine)], [60, 1440, 0, 30]);
  for (const type of Object.keys(PACES)) {
    assert.ok(PACES[type] in LANGUAGES.pt && INTERVALS.includes(everyFor(type)) && PERIODS.includes(periodFor(type)), type);
  }
  assert.deepEqual(Object.keys(PACES).filter((type) => !hasPeriod(type)), ["flightsSoon", "searches"]);
});

test("the pace is that of the item, and flights are checked more in the last three weeks", () => {
  const at = (url, more) => ({ kind: "product", title: "X", url, ...more });
  const items = [at("https://www.bertrand.pt/livro/x/1"), at("https://www.era.pt/imovel/x-441260088"), at("https://www.standvirtual.com/carros/anuncio/x-ID1.html"), at("https://www.worten.pt/x", { title: "LEGO 42156" })];
  assert.deepEqual(items.map(paceOf), ["books", "homes", "cars", "lego"]);
  const now = Date.now();
  const flight = (days) => ({ kind: "flight", url: "https://www.google.com/travel/flights?q=x", flight: { departure: isoDay(new Date(now + days * DAY)) } });
  assert.deepEqual([60, 22, 21, 3].map((days) => minutesFor(flight(days), {}, now)), [720, 720, 360, 360]);
  assert.equal(paceOf(flight(3)), "flights");
});

test("choices from before are kept, and wrong ones are dropped", () => {
  const old = cleanPaces({ language: "en", interval: 60, flightInterval: 1440, intervals: { a: 1 } });
  assert.deepEqual([old.language, old.every.books, old.every.searches, old.every.flights, old.every.flightsSoon, old.period], ["en", 60, 60, 1440, 1440, undefined]);
  assert.ok(!("interval" in old || "flightInterval" in old || "intervals" in old));
  assert.deepEqual(cleanPaces(old), old);
  assert.deepEqual(cleanPaces({ language: "pt" }), { language: "pt" });
  assert.deepEqual(cleanPaces({ every: { books: 7, nothing: 60, constructor: 60, games: 60 }, period: { games: 31, books: 0 } }), { every: { games: 60 }, period: { books: 0 } });
});
