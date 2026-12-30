import { adId } from "../../lib/search/ads.js";
import { searchKey } from "../../lib/search/filters.js";
import { $, showText } from "../../ui/dom.js";

// What the search for homes and cars is showing.

export const view = {
  kind: null, // "homes", "cars", or nothing
  searches: {}, // the saved ones
  following: new Set(), // the ads you follow
  last: { homes: null, cars: null }, // the results of each tab stay while the page is open
};

export const message = (text, isError) => showText($("search-status"), text, isError);
export const savedAs = (filters) => Object.values(view.searches).find((s) => searchKey(s.filters) === searchKey(filters));
export const isFollowed = (ad) => ad.urls.some((url) => view.following.has(adId(url)));
