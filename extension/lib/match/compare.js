import { compareCars } from "./cars.js";
import { sameBook } from "./books.js";
import { sameCards } from "./cards.js";
import { codesOf } from "./codes.js";
import { compareGames } from "./games.js";
import { isOneOff, kindOf } from "./kinds.js";
import { measures, sameBrand, sameName, terms } from "./names.js";
import { clash } from "./words.js";

// Pure rules to tell if two pages sell the same product.
//
// A page is { title, url } and what the shop says about it: gtin (barcode),
// brand, mpn (the maker's code), color, and for a used car its year and km.

/**
 * "same" needs proof: the barcode, the LEGO number, the maker's code, or the
 * exact kilometres of a car. A name is only a "maybe", because the language, the
 * edition or the colour is often left out. Card shops also mix up barcodes, so
 * there the same name with another barcode is worth asking about.
 */
export function compare(a, b) {
  const kinds = [kindOf(a), kindOf(b)];
  if (kinds.some(isOneOff)) return "different"; // you can still join the ads of one home yourself
  if (kinds.includes("cars")) return kinds[0] === kinds[1] ? compareCars(a, b) : "different";
  const one = codesOf(a);
  const other = codesOf(b);
  // A wine keeps its barcode from one year to the next.
  if (kinds.includes("drinks")) {
    const [year, otherYear] = [a, b].map((page) => page.title.match(/\b(19|20)\d\d\b/)?.[0]);
    if (year && otherYear && year !== otherYear) return "different";
  }
  if (one.gtin && one.gtin === other.gtin) return "same";
  const otherCode = one.gtin && other.gtin;
  if (kinds.includes("games")) return compareGames(a, b);
  if (kinds.includes("books")) return !otherCode && sameBook(a, b) ? "maybe" : "different";
  if (one.set && other.set) return one.set !== other.set ? "different" : otherCode ? "maybe" : "same";
  if (kinds.includes("cards") || kinds.includes("lego")) return sameCards(a, b) ? "maybe" : "different";
  if (one.mpn && one.mpn === other.mpn && sameBrand(a, b) !== false) {
    const sizes = [a, b].map((page) => measures(terms(page.title)));
    if (clash(...sizes)) return "different"; // the 128 GB and the 256 GB often share it
    return otherCode || /^\d+$/.test(one.mpn) ? "maybe" : "same";
  }
  // Each size of a shoe has its own barcode. For the rest, another barcode is another product.
  if (otherCode && !kinds.includes("clothes")) return "different";
  return sameName(a, b, kinds.includes("clothes")) ? "maybe" : "different";
}
