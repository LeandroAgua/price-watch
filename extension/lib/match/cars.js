import { wordsOf } from "./words.js";

// Used cars.

const CAR_COMMON = new Set("usado usada usados carro carros cv hp ver de do da em com e portas diesel gasolina manual automatico automatica branco preto cinzento azul vermelho".split(" "));
export const carWords = (text) => wordsOf(text, CAR_COMMON);
const within = (a, b, share) => a.price == null || b.price == null || Math.abs(a.price - b.price) <= share * Math.max(a.price, b.price);

/** The same car has the same kilometres. A round number, or a range, can be another car: we ask. */
export function compareCars(a, b) {
  if (!a.year || !b.year || !a.km || !b.km || a.year !== b.year) return "different";
  const words = carWords(b.title);
  if ([...carWords(a.title)].filter((w) => words.has(w)).length < 2) return "different";
  const [x, y] = [a.km, b.km].map((km) => [km].flat());
  const exact = x.length === 1 && y.length === 1;
  if (exact ? x[0] !== y[0] : x[0] > y.at(-1) || y[0] > x.at(-1)) return "different";
  if (!within(a, b, exact ? 0.25 : 0.1)) return "different";
  return exact && x[0] % 1000 ? "same" : "maybe";
}
