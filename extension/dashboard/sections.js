import { GROUPS } from "../lib/sites.js";

// Everything the sidebar can open. A section is a tab, or one type of product inside
// "products". To add a type of product, add it to GROUPS (lib/sites.js): it shows up
// here by itself.

const OWN_TAB = ["homes", "cars", "flights", "fuel"]; // these are not types of product
const NAMES = { products: "tabProducts", homes: "tabHomes", cars: "tabCars", flights: "typeFlights", fuel: "typeFuel" };

const typesOf = (tab) =>
  Object.keys(GROUPS).filter((type) => !OWN_TAB.includes(type)).map((type) => ({ id: `${tab}:${type}`, tab, type, text: GROUPS[type], parent: tab }));

export const SECTIONS = Object.entries(NAMES).flatMap(([tab, text]) =>
  [{ id: tab, tab, type: null, text, parent: null }, ...(tab === "products" ? typesOf(tab) : [])]);

export const TABS = Object.keys(NAMES);

const byId = new Map(SECTIONS.map((section) => [section.id, section]));
export const sectionOf = (id) => byId.get(id) ?? null;
