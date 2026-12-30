import { itemType } from "../lib/groups.js";
import { language, t, translatePage } from "../lib/i18n.js";
import { tabOf, toItems } from "../lib/items.js";
import { $ } from "../ui/dom.js";
import { renderFlights } from "./flights.js";
import { drawStations, fillFuelForm } from "./fuel.js";
import { openSection, showItems, showPage } from "./open.js";
import * as search from "./search/panel.js";
import { renderInterval } from "./settings/settings.js";
import { renderWhatsApp } from "./settings/whatsapp.js";
import { drawShops } from "./shops.js";
import { sectionId, state } from "./state.js";

/** Reads again what you follow, and draws it. */
export async function renderItems() {
  const { watches = {}, paused = {}, finds = {}, searches = {}, offline = false } = await chrome.storage.local.get(["watches", "paused", "finds", "searches", "offline"]);
  const pages = Object.values(watches);
  const items = toItems(pages).map((item) => ({
    ...item, maybe: finds[item.key]?.maybe.length ?? 0, type: tabOf(item) === "products" ? itemType(item) : null,
  }));
  Object.assign(state, { pages, paused, finds, items, offline });
  $("offline").checked = offline;
  $("offline-banner").hidden = !offline;
  search.update(searches, pages);
  showItems();
  drawShops();
  drawStations();
}

/** Draws the whole page, for example in another language. */
export async function renderAll() {
  translatePage();
  $("language").value = language();
  $("sort").setAttribute("aria-label", t("sortBy"));
  $("group").setAttribute("aria-label", t("groupBy"));
  $("search-types").placeholder = t("searchTypes");
  for (const id of ["search-types", "sections"]) $(id).setAttribute("aria-label", t("searchTypes"));
  $("search-shops").placeholder = t("searchShops");
  $("search-shops").setAttribute("aria-label", t("searchShops"));
  fillFuelForm();
  await Promise.all([renderItems(), renderWhatsApp(), renderFlights(), renderInterval()]);
  const covering = state.page;
  openSection(sectionId());
  if (covering) showPage(covering);
}
