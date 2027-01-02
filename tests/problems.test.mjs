import assert from "node:assert/strict";
import test from "node:test";
import { setLanguage } from "../extension/lib/i18n.js";
import { canBuy, toItems } from "../extension/lib/items.js";
import { groupWatches } from "../extension/lib/groups.js";
import { isPassing, isStuck, problemOf, problemsLine, problemsOf, problemStory, retryIn } from "../extension/lib/problems.js";
import { checkOnline, isOffline } from "../extension/lib/web/online.js";
import { at } from "./helpers.mjs";

setLanguage("en");
const NOW = new Date(2027, 0, 2, 12).getTime();
const H = 3_600_000;
const shop = (id, url, price, more) => at(id, price, { url, item: "a", nextCheck: NOW + H, ...more });
const DOWN = { key: "errUnreachable" };
const GONE = { key: "errGone" };

test("only what goes away by itself is tried again soon, and only twice", () => {
  const status = (n) => ({ key: "errStatus", params: { status: n } });
  assert.deepEqual([DOWN, status(500), status(408), status(400), GONE, { key: "errNoPrice" }, "old text", null].map(isPassing), [true, true, true, false, false, false, false, false]);
  assert.deepEqual([0, 1, 2].map((n) => retryIn(DOWN, n)), [15, 60, null]);
  assert.deepEqual([retryIn(DOWN), retryIn(GONE, 0)], [15, null]);
});

test("a problem says what happened and what comes next", () => {
  const url = "https://www.worten.pt/x";
  const story = (more, paused = {}) => problemStory(problemOf(shop("w", url, 5, more), paused, NOW));
  assert.match(story({ error: DOWN }), /^Could not reach the site\. Next try: .*13:00\.$/);
  assert.equal(story({ error: GONE, nextCheck: NOW - 1 }), "This page no longer exists.");
  assert.match(story({ error: null }, { "worten.pt": NOW + 2 * H }), /^The site refused a request\. Paused until .*14:00\.$/);
  assert.match(story({ error: { key: "errRefused", params: { status: 403 } } }, { "worten.pt": NOW + 2 * H }), /\(403\)\. Paused until .*14:00\.$/);
  assert.equal(problemOf(shop("w", url, 5), { "worten.pt": NOW - 1 }, NOW), null);
  assert.equal(problemOf(shop("f", "https://www.fnac.pt/a1", 5, { error: DOWN }), {}, NOW), null); // never checked
  assert.deepEqual([problemOf(shop("w", url, 5, { error: DOWN, retries: 1 }), {}, NOW).waiting, problemOf(shop("w", url, 5, { error: DOWN, retries: 0 }), {}, NOW).waiting], [true, false]);
});

test("one shop that fails does not stop the item, and the line names it", () => {
  const bad = shop("w", "https://www.worten.pt/x", 5, { error: GONE });
  const good = shop("b", "https://www.bertrand.pt/livro/x/1", 9);
  const [item] = toItems([bad, good]);
  const problems = problemsOf(item, {}, NOW);
  assert.deepEqual([canBuy(bad), item.price, isStuck(item, problems)], [false, 9, false]); // the price of a page that is gone does not count
  assert.equal(problemsLine(item, problems), "Worten: This page no longer exists.");
  // The best shop being paused is not the whole item being paused.
  const keys = (paused, list = [item]) => groupWatches(list, "status", paused, NOW).map((g) => g.key);
  assert.notDeepEqual(keys({ "bertrand.pt": NOW + H }, toItems([{ ...bad, error: null, price: 10 }, good])), ["problem"]);
  assert.deepEqual(keys({ "bertrand.pt": NOW + H }), ["problem"]);
  assert.equal(problemsLine(item, problemsOf(item, { "bertrand.pt": NOW + H }, NOW)), "2 shops could not be checked.");
});

test("without internet nothing is asked, and no site is to blame", (t) => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  t.after(() => (real ? Object.defineProperty(globalThis, "navigator", real) : delete globalThis.navigator));
  const connect = (onLine) => Object.defineProperty(globalThis, "navigator", { value: { onLine }, configurable: true });
  connect(false);
  assert.equal(isOffline(), true);
  assert.throws(checkOnline, { key: "errNoInternet" });
  connect(true);
  assert.equal(isOffline(), false);
  checkOnline();
});
