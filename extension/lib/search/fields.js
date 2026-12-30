import { plain } from "../text.js";

// How the sites write what an ad has, in the words of our filters.

export const digits = (value) => {
  const n = parseFloat(String(value ?? "").replace(/[^\d.,]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};
export const time = (value) => Date.parse(value) || null;

export function fuelOf(text) {
  const value = plain(text);
  if (/hibri|hybrid|hibride|plug/.test(value)) return "hybrid";
  if (/eletric|electric/.test(value)) return "electric";
  if (/diesel/.test(value)) return "diesel";
  if (/gpl/.test(value)) return "gpl";
  return /gasolina|^gaz$/.test(value) ? "petrol" : null;
}
export const gearboxOf = (text) => (/^aut/i.test(text ?? "") ? "automatic" : /^man/i.test(text ?? "") ? "manual" : null);
export const BODY_NAMES = {
  "city-car": "small", mini: "small", compact: "small", citadino: "small", utilitario: "small", hatchback: "small", "pequeno-citadino": "small",
  sedan: "sedan", familiar: "sedan", executivo: "sedan", combi: "combi", carrinha: "combi", wagon: "combi", suv: "suv", "suv-tt": "suv",
  coupe: "coupe", cabrio: "cabrio", convertible: "cabrio", minivan: "minivan", monovolume: "minivan", van: "van",
};
export const roomsOf = (text) => {
  const found = /^t(\d+)/i.exec(text ?? "");
  return found ? Number(found[1]) : null;
};
