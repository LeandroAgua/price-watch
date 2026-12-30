import { locale, t } from "./i18n.js";
import { siteFor } from "./sites.js";

// Pure rules: given what we knew and what we just read, decide what to store
// and which alerts to raise. No browser APIs here, so it is easy to test.

export function money(value, currency = "EUR") {
  try {
    return new Intl.NumberFormat(locale(), { style: "currency", currency }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function currencySymbol(currency = "EUR") {
  try {
    return new Intl.NumberFormat(locale(), { style: "currency", currency }).formatToParts(1).find((p) => p.type === "currency").value;
  } catch {
    return currency;
  }
}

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

const DAY = 86_400_000;
export const TREND_DAYS = 30;
const BIG_MOVE = 0.05;

/** How much a price moved in the last 30 days (or since we started, if later). */
export function trend(record, now) {
  const history = record.history ?? [];
  if (!history.length || record.price == null) return { from: null, ratio: 0 };
  const start = history.findLast((h) => h.t <= now - TREND_DAYS * DAY) ?? history[0];
  return { from: start.p, ratio: record.price / start.p - 1 };
}

const SAME = 0.01;
const DAYS_FOR_RECORD = 14;

/**
 * Where the price stands: "record" (lowest ever seen), "down", "same" or "up".
 * A record needs two weeks of history, or every first drop would be one. Used
 * cars rarely go up, so for them nearly every drop would be a record too.
 */
export function priceLevel(record, now) {
  const { ratio } = trend(record, now);
  const history = record.history ?? [];
  if (!record.used && history.length > 1 && now - history[0].t >= DAYS_FOR_RECORD * DAY) {
    const highest = Math.max(...history.map((h) => h.p));
    if (record.price <= lowest(history) && record.price <= highest * (1 - SAME)) return "record";
  }
  if (Math.abs(ratio) < SAME) return "same";
  return ratio < 0 ? "down" : "up";
}

/**
 * The few things worth seeing first: targets reached, record lows, then the biggest moves.
 */
export function highlights(watches, now, limit = 4) {
  const rows = [];
  for (const watch of watches) {
    const { from, ratio } = trend(watch, now);
    const reached = !!watch.targetMet;
    const level = priceLevel(watch, now);
    const freshRecord = level === "record" && ratio <= -SAME;
    if (!reached && !freshRecord && Math.abs(ratio) < BIG_MOVE) continue;
    rows.push({ watchId: watch.id, title: watch.title, price: watch.price, currency: watch.currency, from, ratio, reached, level });
  }
  return rows.sort((a, b) => b.reached - a.reached || (b.level === "record") - (a.level === "record") || Math.abs(b.ratio) - Math.abs(a.ratio)).slice(0, limit);
}

/** A smaller drop is not worth a message. */
export const WORTH_TELLING = 0.02;
export const clearlyLower = (price, than) => price <= than * (1 - WORTH_TELLING);

/**
 * `others` is the same product in other shops: only the best of them all deserves an alert.
 * `low` is the lowest price you know about. Small drops leave it alone, so several of them add up to one alert.
 */
export function applyProduct(watch, reading, now, others = []) {
  const events = [];
  const first = watch.price == null;
  const before = watch.price;
  const known = first ? null : Math.min(...[watch, ...others].map((w) => w.low ?? lowest(w.history)));
  const soldOut = watch.available === false;
  watch.title ||= reading.title;
  const title = others.length ? `${watch.title} (${siteFor(watch.url).name})` : watch.title;
  watch.currency = reading.currency;
  const result = recordPrice(watch, reading.price, now);

  if (result === "suspicious") {
    events.push({
      priority: "low",
      title: t("evUnusual"),
      text: t("evUnusualText", { title, price: money(reading.price, reading.currency), before: money(before, reading.currency) }),
      url: watch.url,
    });
    return events;
  }

  watch.available = reading.available;
  const met = watch.target != null && watch.available && watch.price <= watch.target;
  const beaten = others.some((o) => o.targetMet && o.price <= watch.price);
  const elsewhere = others.some((o) => o.available !== false && !o.error && o.price <= watch.price);
  watch.low ??= first ? watch.price : known;
  if (met && !watch.targetMet && !beaten) {
    events.push({
      priority: "high",
      title: t("evTarget"),
      text: t("evTargetText", { title, price: money(watch.price, watch.currency), target: money(watch.target, watch.currency) }),
      url: watch.url,
    });
  } else if (soldOut && watch.available && !elsewhere) {
    events.push({ priority: "high", title: t("evBack"), text: t("evBackText", { title, price: money(watch.price, watch.currency) }), url: watch.url });
  } else if (!first && watch.available && result === "changed" && clearlyLower(watch.price, known)) {
    events.push({
      title: t("evLowest"),
      text: t("evLowestText", { title, price: money(watch.price, watch.currency), before: money(before, watch.currency) }),
      url: watch.url,
    });
  }
  if (events.length) watch.low = Math.min(watch.low, watch.price);
  watch.targetMet = met;
  return events;
}
