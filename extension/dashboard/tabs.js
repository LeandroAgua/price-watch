import { t } from "../lib/i18n.js";
import { $ } from "../ui/dom.js";
import { renderAlerts, showFewAlerts } from "./alerts.js";
import { forgetCheck } from "./checks.js";
import { stopChoosing } from "./choose.js";
import { drawList, prepareList } from "./list.js";
import * as search from "./search/panel.js";
import { drawShops } from "./shops.js";
import { hasForm, isFinding, isSearched, itemsOf, setView, state, TABS } from "./state.js";
import * as statistics from "./statistics/panel.js";

// Products, homes, cars, flights and fuel are apart: each tab has its own list and alerts.

const TEXTS = {
  products: { title: "trackedItems", search: "searchItems" },
  homes: { title: "trackedHomes", search: "searchHomes", empty: "emptyHomes" },
  cars: { title: "trackedCars", search: "searchCars", empty: "emptyCars" },
  flights: { title: "trackedFlights", search: "searchFlights", empty: "emptyFlights" },
  fuel: { title: "trackedFuel", search: "searchFuel", empty: "emptyFuel" },
};

const page = document.querySelector(".page");
const markTab = (name) => {
  for (const each of [...TABS, "stats"]) $("tab-" + each).toggleAttribute("aria-current", each === name);
};

/** Statistics is a tab with nothing to follow, so it only covers the others. */
export function showStats(on) {
  page.classList.toggle("only-stats", on);
  $("stats-side").hidden = !on;
  if (!on) return statistics.close();
  page.classList.remove("wide"); // the tab before may have been a wide one
  localStorage.setItem("tab", "stats");
  markTab("stats");
  statistics.open();
}

/** Which parts of the page this tab has. */
function showParts() {
  const searched = isSearched();
  const finding = isFinding();
  page.classList.toggle("wide", searched);
  $("views").hidden = !searched;
  $("view-search").setAttribute("aria-pressed", finding);
  $("view-following").setAttribute("aria-pressed", !finding);
  $("add-side").hidden = $("shops-section").hidden = hasForm() || finding;
  $("list-side").hidden = finding;
  $("flight-side").hidden = state.tab !== "flights";
  $("fuel-side").hidden = state.tab !== "fuel";
  $("search-side").hidden = !finding;
}

function writeTexts() {
  const texts = TEXTS[state.tab];
  const searched = isSearched();
  $("list-title").textContent = t(texts.title);
  $("search").placeholder = t(texts.search);
  $("url").placeholder = t(searched ? "pasteAd" : "pasteUrl");
  for (const id of ["search", "url"]) $(id).setAttribute("aria-label", $(id).placeholder);
  $("shops-title").textContent = t(searched ? "sitesThatWork" : "whereToSearch");
  $("empty-line").textContent = texts.empty ? t(texts.empty) : "";
}

export function openTab(name) {
  showStats(false);
  if (state.tab !== name) {
    $("add-form").hidden = $("add-status").hidden = true; // what you were adding in the other tab
    $("url").value = "";
    forgetCheck(state.tab);
  }
  state.tab = name;
  localStorage.setItem("tab", name);
  markTab(name);
  showParts();
  writeTexts();
  search.open(isSearched() ? name : null);
  prepareList();
  stopChoosing();
  showFewAlerts();
  showTab();
  drawShops();
  renderAlerts();
}

/** Draws what belongs to the open tab, and how much each one has. */
export function showTab() {
  for (const name of TABS) $("tab-" + name).querySelector(".count").textContent = itemsOf(name).length || "";
  drawList();
}

for (const name of TABS) $("tab-" + name).onclick = () => openTab(name);
$("tab-stats").onclick = () => showStats(true);
for (const view of ["search", "following"]) {
  $("view-" + view).onclick = () => {
    setView(state.tab, view);
    openTab(state.tab);
  };
}
