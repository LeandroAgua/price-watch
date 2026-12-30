import { flat } from "../text.js";

// Comparing the words of two names.

/** Both say something, and nothing they say is the same. */
export const clash = (a, b) => a.length > 0 && b.length > 0 && !a.some((w) => b.includes(w));
/** The same words, whatever the order. `least` is how many are needed to be sure. */
export const sameWords = (a, b, least = 1) => a.size >= least && a.size === b.size && [...a].every((w) => b.has(w));
/** Without spaces: shops write "UnderArmour" and "Under Armour". */
export const joined = (text) => flat(text).replaceAll(" ", "");
/** The words of a text, without those of `skip`, which say nothing about the product. */
export const wordsOf = (text, skip) => new Set(flat(text).split(" ").filter((w) => w && !skip.has(w)));
