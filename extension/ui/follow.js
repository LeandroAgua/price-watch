import { peopleText } from "../lib/flights/words.js";
import { currencySymbol, money } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { call } from "./call.js";
import { el, showText } from "./dom.js";
import { resaleTag } from "./tags.js";

// Starting to follow something.

const DROPS = [5, 10, 20]; // percent

function aboutOf({ flight, reading, site }) {
  if (flight) return flight.adults > 1 && peopleText(flight.adults);
  return reading.available ? site.name : `${site.name} · ${t("outOfStock")}`;
}

/** What was read from a page, with an optional target price and the button to follow it. */
export function trackForm({ url, flight, reading, site, tab, status, done }) {
  const symbol = currencySymbol(reading.currency);
  const target = el("input", {
    type: "number", min: 0.01, step: 0.01, inputMode: "decimal",
    placeholder: t("alertOptional", { symbol }), "aria-label": t("alertAt", { symbol }),
  });
  const button = el("button", { className: "primary", textContent: t("trackPrice") });
  const chips = DROPS.map((percent) => {
    const value = Math.floor(reading.price * (100 - percent)) / 100;
    const textContent = `−${percent}% · ${money(value, reading.currency)}`;
    return el("button", { type: "button", className: "chip", textContent, onclick: () => (target.value = value) });
  });
  const onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    status(t("saving"));
    try {
      done(await call("track", { url, flight, tab, target: target.value }));
    } catch (error) {
      status(error.message, true);
      button.disabled = false;
    }
  };
  const about = aboutOf({ flight, reading, site });
  const isProduct = !flight && !["homes", "cars"].includes(tab);
  return el("form", { className: "stack tight follow", onsubmit },
    el("div", { className: "row spread top nowrap" },
      el("div", { className: "grow" },
        el("p", { className: "title", textContent: reading.title }),
        about && el("p", { className: "muted small" }, about, isProduct && resaleTag({ ...reading, url }))),
      el("p", { className: "price found", textContent: money(reading.price, reading.currency) })),
    el("div", { className: "row nowrap" }, target, button),
    !flight && el("div", { className: "row" }, ...chips));
}

/** The button that follows an ad, and the line for what went wrong. */
export function followButton({ url, title }, { tab, known, className = "" }) {
  const problem = el("p", { className: "small error", role: "status", hidden: true });
  const text = t(known ? "followed" : "follow");
  const props = { type: "button", className, "data-key": "follow:" + url, disabled: known, textContent: text, "aria-label": `${text}: ${title}` };
  const button = el("button", { ...props, onclick: async () => {
    button.disabled = true;
    problem.hidden = true;
    try {
      await call("track", { url, tab });
      button.textContent = t("followed");
    } catch (error) {
      showText(problem, error.message, true);
      button.disabled = false;
    }
  } });
  return { button, problem };
}
