import { shopsOf } from "./build.js";

// Pokémon and other trading cards.

const shop = shopsOf("cards");

export default [
  shop("biridama.pt", "Biridama", "https://www.biridama.pt/collections/all-pokemon", {
    list: { map: "https://www.biridama.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["cards"] },
  }),
  shop("geekvortex.pt", "GeekVortex", "https://geekvortex.pt/collections/pokemon", {
    list: { map: "https://geekvortex.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["cards"] },
  }),
  shop("neolenda.pt", "NeoLenda", "https://neolenda.pt/cartas-pokemon", {
    list: { map: "https://neolenda.pt/sitemap.xml", only: /pt\/produtos\//, sells: ["cards"] },
  }),
  shop("tcgpokestop.com", "PokeStop TCG", "https://tcgpokestop.com/", {
    list: { map: "https://tcgpokestop.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["cards"] },
  }),
  shop("weatherlightgames.pt", "Weatherlight", "https://www.weatherlightgames.pt/page/pokemon-tcg", {
    list: { map: "https://www.weatherlightgames.pt/sitemap.xml", files: /products/, only: /pt\/product\//, sells: ["cards"] },
  }),
  shop("mypopmania.pt", "My Pop Mania", "https://www.mypopmania.pt/pt/produtos/trading-card-game/pokemon", {
    list: { map: "https://www.mypopmania.pt/sitemap.xml", files: /products/, only: /\/products\//, sells: ["cards", "toys"] },
  }),
  shop("papelinho.pt", "Papelinho", "https://papelinho.pt/marca/pokemon-tcg", {
    list: { map: "https://papelinho.pt/1_index_sitemap.xml", sells: ["cards", "lego", "toys"] },
  }),
  shop("centroxogo.pt", "Centroxogo", "https://www.centroxogo.pt/brinquedos-personagem/pokemon/cartas-tcg-pokemon.html", {
    list: { map: "https://www.centroxogo.pt/sitemappt.xml", only: /pt\/[^/]+\.html$/, sells: ["cards", "lego", "toys"] },
  }),
  shop("stockpath.io", "StockPath", "https://stockpath.io/c/pokemon", {
    list: { map: "https://stockpath.io/sitemap.xml", only: /\/p\//, sells: ["cards"] },
  }),
  // Their lists have many small files, so they go last.
  shop("pokeboxstore.pt", "PokeBox Store", "https://pokeboxstore.pt/", {
    list: { map: "https://pokeboxstore.pt/sitemap_index.xml", files: /product-sitemap/, only: /\/produto\//, sells: ["cards"] },
  }),
  shop("diver.pt", "Diver", "https://diver.pt/pt/17-pokemon", {
    list: { map: "https://diver.pt/pt/module/ets_seo/sitemap", files: /\/pt\/.*product/, only: /\/pt\/.+\/\d+-/, sells: ["cards"] },
  }),
  shop("versusgamecenter.pt", "Versus Gamecenter", "https://versusgamecenter.pt/", {
    list: { map: "https://versusgamecenter.pt/sitemap.xml", files: /pt\/sitemap_products/, sells: ["cards", "toys"] },
  }),
  shop("templarsarena.com", "Templar's Arena", "https://templarsarena.com/", {
    list: { map: "https://templarsarena.com/sitemap.xml", files: /com\/sitemap_products/, sells: ["cards", "toys"] },
  }),
];
