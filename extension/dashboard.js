import { makeBackup, readBackup } from "./lib/backup.js";
import { priceChart, smallChart } from "./lib/chart.js";
import { currencySymbol, money, priceLevel, trend } from "./lib/engine.js";
import { placeCode, placeOptions } from "./lib/airports.js";
import { daysLeft, FREE_CHECKS, isOver, isoDay, lastDay, legText, peopleText, SIGN_UP, timeText } from "./lib/flights.js";
import { followedSites, groupSites, groupWatches, matches, typeOf } from "./lib/groups.js";
import { canBuy, itemKey, shopsFor, tabOf, toItems } from "./lib/items.js";
import { errorText, language, locale, setLanguage, t, translatePage } from "./lib/i18n.js";
import { cleanUrl, FLIGHTS, GROUPS, intervalFor, INTERVALS, pastedUrl, siteFor, SITES } from "./lib/sites.js";
import { ago, call, checked, dateFinder, dateOnly, dateTime, el, flightOptions, group, keepCheckedTrue, levelTag, link, needsYou, notOfficial, photoBox, removable, removeItems, resaleTag, shortList, siteLink, stateOf, trackForm, watchCard } from "./lib/ui.js";
import { searchPanel } from "./lib/searchform.js";
import { statsPanel } from "./lib/statsview.js";
import { ACTIVATION_LINK } from "./lib/whatsapp.js";

const $ = (id) => document.getElementById(id);
const FEW_ALERTS = 4;
const load = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;

function show(node, text, isError = false) {
  node.textContent = text;
  node.classList.toggle("error", isError);
  node.hidden = !text;
}

/** Runs an action from a button and shows the result next to it. `done` is the text, or a function that gives it. */
async function act(button, output, action, done = "") {
  button.disabled = true;
  show(output, t("working"));
  try {
    await action();
    show(output, typeof done === "function" ? done() : done);
  } catch (error) {
    show(output, error.message, true);
  } finally {
    button.disabled = false;
  }
}

// ---------- follow by address ----------

/** Turns what was pasted into an address we may read, and says what comes next. */
async function allowedUrl(text, status) {
  const url = pastedUrl(text);
  const site = siteFor(url);
  if (site === FLIGHTS) throw new Error(t("useFlightForm"));
  // Has to come first: Chrome only asks right after a click. Known sites are already allowed.
  if (!(await chrome.permissions.request({ origins: [new URL(url).origin + "/*"] }))) throw new Error(t("needPermission", { site: site.name }));
  status(site.visitOnly ? t("openingPage", { site: site.name }) : t("readingPage"));
  return url;
}

$("add").onsubmit = async (event) => {
  event.preventDefault();
  const status = (text, isError) => show($("add-status"), text, isError);
  const button = $("add-button");
  $("add-form").hidden = true;
  button.disabled = true;
  try {
    const url = await allowedUrl($("url").value, status);
    const { existing, reading, site: from } = await call("preview", { url, open: true });
    if (existing) {
      status(t("alreadyTracked"));
      return openDetail(existing.id);
    }
    status("");
    const done = (watch) => {
      $("add-form").hidden = true;
      $("url").value = "";
      localStorage.setItem("view:" + tabOf(watch), "following");
      openTab(tabOf(watch)); // a home or a car goes to its own tab, wherever you pasted it
      status(t(everything.some((w) => w.key === itemKey(watch)) ? "joinedItem" : "followed"));
    };
    $("add-form").replaceChildren(trackForm({ url, reading, site: from, tab, status, done }));
    $("add-form").hidden = false;
  } catch (error) {
    status(error.message, true);
  } finally {
    button.disabled = false;
  }
};

// ---------- follow a flight ----------

const intervalText = (m) => (m < 60 ? t("everyMinutes", { n: m }) : m === 60 ? t("everyHour") : m === 1440 ? t("everyDay") : t("everyHours", { n: m / 60 }));

/** The parts about flights, here and in the settings. */
async function renderFlights() {
  const { settings = {}, flightChecks = 0, watches: saved = {} } = await chrome.storage.local.get(["settings", "flightChecks", "watches"]);
  const connected = !!settings.flightKey;
  $("flight-setup").hidden = connected;
  $("flight").hidden = $("flight-settings").hidden = !connected;
  $("flight-signup").href = SIGN_UP;
  $("places").replaceChildren(...placeOptions().map((value) => el("option", { value })));
  for (const id of ["flight-from", "flight-to"]) $(id).placeholder = t("flightPlace");
  const people = $("flight-adults").value || "1"; // drawn again when the language changes
  $("flight-adults").replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => el("option", { value: n, textContent: peopleText(n) })));
  $("flight-adults").value = people;
  $("flight-adults").setAttribute("aria-label", t("flightAdults"));
  for (const name of ["title", "aria-label"]) $("flight-swap").setAttribute(name, t("swap"));
  for (const id of ["flight-departure", "flight-back"]) Object.assign($(id), { min: isoDay(new Date()), max: lastDay() });

  const every = intervalFor(FLIGHTS, settings);
  const following = Object.values(saved).filter((w) => w.kind === "flight" && !isOver(w)).length;
  const left = (minutes) => (flightChecks >= FREE_CHECKS ? t("flightNoneLeft") : t(following > 1 ? "flightLasts" : "flightLastsOne", { n: following, time: timeText(daysLeft(following, minutes, flightChecks)) }));
  // The free checks are only worth a sentence here when few are left. The settings always show them.
  $("flight-pace").textContent = [intervalText(every), flightChecks >= FREE_CHECKS * 0.9 && left(every)].filter(Boolean).join(" · ");
  $("flight-interval").replaceChildren(...INTERVALS.map((m) => el("option", { value: m, textContent: intervalText(m) })));
  $("flight-interval").value = every;
  $("flight-left").textContent = `${t("flightUsed", { n: flightChecks, total: FREE_CHECKS.toLocaleString(locale()) })} ${left(every)}`;
}

