import { t } from "../i18n.js";
import { barcode } from "../match/codes.js";
import { decode, isA } from "./html.js";
import { parsePrice } from "./price.js";

// What the standard data of a page says about its product: the price, and what helps to recognise it.

const SOLD_OUT = /OutOfStock|SoldOut|Discontinued/i;
export const inStock = (text) => !SOLD_OUT.test(text ?? "");

/** The best offer of a product: { price, currency, available }. */
export function offerOf(product) {
  const offers = [];
  for (const offer of [product.offers ?? product.Offers].flat().filter(Boolean)) {
    const nested = [offer.offers].flat().filter(Boolean);
    for (const one of nested.length && offer.lowPrice == null ? nested : [offer]) {
      const spec = [one.priceSpecification].flat().filter(Boolean)[0];
      const price = parsePrice(one.price ?? one.Price ?? one.lowPrice ?? spec?.price);
      if (price == null) continue;
      offers.push({
        price,
        currency: String(one.priceCurrency ?? spec?.priceCurrency ?? "EUR").replace("€", "EUR"),
        available: inStock(one.availability),
      });
    }
  }
  // Prefer something you can actually buy, then the lowest price.
  offers.sort((a, b) => b.available - a.available || a.price - b.price);
  return offers[0];
}

// Shops often add their own name at the end: "Product » Shop".
export const productTitle = (name) => decode(name).replace(/\s+»\s+[^»]+$/, "") || t("untitled");

/** The barcode and other details, when the shop gives them. Some keep the barcode in another field. */
export function identity(product) {
  const offer = [product.offers].flat().filter(Boolean)[0] ?? {};
  const fields = [product, offer].flatMap((n) => [n.gtin, n.gtin13, n.gtin14, n.gtin12, n.ean, n.isbn, n.sku, n.mpn]);
  const gtin = fields.map(barcode).find(Boolean);
  return { ...(gtin && { gtin }), ...traits(product) };
}

/** What else helps to recognise it in another shop. For a used car: its year and kilometres. */
export function traits(product) {
  const text = (value) => (typeof value === "string" && value.trim() ? decode(value) : undefined);
  const { mileageFromOdometer: m } = product;
  const known = {
    brand: text(product.brand?.name ?? product.brand),
    mpn: text(product.mpn),
    color: text(product.color),
    ...(isA(product, "Vehicle", "Car") && carTraits(product.dateVehicleFirstRegistered ?? product.productionDate ?? product.vehicleModelDate, m?.minValue ? [m.minValue, m.maxValue] : (m?.value ?? m))),
  };
  return stated(known);
}

/** Without what the page does not say. */
const stated = (all) => Object.fromEntries(Object.entries(all).filter(([, value]) => value != null));

/** Some sites give the kilometres as a range: [160000, 169999]. */
export function carTraits(date, km) {
  const year = Number(String(date ?? "").match(/(19|20)\d\d/)?.[0]) || undefined;
  const number = (value) => Number(String(value ?? "").replace(/\D/g, "")) || undefined;
  return stated({ year, km: Array.isArray(km) ? km.map(number) : number(km) });
}
