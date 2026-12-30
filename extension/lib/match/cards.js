import { plain } from "../text.js";
import { sameWords } from "./words.js";

// The names of trading cards and LEGO, which shops write in many ways.

const SAME_WORDS = [
  [/\belite trainer box(es)?\b/g, "etb"],
  [/\bultra premium( collection)?\b/g, "upc"],
  [/\b(booster bundle|bundle 6 boosters|bundle of 6|bundle)\b/g, "bundle"],
  [/\b(booster display box|display booster|booster display|booster box|caixa de boosters?|display|\d+ saquetas)\b/g, "boosterbox"],
  [/\b(booster pack|booster packs|saqueta|saquetas|boosters)\b/g, "booster"],
  [/\bnon english\b/g, "lang-other"],
  [/\b(jp|jpn|jap|japones|japonesa|japanese)\b/g, "lang-jp"],
  [/\b(kr|ko|kor|coreano|coreana|korean)\b/g, "lang-ko"],
  [/\b(cn|chi|chines|chinesa|chinese)\b/g, "lang-cn"],
  [/\b(en|eng|ingles|inglesa|english)\b/g, ""], // when nothing is said, it is English
];
export const FILLER = new Set("a o as os e de do da dos das em para com por the of and for with in to pokemon pkm tcg trading card cards game cartas carta jogo colecionaveis novo pre venda reserva order pack lego".split(" "));
const ERA = /\b(mega evolution|scarlet (and )?violet|sword (and )?shield|sun (and )?moon)\b/g;
const SET_CODE = /^(me|sv|swsh|sm|m|s)\d+[a-z]?$/;

/** What tells one box of cards from another. */
export function cardWords(text) {
  let all = ` ${plain(text).replace(/['’.®™]/g, "").replace(/[^a-z0-9]+/g, " ")} `;
  for (const [pattern, word] of SAME_WORDS) all = all.replace(pattern, word);
  const keep = (value) => new Set(value.split(" ").filter((w) => w && !FILLER.has(w) && !SET_CODE.test(w)));
  const short = keep(all.replace(ERA, " "));
  // "Mega Evolution" is also a set of its own: keep it when nothing else names the product.
  const named = [...short].some((w) => !/^(etb|upc|bundle|boosterbox|booster|lang-\w+|\d+)$/.test(w));
  return named ? short : keep(all);
}

/** One word is not enough to say that two names are the same. */
export const sameCards = (a, b) => sameWords(cardWords(a.title), cardWords(b.title), 2);
