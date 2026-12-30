import { addBackup, addSearches, readBackup } from "./lib/backup.js";
import { listOf } from "./lib/catalog.js";
import { applyProduct, clearlyLower, money } from "./lib/engine.js";
import { checkedFlight, cleanFlightKey, FARE_VERSION, findDates, findSellers, flightUrl, isOver, readFlight, testKey } from "./lib/flights.js";
import { AppError, errorText, LANGUAGES, setLanguage, storeError, t } from "./lib/i18n.js";
import { getPage, readUrl, sleep, BlockedError, readPage } from "./lib/fetcher.js";
import { bestPage, canBuy, itemKey, join, offersOf, pageOf, sameAs, shopsFor, tabOf, toItems, TRAITS, twinOf, withoutSearches } from "./lib/items.js";
import { candidates, worthReading } from "./lib/match.js";
import { adId, cleanFilters, mergeAds, news, plan, readAds, searchKey } from "./lib/search.js";
import { adLine, adPrice, nameOf } from "./lib/searchtext.js";
import { USED_SITES, usedAds, usedSearch } from "./lib/secondhand.js";
import { cleanUrl, FLIGHTS, intervalFor, isActiveHour, siteFor, SITES, INTERVALS, PAUSE_BETWEEN_REQUESTS_MS } from "./lib/sites.js";
import { listenToRequests } from "./lib/meter.js";
import { count, dayKey, isDayKey, newDay, oldDays } from "./lib/stats.js";
import { cleanKey, cleanPhone, composeMessage, sendWhatsApp } from "./lib/whatsapp.js";

const MINUTE = 60_000;
const BLOCK_PAUSE = 24 * 60 * MINUTE;
const FAILURES_BEFORE_ALERT = 3;
const MAX_SEND_ATTEMPTS = 5;
const PAUSE_BETWEEN_MESSAGES = 15 * MINUTE;
const ALERT_LOG_SIZE = 50;
const LOOK_AGAIN = 7 * 24 * 60 * MINUTE;
const RULES = 3; // add one when the search learns something new, so every item is read and looked for again

const get = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
const set = (values) => chrome.storage.local.set(values);

const loadLanguage = async () => setLanguage((await get("settings", {})).language);

