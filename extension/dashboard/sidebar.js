import { matches } from "../lib/groups.js";
import { t } from "../lib/i18n.js";
import { $, el, note, redraw } from "../ui/dom.js";
import { shortList } from "../ui/lists.js";
import { openSection } from "./open.js";
import { sectionOf, SECTIONS } from "./sections.js";
import { itemsOf, sectionId, shown, state } from "./state.js";

// The list on the side. It is made for hundreds of types: those you follow come first,
// the others are one click away, and the search finds any of them.

const MOST = 8; // types shown at once inside a tab
const TO_START = 5; // types shown when you follow none
const MOST_TABS = 12;
const MOST_FOUND = 20;
const MORE = 20;

const PAGE_NAMES = { stats: "tabStats", settings: "settings" };
const isOpen = (section) => !state.page && section.id === sectionId();

/** How many items each section has, counted once for all. */
function countItems() {
  const counts = new Map();
  for (const { id, tab, parent } of SECTIONS) {
    if (parent) continue;
    const items = itemsOf(tab);
    counts.set(id, items.length);
    for (const { type } of items) if (type) counts.set(`${id}:${type}`, (counts.get(`${id}:${type}`) ?? 0) + 1);
  }
  return counts;
}

function row(section, count) {
  return el("button", {
    type: "button", className: "section", "data-key": "section:" + section.id, ...(isOpen(section) && { "aria-current": "page" }),
    onclick: () => {
      $("search-types").value = "";
      openMenu(false);
      openSection(section.id);
    },
  }, el("span", { className: "grow", textContent: t(section.text) }),
  count > 0 && el("span", { className: "count", textContent: count }));
}

/** The ones you follow first, the biggest at the top. The open one always shows, and only moves up if it would be hidden. */
function inOrder(sections, counts, most, visible) {
  const size = (section) => counts.get(section.id) ?? 0;
  const sorted = [...sections].sort((a, b) => size(b) - size(a));
  const first = Math.min(most, sorted.filter(size).length || TO_START);
  const open = sorted.findIndex(isOpen);
  if (open < Math.max(first, visible)) return { sorted, first };
  sorted.splice(first, 0, ...sorted.splice(open, 1));
  return { sorted, first: first + 1 };
}

function typesOf(parent, counts) {
  const types = SECTIONS.filter((section) => section.parent === parent.id);
  if (!types.length) return null;
  const key = "types:" + parent.id;
  const { sorted, first } = inOrder(types, counts, MOST, shown.get(key) ?? 0);
  return typeList(key, sorted, first, (section) => row(section, counts.get(section.id)));
}

/** Opens a few more each time, and closes again so the tabs below are never far. */
function typeList(key, sections, first, draw) {
  const count = Math.max(first, shown.get(key) ?? 0);
  const button = (id, textContent, to) => el("button", { type: "button", className: "more", "data-key": `${id}:${key}`, textContent, onclick: () => {
    shown.set(key, to);
    drawSidebar();
  } });
  return el("div", {},
    el("div", { className: "types" }, ...sections.slice(0, count).map(draw)),
    count < sections.length && button("more", t("showMoreCount", { n: sections.length - count }), count + MORE),
    count > first && button("fewer", t("showFewer"), 0));
}

function foundTypes(query, counts) {
  const found = SECTIONS.filter((section) => matches(query, t(section.text)));
  if (!found.length) return note(t("foundNone", { query }));
  const draw = (section) => row(section, counts.get(section.id));
  return shortList("types?" + query, found, draw, { first: MOST_FOUND, className: "types-found" });
}

let lastOpen = null;
const scrollToOpen = () => $("sections").querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
/** Only when another section opens: until then you may be looking at another part of the list. */
function showOpen() {
  const open = state.page ?? sectionId();
  if (open !== lastOpen) scrollToOpen();
  lastOpen = open;
}

export function drawSidebar() {
  const counts = countItems();
  const query = $("search-types").value.trim();
  const tabs = SECTIONS.filter((section) => !section.parent);
  const tab = (section) => el("div", {}, row(section, counts.get(section.id)), typesOf(section, counts));
  redraw($("sections"), query ? foundTypes(query, counts) : shortList("tabs", tabs, tab, { first: MOST_TABS, shown, className: "tabs" }));
  for (const name of Object.keys(PAGE_NAMES)) $("tab-" + name).toggleAttribute("aria-current", name === state.page);
  $("here").textContent = t(PAGE_NAMES[state.page] ?? sectionOf(sectionId()).text);
  $("menu").textContent = `☰ ${$("here").textContent}`;
  showOpen();
}

/** On a small screen the list opens over the page. */
export function openMenu(on) {
  $("sidebar").classList.toggle("open", on);
  $("menu").setAttribute("aria-expanded", on);
  if (on) scrollToOpen();
}
const isMenuOpen = () => $("sidebar").classList.contains("open");
document.addEventListener("click", ({ target }) => isMenuOpen() && target.isConnected && !$("sidebar").contains(target) && openMenu(false));
document.addEventListener("keydown", ({ key }) => {
  if (key !== "Escape" || !isMenuOpen()) return;
  openMenu(false);
  $("menu").focus();
});
$("menu").onclick = () => openMenu(!isMenuOpen());

$("search-types").oninput = drawSidebar;
$("search-types").onkeydown = ({ key }) => {
  if (key === "Enter" && $("search-types").value.trim()) $("sections").querySelector(".section")?.click();
};
