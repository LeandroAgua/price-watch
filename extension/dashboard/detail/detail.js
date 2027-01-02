import { priceLevel, trend } from "../../lib/engine.js";
import { isOver } from "../../lib/flights/trip.js";
import { legText, peopleText } from "../../lib/flights/words.js";
import { currencySymbol, money, priceText } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { itemKey, tabOf, toItems } from "../../lib/items.js";
import { problemsOf, problemStory } from "../../lib/problems.js";
import { siteFor } from "../../lib/sites.js";
import { load } from "../../lib/storage.js";
import { act, call } from "../../ui/call.js";
import { needsYou, stateOf } from "../../ui/card.js";
import { $, cross, el, findKey, focusedKey, link, note, showText } from "../../ui/dom.js";
import { dateFinder, fillTimes, flightOptions } from "../../ui/flights.js";
import { photoBox, productPhoto } from "../../ui/photo.js";
import { checked, levelTag } from "../../ui/tags.js";
import { allowedUrl } from "../add.js";
import { searchFlight } from "../flights.js";
import { removeFromList } from "../list.js";
import { shown, state } from "../state.js";
import { chartOf, folded, foldAll } from "./history.js";
import { secondHand } from "./second-hand.js";
import { shopsBlock, undoFor } from "./shops.js";

// One item, in a window over the list.

const dialog = $("detail");
dialog.addEventListener("close", foldAll);

let open = null; // the item that is open: its key, the ids of its pages, and how to draw its shops again

/** Draws again without moving what you are looking at, or the button you are on. */
function keepPlace(draw) {
  const top = dialog.querySelector(".dialog-body")?.scrollTop ?? 0;
  const key = focusedKey(dialog);
  draw();
  const body = dialog.querySelector(".dialog-body");
  if (!body) return;
  body.scrollTop = top;
  if (key) (findKey(dialog, key) ?? dialog.querySelector(".maybe button") ?? body).focus({ preventScroll: true });
  else if (document.activeElement === document.body) body.focus({ preventScroll: true }); // an answered question takes its button away with it
}

/** A form with one field. `save` gets what was written. */
function oneField({ label, button, output, save, done, primary, ...props }) {
  const field = el("input", props);
  const send = el("button", { ...(primary && { className: "primary" }), textContent: button });
  const onsubmit = (event) => {
    event.preventDefault();
    act(send, output, () => save(field.value), done);
  };
  return el("form", { className: "row end", onsubmit },
    el("label", { className: "grow" }, el("span", { textContent: label }), field), send);
}

const targetForm = ({ id, kind, target, currency }, output) => oneField({
  type: "number", min: 0.01, step: kind === "fuel" ? 0.001 : 0.01, value: target ?? "", placeholder: t("lowestPlaceholder"), primary: true, output,
  label: t("alertAt", { symbol: currencySymbol(currency) }), button: t("save"),
  save: async (value) => {
    await call("update", { id, target: value });
    await openDetail(id);
  },
});

const renameForm = ({ id, title }, output) => oneField({
  value: title, maxLength: 200, required: true, output, label: t("name"), button: t("save"),
  save: async (value) => {
    await call("update", { id, title: value });
    await openDetail(id);
  },
});

/** Adds one more shop to the item. */
const joinForm = (item, output) => oneField({
  autocomplete: "off", spellcheck: false, placeholder: "https://…", required: true, output,
  label: t({ homes: "addHomeHint", cars: "addCarHint" }[tabOf(item)] ?? "addShopHint"), button: t("join"), done: t("joinedShop"),
  save: async (value) => {
    const url = await allowedUrl(value, (text) => showText(output, text));
    await call("track", { url, into: item.offers[0].id });
    await openDetail(item.id);
  },
});

/** Checking it now and removing it. */
function actions(item, output) {
  const check = el("button", { type: "button", textContent: t("checkNow"), onclick: () => act(check, output, async () => {
    await call("check", { id: item.id });
    await openDetail(item.id);
  }) });
  const remove = el("button", { type: "button", textContent: t("remove"), onclick: () => {
    dialog.close();
    removeFromList([item]);
  } });
  const several = item.offers.length > 1; // then each shop says when it was checked
  return el("div", { className: "row" }, !item.offers.every((o) => siteFor(o.url).refuses) && check, remove, !several && el("span", { className: "small muted" }, checked(item.lastChecked)));
}

/** The time of day of a flight. Saving asks for the new price, so it only works after you change something. */
function timesForm({ id, flight }, output) {
  const now = { leaves: flight.leaves ?? "", returns: flight.returns ?? "" };
  const pick = (leg, label) => fillTimes(el("select", { "data-key": "time:" + leg, onchange: noteChange }), label, now[leg]);
  const save = el("button", { className: "primary", textContent: t("save"), disabled: true });
  const about = note(t("timesRestart"), "muted", { hidden: true });
  function noteChange() {
    const changed = leaves.value !== now.leaves || returns.value !== now.returns;
    save.disabled = !changed;
    about.hidden = !changed;
  }
  const leaves = pick("leaves", "flightLeavesWhen");
  const returns = pick("returns", "flightReturnsWhen");
  const onsubmit = (event) => {
    event.preventDefault();
    act(save, output, async () => {
      await call("changeTimes", { id, leaves: leaves.value, returns: returns.value });
      await openDetail(id);
    });
  };
  const field = (select, text) => el("label", { className: "grow" }, el("span", { textContent: t(text) }), select);
  return el("form", { className: "stack tight times", onsubmit },
    el("div", { className: "row end" }, field(leaves, "flightLeavesWhen"), flight.back && field(returns, "flightReturnsWhen"), save),
    about);
}

