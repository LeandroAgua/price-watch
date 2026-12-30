import { priceLevel, trend } from "../lib/engine.js";
import { errorText } from "../lib/errors.js";
import { isOver } from "../lib/flights/trip.js";
import { flightAbout } from "../lib/flights/words.js";
import { dateTime, kmText, priceText, shortMoney } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { siteFor } from "../lib/sites.js";
import { cross, el } from "./dom.js";
import { photoBox } from "./photo.js";
import { checked, levelTag, resaleTag } from "./tags.js";

// One item in a list.

/** One plain sentence: what is happening with this item. */
export function stateOf(watch, pausedUntil) {
  if (isOver(watch)) return { text: t("flightOver") };
  if (pausedUntil > Date.now()) return { kind: "bad", text: t("pausedUntil", { date: dateTime(pausedUntil) }) };
  if (watch.error) return { kind: "bad", text: errorText(watch.error) };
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
  const { name: site, visitOnly } = siteFor(watch.url);
  const shops = watch.offers?.length ?? 1;
  let from = shops > 1 ? t("cheapestOf", { site, n: shops }) : site;
  if (watch.flight) from = flightAbout(watch);
  if (watch.fuel) from = [watch.fuel.brand, watch.fuel.place].filter(Boolean).join(" · ");
  return [
    kind === "cars" && watch.year,
    kind === "cars" && watch.km && kmText(watch.km),
    from,
    visitOnly && shops === 1 && t("visitOnly"),
    watch.maybe > 0 && t(watch.maybe === 1 ? "toConfirmOne" : "toConfirm", { n: watch.maybe }),
  ].filter(Boolean).join(" · ");
}

function stateLine(watch, pausedUntil) {
  const state = stateOf(watch, pausedUntil);
  if (!needsYou(watch, state) && watch.target == null) return null;
  const mark = { good: "✓ ", bad: "! " }[state.kind] ?? "";
  return el("span", { className: `small state ${state.kind ?? "muted"}`, textContent: mark + state.text });
}

/** An item. With `kind` ("homes" or "cars") it has a photo, and `graph` goes next to the price. */
export function watchCard(watch, onclick, { pausedUntil = 0, kind = null, graph = null } = {}) {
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
      stateLine(watch, pausedUntil)),
    graph,
    el("span", { className: "card-price" },
      el("span", { className: "price", textContent: price }),
      level && level !== "same" && levelTag(level, trend(watch, Date.now()).ratio)));
}

/** A card with a small button to remove it. */
export const removable = (card, watch, onRemove) =>
  el("div", { className: "card-row" }, card, cross(t("remove"), onRemove, "remove:" + watch.id, t("removeItem", { title: watch.title })));
