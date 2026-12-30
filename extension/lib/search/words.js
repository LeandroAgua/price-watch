import { kmText, numberText, shortMoney } from "../format.js";
import { t } from "../i18n.js";
import { findMake, findModel } from "./cars.js";
import { placeOf, shortName } from "./places.js";

// How a search and its ads are written, on the page and in the alerts.

export const roomName = (n) => (n === 5 ? "T5+" : `T${n}`);
const sizeText = (value) => `${numberText(value)} m²`;
const euros = (value) => shortMoney(value, "EUR");

/** "100–200 m²", "from 100 m²" or "up to 200 m²". */
function rangeText(min, max, write) {
  if (min && max) return min === max ? write(min) : `${write(min)}–${write(max)}`;
  return min ? t("from", { value: write(min) }) : max ? t("upTo", { value: write(max) }) : null;
}

/** The name of the car you look for: "BMW 116". */
function carName(f) {
  const make = findMake(f.make);
  const { model, version } = findModel(make, f.model) ?? {};
  return [make?.name, (version ?? model)?.name ?? f.model].filter(Boolean).join(" ") || t("tabCars");
}

/** "Apartamento · Cascais · T2, T3 · até 600 000 €" */
export function nameOf(f) {
  const { town, district } = placeOf(f.place) ?? {};
  const place = district && shortName(town ?? district);
  const price = rangeText(f.min, f.max, euros);
  const parts = f.kind === "homes"
    ? [t(f.type), f.deal === "rent" && t("toRent"), place, f.rooms.map(roomName).join(", "), price, rangeText(f.sizeMin, f.sizeMax, sizeText)]
    : [
      carName(f), f.body && t("body_" + f.body), place, price, f.yearMin && t("from", { value: f.yearMin }), f.kmMax && t("upTo", { value: kmText(f.kmMax) }),
      f.fuel && t("fuel_" + f.fuel), f.gearbox && t("gearbox_" + f.gearbox),
    ];
  return [...parts, f.state && t("state_" + f.state), ...f.extras.map((x) => t("extra_" + x))].filter(Boolean).join(" · ");
}

/** What matters about an ad: "T2 · 88 m²" or "2019 · 99 565 km · Diesel". */
export const factsOf = (ad) => [
  ad.rooms != null && `T${ad.rooms}`, ad.size && sizeText(Math.round(ad.size)), ad.year, ad.km && kmText(ad.km),
  ad.fuel && t("fuel_" + ad.fuel), ad.gearbox && t("gearbox_" + ad.gearbox),
].filter(Boolean).join(" · ");

export const adPrice = (ad) => shortMoney(ad.price, ad.currency);

/** One line of an alert. */
export const adLine = (ad) => [ad.title, ad.year ?? ad.place, adPrice(ad)].filter(Boolean).join(" · ");

/** What each square metre costs, to compare homes for sale. */
export const areaPrice = (ad, f) => (f.kind === "homes" && f.deal === "buy" && ad.size > 1 ? `${euros(Math.round(ad.price / ad.size))}/m²` : "");
