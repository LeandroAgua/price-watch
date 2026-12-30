import { GAME_NOISE, plays, ROMAN } from "../match/games.js";
import { flat } from "../text.js";

// The words of a second-hand ad. People write what they like.

export const STOP = new Set("a o as os e de do da dos das em no na para com sem por the of and for with in un una el la los las con y le les et du des en".split(" "));

const measured = (text) => flat(text).replace(/\b(\d+) (gb|tb|ml|cl|kg)\b/g, "$1$2");
export const wordList = (text) => measured(text).split(" ").filter(Boolean);

const consoleNames = (text) => text.replace(/\bnsw ?2\b/gi, "switch 2");
export const gameList = (text) =>
  consoleNames(flat(text)).replace(GAME_NOISE, " ").split(" ").filter((w) => w && !STOP.has(w)).map((w) => ROMAN[w] ?? w);
/** The consoles an ad names. */
export const consolesOf = (ad) => plays({ title: consoleNames(ad.title), url: ad.url });
