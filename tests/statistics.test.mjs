import assert from "node:assert/strict";
import test from "node:test";
import { pausesOf } from "../extension/lib/pauses.js";
import { siteFor } from "../extension/lib/sites.js";
import { dayKey, lastDays, oldDays, priceChanges, sizeText, spentText } from "../extension/lib/stats.js";

test("statistics: a shop where only the search is paused is a real shop", () => {
  const paused = { "find:lego.com": 30, "olx.pt": 20, "find:olx.pt": 25, "ignav.com": 15, "bertrand.pt": 5 };
  const { checking, finding } = pausesOf(paused, 10);
  assert.deepEqual(checking, [{ domain: "ignav.com", until: 15 }, { domain: "olx.pt", until: 20 }]);
  assert.deepEqual(finding, [{ domain: "lego.com", until: 30 }]);
  for (const { domain } of [...checking, ...finding]) assert.equal(siteFor(`https://${domain}/`).domain, domain);
});

test("statistics: days, price changes and texts", () => {
  const now = new Date(2026, 2, 30, 0, 30).getTime(); // a day after the clock changed
  assert.deepEqual(lastDays(3, now), ["stats:2026-03-28", "stats:2026-03-29", "stats:2026-03-30"]);
  assert.equal(new Set(lastDays(30, now)).size, 30);
  assert.deepEqual(oldDays(["watches", "stats:2026-02-28", "stats:2026-03-01", dayKey(now)], now), ["stats:2026-02-28"]);
  assert.equal(priceChanges([{ history: [{ t: 5, p: 1 }, { t: 6, p: 2 }] }, { history: [{ t: 1, p: 1 }, { t: 2, p: 2 }] }, {}], 5), 1);
  assert.deepEqual([0, 4200, 25_300_000, 3e9].map((n) => sizeText(n, "en-GB")), ["0 KB", "4.2 KB", "25 MB", "3 GB"]);
  assert.deepEqual([800, 42_000, 300_000, 7_200_000, 7_500_000].map((n) => spentText(n, "en-GB")), ["0.8 s", "42 s", "5 min", "2 h", "2 h 5 min"]);
});
