import { tabOf } from "../lib/items.js";

// What the dashboard is showing. Every part of the page reads it from here.

export const TABS = ["products", "homes", "cars", "flights", "fuel"];
const SEARCHED = ["homes", "cars"]; // those with a search over several sites
const WITH_FORM = ["flights", "fuel"]; // those where you do not add an address

export const state = {
  tab: "products",
  items: [], // everything you follow: an item can be in several shops
  pages: [], // every page we follow
  finds: {}, // the search for the same product in other shops
  paused: {}, // the sites that refused us
};

/** How far each list was opened. */
export const shown = new Map();

export const itemsOf = (tab) => state.items.filter((item) => tabOf(item) === tab);
export const isSearched = (tab = state.tab) => SEARCHED.includes(tab);
export const hasForm = (tab = state.tab) => WITH_FORM.includes(tab);

/** Homes and cars have two views: the search, and what you follow. */
export const setView = (tab, view) => localStorage.setItem("view:" + tab, view);
export const isFinding = () => isSearched() && localStorage.getItem("view:" + state.tab) !== "following";
