import { GENERIC } from "./build.js";

// Sites that refuse automatic checks, so their prices can't be followed. They are not in
// the list of shops: this is only to say so, and to know the name and the type of what
// someone followed there before.

const REFUSED = {
  homes: { "casa.sapo.pt": "Casa SAPO" },
  games: { "epicgames.com": "Epic Games", "k4g.com": "K4G", "fanatical.com": "Fanatical", "webuy.com": "CeX" },
  books: { "wook.pt": "Wook", "planetadelivros.pt": "Planeta" },
  clothes: {
    "zara.com": "Zara", "pullandbear.com": "Pull&Bear", "massimodutti.com": "Massimo Dutti", "bershka.com": "Bershka",
    "stradivarius.com": "Stradivarius", "oysho.com": "Oysho", "lefties.com": "Lefties", "hm.com": "H&M", "uniqlo.com": "Uniqlo",
    "zalando.pt": "Zalando", "adidas.pt": "Adidas", "kiabi.pt": "Kiabi",
  },
  tech: { "fnac.pt": "Fnac" },
  home: { "zarahome.com": "Zara Home", "leroymerlin.pt": "Leroy Merlin" },
  resale: { "ebay.es": "eBay.es", "ebay.com": "eBay.com", "facebook.com": "Facebook Marketplace" },
};
const MORE = {
  "epicgames.com": { plays: "pc" }, "fanatical.com": { plays: "pc" }, "k4g.com": { resale: true }, "webuy.com": { resale: true },
};
const AD = { ad: /./, resale: true }; // one single thing, so it is not looked for in other shops

export default Object.entries(REFUSED).flatMap(([group, sites]) => Object.entries(sites).map(([domain, name]) => ({
  ...GENERIC, domain, name, home: `https://${domain}/`, group, refuses: true,
  ...(group === "resale" ? AD : MORE[domain]),
})));
