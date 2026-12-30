import { AppError } from "./errors.js";
import { stationIn, stationSource } from "./fuel/stations.js";
import { GENERIC } from "./shops/build.js";
import beauty from "./shops/beauty.js";
import books from "./shops/books.js";
import cards from "./shops/cards.js";
import cars from "./shops/cars.js";
import clothes from "./shops/clothes.js";
import games from "./shops/games.js";
import home from "./shops/home.js";
import homes from "./shops/homes.js";
import others from "./shops/others.js";
import refused from "./shops/refused.js";
import resale from "./shops/resale.js";
import sport from "./shops/sport.js";
import tech from "./shops/tech.js";
import toys from "./shops/toys.js";

// The types of shop, in the order they are shown, and the name of each (texts/).
export const GROUPS = {
  cards: "typeCards", lego: "typeLego", games: "typeGames", books: "typeBooks", clothes: "typeClothes",
  cars: "typeCars", homes: "typeHomes", flights: "typeFlights", fuel: "typeFuel", tech: "typeTech", beauty: "typeBeauty",
  home: "typeHome", sport: "typeSport", jewels: "typeJewels", music: "typeMusic", drinks: "typeDrinks",
  pets: "typePets", resale: "typeResale", other: "typeOther",
};

/** Every site of the list, in the order they are looked in. To add one, see shops/build.js. */
export const SITES = [
  ...cars, ...homes, ...cards, ...toys, ...games, ...books, ...clothes,
  ...tech, ...beauty, ...home, ...sport, ...others, ...resale,
];

// Flights have no page of their own to read: see flights/. Every check counts, so they are checked less often.
export const FLIGHTS = { domain: "ignav.com", name: "Ignav", home: "https://ignav.com/", group: "flights", intervalMinutes: 360 };
const FLIGHT_SEARCH = /^https:\/\/www\.google\.[a-z.]+\/travel\/flights/;

// Stations have no page either: what we read is the official list. See fuel/.
export const FUEL = {
  domain: "precoscombustiveis.dgeg.gov.pt", name: "DGEG", home: "https://precoscombustiveis.dgeg.gov.pt/", group: "fuel",
  reader: "fuel", intervalMinutes: 360, source: stationSource,
};

/** How often you can ask for, in minutes. */
export const INTERVALS = [30, 60, 180, 360, 720, 1440];
export const PAUSE_BETWEEN_REQUESTS_MS = 5000;

const TRACKING = /^(utm_.*|gclid|gbraid|wbraid|fbclid|msclkid|gad.*)$/i;

const BY_DOMAIN = new Map([...SITES, ...refused, FUEL].map((site) => [site.domain, site]));

export function siteFor(url) {
  if (FLIGHT_SEARCH.test(url)) return FLIGHTS;
  if (stationIn(url)) return FUEL;
  const host = new URL(url).hostname;
  // www.shop.pt, then shop.pt: no need to go through every shop.
  for (let name = host; name.includes("."); name = name.slice(name.indexOf(".") + 1)) {
    if (BY_DOMAIN.has(name)) return BY_DOMAIN.get(name);
  }
  const domain = host.replace(/^www\./, "");
  return { ...GENERIC, domain, name: domain, home: `https://${host}/` };
}

/** Finds the address in what was pasted: apps often share it with some text around. */
export function pastedUrl(text) {
  const found = text.match(/https?:\/\/\S+/i)?.[0] ?? text.trim();
  const url = /^https?:/i.test(found) ? found.replace(/^http:/i, "https:") : "https://" + found;
  if (!URL.canParse(url) || !new URL(url).hostname.includes(".")) throw new AppError("errBadUrl");
  return cleanUrl(url);
}

export function cleanUrl(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new AppError("errHttps");
  url.hash = "";
  const site = siteFor(url.href);
  if (site.dropQuery || (!site.keepQuery && site.ad?.test(url.pathname))) url.search = "";
  site.tidy?.(url);
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING.test(key) || (site.keepQuery && key !== site.keepQuery)) url.searchParams.delete(key);
  }
  return url.href;
}

/** Your choice, which is one for every site, or what suits this one. Flights have their own. */
export const intervalFor = (site, settings) => settings?.[site === FLIGHTS ? "flightInterval" : "interval"] ?? site.intervalMinutes;

export function isActiveHour(site, date) {
  if (!site.activeHours) return true;
  const [from, to] = site.activeHours;
  return date.getHours() >= from && date.getHours() < to;
}
