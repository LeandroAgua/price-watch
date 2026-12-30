import assert from "node:assert/strict";
import test from "node:test";
import { addBackup, makeBackup, readBackup } from "../extension/lib/backup.js";
import { toItems } from "../extension/lib/items.js";

const kept = (id, url, history, more = {}) => ({ id, kind: "product", url, title: id, price: history.at(-1).p, currency: "EUR", target: null, createdAt: 1, history, ...more });

test("a copy has your items and never your phone or keys", () => {
  const watches = { a: kept("a", "https://x.pt/a", [{ t: 1, p: 10 }, { t: 2, p: 8 }], { target: 7 }) };
  const text = makeBackup({ watches, settings: { language: "en", every: { books: 60 }, phone: "PHONE", apikey: "CODE", flightKey: "KEY" }, flightChecks: 12 }, 99);
  assert.doesNotMatch(text, /PHONE|CODE|KEY/);
  const copy = readBackup(text);
  const back = addBackup({ watches: {}, finds: {}, settings: { apikey: "mine" }, flightChecks: 3 }, copy);
  assert.deepEqual(back.watches.a.history, watches.a.history);
  assert.equal(back.watches.a.target, 7);
  assert.deepEqual(back.settings, { language: "en", every: { books: 60 }, apikey: "mine" });
  assert.equal(back.flightChecks, 12);
});

test("restoring adds what is missing and keeps what you have", () => {
  const copy = readBackup(makeBackup({ watches: {
    a: kept("a", "https://x.pt/a", [{ t: 1, p: 10 }, { t: 5, p: 9 }]),
    b: kept("b", "https://y.pt/a", [{ t: 1, p: 12 }], { item: "a" }),
  } }, 9));
  const mine = { z: kept("z", "https://x.pt/a", [{ t: 4, p: 11 }, { t: 6, p: 7 }], { title: "My name", target: 20 }) };
  const { watches } = addBackup({ watches: mine, finds: {}, settings: {}, flightChecks: 0 }, copy);
  assert.deepEqual(Object.keys(watches), ["z", "b"]);
  assert.deepEqual(watches.z.history.map((h) => h.p), [10, 11, 7]);
  const [item, ...rest] = toItems(Object.values(watches));
  assert.equal(rest.length, 0);
  assert.equal(item.title, "My name");
  assert.equal(watches.b.target, 20);
  assert.equal(watches.b.targetMet, true);
  assert.deepEqual(Object.keys(addBackup({ watches, finds: {}, settings: {}, flightChecks: 0 }, copy).watches), ["z", "b"]); // twice changes nothing
});

test("a damaged or foreign file is refused, and bad parts are left out", () => {
  for (const text of ["", "{", "[]", "null", '{"app":"Other","watches":{}}']) assert.throws(() => readBackup(text), (e) => e.key === "errBackup", text);
  const good = kept("good", "https://x.pt/a", [{ t: 1, p: 10 }], { extra: "<b>", history: [{ t: 1, p: 10 }, { t: "x", p: 1 }] });
  const bad = { script: { ...good, url: "javascript:alert(1)" }, http: { ...good, url: "http://x.pt" }, none: { ...good, history: [] }, flight: { ...good, kind: "flight" }, nothing: null };
  const { watches } = readBackup(JSON.stringify({ app: "PriceWatch", watches: { good, ...bad } }));
  assert.deepEqual(Object.keys(watches), ["good"]);
  assert.equal(watches.good.extra, undefined);
  assert.equal(watches.good.history.length, 1);
  assert.throws(() => readBackup(JSON.stringify({ app: "PriceWatch", watches: bad })), (e) => e.key === "errBackupEmpty");
});
