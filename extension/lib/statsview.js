import { barChart } from "./chart.js";
import { itemKey } from "./items.js";
import { locale, t } from "./i18n.js";
import { siteFor } from "./sites.js";
import { DAYS_KEPT, lastDays, newDay, pausesOf, priceChanges, ranked, sizeText, spentText, total } from "./stats.js";
import { call, dateTime, el } from "./ui.js";

// The Statistics tab: what PriceWatch asks the internet, how long it takes and the space it uses.

const PERIODS = { 1: "statsToday", 7: "stats7", 30: "stats30" };
const WHY = { check: "whyCheck", add: "whyAdd", find: "whyFind", search: "whySearch", used: "secondHand", flights: "typeFlights", whatsapp: "whyWhatsapp" };
const SERVICES = { "api.callmebot.com": "CallMeBot", "ignav.com": "Ignav", "api.ignav.com": "Ignav" };
const FEW_SITES = 8;
const STUCK = 90_000; // a request never takes this long: Chrome stopped it

const useOf = (why) => t(WHY[why] ?? "whyOther");
const siteName = (host) => SERVICES[host] ?? siteFor(`https://${host}/`).name;
const number = (n) => n.toLocaleString(locale());
const size = (bytes) => sizeText(bytes, locale());

const tile = (label, value) => el("div", { className: "tile" }, el("p", { className: "tile-value", textContent: value }), el("p", { className: "small muted", textContent: label }));

/** Numbers in columns. The first row names them. */
function table(head, rows) {
  const cells = (tag, values) => el("tr", {}, ...values.map((value, i) => el(tag, { className: i ? "num" : "", ...(tag === "th" && { scope: "col" }), textContent: value })));
  return el("table", { className: "stats-table" }, head && el("thead", {}, cells("th", head)), el("tbody", {}, ...rows.map((row) => cells("td", row))));
}

/** "daqui a 5 minutos" */
function soon(time) {
  const minutes = Math.max(1, Math.round((time - Date.now()) / 60_000));
  const format = new Intl.RelativeTimeFormat(locale(), { numeric: "always" });
  if (minutes < 60) return format.format(minutes, "minute");
  return minutes < 1440 ? format.format(Math.round(minutes / 60), "hour") : format.format(Math.round(minutes / 1440), "day");
}

function nowBlock({ watches, paused }, { asking = [], checks }) {
  const active = asking.filter((r) => Date.now() - r.at < STUCK);
  const waiting = checks?.left.length ?? 0;
  const next = Math.min(...watches.filter((w) => !siteFor(w.url).visitOnly && !(paused[siteFor(w.url).domain] > Date.now())).map((w) => w.nextCheck));
  const lines = active.map((r) => el("p", {}, el("strong", { textContent: siteName(r.host) }), el("span", { className: "muted", textContent: ` · ${useOf(r.why)}` })));
  if (!active.length) lines.push(el("p", { textContent: [t("statsIdle"), Number.isFinite(next) && t("statsNext", { when: soon(next) })].filter(Boolean).join(" ") }));
  if (waiting) lines.push(el("p", { className: "small muted", textContent: t("statsWaiting", { n: waiting }) }));
  const { checking, finding } = pausesOf(paused, Date.now());
  const names = (list) => list.map(({ domain, until }) => `${siteName(domain)} (${t("statsUntil", { when: dateTime(until) })})`).join(", ");
  if (checking.length) lines.push(el("p", { className: "small error", textContent: t("statsPaused", { sites: names(checking) }) }));
  if (finding.length) lines.push(el("p", { className: "small muted", textContent: t("statsPausedFind", { sites: names(finding) }) }));
  return lines;
}

function bars(period, days, keys, all) {
  if (period === 1) {
    return Array.from({ length: 24 }, (_, hour) => ({ value: all.hours[hour] ?? 0, name: `${String(hour).padStart(2, "0")}:00`, label: hour % 6 ? "" : `${hour}h` }));
  }
  return keys.map((key, i) => {
    const date = new Date(key.slice(key.indexOf(":") + 1) + "T12:00");
    const text = date.toLocaleDateString(locale(), period === 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
    return { value: days[i].n, name: date.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "short" }), label: period === 7 || (keys.length - 1 - i) % 7 === 0 ? text : "" };
  });
}

