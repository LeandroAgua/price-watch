import { cardWords } from "../match/cards.js";
import { MEASURE } from "../match/names.js";
import { cleanPhoto } from "../photos.js";
import { siteFor } from "../sites.js";
import { flat, tidyTitle } from "../text.js";
import { consolesOf, gameList, STOP, wordList } from "./words.js";

// Which second-hand ads are the product you follow. They are only shown inside the
// item: they never change its price or its history. The sites answer with anything
// that looks like it, so the title of every ad is checked here.

const OLD_CONSOLES = /\b(n64|nintendo 64|3ds|2ds|nds|ds|wii( ?u)?|gamecube|game cube|gba|game ?boy|ps ?[12]|playstation ?[12]|psp|ps ?vita|psx|mega ?drive|snes|nes|dreamcast)\b/;
const STATE = new Set("novo nova novos novas new neuf nuevo nueva usado usada used como selado selada sealed completo completa complete muito bom boa otimo excelente impecavel perfeito estado condicao oferta portes gratis envio incluido incluidos pal original versao fisico fisica poucas vezes urgente barato".split(" "));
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

const EXTRA_WORDS = { games: 0, cards: 1 }; // words of the ad that we do not know

/** Every word of the name is there. In a long name the first one can be missing: "(Legend of) Zelda Ocarina of Time". */
const hasName = (name, has) => name.every((w, i) => has.has(w) || (i === 0 && name.length > 3 && !/\d/.test(w)));

export function isUsed(ad, wanted) {
  if (!ad.price || !ad.title || (Number.isFinite(wanted.least) && (ad.price < wanted.least || ad.price > wanted.most))) return false;
  const text = flat(ad.title);
  const all = wordList(`${ad.title} ${ad.brand ?? ""}`);
  if (NOT_IT.test(text) || BROKEN.test(text) || (wanted.kind === "books" && FILM.test(text))) return false;
  if (wanted.set) return new RegExp(`\\b${wanted.set}\\b`).test(text);
  if (wanted.code) return all.join("").includes(wanted.code);

  if (wanted.kind === "games") {
    const on = consolesOf(ad);
    if (OLD_CONSOLES.test(text) || (wanted.on.length && on.length && !on.some((one) => wanted.on.includes(one)))) return false;
  }
  const mine = { games: gameList, cards: (title) => [...cardWords(title)] }[wanted.kind]?.(ad.title) ?? all;
  if (!hasName(wanted.name, new Set(mine))) return false;
  const known = new Set([...wanted.name, ...wordList(wanted.brand)]);
  const extra = mine.filter((w) => !known.has(w) && !STATE.has(w) && !STOP.has(w));
  if (extra.some((w) => VARIANTS.has(w)) || wanted.name.some((w) => MEASURE.test(w) && !mine.includes(w))) return false;
  if (["any", "tech"].includes(wanted.kind) && /\b(para|for|compative[li]s?|compatible)\b/.test(text)) return false; // made for it
  return extra.length <= (EXTRA_WORDS[wanted.kind] ?? 5);
}

/** The ads worth showing, cheapest first. A game that says its console comes before one that does not. */
export function usedAds(lists, wanted) {
  const seen = new Set();
  const says = (ad) => !wanted.on?.length || consolesOf(ad).length > 0;
  return lists.flat()
    .filter((ad) => isUsed(ad, wanted) && siteFor(ad.url).resale && !seen.has(ad.url) && seen.add(ad.url))
    .map(({ title, url, price, currency, place, photo }) => ({ title: tidyTitle(title), url, price, currency: currency || "EUR", place, photo: cleanPhoto(photo) }))
    .sort((a, b) => says(b) - says(a) || a.price - b.price)
    .slice(0, 24);
}
