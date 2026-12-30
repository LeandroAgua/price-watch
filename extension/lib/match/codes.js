import { plain } from "../text.js";
import { slug } from "./addresses.js";

// The codes that identify a product in any shop.

/** A barcode (EAN, UPC, GTIN) without its leading zeros, or null if it is not a real one. */
export function barcode(value) {
  const digits = String(value ?? "").trim();
  if (!/^\d{12,14}$/.test(digits)) return null;
  const sum = [...digits].reverse().reduce((total, d, i) => total + d * (i % 2 ? 3 : 1), 0);
  const short = digits.replace(/^0+/, "");
  // 13 digits starting with 2 are codes a shop makes up for itself.
  return sum % 10 || short.length < 11 || (short.length === 13 && short[0] === "2") ? null : short;
}

const only = (list) => (new Set(list).size === 1 ? list[0] : null);
/** The numbers of a LEGO set in a text. */
export const setNumbers = (text) => [...String(text).matchAll(/(?<!\d)\d{5}(?!\d)/g)].map((m) => m[0]);

/** LEGO sets have a number of their own, printed on every box. */
function legoSet({ title, url, brand }) {
  const own = /^https:\/\/www\.lego\.com\//.test(url);
  if (!own && !/lego/i.test(`${title} ${brand ?? ""} ${slug(url)}`)) return null;
  if (/\b(luz|luzes|led|light|lights|lighting|vitrine|expositor|acrilico|acrylic|compativel|compatible|livro|ps[45]|xbox|switch)\b/.test(plain(title))) return null;
  const inTitle = setNumbers(title);
  return only(inTitle.length ? inTitle : setNumbers(slug(url)));
}

/** The code the maker gives a product ("HV0823-001", "WH-1000XM5"), without separators. */
function makerCode(value) {
  const code = plain(value).replace(/[^a-z0-9]/g, "");
  return /\d/.test(code) && code.length >= 6 && code.length <= 20 && !barcode(code) ? code : null;
}

/** What identifies a product: { gtin, set, mpn }. Any can be missing. */
export const codesOf = (page) => ({ gtin: barcode(page.gtin), set: legoSet(page), mpn: makerCode(page.mpn) });
