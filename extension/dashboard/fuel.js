import { priceText } from "../lib/format.js";
import { ALL_FUELS, byStation, FUELS, stationIn } from "../lib/fuel/stations.js";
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

let found = null; // the last answer: { place, stations, all }

/** The parts that change with the language. The fuel and the place stay as you left them. */
export function fillFuelForm() {
  const chosen = $("fuel-type").value || localStorage.getItem("fuel") || FUELS[0].id;
  $("fuel-type").replaceChildren(option(ALL_FUELS, t("fuelAll")), ...FUELS.map(({ id, text }) => option(id, t(text))));
  $("fuel-type").value = chosen;
  $("fuel-place").value ||= localStorage.getItem("fuelPlace") ?? "";
  $("fuel-place").placeholder = t("fuelPlaceHint");
  $("fuel-places").replaceChildren(...PLACES.filter((p) => !isIsland(p.district)).map(({ label }) => el("option", { value: label })));
}

const priceOf = ({ price }) => el("p", { className: "price", textContent: priceText({ kind: "fuel", price }) });
const aboutOf = ({ url, name, brand, address }) => [el("p", { className: "title" }, link(url, name)), note([brand, address].filter(Boolean).join(" · "))];

/** Following one fuel of a station. */
function follow({ url }, title) {
  const known = state.pages.some((page) => page.url === url);
  return followButton({ url, title }, { known, className: "buy" });
}

function stationRow(station) {
  const { button, problem } = follow(station, station.name);
  return el("div", { className: "option" },
    el("div", { className: "grow" }, ...aboutOf(station), problem),
    el("div", { className: "option-price" }, priceOf(station), button));
}

/** A station with the price of every fuel it sells. */
function fullRow(station) {
  const rows = station.prices.map((one) => {
    const fuel = t(stationIn(one.url).fuel.text);
    const { button, problem } = follow(one, `${station.name} · ${fuel}`);
    return el("div", {}, el("div", { className: "option-price" }, el("span", { className: "grow small", textContent: fuel }), priceOf(one), button), problem);
  });
  return el("div", { className: "option" }, el("div", { className: "grow" }, ...aboutOf(station)), el("div", { className: "fuels" }, ...rows));
}

/** Drawn again when you follow or remove one. */
export function drawStations() {
  if (!found) return $("fuel-results").replaceChildren();
  const { key, place, stations, all } = found;
  const n = stations.length;
  const title = n ? t(n === 1 ? "stationsOne" : "stations", { n, place }) : t("stationsNone", { place });
  const close = () => {
    found = null;
    drawStations();
  };
  redraw($("fuel-results"),
    el("div", { className: "row spread nowrap" }, el("h3", { textContent: title }), cross(t("close"), close)),
    shortList("stations:" + key, stations, all ? fullRow : stationRow, { first: FIRST, shown, className: "option-list" }));
}

$("fuel").onsubmit = async (event) => {
  event.preventDefault();
  const place = findPlace($("fuel-place").value);
  if (!place) {
    $("fuel-place").focus();
    return status(t("errPlaceName"), true);
  }
  const all = $("fuel-type").value === ALL_FUELS;
  const fuel = all ? ALL_FUELS : Number($("fuel-type").value);
  $("fuel-place").value = place.label;
  localStorage.setItem("fuel", fuel);
  localStorage.setItem("fuelPlace", place.label);
  $("fuel-search").disabled = true;
  status(t("fuelSearching"));
  try {
    const stations = await call("stations", { fuel, place: place.id });
    found = { key: `${fuel}:${place.id}`, place: place.label, all, stations: all ? byStation(stations) : stations };
    status("");
  } catch (error) {
    found = null;
    status(error.message, true);
  } finally {
    $("fuel-search").disabled = false;
  }
  drawStations();
};
