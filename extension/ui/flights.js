import { clearlyLower } from "../lib/engine.js";
import { DAYS_AROUND } from "../lib/flights/service.js";
import { carriersOf, datesText, legShort, legText } from "../lib/flights/words.js";
import { money, shortMoney } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { call } from "./call.js";
import { el, link, note, option } from "./dom.js";
import { shortList } from "./lists.js";

// The options of a flight, where to buy each one, and the cheaper days around it.

const TIME_NAMES = { "": "anyTime", morning: "morning", afternoon: "afternoon", evening: "evening" };
/** Fills in a choice of the time of day, and keeps what it had. */
export function fillTimes(select, label, value = select.value) {
  select.replaceChildren(...Object.entries(TIME_NAMES).map(([time, text]) => option(time, t(text))));
  select.value = value;
  select.title = t("timesAbout");
  select.setAttribute("aria-label", t(label));
  return select;
}

const AIRLINES = 6;
const FEW_SELLERS = 4;
const FEW_DATES = 5;

/** Asks something when you press `button`, and puts the answer in `place`. The button stays only if it fails. */
async function askInto(place, button, ask, failed) {
  button.disabled = true;
  place.hidden = false;
  place.replaceChildren(note(t("buySearching")));
  try {
    place.replaceChildren(...(await ask()));
    button.hidden = true;
  } catch (error) {
    place.replaceChildren(failed(error.message));
    button.disabled = false;
  }
}

const sellerLink = ({ name, agency, fare, price, currency, url }) =>
  el("a", { className: "button seller", href: url, target: "_blank", rel: "noreferrer" },
    el("span", { className: "grow" },
      el("span", { className: "title", textContent: name }),
      el("span", { className: "small muted", textContent: [fare, agency && t("agency")].filter(Boolean).map((x) => ` · ${x}`).join("") })),
    el("span", { className: "price", textContent: `${price ? shortMoney(price, currency) : ""} ↗` }));

/** Where one option is sold. Some trips are two purchases: one group for each. */
async function sellersOf(id) {
  const groups = await call("sellers", { option: id });
  const several = groups.length > 1;
  const titleOf = (legs) => legs.map((leg) => t(leg === "inbound" ? "flightReturns" : "flightLeaves")).join(" + ");
  return [
    several && el("p", { className: "small", textContent: t("buySeveral", { n: groups.length }) }),
    ...groups.flatMap(({ legs, sellers }, i) => [
      several && el("h3", { textContent: `${i + 1}. ${titleOf(legs)}` }),
      shortList("sellers", sellers, sellerLink, { first: FEW_SELLERS }),
    ]),
    note(t("buyConfirm")),
  ].filter(Boolean);
}

function optionRow({ id, price, legs }, { currency, url, flight }) {
  const places = el("div", { className: "sellers", hidden: true, role: "status" });
  const failed = (message) => el("p", { className: "small" }, el("span", { className: "error", textContent: message + " " }), link(url, t("flightOpenGoogle")));
  const buy = id && el("button", {
    type: "button", className: "buy", textContent: t("buy"), title: t("buyAbout"),
    "aria-label": `${t("buy")}: ${carriersOf(legs)}, ${money(price, currency)}`,
    onclick: () => askInto(places, buy, () => sellersOf(id), failed),
  });
  return el("div", { className: "option" },
    el("div", { className: "grow" },
      el("p", { className: "title", textContent: carriersOf(legs) }),
      ...legs.map((leg) => note(legShort(leg, flight), "muted", { title: legText(leg) }))),
    el("div", { className: "option-price" }, el("p", { className: "price", textContent: money(price, currency) }), buy),
    places);
}

/** The trips you can choose from, the cheapest first, and a button for each airline to see only its own. */
export function flightOptions(key, { options }, currency, { first, shown, url, flight }) {
  const list = el("div");
  const chips = [];
  const choose = (airline) => {
    for (const chip of chips) chip.setAttribute("aria-pressed", chip.dataset.airline === airline);
    const mine = options.filter((o) => !airline || carriersOf(o.legs) === airline);
    const row = (one) => optionRow(one, { currency, url, flight });
    list.replaceChildren(shortList(`options:${key}:${airline}`, mine, row, { first, shown, className: "option-list" }));
  };
  const addChip = (airline, textContent) =>
    chips.push(el("button", { type: "button", className: "chip", "data-airline": airline, textContent, onclick: () => choose(airline) }));

  const cheapest = new Map(); // the options come sorted, so the first of each airline is its cheapest
  for (const { legs, price } of options) if (!cheapest.has(carriersOf(legs))) cheapest.set(carriersOf(legs), price);
  addChip("", t("allAirlines"));
  for (const [airline, price] of [...cheapest].slice(0, AIRLINES)) if (airline) addChip(airline, `${airline} · ${money(price, currency)}`);
  choose("");
  return el("div", { className: "stack tight" }, cheapest.size > 1 && el("div", { className: "row chips" }, ...chips), list);
}

/** A button that looks for cheaper days near a flight. `choose` gets the same flight on the day you click. */
export function dateFinder(flight, price, choose) {
  const row = (day) =>
    el("button", { type: "button", className: "button seller", onclick: () => choose({ ...flight, departure: day.departure, back: day.back }) },
      el("span", { className: "grow title", textContent: datesText(day) }),
      el("span", { className: "level down", textContent: `↓ ${shortMoney(price - day.price, day.currency)}` }),
      el("span", { className: "price", textContent: `${shortMoney(day.price, day.currency)} ›` }));
  const cheaperDays = async () => {
    const days = (await call("dates", { flight })).filter((d) => d.departure !== flight.departure && clearlyLower(d.price, price));
    if (!days.length) return [note(t("noCheaperDates", { n: DAYS_AROUND }))];
    return [shortList("dates", days, row, { first: FEW_DATES }), note(t("datesEstimate"))];
  };
  const places = el("div", { className: "stack tight", role: "status", hidden: true });
  const button = el("button", {
    type: "button", className: "text", textContent: t("cheaperDates"), title: t("cheaperDatesAbout"),
    onclick: () => askInto(places, button, cheaperDays, (message) => note(message, "error")),
  });
  return el("div", { className: "stack tight dates" }, el("div", {}, button), places);
}
