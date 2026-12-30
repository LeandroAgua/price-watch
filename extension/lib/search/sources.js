import { cleanPhotos } from "../photos.js";
import { slugify, tidyTitle } from "../text.js";
import { findMake, findModel, namesModel } from "./cars.js";
import { says } from "./filters.js";
import { placeOf } from "./places.js";
import { comprarCasa } from "./sites/comprarcasa.js";
import { custoJustoCars, custoJustoHomes } from "./sites/custojusto.js";
import { imovirtual } from "./sites/imovirtual.js";
import { olxCars, olxHomes } from "./sites/olx.js";
import { piscaPisca } from "./sites/piscapisca.js";
import { santogal } from "./sites/santogal.js";
import { standvirtual } from "./sites/standvirtual.js";
import { superCasa } from "./sites/supercasa.js";

// One search over several sites. Each site gets its own address with your
// filters, and every ad is checked again here, because some sites skip a filter
// they do not know. Pure functions: background/searches.js does the asking.
//
// To add a site, make a file in sites/ and add it to SOURCES. It says:
//   `url`     how to write its address, or null when it can't do what you asked,
//             so its ads are left out instead of shown as if they matched;
//   `read`    how to read its ads;
//   `extras`  the extras it can filter. With `noText`, its ads have no description
//             that would tell us about the others.

export const SOURCES = [
  imovirtual, superCasa, olxHomes, custoJustoHomes, comprarCasa,
  standvirtual, olxCars, custoJustoCars, piscaPisca, santogal,
];

/** The sites of a search, each with its address, or without one when it can't do what you asked. */
export function plan(f, page = 1) {
  return SOURCES.filter((s) => s.kind === f.kind).map((source) => {
    const known = source.extras(f);
    const blind = source.noText && f.extras.some((x) => !known[x]); // nothing there would tell us
    return { source, domain: source.domain, url: blind ? null : source.url(f, page) };
  });
}

// ---------- what matches ----------

const inside = (value, min, max) => value == null || ((!min || value >= min) && (!max || value <= max));
const parts = (place) => place.replace(/\([^)]*\)/g, "").split(/,| e /i).map(slugify);

function fitsHome(ad, f, source) {
  const { town } = placeOf(f.place) ?? {};
  if (town && source.parishOnly && ad.place && !parts(ad.place).some((part) => town.parishes.includes(part) || part === slugify(town.name))) return false;
  if (f.type === "flat" && /\b(moradia|vivenda)\b/i.test(ad.title) && !/apartamento/i.test(ad.title)) return false;
  return inside(ad.size, f.sizeMin, f.sizeMax) && (!f.rooms.length || ad.rooms == null || f.rooms.includes(Math.min(ad.rooms, 5)));
}

/** These sites filter by model themselves, when they know it. Standvirtual does not know the versions. */
function modelIsSure(f, { domain }) {
  const found = findModel(findMake(f.make), f.model);
  return !!found && (domain === "olx.pt" || (domain === "standvirtual.com" && !found.version));
}

function fitsCar(ad, f, source) {
  const make = findMake(f.make);
  if (make && ad.make && findMake(ad.make)?.id !== make.id) return false; // sent to another page
  if (f.model && !modelIsSure(f, source) && !namesModel(`${ad.title} ${ad.model ?? ""}`, make, f.model)) return false;
  if (f.place && ad.region && slugify(ad.region) !== f.place) return false;
  if (!inside(ad.year, f.yearMin, null) || !inside(ad.km, null, f.kmMax)) return false;
  return ["fuel", "gearbox", "body"].every((key) => !f[key] || !ad[key] || ad[key] === f[key]);
}

/** Checks one ad against the filters. What an ad does not say counts as a match, because the site already filtered. */
export function fits(ad, f, source) {
  if (!ad.price || !ad.url || !inside(ad.price, f.min, f.max)) return false;
  const known = source.extras(f);
  if (f.extras.some((x) => !known[x] && !says(x, `${ad.title}. ${ad.text ?? ""}`))) return false;
  return (f.kind === "homes" ? fitsHome : fitsCar)(ad, f, source);
}

const KEPT = ["url", "place", "size", "rooms", "year", "km", "fuel", "gearbox", "at", "serial"];

/** The ads of one site that match, ready to show. */
export function readAds(source, html, f) {
  const { ads, total, more = false } = source.read(html, f);
  const seen = new Set();
  const kept = ads
    .filter((ad) => fits(ad, f, source) && !seen.has(ad.url) && seen.add(ad.url))
    .map((ad) => ({
      ...Object.fromEntries(KEPT.map((key) => [key, ad[key]])),
      title: tidyTitle(ad.title), price: ad.price, currency: ad.currency || "EUR", photos: cleanPhotos(ad.photos),
    }));
  const known = source.extras(f);
  return { ads: kept, total: total ?? null, more, partial: f.extras.some((x) => !known[x]) };
}
