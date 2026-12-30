import { barcode } from "../match/codes.js";
import { cleanPhoto } from "../photos.js";
import { decode, isA, meta, productData } from "./html.js";

// What else a page says: its photo, its ISBN, and whether it sells a home or a car.

/** The main photo of an ad: the one the page gives to be shared, or the first in its data. */
export function photoOf(html) {
  const shared = cleanPhoto(decode(meta(html, "og:image")));
  if (shared && !shared.includes("rating-banners")) return shared; // AutoUncle's has the price written on it
  for (const node of productData(html)) {
    const [first] = [node.image].flat();
    const photo = cleanPhoto(first?.contentUrl ?? first?.url ?? first);
    if (photo) return photo;
  }
  return null;
}

const HOMES = /\/imoveis\//; // OLX says where the ad is

/** Whether a page is about a house or an apartment, on sites that sell other things too. */
export function isHome(html, url) {
  if (/\/(imobiliario|imoveis)\//.test(new URL(url).pathname)) return true;
  return [...productData(html)].some((node) => isA(node, "RealEstateListing") || (isA(node, "Product") && HOMES.test(node.category ?? "")));
}

/** The ISBN of a book, from what is written on the page or from the name of its picture. */
export function isbnIn(html) {
  const text = html.replace(/\\u003c.*?\\u003e|<[^>]*>/g, " ");
  const written = text.match(/ISBN(?:-?13)?[^\d]{0,40}(97[89][\d-]{10,14})/i)?.[1];
  return barcode(written?.replaceAll("-", "")) ?? barcode(meta(html, "og:image").match(/(?<!\d)97[89]\d{10}(?!\d)/)?.[0]);
}
