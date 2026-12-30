import { codesOf, COLORS, COMMON, FILLER, flat, GAME_NOISE, isOneOff, kindOf, MEASURE, models, plays, ROMAN, words } from "./match.js";
import { cleanPhoto } from "./photos.js";
import { olxAds } from "./search.js";
import { siteFor } from "./sites.js";

// Second-hand ads of a product you follow, from the searches of Vinted and OLX.
// They are only shown inside the item: they never change its price or its history.
// People write what they like, so the title of every ad is checked again here.
// Pure functions: background.js does the asking.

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

// ---------- what to look for ----------

const PLATFORM_NAMES = { ps5: "ps5", ps4: "ps4", ps3: "ps3", xbox: "xbox", switch2: "switch 2", switch: "switch" };
const OLD_CONSOLES = /\b(n64|nintendo 64|3ds|2ds|nds|ds|wii( ?u)?|gamecube|game cube|gba|game ?boy|ps ?[12]|playstation ?[12]|psp|ps ?vita|psx|mega ?drive|snes|nes|dreamcast)\b/;
const STOP = new Set("a o as os e de do da dos das em no na para com sem por the of and for with in un una el la los las con y le les et du des en".split(" "));
const STATE = new Set("novo nova novos novas new neuf nuevo nueva usado usada used como selado selada sealed completo completa complete muito bom boa otimo excelente impecavel perfeito estado condicao oferta portes gratis envio incluido incluidos pal original versao fisico fisica poucas vezes urgente barato".split(" "));
const COLOR_WORDS = new Set(Object.values(COLORS).flatMap((all) => all.split(" ")));
const GENERIC = new Set("consola console telemovel smartphone portatil tablet televisao tv smart auscultadores auriculares headphones bluetooth wireless livro relogio maquina".split(" "));
/** One of these is another product: "iPhone 15 Pro" is not "iPhone 15". */
const VARIANTS = new Set("pro max plus ultra mini lite slim digital xl fe se deluxe premium collector collectors colecionador limited limitada oled".split(" "));
// Vinted mixes the ads of several countries, so these are in the languages it brings most.
/** Not the product itself: what goes with it, what is left of it, or someone who wants one. */
const NOT_IT = new RegExp(`\\b(${[
  "capas?|capinhas?|cases?|cover|fundas?|coques?|housses?|etuis?|custodia|hulle|peliculas?|carregador(es)?|chargeurs?|cabos?|bracelete|correia|strap",
  "suportes?|supports?|soportes?|stand|expositor(es)?|vitrine|presentoir|iluminacao|leds?|kit luz(es)?",
  "pecas?|parts|instrucoes|manual|manuais|notice|minifiguras?|minifigs?|posters?|autocolantes?|stickers?|porta ?chaves|llavero|canecas?",
  "lotes?|lot|procuro|compro|troco|busco|cherche|aluguer|alugo|(so|apenas) (a )?caixa|caixa vazia|boite vide|empty box|box only",
].join("|")})\\b|^ (vendo )?(caixa|box|boite) `);
/** Broken, or a copy. */
const BROKEN = /\b(avariad[oa]s?|estragad[oa]s?|partid[oa]s?|rachad[oa]s?|fissur[ae]s?|defeito|defeituos[oa]|(para|a) (arranjar|reparar|reparer)|repar|cass[ee]e?s?|hs|rot[oa]s?|rott[oa]|difettos[oa]|defekt|broken|faulty|bloquead[oa]|icloud|replicas?|imitacao)\b/;
const FILM = /\b(dvds?|filmes?|films?|blu ?rays?|cds?)\b/;

const CHEAPEST = { books: 0.1, clothes: 0.1, cards: 0.1 }; // of the price in the shops: less than this is something else
const EXTRA_WORDS = { games: 0, cards: 1 }; // words of the ad that we do not know
const DEAREST = 3; // times that price: more is a console with the game, or a collection
const WORDS = 6;

const measured = (text) => flat(text).replace(/\b(\d+) (gb|tb|ml|cl|kg)\b/g, "$1$2");
const list = (text) => measured(text).split(" ").filter(Boolean);
const gameList = (text) => flat(text).replace(/\bnsw ?2\b/g, "switch 2").replace(GAME_NOISE, " ").split(" ").filter((w) => w && !STOP.has(w)).map((w) => ROMAN[w] ?? w);

