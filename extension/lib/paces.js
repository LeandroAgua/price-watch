import { isSoon } from "./flights/trip.js";
import { itemType } from "./groups.js";
import { tabOf } from "./items.js";
import { GROUPS } from "./sites.js";

// Prices do not all move the same way, so each type has its own pace: how often it is
// checked, and how many days back a price has to be the lowest for you to be told.
// You can change both. Only what you changed is saved, in `every` and `period`.

/** How often you can ask for, in minutes. */
export const INTERVALS = [30, 60, 180, 360, 720, 1440];
/** Days. With 0, every price since you started counts. */
export const PERIODS = [7, 14, 30, 90, 180, 365, 0];

/** The types, and two more: the last weeks before a flight, when prices move most, and the searches you saved. */
export const PACES = { ...GROUPS, flightsSoon: "typeFlightsSoon", searches: "savedSearches" };

const EVERY = { books: 1440, homes: 1440, cars: 180, flights: 720, flightsSoon: 360, fuel: 360, searches: 180 };
const USUAL = { every: 720, period: 30 };

export const everyFor = (type, settings) => settings?.every?.[type] ?? EVERY[type] ?? USUAL.every;
export const periodFor = (type, settings) => settings?.period?.[type] ?? USUAL.period;

/** These two only say how often to check: the alert is that of flights, or of anything new. */
export const hasPeriod = (type) => !["flightsSoon", "searches"].includes(type);

export const paceOf = (item) => (tabOf(item) === "products" ? itemType(item) : tabOf(item));
/** How often to check this item now, in minutes. */
export const minutesFor = (item, settings, now = Date.now()) => everyFor(isSoon(item, now) ? "flightsSoon" : paceOf(item), settings);

const only = (values, allowed) =>
  Object.fromEntries(Object.entries(values ?? {}).filter(([type, value]) => Object.hasOwn(PACES, type) && allowed.includes(value)));

/** The settings with only choices that exist. Before version 1.40 there was one choice for flights and one for everything else. */
export function cleanPaces({ interval, flightInterval, intervals, every, period, ...settings }) {
  const old = Object.keys(PACES).map((type) => [type, type.startsWith("flights") ? flightInterval : interval]);
  const chosen = { every: only({ ...Object.fromEntries(old), ...every }, INTERVALS), period: only(period, PERIODS) };
  for (const [name, values] of Object.entries(chosen)) if (Object.keys(values).length) settings[name] = values;
  return settings;
}
