import { money } from "./engine.js";
import { locale, t } from "./i18n.js";
import { findMake, findModel, placeOf } from "./search.js";

// How a search and its ads are written, on the page and in the alerts.

const whole = (value) => value.toLocaleString(locale());
const euros = (value) => money(value, "EUR").replace(/[.,]00(?=\D*$)/, "");
export const roomName = (n) => (n === 5 ? "T5+" : `T${n}`);

/** "100–200 m²", "from 100 m²" or "up to 200 m²". */
function rangeText(min, max, write) {
  if (min && max) return min === max ? write(min) : `${write(min)}–${write(max)}`;
  return min ? t("from", { value: write(min) }) : max ? t("upTo", { value: write(max) }) : null;
}

/** "Apartamento · Cascais · T2, T3 · até 600 000 €" */
export function nameOf(f) {
  const { town, district } = placeOf(f.place) ?? {};
  const place = (town ?? district)?.name.replace(/ \(.*/, "");
  const parts = f.kind === "homes"
    ? [t(f.type), f.deal === "rent" && t("toRent"), place, f.rooms.map(roomName).join(", "), rangeText(f.min, f.max, euros), rangeText(f.sizeMin, f.sizeMax, (n) => `${whole(n)} m²`), f.state && t("state_" + f.state)]
    : [
      [findMake(f.make)?.name, findModel(findMake(f.make), f.model)?.version?.name ?? findModel(findMake(f.make), f.model)?.model.name ?? f.model].filter(Boolean).join(" ") || t("tabCars"),
      f.body && t("body_" + f.body), place, rangeText(f.min, f.max, euros), f.yearMin && t("from", { value: f.yearMin }), f.kmMax && t("upTo", { value: `${whole(f.kmMax)} km` }), f.fuel && t("fuel_" + f.fuel), f.gearbox && t("gearbox_" + f.gearbox), f.state && t("state_" + f.state),
    ];
  return [...parts, ...f.extras.map((x) => t("extra_" + x))].filter(Boolean).join(" · ");
}

/** What matters about an ad: "T2 · 88 m²" or "2019 · 99 565 km · Diesel". */
export const factsOf = (ad) =>
  [ad.rooms != null && `T${ad.rooms}`, ad.size && `${whole(Math.round(ad.size))} m²`, ad.year, ad.km && `${whole(ad.km)} km`, ad.fuel && t("fuel_" + ad.fuel), ad.gearbox && t("gearbox_" + ad.gearbox)].filter(Boolean).join(" · ");

export const adPrice = (ad) => (ad.currency === "EUR" ? euros(ad.price) : money(ad.price, ad.currency));

/** One line of an alert. */
export const adLine = (ad) => [ad.title, ad.year ?? ad.place, adPrice(ad)].filter(Boolean).join(" · ");

/** What each square metre costs, to compare homes for sale. */
export const areaPrice = (ad, f) => (f.kind === "homes" && f.deal === "buy" && ad.size > 1 ? `${euros(Math.round(ad.price / ad.size))}/m²` : "");
