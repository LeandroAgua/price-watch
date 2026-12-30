import { t } from "../../lib/i18n.js";
import { DAYS_KEPT, lastDays, newDay, total } from "../../lib/stats.js";
import { DAY } from "../../lib/time.js";
import { call } from "../../ui/call.js";
import { $, el, note, redraw } from "../../ui/dom.js";
import { nowBlock } from "./now.js";
import { part } from "./parts.js";
import { chartPart, sitesPart, tiles, whyPart } from "./requests.js";
import { measureLists, storagePart } from "./storage.js";

// The Statistics tab: what PriceWatch asks the internet, how long it takes and the space it uses.

const PERIODS = { 1: "statsToday", 7: "stats7", 30: "stats30" };
const REDRAW_AFTER = 300;
const CLOCK = 30_000; // "in 5 minutes" has to follow the clock

const root = $("stats-side");
let isOpen = false;
let timer = null;
let allSites = false;
let stored = null; // the last storage part, shown until the next one is ready

const period = () => {
  const saved = localStorage.getItem("statsPeriod");
  return PERIODS[saved] ? Number(saved) : 1;
};

// ---------- when to draw ----------

let drawing = null;
let again = false;

/** One drawing at a time, and each one is always finished: requests that keep coming can't stop it. */
function draw() {
  if (drawing) again = true;
  else {
    drawing = paint().catch((error) => {
      if (isOpen) root.replaceChildren(part("panel", () => { throw error; }));
    }).finally(() => {
      drawing = null;
      if (again) update();
      again = false;
    });
  }
  return drawing;
}

let later = null;

function update() {
  if (!isOpen || document.visibilityState !== "visible") return;
  later ??= setTimeout(() => {
    later = null;
    if (isOpen) draw();
  }, REDRAW_AFTER);
}
chrome.storage.onChanged.addListener(update);
document.addEventListener("visibilitychange", update);

export async function open() {
  isOpen = true;
  clearInterval(timer);
  timer = setInterval(update, CLOCK);
  await draw();
  await measureLists();
  update();
}

export function close() {
  isOpen = allSites = false;
  stored = null;
  clearInterval(timer);
  root.replaceChildren();
}

// ---------- what to draw ----------

function periodButtons() {
  const choose = (n) => {
    localStorage.setItem("statsPeriod", n);
    draw();
  };
  return el("div", { className: "segment views" }, ...Object.entries(PERIODS).map(([n, text]) =>
    el("button", { type: "button", "data-key": "period:" + n, "aria-pressed": Number(n) === period(), textContent: t(text), onclick: () => choose(n) })));
}

const clearButton = () => el("button", { type: "button", "data-key": "clear", textContent: t("statsClear"), onclick: async () => {
  if (confirm(t("statsClearSure"))) await call("clearStats").then(draw, (error) => alert(error.message));
} });

function showAllSites() {
  allSites = true;
  draw();
}

async function paint() {
  const now = Date.now();
  const month = lastDays(DAYS_KEPT, now);
  // Only what is shown is read: the rest can be big.
  const [saved, session] = await Promise.all([
    chrome.storage.local.get(["watches", "paused", ...month]),
    chrome.storage.session.get(["asking", "checks"]),
  ]);
  if (!isOpen) return;
  const { paused = {} } = saved;
  const watches = Object.values(saved.watches ?? {});
  const keys = month.slice(-period());
  const days = keys.map((key) => saved[key] ?? newDay());
  const all = total(days);
  const since = new Date(now).setHours(0, 0, 0, 0) - (period() - 1) * DAY;
  const place = el("section", { className: "stack tight" }, stored ?? el("h2", { textContent: t("statsStorage", { size: "…" }) }));

  redraw(root,
    part("panel stack tight", () => [el("h2", { textContent: t("statsNow") }), ...nowBlock(watches, paused, session)]),
    periodButtons(),
    part("tiles", () => tiles(all, watches, since)),
    ...(all.n ? [
      part("stack tight", () => chartPart(keys, days, all)),
      part("stack tight", () => whyPart(all)),
      part("stack tight", () => sitesPart(all, allSites, showAllSites)),
    ] : [el("p", { className: "nothing", textContent: t("statsNone") })]),
    place,
    el("div", { className: "stack tight" },
      note(t("statsAbout", { days: DAYS_KEPT })),
      month.some((day) => saved[day]) && el("div", {}, clearButton())));

  // The space used comes after, so measuring it never holds the rest.
  storagePart(watches, now).then((node) => {
    if (!isOpen) return;
    stored = node;
    if (place.isConnected) place.replaceChildren(node);
  });
}
