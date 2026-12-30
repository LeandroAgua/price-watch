import { ReadError } from "../errors.js";
import { t } from "../i18n.js";
import { barcode } from "../match/codes.js";
import { cleanPhoto } from "../photos.js";
import { decode, isA, meta, nextData, productData } from "./html.js";
import { readJsonLd } from "./jsonld.js";
import { parsePrice } from "./price.js";
import { carTraits, inStock, offerOf, productTitle } from "./product.js";

// The shops that keep the price in a place of their own.

/** What was read, once there is a price. */
function priced(price, reading) {
  if (price == null) throw new ReadError("errNoPrice");
  return { price, currency: "EUR", available: true, ...reading };
}
const withGtin = (gtin) => (gtin ? { gtin } : {});

/** iad gives the price of the home apart from its description. */
export function readIad(html) {
  const offer = offerOf({ offers: [...productData(html)].filter((node) => isA(node, "Offer")).slice(0, 1) });
  return priced(offer?.price, { title: productTitle(meta(html, "og:title")), ...offer });
}

/** The first price marked in the page itself, as in <meta itemprop="price" content="8.99">. Only for shops where that is the product's. */
export function readMicrodata(html) {
  const marked = (name) => {
    const tag = html.match(new RegExp(`<[a-z]+\\b[^>]*\\bitemprop=["']${name}["'][^>]*>`, "i"))?.[0];
    return tag?.match(/\b(?:content|href)=["']([^"']*)["']/i)?.[1];
  };
  const title = meta(html, "og:title") || html.match(/<title[^>]*>([^<]*)/i)?.[1];
  return priced(parsePrice(marked("price")), {
    title: productTitle(decode(title).split(" | ")[0]),
    currency: marked("priceCurrency") || "EUR",
    available: inStock(marked("availability")),
    ...withGtin(barcode(marked("gtin13") ?? marked("gtin") ?? marked("sku"))),
  });
}

/** Steam gives the data of a game apart from its page, which can ask for your age first. Free or no longer sold, it has no price. */
export function readSteam(text) {
  const { data } = Object.values(text.startsWith("{") ? JSON.parse(text) : {})[0] ?? {};
  const photo = cleanPhoto(data?.header_image);
  return priced(parsePrice((data?.price_overview?.final ?? 0) / 100), { title: productTitle(data?.name), currency: data?.price_overview?.currency, ...(photo && { photo }) });
}

/** Only some Xbox pages have product data. All keep what the page draws, with other prices for who has Game Pass. */
export function readXbox(html, url) {
  try {
    return readJsonLd(html, url);
  } catch (error) {
    const state = html.match(/__PRELOADED_STATE__ = (\{.*\});?\s*$/m)?.[1];
    const id = new URL(url).pathname.match(/\/store\/[^/]+\/(\w+)/)?.[1].toUpperCase();
    if (!state || !id) throw error;
    const { productSummaries, availabilitySummaries } = JSON.parse(state).core2?.products ?? {};
    const offers = Object.values(availabilitySummaries?.[id] ?? {}).flatMap((sku) => Object.values(sku)).map((offer) => offer.price);
    const forAll = offers.filter((price) => price?.listPrice > 0 && price.eligibilityInfo?.eligibility === "None" && price.availabilityActions?.includes("Purchase"));
    const [best] = forAll.sort((a, b) => a.listPrice - b.listPrice);
    return priced(best?.listPrice, { title: productTitle(productSummaries?.[id]?.title), currency: best?.currency });
  }
}

/** "O Jantar eBook por Freida McFadden - EPUB | Rakuten Kobo Portugal" */
export function readKobo(html) {
  const [, currency, price] = html.match(/productPriceDetail\\?":\{.{0,120}?ourPrice\\?":\{\\?"currency\\?":\\?"(\w{3})\\?",\\?"price\\?":([\d.]+)/) ?? [];
  return priced(parsePrice(price), {
    title: productTitle(decode(meta(html, "og:title")).split(/ eBook (?:por|by) /i)[0]),
    currency,
    ...withGtin(barcode(html.match(/\\?"isbn\\?":\\?"(\d{13})/)?.[1])),
  });
}

/** Vinted writes the price of the ad only in the page itself. It is the seller's: the fee and the delivery are added when you buy. */
export function readVinted(html) {
  const shown = html.match(/data-testid="item-price"[^>]*>\s*<p[^>]*>([^<]*)/)?.[1];
  const said = (name) => html.match(new RegExp(`\\\\?"${name}\\\\?":\\\\?"?([\\w-]+)`))?.[1];
  return priced(parsePrice(decode(shown)), {
    title: productTitle(meta(html, "og:title")),
    currency: said("currency") ?? "EUR",
    available: said("is_closed") !== "true" && said("can_buy") !== "false" && said("is_reserved") !== "true",
  });
}

// ---------- used cars ----------

const car = (title, price, { year, km, ...more }) => priced(price, { title: decode(title) || t("untitled"), ...more, ...carTraits(year, km) });

export function readStandvirtual(html) {
  const advert = nextData(html)?.advert;
  const detail = (key) => advert?.parametersDict?.[key]?.values?.[0]?.value;
  return car(advert?.title, parsePrice(advert?.price?.value), {
    currency: advert?.price?.currency ?? "EUR", available: advert?.status === "ACTIVE", year: detail("first_registration_year"), km: detail("mileage"),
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
