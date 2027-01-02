import { meetsTarget } from "./engine.js";
import { AppError } from "./errors.js";
import { fuelOf } from "./fuel/stations.js";
import { itemKey } from "./items.js";
import { barcode } from "./match/codes.js";
import { cleanPhoto } from "./photos.js";
import { cleanFilters, searchKey } from "./search/filters.js";
import { cleanPaces } from "./paces.js";
import { cleanUrl, FUEL, siteFor } from "./sites.js";
import { timesOf } from "./flights/trip.js";
import { isDay } from "./time.js";

// A copy of what you follow, in a file you keep. Pure functions, so they are easy to test.

const APP = "PriceWatch";
const PRIVATE = ["phone", "apikey", "flightKey"]; // never leave this Chrome

export function makeBackup({ watches = {}, finds = {}, searches = {}, settings = {}, flightChecks = 0 }, now) {
  const safe = Object.fromEntries(Object.entries(settings).filter(([key]) => !PRIVATE.includes(key)));
  const wanted = Object.values(searches).map(({ filters, createdAt }) => ({ filters, createdAt }));
  return JSON.stringify({ app: APP, version: 1, savedAt: now, watches, finds, searches: wanted, settings: safe, flightChecks });
}

// A file can be damaged or made by someone else, so each part is checked and only what we know is kept.
const isText = (value) => typeof value === "string" && value.length > 0 && value.length <= 2000;
const isTime = (value) => Number.isFinite(value) && value >= 0;
const isPrice = (value) => Number.isFinite(value) && value > 0;
const isKey = (value) => /^[\w-]{1,64}$/.test(value) && value !== "__proto__";
/** The fields that pass their test. */
const pick = (from, tests) => Object.fromEntries(Object.keys(tests).filter((key) => from[key] != null && tests[key](from[key])).map((key) => [key, from[key]]));
const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);

const isStamp = (value) => typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value);
const isLeg = (leg) =>
  isObject(leg) && typeof leg.carrier === "string" && isText(leg.from) && isText(leg.to) && isStamp(leg.departs) && isStamp(leg.arrives)
  && Number.isInteger(leg.stops) && Array.isArray(leg.numbers) && leg.numbers.every(isText) && (leg.minutes == null || Number.isFinite(leg.minutes));
const isTrip = (trip) => isObject(trip) && isPrice(trip.price) && Array.isArray(trip.legs) && trip.legs.length > 0 && trip.legs.every(isLeg);

function readFlight({ flight, fare }) {
  const { from, to, departure, back, adults, direct } = isObject(flight) ? flight : {};
  if (![from, to].every((code) => /^[A-Z]{3}$/.test(code)) || !isDay(departure) || (back && !isDay(back)) || !Number.isInteger(adults)) return null;
  if (!isObject(fare) || !isTrip({ price: 1, legs: fare.legs })) return null;
  const options = Array.isArray(fare.options) && fare.options.every(isTrip) ? fare.options : undefined;
  const usual = isObject(fare.usual) && isPrice(fare.usual.low) && isPrice(fare.usual.high) ? fare.usual : null;
  return { flight: { from, to, departure, back: back || null, adults, direct: !!direct, ...timesOf(flight) }, fare: { v: options && fare.v, legs: fare.legs, options, usual } };
}

function readFuel({ url, fuel }) {
  if (siteFor(url) !== FUEL || !isObject(fuel) || !fuelOf(fuel.type) || !isText(fuel.place)) return null;
  return { fuel: { type: fuel.type, brand: null, place: fuel.place, address: "", ...pick(fuel, { brand: isText, address: isText }) } };
}

/** What each kind has besides the rest. */
const MORE = { product: () => ({}), flight: readFlight, fuel: readFuel };

function readWatch(id, saved) {
  if (!isKey(id) || !isObject(saved) || !Object.hasOwn(MORE, saved.kind)) return null;
  if (!isText(saved.title) || !isPrice(saved.price) || !Array.isArray(saved.history)) return null;
  const history = saved.history.filter((h) => isTime(h?.t) && isPrice(h.p)).map(({ t, p }) => ({ t, p })).sort((a, b) => a.t - b.t);
  if (!history.length) return null;
  let url;
  try {
    url = saved.kind === "flight" ? new URL(saved.url).href : cleanUrl(saved.url);
  } catch {
    return null;
  }
  const more = MORE[saved.kind]({ ...saved, url });
  if (!more || !url.startsWith("https://")) return null;
  const isYesNo = (value) => typeof value === "boolean";
  return {
    ...pick(saved, {
      item: isKey, name: isText, low: isPrice, lastChecked: isTime, nextCheck: isTime, rules: Number.isInteger,
      used: isYesNo, home: isYesNo, car: isYesNo, available: isYesNo, targetMet: isYesNo, paired: isYesNo,
      gtin: barcode, photo: cleanPhoto, brand: isText, mpn: isText, color: isText, year: Number.isInteger, km: (km) => [km].flat().every(Number.isFinite),
    }),
    ...more, id, url, kind: saved.kind, title: saved.title.slice(0, 200), price: saved.price, history,
    currency: /^[A-Z]{3}$/.test(saved.currency) ? saved.currency : "EUR",
    target: isPrice(saved.target) ? saved.target : null,
    createdAt: isTime(saved.createdAt) ? saved.createdAt : history[0].t,
  };
}

