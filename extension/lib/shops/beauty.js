import { shopsOf } from "./build.js";

// Perfume, make-up and pharmacies.

const shop = shopsOf("beauty");

export default [
  shop("notino.pt", "Notino", "https://www.notino.pt/", {
    list: { map: "https://www.notino.pt/sitemap.xml", files: /sitemap_detail_(?!reviews)/, sells: ["beauty"] },
  }),
  shop("perfumesecompanhia.pt", "Perfumes & Companhia", "https://www.perfumesecompanhia.pt/", {
    list: { map: "https://www.perfumesecompanhia.pt/sitemap_index.xml", files: /-product/, sells: ["beauty"] },
  }),
  shop("druni.pt", "Druni", "https://www.druni.pt/", {
    list: { map: "https://www.druni.pt/media/sitemap/sitemap_pt.xml", sells: ["beauty"] },
  }),
  shop("wells.pt", "Wells", "https://wells.pt/", {
    list: { map: "https://wells.pt/sitemap_index.xml", files: /product/, sells: ["beauty"] },
  }),
  shop("douglas.pt", "Douglas", "https://www.douglas.pt/", { reader: "microdata", // it has the barcode only there
    list: { map: "https://www.douglas.pt/sitemap.xml", files: /products/, sells: ["beauty"] },
  }),
  shop("primor.eu", "Primor", "https://pt.primor.eu/pt_pt/", {
    list: { map: "https://pt.primor.eu/media/sitemap_pt_product_product.xml", sells: ["beauty"] },
  }),
  shop("atida.com", "Atida", "https://www.atida.com/pt-pt/", {
    list: { map: "https://www.atida.com/media/sitemap/pt/sitemap-products.xml", sells: ["beauty"] },
  }),
  // Its pages always say "out of stock" to automatic checks.
  shop("kikocosmetics.com", "KIKO Milano", "https://www.kikocosmetics.com/pt-pt/", { stock: false,
    list: { map: "https://www.kikocosmetics.com/pt-pt/sitemap.xml", only: /\/p\//, sells: ["beauty"], brand: /kiko/i },
  }),
  shop("rituals.com", "Rituals", "https://www.rituals.com/pt-pt/home", {
    list: { map: "https://www.rituals.com/pt-pt/sitemap-pt-pt.xml", only: /-\d{6,}\.html$/, sells: ["beauty"], brand: /rituals/i },
  }),
  shop("sephora.pt", "Sephora", "https://www.sephora.pt/", { reader: "microdata" }),
  shop("sweetcare.pt", "SweetCare", "https://www.sweetcare.pt/", {
    list: { map: "https://www.sweetcare.pt/PT-sitemap.xml", sells: ["beauty"] },
  }),
  shop("skin.pt", "Skin.pt", "https://skin.pt/", {
    list: { map: "https://skin.pt/sitemap.xml", files: /product/, sells: ["beauty"] },
  }),
  shop("perfumesclub.pt", "Perfume's Club", "https://www.perfumesclub.pt/", {
    list: { map: "https://www.perfumesclub.pt/sitemap.xml", files: /sitemap-[A-Z]+\.xml/, only: /\/p_\d+/, sells: ["beauty"] },
  }),
  shop("maquibeauty.pt", "Maquibeauty", "https://www.maquibeauty.pt/", {
    list: { map: "https://www.maquibeauty.pt/sitemapindex_pt.xml", files: /sitemapproducts_pt/, sells: ["beauty"] },
  }),
  shop("yves-rocher.pt", "Yves Rocher", "https://www.yves-rocher.pt/", {
    list: { map: "https://www.yves-rocher.pt/sitemap.xml", only: /pt\/([^/]+\/){3}/, sells: ["beauty"], brand: /yves ?rocher/i },
  }),
  shop("farmaciasportuguesas.pt", "Farmácias Portuguesas", "https://www.farmaciasportuguesas.pt/", {
    reader: "microdata",
    list: { map: "https://www.farmaciasportuguesas.pt/sitemap.xml", only: /-\d{7}\.html$/, sells: ["beauty"] },
  }),
];
