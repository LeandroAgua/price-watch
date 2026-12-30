import { ReadError } from "../errors.js";
import { isA, meta, productData } from "./html.js";
import { parsePrice } from "./price.js";
import { identity, offerOf, productTitle, traits } from "./product.js";

// Most shops publish standard data (JSON-LD) about what they sell.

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
  return {
    title: productTitle(name || group.name || first.name), ...first.offer, available: alike.some((v) => v.offer.available),
    ...(variants.length === 1 && identity(first.node)), ...groupTraits(group, variants.map((v) => v.node)),
  };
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

/** The price of a home can be in the offer, in the ad itself, or in an offer that the ad only names. */
function readHome(ad, html) {
  const named = (node) => (node?.["@id"] && [...productData(html)].find((other) => other["@id"] === node["@id"] && other.price != null)) || node;
  const { mainEntity } = ad;
  const offer = offerOf({ offers: [ad.offers, mainEntity, mainEntity?.offers, ad].flat().map(named) });
  return offer && { title: productTitle(ad.name ?? mainEntity?.name ?? meta(html, "og:title")), ...offer, home: true };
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