$("flight-setup").onsubmit = (event) => {
  event.preventDefault();
  act($("flight-connect"), $("flight-message"), async () => {
    await call("connectFlights", { key: $("flight-key").value });
    $("flight-key").value = "";
    await renderFlights();
    $("flight-from").focus();
  }, t("flightConnected"));
};
/** One way hides the return date, and keeps it in case you change your mind. */
function setOneWay(on) {
  $("trip").classList.toggle("one-way", on);
  $("one-way").setAttribute("aria-pressed", on);
  $("round-trip").setAttribute("aria-pressed", !on);
  $("flight-back").required = !on;
  $("flight-back").disabled = on;
}
setOneWay(false);
$("one-way").onclick = () => setOneWay(true);
$("round-trip").onclick = () => setOneWay(false);
$("flight-swap").onclick = () => ([$("flight-from").value, $("flight-to").value] = [$("flight-to").value, $("flight-from").value]);
// The calendar opens from anywhere in the field, not only from its small icon.
for (const id of ["flight-departure", "flight-back"]) $(id).onclick = () => $(id).showPicker();
$("flight-departure").onchange = () => ($("flight-back").min = $("flight-departure").value || isoDay(new Date()));
$("flight-change").onclick = () => openSettings();
$("flight-interval").onchange = () => act($("flight-interval"), $("flight-status"), async () => {
  await call("saveInterval", { minutes: Number($("flight-interval").value), flights: true });
  await renderFlights();
}, t("saved"));
$("flight-disconnect").onclick = () => act($("flight-disconnect"), $("flight-status"), async () => {
  await call("disconnectFlights");
  await renderFlights();
});

/** Prices you asked for stay here until you follow them or put them away, so you can compare several flights. */
function showResult(flight, { reading, url, site }) {
  for (const node of $("flight-results").children) if (node.dataset.url === url) node.remove();
  const status = (text, isError) => show($("flight-message"), text, isError);
  const node = el("div", { className: "result", "data-url": url });
  const done = () => {
    node.remove();
    status(t("followed"));
  };
  const { fare } = reading;
  // Only the newest starts open, so several flights still fit one above the other.
  for (const open of $("flight-results").querySelectorAll("details[open]")) open.open = false;
  node.append(...[
    trackForm({ url, flight, reading, site, status, done }),
    el("details", { open: true }, el("summary", { textContent: t(fare.options.length > 1 ? "seeOptions" : "seeOption", { n: fare.options.length }) }), flightOptions(url, fare, reading.currency, { first: 3, shown: new Map(), url, flight })),
    dateFinder(flight, reading.price, searchFlight),
    el("button", { type: "button", className: "remove", title: t("close"), "aria-label": t("close"), textContent: "✕", onclick: () => node.remove() }),
  ].filter(Boolean));
  $("flight-results").prepend(node);
}

$("flight").onsubmit = (event) => {
  event.preventDefault();
  const code = (id) => {
    const found = placeCode($(id).value);
    if (!found) $(id).focus();
    return found;
  };
  const flight = { to: code("flight-to"), from: code("flight-from"), departure: $("flight-departure").value, back: $("flight-back").disabled ? "" : $("flight-back").value, adults: Number($("flight-adults").value), direct: $("flight-direct").checked };
  if (!flight.from || !flight.to) return show($("flight-message"), t("errPlace"), true);
  getFlight(flight);
};

/** Puts a flight in the form and gets its price. */
function searchFlight(flight) {
  $("detail").close();
  const place = (code) => placeOptions().find((option) => option.endsWith(`(${code})`)) ?? code;
  $("flight-from").value = place(flight.from);
  $("flight-to").value = place(flight.to);
  $("flight-departure").value = flight.departure;
  $("flight-back").min = flight.departure;
  if (flight.back) $("flight-back").value = flight.back;
  setOneWay(!flight.back);
  $("flight-adults").value = flight.adults;
  $("flight-direct").checked = flight.direct;
  $("flight-side").scrollIntoView({ block: "start" });
  getFlight(flight);
}

async function getFlight(flight) {
  const status = (text, isError) => show($("flight-message"), text, isError);
  const button = $("flight-search");
  button.disabled = true;
  status(t("flightSearching"));
  try {
    const answer = await call("preview", { flight });
    if (answer.existing) {
      status(t("alreadyTracked"));
      return openDetail(answer.existing.id);
    }
    showResult(flight, answer);
    status("");
  } catch (error) {
    status(error.message, true);
  } finally {
    button.disabled = false;
  }
}

// ---------- main page ----------

const FEW_ITEMS = 8; // up to here a plain list is simpler than groups
const FEW_SHOPS = 12;

const TABS = ["products", "homes", "cars", "flights"];
const SEARCHED = ["homes", "cars"]; // those with a search over several sites
let tab = "products";
let everything = []; // items: each can be followed in several shops
let watches = []; // those of the open tab
let pages = []; // every page we follow
let finds = {};
let paused = {};
const shown = new Map(); // how far each list was opened
const opened = new Map(); // which groups are open

const inTab = (w) => tabOf(w) === tab;

// Each tab remembers its own order.
const saved = (id) => (tab === "products" ? "" : tab + ":") + id;

// The texts of each tab.
const TITLES = { products: "trackedItems", homes: "trackedHomes", cars: "trackedCars", flights: "trackedFlights" };
const SEARCHES = { products: "searchItems", homes: "searchHomes", cars: "searchCars", flights: "searchFlights" };
const EMPTY = { homes: "emptyHomes", cars: "emptyCars", flights: "emptyFlights" };

const search = searchPanel({ form: $("search-form"), status: $("search-status"), output: $("search-results"), savedSection: $("saved-section"), savedList: $("saved-searches") });

/** Homes and cars have two views: the search, and what you follow. */
const isFinding = () => SEARCHED.includes(tab) && localStorage.getItem("view:" + tab) !== "following";
for (const view of ["search", "following"]) {
  $("view-" + view).onclick = () => {
    localStorage.setItem("view:" + tab, view);
    openTab(tab);
  };
}

/** Statistics is a tab with nothing to follow, so it only covers the others. */
const stats = statsPanel($("stats-side"));
function showStats(on) {
  document.querySelector(".page").classList.toggle("only-stats", on);
  $("stats-side").hidden = !on;
  $("tab-stats").toggleAttribute("aria-current", on);
  if (!on) return stats.close();
  document.querySelector(".page").classList.remove("wide"); // the tab before may have been a wide one
  localStorage.setItem("tab", "stats");
  for (const each of TABS) $("tab-" + each).removeAttribute("aria-current");
  stats.open();
}
$("tab-stats").onclick = () => showStats(true);

