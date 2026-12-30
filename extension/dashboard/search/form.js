import { t } from "../../lib/i18n.js";
import { findMake, MAKES } from "../../lib/search/cars.js";
import { BODIES, cleanFilters, EXTRAS, FUELS, ROOMS } from "../../lib/search/filters.js";
import { DISTRICTS, findPlace, placeOf, PLACES } from "../../lib/search/places.js";
import { roomName } from "../../lib/search/words.js";
import { $, el } from "../../ui/dom.js";
import { chips, choice, labelled, numberInput, rangeField, segment, suggestions, textInput, valuesOf } from "./fields.js";
import { view } from "./view.js";

// The filters for homes and for cars.

const form = $("search-form");

/** Options whose text is named after them: "fuel_diesel". */
const named = (prefix, ids) => ids.map((id) => [id, t(prefix + id)]);

const priceField = (f) => rangeField("price", "€", { name: "min", key: "priceMin" }, { name: "max", key: "priceMax" }, f);
const stateField = (f) => el("div", { className: "field" },
  el("span", { className: "small muted", textContent: t("state") }),
  segment("state", [["", t("any")], ...named("state_", ["new", "used"])], f.state));
const extrasField = (f) => chips("extras", named("extra_", EXTRAS[f.kind]), f.extras);

const homeFields = (f) => [
  segment("deal", [["buy", t("buy_")], ["rent", t("rent_")]], f.deal),
  segment("type", [["flat", t("flat")], ["house", t("house")]], f.type),
  el("div", { className: "fields" },
    labelled("place", textInput("place", placeOf(f.place)?.label, t("placeExample"), "search-places"), "wide"),
    priceField(f),
    rangeField("size", "m²", { name: "sizeMin", key: "sizeMin" }, { name: "sizeMax", key: "sizeMax" }, f)),
  chips("rooms", ROOMS.map((n) => [n, roomName(n)]), f.rooms),
  stateField(f),
  extrasField(f),
  suggestions("search-places", PLACES.map((p) => p.label)),
];

function carFields(f) {
  const make = textInput("make", findMake(f.make)?.name, t("anyOne"), "search-makes");
  const model = textInput("model", f.model, t("anyOne"), "search-models");
  const models = suggestions("search-models");
  const offerModels = () => {
    const found = findMake(make.value);
    const names = (found?.models ?? []).flatMap((m) => [m, ...m.versions]).map((m) => m.name);
    model.disabled = !found;
    models.replaceChildren(...suggestions("", names).children);
  };
  offerModels();
  make.oninput = () => {
    model.value = "";
    offerModels();
  };
  return [
    el("div", { className: "fields" },
      labelled("make", make), labelled("model", model),
      choice("place", DISTRICTS.map((d) => [d.id, d.name]), f.place, "wide"),
      priceField(f),
      labelled("yearMin", numberInput("yearMin", f.yearMin, "yearMin")), labelled("kmMax", numberInput("kmMax", f.kmMax, "kmMax")),
      choice("fuel", named("fuel_", FUELS), f.fuel),
      choice("gearbox", named("gearbox_", ["manual", "automatic"]), f.gearbox),
      choice("body", named("body_", BODIES), f.body, "wide")),
    stateField(f),
    extrasField(f),
    suggestions("search-makes", MAKES.map((m) => m.name)),
    models,
  ];
}

// The form opens with the last filters of its tab.
const keyOf = (kind) => "search:" + kind;
export const rememberFilters = (filters) => localStorage.setItem(keyOf(filters.kind), JSON.stringify(filters));

function lastFilters() {
  try {
    return JSON.parse(localStorage.getItem(keyOf(view.kind))) ?? {};
  } catch {
    return {};
  }
}

export function drawForm(filters = lastFilters()) {
  const f = cleanFilters({ ...filters, kind: view.kind });
  const button = el("button", { className: "primary", textContent: t("search") });
  form.replaceChildren(...(f.kind === "homes" ? homeFields(f) : carFields(f)), el("div", { className: "go" }, button));
}

/** What the form says now. A place or make that is not in the lists would search everywhere, so it is refused. */
export function readForm(kind) {
  const values = valuesOf(form);
  const wrong = (name, key) => {
    form.elements[name].focus();
    throw new Error(t(key));
  };
  if (kind === "homes" && values.place.trim()) values.place = findPlace(values.place)?.id ?? wrong("place", "errPlaceName");
  if (kind === "cars" && values.make.trim() && !findMake(values.make)) wrong("make", "errMakeName");
  return cleanFilters({ ...values, kind, rooms: values.rooms.map(Number) });
}
