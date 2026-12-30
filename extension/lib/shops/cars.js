import { shopsOf } from "./build.js";

// Used cars. Prices change more often there, so they are checked every 3 hours.

const shop = shopsOf("cars");
const carSite = (domain, name, home, ad, more) => shop(domain, name, home, { ad, intervalMinutes: 180, ...more });

export default [
  carSite("standvirtual.com", "Standvirtual", "https://www.standvirtual.com/carros", /\/anuncio\/./, {
    reader: "standvirtual",
    intervalMinutes: 60,
    activeHours: [8, 23], // local time, end not included
  }),
  carSite("olx.pt", "OLX", "https://www.olx.pt/carros-motos-e-barcos/carros/", /^\/(d\/)?anuncio\/./, { homes: "https://www.olx.pt/imoveis/", goods: "https://www.olx.pt/", resale: true }),
  carSite("custojusto.pt", "CustoJusto", "https://www.custojusto.pt/portugal/veiculos/carros-usados", /-\d{6,}\/?$/, { homes: "https://www.custojusto.pt/portugal/imobiliario", goods: "https://www.custojusto.pt/", resale: true, list: { map: "https://www.custojusto.pt/sitemap_index.xml", files: /cat=2020$/, sells: ["cars"] } }),
  carSite("piscapisca.pt", "Pisca Pisca", "https://www.piscapisca.pt/carros", /^\/carros\/usados\/[^/]+\/\w+\/?$/, { reader: "piscapisca" }),
  carSite("autouncle.pt", "AutoUncle", "https://www.autouncle.pt/pt/carros-usados", /^\/\w+\/d\/\d+/),
  carSite("auto.sapo.pt", "SAPO Auto", "https://auto.sapo.pt/carros-usados", /^\/carro-usado\/./, { reader: "sapo", list: { map: "https://auto.sapo.pt/sitemap/carros-usados", sells: ["cars"] } }),
  carSite("carmine.pt", "Carmine", "https://carmine.pt/carros-usados", /\/[\da-f]{8}-[\da-f-]{27}\/?$/, { list: { map: "https://carmine.pt/sitemap_pt_usedcar.xml", sells: ["cars"] } }),
  carSite("auto.pt", "Auto.pt", "https://www.auto.pt/carros-usados", /^\/carros-usados\/.+-id-\w+\/?$/, { list: { map: "https://www.auto.pt/sitemap/sitemap.xml", files: /sitemap_cars\./, sells: ["cars"] } }),
  carSite("auto.moto.pt", "Moto.pt Auto", "https://auto.moto.pt/carros-usados", /^\/carros\/.+\/\d+\/?$/, { list: { map: "https://auto.moto.pt/sitemap.xml", files: /carros\/usados_/, only: /pt\/carros\//, sells: ["cars"] } }),
  carSite("santogal.pt", "Santogal", "https://www.santogal.pt/", /^\/(?!pt\/)[^/]+\/[^/]+\/[^/]+\/?$/, { list: { map: "https://santogal.pt/sitemap.xml", only: /pt\/[^/]+\/[^/]+\/\d{6,}\/?$/, sells: ["cars"] } }),
  carSite("benecar.pt", "Benecar", "https://benecar.pt/", /^\/(carros|en\/cars)\/[^/]+\/.+-\d{5,}\/?$/, { list: { map: "https://benecar.pt/sitemap.xml", only: /pt\/carros\/[^/]+\/.+-\d{5,}$/, sells: ["cars"] } }),
];
