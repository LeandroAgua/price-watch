import { language, t, translatePage } from "../lib/i18n.js";
import { toItems } from "../lib/items.js";
import { $ } from "../ui/dom.js";
import { renderFlights } from "./flights.js";
import { drawStations, fillFuelForm } from "./fuel.js";
import * as search from "./search/panel.js";
import { renderWhatsApp } from "./settings/whatsapp.js";
import { drawShops } from "./shops.js";
import { state } from "./state.js";
import { openTab, showStats, showTab } from "./tabs.js";

/** Reads again what you follow, and draws it. */
export async function renderItems() {
  const { watches = {}, paused = {}, finds = {}, searches = {} } = await chrome.storage.local.get(["watches", "paused", "finds", "searches"]);
  const pages = Object.values(watches);
  const items = toItems(pages).map((item) => ({ ...item, maybe: finds[item.key]?.maybe.length ?? 0 }));
  Object.assign(state, { pages, paused, finds, items });
  search.update(searches, pages);
  showTab();
  drawShops();
  drawStations();
}

/** Draws the whole page, for example in another language. */
export async function renderAll() {
  translatePage();
  $("language").value = language();
  $("sort").setAttribute("aria-label", t("sortBy"));
  $("group").setAttribute("aria-label", t("groupBy"));
  $("search-shops").placeholder = t("searchShops");
  $("search-shops").setAttribute("aria-label", t("searchShops"));
  fillFuelForm();
  await Promise.all([renderItems(), renderWhatsApp(), renderFlights()]);
  const onStats = !$("stats-side").hidden;
  openTab(state.tab);
  if (onStats) showStats(true);
}
