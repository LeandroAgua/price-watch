import { AppError } from "../errors.js";
import { dateLike } from "../format.js";
import { inEveryLanguage, t } from "../i18n.js";
import { DAY, isDay, isoDay } from "../time.js";
import { placeName } from "./places.js";

// A flight you follow: its route, its dates and, if you choose, the time of day.

/** The first and the last hour of each part of the day. A flight at 12:59 is in hour 12. */
export const TIMES = { morning: [0, 11], afternoon: [12, 17], evening: [18, 23] };
const timeOf = (name) => (Object.hasOwn(TIMES, name ?? "") ? name : null);
/** `leaves` and `returns`, only when a time was chosen. */
export function timesOf({ back, leaves, returns }) {
  const times = { leaves: timeOf(leaves), returns: back ? timeOf(returns) : null };
  return Object.fromEntries(Object.entries(times).filter(([, time]) => time));
}
/** If a leg departs at the time you chose, by the clock of its airport. */
export function isAtTime(departs, time) {
  const hour = Number(departs?.slice(11, 13));
  return !time || (hour >= TIMES[time][0] && hour <= TIMES[time][1]);
}

export const MAX_DAYS_AHEAD = 365;
export const lastDay = (now = Date.now()) => isoDay(new Date(now + MAX_DAYS_AHEAD * DAY));

/** Checks what was asked for, so a mistake never costs a check. */
export function checkedFlight({ from, to, departure, back, adults = 1, direct = false, leaves, returns }, now = Date.now()) {
  for (const code of [from, to]) if (!/^[A-Z]{3}$/.test(code ?? "")) throw new AppError("errPlace");
  if (from === to) throw new AppError("errSamePlace");
  if (!isDay(departure)) throw new AppError("errDates");
  if (departure < isoDay(new Date(now))) throw new AppError("errFlightPast");
  if (back && (!isDay(back) || back < departure)) throw new AppError("errDates");
  if ((back || departure) > lastDay(now)) throw new AppError("errFlightFar");
  const people = Number(adults);
  if (!(Number.isInteger(people) && people >= 1 && people <= 9)) throw new AppError("errAdults");
  return { from, to, departure, back: back || null, adults: people, direct: !!direct, ...timesOf({ back, leaves, returns }) };
}

/** The same trip on Google Flights, for you to open. It also tells two flights apart. */
export function flightUrl({ from, to, departure, back, adults, direct, leaves, returns }) {
  const extras = [direct && "nonstop", adults > 1 && `${adults} adults`].filter(Boolean);
  const words = [`Flights to ${to} from ${from} on ${departure}`, back ? `through ${back}` : "one way", ...extras];
  // The time of day goes after the #, which Google ignores: there you choose it yourself.
  const times = Object.entries(timesOf({ back, leaves, returns })).map(([leg, time]) => `${leg}-${time}`).join("&");
  // Google only understands the extras on its English page.
  return `https://www.google.com/travel/flights?curr=EUR${extras.length ? "&hl=en" : ""}&q=${encodeURIComponent(words.join(" "))}${times && "#" + times}`;
}

const SHORT = { day: "numeric", month: "short" };
const FULL = { ...SHORT, year: "numeric" };

const TIME_TEXTS = { morning: "inMorning", afternoon: "inAfternoon", evening: "inEvening" };
/** "ida de manhã, volta à noite" */
const timesText = (flight) => Object.entries(timesOf(flight)).map(([leg, time]) => t(leg === "leaves" ? "leavesAt" : "returnsAt", { time: t(TIME_TEXTS[time]) })).join(", ");

/** "Lisboa ⇄ Paris · 12 mar – 19 mar 2027 · ida de manhã" */
export function flightTitle(flight) {
  const { from, to, departure, back } = flight;
  const sameYear = departure.slice(0, 4) === back?.slice(0, 4);
  const dates = [dateLike(departure, sameYear ? SHORT : FULL), back && dateLike(back, FULL)].filter(Boolean).join(" – ");
  return [`${placeName(from)} ${back ? "⇄" : "→"} ${placeName(to)}`, dates, timesText(flight)].filter(Boolean).join(" · ");
}

/** The same trip at other times of the day. */
export const atTimes = ({ leaves: _, returns: __, ...trip }, { leaves, returns }) => ({ ...trip, leaves, returns });

/** If you never gave it another name. It may have been followed in another language. */
export const hasOwnTitle = ({ title, flight }) => inEveryLanguage(() => flightTitle(flight)).includes(title);

const DAYS_SOON = 21;
/** Fares are fairly flat until about three weeks before the flight, and then move fast. */
export const isSoon = (watch, now = Date.now()) => watch.kind === "flight" && watch.flight.departure <= isoDay(new Date(now + DAYS_SOON * DAY));

/** After the day of departure there is nothing left to check. */
export const isOver = (watch, now = Date.now()) => watch.kind === "flight" && watch.flight.departure < isoDay(new Date(now));
