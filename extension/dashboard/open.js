import { t } from "../lib/i18n.js";
import { $ } from "../ui/dom.js";
import { renderAlerts, showFewAlerts } from "./alerts.js";
import { forgetCheck } from "./checks.js";
import { stopChoosing } from "./choose.js";
import { drawList, prepareList } from "./list.js";
import * as search from "./search/panel.js";
import { sectionOf } from "./sections.js";
import { drawShops } from "./shops.js";
import { drawSidebar, openMenu } from "./sidebar.js";
import { hasForm, isFinding, isSearched, sectionId, setView, state } from "./state.js";
import * as statistics from "./statistics/panel.js";

// Opening a section: each one has its own list, shops and alerts.

const TEXTS = {
  products: { title: "trackedItems", search: "searchItems", empty: "emptyType" },
  homes: { title: "trackedHomes", search: "searchHomes", empty: "emptyHomes" },
  cars: { title: "trackedCars", search: "searchCars", empty: "emptyCars" },
  flights: { title: "trackedFlights", search: "searchFlights", empty: "emptyFlights" },
  fuel: { title: "trackedFuel", search: "searchFuel", empty: "emptyFuel" },
};

const page = document.querySelector(".page");

/** Pages with nothing to follow. They only cover the open section. */
export const PAGES = ["stats", "settings"];

export function showPage(name) {
  page.classList.toggle("covered", !!name);
  for (const each of PAGES) $(`${each}-side`).hidden = each !== name;
  state.page = name;
  if (name !== "stats") statistics.close();
  if (!name) return;
  page.classList.remove("wide"); // the section before may have been a wide one
  localStorage.setItem("tab", name);
  drawSidebar();
  if (name === "stats") statistics.open();
}

/** Which parts of the page this section has. */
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
  $("empty-line").textContent = t(texts.empty);
}

export function openSection(id) {
  const { tab, type } = sectionOf(id) ?? sectionOf("products");
  showPage(null);
  if (state.tab !== tab) {
    $("add-form").hidden = $("add-status").hidden = true; // what you were adding in the other one
    $("url").value = "";
    forgetCheck(state.tab);
  }
  Object.assign(state, { tab, type });
  localStorage.setItem("tab", sectionId());
  showParts();
  writeTexts();
  search.open(isSearched() ? tab : null);
  prepareList();
  stopChoosing();
  showFewAlerts();
  showItems();
  drawShops();
  renderAlerts();
}

/** Draws what you follow in the open section, and how much each one has. */
export function showItems() {
  drawSidebar();
  drawList();
}

$("tab-stats").onclick = () => {
  openMenu(false);
  showPage("stats");
};
for (const view of ["search", "following"]) {
  $("view-" + view).onclick = () => {
    setView(state.tab, view);
    openSection(state.tab);
  };
}
