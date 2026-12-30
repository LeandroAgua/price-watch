// The numbers of the Statistics tab. One small record for each day, so only today's is ever written.
// Pure functions.

import { isoDay } from "./flights.js";

export const DAYS_KEPT = 30;
const PREFIX = "stats:";
const DAY = 86_400_000;
const REFUSED = new Set([401, 402, 403, 429, 503]);

export const dayKey = (time) => PREFIX + isoDay(new Date(time));
export const isDayKey = (key) => key.startsWith(PREFIX);

/** The names of the last days, oldest first. Counted from noon, so a change of the clock skips none. */
export function lastDays(count, now) {
  const noon = new Date(now).setHours(12, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => dayKey(noon - (count - 1 - i) * DAY));
}
export const oldDays = (keys, now) => {
  const first = lastDays(DAYS_KEPT, now)[0];
  return keys.filter((key) => isDayKey(key) && key < first);
};

const none = () => ({ n: 0, refused: 0, failed: 0, bytes: 0, ms: 0 });
export const newDay = () => ({ ...none(), worked: 0, hours: {}, sites: {}, why: {} });

function add(to, from) {
  for (const key of ["n", "refused", "failed", "bytes", "ms"]) to[key] += from[key];
}

/** Adds one request that ended to its day. */
export function count(day, { host, why, at, status, ms, bytes, worked }) {
  const one = { n: 1, refused: REFUSED.has(status) ? 1 : 0, failed: !REFUSED.has(status) && (status === 0 || status >= 500) ? 1 : 0, bytes, ms };
  add(day, one);
  add((day.sites[host] ??= none()), one);
  add((day.why[why] ??= none()), one);
  day.worked += worked;
  const hour = new Date(at).getHours();
  day.hours[hour] = (day.hours[hour] ?? 0) + 1;
  return day;
}

/** Several days as one. */
export function total(days) {
  const all = newDay();
  for (const day of days) {
    add(all, day);
    all.worked += day.worked;
    for (const part of ["sites", "why"]) for (const [key, value] of Object.entries(day[part])) add((all[part][key] ??= none()), value);
    for (const [hour, n] of Object.entries(day.hours)) all.hours[hour] = (all.hours[hour] ?? 0) + n;
  }
  return all;
}

/** The biggest first, as [name, numbers]. */
export const ranked = (part) => Object.entries(part).sort(([, a], [, b]) => b.n - a.n || b.bytes - a.bytes);

/** How many times a price you follow changed since then. The first price is not a change. */
export const priceChanges = (watches, since) => watches.reduce((sum, w) => sum + (w.history ?? []).slice(1).filter((h) => h.t >= since).length, 0);

/**
 * The sites that are paused now, the first to come back first. A key such as "find:shop.pt" is a
 * shop where only the search for the same item is paused: its prices are still checked.
 */
export function pausesOf(paused, now) {
  const list = Object.entries(paused).filter(([, until]) => until > now).sort(([, a], [, b]) => a - b);
  const [finding, checking] = [true, false].map((find) => list.filter(([key]) => key.startsWith("find:") === find).map(([key, until]) => ({ domain: key.replace(/^find:/, ""), until })));
  return { checking, finding: finding.filter(({ domain }) => !checking.some((one) => one.domain === domain)) };
}

// ---------- texts ----------

export function sizeText(bytes, locale) {
  const [value, unit] = bytes >= 1e9 ? [bytes / 1e9, "GB"] : bytes >= 1e6 ? [bytes / 1e6, "MB"] : [bytes / 1e3, "KB"];
  return `${value.toLocaleString(locale, { maximumFractionDigits: value < 10 ? 1 : 0 })} ${unit}`;
}

export function spentText(ms, locale) {
  if (ms < 60_000) return `${(ms / 1000).toLocaleString(locale, { maximumFractionDigits: ms < 10_000 ? 1 : 0 })} s`;
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60 ? `${minutes % 60} min` : ""}`.trim();
}
