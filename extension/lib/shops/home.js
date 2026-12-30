import { shopsOf } from "./build.js";

// Furniture, decoration and DIY.

const shop = shopsOf("home");

export default [
  shop("conforama.pt", "Conforama", "https://www.conforama.pt/pt/", {
    list: { map: "https://api.conforama.pt/occ/v2/PTPEN/sitemap/pt", files: /Product-pt/, sells: ["home"] },
  }),
  shop("ikea.com", "IKEA", "https://www.ikea.com/pt/pt/", {
    list: { map: "https://www.ikea.com/sitemaps/sitemap.xml", files: /prod-pt-PT_/, sells: ["home"], brand: /ikea/i },
  }),
  shop("kavehome.com", "Kave Home", "https://kavehome.com/pt/pt", {
    list: { map: "https://kavehome.com/pt/pt/products-sitemap.xml", sells: ["home"], brand: /kave/i },
  }),
  shop("jysk.pt", "JYSK", "https://jysk.pt/", {
    list: { map: "https://jysk.pt/sitemap.xml", only: /pt\/([^/]+\/){3}[^/]+$/, sells: ["home"], brand: /jysk/i },
  }),
  shop("jom.pt", "JOM", "https://www.jom.pt/pt/", {
    list: { map: "https://www.jom.pt/sitemap.xml", files: /products_pt/, sells: ["home"] },
  }),
  shop("bricodepot.pt", "Brico Depôt", "https://www.bricodepot.pt/", {
    list: { map: "https://www.bricodepot.pt/media/sitemap/sitemap_ptn.xml", only: /-\d{8,}$/, sells: ["home"] },
  }),
  shop("zarahome.com", "Zara Home", "https://www.zarahome.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("leroymerlin.pt", "Leroy Merlin", "https://www.leroymerlin.pt/", { visitOnly: true, dropQuery: true }),
  shop("maxmat.pt", "Maxmat", "https://www.maxmat.pt/pt/", {
    list: { map: "https://www.maxmat.pt/sitemap.xml", files: /products_pt/, sells: ["home"] },
  }),
  shop("sklum.com", "Sklum", "https://www.sklum.com/pt/", {
    list: { map: "https://www.sklum.com/pt/img/core/skl/feed/sitemaps/index_sitemap_skl_pt.xml", files: /general/, only: /\/\d+-[^/]+$/, sells: ["home"], brand: /sklum/i },
  }),
  shop("westwing.pt", "Westwing", "https://www.westwing.pt/", {
    list: { map: "https://www.westwing.pt/sitemap.xml", files: /-products/, sells: ["home"] },
  }),
  shop("gatopreto.com", "Gato Preto", "https://gatopreto.com/", {
    list: { map: "https://gatopreto.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["home"], brand: /gato preto/i },
  }),
  shop("area.pt", "Area", "https://area.pt/", {
    list: { map: "https://area.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["home"] },
  }),
  shop("vidaxl.pt", "vidaXL", "https://www.vidaxl.pt/"),
  shop("lecreuset.pt", "Le Creuset", "https://www.lecreuset.pt/", {
    list: { map: "https://www.lecreuset.pt/sitemap_index.xml", files: /product/, sells: ["home"], brand: /creuset/i },
  }),
  shop("tefal.pt", "Tefal", "https://www.tefal.pt/", {
    list: { map: "https://www.tefal.pt/sitemap.xml", files: /Product-pt/, only: /\/p\//, sells: ["home"], brand: /tefal/i },
  }),
];
