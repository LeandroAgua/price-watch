import assert from "node:assert/strict";
import test from "node:test";
import { applyProduct } from "../extension/lib/engine.js";
import { BlockedError } from "../extension/lib/errors.js";
import { placeCode, placeName, placeOptions } from "../extension/lib/flights/places.js";
import { datesAround, daysLeft, findDates, findSellers, readDates, readFares, readFlight, readSellers, testKey } from "../extension/lib/flights/service.js";
import { FLIGHTS, siteFor } from "../extension/lib/sites.js";
import { atTimes, checkedFlight, flightTitle, flightUrl, hasOwnTitle, isAtTime, isOver, TIMES } from "../extension/lib/flights/trip.js";
import { flightAbout, legShort, legText, timeText } from "../extension/lib/flights/words.js";
import { language, setLanguage } from "../extension/lib/i18n.js";
import { LANGUAGES } from "../extension/lib/i18n.js";
import { makeBackup, readBackup } from "../extension/lib/backup.js";
import { count } from "../extension/lib/stats.js";
import { read, at } from "./helpers.mjs";

setLanguage("en");

const NOW = new Date(2026, 11, 29, 12).getTime();
const TRIP = { from: "LIS", to: "PAR", departure: "2027-03-12", back: "2027-03-19", adults: 1, direct: false };
const segment = (code, number, from, to, departs, arrives) => ({ marketing_carrier_code: code, flight_number: number, departure_airport: from, arrival_airport: to, departure_time_local: departs, arrival_time_local: arrives });
const trip = (amount, status, carrier, segments, inbound) => ({ price: { amount, currency: "EUR", status }, price_context: { level: "low", typical_low: 125, typical_high: 199 }, outbound: { carrier, duration_minutes: 150, segments }, ...(inbound && { inbound: { carrier, duration_minutes: 155, segments: inbound } }) });
// Values from a real answer for this route.
const RYANAIR = trip(91.98, "verified", "Ryanair", [segment("FR", "1083", "LIS", "BVA", "2027-03-12T19:20:00", "2027-03-12T22:50:00")], [segment("FR", "1084", "BVA", "LIS", "2027-03-19T17:10:00", "2027-03-19T18:45:00")]);
const TRANSAVIA = trip(120, "verified", "Transavia France", [segment("TO", "7651", "LIS", "ORY", "2027-03-12T13:50:00", "2027-03-12T17:15:00")], [segment("TO", "7650", "ORY", "LIS", "2027-03-19T11:20:00", "2027-03-19T13:00:00")]);

test("a place is found by its code or its name in both languages", () => {
  const cases = { "Lisboa (LIS)": "LIS", lis: "LIS", lisbon: "LIS", Londres: "LON", "nova iorque": "NYC", funchal: "FNC", "SAO PAULO": "SAO", heathrow: "LHR", porto: "OPO", BGC: "BGC", tenerife: null, x: null, "": null };
  for (const [text, code] of Object.entries(cases)) assert.equal(placeCode(text), code, text);
  const options = placeOptions();
  assert.equal(new Set(options.map(placeCode)).size, options.length);
  assert.deepEqual([placeName("PAR"), placeName("BGC")], ["Paris", "BGC"]);
});

test("a flight with a mistake is refused before it costs a check", () => {
  const bad = (more) => assert.throws(() => checkedFlight({ ...TRIP, ...more }, NOW));
  assert.deepEqual(checkedFlight({ ...TRIP, back: "" }, NOW), { ...TRIP, back: null });
  checkedFlight({ ...TRIP, departure: "2026-12-29" }, NOW);
  for (const more of [{ from: "Lisboa" }, { to: "LIS" }, { departure: "2026-12-28" }, { departure: "" }, { departure: "2027-13-40" }, { back: "2027-03-11" }, { back: "2028-03-01" }, { adults: 0 }, { adults: 10 }, { adults: 1.5 }]) bad(more);
});

test("the link opens the same trip, and each trip has its own", () => {
  const url = flightUrl(TRIP);
  assert.equal(new URL(url).searchParams.get("q"), "Flights to PAR from LIS on 2027-03-12 through 2027-03-19");
  assert.equal(siteFor(url), FLIGHTS);
  assert.notEqual(siteFor("https://www.google.com/search?q=x"), FLIGHTS);
  const others = [{ back: null }, { adults: 2 }, { direct: true }].map((more) => flightUrl({ ...TRIP, ...more }));
  assert.equal(new Set([url, ...others]).size, 4);
  assert.equal(new URL(others[1]).searchParams.get("hl"), "en");
});