// All writes go through one queue, so two checks can never overwrite each other.
let queue = Promise.resolve();
function exclusive(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

// ---------- statistics ----------

// Requests come in groups, so they are written together a moment later.
const STATS_PAUSE = 1500;
let ended = [];
let writing = null;

const allKeys = async () => Object.keys(await chrome.storage.local.get(null));
async function writeStats() {
  const list = ended;
  ended = [];
  const days = {};
  let isNew = false;
  for (const request of list) {
    const key = dayKey(request.at);
    days[key] ??= (await get(key, null)) ?? ((isNew = true), newDay());
    count(days[key], { ...request, host: siteFor(`https://${request.host}/`).domain });
  }
  await set(days);
  if (isNew) await chrome.storage.local.remove(oldDays(await allKeys(), Date.now()));
}

listenToRequests((asking, done) => {
  chrome.storage.session.set({ asking });
  if (!done) return;
  ended.push(done);
  writing ??= sleep(STATS_PAUSE).then(() => {
    writing = null;
    statsQueue = statsQueue.then(writeStats).catch(() => {});
  });
});
let statsQueue = chrome.storage.session.set({ asking: [] }); // Chrome stopped us before: nothing is being asked now

// ---------- alerts ----------

// The number on the icon: alerts you have not looked at yet.
async function showUnseen() {
  const unseen = await get("unseen", 0);
  await chrome.action.setBadgeBackgroundColor({ color: "#2370cd" });
  await chrome.action.setBadgeTextColor({ color: "#ffffff" });
  await chrome.action.setBadgeText({ text: unseen > 99 ? "99+" : unseen ? String(unseen) : "" });
}
showUnseen();

async function addAlerts(events) {
  if (!events.length) return;
  const alerts = await get("alerts", []);
  const settings = await get("settings", {});
  for (const event of events) {
    const alert = { id: crypto.randomUUID(), at: Date.now(), ...event, attempts: 0, whatsapp: settings.apikey ? "pending" : "off" };
    alerts.unshift(alert);
    chrome.notifications.create(alert.id, {
      type: "basic",
      iconUrl: "icons/128.png",
      title: alert.title,
      message: alert.text.slice(0, 300),
    });
  }
  await set({ alerts: alerts.filter((a, i) => i < ALERT_LOG_SIZE || a.whatsapp === "pending"), unseen: (await get("unseen", 0)) + events.length });
  await showUnseen();
}

/**
 * The first alert leaves at once. Those that follow wait a little and leave
 * together, so a day of sales does not become dozens of messages.
 */
let sending = false;
async function sendPending() {
  if (sending) return;
  sending = true;
  try {
    const settings = await get("settings", {});
    const sinceLast = Date.now() - (await get("lastMessage", 0));
    if (!settings.apikey || (sinceLast >= 0 && sinceLast < PAUSE_BETWEEN_MESSAGES)) return;
    const pending = (await get("alerts", [])).filter((a) => a.whatsapp === "pending").reverse();
    if (!pending.length) return;
    let error = null;
    try {
      await sendWhatsApp(settings, composeMessage(pending));
      await set({ lastMessage: Date.now() });
    } catch (e) {
      error = storeError(e); // try again on the next tick
    }
    const ids = new Set(pending.map((a) => a.id));
    await exclusive(async () => {
      const alerts = await get("alerts", []);
      for (const alert of alerts.filter((a) => ids.has(a.id))) {
        alert.attempts += 1;
        alert.error = error;
        alert.whatsapp = !error ? "sent" : alert.attempts >= MAX_SEND_ATTEMPTS ? "failed" : "pending";
      }
      await set({ alerts });
    });
  } finally {
    sending = false;
  }
}

chrome.notifications.onClicked.addListener(async (id) => {
  const alert = (await get("alerts", [])).find((a) => a.id === id);
  if (alert?.url?.startsWith("https://")) chrome.tabs.create({ url: alert.url });
  chrome.notifications.clear(id);
});

// ---------- checks ----------

async function applyReading(watch, reading, watches = {}) {
  const now = Date.now();
  // Prices in another currency can't be compared.
  const others = offersOf(watches, itemKey(watch)).filter((w) => w.id !== watch.id && w.currency === reading.currency);
  const events = applyProduct(watch, reading, now, others);
  watch.name = reading.title;
  for (const key of TRAITS) watch[key] = reading[key] ?? watch[key];
  if (reading.fare) watch.fare = reading.fare;
  if (reading.photo) watch.photo = reading.photo;
  watch.rules = RULES;
  const settings = await get("settings", {});
  watch.lastChecked = now;
  watch.nextCheck = now + intervalFor(siteFor(watch.url), settings) * MINUTE;
  watch.failures = 0;
  watch.error = null;
  return events;
}

/** Only the first answers with your key are free, so each one is counted. */
const countCheck = () => exclusive(async () => set({ flightChecks: (await get("flightChecks", 0)) + 1 }));
const flightKey = async () => (await get("settings", {})).flightKey;
const askFlight = async (flight) => readFlight(flight, await flightKey(), countCheck);

/** Reads one page again. `asked` when it was your click: you see the errors on the page, so there is no alert. */
async function checkWatch(id, asked = false) {
  const { url, flight, price, currency } = (await get("watches", {}))[id] ?? {};
  if (!url) return;
  let reading;
  let error;
  try {
    const found = flight ? await askFlight(flight) : await readUrl(url);
    // Some sites now and then answer with the page for another country.
    if (price != null && found.currency !== currency) throw new AppError("errOtherCurrency");
    reading = found;
  } catch (e) {
    error = e;
  }
  await exclusive(async () => {
    const watches = await get("watches", {});
    const watch = watches[id];
    if (!watch) return; // deleted while we were reading
    let events = [];
    if (reading) {
      events = await applyReading(watch, reading, watches);
      pair(watches, watch);
      const { [siteFor(url).domain]: pause, ...others } = await get("paused", {});
      if (pause) await set({ paused: others }); // it answers again
    } else {
      const site = siteFor(url);
      watch.error = storeError(error);
      watch.failures = asked ? Math.max(watch.failures ?? 0, 1) : (watch.failures ?? 0) + 1;
      watch.nextCheck = Date.now() + intervalFor(site, await get("settings", {})) * MINUTE;
      if (error instanceof BlockedError) {
        const paused = await get("paused", {});
        if (!asked && !(paused[site.domain] > Date.now())) {
          events.push({ priority: "low", title: t("evBlocked", { site: site.name }), text: t("evBlockedText", { error: error.message }), url });
        }
        paused[site.domain] = Date.now() + BLOCK_PAUSE;
        await set({ paused });
      } else if (!asked && watch.failures === FAILURES_BEFORE_ALERT) {
        events.push({ priority: "low", title: t("evFailing"), text: t("evFailingText", { title: watch.title, error: error.message, n: FAILURES_BEFORE_ALERT }), url });
      }
    }
    await set({ watches });
    await addAlerts(events);
  });
  if (error) throw error;
}

/** Once per shop page: joins it with the same product in a shop you already follow. */
function pair(watches, watch) {
  if (watch.kind !== "product" || watch.paired) return;
  watch.paired = true;
  const twin = twinOf(watches, watch);
  if (!twin) return;
  // The one you followed first keeps its name.
  if (twin.createdAt <= watch.createdAt) join(watches, twin, watch);
  else join(watches, watch, twin);
}

const isPaused = (paused, watch) => paused[siteFor(watch.url).domain] > Date.now();

// ---------- checking many at once ----------

// The pages you asked to check now. It is kept for the session, because Chrome
// can stop this script half way: the next minute goes on with what is left.
const CHECK_TIME = 3 * MINUTE;
const SITES_AT_ONCE = 6;
let checks = null; // ids: { left, all }, where `all` also has those already done

const loadChecks = async () => (checks ??= (await chrome.storage.session.get("checks")).checks ?? { left: [], all: [] });
async function keepChecks(left, all = checks.all) {
  checks = { left, all };
  await chrome.storage.session.set({ checks });
}

let lines = 0; // how many are working
let deadline = 0;
const domains = new Map(); // the site of each page to check
const busy = new Set(); // the sites being read now

/** Checks one page after the other, from any site that no other line is reading. */
async function checkLine() {
  lines += 1;
  try {
    while (Date.now() < deadline) {
      const id = checks.left.find((one) => !busy.has(domains.get(one)));
      if (!id) return;
      const domain = domains.get(id);
      busy.add(domain);
      let refused = false;
      try {
        if (domain) {
          await politely({ domain });
          if (checks.left.includes(id)) await checkWatch(id, true).catch((error) => (refused = error instanceof BlockedError)); // the error is saved on the watch
        }
        // A site that refuses is not asked again for its other pages.
        await keepChecks(checks.left.filter((one) => one !== id && !(refused && domains.get(one) === domain)));
      } finally {
        busy.delete(domain);
      }
    }
  } finally {
    lines -= 1;
  }
}

/** Several sites at the same time, but one page at a time in each. Can be called again when there is more to check. */
async function runChecks() {
  await loadChecks();
  const watches = await get("watches", {});
  for (const id of checks.left) domains.set(id, watches[id] && siteFor(watches[id].url).domain);
  if (!lines) deadline = Date.now() + CHECK_TIME;
  await Promise.all(Array.from({ length: SITES_AT_ONCE - lines }, checkLine));
  if (!lines) await sendPending();
}

let running = false;
async function runDue() {
  if (running) return;
  running = true;
  await loadLanguage();
  const deadline = Date.now() + 3 * MINUTE; // Chrome stops long jobs; the rest runs next minute
  try {
    const due = Object.values(await get("watches", {}))
      // A flight saved by an older version has no options or no purchase links, so it is checked once right away.
      .filter((w) => (w.nextCheck <= Date.now() || (w.fare && w.fare.v !== FARE_VERSION && !w.error)) && !isOver(w) && !siteFor(w.url).visitOnly && isActiveHour(siteFor(w.url), new Date()))
      .sort((a, b) => a.nextCheck - b.nextCheck);
    for (const watch of due) {
      if (Date.now() > deadline || checks?.left.length) break;
      if (isPaused(await get("paused", {}), watch)) continue;
      await checkWatch(watch.id).catch(() => {}); // the error is saved on the watch
      await sleep(PAUSE_BETWEEN_REQUESTS_MS);
    }
  } finally {
    running = false;
  }
  await runSearches(deadline);
  await sendPending();
  await findShops(deadline);
  await sendPending();
}

chrome.runtime.onInstalled.addListener(() =>
  exclusive(async () => {
    const stored = await chrome.storage.local.get(null);
    const watches = withoutSearches(stored.watches ?? {});
    // Homes and cars from before version 1.25 have no photo, so they are read again soon.
    for (const watch of Object.values(watches)) if (!watch.photo && ["homes", "cars"].includes(tabOf(watch))) watch.nextCheck = 0;
    await set({ watches });
    await chrome.storage.local.remove(Object.keys(stored).filter((key) => key.startsWith("items:")));
  }));

chrome.alarms.get("tick").then((alarm) => alarm ?? chrome.alarms.create("tick", { periodInMinutes: 1 }));
chrome.alarms.onAlarm.addListener(({ name }) => (name === "tick" ? tick() : undefined));
async function tick() {
  await loadLanguage();
  await loadChecks();
  return checks.left.length ? runChecks() : runDue(); // what you asked for comes first
}

// ---------- searches for homes and cars ----------

// A saved search keeps `seen`, the ads it knows and their prices, and `news`,
// what turned up since you last opened it.

const SEARCH_EVERY = 180; // minutes, unless you chose another time
const SEARCH_TTL = 10 * MINUTE;
const USED_TTL = 180 * MINUTE;
const NEWS_LIMIT = 100;
const ADS_IN_ALERT = 5;

/** One page of results of a site. `read` takes the ads out of it. */
async function askSite(domain, url, paused, why, read) {
  const { name } = siteFor(`https://${domain}/`);
  if (paused[domain] > Date.now()) return { domain, name, url, state: "failed", error: storeError(new AppError("errPaused", { site: name })) };
  try {
    await politely({ domain });
    return { domain, name, url, state: "ok", ...read(await getPage(url, why)) };
  } catch (error) {
    if (error instanceof BlockedError) await exclusive(async () => set({ paused: { ...(await get("paused", {})), [domain]: Date.now() + BLOCK_PAUSE } }));
    return { domain, name, url, state: "failed", error: storeError(error instanceof AppError ? error : new AppError("errSearchPage", { site: name })) };
  }
}

/** Asks every site at the same time, one page each. A site that fails does not stop the others. */
async function askSites(filters, page = 1, byItself = false) {
  const paused = await get("paused", {});
  const answers = await Promise.all(plan(filters, page).map(async ({ source, domain, url }) => {
    if (!url || (byItself && !isActiveHour(siteFor(url), new Date()))) return { domain, name: siteFor(`https://${domain}/`).name, state: "left" };
    return askSite(domain, url, paused, "search", (html) => readAds(source, html, filters));
  }));
  return {
    ads: mergeAds(answers.filter((a) => a.ads)),
    sites: answers.map(({ ads, ...site }) => ({ ...site, count: ads?.length ?? 0 })),
  };
}

const readBy = ({ sites }) => sites.filter((s) => s.state === "ok").map((s) => s.domain);

/** Puts what the sites answered into a saved search, and says what is worth telling. */
async function noteSearch(search, found) {
  const { fresh, cheaper, ...known } = news(search, found.ads, readBy(found), clearlyLower);
  const every = (await get("settings", {})).interval ?? SEARCH_EVERY;
  const now = Date.now();
  const read = readBy(found).length > 0;
  Object.assign(search, read && known, { nextCheck: now + every * MINUTE, error: read ? null : found.sites.find((s) => s.error)?.error ?? null });
  if (read) search.lastChecked = now;
  const ids = [...fresh, ...cheaper].map((ad) => adId(ad.url));
  search.news = [...new Set([...ids, ...(search.news ?? [])])].slice(0, NEWS_LIMIT);
  if (!ids.length) return [];
  const lines = [...fresh.map((ad) => t("evSearchNew", { ad: adLine(ad), url: ad.url })), ...cheaper.map((ad) => t("evSearchDrop", { ad: adLine(ad), before: adPrice({ ...ad, price: ad.before }), url: ad.url }))];
  const more = lines.length > ADS_IN_ALERT ? [t("moreInApp", { n: lines.length - ADS_IN_ALERT })] : [];
  return [{ title: `🔎 ${nameOf(search.filters)}`, text: [...lines.slice(0, ADS_IN_ALERT), ...more].join("\n"), url: (fresh[0] ?? cheaper[0]).url, tab: search.filters.kind }];
}

async function runSearches(deadline) {
  const due = Object.values(await get("searches", {})).filter((s) => s.nextCheck <= Date.now()).sort((a, b) => a.nextCheck - b.nextCheck);
  for (const { id, filters } of due) {
    if (Date.now() > deadline) break;
    const found = await askSites(filters, 1, true);
    await exclusive(async () => {
      const searches = await get("searches", {});
      if (!searches[id]) return; // removed while we were asking
      const events = await noteSearch(searches[id], found);
      await set({ searches });
      await addAlerts(events);
    });
  }
}

// ---------- the same product in other shops ----------

// "finds" keeps, for each item: `left`, the shops still to look in; `at`, when
// it last started; `maybe`, pages for you to confirm; `skip`, those you refused.

/** Leaves a shop alone for a day. Only the search stops: the prices you follow there are other pages. */
async function stopLooking(site) {
  await exclusive(async () => set({ paused: { ...(await get("paused", {})), ["find:" + site.domain]: Date.now() + BLOCK_PAUSE } }));
}

/** The next shop to look in. Starts one item at a time, the newest first, and each again every week. */
const nextSearch = () =>
  exclusive(async () => {
    const [watches, finds, paused] = [await get("watches", {}), await get("finds", {}), await get("paused", {})];
    const now = Date.now();
    const items = toItems(Object.values(watches)).filter((i) => i.kind === "product");
    const keys = new Set(items.map((i) => i.key));
    for (const [key, find] of Object.entries(finds)) if (!keys.has(key) && now - find.at > 24 * 60 * MINUTE) delete finds[key];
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
      find.left = find.left.filter((domain) => !(paused[domain] > now || paused["find:" + domain] > now));
      if (!find.left.length) continue;
      next = { key, site: SITES.find((s) => s.domain === find.left[0]) };
      break;
    }
    await set({ finds, watches });
    return next;
  });

