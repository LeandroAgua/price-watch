import { BlockedError } from "../lib/errors.js";
import { bestPage, itemKey, offersOf, sameAs, shopsFor, toItems } from "../lib/items.js";
import { candidates, worthReading } from "../lib/match/candidates.js";
import { FIND } from "../lib/pauses.js";
import { cleanUrl, siteFor, SITES } from "../lib/sites.js";
import { load, save } from "../lib/storage.js";
import { DAY, MINUTE } from "../lib/time.js";
import { listOf, searchIn } from "../lib/web/catalog.js";
import { readUrl } from "../lib/web/fetcher.js";
import { checkOnline, isOffline } from "../lib/web/online.js";
import { addAlerts, sendPending } from "./alerts.js";
import { pauseSite, politely } from "./pace.js";
import { change, exclusive } from "./store.js";
import { addShop, RULES } from "./watches.js";

// The same product in other shops. "finds" keeps, for each item: `left`, the shops
// still to look in; `at`, when it last started; `maybe`, pages for you to confirm;
// `skip`, those you refused.

const LOOK_AGAIN = 7 * DAY;
const LOOK_TIME = 3 * MINUTE;

/** The next shop to look in. Starts one item at a time, the newest first, and each again every week. */
const nextShop = () =>
  exclusive(async () => {
    const [watches, finds, paused] = [await load("watches", {}), await load("finds", {}), await load("paused", {})];
    const now = Date.now();
    const items = toItems(Object.values(watches)).filter((i) => i.kind === "product");
    const keys = new Set(items.map((i) => i.key));
    for (const [key, find] of Object.entries(finds)) if (!keys.has(key) && now - find.at > DAY) delete finds[key];
    items.sort((a, b) => !!finds[b.key]?.left.length - !!finds[a.key]?.left.length || b.createdAt - a.createdAt);
    let next = null;
    for (const { key, offers } of items) {
      const find = (finds[key] ??= { at: 0, left: [], maybe: [], skip: [] });
      // Read with an older version: its colour or kilometres are not known yet, so it is read again first.
      const stale = offers.filter((o) => o.rules !== RULES && !o.error && !siteFor(o.url).visitOnly);
      if (stale.length) {
        for (const { id } of stale) watches[id].nextCheck = Math.min(watches[id].nextCheck, now);
        continue;
      }
      if (!find.left.length && (now - find.at > LOOK_AGAIN || find.rules !== RULES)) {
        const left = shopsFor(offers);
        if (left.length) Object.assign(find, { at: now, left, rules: RULES }); // a car can wait for its kilometres
      }
      find.left = find.left.filter((domain) => !(paused[domain] > now || paused[FIND + domain] > now));
      if (!find.left.length) continue;
      next = { key, site: SITES.find((s) => s.domain === find.left[0]) };
      break;
    }
    await save({ finds, watches });
    return next;
  });

/** Reads the likely pages of one shop. Returns the first with the same code, and those that only look the same. */
async function lookIn(site, offers, skip) {
  const page = bestPage(offers);
  let left = worthReading(page); // pages that are gone don't count
  const likely = site.list.search ? await searchIn(site, page) : candidates(await listOf(site), page);
  const urls = likely.map(cleanUrl).filter((url) => !skip.has(url));
  const maybe = [];
  for (const url of urls) {
    if (!left) break;
    await politely(site.domain);
    let reading;
    try {
      reading = await readUrl(url, "find");
    } catch (error) {
      if (error instanceof BlockedError || isOffline()) throw error;
      continue; // gone, or not a product
    }
    left -= 1;
    if (reading.currency !== offers[0].currency) continue;
    const verdict = sameAs(offers, { ...reading, url });
    if (verdict === "same") return { same: { url, reading }, maybe: [] };
    if (verdict === "maybe") maybe.push({ url, ...reading });
  }
  return { maybe };
}