test("the price is the cheapest confirmed trip, never an estimate", () => {
  const cheapGuess = trip(20, "unverified", "X", RYANAIR.outbound.segments, RYANAIR.inbound.segments);
  const oneWay = { ...RYANAIR, inbound: undefined, price: { ...RYANAIR.price, amount: 30 } };
  const reading = readFares({ itineraries: [cheapGuess, TRANSAVIA, oneWay, RYANAIR] }, TRIP);
  assert.deepEqual([reading.price, reading.currency, reading.fare.usual], [91.98, "EUR", { low: 125, high: 199 }]);
  assert.equal(reading.title, "Lisbon ⇄ Paris · 12 Mar – 19 Mar 2027");
  assert.equal(flightAbout({ fare: reading.fare, flight: { ...TRIP, adults: 2 } }), "Ryanair · direct · 2 adults");
  assert.equal(legText(reading.fare.legs[0]), "12 Mar, 19:20 → 22:50 · LIS–BVA · FR1083 · direct · 2h30");
  assert.deepEqual(reading.fare.options.map((o) => [o.price, o.legs.length, o.legs[0].carrier]), [[91.98, 2, "Ryanair"], [120, 2, "Transavia France"]]);
  assert.throws(() => readFares({ itineraries: [cheapGuess] }, TRIP), { key: "errOnlyEstimates" });
  assert.throws(() => readFares({ itineraries: [] }, TRIP), { key: "errNoFlights" });
  assert.equal(flightAbout({ fare: reading.fare, flight: TRIP }), "Ryanair · direct");
  assert.equal(legShort(reading.fare.legs[0], TRIP), "19:20 → 22:50 · LIS–BVA · direct · 2h30");
  assert.equal(legShort(reading.fare.legs[1], { from: "LIS", to: "BVA" }), "17:10 → 18:45 · direct · 2h35");
  assert.match(legText({ ...reading.fare.legs[0], arrives: "2027-03-13T06:10:00", stops: 1 }), /06:10 \(\+1\).*1 stop/);
});

test("a flight keeps many options: each once, the cheapest first, and one of every airline", () => {
  const at = (amount, carrier, number, stops = 0, minutes = 150) => {
    const one = trip(amount, "verified", carrier, Array.from({ length: stops + 1 }, () => segment("XX", String(number), "LIS", "ORY", "2027-03-12T08:00:00", "2027-03-12T11:00:00")));
    one.outbound.duration_minutes = minutes;
    return one;
  };
  const many = Array.from({ length: 60 }, (_, i) => at(100 + i, "Ryanair", i));
  const { price, fare } = readFares({ itineraries: [at(500, "TAP", 900, 1), at(510, "TAP", 901, 1), ...many, at(130, "Ryanair", 5), at(100, "Vueling", 700, 0, 90)] }, { ...TRIP, back: null });
  assert.deepEqual([price, fare.options.length], [100, 42]); // the 40 cheapest and both from TAP
  assert.equal(fare.legs[0].carrier, "Vueling"); // same price, but faster
  assert.deepEqual([fare.options.at(-2).price, fare.options.filter((o) => o.legs[0].numbers[0] === "XX5").length], [500, 1]);
});

test("where to buy: the airline first, only secure links, and never half of a trip", async (t) => {
  // The shape and prices come from a real answer for this route.
  const seller = (provider_name, provider_type, amount, url, status = "verified") => ({ provider_name, provider_type, price: { amount, currency: "EUR", status }, url });
  const both = ["outbound", "inbound"];
  const links = [seller("Kiwi.com", "third_party", 184, "https://www.kiwi.com/deep?x=1"), seller("Rumbo", "third_party", 183, "https://www.rumbo.pt/msr"), seller("Bad", "third_party", 1, "javascript:alert(1)"), seller("Old", "third_party", 2, "http://old.example/"), seller("Ryanair", "airline", 0, "https://www.ryanair.com/pt/pt/trip", "unverified")];
  const [group] = readSellers({ booking_options: [{ legs: both, links }] });
  assert.deepEqual(group.sellers.map((s) => [s.name, s.agency, s.price]), [["Ryanair", false, null], ["Rumbo", true, 183], ["Kiwi.com", true, 184]]);
  assert.throws(() => readSellers({ booking_options: [{ legs: ["outbound"], links }, { legs: ["inbound"], links: [] }] }), { key: "errNoBuyLinks" });
  assert.throws(() => readSellers({}), { key: "errNoBuyLinks" });
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let sent, used = 0;
  const answer = (status, body) => (globalThis.fetch = async (url, options) => ((sent = [url, JSON.parse(options.body)]), new Response(JSON.stringify(body), { status })));
  answer(200, { booking_options: [{ legs: both, links }] });
  assert.equal((await findSellers("abc", "test-key-1", () => (used += 1))).length, 1);
  assert.deepEqual(sent, ["https://ignav.com/api/fares/booking-links", { ignav_id: "abc", allow_third_party: true }]);
  for (const [code, key] of [["ignav_id_not_found", "errBuyExpired"], ["itinerary_not_found", "errNoBuyLinks"]]) {
    answer(404, { error: { code } });
    await assert.rejects(findSellers("abc", "test-key-1", () => (used += 1)), { key });
  }
  assert.equal(used, 1); // a refusal costs nothing
});

