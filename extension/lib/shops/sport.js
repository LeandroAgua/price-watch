import { shopsOf } from "./build.js";

// Sports and supplements.

const shop = shopsOf("sport");

export default [
  shop("prozis.com", "Prozis", "https://www.prozis.com/pt/pt", {
    list: { map: "https://prozis.com/sitemap.xml", files: /\/pt\/pt\/sitemap_products/, sells: ["sport"], brand: /prozis/i },
  }),
  shop("myprotein.pt", "Myprotein", "https://www.myprotein.pt/", {
    list: { map: "https://www.myprotein.pt/sitemapindex-product.xml.gz", sells: ["sport"], brand: /myprotein|^mp\b/i },
  }),
  shop("tradeinn.com", "Tradeinn", "https://www.tradeinn.com/pt"),
  shop("deporvillage.pt", "Deporvillage", "https://www.deporvillage.pt/", {
    list: { map: "https://www.deporvillage.pt/sitemaps/pt_sitemap_index.xml", files: /pt_product_pages/, sells: ["sport", "clothes"] },
  }),
  shop("barrabes.com", "Barrabes", "https://www.barrabes.com/pt", {
    list: { map: "https://cdn.barrabes.com/sitemap/sitemap_b_index.xml", files: /PT_products/, sells: ["sport", "clothes"] },
  }),
  shop("futbolemotion.com", "Fútbol Emotion", "https://www.futbolemotion.com/pt", {
    list: { map: "https://www.futbolemotion.com/pt/sitemap.xml", files: /\/productos\//, only: /\/pt\/comprar\//, sells: ["sport", "clothes"] },
  }),
  shop("padelnuestro.com", "Padel Nuestro", "https://www.padelnuestro.com/pt/", {
    list: { map: "https://www.padelnuestro.com/pt/media/sitemap_pt_product.xml", sells: ["sport", "clothes"] },
  }),
  shop("bikezone.pt", "Bikezone", "https://bikezone.pt/", {
    list: { map: "https://bikezone.pt/1_index_sitemap.xml", only: /\/\d+-[^/]+\.html$/, sells: ["sport"] },
  }),
];