/** The flights you can choose from, and what this route usually costs. */
function flightBlock(item, output) {
  const { id, url, flight, fare, currency, price } = item;
  const over = isOver({ kind: "flight", flight });
  const { options, legs, usual } = fare;
  const legRow = (leg, i) => el("p", {}, el("span", { className: "small muted", textContent: t(i ? "flightReturns" : "flightLeaves") }), el("br"), legText(leg));
  return el("div", { className: "stack tight" },
    !over && timesForm(item, output),
    ...(options ? [flightOptions(id, fare, currency, { first: 5, shown, url, flight })] : [note(t("optionsLater")), ...legs.map(legRow)]),
    usual && note(t("flightUsual", { low: money(usual.low, currency), high: money(usual.high, currency) })),
    !over && dateFinder(flight, price, searchFlight));
}

function header(item, output) {
  const now = Date.now();
  const level = priceLevel(item, now);
  const adults = item.flight?.adults;
  return el("header", { className: "dialog-head" },
    el("div", { className: "row spread top nowrap" },
      el("h2", { className: "title", textContent: item.title }),
      cross(t("close"), () => dialog.close(), "close")),
    el("div", { className: "row" },
      el("p", { className: "price big", textContent: priceText(item) }),
      level !== "same" && levelTag(level, trend(item, now).ratio),
      adults > 1 && el("span", { className: "small muted", textContent: t("totalFor", { people: peopleText(adults) }) })),
    output);
}

/** Draws the shops of an item in `node`, only when they changed: most changes are about other items. */
function shopsDrawer(node, output) {
  let drawn = "";
  return (item) => {
    const now = JSON.stringify([item.offers, state.finds[item.key], state.paused]);
    if (now === drawn) return;
    drawn = now;
    keepPlace(() => node.replaceChildren(shopsBlock(item, output)));
  };
}

export async function openDetail(id) {
  const saved = await load("watches", {});
  if (!saved[id]) return;
  state.finds = await load("finds", {});
  const item = toItems(Object.values(saved)).find((one) => one.key === itemKey(saved[id]));
  const problems = problemsOf(item, (state.paused = await load("paused", {})));
  const now = stateOf(item, problems);
  if (now.kind === "bad" && item.offers.length === 1) now.text = problemStory(problems[0]); // with several, each shop says its own
  const output = el("p", { className: "small", hidden: true, role: "status" });
  const undo = undoFor(item.key);

  let shops = [];
  let drawShops = () => {};
  if (item.kind === "product") {
    const list = el("div");
    drawShops = shopsDrawer(list, output);
    shops = [list, undo, secondHand(item, !dialog.open)];
    drawShops(item);
  } else if (item.fuel) {
    shops = [el("p", { className: "small" }, [item.fuel.brand, item.fuel.address].filter(Boolean).join(" · "), " · ", link(item.url, t("openMap"))), undo];
  } else shops = [el("p", { className: "small" }, link(item.url, t("flightOpenGoogle"))), item.flight && flightBlock(item, output), undo];
  open = { key: item.key, ids: idsOf(item), drawShops };

  // With several shops, the graph has the lowest price among them.
  const history = el("div", {}, el("h3", { textContent: t("priceHistory") }), chartOf(item, item.lastChecked, item.target));
  const more = () => el("div", { className: "stack" }, item.kind === "product" && joinForm(item, output), renameForm(item, output));
  const draw = () => dialog.replaceChildren(
    header(item, output),
    el("div", { className: "dialog-body stack", tabIndex: -1, autofocus: true }, // so the keyboard scrolls it
      item.photo && (tabOf(item) === "products" ? productPhoto(item.offers.map((o) => o.photo).filter(Boolean), item.url) : photoBox([item.photo], tabOf(item), item.url)),
      needsYou(item, now) && el("p", { className: now.kind ?? "muted", textContent: now.text }),
      history,
      ...shops,
      targetForm(item, output),
      actions(item, output),
      folded("more", t("moreOptions"), more)));
  if (dialog.open) return keepPlace(draw);
  draw();
  dialog.showModal();
}

const idsOf = (item) => item.offers.map((o) => o.id).join();

/** What you follow changed. */
export function refreshDetail() {
  const item = dialog.open && open && state.items.find((one) => one.key === open.key);
  if (!item) return;
  // A new shop can change the best price, so everything is drawn again, unless you are writing.
  const writing = dialog.contains(document.activeElement) && document.activeElement.matches("input");
  if (!writing && idsOf(item) !== open.ids) openDetail(item.id);
  else open.drawShops(item);
}