test("asking for a flight: what is sent, what counts, and what each refusal means", async (t) => {
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let sent;
  const answer = (status, body) => (globalThis.fetch = async (url, options) => ((sent = { url, ...options, body: JSON.parse(options.body) }), new Response(JSON.stringify(body), { status })));
  const later = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
  const flight = { ...TRIP, departure: later, back: null, direct: true, adults: 2 };
  let used = 0;
  const ask = (key = "test-key-1") => readFlight(flight, key, () => (used += 1));
  answer(200, { itineraries: [RYANAIR] });
  assert.equal((await ask()).price, 91.98);
  assert.equal(sent.url, "https://ignav.com/api/fares/one-way");
  assert.deepEqual(sent.body, { origin: "LIS", destination: "PAR", departure_date: later, adults: 2, market: "PT", max_stops: 0 });
  assert.equal(sent.headers["X-Api-Key"], "test-key-1");
  assert.equal(used, 1);
  const refusals = [[401, "invalid_api_key", "errFlightKey"], [403, "email_not_verified", "errFlightEmail"], [424, "unsupported_search", "errFlightRange"], [424, "unable_to_complete_request", "errServer"], [503, "server_busy", "errServer"], [400, "invalid_airport_code", "errPlaceUnknown"], [402, "billing_required", "errFlightFree"], [429, "monthly_spend_limit_reached", "errFlightLimit"]];
  for (const [status, code, key] of refusals) {
    answer(status, { error: { code } });
    await assert.rejects(ask(), (e) => e.key === key && e instanceof BlockedError === [402, 429].includes(status), code);
  }
  await assert.rejects(ask(null), { key: "errNoFlightKey" });
  assert.equal(used, 1); // only answers count
  answer(400, { error: { code: "invalid_request_body" } });
  await testKey("test-key-1");
  answer(401, { error: { code: "invalid_api_key" } });
  await assert.rejects(testKey("test-key-1"), { key: "errFlightKey" });
});

test("flights: how long the free checks last, and when they end", () => {
  assert.deepEqual([daysLeft([30], 0), daysLeft([360], 0), daysLeft([360, 360], 0), daysLeft([720, 360], 0), daysLeft([360], 1200)], [20, 250, 125, 166, 0]);
  assert.deepEqual([timeText(20), timeText(250)], ["20 days", "8 months"]);
  const watch = { kind: "flight", flight: TRIP };
  assert.deepEqual([isOver(watch, new Date(2027, 2, 12, 23).getTime()), isOver(watch, new Date(2027, 2, 13, 1).getTime()), isOver({ kind: "product" })], [false, true, false]);
});

test("a flight gets the same alerts as a product", () => {
  const watch = { kind: "flight", flight: TRIP, url: flightUrl(TRIP), title: "", target: 80, history: [] };
  const read = (price) => ({ ...readFares({ itineraries: [{ ...RYANAIR, price: { ...RYANAIR.price, amount: price } }] }, TRIP) });
  assert.equal(applyProduct(watch, read(92), NOW).length, 0);
  assert.equal(applyProduct(watch, read(88), NOW + 1)[0].title, LANGUAGES.en.evLowest);
  assert.equal(applyProduct(watch, read(79), NOW + 2)[0].title, LANGUAGES.en.evTarget);
  assert.equal(watch.title, flightTitle(TRIP));
});

test("cheaper dates: the days around yours, never in the past nor too far ahead", async (t) => {
  const now = new Date("2027-01-10T12:00").getTime();
  assert.deepEqual(datesAround({ departure: "2027-03-20", back: "2027-03-27" }, now), { start: "2027-03-05", end: "2027-04-04", stay: 7 });
  assert.deepEqual(datesAround({ departure: "2027-01-15" }, now), { start: "2027-01-11", end: "2027-01-30", stay: null });
  assert.equal(datesAround({ departure: "2027-01-10" }, now).start, "2027-01-10");
  assert.equal(datesAround({ departure: "2027-12-01" }, now).end, "2027-12-05");
  assert.throws(() => datesAround({ departure: "2028-01-09" }, now), (e) => e.key === "errFlightRange");
  const answer = { dates: [{ departure_date: "2027-03-05", return_date: "2027-03-12", price: { amount: 90, currency: "EUR" } }, { departure_date: "2027-03-06", price: null, status: "no_price" }, { departure_date: "2027-03-07", return_date: "2027-03-14", price: { amount: 80, currency: "EUR" } }] };
  assert.deepEqual(readDates(answer).map((d) => d.price), [80, 90]);
  const asked = t.mock.method(globalThis, "fetch", async () => Response.json(answer));
  const departure = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
  let used = 0;
  await findDates({ from: "LIS", to: "PAR", departure, back: null, adults: 2, direct: true }, "key", () => (used += 1));
  const [url, { body }] = asked.mock.calls[0].arguments;
  assert.match(url, /cheapest-dates$/);
  const sent = JSON.parse(body);
  assert.equal(sent.stay_days, undefined);
  assert.equal(sent.max_stops, 0);
  assert.equal((Date.parse(sent.departure_date_range.end) - Date.parse(sent.departure_date_range.start)) / 86_400_000, 30);
  assert.equal(used, 1);
});

