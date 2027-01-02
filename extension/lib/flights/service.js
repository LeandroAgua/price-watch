import { AppError, BlockedError } from "../errors.js";
import { DAY, isDay, isoDay } from "../time.js";
import { startRequest } from "../web/meter.js";
import { checkOnline } from "../web/online.js";
import { checkedFlight, flightTitle, isAtTime, MAX_DAYS_AHEAD, TIMES, timesOf } from "./trip.js";
import { carriersOf } from "./words.js";

// Flight sites don't let programs read their searches, so prices come from Ignav,
// a service made for that. To use another one, change this file and the host in
// manifest.json.

const API = "https://ignav.com/api/fares/";
export const SIGN_UP = "https://ignav.com/signup";
export const FREE_CHECKS = 1000; // once per account, not per month

const REFUSALS = {
  invalid_api_key: "errFlightKey", api_key_required: "errFlightKey", email_not_verified: "errFlightEmail",
  account_restricted: "errFlightAccount", invalid_airport_code: "errPlaceUnknown", duplicate_route_airports: "errSamePlace",
  departure_date_in_past: "errFlightPast", unsupported_search: "errFlightRange",
  ignav_id_not_found: "errBuyExpired", itinerary_not_found: "errNoBuyLinks",
};

async function ask(path, body, key) {
  const done = startRequest(API + path, "flights");
  let response;
  try {
    response = await fetch(API + path, {
      method: "POST", credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(60_000),
      headers: { "Content-Type": "application/json", "X-Api-Key": key }, body: JSON.stringify(body),
    });
  } catch {
    done();
    checkOnline(); // it may be our own connection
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

/** A question that uses one of your checks. `onUse` is told once it was answered. */
async function askCounted(path, body, key, onUse) {
  const data = await ask(path, body, key);
  await onUse();
  return data;
}
const needKey = (key) => {
  if (!key) throw new AppError("errNoFlightKey");
};

const hours = (time) => ({ earliest_hour: TIMES[time][0], latest_hour: TIMES[time][1] });
/** The part of every question that says which trip. */
const route = ({ from, to, adults, direct, leaves, returns }) => ({
  origin: from, destination: to, adults, market: "PT", ...(direct && { max_stops: 0 }),
  ...(leaves && { departure_time_range: hours(leaves) }), ...(returns && { return_time_range: hours(returns) }),
});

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

// ---------- prices ----------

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
  const { leaves, returns } = timesOf(flight);
  const good = (trip, time) => trip?.segments?.length && isAtTime(trip.segments[0].departure_time_local, time);
  const trips = (data.itineraries ?? []).filter((i) => i.price?.amount > 0 && good(i.outbound, leaves) && (!flight.back || good(i.inbound, returns)));
  if (!trips.length) throw new AppError(leaves || returns ? "errNoFlightsThen" : "errNoFlights");
  const sure = trips.filter((i) => i.price.status === "verified");
  if (!sure.length) throw new AppError("errOnlyEstimates");
  const all = optionsOf(sure, flight);
  const usual = sure.find((i) => i.price.amount === all[0].price && i.price_context)?.price_context;
  return {
    title: flightTitle(flight), price: all[0].price, currency: sure[0].price.currency, available: true,
    fare: {
      v: FARE_VERSION, legs: all[0].legs, options: worthKeeping(all),
      usual: usual?.typical_low > 0 && usual.typical_high > 0 ? { low: usual.typical_low, high: usual.typical_high } : null,
    },
  };
}

export async function readFlight(flight, key, onUse = () => {}) {
  needKey(key);
  const { departure, back, ...trip } = checkedFlight(flight);
  const dates = { departure_date: departure, ...(back && { return_date: back }) };
  return readFares(await askCounted(back ? "round-trip" : "one-way", { ...route(trip), ...dates }, key, onUse), flight);
}

// ---------- where to buy ----------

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
      .map((l) => ({
        name: l.provider_name ?? "", agency: l.provider_type !== "airline", fare: l.fare_name ?? null,
        price: l.price?.status === "verified" && l.price.amount > 0 ? l.price.amount : null, currency: l.price?.currency,
        url: secureUrl(l.url),
      }))
      .filter((l) => l.url)
      .sort((a, b) => a.agency - b.agency || (a.price ?? Infinity) - (b.price ?? Infinity)),
  }));
  // With one purchase missing, half of the trip would look like all of it.
  if (!groups.length || groups.some((g) => !g.sellers.length)) throw new AppError("errNoBuyLinks");
  return groups;
}

/** Where to buy one option. */
export async function findSellers(id, key, onUse = () => {}) {
  needKey(key);
  if (typeof id !== "string" || !id) throw new AppError("errBuyExpired");
  return readSellers(await askCounted("booking-links", { ignav_id: id, allow_third_party: true }, key, onUse));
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

/** One answer covers all the dates. */
export async function findDates(flight, key, onUse = () => {}) {
  needKey(key);
  const { departure, back, ...trip } = checkedFlight(flight);
  const { start, end, stay } = datesAround({ departure, back });
  const dates = { departure_date_range: { start, end }, ...(back && { stay_days: stay }) };
  return readDates(await askCounted("cheapest-dates", { ...route(trip), ...dates }, key, onUse));
}

/** How long the free checks last, in days, with Chrome always open. `paces` has the minutes between checks of each flight. */
export const daysLeft = (paces, used) => Math.floor(Math.max(0, FREE_CHECKS - used) / paces.reduce((sum, minutes) => sum + 1440 / minutes, 0));
