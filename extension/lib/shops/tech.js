import { EVERYDAY, shopsOf } from "./build.js";

// Computers, phones and appliances.

// PcComponentes has a file for each of its 435 types of product. These are the ones people follow.
const PC_TYPES = new RegExp(`/sitemap-(${"motherboards processadores placas-graficas memorias-ram discos-rigidos fontes-de-alimentacao torres-atx coolers-cpu refrigeracao-liquida monitores impressoras ratos teclados tapetes-de-rato auriculares-auscultadores-headsets colunas-de-som colunas-e-barras-de-som webcam microfones gamepads volantes cadeiras mesas-gaming routers wifi-mesh hubs-switchs camaras-ip memorias-usb-pendrive cartoes-microsd-microsdhc portateis desktops-pcs mini-pcs computadores-all-in-one tablets livros-electronicos-e-books smartphone-telemovel telemoveis-basicos smartwatch pulseiras-de-atividade televisoes projetores home-cinema android-smart-tv consolas-ps5 jogos-ps5 comandos-ps5 consolas-xbox-series-x-s comandos-xbox-series-x-s consolas-nintendo-switch jogos-nintendo-switch comandos-nintendo-switch drones cameras-mirrorless cameras-reflex camara-desportiva objetivas impressoras-3d trotinetes aspiradores robots-aspiradores maquinas-de-cafe robots-cozinha fritadeiras fornos-e-microondas fornos frigorificos maquinas-de-lavar-roupa maquinas-de-secar-roupa maquinas-de-lavar-loica placas-de-cozinha ferros-de-engomar-e-caldeira ar-condicionado aquecedores escovas-de-dentes-eletricas maquinas-de-barbear".replaceAll(" ", "|")})-pt\\.xml`);

const shop = shopsOf("tech");

export default [
  shop("worten.pt", "Worten", "https://www.worten.pt/"),
  // It refuses automatic checks (see visit.js), and the product id is in the path.
  shop("fnac.pt", "Fnac", "https://www.fnac.pt/", { visitOnly: true, dropQuery: true }),
  shop("darty.pt", "Darty", "https://darty.pt/", {
    list: { map: "https://darty.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["tech"] },
  }),
  shop("globaldata.pt", "Globaldata", "https://www.globaldata.pt/", {
    list: { map: "https://www.globaldata.pt/sitemap_index.xml", files: /product/, sells: ["tech"] },
  }),
  shop("novoatalho.pt", "Novo Atalho", "https://www.novoatalho.pt/", {
    list: { map: "https://www.novoatalho.pt/sitemap.xml", sells: ["tech"] },
  }),
  shop("chip7.pt", "Chip7", "https://chip7.pt/", {
    list: { map: "https://chip7.pt/sitemap.xml", files: /products/, sells: ["tech"] },
  }),
  shop("radiopopular.pt", "Rádio Popular", "https://www.radiopopular.pt/", {
    reader: "microdata",
    list: { map: "https://s3-0-prd.radiopopular.pt/lojae26-files/sitemaps/sitemap.xml", files: /produtos/, sells: [...EVERYDAY] },
  }),
  shop("pccomponentes.pt", "PcComponentes", "https://www.pccomponentes.pt/", {
    list: { map: "https://www.pccomponentes.pt/sitemap/sitemap_articles.xml", files: PC_TYPES, sells: ["tech", "home"] },
  }),
  shop("euronics.pt", "Euronics", "https://www.euronics.pt/pt/", {
    list: { map: "https://www.euronics.pt/sitemap.xml", files: /products_pt/, sells: ["tech", "home"] },
  }),
  shop("mauser.pt", "Mauser", "https://mauser.pt/", {
    list: { map: "https://mauser.pt/sitemap.xml", files: /\/products/, sells: ["tech"] },
  }),
  shop("pcbem.pt", "PCBEM", "https://www.pcbem.pt/", {
    list: { map: "https://www.pcbem.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/loja\/./, sells: ["tech"] },
  }),
  shop("clickfiel.pt", "Clickfiel", "https://www.clickfiel.pt/", {
    list: { map: "https://www.clickfiel.pt/sitemap.xml", only: /pt\/([^/]+\/){3}/, sells: ["tech"] },
  }),
  shop("aquario.pt", "Aquário", "https://www.aquario.pt/"),
  shop("iservices.pt", "iServices", "https://iservices.pt/", {
    list: { map: "https://iservices.pt/sitemap.xml", files: /online-products/, only: /\/produto\//, sells: ["tech"] },
  }),
  shop("refurbed.pt", "Refurbed (recondicionados)", "https://www.refurbed.pt/", { resale: true }),
  shop("backmarket.pt", "Back Market (recondicionados)", "https://www.backmarket.pt/pt-pt", { resale: true }),
  shop("dyson.pt", "Dyson", "https://www.dyson.pt/", {
    list: { map: "https://www.dyson.pt/sitemapindex.xml", files: /\/product-/, sells: ["tech"], brand: /dyson/i },
  }),
];
