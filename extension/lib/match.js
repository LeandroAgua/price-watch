import { siteFor } from "./sites.js";

// Pure rules to tell if two pages sell the same product, and to find likely
// pages in a shop's product list.
//
// A page is { title, url } and what the shop says about it: gtin (barcode),
// brand, mpn (the maker's code), color, and for a used car its year and km.

const plain = (text) => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** A barcode (EAN, UPC, GTIN) without its leading zeros, or null if it is not a real one. */
export function barcode(value) {
  const digits = String(value ?? "").trim();
  if (!/^\d{12,14}$/.test(digits)) return null;
  const sum = [...digits].reverse().reduce((total, d, i) => total + d * (i % 2 ? 3 : 1), 0);
  const short = digits.replace(/^0+/, "");
  // 13 digits starting with 2 are codes a shop makes up for itself.
  return sum % 10 || short.length < 11 || (short.length === 13 && short[0] === "2") ? null : short;
}

const only = (list) => (new Set(list).size === 1 ? list[0] : null);
const numbers = (text) => [...String(text).matchAll(/(?<!\d)\d{5}(?!\d)/g)].map((m) => m[0]);

/** The last part of an address: usually the name of the product. */
export function slug(url) {
  const path = url.split(/[?#]/)[0].replace(/^https:\/\/[^/]+/, "").replace(/\/+$/, "");
  const last = path.slice(path.lastIndexOf("/") + 1).replace(/\.\w{3,4}$/, "");
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/** LEGO sets have a number of their own, printed on every box. */
function legoSet({ title, url, brand }) {
  const own = /^https:\/\/www\.lego\.com\//.test(url);
  if (!own && !/lego/i.test(`${title} ${brand ?? ""} ${slug(url)}`)) return null;
  if (/\b(luz|luzes|led|light|lights|lighting|vitrine|expositor|acrilico|acrylic|compativel|compatible|livro|ps[45]|xbox|switch)\b/.test(plain(title))) return null; // made for a set, or a game
  const inTitle = numbers(title);
  return only(inTitle.length ? inTitle : numbers(slug(url)));
}

/** The code the maker gives a product ("HV0823-001", "WH-1000XM5"), without separators. */
function makerCode(value) {
  const code = plain(value).replace(/[^a-z0-9]/g, "");
  return /\d/.test(code) && code.length >= 6 && code.length <= 20 && !barcode(code) ? code : null;
}

/** What identifies a product: { gtin, set, mpn }. Any can be missing. */
export const codesOf = (page) => ({ gtin: barcode(page.gtin), set: legoSet(page), mpn: makerCode(page.mpn) });

// ---------- kinds of product ----------

const CARDS = /pok[eé]mon|\btcg\b|magic: the|yu-gi-oh|lorcana|one piece card|booster/i;
const CLOTHES = /\b(sapatilhas?|sapatos?|sandalias?|chinelos|botins|sneakers?|t-shirts?|camisas?|camisolas?|sweatshirts?|hoodies?|polo|calcas|jeans|calcoes|leggings|vestidos?|saias?|blusas?|casacos?|blusao|parka|cardigan|meias|boxers|pijamas?|soutien|biquini|fato de banho|fato de treino|gorros?|cachecol|moda[- ](homem|mulher|infantil)|sneaker[- ]room)\b/;

const ISBN = /^97[89]\d{10}$/;
// Where a game runs. The order matters: "Switch 2" is not "Switch".
const PLAYS = [
  ["ps5", /\b(ps ?5|playstation ?5)\b/], ["ps4", /\b(ps ?4|playstation ?4)\b/], ["ps3", /\b(ps ?3|playstation ?3)\b/],
  ["xbox", /\b(xbox|microsoft store)\b/], ["switch2", /\bswitch ?2\b/], ["switch", /\bswitch\b(?! ?2)/],
  ["pc", /\b(pc|steam|gog|epic games|ubisoft connect|uplay|ea app|origin|battle ?net)\b/],
];
const HARDWARE = /\b(consolas?|comandos?|controllers?|mandos?|auscultadores|auriculares|headsets?|cabos?|carregador(es)?|volantes?|bolsas?|suportes?|capas?|cartao|teclados?|ratos?|cadeiras?|monitor(es)?|figuras?)\b/;
const consoles = (text) => PLAYS.filter(([name, words]) => name !== "pc" && name !== "switch" && words.test(text)).length > 0 || /\bnintendo switch\b/.test(text);
const isGame = (title) => consoles(title) && !HARDWARE.test(title);

/** Ads of one single thing. No other shop has it, so there is nothing to look for. */
export const isOneOff = (kind) => kind === "homes" || kind === "ads";

/** "homes", "ads" (anything second-hand), "cars", "lego", "cards", "clothes", "games", "books", "sport", "jewels", "music", "drinks", one of EVERYDAY (sites.js), or "any" when we can't tell. */
export function kindOf(page) {
  const site = siteFor(page.url);
  if (page.home || site.group === "homes") return "homes";
  if (site.ad) return site.group === "cars" && (!site.homes || page.car || page.km || page.year) ? "cars" : "ads"; // OLX sells anything
  if (site.group === "clothes") return "clothes";
  const code = barcode(page.gtin);
  if (code ? ISBN.test(code) : site.group === "books") return "books";
  if (site.group === "games" || isGame(flat(page.title))) return "games";
  if (legoSet(page) || /lego/i.test(page.title)) return "lego";
  if (site.group === "cards" || CARDS.test(page.title)) return "cards";
  if (CLOTHES.test(plain(`${page.title} ${new URL(page.url).pathname}`))) return "clothes";
  if (["sport", "jewels", "music", "drinks"].includes(site.group)) return site.group;
  // A bookshop can sell toys too.
  return site.group !== "books" && site.list?.sells.length === 1 ? site.list.sells[0] : "any";
}

// ---------- names of trading cards and LEGO ----------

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

export function words(text) {
  let all = ` ${plain(text).replace(/['’.®™]/g, "").replace(/[^a-z0-9]+/g, " ")} `;
  for (const [pattern, word] of SAME_WORDS) all = all.replace(pattern, word);
  const keep = (value) => new Set(value.split(" ").filter((w) => w && !FILLER.has(w) && !SET_CODE.test(w)));
  const short = keep(all.replace(ERA, " "));
  // "Mega Evolution" is also a set of its own: keep it when nothing else names the product.
  const named = [...short].some((w) => !/^(etb|upc|bundle|boosterbox|booster|lang-\w+|\d+)$/.test(w));
  return named ? short : keep(all);
}

const equal = (a, b) => a.size > 1 && a.size === b.size && [...a].every((w) => b.has(w));

// ---------- names of everything else ----------

export const COLORS = {
  black: "preto preta negro negra black", white: "branco branca blanco blanca white", grey: "cinzento cinzenta cinza gris grey gray",
  blue: "azul blue navy marinho", red: "vermelho vermelha rojo roja red bordeaux", green: "verde green caqui khaki", yellow: "amarelo amarela amarillo yellow",
  brown: "castanho castanha marron brown camel", pink: "rosa pink", beige: "bege beige creme cream", orange: "laranja naranja orange",
  purple: "roxo roxa lilas morado purple", gold: "dourado dourada gold", silver: "prateado prateada prata plata silver",
};
const GARMENTS = {
  jeans: "calcas de ganga|jeans|vaqueros", tee: "t ?shirts?|tee|camisetas?", sweat: "sweatshirts?|hoodies?|sudaderas?|sweat",
  shorts: "calcoes|shorts?|pantalon corto", pants: "calcas|pantalon(es)?|trousers|pants|joggers?", jacket: "casacos?|jackets?|chaquetas?|blusao|blusoes",
  socks: "meias|socks|calcetines", cap: "bones?|caps?|gorras?", backpack: "mochilas?|backpacks?", dress: "vestidos?|dress", skirt: "saias?|skirts?|faldas?", shirt: "camisas?|shirts?",
};
const REWRITE = [
  ...Object.entries(COLORS).map(([name, all]) => [new RegExp(`\\b(${all.replaceAll(" ", "|")})\\b`, "g"), `color:${name}`]),
  ...Object.entries(GARMENTS).map(([name, all]) => [new RegExp(`\\b(${all})\\b`, "g"), `wear:${name}`]),
  [/\beau de toilette\b/g, "edt"],
  [/\beau de parfum\b/g, "edp"],
  [/\b(\d+) (gb|tb|ml|cl|kg|gr?|cm|mm|w|mah|hz|mp)\b/g, "$1$2"],
];
const WHO = {
  kid: /\b(criancas?|junior(es)?|infantil|kids?|children|childrens|menin[oa]s?|rapaz|rapariga|bebes?|baby|nin[oa]s?|youth|toddler|grade school|gs)\b/,
  woman: /\b(mulher(es)?|senhora|women|woman|womens|wmns|mujer(es)?|feminin[oa])\b/,
  man: /\b(homem|homens|men|man|mens|hombres?|masculin[oa])\b/,
};
export const COMMON = new Set(("a o as os e de do da dos das em para com por the of and for with in un una el la los las con y sem s m " +
  "homem homens mulher mulheres men man mens women woman womens wmns hombre mujer unisexo unisex adulto senhora junior crianca criancas kids children infantil ninos " +
  "sapatilhas sapatilha tenis sapatos sapato calcado shoe shoes sneaker sneakers trainers zapatillas zapatos casual running corrida lifestyle baixas altas " +
  "fit corte sportswear originals performance desporto 07 novo nova original pack").split(" "));
export const MEASURE = /^\d+(gb|tb|ml|cl|kg|gr?|cm|mm|w|mah|hz|mp)$/;

export const flat = (text) => ` ${plain(text).replace(/['’.,®™]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;

/** The words that tell a product apart, with colours and clothes in one language. */
function terms(text) {
  let all = flat(String(text ?? "").replace(/\([^)]*\)\s*$/, "")); // "(blue, 28 x 30)"
  for (const [pattern, word] of REWRITE) all = all.replace(pattern, word);
  return new Set(all.split(" ").filter((w) => w && !COMMON.has(w)));
}

const pick = (set, test) => [...set].filter((w) => test.test(w));
const clash = (a, b) => a.length > 0 && b.length > 0 && !a.some((w) => b.includes(w));
const joined = (text) => flat(text).replaceAll(" ", "");
const STANDARD = /^(usb|ddr|hdmi|wifi|pcie|cat|gen|rgb|ip)\d/; // "USB 3.1" is not a model
/** Letters and digits together: the model of an appliance or a gadget. */
export const models = (set) => [...set].filter((w) => w.length >= 5 && /\d/.test(w) && /[a-z]/.test(w) && !w.includes(":") && !MEASURE.test(w) && !STANDARD.test(w));

/** True, false, or null when the pages don't say. Shops write "UnderArmour" and "Under Armour". */
function sameBrand(a, b) {
  const [one, other] = [joined(a.brand), joined(b.brand)];
  if (one && other) return one.includes(other) || other.includes(one);
  if (!one && !other) return null;
  return joined(`${(one ? b : a).title} ${(one ? b : a).url}`).includes(one || other) || null;
}

const whoIn = (page) => {
  const text = flat(`${page.title} ${new URL(page.url).pathname}`);
  return Object.keys(WHO).filter((who) => WHO[who].test(text));
};

function sameName(a, b, clothes) {
  const brand = sameBrand(a, b);
  if (brand === false || (clothes && !brand)) return false;
  // Some shops put the colour at the end of the name.
  const [one, other] = [a, b].map((page) => terms(page.color ? page.title.replace(page.color, "") : page.title));
  const colors = [[a, one], [b, other]].map(([page, all]) => pick(page.color ? terms(page.color) : all, /^color:/));
  if (clash(...colors) || clash(pick(one, /^wear:/), pick(other, /^wear:/))) return false;
  if (clash(pick(one, MEASURE), pick(other, MEASURE))) return false;
  if (clothes) {
    const [x, y] = [whoIn(a), whoIn(b)];
    if (x.includes("kid") !== y.includes("kid") || clash(x, y)) return false;
  } else if (models(one).some((m) => joined(b.title).includes(m)) || models(other).some((m) => joined(a.title).includes(m))) return true;
  const makers = joined(`${a.brand ?? ""} ${b.brand ?? ""}`);
  const names = [one, other].map((all) => [...all].filter((w) => !w.includes(":") && !(w.length > 1 && makers.includes(w))));
  const [x, y] = names;
  const shared = x.filter((w) => y.includes(w)).length;
  const extra = [...x, ...y].filter((w) => !(x.includes(w) && y.includes(w)));
  // A number is never a detail: "Pegasus 40" is not "Pegasus 41".
  if (!shared || extra.some((w) => /\d/.test(w))) return false;
  if (shared === 1 && !brand) return false;
  return extra.length <= (clothes && shared > 1 ? 1 : 0);
}

// ---------- games and books ----------

export const ROMAN = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", xi: "11", xii: "12", xiii: "13", xiv: "14", xv: "15", xvi: "16" };
// Where a key works in Portugal says nothing about the game. Any other region stays, because it is another product.
export const GAME_NOISE = /\b(playstation( ?[345])?|ps ?[345]|xbox( (one|360|series( x)?( s)?|live))?|(nintendo )?switch( ?2)?|nintendo|microsoft store|windows( store)?|steam|gog( com)?|epic games( store)?|ubisoft connect|uplay|ea (app|origin)|origin|battle ?net|pc|mac|linux|cd ?keys?|keys?|chave|codigo|digital (code|download|key)|digital|download|official website|instant|global|worldwide|row|ww|europe uk|eu uk|europe|europa|eu|emea|portugal|standard|estandar|edition|edicao|edicion|editions|day one|dlc|jogos?|juegos?|videojogos?|games?|para|for|the|o|a|e|and|de|do|da)\b/g;
const gameWords = (text) => new Set(flat(text).replace(/ (series )?x (s|x s) /g, " ").replace(GAME_NOISE, " ").split(" ").filter(Boolean).map((w) => ROMAN[w] ?? w));
const BOOK_NOISE = new Set("livro livros book ebook ed edicao portuguesa capa dura mole bolso o a os as e de do da dos das the of and el la los las y".split(" "));
const bookWords = (text) => new Set(flat(text).split(" ").filter((w) => w && !BOOK_NOISE.has(w)));
const alike = (a, b) => a.size > 0 && a.size === b.size && [...a].every((w) => b.has(w));

/** Where this game runs, from its name, its address, or what the shop sells. Nothing when the page does not say. */
export function plays(page) {
  const found = (text) => PLAYS.filter(([, words]) => words.test(text)).map(([name]) => name);
  const named = [page.title, address(page.url)].map((text) => found(flat(text))).find((some) => some.length);
  return named ?? [siteFor(page.url).plays].filter(Boolean);
}

/** Keys have no barcode, and the region or the edition can be left out: at most we ask. */
const compareGames = (a, b) => (!clash(plays(a), plays(b)) && alike(gameWords(a.title), gameWords(b.title)) ? "maybe" : "different");

// ---------- used cars ----------

const CAR_COMMON = new Set("usado usada usados carro carros cv hp ver de do da em com e portas diesel gasolina manual automatico automatica branco preto cinzento azul vermelho".split(" "));
const carWords = (text) => new Set(flat(text).split(" ").filter((w) => w && !CAR_COMMON.has(w)));
const within = (a, b, share) => a.price == null || b.price == null || Math.abs(a.price - b.price) <= share * Math.max(a.price, b.price);

/** The same car has the same kilometres. A round number, or a range, can be another car: we ask. */
function compareCars(a, b) {
  if (!a.year || !b.year || !a.km || !b.km || a.year !== b.year) return "different";
  const words = carWords(b.title);
  if ([...carWords(a.title)].filter((w) => words.has(w)).length < 2) return "different";
  const [x, y] = [a.km, b.km].map((km) => [km].flat());
  const exact = x.length === 1 && y.length === 1;
  if (exact ? x[0] !== y[0] : x[0] > y.at(-1) || y[0] > x.at(-1)) return "different";
  if (!within(a, b, exact ? 0.25 : 0.1)) return "different";
  return exact && x[0] % 1000 ? "same" : "maybe";
}

// ---------- the answer ----------

/**
 * "same" needs proof: the barcode, the LEGO number, the maker's code, or the
 * exact kilometres of a car. A name is only a "maybe", because the language, the
 * edition or the colour is often left out. Card shops also mix up barcodes, so
 * there the same name with another barcode is worth asking about.
 */
export function compare(a, b) {
  const kinds = [kindOf(a), kindOf(b)];
  if (kinds.some(isOneOff)) return "different"; // you can still join the ads of one home yourself
  if (kinds.includes("cars")) return kinds[0] === kinds[1] ? compareCars(a, b) : "different";
  const one = codesOf(a);
  const other = codesOf(b);
  // A wine keeps its barcode from one year to the next.
  if (kinds.includes("drinks")) {
    const [year, otherYear] = [a, b].map((page) => page.title.match(/\b(19|20)\d\d\b/)?.[0]);
    if (year && otherYear && year !== otherYear) return "different";
  }
  if (one.gtin && one.gtin === other.gtin) return "same";
  const otherCode = one.gtin && other.gtin;
  if (kinds.includes("games")) return compareGames(a, b);
  if (kinds.includes("books")) return !otherCode && alike(bookWords(a.title), bookWords(b.title)) ? "maybe" : "different";
  if (one.set && other.set) return one.set !== other.set ? "different" : otherCode ? "maybe" : "same";
  if (kinds.includes("cards") || kinds.includes("lego")) return equal(words(a.title), words(b.title)) ? "maybe" : "different";
  if (one.mpn && one.mpn === other.mpn && sameBrand(a, b) !== false) {
    const sizes = [a, b].map((page) => pick(terms(page.title), MEASURE));
    if (clash(...sizes)) return "different"; // the 128 GB and the 256 GB often share it
    return otherCode || /^\d+$/.test(one.mpn) ? "maybe" : "same";
  }
  // Each size of a shoe has its own barcode. For the rest, another barcode is another product.
  if (otherCode && !kinds.includes("clothes")) return "different";
  return sameName(a, b, kinds.includes("clothes")) ? "maybe" : "different";
}

// ---------- finding a product in a shop's list ----------

const LIKELY = 0.45;
const MOST = 12;
/** How many pages are worth reading in one shop. Addresses seldom tell two cars, two colours of a shoe or a PS4 and a PS5 game apart. */
export const worthReading = (page) => ({ cars: 12, clothes: 5, games: 5 })[kindOf(page)] ?? 3;

function address(url) {
  const path = url.replace(/^https:\/\/[^/]+/, "").split(/[?#]/)[0].replace(/\.\w{3,4}$/, "");
  try {
    return path.includes("%") ? decodeURIComponent(path) : path;
  } catch {
    return path;
  }
}

/** What to look for in the addresses, and how to tell which of those words one has. */
function searchFor(page, kind) {
  if (kind === "cards" || kind === "lego") return { wanted: words(page.title), wordsIn: (url) => words(slug(url)) };
  if (kind === "cars") return { wanted: carWords(page.title), wordsIn: (url) => carWords(address(url)) };
  if (kind === "games") return { wanted: gameWords(page.title), wordsIn: (url) => gameWords(address(url)) };
  if (kind === "books") return { wanted: bookWords(page.title), wordsIn: (url) => bookWords(address(url)) };
  const wanted = terms(`${page.title} ${page.brand ?? ""} ${page.color ?? ""}`);
  return { wanted, wordsIn: (url) => terms(address(url)), loose: true };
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
    const hits = urls.filter((u) => u.includes(gtin) && code.test(address(u)));
    if (hits.length) return hits.slice(0, MOST);
  }
  if (set) {
    const lego = urls.filter((u) => /lego/i.test(u));
    const hits = lego.filter((u) => numbers(slug(u)).includes(set));
    if (hits.length) return hits.slice(0, MOST);
    // This shop writes the number in its addresses, so it does not have the set.
    if (lego.length && lego.filter((u) => numbers(slug(u)).length).length > lego.length / 2) return [];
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
      const whole = joined(address(url)); // "wh-1000xm5" and "wh1000xm5"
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
