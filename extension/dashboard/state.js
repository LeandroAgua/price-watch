import { tabOf } from "../lib/items.js";

// What the dashboard is showing. Every part of the page reads it from here.

const SEARCHED = ["homes", "cars"]; // those with a search over several sites
const WITH_FORM = ["flights", "fuel"]; // those where you do not add an address

export const state = {
  tab: "products",
  type: null, // the type of product, when you chose one
  page: null, // "stats" or "settings", when one of them covers the section
  items: [], // everything you follow: an item can be in several shops
  pages: [], // every page we follow
  finds: {}, // the search for the same product in other shops
  offline: false, // you turned everything off for now
  paused: {}, // the sites that refused us
};

/** How far each list was opened. */
export const shown = new Map();

/** The section that is open, as the sidebar knows it (see sections.js). */
export const sectionId = () => (state.type ? `${state.tab}:${state.type}` : state.tab);

export const itemsOf = (tab, type = null) => state.items.filter((item) => tabOf(item) === tab && (!type || item.type === type));
export const itemsHere = () => itemsOf(state.tab, state.type);
export const isSearched = (tab = state.tab) => SEARCHED.includes(tab);
export const hasForm = (tab = state.tab) => WITH_FORM.includes(tab);

/** Homes and cars have two views: the search, and what you follow. */
export const setView = (tab, view) => localStorage.setItem("view:" + tab, view);
export const isFinding = () => isSearched() && localStorage.getItem("view:" + state.tab) !== "following";
