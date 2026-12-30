import { money } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { tabOf } from "../../lib/items.js";
import { cleanUrl, siteFor } from "../../lib/sites.js";
import { call } from "../../ui/call.js";
import { el, link, note } from "../../ui/dom.js";
import { followButton } from "../../ui/follow.js";
import { shortList } from "../../ui/lists.js";
import { photoBox } from "../../ui/photo.js";
import { notOfficial } from "../../ui/tags.js";
import { shown, state } from "../state.js";

// Second-hand ads of a product, asked for when you open it.

const FEW_ADS = 3;
const SLOW = 400; // so what we already have shows no "searching"

/** One ad. Following it makes a new item, so its price stays apart from the shops. */
function adRow(ad) {
  const known = state.items.some((item) => item.offers.some((o) => o.url === cleanUrl(ad.url)));
  const { button, problem } = followButton(ad, { tab: "products", known });
  return el("div", { className: "listing used" },
    photoBox(ad.photo && [ad.photo], "products", ad.url),
    el("div", { className: "grow" }, link(ad.url, ad.title), note([siteFor(ad.url).name, ad.place].filter(Boolean).join(" · ")), problem),
    el("p", { className: "price", textContent: money(ad.price, ad.currency) }),
    button);
}

function answer(item, { ads, sites }) {
  const failed = sites.filter((s) => s.error);
  const none = failed.length < sites.length && note(t("secondHandNone"));
  const links = sites.flatMap((s, i) => [i > 0 && " · ", link(s.url, t("seeOn", { site: s.name }))]);
  return [
    ads.length ? shortList("used:" + item.key, ads, adRow, { first: FEW_ADS, shown, className: "offers" }) : none,
    ...failed.map((s) => note(s.error, "error")),
    el("p", { className: "small" }, ...links),
  ].filter(Boolean);
}

function ask(item) {
  const node = el("section", { className: "stack tight", hidden: true });
  const fill = (...content) => {
    node.replaceChildren(el("div", { className: "row" }, el("h3", { textContent: t("secondHand") }), notOfficial()), ...content);
    node.hidden = false;
  };
  const slow = setTimeout(() => fill(note(t("buySearching"), "muted", { role: "status" })), SLOW);
  call("secondHand", { id: item.id })
    .finally(() => clearTimeout(slow))
    .then((found) => (found ? fill(...answer(item, found)) : (node.hidden = true)))
    .catch((error) => fill(note(error.message, "error")));
  return node;
}

let last = { key: null, node: null };

/** The part with the ads. It is kept while the same item stays open, so it is not asked again. */
export function secondHand(item, isOpening) {
  if (isOpening || last.key !== item.key) last = { key: item.key, node: tabOf(item) === "products" ? ask(item) : null };
  return last.node;
}