/** What a file has inside. Fails if it is not one of ours. */
export function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new AppError("errBackup");
  }
  if (data?.app !== APP || !isObject(data.watches)) throw new AppError("errBackup");
  const all = Object.entries(data.watches).map(([id, saved]) => readWatch(id, saved)).filter(Boolean);
  const searches = (Array.isArray(data.searches) ? data.searches : [])
    .filter((s) => isObject(s) && ["homes", "cars"].includes(s.filters?.kind))
    .map((s) => ({ filters: cleanFilters(s.filters), createdAt: isTime(s.createdAt) ? s.createdAt : 0 }));
  if (!all.length && !searches.length) throw new AppError("errBackupEmpty");
  const finds = {};
  for (const [key, find] of Object.entries(isObject(data.finds) ? data.finds : {})) {
    if (!isKey(key) || !isObject(find)) continue;
    const skip = Array.isArray(find.skip) ? find.skip.filter(isText) : [];
    finds[key] = { at: isTime(find.at) ? find.at : 0, left: [], maybe: [], skip, rules: find.rules };
  }
  return {
    savedAt: isTime(data.savedAt) ? data.savedAt : null,
    watches: Object.fromEntries(all.map((w) => [w.id, w])),
    finds,
    searches,
    settings: isObject(data.settings) ? cleanPaces(pick(data.settings, { language: isText, interval: isTime, flightInterval: isTime, every: isObject, period: isObject })) : {},
    flightChecks: Number.isInteger(data.flightChecks) && data.flightChecks > 0 ? data.flightChecks : 0,
  };
}

/** Prices from before you followed it here go first. */
function joinHistory(older, mine) {
  const before = older.filter((h) => h.t < (mine[0]?.t ?? Infinity));
  return [...before, ...mine].filter((h, i, all) => !i || h.p !== all[i - 1].p);
}

/** The saved searches of the copy that you do not have here. They start again, with no old news. */
export function addSearches(searches, copy, newId) {
  const mine = new Set(Object.values(searches).map((s) => searchKey(s.filters)));
  const added = copy.filter((s) => !mine.has(searchKey(s.filters)) && mine.add(searchKey(s.filters)));
  const fresh = added.map((s) => ({ id: newId(), ...s, nextCheck: 0, seen: {}, news: [] }));
  return { ...searches, ...Object.fromEntries(fresh.map((s) => [s.id, s])) };
}

/** Adds what the copy has and this Chrome does not. What you follow here stays as it is, with the older prices added. */
export function addBackup({ watches, finds, settings, flightChecks }, copy) {
  const byUrl = new Map(Object.values(watches).map((w) => [w.url, w]));
  const sameItem = new Map(); // an item of the copy that you already follow here
  for (const saved of Object.values(copy.watches)) {
    const mine = byUrl.get(saved.url);
    if (!mine) continue;
    if (mine.currency === saved.currency) mine.history = joinHistory(saved.history, mine.history);
    if (!sameItem.has(itemKey(saved))) sameItem.set(itemKey(saved), mine);
  }
  for (const saved of Object.values(copy.watches)) {
    if (byUrl.has(saved.url) || watches[saved.id]) continue;
    const added = { failures: 0, error: null, nextCheck: 0, ...saved };
    const mine = sameItem.get(itemKey(saved));
    if (mine) {
      mine.item = itemKey(mine);
      const { item, title, target } = mine;
      Object.assign(added, { item, title, target, targetMet: meetsTarget(saved, target) });
    }
    watches[saved.id] = added;
    byUrl.set(saved.url, added);
  }
  return { watches, finds: { ...copy.finds, ...finds }, settings: { ...copy.settings, ...settings }, flightChecks: Math.max(flightChecks, copy.flightChecks) };
}