/** Looks for one item in one shop, and keeps what it finds. */
async function lookFor({ key, site }) {
  const offers = offersOf(await load("watches", {}), key);
  const { skip, maybe } = (await load("finds", {}))[key];
  let found = { maybe: [] };
  try {
    found = await lookIn(site, offers, new Set([...skip, ...maybe.map((m) => m.url), ...offers.map((o) => o.url)]));
  } catch (error) {
    if (isOffline()) return; // it goes on in this shop when you are back
    // Only the search stops for a day. Any other error leaves this shop out until next week.
    if (error instanceof BlockedError) await pauseSite(FIND + site.domain);
  }
  await exclusive(async () => {
    const watches = await load("watches", {});
    const finds = await load("finds", {});
    const find = finds[key];
    if (!find) return;
    find.left = find.left.filter((domain) => domain !== site.domain);
    const [offer] = offersOf(watches, key);
    const events = offer && found.same ? await addShop(watches, offer, found.same) : [];
    if (offer) find.maybe.push(...found.maybe);
    await save({ watches, finds });
    await addAlerts(events);
  });
}

let finding = false;

export async function findShops(deadline) {
  if (finding || isOffline()) return;
  finding = true;
  const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20_000); // or Chrome stops us halfway through
  try {
    for (let next = await nextShop(); next; next = Date.now() < deadline && !isOffline() ? await nextShop() : null) await lookFor(next);
  } finally {
    clearInterval(awake);
    finding = false;
  }
}
export const findSoon = () => findShops(Date.now() + LOOK_TIME).then(sendPending).catch(() => {});

/**
 * A page you opened, in a shop that only you can read. If it is something you follow,
 * the shop is added to that item. If it only looks like it, it goes to the questions.
 * Call it from inside `exclusive`.
 */
export async function suggest(url, reading) {
  const [watches, finds] = [await load("watches", {}), await load("finds", {})];
  const { domain } = siteFor(url);
  let events = [];
  for (const { key, offers } of toItems(Object.values(watches).filter((w) => w.kind === "product"))) {
    if (offers[0].currency !== reading.currency || offers.some((o) => siteFor(o.url).domain === domain)) continue;
    const find = (finds[key] ??= { at: 0, left: [], maybe: [], skip: [] });
    const verdict = sameAs(offers, { ...reading, url });
    if (find.skip.includes(url) || verdict === "different") continue;
    if (verdict === "same") {
      find.maybe = find.maybe.filter((m) => m.url !== url);
      events = await addShop(watches, offers[0], { url, reading });
      break;
    }
    find.maybe = [...find.maybe.filter((m) => m.url !== url), { url, ...reading }];
  }
  await save({ watches, finds });
  await addAlerts(events);
}

/** Looks in every shop again, for example after learning the barcode. Call it from inside `exclusive`. */
export async function lookAgain(key) {
  const offers = offersOf(await load("watches", {}), key);
  const finds = await load("finds", {});
  finds[key] = { maybe: [], skip: [], ...finds[key], at: Date.now(), left: shopsFor(offers), rules: RULES };
  await save({ finds });
}

/** Looks for the item in the other shops now. */
export async function find({ id }) {
  checkOnline();
  await exclusive(async () => {
    const watch = (await load("watches", {}))[id];
    if (watch) await lookAgain(itemKey(watch));
  });
  findSoon();
}

/** Your answer about a page that looks like the same product. */
export async function confirmSame({ id, url, same }) {
  if (!same) return refusePage(id, url);
  await exclusive(async () => {
    const watches = await load("watches", {});
    const finds = await load("finds", {});
    const watch = watches[id];
    const find = watch && finds[itemKey(watch)];
    const page = find?.maybe.find((m) => m.url === url);
    if (!page) return;
    const add = async (one) => {
      find.maybe = find.maybe.filter((m) => m !== one);
      await addShop(watches, watch, { url: one.url, reading: one });
    };
    await add(page);
    // Its barcode can settle the other questions too.
    for (const other of find.maybe) if (sameAs(offersOf(watches, itemKey(watch)), other) === "same") await add(other);
    await save({ watches, finds });
    if (page.gtin) await lookAgain(itemKey(watch));
  });
  findSoon();
}

const refusePage = (id, url) =>
  change("finds", async (finds) => {
    const watch = (await load("watches", {}))[id];
    const find = watch && finds[itemKey(watch)];
    if (!find?.maybe.some((m) => m.url === url)) return;
    find.maybe = find.maybe.filter((m) => m.url !== url);
    find.skip.push(url);
  });
