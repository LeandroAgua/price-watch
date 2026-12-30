import { shopsOf } from "./build.js";

// Types with only a few shops each.

const pets = shopsOf("pets");
const jewels = shopsOf("jewels");
const music = shopsOf("music");
const drinks = shopsOf("drinks");
const other = shopsOf("other");

export default [
  pets("tiendanimal.pt", "Tiendanimal", "https://www.tiendanimal.pt/", {
    list: { map: "https://www.tiendanimal.pt/sitemap_index.xml", files: /sitemap-products_\d/, sells: ["pets"] },
  }),
  pets("zooplus.pt", "Zooplus", "https://www.zooplus.pt/"),
  pets("kiwoko.pt", "Kiwoko", "https://www.kiwoko.pt/", {
    list: { map: "https://www.kiwoko.pt/sitemap_index.xml", files: /sitemap-products_\d/, sells: ["pets"] },
  }),
  // Its standard data has the price without VAT.
  pets("goldpet.pt", "Goldpet", "https://goldpet.pt/", { reader: "meta",
    list: { map: "https://goldpet.pt/st_1_index_sitemap.xml", files: /_pt_/, only: /\/\d+-.*\.html$/, sells: ["pets"] },
  }),
  pets("miscota.pt", "Miscota", "https://www.miscota.pt/", {
    reader: "microdata",
    list: { map: "https://www.miscota.pt/xmls/sitemap.xml", files: /sitemap_products/, sells: ["pets"] },
  }),
  pets("petoutlet.pt", "Pet Outlet", "https://petoutlet.pt/", {
    list: { map: "https://petoutlet.pt/sitemap.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["pets"] },
  }),
  jewels("pandora.net", "Pandora", "https://pt.pandora.net/", {
    list: { map: "https://pt.pandora.net/ie/sitemap_index.xml", files: /product/, only: /net\/pt\//, sells: ["jewels"], brand: /pandora/i },
  }),
  jewels("swarovski.com", "Swarovski", "https://www.swarovski.com/pt-PT/", {
    list: { map: "https://www.swarovski.com/pt-PT/sitemap-product.xml", sells: ["jewels"], brand: /swarovski/i },
  }),
  jewels("tous.com", "Tous", "https://www.tous.com/pt-pt/", {
    list: { map: "https://www.tous.com/pt-pt/sitemap_index.xml", files: /product/, sells: ["jewels"], brand: /tous/i },
  }),
  jewels("portugaljewels.com", "Portugal Jewels", "https://www.portugaljewels.com/", {
    list: { map: "https://www.portugaljewels.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["jewels"], brand: /portugal jewels/i },
  }),
  jewels("boutiquedosrelogios.pt", "Boutique dos Relógios", "https://boutiquedosrelogios.pt/pt/", {
    list: { map: "https://boutiquedosrelogios.pt/repository/sitemaps/bdr_sitemap_pt_index.xml", files: /products\.xml/, sells: ["jewels"] },
  }),
  jewels("multiopticas.pt", "MultiOpticas", "https://www.multiopticas.pt/", {
    list: { map: "https://www.multiopticas.pt/sitemap.xml", only: /\/\d{12,}$/, sells: ["jewels"] },
  }),
  jewels("alensa.pt", "Alensa", "https://www.alensa.pt/", {
    list: { map: "https://www.alensa.pt/export/sitemap/", sells: ["jewels"] },
  }),
  music("salaomusical.com", "Salão Musical", "https://www.salaomusical.com/pt/", {
    list: { map: "https://www.salaomusical.com/1_index_sitemap.xml", files: /_pt_/, only: /\/\d+-[^/]+\.html$/, sells: ["music"] },
  }),
  music("egitana.pt", "Egitana", "https://www.egitana.pt/", {
    reader: "microdata",
    list: { map: "https://www.egitana.pt/sitemaps/pt/sitemap.xml", files: /products_/, sells: ["music"] },
  }),
  music("ludimusic.com", "Ludimusic", "https://www.ludimusic.com/"),
  drinks("garrafeiranacional.com", "Garrafeira Nacional", "https://www.garrafeiranacional.com/", {
    list: { map: "https://www.garrafeiranacional.com/sitemap.xml", only: /com\/[^/]+\.html$/, sells: ["drinks"] },
  }),
  drinks("garrafeirasoares.pt", "Garrafeira Soares", "https://www.garrafeirasoares.pt/pt/", {
    list: { map: "https://www.garrafeirasoares.pt/sitemap.xml", files: /products_pt/, sells: ["drinks"] },
  }),
  drinks("portugalvineyards.com", "Portugal Vineyards", "https://www.portugalvineyards.com/pt/", {
    list: { map: "https://www.portugalvineyards.com/1_index_sitemap.xml", files: /_pt_/, only: /\/\d+-[^/]+\.html$/, sells: ["drinks"] },
  }),
  other("staples.pt", "Staples", "https://www.staples.pt/"),
];