const lastAsked = new Map();
async function politely(site) {
  const at = Math.max(Date.now(), (lastAsked.get(site.domain) ?? 0) + PAUSE_BETWEEN_REQUESTS_MS);
  lastAsked.set(site.domain, at); // taken before waiting, so two at once don't leave together
  await sleep(at - Date.now());
}

/** Reads the likely pages of one shop. Returns the first with the same code, and those that only look the same. */
async function lookIn(site, offers, skip) {
  const page = bestPage(offers);
  let left = worthReading(page); // pages that are gone don't count
  const urls = candidates(await listOf(site), page).map(cleanUrl).filter((url) => !skip.has(url));
  const maybe = [];
  for (const url of urls) {
    if (!left) break;
    await politely(site);
    let reading;
    try {
      reading = await readUrl(url, "find");
    } catch (error) {
      if (error instanceof BlockedError) throw error;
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

let finding = false;
async function findShops(deadline) {
  if (finding) return;
  finding = true;
  const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20_000); // or Chrome stops us halfway through
  try {
    for (let next = await nextSearch(); next; next = Date.now() < deadline ? await nextSearch() : null) {
      const { key, site } = next;
      const offers = offersOf(await get("watches", {}), key);
      const { skip, maybe } = (await get("finds", {}))[key];
      let found = { maybe: [] };
      try {
        found = await lookIn(site, offers, new Set([...skip, ...maybe.map((m) => m.url), ...offers.map((o) => o.url)]));
      } catch (error) {
        if (error instanceof BlockedError) await stopLooking(site);
        // Otherwise the shop is left out this time. We look again next week.
      }
      await exclusive(async () => {
        const watches = await get("watches", {});
        const finds = await get("finds", {});
        const find = finds[key];
        if (!find) return;
        find.left = find.left.filter((domain) => domain !== site.domain);
        const now = offersOf(watches, key);
        let events = [];
        if (now.length && found.same) events = await addShop(watches, now[0], found.same);
        if (now.length) find.maybe.push(...found.maybe);
        await set({ watches, finds });
        await addAlerts(events);
      });
    }
  } finally {
    clearInterval(awake);
    finding = false;
  }
}

function newWatch(url, reading, more = {}) {
  return { id: crypto.randomUUID(), kind: "product", used: !!(siteFor(url).ad || reading.home), url, title: reading.title.slice(0, 200), target: null, history: [], createdAt: Date.now(), ...more };
}

/** Adds a shop to the item of `watch`, and tells you if it is cheaper there. */
async function addShop(watches, watch, { url, reading }) {
  const existing = Object.values(watches).find((w) => w.url === url);
  if (existing) {
    join(watches, watch, existing);
    return [];
  }
  const before = offersOf(watches, itemKey(watch)).filter(canBuy);
  const best = before.length ? Math.min(...before.map((o) => o.price)) : null;
  watch.item = itemKey(watch);
  const added = newWatch(url, reading, { item: watch.item, title: watch.title, target: watch.target, paired: true });
  const events = await applyReading(added, reading, watches);
  watches[added.id] = added;
  if (!events.length && added.available && best != null && clearlyLower(added.price, best)) {
    events.push({ title: t("evCheaper"), text: t("evCheaperText", { title: added.title, site: siteFor(url).name, price: money(added.price, added.currency), before: money(best, added.currency) }), url });
  }
  return events;
}

const findSoon = () => findShops(Date.now() + 3 * MINUTE).then(sendPending).catch(() => {});

/** Looks in every shop again, for example after learning the barcode. */
async function lookAgain(key) {
  const offers = offersOf(await get("watches", {}), key);
  const finds = await get("finds", {});
  finds[key] = { maybe: [], skip: [], ...finds[key], at: Date.now(), left: shopsFor(offers), rules: RULES };
  await set({ finds });
}

// ---------- shops that are read only when you visit them ----------

const VISIT_TTL = 30 * MINUTE;
const VISIT_WAIT = 1.5 * MINUTE;

async function noteVisit(pageUrl, html) {
  const url = cleanUrl(pageUrl);
  const site = siteFor(url);
  if (!site.visitOnly) return;
  let reading;
  try {
    reading = readPage(site, html, url);
  } catch {
    return; // not a product page
  }
  await chrome.storage.session.set({ ["visit:" + url]: { reading, at: Date.now() } });
  await exclusive(async () => {
    const watches = await get("watches", {});
    const watch = Object.values(watches).find((w) => w.url === url);
    if (!watch || (watch.price != null && watch.currency !== reading.currency)) return;
    const events = await applyReading(watch, reading, watches);
    pair(watches, watch);
    await set({ watches });
    await addAlerts(events);
  });
  sendPending();
}

/**
 * Reads a page for you. A shop that refuses automatic checks is read from your
 * own visit; with `open`, the page is opened for you and we wait for it.
 */
async function readForUser(url, open = false) {
  const site = siteFor(url);
  if (!site.visitOnly) return readUrl(url, "add");
  if (site.ad && !site.ad.test(new URL(url).pathname)) throw new AppError("errSingleAd", { site: site.name });
  const key = "visit:" + url;
  const visit = async () => {
    const found = (await chrome.storage.session.get(key))[key];
    return found && Date.now() - found.at < VISIT_TTL ? found.reading : null;
  };
  let reading = await visit();
  if (!reading && open) {
    await chrome.tabs.create({ url });
    const deadline = Date.now() + VISIT_WAIT;
    while (!reading && Date.now() < deadline) {
      await sleep(1000);
      reading = await visit();
    }
  }
  if (!reading) throw new AppError("errVisitFirst", { site: site.name });
  return reading;
}

// ---------- messages from the popup and dashboard ----------

// Kept outside this file's memory, which Chrome clears after a short while. Without it a flight would cost a second check.
const PREVIEW_TTL = { page: 5 * MINUTE, flight: 30 * MINUTE };

function parseTarget(target) {
  if (target == null || target === "") return null;
  const value = Number(target);
  if (!(value > 0)) throw new AppError("errTarget");
  return value;
}

/** A shop you took out of an item must not be found again. Undoing it allows it again. */
async function refuse(watches, removed, on) {
  const finds = await get("finds", {});
  for (const { watch } of removed) {
    const find = finds[itemKey(watch)];
    if (!find) continue;
    find.skip = find.skip.filter((url) => url !== watch.url);
    if (on && offersOf(watches, itemKey(watch)).length) find.skip.push(watch.url);
  }
  return finds;
}

/** What was read a moment ago, so following it does not ask again. */
async function freshPreview(url, ttl) {
  const key = "preview:" + url;
  const found = (await chrome.storage.session.get(key))[key];
  return found && Date.now() - found.at < ttl ? found.reading : null;
}

/** What to follow: a page, or a flight by its route and dates. */
function asked({ url, flight }) {
  if (flight) {
    const checked = checkedFlight(flight);
    return { url: flightUrl(checked), more: { kind: "flight", flight: checked }, read: () => askFlight(checked) };
  }
  const clean = cleanUrl(url);
  if (siteFor(clean) === FLIGHTS) throw new AppError("useFlightForm");
  return { url: clean, more: {}, read: (open) => readForUser(clean, open) };
}

const handlers = {
  seen: () =>
    exclusive(async () => {
      await set({ unseen: 0 });
      await showUnseen();
    }),

  async preview({ url, flight, open }) {
    const { url: clean, read } = asked({ url, flight });
    const site = siteFor(clean);
    const existing = Object.values(await get("watches", {})).find((w) => w.url === clean);
    if (existing) return { existing };
    const paused = await get("paused", {});
    if (paused[site.domain] > Date.now()) throw new AppError("errPaused", { site: site.name });
    const recent = flight && (await freshPreview(clean, PREVIEW_TTL.flight));
    if (recent) return { reading: recent, url: clean, site: { name: site.name } };
    const reading = await read(open);
    await chrome.storage.session.set({ ["preview:" + clean]: { reading, at: Date.now() } });
    return { reading, url: clean, site: { name: site.name } };
  },

  /** Follows a page. With `into`, it is one more shop of an item you already follow. `tab` is where you added it. */
  async track({ url, flight, target, into, open, tab }) {
    const { url: clean, more, read } = asked({ url, flight });
    const parsedTarget = parseTarget(target);
    const reading = (await freshPreview(clean, PREVIEW_TTL[flight ? "flight" : "page"])) ?? (await read(open));
    await chrome.storage.session.remove("preview:" + clean);
    const site = siteFor(clean);
    if (tab === "homes" && (site.asTold || !site.group)) reading.home = true; // the others say what they sell
    if (tab === "cars" && !reading.home) reading.car = true;
    const watch = await exclusive(async () => {
      const watches = await get("watches", {});
      const existing = Object.values(watches).find((w) => w.url === clean);
      if (into) {
        const main = watches[into];
        if (!main) throw new AppError("errNotTracked");
        if (main.currency !== reading.currency) throw new AppError("errCurrency");
        await addShop(watches, main, { url: clean, reading });
        await set({ watches });
        await lookAgain(itemKey(main)); // the new page can bring the barcode
        return main;
      }
      if (existing) return existing;
      const created = newWatch(clean, reading, { target: parsedTarget, ...more });
      const events = await applyReading(created, reading);
      watches[created.id] = created;
      pair(watches, created);
      if (parsedTarget != null) {
        for (const offer of offersOf(watches, itemKey(created))) {
          offer.target = parsedTarget;
          offer.targetMet = canBuy(offer) && offer.price <= parsedTarget;
        }
      }
      await set({ watches });
      await addAlerts(events);
      return created;
    });
    sendPending();
    findSoon();
    return watch;
  },

  /** Looks for homes or cars in several sites. `page` 2 and up bring more of the same. */
  async search({ filters, page = 1 }) {
    const f = cleanFilters(filters);
    const found = await askSites(f, page);
    if (page === 1) await chrome.storage.session.set({ searched: { key: searchKey(f), found, at: Date.now() } }); // only the last one
    return { filters: f, ...found, sites: found.sites.map((s) => ({ ...s, error: errorText(s.error) })) };
  },

  /** Keeps a search, to look for new ads from now on. What you just saw is not news. */
  async saveSearch({ filters }) {
    const f = cleanFilters(filters);
    const same = (searches) => Object.values(searches).find((s) => searchKey(s.filters) === searchKey(f));
    const existing = same(await get("searches", {}));
    if (existing) return existing.id;
    const { searched: recent } = await chrome.storage.session.get("searched");
    const found = recent?.key === searchKey(f) && Date.now() - recent.at < SEARCH_TTL ? recent.found : await askSites(f);
    return exclusive(async () => {
      const searches = await get("searches", {});
      const again = same(searches);
      if (again) return again.id;
      const search = { id: crypto.randomUUID(), filters: f, createdAt: Date.now(), seen: {}, news: [] };
      await noteSearch(search, found); // the first time there is nothing to compare with
      searches[search.id] = search;
      await set({ searches });
      return search.id;
    });
  },

  removeSearch: ({ id }) =>
    exclusive(async () => {
      const { [id]: _, ...searches } = await get("searches", {});
      await set({ searches });
    }),

  /** You opened it, so its news are seen. */
  seenSearch: ({ id }) =>
    exclusive(async () => {
      const searches = await get("searches", {});
      if (!searches[id]?.news.length) return;
      searches[id].news = [];
      await set({ searches });
    }),

  /** Forgets the numbers of the Statistics tab. */
  async clearStats() {
    ended = [];
    await statsQueue;
    await chrome.storage.local.remove((await allKeys()).filter(isDayKey));
  },

  /** Second-hand ads of an item, to look at. They are not kept with it. Null when it makes no sense to look for any. */
  async secondHand({ id }) {
    const watches = await get("watches", {});
    if (watches[id]?.kind !== "product" || watches[id].currency !== "EUR") return null; // these sites have their prices in euros
    const wanted = usedSearch(offersOf(watches, itemKey(watches[id])).map(pageOf));
    if (!wanted) return null;
    const key = "used:" + JSON.stringify(wanted);
    const kept = (await chrome.storage.session.get(key))[key];
    if (kept?.until > Date.now()) return kept.found;
    const paused = await get("paused", {});
    const answers = await Promise.all(USED_SITES.map(({ domain, url, read }) => askSite(domain, url(wanted.query), paused, "used", (html) => ({ ads: read(html) }))));
    const found = {
      ads: usedAds(answers.map((a) => a.ads ?? []), wanted),
      sites: answers.map(({ name, url, error }) => ({ name, url, error: errorText(error) })),
    };
    // When a site fails, the answer is kept for less time, so the other one is not asked at every opening.
    const ttl = answers.every((a) => a.state === "ok") ? USED_TTL : SEARCH_TTL;
    if (answers.some((a) => a.state === "ok")) await chrome.storage.session.set({ [key]: { found, until: Date.now() + ttl } });
    return found;
  },

  /** Checks an item in every shop that allows it. Fails only if all of them do. */
  async check({ id }) {
    const watches = await get("watches", {});
    if (!watches[id]) throw new AppError("errNotTracked");
    const offers = offersOf(watches, itemKey(watches[id])).filter((o) => !siteFor(o.url).visitOnly);
    const results = await Promise.allSettled(offers.map((o) => checkWatch(o.id)));
    sendPending();
    if (results.length && results.every((r) => r.status === "rejected")) throw results[0].reason;
  },

  /** Checks all these pages now, even in sites that are paused. The page follows `checks` to show how it goes. */
  async checkMany({ ids }) {
    const watches = await get("watches", {});
    await loadChecks();
    const asked = ids.filter((id) => watches[id] && !siteFor(watches[id].url).visitOnly && !isOver(watches[id]) && !checks.left.includes(id));
    // Each tab shows how its own goes, so what an earlier check of these tabs left behind goes away.
    const tabs = new Set(asked.map((id) => tabOf(watches[id])));
    const others = checks.all.filter((id) => checks.left.includes(id) || (watches[id] && !tabs.has(tabOf(watches[id]))));
    await keepChecks([...checks.left, ...asked], [...others, ...asked]);
    runChecks();
  },

  /** Leaves out the ones not checked yet. */
  async stopChecks({ ids }) {
    await loadChecks();
    const others = (list) => list.filter((id) => !ids.includes(id));
    await keepChecks(others(checks.left), others(checks.all));
  },

  /** Looks for the item in the other shops now. */
  async find({ id }) {
    await exclusive(async () => {
      const watch = (await get("watches", {}))[id];
      if (watch) await lookAgain(itemKey(watch));
    });
    findSoon();
  },

  /** Your answer about a page that looks like the same product. */
  async confirmSame({ id, url, same }) {
    await exclusive(async () => {
      const watches = await get("watches", {});
      const finds = await get("finds", {});
      const watch = watches[id];
      const find = watch && finds[itemKey(watch)];
      const page = find?.maybe.find((m) => m.url === url);
      if (!page) return;
      find.maybe = find.maybe.filter((m) => m !== page);
      if (!same) {
        find.skip.push(url);
        return set({ finds });
      }
      await addShop(watches, watch, { url, reading: page });
      // Its barcode can settle the other questions too.
      for (const other of [...find.maybe]) {
        if (sameAs(offersOf(watches, itemKey(watch)), other) !== "same") continue;
        find.maybe = find.maybe.filter((m) => m !== other);
        await addShop(watches, watch, { url: other.url, reading: other });
      }
      await set({ watches, finds });
      if (page.gtin) await lookAgain(itemKey(watch));
    });
    if (same) findSoon();
  },

  /** Changes only the fields it is given. */
  update: ({ id, title, target }) =>
    exclusive(async () => {
      const parsed = parseTarget(target);
      const watches = await get("watches", {});
      const watch = watches[id];
      if (!watch) throw new AppError("errNotTracked");
      for (const offer of offersOf(watches, itemKey(watch))) {
        if (String(title ?? "").trim()) offer.title = String(title).trim().slice(0, 200);
        if (target === undefined) continue;
        // The price is already known, so there is nothing to read again. For a flight, that would use a check.
        offer.target = parsed;
        offer.targetMet = parsed != null && canBuy(offer) && offer.price <= parsed; // you see it here, so no alert
      }
      await set({ watches });
    }),

  /** Gives back everything it removed, so the page can undo it. */
  remove: ({ ids }) =>
    exclusive(async () => {
      const watches = await get("watches", {});
      const removed = [];
      for (const id of ids.filter((id) => Object.hasOwn(watches, id))) {
        removed.push({ watch: watches[id] });
        delete watches[id];
      }
      await set({ watches, finds: await refuse(watches, removed, true) });
      return removed;
    }),

  restore: ({ removed }) =>
    exclusive(async () => {
      const watches = await get("watches", {});
      const followed = new Set(Object.values(watches).map((w) => w.url));
      for (const { watch } of removed) if (!followed.has(watch.url)) watches[watch.id] = watch; // unless followed again in the meantime
      await set({ watches, finds: await refuse(watches, removed, false) });
    }),

  /** Saves the details only if the test message is accepted. */
  async connectWhatsApp({ phone, apikey }) {
    const details = { phone: cleanPhone(phone), apikey: cleanKey(apikey) };
    await sendWhatsApp(details, `*PriceWatch*\n${t("testMessage")}`);
    await exclusive(async () => set({ settings: { ...(await get("settings", {})), ...details } }));
  },

  disconnectWhatsApp: () =>
    exclusive(async () => {
      const { phone, apikey, ...settings } = await get("settings", {});
      await set({ settings });
    }),

  async testWhatsApp() {
    const settings = await get("settings", {});
    if (!settings.apikey) throw new AppError("errNoWhatsapp");
    await sendWhatsApp(settings, `*PriceWatch*\n${t("testMessage")}`);
  },

  /** Where to buy one flight option. Asking again within half an hour uses no check. */
  async sellers({ option }) {
    const key = "sellers:" + option;
    const found = (await chrome.storage.session.get(key))[key];
    if (found && Date.now() - found.at < PREVIEW_TTL.flight) return found.groups;
    const groups = await findSellers(option, await flightKey(), countCheck);
    await chrome.storage.session.set({ [key]: { groups, at: Date.now() } });
    return groups;
  },

  /** What the days around a flight cost. Asking again within half an hour uses no check. */
  async dates({ flight }) {
    const checked = checkedFlight(flight);
    const key = "dates:" + flightUrl(checked);
    const found = (await chrome.storage.session.get(key))[key];
    if (found && Date.now() - found.at < PREVIEW_TTL.flight) return found.days;
    const days = await findDates(checked, await flightKey(), countCheck);
    await chrome.storage.session.set({ [key]: { days, at: Date.now() } });
    return days;
  },

  /** Adds what a saved copy has. Nothing you follow here is lost. */
  restoreBackup: ({ text }) =>
    exclusive(async () => {
      const copy = readBackup(text);
      const now = { watches: await get("watches", {}), finds: await get("finds", {}), settings: await get("settings", {}), flightChecks: await get("flightChecks", 0) };
      const before = toItems(Object.values(now.watches)).length;
      const joined = addBackup(now, copy);
      const mine = await get("searches", {});
      const searches = addSearches(mine, copy.searches, () => crypto.randomUUID());
      await set({ ...joined, searches });
      return toItems(Object.values(joined.watches)).length - before + Object.keys(searches).length - Object.keys(mine).length;
    }),

  /** Saves the key for flight prices only if the service knows it. */
  async connectFlights({ key }) {
    const flightKey = cleanFlightKey(key);
    await testKey(flightKey);
    await exclusive(async () => {
      const { [FLIGHTS.domain]: _, ...paused } = await get("paused", {});
      const watches = await get("watches", {});
      for (const watch of Object.values(watches)) if (watch.flight && watch.error) watch.nextCheck = Date.now();
      await set({ settings: { ...(await get("settings", {})), flightKey }, paused, watches });
    });
  },

  disconnectFlights: () =>
    exclusive(async () => {
      const { flightKey, ...settings } = await get("settings", {});
      await set({ settings });
    }),

  saveLanguage: ({ language }) =>
    exclusive(async () => {
      if (!Object.hasOwn(LANGUAGES, language)) return;
      await set({ settings: { ...(await get("settings", {})), language } });
      setLanguage(language);
    }),

  /** The same for every site. Without `minutes`, each site goes back to its own. Flights are apart, because their checks run out. */
  saveInterval: ({ minutes, flights = false }) =>
    exclusive(async () => {
      if (minutes != null && !INTERVALS.includes(minutes)) return;
      const { intervals, ...settings } = await get("settings", {}); // `intervals`, one per site, is from before version 1.14
      settings[flights ? "flightInterval" : "interval"] = minutes ?? undefined;
      const watches = await get("watches", {});
      for (const watch of Object.values(watches)) {
        if (!!watch.flight !== flights) continue;
        watch.nextCheck = (watch.lastChecked ?? Date.now()) + intervalFor(siteFor(watch.url), settings) * MINUTE;
      }
      const searches = await get("searches", {});
      if (!flights) for (const search of Object.values(searches)) search.nextCheck = (search.lastChecked ?? Date.now()) + (minutes ?? SEARCH_EVERY) * MINUTE;
      await set({ settings, watches, searches });
    }),
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Web pages can only report a visit, and only for the address they are on.
  if (!sender.url?.startsWith(chrome.runtime.getURL(""))) {
    if (message.type === "visit" && sender.url && typeof message.html === "string") {
      loadLanguage().then(() => noteVisit(sender.url, message.html)).catch(() => {});
    }
    return false;
  }
  const handler = Object.hasOwn(handlers, message.type) ? handlers[message.type] : null;
  if (!handler) return false;
  loadLanguage()
    .then(() => handler(message))
    .then((data) => respond({ data }), (error) => respond({ error: error.message }));
  return true;
});