/** Products, homes, cars and flights are apart: each tab has its own list and alerts. */
function openTab(name) {
  showStats(false);
  if (tab !== name) {
    $("add-form").hidden = $("add-status").hidden = true; // what you were adding in the other tab
    $("url").value = "";
    checkedTabs.delete(tab);
  }
  tab = name;
  const flights = tab === "flights";
  const searched = SEARCHED.includes(tab);
  const finding = isFinding();
  localStorage.setItem("tab", tab);
  document.querySelector(".page").classList.toggle("wide", searched);
  $("views").hidden = !searched;
  $("view-search").setAttribute("aria-pressed", finding);
  $("view-following").setAttribute("aria-pressed", !finding);
  for (const each of TABS) $("tab-" + each).toggleAttribute("aria-current", each === tab);
  $("add-side").hidden = $("shops-section").hidden = flights || finding;
  $("list-side").hidden = finding;
  $("flight-side").hidden = !flights;
  $("search-side").hidden = !finding;
  search.open(searched ? tab : null);
  $("list-title").textContent = t(TITLES[tab]);
  $("search").placeholder = t(SEARCHES[tab]);
  $("url").placeholder = t(searched ? "pasteAd" : "pasteUrl");
  for (const id of ["search", "url"]) $(id).setAttribute("aria-label", $(id).placeholder);
  $("shops-title").textContent = t(searched ? "sitesThatWork" : "whereToSearch");
  $("empty-line").textContent = t(EMPTY[tab] ?? "emptyFlights");
  for (const option of $("group").options) option.hidden = (flights && option.value === "shop") || (tab !== "products" && option.value === "type");
  $("group").querySelector("[value=shop]").textContent = t(searched ? "bySite" : "byShop");
  $("sort").querySelector("[value=departure]").hidden = !flights;
  $("group").value = localStorage.getItem(saved("group")) ?? "status";
  $("sort").value = localStorage.getItem(saved("sort")) ?? (flights ? "departure" : everything.filter(inTab).length > FEW_ITEMS ? "moves" : "new");
  $("search").value = "";
  allAlerts = choosing = false;
  chosen.clear();
  showTab();
  drawShops();
  renderAlerts();
}
for (const name of TABS) $("tab-" + name).onclick = () => openTab(name);

/** Draws what belongs to the open tab. */
function showTab() {
  watches = everything.filter(inTab);
  for (const id of chosen) if (!watches.some((w) => w.id === id)) chosen.delete(id);
  if (!watches.length) choosing = false;
  for (const name of TABS) $("tab-" + name).querySelector(".count").textContent = everything.filter((w) => tabOf(w) === name).length || "";
  drawWatches();
}