/** What to look for, or null when it makes no sense: an ad, a drink, a game that is only for PC. */
export function usedSearch(pages) {
  const shops = pages.filter((page) => !isOneOff(kindOf(page)) && kindOf(page) !== "cars");
  if (!shops.length) return null;
  const kind = shops.map(kindOf).find((k) => k !== "any") ?? "any";
  if (kind === "drinks") return null;
  const brand = shops.find((page) => page.brand)?.brand ?? "";
  const price = Math.min(...shops.map((page) => page.price).filter(Boolean)); // Infinity when none has one
  const about = { kind, brand, least: price * (CHEAPEST[kind] ?? 0.25), most: price * DEAREST };

  if (kind === "lego") {
    const set = shops.map((page) => codesOf(page).set).find(Boolean);
    if (set) return { ...about, set, query: `lego ${set}` };
  }
  if (kind === "games") {
    const on = [...new Set(shops.flatMap(plays))];
    if (on.length && on.every((name) => name === "pc")) return null; // keys are not sold second-hand
    const names = shops.map((page) => gameList(page.title)).filter((all) => all.length);
    if (!names.length) return null;
    const name = shortest(names);
    const consoles = on.filter((one) => one !== "pc");
    return { ...about, name, on: consoles, query: [...name.slice(0, WORDS), consoles.length === 1 && PLATFORM_NAMES[consoles[0]]].filter(Boolean).join(" ") };
  }
  if (kind === "cards") {
    const page = shops.reduce((a, b) => (words(b.title).size < words(a.title).size ? b : a));
    const name = [...words(page.title)];
    const raw = list(page.title).filter((w) => !FILLER.has(w) && !STOP.has(w));
    return name.length ? { ...about, name, query: ["pokemon", ...raw.slice(0, WORDS - 1)].join(" ") } : null;
  }

  const makers = list(brand);
  const code = shops.map((page) => modelIn(list(page.title))).find(Boolean);
  if (code) return { ...about, code: code.join(""), query: [...makers.slice(0, 2), ...code].join(" ") };
  const plainName = (page) => list(page.title.replace(/\([^)]*\)/g, " ")).filter((w) => !STOP.has(w) && !COMMON.has(w) && !COLOR_WORDS.has(w) && !GENERIC.has(w) && !makers.includes(w));
  const names = shops.map(plainName).filter((all) => all.length);
  if (!names.length) return null;
  const name = shortest(names).slice(0, WORDS);
  return { ...about, name, query: [...makers.slice(0, 2), ...name].join(" ") };
}

/** The model, with the letters before it: "WH-1000XM5" is not "WF-1000XM5". */
function modelIn(all) {
  const at = all.indexOf(models(new Set(all))[0]);
  if (at < 0) return null;
  return /^[a-z]{1,3}$/.test(all[at - 1] ?? "") && !STOP.has(all[at - 1]) && /^\d/.test(all[at]) ? [all[at - 1], all[at]] : [all[at]];
}

/** The shop with the shortest name says what matters. One word alone is only used when nobody says more. */
const shortest = (names) => names.reduce((a, b) => ((b.length < a.length && b.length > 1) || a.length < 2 ? b : a));

// ---------- which ads are it ----------

/** Every word of the name is there. In a long name the first one can be missing: "(Legend of) Zelda Ocarina of Time". */
const hasName = (name, has) => name.every((w, i) => has.has(w) || (i === 0 && name.length > 3 && !/\d/.test(w)));

export function isUsed(ad, wanted) {
  if (!ad.price || !ad.title || (Number.isFinite(wanted.least) && (ad.price < wanted.least || ad.price > wanted.most))) return false;
  const text = flat(ad.title);
  const all = list(`${ad.title} ${ad.brand ?? ""}`);
  if (NOT_IT.test(text) || BROKEN.test(text) || (wanted.kind === "books" && FILM.test(text))) return false;
  if (wanted.set) return new RegExp(`\\b${wanted.set}\\b`).test(text);
  if (wanted.code) return all.join("").includes(wanted.code);

  if (wanted.kind === "games") {
    const on = plays({ title: ad.title.replace(/\bnsw ?2\b/i, "switch 2"), url: ad.url });
    if (OLD_CONSOLES.test(text) || (wanted.on.length && on.length && !on.some((one) => wanted.on.includes(one)))) return false;
  }
  const mine = { games: gameList, cards: (title) => [...words(title)] }[wanted.kind]?.(ad.title) ?? all;
  if (!hasName(wanted.name, new Set(mine))) return false;
  const known = new Set([...wanted.name, ...list(wanted.brand)]);
  const extra = mine.filter((w) => !known.has(w) && !STATE.has(w) && !STOP.has(w));
  if (extra.some((w) => VARIANTS.has(w)) || wanted.name.some((w) => MEASURE.test(w) && !mine.includes(w))) return false;
  if (["any", "tech"].includes(wanted.kind) && /\b(para|for|compative[li]s?|compatible)\b/.test(text)) return false; // made for it
  return extra.length <= (EXTRA_WORDS[wanted.kind] ?? 5);
}

/** The ads worth showing, cheapest first. A game that says its console comes before one that does not. */
export function usedAds(lists, wanted) {
  const seen = new Set();
  const says = (ad) => (wanted.on?.length ? plays({ title: ad.title.replace(/\bnsw ?2\b/i, "switch 2"), url: ad.url }).length > 0 : true);
  return lists.flat()
    .filter((ad) => isUsed(ad, wanted) && siteFor(ad.url).resale && !seen.has(ad.url) && seen.add(ad.url))
    .map(({ title, url, price, currency, place, photo }) => ({ title: title.replace(/\s+/g, " ").trim().slice(0, 160), url, price, currency: currency || "EUR", place, photo: cleanPhoto(photo) }))
    .sort((a, b) => says(b) - says(a) || a.price - b.price)
    .slice(0, 24);
}
