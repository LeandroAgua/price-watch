import { priceLevel, trend } from "../lib/engine.js";
import { isOver } from "../lib/flights/trip.js";
import { flightAbout } from "../lib/flights/words.js";
import { kmText, priceText, shortMoney } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { isStuck, problemsLine, problemsOf } from "../lib/problems.js";
import { siteFor } from "../lib/sites.js";
import { cross, el } from "./dom.js";
import { photoBox } from "./photo.js";
import { checked, levelTag, resaleTag } from "./tags.js";

// One item in a list.

/** One plain sentence: what is happening with this item. `problems` are those of its shops. */
export function stateOf(watch, problems) {
  if (isOver(watch)) return { text: t("flightOver") };
  if (isStuck(watch, problems)) return { kind: "bad", text: problemsLine(watch, problems) };
  if (watch.available === false) return { text: t("soldOutNow") };
  if (watch.target == null) return { text: t("willTellLowest") };
  const target = priceText(watch, watch.target);
  if (watch.price <= watch.target) return { kind: "good", text: t("targetMet", { target }) };
  return { text: t("willTellTarget", { target, gap: priceText(watch, watch.price - watch.target) }) };
}

/** Only what needs you, not the sentence that is the same for every item. */
export const needsYou = (watch, state) => !!state.kind || isOver(watch) || watch.available === false;

/** Where the price is from, and what else matters. */
function aboutOf(watch, kind) {
  const { name: site, refuses } = siteFor(watch.url);
  const shops = watch.offers?.length ?? 1;
  let from = shops > 1 ? t("cheapestOf", { site, n: shops }) : site;
  if (watch.flight) from = flightAbout(watch);
  if (watch.fuel) from = [watch.fuel.brand, watch.fuel.place].filter(Boolean).join(" · ");
  return [
    kind === "cars" && watch.year,
    kind === "cars" && watch.km && kmText(watch.km),
    from,
    refuses && t("notChecked"),
    watch.maybe > 0 && t(watch.maybe === 1 ? "toConfirmOne" : "toConfirm", { n: watch.maybe }),
  ].filter(Boolean).join(" · ");
}

function stateLines(watch, problems) {
  const state = stateOf(watch, problems);
  const line = ({ kind, text }) => el("span", { className: `small state ${kind ?? "muted"}`, textContent: ({ good: "✓ ", bad: "! " }[kind] ?? "") + text });
  // The other shops still have a price, so what will be tried again soon is not worth a line.
  const some = isStuck(watch, problems) ? [] : problems.filter((one) => !one.waiting);
  return [
    (needsYou(watch, state) || watch.target != null) && line(state),
    some.length > 0 && line({ kind: "bad", text: problemsLine(watch, some) }),
  ];
}

/** An item. `paused` has the sites that refused us. With `kind` ("homes" or "cars") it has a photo, and `graph` goes next to the price. */
export function watchCard(watch, onclick, { paused = {}, kind = null, graph = null } = {}) {
  const price = watch.price == null ? "–" : kind ? shortMoney(watch.price, watch.currency) : priceText(watch); // no cents in a house
  const level = watch.price == null ? null : priceLevel(watch, Date.now());
  const seen = checked((watch.offers?.[0] ?? watch).lastChecked); // of the price shown, not of the other shops
  const options = watch.fare?.options?.length ?? 0;
  const className = `card ${kind ? "ad" : ""} ${level ? "edge-" + level : ""}`;
  return el("button", { type: "button", "data-key": watch.id, className, onclick },
    kind && photoBox(watch.photo && [watch.photo], kind),
    el("span", { className: "card-main" },
      el("span", { className: "title", textContent: watch.title }),
      el("span", { className: "small muted" },
        aboutOf(watch, kind),
        options > 1 && el("span", { className: "see", textContent: ` · ${t("seeOptions", { n: options })} ›` }),
        seen && " · ", seen, resaleTag(watch)),
      ...stateLines(watch, problemsOf(watch, paused))),
    graph,
    el("span", { className: "card-price" },
      el("span", { className: "price", textContent: price }),
      level && level !== "same" && levelTag(level, trend(watch, Date.now()).ratio)));
}

/** A card with a small button to remove it. */
export const removable = (card, watch, onRemove) =>
  el("div", { className: "card-row" }, card, cross(t("remove"), onRemove, "remove:" + watch.id, t("removeItem", { title: watch.title })));
