import { flat } from "../text.js";
import { clash, joined } from "./words.js";

// The names of everything else: clothes, gadgets, perfume…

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

/** The words that tell a product apart, with colours and clothes in one language. */
export function terms(text) {
  let all = flat(String(text ?? "").replace(/\([^)]*\)\s*$/, "")); // "(blue, 28 x 30)"
  for (const [pattern, word] of REWRITE) all = all.replace(pattern, word);
  return new Set(all.split(" ").filter((w) => w && !COMMON.has(w)));
}

/** The measures in a name: "128gb", "50ml". */
export const measures = (set) => pick(set, MEASURE);
const pick = (set, test) => [...set].filter((w) => test.test(w));
const STANDARD = /^(usb|ddr|hdmi|wifi|pcie|cat|gen|rgb|ip)\d/; // "USB 3.1" is not a model
/** Letters and digits together: the model of an appliance or a gadget. */
export const models = (set) => [...set].filter((w) => w.length >= 5 && /\d/.test(w) && /[a-z]/.test(w) && !w.includes(":") && !MEASURE.test(w) && !STANDARD.test(w));

/** True, false, or null when the pages don't say. Shops write "UnderArmour" and "Under Armour". */
export function sameBrand(a, b) {
  const [one, other] = [joined(a.brand), joined(b.brand)];
  if (one && other) return one.includes(other) || other.includes(one);
  if (!one && !other) return null;
  return joined(`${(one ? b : a).title} ${(one ? b : a).url}`).includes(one || other) || null;
}

const whoIn = (page) => {
  const text = flat(`${page.title} ${new URL(page.url).pathname}`);
  return Object.keys(WHO).filter((who) => WHO[who].test(text));
};

export function sameName(a, b, clothes) {
  const brand = sameBrand(a, b);
  if (brand === false || (clothes && !brand)) return false;
  // Some shops put the colour at the end of the name.
  const [one, other] = [a, b].map((page) => terms(page.color ? page.title.replace(page.color, "") : page.title));
  const colors = [[a, one], [b, other]].map(([page, all]) => pick(page.color ? terms(page.color) : all, /^color:/));
  if (clash(...colors) || clash(pick(one, /^wear:/), pick(other, /^wear:/))) return false;
  if (clash(measures(one), measures(other))) return false;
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