test("the time of day covers every hour once, and nothing else is accepted", () => {
  const at = (hour) => Object.keys(TIMES).filter((time) => isAtTime(`2027-03-12T${String(hour).padStart(2, "0")}:59:00`, time));
  assert.deepEqual([0, 11, 12, 17, 18, 23].map(at), [["morning"], ["morning"], ["afternoon"], ["afternoon"], ["evening"], ["evening"]]);
  for (let hour = 0; hour < 24; hour++) assert.equal(at(hour).length, 1);
  assert.deepEqual(checkedFlight({ ...TRIP, leaves: "morning", returns: "evening" }, NOW), { ...TRIP, leaves: "morning", returns: "evening" });
  assert.deepEqual(checkedFlight({ ...TRIP, leaves: "", returns: "toString" }, NOW), TRIP);
  assert.deepEqual(checkedFlight({ ...TRIP, back: "", returns: "evening" }, NOW), { ...TRIP, back: null }); // one way
});

test("flights at other times are left out, in each direction", () => {
  const data = { itineraries: [RYANAIR, TRANSAVIA] }; // out at 19:20 and 13:50, back at 17:10 and 11:20
  const price = (times) => readFares(data, { ...TRIP, ...times }).price;
  assert.deepEqual([price({}), price({ leaves: "evening" }), price({ leaves: "afternoon" }), price({ returns: "morning" })], [91.98, 91.98, 120, 120]);
  assert.throws(() => price({ leaves: "morning" }), { key: "errNoFlightsThen" });
  assert.throws(() => price({ leaves: "evening", returns: "morning" }), { key: "errNoFlightsThen" });
});

test("the same trip at another time is another flight, and its name says when", () => {
  const morning = { ...TRIP, leaves: "morning" };
  const all = [TRIP, morning, { ...TRIP, returns: "morning" }, { ...morning, returns: "evening" }];
  assert.equal(new Set(all.map(flightUrl)).size, 4);
  for (const one of all) assert.equal(siteFor(flightUrl(one)), FLIGHTS);
  assert.equal(flightTitle(morning), "Lisbon ⇄ Paris · 12 Mar – 19 Mar 2027 · leaves in the morning");
  setLanguage("pt");
  assert.match(flightTitle(all[3]), / · ida de manhã, volta à noite$/);
  setLanguage("en");
});

test("the time is asked to the service, also for the days around, and stays in a copy", async (t) => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const flight = { ...TRIP, departure: day(60), back: day(67), leaves: "morning", returns: "evening" };
  const asked = t.mock.method(globalThis, "fetch", async () => Response.json({ itineraries: [], dates: [] }));
  await assert.rejects(readFlight(flight, "key"), { key: "errNoFlightsThen" });
  await findDates(flight, "key");
  for (const { arguments: [, { body }] } of asked.mock.calls) {
    const { departure_time_range: out, return_time_range: back } = JSON.parse(body);
    assert.deepEqual([out, back], [{ earliest_hour: 0, latest_hour: 11 }, { earliest_hour: 18, latest_hour: 23 }]);
  }
  const { fare } = readFares({ itineraries: [RYANAIR] }, TRIP);
  const watch = { id: "f", kind: "flight", url: flightUrl(flight), title: "x", price: 90, currency: "EUR", history: [{ t: 1, p: 90 }], flight, fare };
  assert.deepEqual(readBackup(makeBackup({ watches: { f: watch } }, 1)).watches.f.flight, flight);
});

test("another time keeps the trip, and a name you gave", () => {
  const evening = atTimes({ ...TRIP, leaves: "morning", returns: "morning" }, { leaves: "evening" });
  assert.deepEqual(checkedFlight(evening, NOW), { ...TRIP, leaves: "evening" });
  assert.deepEqual(checkedFlight(atTimes(evening, {}), NOW), TRIP);
  const flight = { ...TRIP, leaves: "morning" };
  setLanguage("pt");
  const title = flightTitle(flight);
  setLanguage("en");
  assert.deepEqual([{ title, flight }, { title: flightTitle(flight), flight }, { title: "Holidays", flight }].map(hasOwnTitle), [true, true, false]);
  assert.equal(language(), "en");
});
