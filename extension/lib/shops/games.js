import { shopsOf } from "./build.js";

/** Steam lets us use its search. It answers { items: [{ type, name, id }] }. */
const steamSearch = {
  source: (words) => `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(words)}&cc=pt&l=english`,
  read: ({ items }) => items.filter((one) => one.type === "app").map(({ id, name }) => ({ title: name, url: `https://store.steampowered.com/app/${id}/` })),
};
/** So does GOG: { products: [{ title, storeLink }] }. */
const gogSearch = {
  source: (words) => `https://catalog.gog.com/v1/catalog?limit=20&countryCode=PT&currencyCode=EUR&locale=en-US&query=${encodeURIComponent("like:" + words)}`,
  read: ({ products }) => products.map(({ title, storeLink }) => ({ title, url: storeLink })),
};

// Video games: downloads, keys and discs.

const shop = shopsOf("games");

export default [
  // `plays` is where the games of a shop run, for pages that do not say it.
  shop("steampowered.com", "Steam", "https://store.steampowered.com/", { plays: "pc", reader: "steam", dropQuery: true, source: (url) => url.replace(/\/app\/(\d+).*/, "/api/appdetails?appids=$1&cc=pt&filters=basic,price_overview"), list: { search: steamSearch, sells: ["games"] } }),
  shop("playstation.com", "PlayStation Store", "https://store.playstation.com/pt-pt/", { dropQuery: true }),
  shop("xbox.com", "Xbox", "https://www.xbox.com/pt-PT/", { plays: "xbox", reader: "xbox", dropQuery: true }),
  shop("epicgames.com", "Epic Games", "https://store.epicgames.com/pt-BR/", { plays: "pc", visitOnly: true, dropQuery: true,
    tidy: (url) => (url.pathname = url.pathname.replace(/^\/[a-z]{2}(-[A-Za-z]{2,4})?(?=\/p\/)/, "")), // the same page in any language
    lookThere: (words) => `https://store.epicgames.com/browse?q=${encodeURIComponent(words)}&sortBy=relevancy&sortDir=DESC`,
  }),
  shop("gog.com", "GOG", "https://www.gog.com/en/", { plays: "pc", dropQuery: true, list: { search: gogSearch, sells: ["games"] } }),
  shop("greenmangaming.com", "Green Man Gaming", "https://www.greenmangaming.com/", { plays: "pc",
    list: { map: "https://www.greenmangaming.com/games/Sitemap.xml", only: /com\/games\//, sells: ["games"] },
  }),
  shop("gamesplanet.com", "Gamesplanet", "https://fr.gamesplanet.com/", { plays: "pc", dropQuery: true,
    list: { map: "https://fr.gamesplanet.com/sitemap_fr.gamesplanet.com.xml", only: /\/game\/[^/]+$/, sells: ["games"] },
  }),
  shop("allyouplay.com", "Allyouplay", "https://allyouplay.com/", { plays: "pc",
    list: { map: "https://allyouplay.com/sitemap.xml", files: /products/, sells: ["games"] },
  }),
  shop("loaded.com", "Loaded (CDKeys)", "https://www.loaded.com/pt_pt/", {
    list: { map: "https://www.loaded.com/pub/media/google_sitemap_pt_products.xml", sells: ["games"] },
  }),
  shop("instant-gaming.com", "Instant Gaming", "https://www.instant-gaming.com/pt/", { reader: "microdata", dropQuery: true,
    list: { map: "https://www.instant-gaming.com/sitemap_ig.xml", files: /products_pt/, sells: ["games"] },
  }),
  shop("eneba.com", "Eneba", "https://www.eneba.com/pt/", { dropQuery: true, resale: true,
    list: { map: "https://www.eneba.com/pt/sitemap.xml", files: /pt\/sitemap\/products/, sells: ["games"] },
  }),
  shop("allkeyshop.com", "Allkeyshop", "https://www.allkeyshop.com/blog/", { plays: "pc", resale: true }), // compares many sellers
  shop("kinguin.net", "Kinguin", "https://www.kinguin.net/pt/", { dropQuery: true, resale: true }),
  shop("gamivo.com", "Gamivo", "https://www.gamivo.com/pt/", { dropQuery: true, resale: true }),
  shop("driffle.com", "Driffle", "https://driffle.com/", { dropQuery: true, resale: true }),
  shop("k4g.com", "K4G", "https://k4g.com/", { visitOnly: true, dropQuery: true, resale: true }),
  shop("fanatical.com", "Fanatical", "https://www.fanatical.com/en/", { plays: "pc", visitOnly: true, dropQuery: true }),
  shop("pressstart.pt", "Press Start", "https://www.pressstart.pt/pt/", {
    list: { map: "https://www.pressstart.pt/1_pt_0_sitemap.xml", only: /\/pt\/[^/]+\/.+\.html$/, sells: ["games"] },
  }),
  shop("xtralife.com", "xtralife", "https://www.xtralife.com/", { fullTitle: true, // the platform is only there
    list: { map: "https://static.xtralife.com/sitemap.xml", files: /sitemapproducts/, sells: ["games"] },
  }),
  shop("game.es", "GAME (Espanha)", "https://www.game.es/", {
    list: { map: "https://www.game.es/sitemap/sitemap_productos.xml", sells: ["games"] },
  }),
  shop("webuy.com", "CeX", "https://pt.webuy.com/", { visitOnly: true, keepQuery: "id", resale: true }),
];
