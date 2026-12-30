import { placeName } from "./airports.js";
import { BlockedError } from "./fetcher.js";
import { AppError, locale, t } from "./i18n.js";
import { startRequest } from "./meter.js";

// Flights are followed by route and dates. Flight sites don't let programs read
// their searches, so prices come from Ignav, a service made for that. To use
// another one, change `ask`, `readFares`, `readDates` and the host in manifest.json.

const API = "https://ignav.com/api/fares/";
export const SIGN_UP = "https://ignav.com/signup";
export const FREE_CHECKS = 1000; // once per account, not per month
const DAY = 86_400_000;
const MAX_DAYS_AHEAD = 365;

/** "2027-03-12", in your time zone. */
export const isoDay = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const lastDay = (now = Date.now()) => isoDay(new Date(now + MAX_DAYS_AHEAD * DAY));

const isDay = (text) => /^\d{4}-\d\d-\d\d$/.test(text ?? "") && !Number.isNaN(Date.parse(text));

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

const day = (text, options) => new Date(text.slice(0, 10) + "T12:00").toLocaleDateString(locale(), options);

export function flightTitle({ from, to, departure, back }) {
  const full = { day: "numeric", month: "short", year: "numeric" };
  const dates = !back ? day(departure, full) : `${day(departure, departure.slice(0, 4) === back.slice(0, 4) ? { day: "numeric", month: "short" } : full)} – ${day(back, full)}`;
  return `${placeName(from)} ${back ? "⇄" : "→"} ${placeName(to)} · ${dates}`;
}

/** After the day of departure there is nothing left to check. */
export const isOver = (watch, now = Date.now()) => watch.kind === "flight" && watch.flight.departure < isoDay(new Date(now));

// ---------- the service ----------

const REFUSALS = { invalid_api_key: "errFlightKey", api_key_required: "errFlightKey", email_not_verified: "errFlightEmail", account_restricted: "errFlightAccount", invalid_airport_code: "errPlaceUnknown", duplicate_route_airports: "errSamePlace", departure_date_in_past: "errFlightPast", unsupported_search: "errFlightRange", ignav_id_not_found: "errBuyExpired", itinerary_not_found: "errNoBuyLinks" };

