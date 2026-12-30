import assert from "node:assert/strict";
import test from "node:test";
import { applyProduct, highlights, priceLevel, trend } from "../extension/lib/engine.js";
import { product, read, at } from "./helpers.mjs";
import { setLanguage } from "../extension/lib/i18n.js";

setLanguage("en");

test("target alert fires once, and again only after the price goes back up", () => {
  const w = product(100);
  assert.equal(applyProduct(w, read(120), 1).length, 0);
  assert.equal(applyProduct(w, read(99), 2)[0].title, "Target price reached");
  assert.equal(applyProduct(w, read(99), 3).length, 0);
  assert.equal(applyProduct(w, read(130), 4).length, 0);
  assert.equal(applyProduct(w, read(100), 5)[0].title, "Target price reached");
  assert.deepEqual(w.history.map((h) => h.p), [120, 99, 130, 100]);
});

test("no target alert while sold out, alert when it is back", () => {
  const w = product(100);
  assert.equal(applyProduct(w, read(90, false), 1).length, 0);
  assert.equal(applyProduct(w, read(90, true), 2).length, 1);
});

test("new lowest price alerts without a target", () => {
  const w = product();
  applyProduct(w, read(50), 1);
  applyProduct(w, read(60), 2);
  assert.equal(applyProduct(w, read(55), 3).length, 0);
  assert.equal(applyProduct(w, read(45), 4)[0].title, "New lowest price");
});

test("small drops add up before you are told", () => {
  const w = product();
  const told = [100, 99.99, 99, 98.5, 97.9, 97, 95].map((price, i) => applyProduct(w, read(price), i + 1).length);
  assert.deepEqual(told, [0, 0, 0, 0, 1, 0, 1]);
  const old = { ...product(), price: 60, history: [{ t: 1, p: 50 }, { t: 2, p: 60 }] }; // followed before this rule
  assert.equal(applyProduct(old, read(49.5), 3).length, 0);
  assert.equal(applyProduct(old, read(49), 4).length, 1);
});

test("back in stock: one alert, also when it comes back cheaper, and not when another shop had it", () => {
  const titles = (events) => events.map((e) => e.title);
  const w = product();
  applyProduct(w, read(100), 1);
  assert.deepEqual(applyProduct(w, read(70, false), 2), []);
  assert.deepEqual(titles(applyProduct(w, read(70), 3)), ["📦 Back in stock"]);
  assert.deepEqual(applyProduct(w, read(70), 4), []);
  assert.deepEqual(applyProduct(w, read(69.5), 5), []);
  const wanted = product(80);
  applyProduct(wanted, read(70, false), 1);
  assert.deepEqual(titles(applyProduct(wanted, read(70), 2)), ["Target price reached"]);
  const shop = (price, available) => ({ url: "https://y.pt/tv", price, available, history: [{ t: 1, p: price }] });
  for (const [other, n] of [[shop(60, true), 0], [shop(90, true), 1], [shop(60, false), 1]]) {
    const out = product();
    applyProduct(out, read(70, false), 1);
    assert.equal(applyProduct(out, read(70), 2, [other]).length, n);
  }
});

test("absurd prices wait for a second confirmation", () => {
  const w = product(500);
  applyProduct(w, read(1000), 1);
  assert.match(applyProduct(w, read(1), 2)[0].title, /Unusual/);
  assert.equal(w.price, 1000);
  applyProduct(w, read(1000), 3);
  assert.equal(w.pending, undefined);
  applyProduct(w, read(100), 4);
  assert.equal(applyProduct(w, read(100), 5)[0].title, "Target price reached");
});

test("trend looks at the last 30 days only", () => {
  const D = 86_400_000;
  const now = 100 * D;
  assert.equal(trend({ price: 80, history: [{ t: 10 * D, p: 200 }, { t: 60 * D, p: 100 }, { t: 90 * D, p: 80 }] }, now).from, 100);
  assert.equal(trend({ price: 80, history: [{ t: 95 * D, p: 80 }] }, now).ratio, 0);
});

test("price levels", () => {
  const D = 86_400_000;
  const at = (days, ...prices) => priceLevel({ price: prices.at(-1), history: prices.map((p, i) => ({ t: (100 - days) * D + i * D, p })) }, 100 * D);
  assert.equal(at(5, 100), "same");
  assert.equal(at(5, 100, 99.5), "same");
  assert.equal(at(5, 100, 120), "up");
  assert.equal(at(5, 100, 80), "down"); // too early to call it a record
  assert.equal(at(20, 100, 80), "record");
  assert.equal(at(20, 100, 70, 80), "down");
  assert.equal(at(60, 100, 80), "record"); // still the lowest, though it did not move lately
  assert.equal(at(60, 100), "same");
});

test("highlights: reached targets first, then big moves, small ones left out", () => {
  const w = (id, from, price, more = {}) => ({ id, kind: "product", title: id, price, currency: "EUR", history: [{ t: 1, p: from }, { t: 2, p: price }], ...more });
  const rows = highlights([w("small", 100, 98), w("up", 100, 110), w("down", 100, 50), w("goal", 100, 99, { targetMet: true })], 3);
  assert.deepEqual(rows.map((r) => r.title), ["goal", "down", "up"]);
  const D = 86_400_000;
  const car = w("car", 4000, 3000, { used: true, history: [{ t: 0, p: 4000 }, { t: 39 * D, p: 3000 }] });
  assert.equal(highlights([car], 40 * D)[0].level, "down");
});

test("used cars are never gold", () => {
  const D = 86_400_000;
  const record = { price: 80, history: [{ t: 0, p: 100 }, { t: 19 * D, p: 80 }] };
  assert.equal(priceLevel(record, 20 * D), "record");
  assert.equal(priceLevel({ ...record, used: true }, 20 * D), "down");
});
