import { dateLike } from "../format.js";
import { locale, t } from "../i18n.js";
import { DAY } from "../time.js";

// How flights are written.

export const carriersOf = (legs) => [...new Set(legs.map((l) => l.carrier).filter(Boolean))].join(" + ");

/** "Tue, 9 Mar – Tue, 16 Mar" */
export const datesText = ({ departure, back }) =>
  [departure, back].filter(Boolean).map((day) => dateLike(day, { weekday: "short", day: "numeric", month: "short" })).join(" – ");

const stopsText = (n) => (n === 0 ? t("direct") : n === 1 ? t("oneStop") : t("stops", { n }));
export const peopleText = (n) => (n === 1 ? t("oneAdult") : t("adults", { n }));

/** "TAP Air Portugal · direct · 2 adults" */
export function flightAbout({ fare, flight }) {
  const stops = Math.max(...fare.legs.map((l) => l.stops));
  return [carriersOf(fare.legs), stopsText(stops), flight.adults > 1 && peopleText(flight.adults)].filter(Boolean).join(" · ");
}

const timesText = (l) => {
  const time = (text) => text.slice(11, 16);
  const nights = Math.round((Date.parse(l.arrives.slice(0, 10)) - Date.parse(l.departs.slice(0, 10))) / DAY);
  return `${time(l.departs)} → ${time(l.arrives)}${nights ? ` (${nights > 0 ? "+" : "−"}${Math.abs(nights)})` : ""}`;
};
const lengthText = (l) => l.minutes && `${Math.floor(l.minutes / 60)}h${String(l.minutes % 60).padStart(2, "0")}`;

/** "07:30 → 11:05 · direct · 2h35", with the airports only when they are not the ones you asked for, as with Paris. */
export function legShort(l, { from, to }) {
  const known = [`${from}–${to}`, `${to}–${from}`].includes(`${l.from}–${l.to}`);
  return [timesText(l), !known && `${l.from}–${l.to}`, stopsText(l.stops), lengthText(l)].filter(Boolean).join(" · ");
}

/** "12 mar, 07:30 → 11:05 · LIS–ORY · TP436 · direct" */
export const legText = (l) =>
  [
    `${dateLike(l.departs, { day: "numeric", month: "short" })}, ${timesText(l)}`,
    `${l.from}–${l.to}`, l.numbers.join(", "), stopsText(l.stops), lengthText(l),
  ].filter(Boolean).join(" · ");

/** "45 days" or "6 months" */
export function timeText(days) {
  const [n, unit] = days < 60 ? [days, "day"] : [Math.floor(days / 30), "month"];
  return new Intl.NumberFormat(locale(), { style: "unit", unit, unitDisplay: "long" }).format(n);
}
