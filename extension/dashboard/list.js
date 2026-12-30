import { priceLevel, trend } from "../lib/engine.js";
import { isOver } from "../lib/flights/trip.js";
import { groupWatches, matches } from "../lib/groups.js";
import { t } from "../lib/i18n.js";
import { pausedUntil } from "../lib/pauses.js";
import { GROUPS, siteFor } from "../lib/sites.js";
import { removable, watchCard } from "../ui/card.js";
import { smallChart } from "../ui/charts/price.js";
import { $, el, redraw } from "../ui/dom.js";
import { group, shortList } from "../ui/lists.js";
import { removeItems } from "../ui/undo.js";
import { chooseAll, chooseCard, drawChoosing, isChoosing, startChoosing } from "./choose.js";
import { openDetail } from "./detail/detail.js";
import { hasForm, isSearched, itemsHere, sectionId, shown, state } from "./state.js";

// What you follow in the open section: searched, sorted and in groups.

const FEW_ITEMS = 8; // up to here a plain list is simpler than groups

// Each tab remembers its own order.
const keyOf = (id) => (state.tab === "products" ? "" : state.tab + ":") + id;

/** The orders and groups of the open tab, as you left them. With many items, the biggest changes come first. */
export function prepareList() {
  const { tab } = state;
  const flights = tab === "flights";
  for (const one of $("group").options) one.hidden = (hasForm() && one.value === "shop") || (one.value === "type" && (tab !== "products" || state.type));
  $("group").querySelector("[value=shop]").textContent = t(isSearched() ? "bySite" : "byShop");
  $("sort").querySelector("[value=departure]").hidden = !flights;
  $("group").value = localStorage.getItem(keyOf("group")) ?? "status";
  if ($("group").selectedOptions[0]?.hidden) $("group").value = "status";
  const usual = { flights: "departure", fuel: "price" }[tab] ?? (itemsHere().length > FEW_ITEMS ? "moves" : "new");
  $("sort").value = localStorage.getItem(keyOf("sort")) ?? usual;
  $("search").value = "";
}
for (const id of ["group", "sort"]) {
  $(id).onchange = () => {
    localStorage.setItem(keyOf(id), $(id).value);
    drawList();
  };
}
$("search").oninput = () => drawList();

/** Removes these items, with a while to undo it. */
export async function removeFromList(items) {
  try {
    await removeItems($("undo"), items);
    startChoosing(false);
  } catch (error) {
    alert(error.message);
  }
}

function card(item) {
  const look = { pausedUntil: pausedUntil(state.paused, item.url), kind: isSearched() ? state.tab : null, graph: hasForm() && smallChart(item) };
  if (isChoosing()) return chooseCard(item, look);
  return removable(watchCard(item, () => openDetail(item.id), look), item, () => removeFromList([item]));
}

function sorted(items, by, now) {
  const move = new Map(by === "moves" ? items.map((w) => [w, Math.abs(trend(w, now).ratio)]) : []);
  const order = {
    new: (a, b) => b.createdAt - a.createdAt,
    moves: (a, b) => move.get(b) - move.get(a),
    price: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
    departure: (a, b) => isOver(a) - isOver(b) || a.flight.departure.localeCompare(b.flight.departure),
  }[by];
  return items.sort(order);
}

/** What can be searched in an item, besides its title. */
const wordsOf = ({ flight, fare, fuel, offers }) => [
  flight ? `${flight.from} ${flight.to} ${fare.legs.map((leg) => leg.carrier).join(" ")}` : "",
  fuel ? `${fuel.brand ?? ""} ${fuel.place} ${fuel.address}` : "",
  ...offers.map((o) => siteFor(o.url).name),
];

function foundText(query, n) {
  if (!query) return "";
  return n ? t(n === 1 ? "foundOne" : "found", { n }) : t("foundNone", { query });
}

export function drawList() {
  const { tab } = state;
  const items = itemsHere();
  const many = items.length > FEW_ITEMS;
  const query = many ? $("search").value.trim() : "";
  const by = $("group").value;
  const isStart = sectionId() === "products"; // the only one that explains how to start
  $("empty").hidden = !isStart || items.length > 0;
  $("empty-line").hidden = isStart || items.length > 0;
  $("pace-line").hidden = tab !== "flights" || !items.length;
  $("sort").hidden = items.length < 3;
  $("group").hidden = $("search").hidden = !many;
  $("watches").classList.toggle("compact", many);

  const now = Date.now();
  const list = sorted(items.filter((w) => !query || matches(query, w.title, ...wordsOf(w))), $("sort").value, now);
  drawChoosing(items, list);
  $("found").hidden = !query;
  $("found").textContent = foundText(query, list.length);

  const className = isSearched() ? "ads" : undefined;
  redraw($("watches"), !many || query || by === "none"
    ? shortList(`${sectionId()}:items:${query}`, list, card, { first: 20, shown, className })
    : inGroups(list, by, now, className));
}

// ---------- groups ----------

const opened = new Map(); // which groups are open

/** Groups that remember if they were open. The first one starts open. */
export function groupList(view, groups, describe) {
  if (groups.length && !opened.has(view)) opened.set(view, new Set([groups[0].key]));
  const open = opened.get(view);
  return ({ key, items }) => group({
    key: `${view}:${key}`, count: items.length, open: open.has(key),
    onToggle: (isOpen) => open[isOpen ? "add" : "delete"](key), ...describe({ key, items }),
  });
}

const COUNTED = { record: { mark: "★", text: "levelRecord" }, down: { mark: "↓", text: "groupDown" }, up: { mark: "↑", text: "groupUp" } };

/** "★ 2 ↓ 14 ↑ 3": what is inside a closed group. */
function levelCounts(items, now) {
  const levels = items.map((w) => priceLevel(w, now));
  return el("span", { className: "row counts" }, ...Object.entries(COUNTED).map(([level, { mark, text }]) => {
    const n = levels.filter((one) => one === level).length;
    return n > 0 && el("span", { className: `level ${level}`, title: t(text), textContent: `${mark} ${n}` });
  }));
}

const STATUS_LOOK = {
  reached: ["groupReached", "edge-down"], record: ["groupRecord", "edge-record"], down: ["groupDown", "edge-down"], up: ["groupUp", "edge-up"],
  problem: ["groupProblem", ""], same: ["groupSame", "edge-same"],
};

function inGroups(list, by, now, className) {
  const view = `${sectionId()}:${by}`;
  const groups = groupWatches(list, by, state.paused, now);
  const describe = ({ key, items }) => {
    const content = () => {
      const cards = shortList(`${view}:${key}`, items, card, { first: 5, shown, className });
      return isChoosing() ? el("div", { className: "stack tight" }, chooseAll(items, key), cards) : cards;
    };
    if (by === "status") {
      const [title, look] = STATUS_LOOK[key];
      return { title: t(title), className: look, content };
    }
    return { title: by === "shop" ? siteFor(items[0].url).name : t(GROUPS[key]), extra: levelCounts(items, now), content };
  };
  return shortList(`${sectionId()}:groups:${by}`, groups, groupList(view, groups, describe), { first: 10, shown });
}