/** Redraws part of the page without losing the keyboard position. */
function redraw(node, ...children) {
  const key = node.contains(document.activeElement) && document.activeElement.dataset.key;
  node.replaceChildren(...children);
  if (key) node.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

/** Groups that remember if they were open. The first one starts open. */
function groupList(view, groups, describe) {
  if (groups.length && !opened.has(view)) opened.set(view, new Set([groups[0].key]));
  const open = opened.get(view);
  return (entry) =>
    group({ key: `${view}:${entry.key}`, count: entry.items.length, open: open.has(entry.key), onToggle: (isOpen) => open[isOpen ? "add" : "delete"](entry.key), ...describe(entry) });
}

let choosing = false; // removing several at once
const chosen = new Set();
let listed = []; // what the list holds now: everything, or what you searched for

function card(w) {
  const pausedUntil = paused[siteFor(w.url).domain];
  const kind = SEARCHED.includes(tab) ? tab : null;
  const graph = w.flight && smallChart(w);
  if (!choosing) return removable(watchCard(w, () => openDetail(w.id), pausedUntil, kind, graph), w, () => remove([w]));
  const node = watchCard(w, () => {
    chosen[chosen.has(w.id) ? "delete" : "add"](w.id);
    drawWatches();
  }, pausedUntil, kind, graph);
  node.setAttribute("aria-pressed", chosen.has(w.id));
  return node;
}

/** Chooses all of these, or none if they already are. */
function chooseAll(items, key) {
  const all = items.length > 0 && items.every((w) => chosen.has(w.id));
  return el("button", { type: "button", className: "more", "data-key": "choose:" + key, disabled: !items.length, textContent: all ? t("chooseNone") : t("chooseAll", { n: items.length }), onclick: () => {
    for (const w of items) chosen[all ? "delete" : "add"](w.id);
    drawWatches();
  } });
}

function choose(on) {
  choosing = on;
  chosen.clear();
  drawWatches();
}

function drawChoosing() {
  const n = chosen.size;
  $("remove-several").hidden = choosing || watches.length < 4;
  $("choose-bar").hidden = !choosing;
  $("chosen").textContent = !n ? t("chosenNone") : n === 1 ? t("chosenOne") : t("chosen", { n });
  $("choose-all").replaceChildren(chooseAll(listed, "all"));
  $("remove-chosen").textContent = t("removeCount", { n });
  $("remove-chosen").disabled = !n;
  drawChecks();
}

async function remove(list) {
  try {
    await removeItems($("undo"), list);
    choose(false);
  } catch (error) {
    alert(error.message);
  }
}

$("remove-several").onclick = () => choose(true);
$("cancel-choose").onclick = () => choose(false);
$("remove-chosen").onclick = () => {
  const list = watches.filter((w) => chosen.has(w.id));
  if (list.length === 1 || confirm(t("confirmRemove", { n: list.length }))) remove(list);
};

let checks = { left: [], all: [] }; // the pages being checked now, because you asked
const checkedTabs = new Set(); // where a check of everything has just ended

const pagesOf = (name) => everything.filter((w) => tabOf(w) === name).flatMap((w) => w.offers);
/** How the check goes in one tab. */
function checksOf(name) {
  const ids = new Set(pagesOf(name).map((o) => o.id));
  const count = (list) => list.filter((id) => ids.has(id)).length;
  return { left: count(checks.left), total: count(checks.all) };
}

/** The pages of this tab that can be checked, and those that failed or are paused. */
const checkable = () => pagesOf(tab).filter((o) => !siteFor(o.url).visitOnly && !isOver(o));
const failed = () => checkable().filter((o) => o.error || paused[siteFor(o.url).domain] > Date.now());

async function checkPages(list) {
  if (tab === "flights" && list.length > 1) { // they use up the free checks
    const left = Math.max(0, FREE_CHECKS - (await load("flightChecks", 0)));
    if (!confirm(t("confirmFlights", { n: list.length, left: left.toLocaleString(locale()) }))) return;
  }
  checkedTabs.delete(tab);
  $("check-all").disabled = true;
  try {
    await call("checkMany", { ids: list.map((o) => o.id) });
  } catch (error) {
    alert(error.message);
  }
  drawChecks();
}
$("check-all").onclick = () => checkPages(checkable());

/** One line: how the check goes, or what failed, with the button for it. */
function drawChecks() {
  const line = $("checks");
  const n = failed().length;
  const { left, total } = checksOf(tab);
  const busy = left > 0;
  $("check-all").hidden = choosing || !checkable().length;
  $("check-all").disabled = busy;
  line.hidden = !(busy || n || checkedTabs.has(tab));
  if (line.hidden) return;
  const button = (key, onclick) => el("button", { type: "button", className: "text", "data-key": key, textContent: t(key), onclick });
  if (busy) redraw(line, t("checkingMany", { n: total - left + 1, total }), button("stop", () => call("stopChecks", { ids: pagesOf(tab).map((o) => o.id) })));
  else if (n) redraw(line, el("span", { className: "error", textContent: `! ${t(n === 1 ? "failedOne" : "failedMany", { n })}` }), button("tryAgain", () => checkPages(failed())));
  else redraw(line, `✓ ${t("allChecked")}`);
}

/** "★ 2 ↓ 14 ↑ 3": what is inside a closed group. */
function levelCounts(items, now) {
  const counts = { record: 0, down: 0, up: 0 };
  for (const w of items) counts[priceLevel(w, now)] += 1;
  const mark = { record: "★", down: "↓", up: "↑" };
  const text = { record: "levelRecord", down: "groupDown", up: "groupUp" };
  return el("span", { className: "row counts" }, ...Object.keys(mark).map((level) =>
    counts[level] > 0 && el("span", { className: `level ${level}`, title: t(text[level]), textContent: `${mark[level]} ${counts[level]}` })));
}

const STATUS_LOOK = {
  reached: ["groupReached", "edge-down"], record: ["groupRecord", "edge-record"], down: ["groupDown", "edge-down"], up: ["groupUp", "edge-up"],
  problem: ["groupProblem", ""], same: ["groupSame", "edge-same"],
};

function drawWatches() {
  const now = Date.now();
  const many = watches.length > FEW_ITEMS;
  const query = many ? $("search").value.trim() : "";
  const by = $("group").value;
  const flights = tab === "flights";
  $("empty").hidden = tab !== "products" || watches.length > 0;
  $("empty-line").hidden = tab === "products" || watches.length > 0;
  $("pace-line").hidden = !flights || !watches.length;
  $("sort").hidden = watches.length < 3;
  $("group").hidden = $("search").hidden = !many;
  $("watches").classList.toggle("compact", many);

  const move = new Map($("sort").value === "moves" ? watches.map((w) => [w, Math.abs(trend(w, now).ratio)]) : []);
  const order = {
    new: (a, b) => b.createdAt - a.createdAt,
    moves: (a, b) => move.get(b) - move.get(a),
    price: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
    departure: (a, b) => isOver(a) - isOver(b) || a.flight.departure.localeCompare(b.flight.departure),
  }[$("sort").value];
  const list = watches.filter((w) => !query || matches(query, w.title, w.flight ? `${w.flight.from} ${w.flight.to} ${w.fare.legs.map((l) => l.carrier).join(" ")}` : "", ...w.offers.map((o) => siteFor(o.url).name))).sort(order);
  listed = list;
  drawChoosing();
  $("found").hidden = !query;
  $("found").textContent = !query ? "" : list.length ? t(list.length === 1 ? "foundOne" : "found", { n: list.length }) : t("foundNone", { query });

  const className = SEARCHED.includes(tab) ? "ads" : undefined;
  if (!many || query || by === "none") {
    return redraw($("watches"), shortList(`${tab}:items:${query}`, list, card, { first: 20, shown, className }));
  }
  const groups = groupWatches(list, by, paused, now);
  const content = (g) => () => {
    const items = shortList(`${tab}:${by}:${g.key}`, g.items, card, { first: 5, shown, className });
    return choosing ? el("div", { className: "stack tight" }, chooseAll(g.items, g.key), items) : items;
  };
  const describe = {
    status: (g) => ({ title: t(STATUS_LOOK[g.key][0]), className: STATUS_LOOK[g.key][1], content: content(g) }),
    shop: (g) => ({ title: siteFor(g.items[0].url).name, extra: levelCounts(g.items, now), content: content(g) }),
    type: (g) => ({ title: t(GROUPS[g.key]), extra: levelCounts(g.items, now), content: content(g) }),
  }[by];
  redraw($("watches"), shortList(`${tab}:groups:${by}`, groups, groupList(`${tab}:${by}`, groups, describe), { first: 10, shown }));
}

/** Your shops first, then every shop by type. */
function drawShops() {
  const searched = SEARCHED.includes(tab);
  const sites = SITES.filter((s) => (tab === "homes" ? s.homes || s.group === "homes" : tab === "cars" ? s.group === "cars" || s.asTold : s.goods || !SEARCHED.includes(s.group)));
  const many = !searched && sites.length > FEW_SHOPS;
  const query = many ? $("search-shops").value.trim() : "";
  $("search-shops").hidden = !many;
  $("other-shops").hidden = searched;
  const grid = { first: 12, shown, className: "sites" };
  const followed = followedSites(pages.filter((w) => tabOf(w) === (searched ? tab : "products"))); // flights are not a shop
  const counts = new Map(followed.map(({ site, count }) => [site.domain, count]));
  const homeOf = (site) => (tab === "homes" ? site.homes : !searched && site.goods) || site.home;
  const siteOf = (site, tagged) => siteLink({ ...site, home: homeOf(site) }, counts.get(site.domain), tagged);
  const link = (site) => siteOf(site, !searched && site.resale);
  if (query) {
    const found = sites.filter((s) => matches(query, s.name, s.domain, t(GROUPS[typeOf(s)])));
    return redraw($("shops"), found.length ? shortList("shops:" + query, found, link, grid) : el("p", { className: "small muted", textContent: t("foundNone", { query }) }));
  }
  const byName = sites.sort((a, b) => a.name.localeCompare(b.name));
  if (searched) return redraw($("shops"), el("div", { className: grid.className }, ...byName.map(link)));
  const groups = groupSites(byName);
  if (followed.length) groups.unshift({ key: "followed", items: followed.map(({ site }) => site) });
  const describe = (g) => ({
    title: t(GROUPS[g.key] ?? "yourShops"),
    ...(g.key === "resale" && { extra: notOfficial() }), // once is enough for all of them
    content: () => shortList("shops:" + g.key, g.items, g.key === "resale" ? (site) => siteOf(site, false) : link, grid),
  });
  redraw($("shops"), ...groups.map(groupList("shops", groups, describe)));
}

async function renderWatches() {
  const stored = await chrome.storage.local.get(["watches", "paused", "finds", "searches"]);
  pages = Object.values(stored.watches ?? {});
  paused = stored.paused ?? {};
  finds = stored.finds ?? {};
  everything = toItems(pages).map((item) => ({ ...item, maybe: finds[item.key]?.maybe.length ?? 0 }));
  search.update(stored.searches ?? {}, pages);
  showTab();
  drawShops();
}

// Your choices stay for next time. With many items, the biggest changes come first.
for (const id of ["group", "sort"]) {
  $(id).onchange = () => {
    localStorage.setItem(saved(id), $(id).value);
    drawWatches();
  };
}
$("search").oninput = drawWatches;
$("search-shops").oninput = drawShops;

let allAlerts = false;
async function renderAlerts() {
  const alerts = (await load("alerts", [])).filter((a) => {
    if (a.tab) return a.tab === tab; // from a search
    if (!a.url) return tab === "products";
    const kind = siteFor(a.url) === FLIGHTS ? "flight" : "product";
    return inTab(pages.find((w) => w.url === a.url) ?? { url: a.url, kind });
  });
  $("alerts-section").hidden = !alerts.length || isFinding();
  $("more-alerts").hidden = allAlerts || alerts.length <= FEW_ALERTS;
  $("alerts").replaceChildren(
    ...alerts.slice(0, allAlerts ? undefined : FEW_ALERTS).map((a) => {
      const text = a.text.split("\n").filter((line) => !line.startsWith("https://")).join("\n");
      const problem = a.whatsapp === "failed" ? t("waFailed") : a.whatsapp === "pending" && a.error ? t("waRetrying") : "";
      return el("div", { className: "alert" },
        el("div", { className: "row spread" }, el("strong", {}, link(a.url, a.title)), el("span", { className: "small muted", textContent: ago(a.at) })),
        el("p", { className: "small lines", textContent: text }),
        problem && el("p", { className: "small error", textContent: `${problem} ${errorText(a.error) ?? ""}` }));
    }),
  );
}
$("more-alerts").onclick = () => {
  allAlerts = true;
  renderAlerts();
};

// ---------- one item ----------

function historyRows(record) {
  return record.history.map((h, i) => {
    const change = i ? h.p - record.history[i - 1].p : null;
    const text = change == null ? t("firstPrice") : (change > 0 ? "+" : "−") + money(Math.abs(change), record.currency);
    return el("tr", {}, el("td", { textContent: dateTime(h.t) }), el("td", { className: "num price", textContent: money(h.p, record.currency) }), el("td", { className: "num muted", textContent: text }));
  }).reverse();
}

function chartOf(record, end, target) {
  const chart = el("div");
  priceChart(chart, { history: record.history, end, currency: record.currency, target });
  return el("div", { className: "stack tight" }, chart, record.history.length > 1 && el("details", { className: "small" }, el("summary", { textContent: t("allPrices") }), el("table", {}, el("tbody", {}, ...historyRows(record)))));
}

// Parts of the open item that you unfolded. They stay so when it is drawn again.
const unfolded = new Set();

/** A part that is only built when you open it: a hidden chart has no width. */
function folded(key, title, content) {
  const node = el("details", { open: unfolded.has(key) }, el("summary", { textContent: title }));
  const fill = () => node.open && node.children.length === 1 && node.append(content());
  fill();
  node.addEventListener("toggle", () => {
    fill();
    unfolded[node.open ? "add" : "delete"](key);
  });
  return node;
}

const historyToggle = (record, end) => folded("history:" + record.id, t("history"), () => chartOf(record, end));

/** One shop of an item: its price now, and its history if it ever changed. */
function offerRow(offer, best, output, several) {
  const site = siteFor(offer.url);
  const state = offer.available === false ? t("outOfStock") : several && offer.error ? errorText(offer.error) : site.visitOnly ? t("visitOnly") : "";
  const takeOut = el("button", { type: "button", className: "remove", title: t("removeShop", { site: site.name }), "aria-label": t("removeShop", { site: site.name }), textContent: "✕", onclick: () =>
    act(takeOut, output, () => removeItems(undoInside, [{ id: offer.id, title: `${offer.title} (${site.name})` }])) });
  return el("div", { className: "listing" },
    el("div", { className: "row nowrap" },
      el("p", { className: "grow" }, link(offer.url, site.name), resaleTag(offer), state && el("span", { className: "small muted", textContent: ` · ${state}` }), several && el("span", { className: "small muted" }, " · ", checked(offer.lastChecked))),
      el("p", { className: `price ${!canBuy(offer) ? "muted" : several && offer.price === best.price ? "good" : ""}`, textContent: money(offer.price, offer.currency) }),
      several && takeOut),
    several && offer.history.length > 1 && historyToggle(offer, offer.lastChecked));
}

/** A page that might be the same product, with the two answers. */
function maybeRow(page, item, output) {
  const answer = (key, same) => {
    const button = el("button", { type: "button", "data-key": `${same}:${page.url}`, "aria-label": `${t(key)}: ${page.title}`, textContent: t(key), onclick: () => act(button, output, () => call("confirmSame", { id: item.id, url: page.url, same })) });
    return button;
  };
  const about = [
    siteFor(page.url).name, page.color, page.year,
    page.km && `${[page.km].flat().map((n) => n.toLocaleString(locale())).join("–")} km`,
    !page.available && t("outOfStock"),
    page.gtin && item.offers.some((o) => o.gtin && o.gtin !== page.gtin) && t("otherBarcode"),
  ].filter(Boolean).join(" · ");
  return el("div", { className: "listing maybe-row" },
    el("div", { className: "grow" }, link(page.url, page.title), el("p", { className: "small" }, el("span", { className: "price", textContent: money(page.price, page.currency) }), el("span", { className: "muted", textContent: ` · ${about}` }), resaleTag(page))),
    el("div", { className: "row nowrap" }, answer("yesSame", true), answer("notSame", false)));
}

const FEW_OFFERS = 5;
const FEW_QUESTIONS = 3;

/** The flights you can choose from, and what this route usually costs. */
const flightBlock = ({ id, url, flight, fare, currency, price }) =>
  el("div", { className: "stack tight" },
    fare.options ? flightOptions(id, fare, currency, { first: 5, shown, url, flight }) : el("p", { className: "small muted", textContent: t("optionsLater") }),
    ...(fare.options ? [] : fare.legs).map((leg, i) => el("p", {}, el("span", { className: "small muted", textContent: t(i ? "flightReturns" : "flightLeaves") }), el("br"), legText(leg))),
    fare.usual && el("p", { className: "small muted", textContent: t("flightUsual", { low: money(fare.usual.low, currency), high: money(fare.usual.high, currency) }) }),
    !isOver({ kind: "flight", flight }) && dateFinder(flight, price, searchFlight));

/** The shops of an item, and the pages that might be the same product. */
function shopsBlock(item, output) {
  const find = finds[item.key];
  const looking = find?.left.length ?? 0;
  const canFind = shopsFor([item.offers[0]]).length > 0;
  const several = item.offers.length > 1;
  // What the search is doing, or that it found nothing. Otherwise the list above says it all.
  const search = looking ? t(looking === 1 ? "findingLast" : "findingIn", { n: looking }) : canFind && find?.at && !several && !find.maybe.length ? t("notElsewhere") : "";
  const findNow = el("button", { type: "button", className: "text", "data-key": "find", textContent: t("findOthers"), onclick: () => act(findNow, output, () => call("find", { id: item.id })) });
  return el("div", { className: "stack tight" },
    shortList("offers:" + item.key, item.offers, (o) => offerRow(o, item.offers[0], output, several), { first: FEW_OFFERS, shown, className: "offers" }),
    find?.maybe.length > 0 && el("div", { className: "maybe" }, el("h3", { textContent: t("maybeSame") }),
      shortList("maybe:" + item.key, find.maybe, (page) => maybeRow(page, item, output), { first: FEW_QUESTIONS, shown, className: "questions" })),
    (search || canFind) && el("div", { className: "row small" }, search && el("span", { className: "muted", role: "status", textContent: search }), canFind && !looking && findNow));
}

const FEW_USED = 3;

/** One second-hand ad. Following it makes a new item, so its price stays apart from the shops. */
function usedRow(ad) {
  const known = everything.some((w) => w.offers.some((o) => o.url === cleanUrl(ad.url)));
  const problem = el("p", { className: "small error", role: "status", hidden: true });
  const follow = el("button", { type: "button", "data-key": "used:" + ad.url, disabled: known, textContent: t(known ? "followed" : "follow"), "aria-label": `${t(known ? "followed" : "follow")}: ${ad.title}`, onclick: async () => {
    follow.disabled = true;
    problem.hidden = true;
    try {
      await call("track", { url: ad.url, tab: "products" });
      follow.textContent = t("followed");
    } catch (error) {
      show(problem, error.message, true);
      follow.disabled = false;
    }
  } });
  return el("div", { className: "listing used" },
    photoBox(ad.photo && [ad.photo], "products", ad.url),
    el("div", { className: "grow" }, link(ad.url, ad.title), el("p", { className: "small muted", textContent: [siteFor(ad.url).name, ad.place].filter(Boolean).join(" · ") }), problem),
    el("p", { className: "price", textContent: money(ad.price, ad.currency) }),
    follow);
}

/** Second-hand ads of an item, asked for when you open it. */
function usedBlock(item) {
  const node = el("section", { className: "stack tight", hidden: true });
  const fill = (...content) => {
    node.replaceChildren(el("div", { className: "row" }, el("h3", { textContent: t("secondHand") }), notOfficial()), ...content);
    node.hidden = false;
  };
  const slow = setTimeout(() => fill(el("p", { className: "small muted", role: "status", textContent: t("buySearching") })), 400); // not for what we already have
  call("secondHand", { id: item.id }).then((found) => {
    clearTimeout(slow);
    if (!found) return void (node.hidden = true);
    const failed = found.sites.filter((s) => s.error);
    fill(
      found.ads.length ? shortList("used:" + item.key, found.ads, usedRow, { first: FEW_USED, shown, className: "offers" }) : failed.length < found.sites.length && el("p", { className: "small muted", textContent: t("secondHandNone") }),
      ...failed.map((s) => el("p", { className: "small error", textContent: s.error })),
      el("p", { className: "small" }, ...found.sites.flatMap((s, i) => [i > 0 && " · ", link(s.url, t("seeOn", { site: s.name }))]).filter(Boolean)));
  }).catch((error) => {
    clearTimeout(slow);
    fill(el("p", { className: "small error", textContent: error.message }));
  });
  return node;
}
let used = { key: null, node: null }; // kept while the same item is open, so it is not asked again

// The undo bar for one shop. It lives inside the dialog, which covers the one on the page.
const undoInside = el("div", { className: "row nowrap undo", hidden: true });
let undoFor = null;
let detailOf = null; // draws again the shops of the item that is open

/** Draws again without moving what you are looking at, or the button you are on. */
function keepPlace(dialog, draw) {
  const top = dialog.querySelector(".dialog-body")?.scrollTop ?? 0;
  const key = dialog.contains(document.activeElement) && document.activeElement.dataset.key;
  draw();
  const body = dialog.querySelector(".dialog-body");
  if (!body) return;
  body.scrollTop = top;
  // An answered question takes its button away with it.
  if (!key) return void (document.activeElement === document.body && body.focus({ preventScroll: true }));
  const same = [...dialog.querySelectorAll("[data-key]")].find((node) => node.dataset.key === key);
  (same ?? dialog.querySelector(".maybe button") ?? body).focus({ preventScroll: true });
}

async function openDetail(id) {
  const saved = await load("watches", {});
  if (!saved[id]) return;
  finds = await load("finds", {});
  const watch = toItems(Object.values(saved)).find((i) => i.key === itemKey(saved[id]));
  const product = watch.kind === "product";
  const site = siteFor(watch.url);
  const paused = await load("paused", {});
  const dialog = $("detail");
  const output = el("p", { className: "small", hidden: true, role: "status" });
  const state = stateOf(watch, paused[site.domain]);
  const button = (key, props = {}) => el("button", { type: "button", textContent: t(key), ...props });

  const target = el("input", { type: "number", min: 0.01, step: 0.01, value: watch.target ?? "", placeholder: t("lowestPlaceholder") });
  const saveTarget = el("button", { className: "primary", textContent: t("save") });
  const targetForm = el("form", { className: "row end", onsubmit: (event) => {
    event.preventDefault();
    act(saveTarget, output, async () => {
      await call("update", { id, target: target.value });
      await openDetail(id);
    });
  } }, el("label", { className: "grow" }, el("span", { textContent: t("alertAt", { symbol: currencySymbol(watch.currency) }) }), target), saveTarget);

  const name = el("input", { value: watch.title, maxLength: 200, required: true });
  const rename = el("button", { textContent: t("save") });
  const renameForm = el("form", { className: "row end", onsubmit: (event) => {
    event.preventDefault();
    act(rename, output, async () => {
      await call("update", { id, title: name.value });
      await openDetail(id);
    });
  } }, el("label", { className: "grow" }, el("span", { textContent: t("name") }), name), rename);

  const check = button("checkNow", { onclick: () => act(check, output, async () => {
    if (watch.offers.every((o) => siteFor(o.url).visitOnly)) return void chrome.tabs.create({ url: watch.url }); // opening it is the check
    await call("check", { id });
    await openDetail(id);
  }) });
  const removeThis = button("remove", { onclick: () => {
    dialog.close();
    remove([watch]);
  } });

  const other = el("input", { autocomplete: "off", spellcheck: false, placeholder: "https://…", required: true });
  const joinOther = el("button", { textContent: t("join") });
  const joinForm = product && el("form", { className: "row end", onsubmit: (event) => {
    event.preventDefault();
    act(joinOther, output, async () => {
      const url = await allowedUrl(other.value, (text) => show(output, text));
      await call("track", { url, into: watch.offers[0].id, open: true });
      await openDetail(id);
    }, t("joinedShop"));
  } }, el("label", { className: "grow" }, el("span", { textContent: t({ homes: "addHomeHint", cars: "addCarHint" }[tabOf(watch)] ?? "addShopHint") }), other), joinOther);

  if (undoFor !== watch.key) undoInside.hidden = true;
  undoFor = watch.key;
  if (product && (!dialog.open || used.key !== watch.key)) used = { key: watch.key, node: tabOf(watch) === "products" ? usedBlock(watch) : null };
  const shops = el("div");
  let drawn = "";
  const drawShopsOf = (item) => {
    const now = JSON.stringify([item.offers, finds[item.key]]);
    if (!product || now === drawn) return; // most changes are about other items
    drawn = now;
    keepPlace(dialog, () => shops.replaceChildren(shopsBlock(item, output)));
  };
  drawShopsOf(watch);
  const seen = watch.offers.map((o) => o.id).join();
  detailOf = () => {
    const item = dialog.open && everything.find((w) => w.key === watch.key);
    if (!item) return;
    // A new shop can change the best price, so everything is drawn again, unless you are writing.
    const busy = dialog.contains(document.activeElement) && document.activeElement.matches("input");
    if (!busy && item.offers.map((o) => o.id).join() !== seen) openDetail(item.id);
    else drawShopsOf(item);
  };

  const history = el("div", {}, el("h3", { textContent: t("priceHistory") }), chartOf(watch, watch.lastChecked, watch.target)); // with several shops, the lowest price among them

  const draw = () => dialog.replaceChildren(
    el("header", { className: "dialog-head" },
      el("div", { className: "row spread top nowrap" }, el("h2", { className: "title", textContent: watch.title }), el("button", { type: "button", className: "remove", title: t("close"), "aria-label": t("close"), "data-key": "close", textContent: "✕", onclick: () => dialog.close() })),
      el("div", { className: "row" }, el("p", { className: "price big", textContent: money(watch.price, watch.currency) }), priceLevel(watch, Date.now()) !== "same" && levelTag(priceLevel(watch, Date.now()), trend(watch, Date.now()).ratio), watch.flight?.adults > 1 && el("span", { className: "small muted", textContent: t("totalFor", { people: peopleText(watch.flight.adults) }) })),
      output),
    el("div", { className: "dialog-body stack", tabIndex: -1, autofocus: true }, // so the keyboard scrolls it
      watch.photo && photoBox([watch.photo], tabOf(watch), watch.url),
      needsYou(watch, state) && el("p", { className: state.kind ?? "muted", textContent: state.text }),
      history,
      !product && el("p", { className: "small" }, link(watch.url, t("flightOpenGoogle"))),
      watch.flight && flightBlock(watch),
      product && shops,
      undoInside,
      product && used.node,
      targetForm,
      el("div", { className: "row" }, check, removeThis, !(watch.offers?.length > 1) && el("span", { className: "small muted" }, checked(watch.lastChecked))),
      folded("more", t("moreOptions"), () => el("div", { className: "stack" }, joinForm, renameForm))));
  if (dialog.open) return keepPlace(dialog, draw);
  draw();
  dialog.showModal();
}

// ---------- settings ----------

async function renderWhatsApp() {
  const { phone, apikey } = await load("settings", {});
  $("connect").hidden = !!apikey;
  $("connected").hidden = !apikey;
  $("setup").hidden = !!apikey;
  $("connected-text").textContent = apikey ? `✓ ${t("connectedTo", { phone })}` : "";
  $("activate").href = ACTIVATION_LINK;
}

$("whatsapp").onsubmit = (event) => {
  event.preventDefault();
  act($("connect-now"), $("whatsapp-status"), async () => {
    await call("connectWhatsApp", { phone: $("phone").value, apikey: $("apikey").value });
    $("phone").value = $("apikey").value = "";
    await renderWhatsApp();
  }, t("testAccepted"));
};
$("test").onclick = () => act($("test"), $("whatsapp-status"), () => call("testWhatsApp"), t("testAccepted"));
$("disconnect").onclick = () => act($("disconnect"), $("whatsapp-status"), async () => {
  await call("disconnectWhatsApp");
  await renderWhatsApp();
}, t("whatsappOff"));

/** One choice for every site. Automatic follows what each site needs: cars change more often than shops. */
async function renderInterval() {
  const { interval } = await load("settings", {});
  $("interval").replaceChildren(
    el("option", { value: "", textContent: t("everyAuto") }),
    ...INTERVALS.map((m) => el("option", { value: m, textContent: intervalText(m) })));
  $("interval").value = interval ?? "";
}
$("interval").onchange = () => act($("interval"), $("interval-status"), () => call("saveInterval", { minutes: Number($("interval").value) || null }), t("saved"));

// ---------- a copy of what you follow ----------

$("backup").onclick = () => act($("backup"), $("backup-status"), async () => {
  const file = new Blob([makeBackup(await chrome.storage.local.get(["watches", "finds", "searches", "settings", "flightChecks"]), Date.now())], { type: "application/json" });
  const save = el("a", { href: URL.createObjectURL(file), download: `pricewatch-${isoDay(new Date())}.json` });
  save.click();
  setTimeout(() => URL.revokeObjectURL(save.href), 60_000);
}, t("backupSaved"));

let copy = null; // the file you chose, until you confirm
function chooseCopy(file) {
  copy = file;
  $("restore-now").hidden = !copy;
}
$("restore").onclick = () => $("restore-file").click();
$("restore-file").onchange = () => act($("restore"), $("backup-status"), async () => {
  const [file] = $("restore-file").files;
  $("restore-file").value = ""; // so the same file can be chosen again
  chooseCopy(null);
  if (!file) return;
  const text = await file.text();
  const { watches: inside, savedAt } = readBackup(text);
  const addresses = Object.values(inside).filter((w) => w.kind !== "flight").map((w) => w.url);
  chooseCopy({ text, origins: [...new Set(addresses.map((url) => new URL(url).origin + "/*"))] });
  $("restore-now").textContent = t("restoreItems", { n: toItems(Object.values(inside)).length, date: savedAt ? dateOnly(savedAt) : "?" });
});
$("restore-now").onclick = () => {
  const { text, origins } = copy;
  // Shops you allowed one by one have to be allowed again in a new Chrome. It only asks when some are missing.
  const allowed = origins.length ? chrome.permissions.request({ origins }) : true;
  let added;
  act($("restore-now"), $("backup-status"), async () => {
    if (!(await allowed)) throw new Error(t("restoreNeedsPermission"));
    added = await call("restoreBackup", { text });
    chooseCopy(null);
    setLanguage((await load("settings", {})).language);
    await renderAll();
    await renderInterval();
  }, () => t("restored", { n: added }));
};

async function openSettings() {
  chooseCopy(null);
  show($("backup-status"), "");
  show($("whatsapp-status"), "");
  show($("interval-status"), "");
  show($("flight-status"), "");
  await renderInterval();
  $("settings").showModal();
}
$("open-settings").onclick = openSettings;
$("open-whatsapp").onclick = openSettings;
$("close-settings").onclick = () => $("settings").close();
$("language").onchange = async () => {
  setLanguage($("language").value);
  await call("saveLanguage", { language: language() });
  show($("whatsapp-status"), "");
  await renderAll();
  await renderInterval();
};

// A click on the dark area around a dialog closes it. Its own scrollbar and edges also count as "dialog", so we look at the position.
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("mousedown", ({ target, clientX: x, clientY: y }) => {
    const box = dialog.getBoundingClientRect();
    if (target === dialog && (x < box.left || x > box.right || y < box.top || y > box.bottom)) dialog.close();
  });
}
$("detail").addEventListener("close", () => unfolded.clear());

