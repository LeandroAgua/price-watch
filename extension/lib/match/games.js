import { siteFor } from "../sites.js";
import { flat } from "../text.js";
import { pathText } from "./addresses.js";
import { clash, sameWords } from "./words.js";

// Video games.

// Where a game runs. The order matters: "Switch 2" is not "Switch".
const PLAYS = [
  ["ps5", /\b(ps ?5|playstation ?5)\b/], ["ps4", /\b(ps ?4|playstation ?4)\b/], ["ps3", /\b(ps ?3|playstation ?3)\b/],
  ["xbox", /\b(xbox|microsoft store)\b/], ["switch2", /\bswitch ?2\b/], ["switch", /\bswitch\b(?! ?2)/],
  ["pc", /\b(pc|steam|gog|epic games|ubisoft connect|uplay|ea app|origin|battle ?net)\b/],
];
const HARDWARE = /\b(consolas?|comandos?|controllers?|mandos?|auscultadores|auriculares|headsets?|cabos?|carregador(es)?|volantes?|bolsas?|suportes?|capas?|cartao|teclados?|ratos?|cadeiras?|monitor(es)?|figuras?)\b/;
const consoles = (text) => PLAYS.filter(([name, words]) => name !== "pc" && name !== "switch" && words.test(text)).length > 0 || /\bnintendo switch\b/.test(text);
/** A game for a console, and not something to use with it. */
export const isGame = (title) => consoles(title) && !HARDWARE.test(title);

export const ROMAN = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", xi: "11", xii: "12", xiii: "13", xiv: "14", xv: "15", xvi: "16" };
// Where a key works in Portugal says nothing about the game. Any other region stays, because it is another product.
export const GAME_NOISE = /\b(playstation( ?[345])?|ps ?[345]|xbox( (one|360|series( x)?( s)?|live))?|(nintendo )?switch( ?2)?|nintendo|microsoft store|windows( store)?|steam|gog( com)?|epic games( store)?|ubisoft connect|uplay|ea (app|origin)|origin|battle ?net|pc|mac|linux|cd ?keys?|keys?|chave|codigo|digital (code|download|key)|digital|download|official website|instant|global|worldwide|row|ww|europe uk|eu uk|europe|europa|eu|emea|portugal|standard|estandar|edition|edicao|edicion|editions|day one|dlc|jogos?|juegos?|videojogos?|games?|para|for|the|o|a|e|and|de|do|da)\b/g;
export const gameWords = (text) => {
  const words = flat(text).replace(/ (series )?x (s|x s) /g, " ").replace(GAME_NOISE, " ").split(" ").filter(Boolean);
  return new Set(words.map((w) => ROMAN[w] ?? w));
};

/** The name to write in the search of a shop: "Elden Ring (PC) Steam Key" is just "Elden Ring". */
export function gameName(title) {
  const [name] = title.replace(/[™®]/g, "").split(/[([]|\b(?:pc|steam|gog|epic games|ps ?[345]|playstation|xbox|nintendo|switch|cd ?key|key|standard edition)\b/i);
  return name.replace(/[\s:–|-]+$/, "").trim() || title;
}

/** Where this game runs, from its name, its address, or what the shop sells. Nothing when the page does not say. */
export function plays(page) {
  const found = (text) => PLAYS.filter(([, words]) => words.test(text)).map(([name]) => name);
  const named = [page.title, pathText(page.url)].map((text) => found(flat(text))).find((some) => some.length);
  return named ?? [siteFor(page.url).plays].filter(Boolean);
}

/** Keys have no barcode, and the region or the edition can be left out: at most we ask. */
export const compareGames = (a, b) => (!clash(plays(a), plays(b)) && sameWords(gameWords(a.title), gameWords(b.title)) ? "maybe" : "different");
