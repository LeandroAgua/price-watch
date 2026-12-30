import { t } from "../lib/i18n.js";
import { watchCard } from "../ui/card.js";
import { $, el } from "../ui/dom.js";
import { drawChecks } from "./checks.js";
import { drawList, removeFromList } from "./list.js";
import { itemsOf, state } from "./state.js";

// Removing several items at once.

const FEW = 4; // with less than this it is easier one by one

let choosing = false;
const chosen = new Set();

export const isChoosing = () => choosing;

export function stopChoosing() {
  choosing = false;
  chosen.clear();
}

export function startChoosing(on) {
  stopChoosing();
  choosing = on;
  drawList();
}

function toggle(items, on) {
  for (const { id } of items) chosen[on ? "add" : "delete"](id);
  drawList();
}

/** The card of an item, that you choose with a click. */
export function chooseCard(item, look) {
  const isChosen = chosen.has(item.id);
  const node = watchCard(item, () => toggle([item], !chosen.has(item.id)), look);
  node.setAttribute("aria-pressed", isChosen);
  return node;
}

/** Chooses all of these, or none if they already are. */
export function chooseAll(items, key) {
  const all = items.length > 0 && items.every((w) => chosen.has(w.id));
  const textContent = all ? t("chooseNone") : t("chooseAll", { n: items.length });
  return el("button", { type: "button", className: "more", "data-key": "choose:" + key, disabled: !items.length, textContent, onclick: () => toggle(items, !all) });
}

/** The bar at the bottom. `items` are those of the tab, and `listed` those in sight: all of them, or what you searched for. */
export function drawChoosing(items, listed) {
  for (const id of chosen) if (!items.some((w) => w.id === id)) chosen.delete(id);
  if (!items.length) choosing = false;
  const n = chosen.size;
  $("remove-several").hidden = choosing || items.length < FEW;
  $("choose-bar").hidden = !choosing;
  $("chosen").textContent = !n ? t("chosenNone") : n === 1 ? t("chosenOne") : t("chosen", { n });
  $("choose-all").replaceChildren(chooseAll(listed, "all"));
  $("remove-chosen").textContent = t("removeCount", { n });
  $("remove-chosen").disabled = !n;
  drawChecks();
}

$("remove-several").onclick = () => startChoosing(true);
$("cancel-choose").onclick = () => startChoosing(false);
$("remove-chosen").onclick = () => {
  const list = itemsOf(state.tab).filter((w) => chosen.has(w.id));
  if (list.length === 1 || confirm(t("confirmRemove", { n: list.length }))) removeFromList(list);
};
