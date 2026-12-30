import { numberText } from "../../lib/format.js";
import { locale, t } from "../../lib/i18n.js";
import { itemKey } from "../../lib/items.js";
import { DAYS_KEPT, lastDays, sizeText } from "../../lib/stats.js";
import { el } from "../../ui/dom.js";
import { part, table } from "./parts.js";

// The space PriceWatch uses in this computer.

const size = (bytes) => sizeText(bytes, locale());
const sum = (list) => list.reduce((a, b) => a + b, 0);

let lists = 0;

/** Every address each shop sells is kept, to look for the same product. Reading them is slow, so it is done once, when the tab opens. */
export async function measureLists() {
  try {
    if (!(await caches.has("lists"))) return void (lists = 0);
    const cache = await caches.open("lists");
    lists = sum(await Promise.all((await cache.keys()).map(async (key) => (await (await cache.match(key)).blob()).size)));
  } catch {
    lists = 0;
  }
}

async function rowsOf(watches, now) {
  const { local, session } = chrome.storage;
  const used = (keys) => local.getBytesInUse(keys);
  const [items, searches, alerts, days, all, temporary] = await Promise.all([
    used("watches"), used(["searches", "finds"]), used("alerts"), used(lastDays(DAYS_KEPT, now)), used(null), session.getBytesInUse(null),
  ]);
  const count = new Set(watches.map(itemKey)).size;
  const prices = sum(watches.map((w) => w.history?.length ?? 0));
  return [
    [t("storeItems", { items: numberText(count), prices: numberText(prices) }), items],
    [t("storeLists"), lists],
    [t("storeSearches"), searches],
    [t("storeAlerts"), alerts],
    [t("storeStats"), days],
    [t("settings"), all - items - searches - alerts - days],
    [t("storeTemporary"), temporary],
  ].filter(([, bytes]) => bytes > 0).sort((a, b) => b[1] - a[1]);
}

export async function storagePart(watches, now) {
  const rows = await rowsOf(watches, now).catch((error) => error);
  return part("stack tight", () => {
    if (rows instanceof Error) throw rows;
    const title = t("statsStorage", { size: size(sum(rows.map(([, bytes]) => bytes))) });
    return [el("h2", { textContent: title }), table(null, rows.map(([name, bytes]) => [name, size(bytes)]))];
  });
}
