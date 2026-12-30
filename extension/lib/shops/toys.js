import { EVERYDAY, shopsOf } from "./build.js";

// LEGO and toys, and the big shops that sell them with everything else.

const shop = shopsOf("lego");

export default [
  shop("lego.com", "LEGO", "https://www.lego.com/pt-pt", {
    list: { map: "https://www.lego.com/productPage-sitemap.xml", files: /-pt-PT/, sells: ["lego"] },
  }),
  shop("continente.pt", "Continente", "https://www.continente.pt/brinquedos-e-jogos/lego/", { dropQuery: true,
    list: { map: "https://www.continente.pt/sitemap_index.xml", files: /product/, only: /\/produto\//, sells: ["lego", "cards", "games", "books", ...EVERYDAY] },
  }),
  shop("elcorteingles.pt", "El Corte Inglés", "https://www.elcorteingles.pt/brinquedos/lego/", { dropQuery: true,
    list: { map: "https://www.elcorteingles.pt/sgfm/statics-front/front-msh3-eci-pt/contents/sitemap/sitemap.xml.gz", files: /\/(brinquedos|casa_e_decoracao|desporto|electrodomesticos|gaming|livros|moda_\w+|papelaria|perfumaria\w*|puericultura|sneaker_room|tecnologia|universo_geek)_products/, sells: ["lego", "cards", "games", "books", "clothes", ...EVERYDAY] },
  }),
  shop("auchan.pt", "Auchan", "https://www.auchan.pt/", {
    list: { map: "https://www.auchan.pt/sitemap_index.xml", files: /product/, sells: ["lego", "cards", "games", "books", ...EVERYDAY] },
  }),
  shop("pcdiga.com", "PCDIGA", "https://www.pcdiga.com/loja-lego", {
    list: { map: "https://www.pcdiga.com/sitemap/sitemap.xml", sells: ["lego", "cards", "tech"] },
  }),
  shop("gstuds.pt", "G Studs", "https://gstuds.pt/", {
    list: { map: "https://gstuds.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["lego"] },
  }),
  shop("toysrus.pt", "Toys R Us", "https://www.toysrus.pt/", {
    reader: "microdata",
    list: { map: "https://www.toysrus.pt/sitemap.xml", files: /\/Product-pt/, only: /\/p\//, sells: ["lego", "cards", "toys"] },
  }),
  shop("playmobil.com", "Playmobil", "https://www.playmobil.com/pt-pt/", {
    list: { map: "https://www.playmobil.com/pt-pt/sitemap_index.xml", files: /name=products/, sells: ["toys"], brand: /playmobil/i },
  }),
  shop("eurekakids.pt", "Eurekakids", "https://www.eurekakids.pt/", {
    list: { map: "https://www.eurekakids.pt/sitemap.xml", files: /_pt_pt_products/, only: /pt\/[^/]+$/, sells: ["toys"] },
  }),
  shop("chicco.pt", "Chicco", "https://www.chicco.pt/", {
    list: { map: "https://www.chicco.pt/sitemap_index.xml", files: /product/, sells: ["toys"], brand: /chicco/i },
  }),
  shop("philibertnet.com", "Philibert", "https://www.philibertnet.com/en/", {
    list: { map: "https://www.philibertnet.com/sitemaps/sitemap_1.xml", files: /\/product_/, only: /com\/en\//, sells: ["cards", "toys"] },
  }),
];
