import { priceText } from "../lib/format.js";
import { FUELS } from "../lib/fuel/stations.js";
import { t } from "../lib/i18n.js";
import { findPlace, isIsland, PLACES } from "../lib/search/places.js";
import { call } from "../ui/call.js";
import { $, cross, el, link, note, option, redraw, showText } from "../ui/dom.js";
import { followButton } from "../ui/follow.js";
import { shortList } from "../ui/lists.js";
import { shown, state } from "./state.js";

// Finding fuel stations by place, the cheapest first.

const FIRST = 6;
const status = (text, isError) => showText($("fuel-message"), text, isError);

let found = null; // the last answer: { place, stations }

/** The parts that change with the language. The fuel and the place stay as you left them. */
export function fillFuelForm() {
  const chosen = $("fuel-type").value || localStorage.getItem("fuel") || FUELS[0].id;
  $("fuel-type").replaceChildren(...FUELS.map(({ id, text }) => option(id, t(text))));
  $("fuel-type").value = chosen;
  $("fuel-place").value ||= localStorage.getItem("fuelPlace") ?? "";
  $("fuel-place").placeholder = t("fuelPlaceHint");
  $("fuel-places").replaceChildren(...PLACES.filter((p) => !isIsland(p.district)).map(({ label }) => el("option", { value: label })));
}

function stationRow(station) {
  const { url, name, brand, address } = station;
  const known = state.pages.some((page) => page.url === url);
  const { button, problem } = followButton({ url, title: name }, { known, className: "buy" });
  return el("div", { className: "option" },
    el("div", { className: "grow" },
      el("p", { className: "title" }, link(url, name)),
      note([brand, address].filter(Boolean).join(" · ")),
      problem),
    el("div", { className: "option-price" }, el("p", { className: "price", textContent: priceText({ kind: "fuel", price: station.price }) }), button));
}

/** Drawn again when you follow or remove one. */
export function drawStations() {
  if (!found) return $("fuel-results").replaceChildren();
  const { key, place, stations } = found;
  const n = stations.length;
  const title = n ? t(n === 1 ? "stationsOne" : "stations", { n, place }) : t("stationsNone", { place });
  const close = () => {
    found = null;
    drawStations();
  };
  redraw($("fuel-results"),
    el("div", { className: "row spread nowrap" }, el("h3", { textContent: title }), cross(t("close"), close)),
    shortList("stations:" + key, stations, stationRow, { first: FIRST, shown, className: "option-list" }));
}

$("fuel").onsubmit = async (event) => {
  event.preventDefault();
  const place = findPlace($("fuel-place").value);
  if (!place) {
    $("fuel-place").focus();
    return status(t("errPlaceName"), true);
  }
  const fuel = Number($("fuel-type").value);
  $("fuel-place").value = place.label;
  localStorage.setItem("fuel", fuel);
  localStorage.setItem("fuelPlace", place.label);
  $("fuel-search").disabled = true;
  status(t("fuelSearching"));
  try {
    found = { key: `${fuel}:${place.id}`, place: place.label, stations: await call("stations", { fuel, place: place.id }) };
    status("");
  } catch (error) {
    found = null;
    status(error.message, true);
  } finally {
    $("fuel-search").disabled = false;
  }
  drawStations();
};
