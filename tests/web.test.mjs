import assert from "node:assert/strict";
import test from "node:test";
import { BlockedError } from "../extension/lib/errors.js";
import { count, newDay, ranked, total } from "../extension/lib/stats.js";
import { addresses } from "../extension/lib/web/catalog.js";
import { readList, readUrl } from "../extension/lib/web/fetcher.js";
import { listenToRequests, startRequest } from "../extension/lib/web/meter.js";
import { checkOnline, isOffline, setOffline } from "../extension/lib/web/online.js";
import { isAllowed, parseRobots } from "../extension/lib/web/robots.js";
import { testKey } from "../extension/lib/flights/service.js";
import { sendWhatsApp } from "../extension/lib/whatsapp.js";
import { page, at } from "./helpers.mjs";

test("robots rules: wildcard group, wildcards, anchors, longest match", () => {
  const rules = parseRobots("User-agent: Bad\nDisallow: /\n\nUser-agent: *\nDisallow: /search\nDisallow: /*?page=\nDisallow: /x\nAllow: /x/ok$");
  const ok = (path) => isAllowed(rules, "https://a.pt" + path);
  assert.equal(ok("/produtos/tv"), true);
  assert.equal(ok("/search?q=tv"), false);
  assert.equal(ok("/tv?page=2"), false);
  assert.equal(ok("/x/ok"), true);
  assert.equal(ok("/x/ok/no"), false);
});

test("in offline mode nothing is asked to the internet", async (t) => {
  const fetched = t.mock.method(globalThis, "fetch", async () => new Response("{}"));
  const asked = () => [readUrl("https://www.worten.pt/a"), sendWhatsApp({ phone: "912345678", apikey: "123456" }, "x"), testKey("k")];
  t.after(() => setOffline(false));
  setOffline(true);
  for (const one of asked()) await assert.rejects(one, { key: "errOffline" });
  assert.equal(fetched.mock.callCount(), 0);
  assert.throws(checkOnline, { key: "errOffline" });
  setOffline(false);
  assert.equal(isOffline(), false);
  await Promise.allSettled(asked());
  assert.ok(fetched.mock.callCount() >= 3);
});

test("a refused page raises BlockedError", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => new Response("", { status: String(url).endsWith("robots.txt") ? 404 : 403 }));
  await assert.rejects(readUrl("https://blocked.pt/p"), BlockedError);
});

test("a page that checks if you are a person is a refusal, also in place of a product list", async (t) => {
  for (const title of ["Just a moment...", "Client Challenge"]) {
    t.mock.method(globalThis, "fetch", async (url) => (url.endsWith("robots.txt") ? new Response("") : new Response(`<html><title>${title}</title>`)));
    await assert.rejects(readUrl("https://check.pt/p"), BlockedError);
    await assert.rejects(readList("https://check.pt/sitemap.xml"), BlockedError);
  }
});

test("a sold car that sends us to a list counts as gone", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    const response = new Response("", { status: String(url).endsWith("robots.txt") ? 404 : 200 });
    Object.defineProperty(response, "url", { value: "https://www.auto.pt/carros-usados" });
    return response;
  });
  await assert.rejects(readUrl("https://www.auto.pt/carros-usados/fiat-id-abc"), (e) => e.key === "errGone");
});

test("product lists: XML or one address per line", () => {
  assert.deepEqual(addresses("<urlset><url><loc><![CDATA[https://s.pt/a?x=1&amp;y=2]]></loc></url></urlset>"), ["https://s.pt/a?x=1&y=2"]);
  assert.deepEqual(addresses("https://s.pt/a\r\nhttps://s.pt/b\n"), ["https://s.pt/a", "https://s.pt/b"]);
});

test("statistics: every request is counted once, and time at work does not add up requests made together", (t) => {
  let now = new Date(2026, 11, 30, 10).getTime();
  t.mock.method(Date, "now", () => now);
  const ended = [];
  const asking = [];
  listenToRequests((active, done) => (asking.push(active.length), done && ended.push(done)));
  t.after(() => listenToRequests(() => {}));
  const a = startRequest("https://www.worten.pt/x", "check");
  now += 1000;
  const b = startRequest("https://www.olx.pt/y", "used");
  now += 1000;
  a(200, "olá");
  a(200, "twice"); // ignored
  now += 1000;
  b(403);
  now += 60_000; // nothing to do
  startRequest("https://www.olx.pt/z", "used")(); // no answer
  assert.deepEqual(asking, [1, 2, 1, 0, 1, 0]);
  assert.deepEqual(ended.map((r) => [r.host, r.why, r.status, r.ms, r.bytes, r.worked]), [["worten.pt", "check", 200, 2000, 4, 2000], ["olx.pt", "used", 403, 2000, 0, 1000], ["olx.pt", "used", 0, 0, 0, 0]]);
  const day = ended.reduce(count, newDay());
  assert.deepEqual([day.n, day.refused, day.failed, day.bytes, day.worked, day.hours], [3, 1, 1, 4, 3000, { 10: 3 }]);
  const all = total([day, newDay(), day]);
  assert.deepEqual([all.n, all.worked, all.hours[10], ranked(all.sites).map(([site, one]) => [site, one.n])], [6, 6000, 6, [["olx.pt", 4], ["worten.pt", 2]]]);
  assert.equal(day.n, 3); // adding days changes none
});
