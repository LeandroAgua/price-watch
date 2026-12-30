import { shopsOf } from "./build.js";

// Clothes and shoes.

const shop = shopsOf("clothes");

export default [
  shop("aboutyou.pt", "About You", "https://www.aboutyou.pt/", {
    list: { map: "https://www.aboutyou.pt/sitemap/pt/sitemap-index.xml", files: /sitemap-product-/, sells: ["clothes"] },
  }),
  shop("nike.com", "Nike", "https://www.nike.com/pt/", {
    list: { map: "https://www.nike.com/sitemap-v2-pdp-index.xml", files: /pdp-pt-pt/, sells: ["clothes"], brand: /nike|jordan/i },
  }),
  shop("jdsports.pt", "JD Sports", "https://www.jdsports.pt/", {
    list: { map: "https://www.jdsports.pt/sitemaps/index-sitemap.xml", files: /product/, sells: ["clothes"] },
  }),
  shop("footlocker.pt", "Foot Locker", "https://www.footlocker.pt/", {
    list: { map: "https://www.footlocker.pt/sitemap.xml", files: /products-sitemap/, sells: ["clothes"] },
  }),
  shop("decathlon.pt", "Decathlon", "https://www.decathlon.pt/", {
    list: { map: "https://www.decathlon.pt/decathlon-products-index.xml", sells: ["clothes", "sport"] },
  }),
  shop("sprintersports.com", "Sprinter (Sport Zone)", "https://www.sprintersports.com/pt", {
    list: { map: "https://www.sprintersports.com/sitemap.xml", files: /sitemap\/products\//, page: (url) => url.replace(/\.com\/(?!pt\/)/, ".com/pt/"), sells: ["clothes"] },
  }),
  shop("underarmour.pt", "Under Armour", "https://www.underarmour.pt/pt-pt/", {
    list: { map: "https://www.underarmour.pt/sitemap_index.xml", files: /products__pt-pt/, sells: ["clothes"], brand: /under ?armour/i },
  }),
  shop("salsajeans.com", "Salsa", "https://www.salsajeans.com/pt/", {
    list: { map: "https://www.salsajeans.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /salsa/i },
  }),
  shop("tiffosi.com", "Tiffosi", "https://www.tiffosi.com/pt/", {
    list: { map: "https://www.tiffosi.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /tiffosi/i },
  }),
  shop("mo-online.com", "MO", "https://mo-online.com/pt/", {
    list: { map: "https://mo-online.com/pt/sitemap_index.xml", files: /product/, only: /\/pt\//, sells: ["clothes"], brand: /^mo\b/i },
  }),
  shop("zippyonline.com", "Zippy", "https://zippyonline.com/pt", {
    list: { map: "https://zippyonline.com/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["clothes"], brand: /zippy|^zy\b/i },
  }),
  shop("parfois.com", "Parfois", "https://www.parfois.com/pt/pt/", {
    list: { map: "https://www.parfois.com/pt/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /parfois/i },
  }),
  shop("gant.pt", "Gant", "https://www.gant.pt/", {
    list: { map: "https://www.gant.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /gant/i },
  }),
  shop("sacoorbrothers.com", "Sacoor Brothers", "https://pt.sacoorbrothers.com/", {
    list: { map: "https://pt.sacoorbrothers.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["clothes"], brand: /sacoor/i },
  }),
  shop("quebramar.com", "Quebramar", "https://quebramar.com/", {
    list: { map: "https://quebramar.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["clothes"], brand: /quebramar/i },
  }),
  shop("lojadasmeias.pt", "Loja das Meias", "https://www.lojadasmeias.pt/", {
    list: { map: "https://www.lojadasmeias.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["clothes"] },
  }),
  shop("womensecret.com", "Women'secret", "https://womensecret.com/pt/pt/", {
    list: { map: "https://womensecret.com/on/demandware.store/Sites-WS-Site/pt_PT/SiteMapCustom-Google?name=sitemap_0-index.xml", files: /Products/, only: /\/pt\/pt\/.*\d{6,}\.html/, sells: ["clothes"] },
  }),
  shop("myspringfield.com", "Springfield", "https://myspringfield.com/pt/pt/", {
    list: { map: "https://myspringfield.com/on/demandware.store/Sites-SPF-Site/pt_PT/SiteMapCustom-Google?name=sitemap_0-index.xml", files: /Products/, only: /\/pt\/pt\/.*\d{5,}\.html/, sells: ["clothes"] },
  }),
  shop("cortefiel.com", "Cortefiel", "https://cortefiel.com/pt/pt/", {
    list: { map: "https://cortefiel.com/on/demandware.store/Sites-CTF-Site/pt_PT/SiteMapCustom-Google?name=sitemap_0-index.xml", files: /Products/, only: /\/pt\/pt\/.*\d{5,}\.html/, sells: ["clothes"] },
  }),
  shop("puma.com", "Puma", "https://eu.puma.com/pt/en/home", { keepQuery: "swatch",
    list: { map: "https://eu.puma.com/sitemaps/urls/pt/sitemap_index.xml", only: /\/pt\/en\/pd\//, sells: ["clothes"], brand: /puma/i },
  }),
  shop("skechers.pt", "Skechers", "https://www.skechers.pt/", {
    list: { map: "https://www.skechers.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /skechers/i },
  }),
  shop("timberland.com", "Timberland", "https://www.timberland.com/pt-pt", {
    currency: "EUR",
    list: { map: "https://www.timberland.com/sitemaps/commerce/commerce-pt-pt.xml", only: /TB\w+$/, sells: ["clothes"], brand: /timberland/i },
  }),
  shop("lacoste.com", "Lacoste", "https://www.lacoste.com/pt/", {
    list: { map: "https://www.lacoste.com/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /lacoste/i },
  }),
  shop("tommy.com", "Tommy Hilfiger", "https://pt.tommy.com/", {
    list: { map: "https://pt.tommy.com/sitemap.xml", files: /Product/, sells: ["clothes"], brand: /tommy/i },
  }),
  shop("calvinklein.pt", "Calvin Klein", "https://www.calvinklein.pt/", {
    list: { map: "https://www.calvinklein.pt/sitemap.xml", files: /Product/, sells: ["clothes"], brand: /calvin ?klein/i },
  }),
  shop("guess.com", "Guess", "https://www.guess.com/pt-pt/guess", {
    list: { map: "https://www.guess.com/sitemap_index.xml", files: /products_pt-pt/, sells: ["clothes"], brand: /guess|marciano/i },
  }),
  shop("pepejeans.com", "Pepe Jeans", "https://www.pepejeans.com/pt/pt_pt/", {
    list: { map: "https://www.pepejeans.com/pt/pt_pt/sitemap_index.xml", files: /product/, only: /pt_pt\/pd\//, sells: ["clothes"], brand: /pepe jeans/i },
  }),
  shop("desigual.com", "Desigual", "https://www.desigual.com/pt_PT/", {
    reader: "microdata",
    list: { map: "https://www.desigual.com/pt_PT/sitemap_index.xml", files: /product_pt_PT/, sells: ["clothes"], brand: /desigual/i },
  }),
  shop("lanidor.com", "Lanidor", "https://www.lanidor.com/pt/", {
    list: { map: "https://www.lanidor.com/sitemap.xml", only: /\/pt\/.*\/prd\//, sells: ["clothes"] },
  }),
  shop("calzedonia.com", "Calzedonia", "https://www.calzedonia.com/pt/", {
    list: { map: "https://www.calzedonia.com/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /calzedonia/i },
  }),
  shop("intimissimi.com", "Intimissimi", "https://www.intimissimi.com/pt/", {
    list: { map: "https://www.intimissimi.com/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /intimissimi/i },
  }),
  // `keepQuery` is the part of the address that sets the colour: another colour can have another price.
  shop("zara.com", "Zara", "https://www.zara.com/pt/", { visitOnly: true, keepQuery: "v1" }),
  shop("pullandbear.com", "Pull&Bear", "https://www.pullandbear.com/pt/", { visitOnly: true, dropQuery: true }),
  shop("massimodutti.com", "Massimo Dutti", "https://www.massimodutti.com/pt/", { visitOnly: true, keepQuery: "pelement" }),
  shop("bershka.com", "Bershka", "https://www.bershka.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("stradivarius.com", "Stradivarius", "https://www.stradivarius.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("oysho.com", "Oysho", "https://www.oysho.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("lefties.com", "Lefties", "https://www.lefties.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("hm.com", "H&M", "https://www2.hm.com/pt_pt/index.html", { visitOnly: true, dropQuery: true }),
  shop("uniqlo.com", "Uniqlo", "https://www.uniqlo.com/eu-pt/en/", { visitOnly: true, keepQuery: "colorDisplayCode" }),
  shop("zalando.pt", "Zalando", "https://www.zalando.pt/", { visitOnly: true, dropQuery: true }),
  shop("adidas.pt", "Adidas", "https://www.adidas.pt/", { visitOnly: true, dropQuery: true }),
  shop("kiabi.pt", "Kiabi", "https://www.kiabi.pt/", { visitOnly: true, dropQuery: true }),
  shop("jackjones.com", "Jack & Jones", "https://www.jackjones.com/pt-pt", {
    list: { map: "https://www.jackjones.com/feeds/pt-pt/sitemap_index.xml", files: /_products_/, only: /\/product\/(?!.*shop-the-look)/, sells: ["clothes"], brand: /jack ?& ?jones|jjxx/i },
  }),
  shop("thenorthface.com", "The North Face", "https://www.thenorthface.com/pt-pt", {
    currency: "EUR",
    list: { map: "https://www.thenorthface.com/sitemaps/commerce/commerce-pt-pt.xml", only: /\/p\/.*NF0A\w+$/, sells: ["clothes"], brand: /north face/i },
  }),
  shop("reebok.eu", "Reebok", "https://www.reebok.eu/pt-pt", {
    list: { map: "https://www.reebok.eu/sitemap.xml", files: /\/pt-pt\/sitemap_products/, only: /\/products\//, sells: ["clothes"], brand: /reebok/i },
  }),
  shop("billabong.pt", "Billabong", "https://www.billabong.pt/", {
    list: { map: "https://www.billabong.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /billabong/i },
  }),
  shop("quiksilver.pt", "Quiksilver", "https://www.quiksilver.pt/", {
    list: { map: "https://www.quiksilver.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /quiksilver/i },
  }),
  shop("roxy.pt", "Roxy", "https://www.roxy.pt/", {
    list: { map: "https://www.roxy.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /roxy/i },
  }),
  shop("lionofporches.com", "Lion of Porches", "https://www.lionofporches.com/pt/", {
    list: { map: "https://www.lionofporches.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /lion of porches/i },
  }),
  shop("decenio.com", "Decénio", "https://www.decenio.com/pt/", {
    list: { map: "https://www.decenio.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /dec[eé]nio/i },
  }),
  shop("bimbaylola.com", "Bimba y Lola", "https://www.bimbaylola.com/pt_pt/", {
    list: { map: "https://www.bimbaylola.com/pt_pt/sitemap_index.xml", only: /\/pt_pt\/.+\.html$/, sells: ["clothes"], brand: /bimba/i },
  }),
  shop("mayoral.com", "Mayoral", "https://www.mayoral.com/pt/pt/", {
    list: { map: "https://www.mayoral.com/pt/pt/sitemap-pt-pt-products.xml.gz", sells: ["clothes"], brand: /mayoral/i },
  }),
  shop("benetton.com", "Benetton", "https://benetton.com/", {
    list: { map: "https://benetton.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["clothes"], brand: /benetton/i },
  }),
  shop("seaside.pt", "Seaside", "https://seaside.pt/", {
    list: { map: "https://seaside.pt/sitemap.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["clothes"] },
  }),
  shop("aldoshoes.pt", "Aldo", "https://aldoshoes.pt/pt/", {
    list: { map: "https://aldoshoes.pt/sitemap.xml", files: /m=products&lang=pt/, only: /\/pt\/produtos\//, sells: ["clothes"], brand: /aldo/i },
  }),
  shop("geox.com", "Geox", "https://www.geox.com/pt-PT/"),
  shop("camper.com", "Camper", "https://www.camper.com/pt_PT", {
    list: { map: "https://www.camper.com/pt_PT/products.xml", sells: ["clothes"], brand: /camper/i },
  }),
  shop("crocs.eu", "Crocs", "https://www.crocs.eu/", {
    list: { map: "https://www.crocs.eu/sitemap.xml", only: /eu\/p\//, sells: ["clothes"], brand: /crocs/i },
  }),
  shop("drmartens.com", "Dr. Martens", "https://www.drmartens.com/eu/en_eu/", {
    list: { map: "https://www.drmartens.com/eu/en_eu/sitemap.xml", files: /products/, only: /\/p\/\d+/, sells: ["clothes"], brand: /martens/i },
  }),
  shop("snipes.com", "Snipes", "https://www.snipes.com/pt-pt", {
    list: { map: "https://www.snipes.com/pt-pt/pt-pt-sitemap-index.xml", files: /products/, sells: ["clothes"] },
  }),
];