async function ask(path, body, key) {
  const done = startRequest(API + path, "flights");
  let response;
  try {
    response = await fetch(API + path, { method: "POST", credentials: "omit", cache: "no-store", headers: { "Content-Type": "application/json", "X-Api-Key": key }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  } catch {
    done();
    throw new AppError("errIgnavUnreachable");
  }
  const { status } = response;
  const text = await response.text().catch(() => "");
  done(status, text);
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // not an answer we know
  }
  if (status === 200 && data) return data;
  const code = data?.error?.code;
  if (status === 402) throw new BlockedError(code === "billing_blocked" ? "errFlightAccount" : "errFlightFree");
  if (status === 429) throw new BlockedError("errFlightLimit");
  if (Object.hasOwn(REFUSALS, code)) throw new AppError(REFUSALS[code]);
  const error = new AppError(status >= 500 || status === 424 || status === 200 ? "errServer" : "errStatus", { status });
  error.status = status;
  throw error;
}

export function cleanFlightKey(text) {
  const key = String(text ?? "").trim();
  if (!/^[\x21-\x7e]{8,}$/.test(key)) throw new AppError("errFlightKey");
  return key;
}

/** Tries the key with an empty question: a good key gets "incomplete", which costs nothing. */
export async function testKey(key) {
  try {
    await ask("one-way", {}, key);
  } catch (error) {
    if (error.status !== 400 && error.status !== 422) throw error;
  }
}

const leg = ({ carrier, duration_minutes: minutes, segments }) => {
  const [first, last] = [segments[0], segments.at(-1)];
  return {
    carrier: carrier ?? first.marketing_carrier_name ?? first.marketing_carrier_code ?? "",
    numbers: segments.map((s) => `${s.marketing_carrier_code ?? ""}${s.flight_number ?? ""}`).filter(Boolean),
    from: first.departure_airport, to: last.arrival_airport,
    departs: first.departure_time_local, arrives: last.arrival_time_local,
    stops: segments.length - 1, minutes: minutes ?? null,
  };
};

/** Add one when more is kept about a flight, so those you follow are read again. */
export const FARE_VERSION = 2;
const KEEP = 40;
const KEEP_EACH = 5;
const minutesOf = (legs) => legs.reduce((sum, l) => sum + (l.minutes ?? 0), 0);
export const carriersOf = (legs) => [...new Set(legs.map((l) => l.carrier).filter(Boolean))].join(" + ");
export const mostStops = (legs) => Math.max(...legs.map((l) => l.stops));

/** Each different trip once, the cheapest first and, at the same price, the fastest. */
function optionsOf(trips, flight) {
  const options = trips
    .map((i) => ({ id: i.ignav_id, price: i.price.amount, legs: [i.outbound, flight.back && i.inbound].filter(Boolean).map(leg) }))
    .sort((a, b) => a.price - b.price || minutesOf(a.legs) - minutesOf(b.legs));
  const seen = new Set();
  return options.filter(({ legs }) => {
    const key = legs.map((l) => `${l.numbers} ${l.departs}`).join();
    return !seen.has(key) && seen.add(key);
  });
}

/** A route can have hundreds: the cheapest stay, and the cheapest few of each airline. */
function worthKeeping(options) {
  const count = new Map();
  return options.filter(({ legs }, i) => {
    const airline = carriersOf(legs);
    count.set(airline, (count.get(airline) ?? 0) + 1);
    return i < KEEP || count.get(airline) <= KEEP_EACH;
  });
}

/** The confirmed trips, with the price of the cheapest. Estimates are left out: they would raise false alerts. */
export function readFares(data, flight) {
  const trips = (data.itineraries ?? []).filter((i) => i.price?.amount > 0 && i.outbound?.segments?.length && (!flight.back || i.inbound?.segments?.length));
  if (!trips.length) throw new AppError("errNoFlights");
  const sure = trips.filter((i) => i.price.status === "verified");
  if (!sure.length) throw new AppError("errOnlyEstimates");
  const all = optionsOf(sure, flight);
  const usual = sure.find((i) => i.price.amount === all[0].price && i.price_context)?.price_context;
  return {
    title: flightTitle(flight), price: all[0].price, currency: sure[0].price.currency, available: true,
    fare: { v: FARE_VERSION, legs: all[0].legs, options: worthKeeping(all), usual: usual?.typical_low > 0 && usual.typical_high > 0 ? { low: usual.typical_low, high: usual.typical_high } : null },
  };
}

/** `onUse` is told about each answer that counts as one of your checks. */
export async function readFlight(flight, key, onUse = () => {}) {
  if (!key) throw new AppError("errNoFlightKey");
  const { from, to, departure, back, adults, direct } = checkedFlight(flight);
  const data = await ask(back ? "round-trip" : "one-way", {
    origin: from, destination: to, departure_date: departure, ...(back && { return_date: back }), adults, market: "PT", ...(direct && { max_stops: 0 }),
  }, key);
  await onUse();
  return readFares(data, flight);
}

/** Only secure addresses are ever opened. */
function secureUrl(text) {
  try {
    const url = new URL(text);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Who sells a trip. Each group is one purchase: some round trips need two. The airline comes first, then agencies by price. */
export function readSellers(data) {
  const groups = (data.booking_options ?? []).map(({ legs, links }) => ({
    legs: legs ?? [],
    sellers: (links ?? [])
      .map((l) => ({ name: l.provider_name ?? "", agency: l.provider_type !== "airline", fare: l.fare_name ?? null, price: l.price?.status === "verified" && l.price.amount > 0 ? l.price.amount : null, currency: l.price?.currency, url: secureUrl(l.url) }))
      .filter((l) => l.url)
      .sort((a, b) => a.agency - b.agency || (a.price ?? Infinity) - (b.price ?? Infinity)),
  }));
  // With one purchase missing, half of the trip would look like all of it.
  if (!groups.length || groups.some((g) => !g.sellers.length)) throw new AppError("errNoBuyLinks");
  return groups;
}

/** Where to buy one option. Each answer counts as one of your checks. */
export async function findSellers(id, key, onUse = () => {}) {
  if (!key) throw new AppError("errNoFlightKey");
  if (typeof id !== "string" || !id) throw new AppError("errBuyExpired");
  const data = await ask("booking-links", { ignav_id: id, allow_third_party: true }, key);
  await onUse();
  return readSellers(data);
}

// ---------- cheaper dates ----------

export const DAYS_AROUND = 15; // each side: one answer has up to 31 dates
const CALENDAR_DAYS = 329; // how far ahead the service looks
const addDays = (text, n) => isoDay(new Date(new Date(text + "T12:00").getTime() + n * DAY));
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/** The dates to compare around yours, keeping the length of the stay. */
export function datesAround({ departure, back }, now = Date.now()) {
  const today = isoDay(new Date(now));
  const stay = back ? daysBetween(departure, back) : null;
  const earliest = [addDays(departure, -DAYS_AROUND), addDays(today, 1)].sort().at(-1); // today can be over where you leave from
  const start = earliest < departure ? earliest : departure;
  const end = [addDays(departure, DAYS_AROUND), addDays(today, Math.min(CALENDAR_DAYS, MAX_DAYS_AHEAD - (stay ?? 0)))].sort()[0];
  if (start > end) throw new AppError("errFlightRange");
  return { start, end, stay };
}

/** The price of each date that has one. They are estimates: the exact price comes when you ask for that date. */
export const readDates = (data) =>
  (data.dates ?? [])
    .filter((d) => isDay(d.departure_date) && d.price?.amount > 0)
    .map((d) => ({ departure: d.departure_date, back: d.return_date ?? null, price: d.price.amount, currency: d.price.currency }))
    .sort((a, b) => a.price - b.price || a.departure.localeCompare(b.departure));

/** One answer covers all the dates and counts as one of your checks. */
export async function findDates(flight, key, onUse = () => {}) {
  if (!key) throw new AppError("errNoFlightKey");
  const { from, to, departure, back, adults, direct } = checkedFlight(flight);
  const { start, end, stay } = datesAround({ departure, back });
  const data = await ask("cheapest-dates", {
    origin: from, destination: to, departure_date_range: { start, end }, ...(back && { stay_days: stay }), adults, market: "PT", ...(direct && { max_stops: 0 }),
  }, key);
  await onUse();
  return readDates(data);
}

// ---------- in words ----------

/** "Tue, 9 Mar – Tue, 16 Mar" */
export const datesText = ({ departure, back }) => [departure, back].filter(Boolean).map((text) => day(text, { weekday: "short", day: "numeric", month: "short" })).join(" – ");


const stopsText = (n) => (n === 0 ? t("direct") : n === 1 ? t("oneStop") : t("stops", { n }));
export const peopleText = (n) => (n === 1 ? t("oneAdult") : t("adults", { n }));

/** "TAP Air Portugal · direct · 2 adults" */
export function flightAbout({ fare, flight }) {
  return [carriersOf(fare.legs), stopsText(mostStops(fare.legs)), flight.adults > 1 && peopleText(flight.adults)].filter(Boolean).join(" · ");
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
  [`${day(l.departs, { day: "numeric", month: "short" })}, ${timesText(l)}`, `${l.from}–${l.to}`, l.numbers.join(", "), stopsText(l.stops), lengthText(l)].filter(Boolean).join(" · ");

/** How long the free checks last, in days, with Chrome always open. */
export const daysLeft = (flights, minutes, used) => Math.floor((Math.max(0, FREE_CHECKS - used) * minutes) / 1440 / Math.max(1, flights));

export function timeText(days) {
  const [n, unit] = days < 60 ? [days, "day"] : [Math.floor(days / 30), "month"];
  return new Intl.NumberFormat(locale(), { style: "unit", unit, unitDisplay: "long" }).format(n);
}
