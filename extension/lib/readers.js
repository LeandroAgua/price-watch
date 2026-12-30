import { AppError, t } from "./i18n.js";
import { barcode } from "./match.js";
import { cleanPhoto } from "./photos.js";

// Readers turn a page's HTML into data. They are plain functions with no
// browser APIs, because service workers have no DOMParser.
// Each gives { title, price, currency, available } and what helps to recognise the product.

export class ReadError extends AppError {}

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

const ACCENTS = { acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303", uml: "\u0308", cedil: "\u0327", ring: "\u030a" };
/** &ccedil; is a c with a cedilla. */
const accented = (code) => code.replace(/^([a-z])(acute|grave|circ|tilde|uml|cedil|ring)$/i, (_, letter, mark) => (letter + ACCENTS[mark.toLowerCase()]).normalize("NFC"));
const ENTITIES = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", raquo: "»" };
export const decode = (text) =>
  String(text ?? "")
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, code) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? (accented(code) === code ? all : accented(code));
      const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
    })
    .replace(/\s+/g, " ")
    .trim();

function* walk(node) {
  if (Array.isArray(node)) {
    for (const child of node) yield* walk(child);
  } else if (node && typeof node === "object") {
    yield node;
    for (const child of Object.values(node)) yield* walk(child);
  }
}

const isA = (node, ...types) => [node["@type"]].flat().some((t) => types.includes(String(t).split("/").pop()));

function offerOf(product) {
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
        available: !/OutOfStock|SoldOut|Discontinued/i.test(one.availability ?? ""),
      });
    }
  }
  // Prefer something you can actually buy, then the lowest price.
  offers.sort((a, b) => b.available - a.available || a.price - b.price);
  return offers[0];
}

// Shops often add their own name at the end: "Product » Shop".
const productTitle = (name) => decode(name).replace(/\s+»\s+[^»]+$/, "") || t("untitled");

/** The barcode and other details, when the shop gives them. Some keep the barcode in another field. */
function identity(product) {
  const offer = [product.offers].flat().filter(Boolean)[0] ?? {};
  const fields = [product, offer].flatMap((n) => [n.gtin, n.gtin13, n.gtin14, n.gtin12, n.ean, n.isbn, n.sku, n.mpn]);
  const gtin = fields.map(barcode).find(Boolean);
  return { ...(gtin && { gtin }), ...traits(product) };
}

/** What else helps to recognise it in another shop. For a used car: its year and kilometres. */
function traits(product) {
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
function carTraits(date, km) {
  const year = Number(String(date ?? "").match(/(19|20)\d\d/)?.[0]) || undefined;
  const number = (value) => Number(String(value ?? "").replace(/\D/g, "")) || undefined;
  return stated({ year, km: Array.isArray(km) ? km.map(number) : number(km) });
}

/** What every size has in common. */
function groupTraits(group, nodes) {
  const all = nodes.map(traits);
  const shared = Object.entries(all[0]).filter(([key, value]) => all.every((one) => one[key] === value));
  return { ...traits(group), ...Object.fromEntries(shared) };
}

/** The address of a page, with and without the part after "?". */
function addressOf(url, base) {
  if (!url || !URL.canParse(url, base)) return {};
  const { pathname, search } = new URL(url, base);
  const path = decodeURI(pathname).replace(/\/$/, "");
  return { path, full: path + search };
}

/**
 * Clothes list each size on its own. Sizes at the same price count as one
 * product, or it would look sold out as soon as the first size is gone.
 * When other colours have a page of their own, only the ones of this page count.
 */
function readGroup(group, pageUrl) {
  const every = [group.hasVariant].flat().filter(Boolean).map((v) => ({ name: v.name, offer: offerOf(v), node: v })).filter((v) => v.offer);
  const here = addressOf(pageUrl);
  const own = (part) => here[part] && every.filter((v) => addressOf(v.node.url ?? [v.node.offers].flat()[0]?.url, pageUrl)[part] === here[part]);
  const variants = [own("full"), own("path"), every].find((some) => some?.length) ?? [];
  if (!variants.length) return null;
  const [first] = variants;
  const alike = variants.filter((v) => v.offer.price === first.offer.price);
  const name = variants.length > 1 && alike.length === variants.length ? group.name : first.name;
  return { title: productTitle(name || group.name || first.name), ...first.offer, available: alike.some((v) => v.offer.available), ...(variants.length === 1 && identity(first.node)), ...groupTraits(group, variants.map((v) => v.node)) };
}

/** The full name some shops keep for the page, as in "Elden Ring PS4". */
export const pageTitle = (html) => decode(meta(html, "og:title"));

function meta(html, property) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (tag.match(/\bproperty\s*=\s*["']([^"']*)["']/i)?.[1] !== property) continue;
    return tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find((v) => v != null) ?? "";
  }
  return "";
}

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

