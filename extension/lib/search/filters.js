import { plain } from "../text.js";
import { findMake } from "./cars.js";
import { placeOf } from "./places.js";

// What you can ask for.

export const ROOMS = [0, 1, 2, 3, 4, 5]; // 5 is "5 or more"
export const FUELS = ["petrol", "diesel", "hybrid", "electric", "gpl"];
export const BODIES = ["small", "sedan", "combi", "suv", "coupe", "cabrio", "minivan"];

/** Words that say an ad has an extra, for the sites that have no filter for it. */
const EXTRA_WORDS = {
  garage: /garagem|estacionamento|parqueamento/,
  lift: /elevador/,
  balcony: /varanda/,
  terrace: /terraco/,
  garden: /jardim/,
  pool: /piscina/,
  ac: /ar[ -]condicionado|climatiza/,
  furnished: /mobilad[oa]/,
  gps: /\bgps\b|navegacao/,
  camera: /camara (de )?(marcha|traseira|estacionamento|360|tras)|camara 360/,
  carplay: /car ?play|android auto/,
  sunroof: /te[ct]*o (de abrir|panoramico)|panoramic/,
  heated: /(bancos|assentos)[^.]{0,30}aquecid/,
  sensors: /sensor(es)? (de )?(estacionamento|parqueamento|traseiro|parking)/,
  cruise: /cruise ?control/,
  leather: /(estofos|bancos|interior)[^.]{0,25}pele/,
};
export const EXTRAS = {
  homes: ["garage", "lift", "balcony", "terrace", "garden", "pool", "ac", "furnished"],
  cars: ["gps", "camera", "carplay", "sunroof", "heated", "sensors", "cruise", "leather"],
};

/** "sem garagem" and "não tem elevador" do not count. */
export const says = (extra, text) => EXTRA_WORDS[extra].test(plain(text).replace(/\b(sem|nao tem|nao possui) [a-z]+( (nem|ou) [a-z]+)?/g, " "));

const number = (value) => {
  const n = Math.round(Number(value));
  return value !== "" && value != null && Number.isFinite(n) && n > 0 ? n : null;
};
const oneOf = (value, list) => (list.includes(value) ? value : null);
const some = (values, list) => (Array.isArray(values) ? list.filter((x) => values.includes(x)) : []);
const range = (min, max) => (min && max && min > max ? [max, min] : [min, max]);

/** Keeps only what a search can have, whether it comes from the form or from a saved copy. */
export function cleanFilters(raw = {}) {
  const [min, max] = range(number(raw.min), number(raw.max));
  const common = { min, max, place: placeOf(raw.place)?.id ?? null, state: oneOf(raw.state, ["new", "used"]) };
  if (raw.kind === "homes") {
    const [sizeMin, sizeMax] = range(number(raw.sizeMin), number(raw.sizeMax));
    return {
      kind: "homes", deal: raw.deal === "rent" ? "rent" : "buy", type: raw.type === "house" ? "house" : "flat",
      ...common, sizeMin, sizeMax, rooms: some(raw.rooms, ROOMS), extras: some(raw.extras, EXTRAS.homes),
    };
  }
  const make = findMake(raw.make);
  return {
    kind: "cars", make: make?.id ?? null, model: (make && String(raw.model ?? "").trim().slice(0, 60)) || null,
    ...common, place: placeOf(raw.place)?.district.id ?? null, yearMin: number(raw.yearMin), kmMax: number(raw.kmMax),
    fuel: oneOf(raw.fuel, FUELS), gearbox: oneOf(raw.gearbox, ["manual", "automatic"]), body: oneOf(raw.body, BODIES), extras: some(raw.extras, EXTRAS.cars),
  };
}

/** Two searches with the same filters are the same search. */
export const searchKey = (f) => JSON.stringify(Object.entries(f).sort(([a], [b]) => a.localeCompare(b)));
