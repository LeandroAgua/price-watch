// Prices, as shops write them.

/** Some shops publish 16.0325. */
const inCents = (number) => {
  const value = Math.round(number * 100) / 100;
  return value > 0 && Number.isFinite(value) ? value : null;
};

export function parsePrice(value) {
  if (typeof value === "number") return inCents(value);
  let text = String(value ?? "").replace(/[^\d.,]/g, "");
  if (!text) return null;
  const comma = text.lastIndexOf(",");
  const dot = text.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    // Whichever comes last is the decimal separator.
    text = comma > dot ? text.replace(/\./g, "").replace(",", ".") : text.replace(/,/g, "");
  } else if (comma >= 0) {
    text = /^\d{1,3}(,\d{3})+$/.test(text) ? text.replace(/,/g, "") : text.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, "");
  }
  return inCents(Number(text));
}