/** Every address each shop sells is kept, to look for the same product. This can be the biggest part. */
async function listsSize() {
  if (!(await caches.has("lists"))) return 0;
  const cache = await caches.open("lists");
  const sizes = await Promise.all((await cache.keys()).map(async (key) => (await (await cache.match(key)).blob()).size));
  return sizes.reduce((a, b) => a + b, 0);
}
let lists = null; // reading them is slow, so it is done once, when the tab opens

const KNOWN = { watches: ["watches"], searches: ["searches", "finds"], alerts: ["alerts"] };

async function storageRows(watches, now) {
  const { local, session } = chrome.storage;
  const [items, searches, alerts, stats, all, temporary] = await Promise.all([...Object.values(KNOWN), lastDays(DAYS_KEPT, now)].map((keys) => local.getBytesInUse(keys)).concat(local.getBytesInUse(null), session.getBytesInUse(null)));
  const prices = watches.reduce((sum, w) => sum + (w.history?.length ?? 0), 0);
  return [
    [t("storeItems", { items: number(new Set(watches.map(itemKey)).size), prices: number(prices) }), items],
    [t("storeLists"), lists ?? 0],
    [t("storeSearches"), searches],
    [t("storeAlerts"), alerts],
    [t("storeStats"), stats],
    [t("settings"), all - items - searches - alerts - stats],
    [t("storeTemporary"), temporary],
  ].filter(([, bytes]) => bytes > 0).sort((a, b) => b[1] - a[1]);
}

/** One part of the page. If it can't be drawn it says why, and the others are still shown. */
function part(className, draw) {
  try {
    return el("section", { className }, ...draw());
  } catch (error) {
    console.error(error);
    return el("section", { className }, el("p", { className: "small error", textContent: t("statsError", { reason: String(error?.message ?? error) }) }));
  }
}

