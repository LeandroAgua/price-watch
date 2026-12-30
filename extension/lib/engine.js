import { priceText } from "./format.js";
import { t } from "./i18n.js";
import { siteFor } from "./sites.js";
import { DAY } from "./time.js";

// Pure rules: given what we knew and what we just read, decide what to store
// and which alerts to raise. No browser APIs here, so it is easy to test.

const TOO_LOW = 0.3;
const TOO_HIGH = 3;

/**
 * Stores a price on `record`. Returns "same", "changed" or "suspicious".
 * An absurd jump is held back until a second check in a row confirms it.
 */
function recordPrice(record, price, now) {
  record.history ??= [];
  const previous = record.price;
  if (previous === price) {
    delete record.pending;
    return "same";
  }
  if (previous != null && record.pending !== price) {
    const ratio = price / previous;
    if (ratio < TOO_LOW || ratio > TOO_HIGH) {
      record.pending = price;
      return "suspicious";
    }
  }
  delete record.pending;
  record.price = price;
  record.history.push({ t: now, p: price });
  return "changed";
}

export const lowest = (history) => Math.min(...history.map((h) => h.p));

/**
 * The price a new one is compared with: the lowest of the last `days`, or of all time with 0.
 * Small drops leave it alone, so several of them add up to one alert.
 */
function lowestIn(record, days, now) {
  const { history } = record;
  const from = days ? now - days * DAY : -Infinity;
  const start = history.findLastIndex((h) => h.t <= from); // the price it had when those days began
  return history.slice(Math.max(0, start)).reduce((low, { p }) => (clearlyLower(p, low, changesOf(record)) ? p : low), Infinity);
}

const TREND_DAYS = 30;

// Which changes count: less than `same` is no change, `telling` is worth a message and `big` is seen first.
const CHANGES = { same: 0.01, telling: 0.02, big: 0.05 };
const FUEL_CHANGES = { same: 0.005, telling: 0.01, big: 0.02 }; // a cent matters at the pump
const changesOf = (record) => (record.kind === "fuel" ? FUEL_CHANGES : CHANGES);

/** The last price of a site that refuses checks. It will not change, so it says nothing about now. */
const isOld = ({ url }) => !!url && !!siteFor(url).refuses;

/** How much a price moved in the last 30 days (or since we started, if later). */
export function trend(record, now) {
  const history = record.history ?? [];
  if (!history.length || record.price == null || isOld(record)) return { from: null, ratio: 0 };
  const start = history.findLast((h) => h.t <= now - TREND_DAYS * DAY) ?? history[0];
  return { from: start.p, ratio: record.price / start.p - 1 };
}

const DAYS_FOR_RECORD = 14;

/**
 * Where the price stands: "record" (lowest ever seen), "down", "same" or "up".
 * A record needs two weeks of history, or every first drop would be one. Used
 * cars rarely go up, so for them nearly every drop would be a record too.
 */
export function priceLevel(record, now) {
  if (isOld(record)) return "same";
  const { ratio } = trend(record, now);
  const { same } = changesOf(record);
  const history = record.history ?? [];
  if (!record.used && history.length > 1 && now - history[0].t >= DAYS_FOR_RECORD * DAY) {
    const highest = Math.max(...history.map((h) => h.p));
    if (record.price <= lowest(history) && record.price <= highest * (1 - same)) return "record";
  }
  if (Math.abs(ratio) < same) return "same";
  return ratio < 0 ? "down" : "up";
}

/**
 * The few things worth seeing first: targets reached, record lows, then the biggest moves.
 */
export function highlights(watches, now, limit = 4) {
  const rows = [];
  for (const watch of watches) {
    const { from, ratio } = trend(watch, now);
    const { same, big } = changesOf(watch);
    const reached = !!watch.targetMet;
    const level = priceLevel(watch, now);
    const freshRecord = level === "record" && ratio <= -same;
    if (!reached && !freshRecord && Math.abs(ratio) < big) continue;
    rows.push({ watchId: watch.id, title: watch.title, kind: watch.kind, price: watch.price, currency: watch.currency, from, ratio, reached, level });
  }
  return rows.sort((a, b) => b.reached - a.reached || (b.level === "record") - (a.level === "record") || Math.abs(b.ratio) - Math.abs(a.ratio)).slice(0, limit);
}

/** A smaller drop is not worth a message. */
export const clearlyLower = (price, than, { telling } = CHANGES) => price <= than * (1 - telling);

export const meetsTarget = (page, target) => target != null && page.available !== false && page.price <= target;

/**
 * `others` is the same product in other shops: only the best of them all deserves an alert.
 * `days` is how far back a price has to be the lowest to be worth an alert, so a sale that comes back counts.
 */
export function applyProduct(watch, reading, now, others = [], days = 0) {
  const before = watch.price;
  const first = before == null;
  const all = [watch, ...others];
  const known = first ? null : Math.min(...all.map((w) => lowestIn(w, days, now)));
  const best = Math.min(...all.map((w) => lowest(w.history)));
  const soldOut = watch.available === false;
  watch.title ||= reading.title;
  const title = others.length ? `${watch.title} (${siteFor(watch.url).name})` : watch.title;
  watch.currency = reading.currency;
  const inMoney = (value) => priceText(watch, value);
  const change = recordPrice(watch, reading.price, now);

  if (change === "suspicious") {
    const text = t("evUnusualText", { title, price: inMoney(reading.price), before: inMoney(before) });
    return [{ priority: "low", title: t("evUnusual"), text, url: watch.url }];
  }

  watch.available = reading.available;
  const price = inMoney(watch.price);
  const met = watch.available && meetsTarget(watch, watch.target);
  const beaten = others.some((o) => o.targetMet && o.price <= watch.price);
  const elsewhere = others.some((o) => o.available !== false && !o.error && o.price <= watch.price);

  let event = null;
  if (met && !watch.targetMet && !beaten) {
    event = { priority: "high", title: t("evTarget"), text: t("evTargetText", { title, price, target: inMoney(watch.target) }) };
  } else if (soldOut && watch.available && !elsewhere) {
    event = { priority: "high", title: t("evBack"), text: t("evBackText", { title, price }) };
  } else if (!first && watch.available && change === "changed" && clearlyLower(watch.price, known, changesOf(watch))) {
    event = { title: watch.price < best ? t("evLowest") : t("evLowestIn", { n: days }), text: t("evLowestText", { title, price, before: inMoney(before) }) };
  }
  watch.targetMet = met;
  return event ? [{ ...event, url: watch.url }] : [];
}
