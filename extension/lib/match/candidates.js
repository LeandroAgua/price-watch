import { pathText, slug } from "./addresses.js";
import { bookWords } from "./books.js";
import { cardWords } from "./cards.js";
import { carWords } from "./cars.js";
import { codesOf, setNumbers } from "./codes.js";
import { gameWords, plays } from "./games.js";
import { kindOf } from "./kinds.js";
import { terms } from "./names.js";
import { clash, joined } from "./words.js";

// Finding the likely pages of a product in the list of a shop.

const LIKELY = 0.45;
const MOST = 12;
/** How many pages are worth reading in one shop. Addresses seldom tell two cars, two colours of a shoe or a PS4 and a PS5 game apart. */
export const worthReading = (page) => ({ cars: 12, clothes: 5, games: 5 })[kindOf(page)] ?? 3;

const WORDS = {
  cards: [cardWords, slug], lego: [cardWords, slug],
  cars: [carWords, pathText], games: [gameWords, pathText], books: [bookWords, pathText],
};

/** What to look for in the addresses, and how to tell which of those words one has. */
function searchFor(page, kind) {
  const [read, part] = WORDS[kind] ?? [terms, pathText];
  const loose = !WORDS[kind];
  return { wanted: read(loose ? `${page.title} ${page.brand ?? ""} ${page.color ?? ""}` : page.title), wordsIn: (url) => read(part(url)), loose };
}

/**
 * The pages of `urls` that could be this product, best first. An address with
 * one of its codes wins; otherwise rare words count more than common ones.
 */
export function candidates(urls, page) {
  const kind = kindOf(page);
  const { gtin, set, mpn } = codesOf(page);
  if (gtin) {
    const code = new RegExp(`(?<!\\d)0*${gtin}(?!\\d)`);
    const hits = urls.filter((u) => u.includes(gtin) && code.test(pathText(u)));
    if (hits.length) return hits.slice(0, MOST);
  }
  if (set) {
    const lego = urls.filter((u) => /lego/i.test(u));
    const hits = lego.filter((u) => setNumbers(slug(u)).includes(set));
    if (hits.length) return hits.slice(0, MOST);
    // This shop writes the number in its addresses, so it does not have the set.
    if (lego.length && lego.filter((u) => setNumbers(slug(u)).length).length > lego.length / 2) return [];
  }
  if (mpn && /[a-z]/.test(mpn)) { // digits alone could be part of any other number
    const hits = urls.filter((u) => u.toLowerCase().replace(/[^a-z0-9]/g, "").includes(mpn));
    if (hits.length && hits.length <= 20) return hits.slice(0, MOST);
  }
  const { wanted, wordsIn, loose } = searchFor(page, kind);
  // A "New Balance 950" is never a "373".
  const model = kind === "clothes" ? [...wanted].filter((w) => /^\d{1,4}$/.test(w)) : [];
  const where = kind === "games" ? plays(page) : [];
  const long = loose ? [...wanted].filter((w) => w.length >= 5 && !w.includes(":")) : [];
  const count = new Map();
  const found = [];
  // Lists can have half a million addresses, so only those with something in common are kept.
  for (const url of urls) {
    const has = wordsIn(url);
    if (!model.every((w) => has.has(w))) continue;
    let hits = [...wanted].filter((w) => has.has(w));
    if (long.length) {
      const whole = joined(pathText(url)); // "wh-1000xm5" and "wh1000xm5"
      hits = [...new Set([...hits, ...long.filter((w) => whole.includes(w))])];
    }
    if (!hits.length || (where.length && clash(where, plays({ title: "", url })))) continue;
    for (const w of hits) count.set(w, (count.get(w) ?? 0) + 1);
    found.push({ url, hits });
  }
  const weight = (w) => Math.log(1 + urls.length / (count.get(w) ?? 1));
  const total = [...wanted].reduce((sum, w) => sum + weight(w), 0);
  return found
    .map(({ url, hits }) => ({ url, score: hits.reduce((sum, w) => sum + weight(w), 0) / total }))
    .filter((c) => c.score >= LIKELY)
    .sort((a, b) => b.score - a.score || a.url.length - b.url.length)
    .slice(0, MOST)
    .map((c) => c.url);
}
