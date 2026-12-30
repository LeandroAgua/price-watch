import { shopsOf } from "./build.js";

// Second-hand. There is only one of each ad, so it is not looked for in other shops.

const shop = shopsOf("resale");

export default [
  shop("vinted.pt", "Vinted", "https://www.vinted.pt/", { reader: "vinted", ad: /^\/items\/\d+/, resale: true }),
  shop("wallapop.com", "Wallapop", "https://pt.wallapop.com/", { ad: /^\/item\/[^/]+-\d+\/?$/, resale: true }),
  shop("micolet.pt", "Micolet", "https://www.micolet.pt/", { ad: /^\/[^/]+\/[^/]+\/\d{5,}\/?$/, resale: true }),
  shop("wethenew.com", "Wethenew", "https://wethenew.com/", { resale: true }), // new sneakers, sold again
];
