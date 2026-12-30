import { olxAds } from "../search/sites/olx.js";

// Where second-hand ads of a product come from. Pure functions: background/secondhand.js does the asking.

/** Vinted sends its data in pieces of text, each one written as JSON. */
function vintedAds(html) {
  let data = "";
  for (const piece of html.split("self.__next_f.push(").slice(1)) {
    try {
      const [kind, text] = JSON.parse(piece.slice(0, piece.indexOf(")</script>")));
      if (kind === 1) data += text;
    } catch {
      // not a piece of data
    }
  }
  const mark = '"productItem":';
  const ads = data.split(mark).slice(1).map((text) => JSON.parse(text.slice(0, endOf(text))));
  if (!ads.length && !data.includes('"items":{"items":[')) throw new Error("no data");
  return ads.map(({ title, url, price, thumbnailUrl, itemBox }) => ({
    title, url: new URL(url, "https://www.vinted.pt").href, price: Number(price?.amount) || null, currency: price?.currencyCode, photo: thumbnailUrl,
    brand: itemBox?.firstLine !== title ? itemBox?.firstLine : null, // clothes have the brand here
  }));
}

/** Where the object that starts this text ends. */
function endOf(text) {
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === "\\") i += 1;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{") depth += 1;
    else if (c === "}" && (depth -= 1) === 0) return i + 1;
  }
  return 0;
}

export const USED_SITES = [
  { domain: "vinted.pt", url: (query) => `https://www.vinted.pt/catalog?${new URLSearchParams({ search_text: query })}`, read: vintedAds },
  {
    domain: "olx.pt",
    url: (query) => `https://www.olx.pt/ads/q-${encodeURIComponent(query.replaceAll(" ", "-"))}/`,
    read: (html) => olxAds(html).ads.map(({ title, url, price, currency, place, photos }) => ({ title, url, price, currency, place, photo: photos?.[0] })),
  },
];
