import { shopsOf } from "./build.js";

// Second-hand. There is only one of each ad, so it is not looked for in other shops.

const EBAY_AD = /^\/itm\/(?:[^/]+\/)?(\d+)\/?$/;

const shop = shopsOf("resale");

export default [
  shop("vinted.pt", "Vinted", "https://www.vinted.pt/", { reader: "vinted", ad: /^\/items\/\d+/, resale: true }),
  shop("wallapop.com", "Wallapop", "https://pt.wallapop.com/", { ad: /^\/item\/[^/]+-\d+\/?$/, resale: true }),
  shop("micolet.pt", "Micolet", "https://www.micolet.pt/", { ad: /^\/[^/]+\/[^/]+\/\d{5,}\/?$/, resale: true }),
  shop("wethenew.com", "Wethenew", "https://wethenew.com/", { resale: true }), // new sneakers, sold again
  ...["es", "com"].map((end) => shop(`ebay.${end}`, `eBay.${end}`, `https://www.ebay.${end}/`, {
    ad: EBAY_AD, visitOnly: true, resale: true, tidy: (url) => (url.pathname = url.pathname.replace(EBAY_AD, "/itm/$1")),
  })),
  // People sell anything here, homes too. visit.js knows where the price is.
  shop("facebook.com", "Facebook Marketplace", "https://www.facebook.com/marketplace/", {
    ad: /^\/marketplace\/item\/\d+\/?$/, homes: "https://www.facebook.com/marketplace/category/propertyrentals", asTold: true, visitOnly: true, resale: true,
    // The same ad is shared with or without "m." and the last "/".
    tidy: (url) => Object.assign(url, { hostname: "www.facebook.com", pathname: url.pathname.replace(/\/?$/, "/") }),
  }),
];