export function statsPanel(root) {
  let open = false;
  let timer = null;
  let drawing = null;
  let again = false;
  let allSites = false;
  let stored = null; // the last storage part, shown until the next one is ready
  const period = () => (PERIODS[localStorage.getItem("statsPeriod")] ? Number(localStorage.getItem("statsPeriod")) : 1);

  /** One drawing at a time, and each one is always finished: requests that keep coming can't stop it. */
  function draw() {
    if (drawing) again = true;
    else {
      drawing = paint().catch((error) => {
        console.error(error);
        if (open) root.replaceChildren(part("panel", () => { throw error; }));
      }).finally(() => {
        drawing = null;
        if (again && open) update();
        again = false;
      });
    }
    return drawing;
  }

  async function paint() {
    const now = Date.now();
    const month = lastDays(DAYS_KEPT, now);
    // Only what is shown is read: the rest can be big.
    const [saved, session] = await Promise.all([chrome.storage.local.get(["watches", "paused", ...month]), chrome.storage.session.get(["asking", "checks"])]);
    if (!open) return;
    const watches = Object.values(saved.watches ?? {});
    const keys = month.slice(-period());
    const days = keys.map((key) => saved[key] ?? newDay());
    const all = total(days);
    const since = new Date(now).setHours(0, 0, 0, 0) - (period() - 1) * 86_400_000;
    const answered = all.n - all.refused - all.failed;
    const chart = el("div");
    const place = part("stack tight", () => [stored ?? el("h2", { textContent: t("statsStorage", { size: "…" }) })]);

    const key = root.contains(document.activeElement) && document.activeElement.dataset.key;
    root.replaceChildren(
      part("panel stack tight", () => [el("h2", { textContent: t("statsNow") }), ...nowBlock({ watches, paused: saved.paused ?? {} }, session)]),
      el("div", { className: "segment views" }, ...Object.entries(PERIODS).map(([n, text]) => el("button", { type: "button", "data-key": "period:" + n, "aria-pressed": Number(n) === period(), textContent: t(text), onclick: () => {
        localStorage.setItem("statsPeriod", n);
        draw();
      } }))),
      part("tiles", () => [
        tile(t("statsRequests"), number(all.n)),
        tile(t("statsAnswered"), all.n ? (answered / all.n).toLocaleString(locale(), { style: "percent", maximumFractionDigits: 0 }) : "–"),
        tile(t("statsData"), size(all.bytes)),
        tile(t("statsWorking"), spentText(all.worked, locale())),
        tile(t("statsChanges"), number(priceChanges(watches, since))),
      ]),
      ...(all.n ? [
        part("stack tight", () => {
          barChart(chart, bars(period(), days, keys, all));
          return [el("h2", { textContent: t(period() === 1 ? "statsByHour" : "statsByDay") }), chart];
        }),
        part("stack tight", () => [el("h2", { textContent: t("statsWhy") }), table([t("statsUse"), t("statsRequests"), t("statsData")], ranked(all.why).map(([why, one]) => [useOf(why), number(one.n), size(one.bytes)]))]),
        part("stack tight", () => [el("h2", { textContent: t("statsSites") }), sites(all)]),
      ] : [el("p", { className: "nothing", textContent: t("statsNone") })]),
      place,
      el("div", { className: "stack tight" },
        el("p", { className: "small muted", textContent: t("statsAbout", { days: DAYS_KEPT }) }),
        month.some((day) => saved[day]) && el("div", {}, el("button", { type: "button", "data-key": "clear", textContent: t("statsClear"), onclick: async () => {
          if (confirm(t("statsClearSure"))) await call("clearStats").then(draw, (error) => alert(error.message));
        } }))));
    if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    drawStorage(place, watches, now);
  }

  /** The space used comes after, so measuring it never holds the rest. */
  async function drawStorage(place, watches, now) {
    let rows;
    let problem;
    try {
      rows = await storageRows(watches, now);
    } catch (error) {
      problem = error;
    }
    const node = part("stack tight", () => {
      if (problem) throw problem;
      return [el("h2", { textContent: t("statsStorage", { size: size(rows.reduce((sum, [, bytes]) => sum + bytes, 0)) }) }), table(null, rows.map(([name, bytes]) => [name, size(bytes)]))];
    });
    if (!open) return;
    stored = node;
    if (place.isConnected) place.replaceChildren(node);
  }

  /** The sites asked the most, with those that refuse or fail in view. */
  function sites(all) {
    const list = ranked(all.sites);
    const row = ([host, one]) => {
      const bad = one.refused + one.failed;
      return el("tr", {},
        el("td", { textContent: siteName(host) }),
        el("td", { className: "num", textContent: number(one.n) }),
        el("td", { className: `num ${bad ? "error" : "muted"}`, textContent: number(bad) }),
        el("td", { className: "num", textContent: spentText(one.ms / one.n, locale()) }),
        el("td", { className: "num", textContent: size(one.bytes) }));
    };
    const count = allSites ? list.length : FEW_SITES;
    const head = [t("statsSite"), t("statsRequests"), t("statsBad"), t("statsAverage"), t("statsData")];
    return el("div", { className: "stack tight" },
      el("div", { className: "wide-table" }, el("table", { className: "stats-table" },
        el("thead", {}, el("tr", {}, ...head.map((text, i) => el("th", { scope: "col", className: i ? "num" : "", textContent: text })))),
        el("tbody", {}, ...list.slice(0, count).map(row)))),
      list.length > count && el("div", {}, el("button", { type: "button", "data-key": "more-sites", textContent: t("statsMore", { n: list.length - count }), onclick: () => {
        allSites = true;
        draw();
      } })));
  }

  let later = null;
  const update = () => {
    if (!open || document.visibilityState !== "visible") return;
    later ??= setTimeout(() => {
      later = null;
      if (open) draw();
    }, 300);
  };
  chrome.storage.onChanged.addListener(update);
  document.addEventListener("visibilitychange", update);

  return {
    async open() {
      open = true;
      clearInterval(timer);
      timer = setInterval(update, 30_000); // "in 5 minutes" has to follow the clock
      await draw();
      lists = await listsSize().catch(() => 0);
      update();
    },
    close() {
      open = allSites = false;
      stored = null;
      clearInterval(timer);
      root.replaceChildren();
    },
  };
}