async function renderAll() {
  translatePage();
  $("language").value = language();
  $("sort").setAttribute("aria-label", t("sortBy"));
  $("group").setAttribute("aria-label", t("groupBy"));
  $("search-shops").placeholder = t("searchShops");
  $("search-shops").setAttribute("aria-label", t("searchShops"));
  await Promise.all([renderWatches(), renderWhatsApp(), renderFlights()]);
  const onStats = !$("stats-side").hidden;
  openTab(tab);
  if (onStats) showStats(true);
}

setLanguage((await load("settings", {})).language);
// An item opened from an alert or the popup brings its own tab.
const wanted = (await load("watches", {}))[location.hash.slice(1)];
const first = wanted ? tabOf(wanted) : localStorage.getItem("tab");
if (TABS.includes(first)) tab = first;
checks = (await chrome.storage.session.get("checks")).checks ?? checks;
await renderAll();
if (first === "stats") showStats(true);
keepCheckedTrue();
let later;
chrome.storage.onChanged.addListener((changes) => {
  if (changes.checks) {
    const before = TABS.filter((name) => checksOf(name).left);
    checks = changes.checks.newValue ?? { left: [], all: [] };
    for (const name of before) if (!checksOf(name).left && checksOf(name).total) checkedTabs.add(name); // and not stopped
    drawChecks();
  }
  if (changes.watches || changes.paused || changes.finds || changes.searches) {
    clearTimeout(later);
    later = setTimeout(async () => {
      await renderWatches();
      detailOf?.();
    }, 200);
  }
  if (changes.flightChecks || changes.watches) renderFlights();
  if (changes.alerts) {
    renderAlerts();
    if (document.visibilityState === "visible") call("seen").catch(() => {});
  }
});
call("seen").catch(() => {});
if (location.hash) openDetail(location.hash.slice(1));