/** The year and kilometres of a car. Some sites give them apart from the price. */
function carIn(html) {
  const cars = [...productData(html)].filter((node) => isA(node, "Vehicle", "Car"));
  const found = Object.assign({}, ...cars.map(({ brand, mpn, color, ...node }) => traits(node)));
  if (!cars.length || found.km) return found;
  // OLX has the kilometres only in the page's own data.
  const km = html.match(/\\?"key\\?":\\?"quilometros\\?".{0,160}?\\?"normalizedValue\\?":\\?"(\d+)/)?.[1];
  return km ? { ...found, km: Number(km) } : found;
}

function* productData(html) {
  for (const [, body] of html.matchAll(/<script[^>]*application\/ld(?:\+|&#x2B;)json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      continue;
    }
    yield* walk(data);
  }
}

/** The price of a home can be in the offer, in the ad itself, or in an offer that the ad only names. */
function readHome(ad, html) {
  const named = (node) => (node?.["@id"] && [...productData(html)].find((other) => other["@id"] === node["@id"] && other.price != null)) || node;
  const { mainEntity } = ad;
  const offer = offerOf({ offers: [ad.offers, mainEntity, mainEntity?.offers, ad].flat().map(named) });
  return offer && { title: productTitle(ad.name ?? mainEntity?.name ?? meta(html, "og:title")), ...offer, home: true };
}

// OLX says where the ad is. Facebook has a number for homes to rent and another for homes for sale.
const FACEBOOK_CARS = "807311116002614";
/** A car on Facebook Marketplace, which sells anything. */
export const isCar = (html) => [...productData(html)].some((node) => String(node.category ?? "") === FACEBOOK_CARS);

const HOMES = /\/imoveis\/|^(1468271819871448|1270772586445798)$/;

/** Whether a page is about a house or an apartment, on sites that sell other things too. */
export function isHome(html, url) {
  if (/\/(imobiliario|imoveis)\//.test(new URL(url).pathname)) return true;
  return [...productData(html)].some((node) => isA(node, "RealEstateListing") || (isA(node, "Product") && HOMES.test(node.category ?? "")));
}

/** iad gives the price of the home apart from its description. */
export function readIad(html) {
  const offer = offerOf({ offers: [...productData(html)].filter((node) => isA(node, "Offer")).slice(0, 1) });
  if (!offer) throw new ReadError("errNoPrice");
  return { title: productTitle(meta(html, "og:title")), ...offer };
}

export function readJsonLd(html, pageUrl) {
  for (const node of productData(html)) {
    const home = isA(node, "RealEstateListing") && readHome(node, html);
    if (home) return home;
    if (isA(node, "ProductGroup")) {
      const group = readGroup(node, pageUrl);
      if (group) return group;
    }
    if (!isA(node, "Product", "ProductGroup", "Vehicle", "Car", "Book")) continue;
    const offer = offerOf(node);
    if (offer) return { title: productTitle(node.name ?? node.Name ?? meta(html, "og:title")), ...offer, ...identity(node), ...carIn(html) };
  }
  return readMeta(html);
}

/** Some shops only publish the price, or only the one with VAT, in the page's meta tags. */
export function readMeta(html) {
  const price = parsePrice(meta(html, "product:price:amount"));
  if (price == null) throw new ReadError("errNoPrice");
  return {
    title: productTitle(meta(html, "og:title")),
    price,
    currency: meta(html, "product:price:currency") || "EUR",
    available: !/out|sold|discontinued/i.test(meta(html, "product:availability")),
  };
}

/** The first price marked in the page itself, as in <meta itemprop="price" content="8.99">. Only for shops where that is the product's. */
export function readMicrodata(html) {
  const marked = (name) => {
    const tag = html.match(new RegExp(`<[a-z]+\\b[^>]*\\bitemprop=["']${name}["'][^>]*>`, "i"))?.[0];
    return tag?.match(/\b(?:content|href)=["']([^"']*)["']/i)?.[1];
  };
  const price = parsePrice(marked("price"));
  if (price == null) throw new ReadError("errNoPrice");
  const gtin = barcode(marked("gtin13") ?? marked("gtin") ?? marked("sku"));
  const title = meta(html, "og:title") || html.match(/<title[^>]*>([^<]*)/i)?.[1];
  return {
    title: productTitle(decode(title).split(" | ")[0]), price, currency: marked("priceCurrency") || "EUR",
    available: !/OutOfStock|SoldOut|Discontinued/i.test(marked("availability") ?? ""), ...(gtin && { gtin }),
  };
}

/** Steam gives the data of a game apart from its page, which can ask for your age first. */
export function readSteam(text) {
  const { data } = Object.values(text.startsWith("{") ? JSON.parse(text) : {})[0] ?? {};
  const price = parsePrice((data?.price_overview?.final ?? 0) / 100);
  if (price == null) throw new ReadError("errNoPrice"); // free, or no longer sold
  return { title: productTitle(data.name), price, currency: data.price_overview.currency, available: true };
}

/** "O Jantar eBook por Freida McFadden - EPUB | Rakuten Kobo Portugal" */
export function readKobo(html) {
  const [, currency, price] = html.match(/productPriceDetail\\?":\{.{0,120}?ourPrice\\?":\{\\?"currency\\?":\\?"(\w{3})\\?",\\?"price\\?":([\d.]+)/) ?? [];
  if (!parsePrice(price)) throw new ReadError("errNoPrice");
  const gtin = barcode(html.match(/\\?"isbn\\?":\\?"(\d{13})/)?.[1]);
  return { title: productTitle(decode(meta(html, "og:title")).split(/ eBook (?:por|by) /i)[0]), price: parsePrice(price), currency, available: true, ...(gtin && { gtin }) };
}

/** The ISBN of a book, from what is written on the page or from the name of its picture. */
export function isbnIn(html) {
  const text = html.replace(/\\u003c.*?\\u003e|<[^>]*>/g, " ");
  const written = text.match(/ISBN(?:-?13)?[^\d]{0,40}(97[89][\d-]{10,14})/i)?.[1];
  return barcode(written?.replaceAll("-", "")) ?? barcode(meta(html, "og:image").match(/(?<!\d)97[89]\d{10}(?!\d)/)?.[0]);
}

const NEXT_DATA = /<script[^>]*__NEXT_DATA__[^>]*>([\s\S]*?)<\/script>/;

function car(title, price, { currency = "EUR", available = true, year, km } = {}) {
  if (price == null) throw new ReadError("errNoPrice");
  return { title: decode(title) || t("untitled"), price, currency, available, ...carTraits(year, km) };
}

export function readStandvirtual(html) {
  const advert = JSON.parse(html.match(NEXT_DATA)?.[1] ?? "{}").props?.pageProps?.advert;
  const detail = (key) => advert?.parametersDict?.[key]?.values?.[0]?.value;
  return car(advert?.title, parsePrice(advert?.price?.value), {
    currency: advert?.price?.currency, available: advert?.status === "ACTIVE", year: detail("first_registration_year"), km: detail("mileage"),
  });
}

/** "Fiat Punto Evo 1.3 M-Jet Sport - Familiar - 4290€ - Diesel - …" */
export function readPiscaPisca(html) {
  const about = decode(meta(html, "og:description"));
  return car(about.split(" - ")[0], parsePrice(about.match(/ - ([\d.,\s]+)€/)?.[1]), {
    year: html.match(/"registerYear":(\d{4})/)?.[1], km: html.match(/"kms":(\d+)/)?.[1],
  });
}

export function readSapo(html) {
  const ad = html.split('itemprop="itemListElement"')[0]; // after this come other cars
  const price = decode(ad).match(/class="price">\s*<span>\s*([\d.,\s]+)</)?.[1];
  const title = decode(meta(html, "og:title")).replace(/ - SAPO Auto$/, "");
  const km = decode(ad.replace(/<[^>]+>/g, " ")).match(/Quilometragem\s*([\d.\s]+)\s*km/i)?.[1];
  return car(title, parsePrice(price), { year: title.match(/ de (\d{4})$/)?.[1], km });
}

/** Vinted writes the price of the ad only in the page itself. It is the seller's: the fee and the delivery are added when you buy. */
export function readVinted(html) {
  const shown = html.match(/data-testid="item-price"[^>]*>\s*<p[^>]*>([^<]*)/)?.[1];
  const price = parsePrice(decode(shown));
  if (price == null) throw new ReadError("errNoPrice");
  const said = (name) => html.match(new RegExp(`\\\\?"${name}\\\\?":\\\\?"?([\\w-]+)`))?.[1];
  return {
    title: productTitle(meta(html, "og:title")), price, currency: said("currency") ?? "EUR",
    available: said("is_closed") !== "true" && said("can_buy") !== "false" && said("is_reserved") !== "true",
  };
}

export const READERS = {
  jsonld: readJsonLd,
  meta: readMeta,
  microdata: readMicrodata,
  steam: readSteam,
  kobo: readKobo,
  iad: readIad,
  standvirtual: readStandvirtual,
  piscapisca: readPiscaPisca,
  sapo: readSapo,
  vinted: readVinted,
};
