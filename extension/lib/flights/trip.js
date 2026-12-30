import { AppError } from "../errors.js";
import { dateLike } from "../format.js";
import { DAY, isDay, isoDay } from "../time.js";
import { placeName } from "./places.js";

// A flight you follow: its route and its dates.

export const MAX_DAYS_AHEAD = 365;
export const lastDay = (now = Date.now()) => isoDay(new Date(now + MAX_DAYS_AHEAD * DAY));

/** Checks what was asked for, so a mistake never costs a check. */
export function checkedFlight({ from, to, departure, back, adults = 1, direct = false }, now = Date.now()) {
  for (const code of [from, to]) if (!/^[A-Z]{3}$/.test(code ?? "")) throw new AppError("errPlace");
  if (from === to) throw new AppError("errSamePlace");
  if (!isDay(departure)) throw new AppError("errDates");
  if (departure < isoDay(new Date(now))) throw new AppError("errFlightPast");
  if (back && (!isDay(back) || back < departure)) throw new AppError("errDates");
  if ((back || departure) > lastDay(now)) throw new AppError("errFlightFar");
  const people = Number(adults);
  if (!(Number.isInteger(people) && people >= 1 && people <= 9)) throw new AppError("errAdults");
  return { from, to, departure, back: back || null, adults: people, direct: !!direct };
}

/** The same trip on Google Flights, for you to open. It also tells two flights apart. */
export function flightUrl({ from, to, departure, back, adults, direct }) {
  const extras = [direct && "nonstop", adults > 1 && `${adults} adults`].filter(Boolean);
  const words = [`Flights to ${to} from ${from} on ${departure}`, back ? `through ${back}` : "one way", ...extras];
  // Google only understands the extras on its English page.
  return `https://www.google.com/travel/flights?curr=EUR${extras.length ? "&hl=en" : ""}&q=${encodeURIComponent(words.join(" "))}`;
}

const SHORT = { day: "numeric", month: "short" };
const FULL = { ...SHORT, year: "numeric" };

/** "Lisboa ⇄ Paris · 12 mar – 19 mar 2027" */
export function flightTitle({ from, to, departure, back }) {
  const sameYear = departure.slice(0, 4) === back?.slice(0, 4);
  const dates = [dateLike(departure, sameYear ? SHORT : FULL), back && dateLike(back, FULL)].filter(Boolean).join(" – ");
  return `${placeName(from)} ${back ? "⇄" : "→"} ${placeName(to)} · ${dates}`;
}

const DAYS_SOON = 21;
/** Fares are fairly flat until about three weeks before the flight, and then move fast. */
export const isSoon = (watch, now = Date.now()) => watch.kind === "flight" && watch.flight.departure <= isoDay(new Date(now + DAYS_SOON * DAY));

/** After the day of departure there is nothing left to check. */
export const isOver = (watch, now = Date.now()) => watch.kind === "flight" && watch.flight.departure < isoDay(new Date(now));
