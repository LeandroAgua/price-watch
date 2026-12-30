import { shopsOf } from "./build.js";

// Houses and apartments, to buy or rent.

const shop = shopsOf("homes");
const homeSite = (domain, name, home, ad, more) => shop(domain, name, home, { ad, ...more });

export default [
  homeSite("imovirtual.com", "Imovirtual", "https://www.imovirtual.com/", /\/anuncio\/./),
  homeSite("casa.sapo.pt", "Casa SAPO", "https://casa.sapo.pt/", /-[\da-f]{8}-[\da-f-]{27}\.html$/, { visitOnly: true }),
  homeSite("supercasa.pt", "Supercasa", "https://supercasa.pt/", /\/i\d+\/?$/),
  homeSite("remax.pt", "RE/MAX", "https://remax.pt/pt", /\/\d{6,}-\d+\/?$/, { fullTitle: true }),
  homeSite("era.pt", "ERA", "https://www.era.pt/", /-\d{6,}\/?$/),
  homeSite("kwportugal.pt", "KW", "https://www.kwportugal.pt/pt/imoveis", /^\/\w\w\/[^/]+\/.+\/\d+\/[^/]*\d\/?$/),
  homeSite("iadportugal.pt", "iad", "https://www.iadportugal.pt/", /^\/anuncio\/.+\/r\d+\/?$/, { reader: "iad" }),
  homeSite("decisoesesolucoes.com", "Decisões e Soluções", "https://www.decisoesesolucoes.com/", /^\/\w\w\/imoveis\/.+_\d+\/?$/, { fullTitle: true }),
  homeSite("casayes.pt", "Casa Yes", "https://casayes.pt/pt", /^\/\w\w\/imovel\/.+\/\w+\/?$/),
  homeSite("homelusa.pt", "Homelusa", "https://www.homelusa.pt/", /\/imovel\/.+\/\d+\/?$/),
  homeSite("portadafrente.com", "Porta da Frente", "https://www.portadafrente.com/pt", /-a0[\da-z]{10,}\/?$/i),
  homeSite("comprarcasa.pt", "ComprarCasa", "https://comprarcasa.pt/", /^\/imovel\/./, { reader: "microdata", keepQuery: "id" }),
  homeSite("uniplaces.com", "Uniplaces", "https://www.uniplaces.com/pt", /\/accommodation\/[^/]+\/\d+\/?$/),
  homeSite("spotahome.com", "Spotahome", "https://www.spotahome.com/pt", /\/for-rent:[^/]+\/\d+\/?$/),
];
