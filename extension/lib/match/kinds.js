import { siteFor } from "../sites.js";
import { flat, plain } from "../text.js";
import { ISBN } from "./books.js";
import { barcode, codesOf } from "./codes.js";
import { isGame } from "./games.js";

// What kind of thing a page sells, which says where else to look and how to compare it.

const CARDS = /pok[eé]mon|\btcg\b|magic: the|yu-gi-oh|lorcana|one piece card|booster/i;
const CLOTHES = /\b(sapatilhas?|sapatos?|sandalias?|chinelos|botins|sneakers?|t-shirts?|camisas?|camisolas?|sweatshirts?|hoodies?|polo|calcas|jeans|calcoes|leggings|vestidos?|saias?|blusas?|casacos?|blusao|parka|cardigan|meias|boxers|pijamas?|soutien|biquini|fato de banho|fato de treino|gorros?|cachecol|moda[- ](homem|mulher|infantil)|sneaker[- ]room)\b/;

/** Ads of one single thing. No other shop has it, so there is nothing to look for. */
export const isOneOff = (kind) => kind === "homes" || kind === "ads";

/**
 * "homes", "ads" (anything second-hand), "cars", "lego", "cards", "clothes", "games", "books", "sport", "jewels",
 * "music", "drinks", one of EVERYDAY (shops/build.js), or "any" when we can't tell.
 */
export function kindOf(page) {
  const site = siteFor(page.url);
  if (page.home || site.group === "homes") return "homes";
  if (site.ad) return site.group === "cars" && (!site.homes || page.car || page.km || page.year) ? "cars" : "ads"; // OLX sells anything
  if (site.group === "clothes") return "clothes";
  const code = barcode(page.gtin);
  if (code ? ISBN.test(code) : site.group === "books") return "books";
  if (site.group === "games" || isGame(flat(page.title))) return "games";
  if (codesOf(page).set || /lego/i.test(page.title)) return "lego";
  if (site.group === "cards" || CARDS.test(page.title)) return "cards";
  if (CLOTHES.test(plain(`${page.title} ${new URL(page.url).pathname}`))) return "clothes";
  if (["sport", "jewels", "music", "drinks"].includes(site.group)) return site.group;
  // A bookshop can sell toys too.
  return site.group !== "books" && site.list?.sells.length === 1 ? site.list.sells[0] : "any";
}
