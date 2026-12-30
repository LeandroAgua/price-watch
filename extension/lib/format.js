import { locale, t } from "./i18n.js";

// How numbers, prices and dates are written, in the language you chose.

export const numberText = (value) => value.toLocaleString(locale());
export const percentText = (ratio) => ratio.toLocaleString(locale(), { style: "percent", maximumFractionDigits: 0 });

/** "99 565 km", or "160 000–169 999 km" when only a range is known. */
export const kmText = (km) => `${[km].flat().map(numberText).join("–")} km`;

export function money(value, currency = "EUR", options = {}) {
  try {
    return new Intl.NumberFormat(locale(), { style: "currency", currency, ...options }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

/** The price of an item, or another value written the same way. At the pump, prices have three decimals. */
export const priceText = ({ kind, price, currency }, value = price) =>
  money(value, currency, kind === "fuel" ? { minimumFractionDigits: 3 } : {});

/** "184 €" and not "184,00 €". */
export const shortMoney = (value, currency) => money(value, currency, { trailingZeroDisplay: "stripIfInteger" });

export function currencySymbol(currency = "EUR") {
  try {
    return new Intl.NumberFormat(locale(), { style: "currency", currency }).formatToParts(1).find((p) => p.type === "currency").value;
  } catch {
    return currency;
  }
}

export const dateTime = (time) => new Date(time).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const dateOnly = (time) => new Date(time).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
/** A day written as "2027-03-12", in the way you ask for. */
export const dateLike = (day, options) => new Date(day.slice(0, 10) + "T12:00").toLocaleDateString(locale(), options);

/** "in 5 minutes", or "5 minutes ago" when it is negative. */
function awayText(minutes, numeric) {
  const format = new Intl.RelativeTimeFormat(locale(), { numeric });
  const size = Math.abs(minutes);
  if (size < 60) return format.format(minutes, "minute");
  const [length, unit] = size < 1440 ? [60, "hour"] : [1440, "day"];
  return format.format(Math.sign(minutes) * Math.round(size / length), unit);
}

export function ago(time) {
  const minutes = Math.round((Date.now() - time) / 60_000);
  return minutes < 1 ? t("justNow") : awayText(-minutes, "auto");
}
export const soon = (time) => awayText(Math.max(1, Math.round((time - Date.now()) / 60_000)), "always");

/** How often, from a number of minutes. */
export function intervalText(minutes) {
  if (minutes < 60) return t("everyMinutes", { n: minutes });
  if (minutes === 60) return t("everyHour");
  return minutes === 1440 ? t("everyDay") : t("everyHours", { n: minutes / 60 });
}
