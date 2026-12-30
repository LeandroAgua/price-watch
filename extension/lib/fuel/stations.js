import { ReadError } from "../errors.js";
import { t } from "../i18n.js";
import { DISTRICTS, isIsland, placeOf, shortName } from "../search/places.js";
import { groupBy, slugify } from "../text.js";

// Fuel prices of every station in mainland Portugal, from the energy authority (DGEG).
// Stations have to tell it each price they change. Its islands are not there.

const API = "https://precoscombustiveis.dgeg.gov.pt/api/PrecoComb/";
const MOST_PRICES = 5000; // more than any district has, even with every fuel

/** The fuels to choose from: their number and name at DGEG, and the text to show. */
export const FUELS = [
  { id: 3201, name: "Gasolina simples 95", text: "fuelPetrol95" },
  { id: 3205, name: "Gasolina especial 95", text: "fuelPremium95" },
  { id: 3400, name: "Gasolina 98", text: "fuelPetrol98" },
  { id: 3405, name: "Gasolina especial 98", text: "fuelPremium98" },
  { id: 2101, name: "Gasóleo simples", text: "fuelDiesel" },
  { id: 2105, name: "Gasóleo especial", text: "fuelPremiumDiesel" },
  { id: 1120, name: "GPL Auto", text: "fuelLpg" },
];
/** To see every fuel of each station at once. */
export const ALL_FUELS = "all";
export const fuelOf = (id) => FUELS.find((fuel) => fuel.id === Number(id)) ?? null;

// ---------- addresses ----------

// A station has no page of its own, so its address is where it is on the map. What
// comes after the place is for us: the map does not use it.
const ON_THE_MAP = /^https:\/\/www\.google\.com\/maps\/search\/\?.*&station=(\d+)&fuel=(\d+)$/;

const stationUrl = (id, fuel, { Latitude: north, Longitude: east }) =>
  `https://www.google.com/maps/search/?api=1&query=${north},${east}&station=${id}&fuel=${fuel}`;

/** The station and the fuel of an address, or null when it is not one of ours. */
export function stationIn(url) {
  const [, id, type] = url.match(ON_THE_MAP) ?? [];
  const fuel = fuelOf(type);
  return id && fuel ? { id: Number(id), fuel } : null;
}

/** Where the prices of a station are. */
export const stationSource = (url) => `${API}GetDadosPosto?id=${stationIn(url)?.id}`;

/** DGEG numbers the districts of the mainland in the order of the alphabet, as our list has them. */
const districtNumber = ({ id }) => DISTRICTS.filter((d) => !isIsland(d)).findIndex((d) => d.id === id) + 1;

/** The list of stations that sell a fuel, or any, in a district. */
export const listSource = (fuel, place) =>
  `${API}PesquisarPostos?idsTiposComb=${fuel === ALL_FUELS ? FUELS.map(({ id }) => id).join(",") : fuel}&idMarca=&idTipoPosto=&idDistrito=${districtNumber(placeOf(place).district)}&idsMunicipios=&qtdPorPagina=${MOST_PRICES}&pagina=1`;

// ---------- names ----------

const SMALL_WORDS = /^(de|do|da|dos|das|em)$/i;
const SHORT_NAMES = /^(são|rio|foz|sul|rua|via|ota)$/i;

/** "INTERMARCHÉ DOS OLIVAIS" is easier to read as "Intermarché dos Olivais". Short words can be initials, like BP. */
function calmName(text) {
  const name = text.replace(/\s+/g, " ").trim();
  if (name !== name.toUpperCase()) return name;
  return name.replace(/\p{L}+/gu, (word) => {
    if (SMALL_WORDS.test(word)) return word.toLowerCase();
    return word.length > 3 || SHORT_NAMES.test(word) ? word[0] + word.slice(1).toLowerCase() : word;
  });
}

/** What to show of a station. The brand only when its name does not have it. */
function stationOf({ Nome, Marca, Municipio, Morada, Localidade }) {
  const brand = Marca && !slugify(Nome).includes(slugify(Marca)) ? calmName(Marca) : null;
  const address = [Morada, Localidade].filter(Boolean).map(calmName).join(", ").slice(0, 200);
  return { name: calmName(Nome), brand, place: Municipio, address };
}

// ---------- answers ----------

/** "1,679 €/litro". The third decimal matters here. */
function priceIn(text) {
  const price = Number(/^\s*(\d+)[.,](\d+)/.exec(text ?? "")?.slice(1).join("."));
  return price > 0 ? price : null;
}

function answerOf(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }
  if (!data?.status || !data.resultado) throw new ReadError("errFuelAnswer");
  return data.resultado;
}

/** The price of one fuel in one station, read like the page of a shop. */
export function readStation(text, url) {
  const wanted = stationIn(url);
  if (!wanted) throw new ReadError("useFuelForm");
  const { Nome, Marca, Morada, Combustiveis } = answerOf(text);
  if (!Nome) throw new ReadError("errGone");
  const price = priceIn(Combustiveis?.find((one) => one.TipoCombustivel === wanted.fuel.name)?.Preco);
  if (!price) throw new ReadError("errNoFuel");
  const { name, ...about } = stationOf({ Nome, Marca, ...Morada });
  return { title: `${name} · ${t(wanted.fuel.text)}`, price, currency: "EUR", available: true, fuel: { type: wanted.fuel.id, ...about } };
}

/** The prices of a fuel, or of all, in the stations of a district. The cheapest first. */
export function readStations(text, fuel) {
  const typeOf = ({ Combustivel }) => (fuel === ALL_FUELS ? FUELS.find(({ name }) => name === Combustivel)?.id : fuel);
  return answerOf(text)
    .map((one) => ({ url: stationUrl(one.Id, typeOf(one), one), price: priceIn(one.Preco), ...stationOf(one) }))
    .filter((one) => one.price && stationIn(one.url))
    .sort((a, b) => a.price - b.price);
}

/** With every fuel, a station is only once: its `prices` go in the order of FUELS, and the cheapest in the first of them comes first. */
export function byStation(prices) {
  const order = ({ url }) => FUELS.indexOf(stationIn(url).fuel);
  return [...groupBy(prices, ({ url }) => stationIn(url).id).values()]
    .map((list) => ({ ...list[0], prices: list.sort((a, b) => order(a) - order(b)) }))
    .sort(({ prices: [a] }, { prices: [b] }) => order(a) - order(b) || a.price - b.price);
}

/** Those of a town, or all of them when the place is a district. */
export function stationsIn(stations, place) {
  const { town } = placeOf(place);
  return town ? stations.filter((one) => slugify(one.place) === slugify(shortName(town))) : stations;
}
