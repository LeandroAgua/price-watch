import { kmText, money } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { canBuy, shopsFor } from "../../lib/items.js";
import { problemOf, problemStory } from "../../lib/problems.js";
import { siteFor } from "../../lib/sites.js";
import { act, call } from "../../ui/call.js";
import { cross, el, link } from "../../ui/dom.js";
import { shortList } from "../../ui/lists.js";
import { checked, resaleTag } from "../../ui/tags.js";
import { removeItems } from "../../ui/undo.js";
import { shown, state } from "../state.js";
import { historyToggle } from "./history.js";

// The shops of an item, and the pages that might be the same product.

const FEW_OFFERS = 5;
const FEW_QUESTIONS = 3;

// The undo bar for one shop. It lives inside the dialog, which covers the one on the page.
const undo = el("div", { className: "row nowrap undo", hidden: true });
let undoKey = null;

export function undoFor(key) {
  if (undoKey !== key) undo.hidden = true;
  undoKey = key;
  return undo;
}

function stateOf(offer, site) {
  if (site.refuses) return t("notChecked");
  return offer.available === false ? t("outOfStock") : "";
}

/** One shop of an item: its price now, and its history if it ever changed. */
function offerRow(offer, best, output, several) {
  const site = siteFor(offer.url);
  const about = stateOf(offer, site);
  const problem = several && problemOf(offer, state.paused); // with one shop, it is at the top
  const kind = !canBuy(offer) ? "muted" : several && offer.price === best.price ? "good" : "";
  const takeOut = cross(t("removeShop", { site: site.name }), () =>
    act(takeOut, output, () => removeItems(undo, [{ id: offer.id, title: `${offer.title} (${site.name})` }])));
  return el("div", { className: "listing" },
    el("div", { className: "row nowrap" },
      el("p", { className: "grow" },
        link(offer.url, site.name), resaleTag(offer),
        about && el("span", { className: "small muted", textContent: ` · ${about}` }),
        several && el("span", { className: "small muted" }, " · ", checked(offer.lastChecked)),
        problem && el("span", { className: `small problem ${problem.waiting ? "muted" : "error"}`, textContent: problemStory(problem) })),
      el("p", { className: `price ${kind}`, textContent: money(offer.price, offer.currency) }),
      several && takeOut),
    several && offer.history.length > 1 && historyToggle(offer, offer.lastChecked));
}

/** A page that might be the same product, with the two answers. */
function maybeRow(page, item, output) {
  const answer = (key, same) => {
    const button = el("button", {
      type: "button", "data-key": `${same}:${page.url}`, "aria-label": `${t(key)}: ${page.title}`, textContent: t(key),
      onclick: () => act(button, output, () => call("confirmSame", { id: item.id, url: page.url, same })),
    });
    return button;
  };
  const about = [
    siteFor(page.url).name, page.color, page.year,
    page.km && kmText(page.km),
    !page.available && t("outOfStock"),
    page.gtin && item.offers.some((o) => o.gtin && o.gtin !== page.gtin) && t("otherBarcode"),
  ].filter(Boolean).join(" · ");
  return el("div", { className: "listing maybe-row" },
    el("div", { className: "grow" },
      link(page.url, page.title),
      el("p", { className: "small" },
        el("span", { className: "price", textContent: money(page.price, page.currency) }),
        el("span", { className: "muted", textContent: ` · ${about}` }), resaleTag(page))),
    el("div", { className: "row nowrap" }, answer("yesSame", true), answer("notSame", false)));
}

/** What the search in other shops is doing, or that it found nothing. Otherwise the list above says it all. */
function searchText(item, find, canFind) {
  const looking = state.offline ? 0 : (find?.left.length ?? 0);
  if (looking) return t(looking === 1 ? "findingLast" : "findingIn", { n: looking });
  return canFind && find?.at && !find.left.length && item.offers.length === 1 && !find.maybe.length ? t("notElsewhere") : "";
}

export function shopsBlock(item, output) {
  const { key, offers } = item;
  const find = state.finds[key];
  const canFind = shopsFor([offers[0]]).length > 0;
  const text = searchText(item, find, canFind);
  const lastProblem = offers.findLastIndex((o) => problemOf(o, state.paused)); // none of them is hidden
  const findNow = el("button", {
    type: "button", className: "text", "data-key": "find", textContent: t("findOthers"),
    onclick: () => act(findNow, output, () => call("find", { id: item.id })),
  });
  return el("div", { className: "stack tight" },
    shortList("offers:" + key, offers, (o) => offerRow(o, offers[0], output, offers.length > 1), { first: Math.max(FEW_OFFERS, lastProblem + 1), shown, className: "offers" }),
    find?.maybe.length > 0 && el("div", { className: "maybe" },
      el("h3", { textContent: t("maybeSame") }),
      shortList("maybe:" + key, find.maybe, (page) => maybeRow(page, item, output), { first: FEW_QUESTIONS, shown, className: "questions" })),
    (text || canFind) && el("div", { className: "row small" },
      text && el("span", { className: "muted", role: "status", textContent: text }),
      canFind && !find?.left.length && findNow));
}
