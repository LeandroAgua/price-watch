import { FILLER, cardWords } from "../match/cards.js";
import { codesOf } from "../match/codes.js";
import { plays } from "../match/games.js";
import { isOneOff, kindOf } from "../match/kinds.js";
import { COLORS, COMMON, models } from "../match/names.js";
import { gameList, STOP, wordList } from "./words.js";

// What to look for in the second-hand sites, from what the shops say about a product.

const PLATFORM_NAMES = { ps5: "ps5", ps4: "ps4", ps3: "ps3", xbox: "xbox", switch2: "switch 2", switch: "switch" };
const COLOR_WORDS = new Set(Object.values(COLORS).flatMap((all) => all.split(" ")));
const GENERIC = new Set("consola console telemovel smartphone portatil tablet televisao tv smart auscultadores auriculares headphones bluetooth wireless livro relogio maquina".split(" "));

const CHEAPEST = { books: 0.1, clothes: 0.1, cards: 0.1 }; // of the price in the shops: less than this is something else
const DEAREST = 3; // times that price: more is a console with the game, or a collection
const WORDS = 6;

/** The model, with the letters before it: "WH-1000XM5" is not "WF-1000XM5". */
function modelIn(all) {
  const at = all.indexOf(models(new Set(all))[0]);
  if (at < 0) return null;
  return /^[a-z]{1,3}$/.test(all[at - 1] ?? "") && !STOP.has(all[at - 1]) && /^\d/.test(all[at]) ? [all[at - 1], all[at]] : [all[at]];
}

/** The shop with the shortest name says what matters. One word alone is only used when nobody says more. */
const shortest = (names) => names.reduce((a, b) => ((b.length < a.length && b.length > 1) || a.length < 2 ? b : a));

const forLego = (shops) => {
  const set = shops.map((page) => codesOf(page).set).find(Boolean);
  return set ? { set, query: `lego ${set}` } : null;
};

function forGame(shops) {
  const on = [...new Set(shops.flatMap(plays))];
  if (on.length && on.every((name) => name === "pc")) return null; // keys are not sold second-hand
  const names = shops.map((page) => gameList(page.title)).filter((all) => all.length);
  if (!names.length) return null;
  const name = shortest(names);
  const consoles = on.filter((one) => one !== "pc");
  const platform = consoles.length === 1 && PLATFORM_NAMES[consoles[0]];
  return { name, on: consoles, query: [...name.slice(0, WORDS), platform].filter(Boolean).join(" ") };
}

function forCards(shops) {
  const page = shops.reduce((a, b) => (cardWords(b.title).size < cardWords(a.title).size ? b : a));
  const name = [...cardWords(page.title)];
  const raw = wordList(page.title).filter((w) => !FILLER.has(w) && !STOP.has(w));
  return name.length ? { name, query: ["pokemon", ...raw.slice(0, WORDS - 1)].join(" ") } : null;
}

/** By the code of the model when it has one, or by its name. */
function forAnything(shops, brand) {
  const makers = wordList(brand);
  const code = shops.map((page) => modelIn(wordList(page.title))).find(Boolean);
  if (code) return { code: code.join(""), query: [...makers.slice(0, 2), ...code].join(" ") };
  const skip = [STOP, COMMON, COLOR_WORDS, GENERIC, new Set(makers)];
  const names = shops.map((page) => wordList(page.title.replace(/\([^)]*\)/g, " ")).filter((w) => !skip.some((set) => set.has(w)))).filter((all) => all.length);
  if (!names.length) return null;
  const name = shortest(names).slice(0, WORDS);
  return { name, query: [...makers.slice(0, 2), ...name].join(" ") };
}

/** What to look for, or null when it makes no sense: an ad, a drink, a game that is only for PC. */
export function usedSearch(pages) {
  const shops = pages.filter((page) => !isOneOff(kindOf(page)) && kindOf(page) !== "cars");
  if (!shops.length) return null;
  const kind = shops.map(kindOf).find((k) => k !== "any") ?? "any";
  if (kind === "drinks") return null;
  const brand = shops.find((page) => page.brand)?.brand ?? "";
  const price = Math.min(...shops.map((page) => page.price).filter(Boolean)); // Infinity when none has one
  const found = kind === "games" ? forGame(shops) : kind === "cards" ? forCards(shops) : (kind === "lego" && forLego(shops)) || forAnything(shops, brand);
  return found && { kind, brand, least: price * (CHEAPEST[kind] ?? 0.25), most: price * DEAREST, ...found };
}
