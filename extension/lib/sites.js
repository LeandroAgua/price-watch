import { AppError } from "./i18n.js";

const GENERIC = { reader: "jsonld", intervalMinutes: 720 };
// What a shop with a bit of everything sells, besides what is named.
export const EVERYDAY = ["tech", "home", "beauty", "pets", "toys"];
const shop = (group, domain, name, home, more) => ({ ...GENERIC, domain, name, home, group, ...more });
// `ad` is what the address of a single car looks like, so a results page is never read as a car.
const carSite = (domain, name, home, ad, more) => ({ ...GENERIC, domain, name, home, ad, group: "cars", intervalMinutes: 180, ...more });
const homeSite = (domain, name, home, ad, more) => ({ ...GENERIC, domain, name, home, ad, group: "homes", ...more });

// Flights have no page of their own to read: see flights.js. Every check counts, so they are checked less often.
export const FLIGHTS = { domain: "ignav.com", name: "Ignav", home: "https://ignav.com/", group: "flights", intervalMinutes: 360 };
const FLIGHT_SEARCH = /^https:\/\/www\.google\.[a-z.]+\/travel\/flights/;

// PcComponentes has a file for each of its 435 types of product. These are the ones people follow.
const PC_TYPES = new RegExp(`/sitemap-(${"motherboards processadores placas-graficas memorias-ram discos-rigidos fontes-de-alimentacao torres-atx coolers-cpu refrigeracao-liquida monitores impressoras ratos teclados tapetes-de-rato auriculares-auscultadores-headsets colunas-de-som colunas-e-barras-de-som webcam microfones gamepads volantes cadeiras mesas-gaming routers wifi-mesh hubs-switchs camaras-ip memorias-usb-pendrive cartoes-microsd-microsdhc portateis desktops-pcs mini-pcs computadores-all-in-one tablets livros-electronicos-e-books smartphone-telemovel telemoveis-basicos smartwatch pulseiras-de-atividade televisoes projetores home-cinema android-smart-tv consolas-ps5 jogos-ps5 comandos-ps5 consolas-xbox-series-x-s comandos-xbox-series-x-s consolas-nintendo-switch jogos-nintendo-switch comandos-nintendo-switch drones cameras-mirrorless cameras-reflex camara-desportiva objetivas impressoras-3d trotinetes aspiradores robots-aspiradores maquinas-de-cafe robots-cozinha fritadeiras fornos-e-microondas fornos frigorificos maquinas-de-lavar-roupa maquinas-de-secar-roupa maquinas-de-lavar-loica placas-de-cozinha ferros-de-engomar-e-caldeira ar-condicionado aquecedores escovas-de-dentes-eletricas maquinas-de-barbear".replaceAll(" ", "|")})-pt\\.xml`);

const EBAY_AD = /^\/itm\/(?:[^/]+\/)?(\d+)\/?$/;

// The types of shop, in the order they are shown, and the name of each (i18n.js).
export const GROUPS = { cards: "typeCards", lego: "typeLego", games: "typeGames", books: "typeBooks", clothes: "typeClothes", cars: "typeCars", homes: "typeHomes", flights: "typeFlights", tech: "typeTech", beauty: "typeBeauty", home: "typeHome", sport: "typeSport", jewels: "typeJewels", music: "typeMusic", drinks: "typeDrinks", pets: "typePets", resale: "typeResale", other: "typeOther" };

// One entry per site. Shops that publish standard product data (JSON-LD) work
// without an entry: they use GENERIC. Add one only to change the defaults or
// to use a different reader (see readers.js). Every entry here is also listed in
// the extension as a place to search, under its `group`, and needs its address in
// manifest.json.
// `list` is the list of products the shop publishes for robots (see catalog.js):
// where it starts, which files and addresses matter, and what the shop sells (the
// kinds in match.js). `brand` is for shops that only sell their own, and `page`
// changes an address of the list into the one to read.
// `homes` is where a site that sells more than homes keeps them. With `asTold`,
// the ad does not always say it is a home, so the tab you added it in counts.
// `goods` is where a site of cars sells everything else. `resale` marks the sites where
// people or other shops sell, so they are shown with a tag: not an official store.
// `source` is where the data of a page is, when it is not in the page.
export const SITES = [
  {
    domain: "worten.pt",
    name: "Worten",
    home: "https://www.worten.pt/",
    group: "tech",
    reader: "jsonld",
    intervalMinutes: 720,
  },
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
  {
    domain: "fnac.pt",
    name: "Fnac",
    home: "https://www.fnac.pt/",
    group: "tech",
    reader: "jsonld",
    intervalMinutes: 720,
    visitOnly: true, // refuses automatic checks, see visit.js
    dropQuery: true, // the product id is in the path
  },
  shop("cards", "biridama.pt", "Biridama", "https://www.biridama.pt/collections/all-pokemon", {
    list: { map: "https://www.biridama.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["cards"] },
  }),
  shop("cards", "geekvortex.pt", "GeekVortex", "https://geekvortex.pt/collections/pokemon", {
    list: { map: "https://geekvortex.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["cards"] },
  }),
  shop("cards", "neolenda.pt", "NeoLenda", "https://neolenda.pt/cartas-pokemon", {
    list: { map: "https://neolenda.pt/sitemap.xml", only: /pt\/produtos\//, sells: ["cards"] },
  }),
  shop("cards", "tcgpokestop.com", "PokeStop TCG", "https://tcgpokestop.com/", {
    list: { map: "https://tcgpokestop.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["cards"] },
  }),
  shop("cards", "weatherlightgames.pt", "Weatherlight", "https://www.weatherlightgames.pt/page/pokemon-tcg", {
    list: { map: "https://www.weatherlightgames.pt/sitemap.xml", files: /products/, only: /pt\/product\//, sells: ["cards"] },
  }),
  shop("cards", "mypopmania.pt", "My Pop Mania", "https://www.mypopmania.pt/pt/produtos/trading-card-game/pokemon", {
    list: { map: "https://www.mypopmania.pt/sitemap.xml", files: /products/, only: /\/products\//, sells: ["cards", "toys"] },
  }),
  shop("cards", "papelinho.pt", "Papelinho", "https://papelinho.pt/marca/pokemon-tcg", {
    list: { map: "https://papelinho.pt/1_index_sitemap.xml", sells: ["cards", "lego", "toys"] },
  }),
  shop("cards", "centroxogo.pt", "Centroxogo", "https://www.centroxogo.pt/brinquedos-personagem/pokemon/cartas-tcg-pokemon.html", {
    list: { map: "https://www.centroxogo.pt/sitemappt.xml", only: /pt\/[^/]+\.html$/, sells: ["cards", "lego", "toys"] },
  }),
  shop("cards", "stockpath.io", "StockPath", "https://stockpath.io/c/pokemon", {
    list: { map: "https://stockpath.io/sitemap.xml", only: /\/p\//, sells: ["cards"] },
  }),
  // Their lists have many small files, so they go last.
  shop("cards", "pokeboxstore.pt", "PokeBox Store", "https://pokeboxstore.pt/", {
    list: { map: "https://pokeboxstore.pt/sitemap_index.xml", files: /product-sitemap/, only: /\/produto\//, sells: ["cards"] },
  }),
  shop("cards", "diver.pt", "Diver", "https://diver.pt/pt/17-pokemon", {
    list: { map: "https://diver.pt/pt/module/ets_seo/sitemap", files: /\/pt\/.*product/, only: /\/pt\/.+\/\d+-/, sells: ["cards"] },
  }),
  shop("cards", "versusgamecenter.pt", "Versus Gamecenter", "https://versusgamecenter.pt/", {
    list: { map: "https://versusgamecenter.pt/sitemap.xml", files: /pt\/sitemap_products/, sells: ["cards", "toys"] },
  }),
  shop("cards", "templarsarena.com", "Templar's Arena", "https://templarsarena.com/", {
    list: { map: "https://templarsarena.com/sitemap.xml", files: /com\/sitemap_products/, sells: ["cards", "toys"] },
  }),
  shop("lego", "lego.com", "LEGO", "https://www.lego.com/pt-pt", {
    list: { map: "https://www.lego.com/productPage-sitemap.xml", files: /-pt-PT/, sells: ["lego"] },
  }),
  shop("lego", "continente.pt", "Continente", "https://www.continente.pt/brinquedos-e-jogos/lego/", { dropQuery: true,
    list: { map: "https://www.continente.pt/sitemap_index.xml", files: /product/, only: /\/produto\//, sells: ["lego", "cards", "games", "books", ...EVERYDAY] },
  }),
  shop("lego", "elcorteingles.pt", "El Corte Inglés", "https://www.elcorteingles.pt/brinquedos/lego/", { dropQuery: true,
    list: { map: "https://www.elcorteingles.pt/sgfm/statics-front/front-msh3-eci-pt/contents/sitemap/sitemap.xml.gz", files: /\/(brinquedos|casa_e_decoracao|desporto|electrodomesticos|gaming|livros|moda_\w+|papelaria|perfumaria\w*|puericultura|sneaker_room|tecnologia|universo_geek)_products/, sells: ["lego", "cards", "games", "books", "clothes", ...EVERYDAY] },
  }),
  shop("lego", "auchan.pt", "Auchan", "https://www.auchan.pt/", {
    list: { map: "https://www.auchan.pt/sitemap_index.xml", files: /product/, sells: ["lego", "cards", "games", "books", ...EVERYDAY] },
  }),
  shop("lego", "pcdiga.com", "PCDIGA", "https://www.pcdiga.com/loja-lego", {
    list: { map: "https://www.pcdiga.com/sitemap/sitemap.xml", sells: ["lego", "cards", "tech"] },
  }),
  shop("lego", "gstuds.pt", "G Studs", "https://gstuds.pt/", {
    list: { map: "https://gstuds.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["lego"] },
  }),
  shop("lego", "toysrus.pt", "Toys R Us", "https://www.toysrus.pt/", {
    reader: "microdata",
    list: { map: "https://www.toysrus.pt/sitemap.xml", files: /\/Product-pt/, only: /\/p\//, sells: ["lego", "cards", "toys"] },
  }),
  shop("lego", "playmobil.com", "Playmobil", "https://www.playmobil.com/pt-pt/", {
    list: { map: "https://www.playmobil.com/pt-pt/sitemap_index.xml", files: /name=products/, sells: ["toys"], brand: /playmobil/i },
  }),
  shop("lego", "eurekakids.pt", "Eurekakids", "https://www.eurekakids.pt/", {
    list: { map: "https://www.eurekakids.pt/sitemap.xml", files: /_pt_pt_products/, only: /pt\/[^/]+$/, sells: ["toys"] },
  }),
  shop("lego", "chicco.pt", "Chicco", "https://www.chicco.pt/", {
    list: { map: "https://www.chicco.pt/sitemap_index.xml", files: /product/, sells: ["toys"], brand: /chicco/i },
  }),
  shop("lego", "philibertnet.com", "Philibert", "https://www.philibertnet.com/en/", {
    list: { map: "https://www.philibertnet.com/sitemaps/sitemap_1.xml", files: /\/product_/, only: /com\/en\//, sells: ["cards", "toys"] },
  }),
  // `plays` is where the games of a shop run, for pages that do not say it.
  shop("games", "steampowered.com", "Steam", "https://store.steampowered.com/", { plays: "pc", reader: "steam", dropQuery: true, source: (url) => url.replace(/\/app\/(\d+).*/, "/api/appdetails?appids=$1&cc=pt&filters=basic,price_overview") }),
  shop("games", "playstation.com", "PlayStation Store", "https://store.playstation.com/pt-pt/", { dropQuery: true }),
  shop("games", "xbox.com", "Xbox", "https://www.xbox.com/pt-PT/", { plays: "xbox", dropQuery: true }),
  shop("games", "epicgames.com", "Epic Games", "https://store.epicgames.com/pt-BR/", { plays: "pc", dropQuery: true }),
  shop("games", "gog.com", "GOG", "https://www.gog.com/en/", { plays: "pc", dropQuery: true }),
  shop("games", "greenmangaming.com", "Green Man Gaming", "https://www.greenmangaming.com/", { plays: "pc",
    list: { map: "https://www.greenmangaming.com/games/Sitemap.xml", only: /com\/games\//, sells: ["games"] },
  }),
  shop("games", "gamesplanet.com", "Gamesplanet", "https://fr.gamesplanet.com/", { plays: "pc", dropQuery: true,
    list: { map: "https://fr.gamesplanet.com/sitemap_fr.gamesplanet.com.xml", only: /\/game\/[^/]+$/, sells: ["games"] },
  }),
  shop("games", "allyouplay.com", "Allyouplay", "https://allyouplay.com/", { plays: "pc",
    list: { map: "https://allyouplay.com/sitemap.xml", files: /products/, sells: ["games"] },
  }),
  shop("games", "loaded.com", "Loaded (CDKeys)", "https://www.loaded.com/pt_pt/", {
    list: { map: "https://www.loaded.com/pub/media/google_sitemap_pt_products.xml", sells: ["games"] },
  }),
  shop("games", "instant-gaming.com", "Instant Gaming", "https://www.instant-gaming.com/pt/", { reader: "microdata", dropQuery: true,
    list: { map: "https://www.instant-gaming.com/sitemap_ig.xml", files: /products_pt/, sells: ["games"] },
  }),
  shop("games", "eneba.com", "Eneba", "https://www.eneba.com/pt/", { dropQuery: true, resale: true,
    list: { map: "https://www.eneba.com/pt/sitemap.xml", files: /pt\/sitemap\/products/, sells: ["games"] },
  }),
  shop("games", "kinguin.net", "Kinguin", "https://www.kinguin.net/pt/", { dropQuery: true, resale: true }),
  shop("games", "gamivo.com", "Gamivo", "https://www.gamivo.com/pt/", { dropQuery: true, resale: true }),
  shop("games", "driffle.com", "Driffle", "https://driffle.com/", { dropQuery: true, resale: true }),
  shop("games", "k4g.com", "K4G", "https://k4g.com/", { visitOnly: true, dropQuery: true, resale: true }),
  shop("games", "fanatical.com", "Fanatical", "https://www.fanatical.com/en/", { plays: "pc", visitOnly: true, dropQuery: true }),
  shop("games", "pressstart.pt", "Press Start", "https://www.pressstart.pt/pt/", {
    list: { map: "https://www.pressstart.pt/1_pt_0_sitemap.xml", only: /\/pt\/[^/]+\/.+\.html$/, sells: ["games"] },
  }),
  shop("games", "xtralife.com", "xtralife", "https://www.xtralife.com/", { fullTitle: true, // the platform is only there
    list: { map: "https://static.xtralife.com/sitemap.xml", files: /sitemapproducts/, sells: ["games"] },
  }),
  shop("games", "game.es", "GAME (Espanha)", "https://www.game.es/", {
    list: { map: "https://www.game.es/sitemap/sitemap_productos.xml", sells: ["games"] },
  }),
  shop("games", "webuy.com", "CeX", "https://pt.webuy.com/", { visitOnly: true, keepQuery: "id", resale: true }),
  shop("books", "wook.pt", "Wook", "https://www.wook.pt/"),
  shop("books", "bertrand.pt", "Bertrand", "https://www.bertrand.pt/", {
    list: { map: "https://www.bertrand.pt/sitemaps.xml", files: /\/sitemap1\//, only: /\/livro\//, sells: ["books"] },
  }),
  shop("books", "almedina.net", "Almedina", "https://www.almedina.net/"),
  shop("books", "leyaonline.com", "LeYa", "https://www.leyaonline.com/pt/"),
  shop("books", "presenca.pt", "Presença", "https://www.presenca.pt/", {
    list: { map: "https://www.presenca.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["books"] },
  }),
  shop("books", "penguinlivros.pt", "Penguin Livros", "https://penguinlivros.pt/", {
    list: { map: "https://penguinlivros.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/livro\//, sells: ["books"] },
  }),
  shop("books", "planetadelivros.pt", "Planeta", "https://www.planetadelivros.pt/", { visitOnly: true, dropQuery: true }),
  shop("books", "relogiodagua.pt", "Relógio D'Água", "https://www.relogiodagua.pt/", {
    list: { map: "https://www.relogiodagua.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["books"] },
  }),
  shop("books", "gradiva.pt", "Gradiva", "https://www.gradiva.pt/", {
    list: { map: "https://www.gradiva.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["books"] },
  }),
  shop("books", "saidadeemergencia.com", "Saída de Emergência", "https://www.saidadeemergencia.com/", {
    list: { map: "https://www.saidadeemergencia.com/sitemap_index.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["books"] },
  }),
  shop("books", "antigona.pt", "Antígona", "https://antigona.pt/", {
    reader: "microdata",
    list: { map: "https://antigona.pt/sitemap.xml", files: /sitemap_products/, only: /\/products\//, sells: ["books"] },
  }),
  shop("books", "almadoslivros.pt", "Alma dos Livros", "https://almadoslivros.pt/", {
    list: { map: "https://almadoslivros.pt/sitemap.xml", files: /sitemap_products/, only: /\/products\//, sells: ["books"] },
  }),
  shop("books", "bookcover.pt", "Book Cover", "https://bookcover.pt/", {
    list: { map: "https://bookcover.pt/product-sitemap.xml", only: /\/product\//, sells: ["books"] },
  }),
  shop("books", "livroshorizonte.pt", "Livros Horizonte", "https://www.livroshorizonte.pt/", {
    list: { map: "https://www.livroshorizonte.pt/product-sitemap.xml", only: /\/produto\//, sells: ["books"] },
  }),
  shop("books", "livrariasnob.pt", "Livraria Snob", "https://www.livrariasnob.pt/", {
    list: { map: "https://www.livrariasnob.pt/sitemap.xml", files: /\/products_/, only: /\/product\//, sells: ["books"] },
  }),
  shop("books", "kingpinbooks.com", "Kingpin Books", "https://kingpinbooks.com/", {
    list: { map: "https://kingpinbooks.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["books", "toys"] },
  }),
  shop("books", "mundofantasma.com", "Mundo Fantasma", "https://mundofantasma.com/"),
  shop("books", "bdmania.pt", "BdMania", "https://www.bdmania.pt/", {
    list: { map: "https://www.bdmania.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/product\//, sells: ["books"] },
  }),
  shop("books", "casadellibro.com", "Casa del Libro", "https://www.casadellibro.com/"),
  shop("books", "kobo.com", "Kobo (ebooks)", "https://www.kobo.com/pt/pt", { reader: "kobo", dropQuery: true }),
  shop("clothes", "aboutyou.pt", "About You", "https://www.aboutyou.pt/", {
    list: { map: "https://www.aboutyou.pt/sitemap/pt/sitemap-index.xml", files: /sitemap-product-/, sells: ["clothes"] },
  }),
  shop("clothes", "nike.com", "Nike", "https://www.nike.com/pt/", {
    list: { map: "https://www.nike.com/sitemap-v2-pdp-index.xml", files: /pdp-pt-pt/, sells: ["clothes"], brand: /nike|jordan/i },
  }),
  shop("clothes", "jdsports.pt", "JD Sports", "https://www.jdsports.pt/", {
    list: { map: "https://www.jdsports.pt/sitemaps/index-sitemap.xml", files: /product/, sells: ["clothes"] },
  }),
  shop("clothes", "footlocker.pt", "Foot Locker", "https://www.footlocker.pt/", {
    list: { map: "https://www.footlocker.pt/sitemap.xml", files: /products-sitemap/, sells: ["clothes"] },
  }),
  shop("clothes", "decathlon.pt", "Decathlon", "https://www.decathlon.pt/", {
    list: { map: "https://www.decathlon.pt/decathlon-products-index.xml", sells: ["clothes", "sport"] },
  }),
  shop("clothes", "sprintersports.com", "Sprinter (Sport Zone)", "https://www.sprintersports.com/pt", {
    list: { map: "https://www.sprintersports.com/sitemap.xml", files: /sitemap\/products\//, page: (url) => url.replace(/\.com\/(?!pt\/)/, ".com/pt/"), sells: ["clothes"] },
  }),
  shop("clothes", "underarmour.pt", "Under Armour", "https://www.underarmour.pt/pt-pt/", {
    list: { map: "https://www.underarmour.pt/sitemap_index.xml", files: /products__pt-pt/, sells: ["clothes"], brand: /under ?armour/i },
  }),
  shop("clothes", "salsajeans.com", "Salsa", "https://www.salsajeans.com/pt/", {
    list: { map: "https://www.salsajeans.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /salsa/i },
  }),
  shop("clothes", "tiffosi.com", "Tiffosi", "https://www.tiffosi.com/pt/", {
    list: { map: "https://www.tiffosi.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /tiffosi/i },
  }),
  shop("clothes", "mo-online.com", "MO", "https://mo-online.com/pt/", {
    list: { map: "https://mo-online.com/pt/sitemap_index.xml", files: /product/, only: /\/pt\//, sells: ["clothes"], brand: /^mo\b/i },
  }),
  shop("clothes", "zippyonline.com", "Zippy", "https://zippyonline.com/pt", {
    list: { map: "https://zippyonline.com/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["clothes"], brand: /zippy|^zy\b/i },
  }),
  shop("clothes", "parfois.com", "Parfois", "https://www.parfois.com/pt/pt/", {
    list: { map: "https://www.parfois.com/pt/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /parfois/i },
  }),
  shop("clothes", "gant.pt", "Gant", "https://www.gant.pt/", {
    list: { map: "https://www.gant.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /gant/i },
  }),
  shop("clothes", "sacoorbrothers.com", "Sacoor Brothers", "https://pt.sacoorbrothers.com/", {
    list: { map: "https://pt.sacoorbrothers.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["clothes"], brand: /sacoor/i },
  }),
  shop("clothes", "quebramar.com", "Quebramar", "https://quebramar.com/", {
    list: { map: "https://quebramar.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["clothes"], brand: /quebramar/i },
  }),
  shop("clothes", "lojadasmeias.pt", "Loja das Meias", "https://www.lojadasmeias.pt/", {
    list: { map: "https://www.lojadasmeias.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["clothes"] },
  }),
  shop("clothes", "womensecret.com", "Women'secret", "https://womensecret.com/pt/pt/", {
    list: { map: "https://womensecret.com/on/demandware.store/Sites-WS-Site/pt_PT/SiteMapCustom-Google?name=sitemap_0-index.xml", files: /Products/, only: /\/pt\/pt\/.*\d{6,}\.html/, sells: ["clothes"] },
  }),
  shop("clothes", "myspringfield.com", "Springfield", "https://myspringfield.com/pt/pt/", {
    list: { map: "https://myspringfield.com/on/demandware.store/Sites-SPF-Site/pt_PT/SiteMapCustom-Google?name=sitemap_0-index.xml", files: /Products/, only: /\/pt\/pt\/.*\d{5,}\.html/, sells: ["clothes"] },
  }),
  shop("clothes", "cortefiel.com", "Cortefiel", "https://cortefiel.com/pt/pt/", {
    list: { map: "https://cortefiel.com/on/demandware.store/Sites-CTF-Site/pt_PT/SiteMapCustom-Google?name=sitemap_0-index.xml", files: /Products/, only: /\/pt\/pt\/.*\d{5,}\.html/, sells: ["clothes"] },
  }),
  shop("clothes", "puma.com", "Puma", "https://eu.puma.com/pt/en/home", { keepQuery: "swatch",
    list: { map: "https://eu.puma.com/sitemaps/urls/pt/sitemap_index.xml", only: /\/pt\/en\/pd\//, sells: ["clothes"], brand: /puma/i },
  }),
  shop("clothes", "skechers.pt", "Skechers", "https://www.skechers.pt/", {
    list: { map: "https://www.skechers.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /skechers/i },
  }),
  shop("clothes", "timberland.com", "Timberland", "https://www.timberland.com/pt-pt", {
    currency: "EUR",
    list: { map: "https://www.timberland.com/sitemaps/commerce/commerce-pt-pt.xml", only: /TB\w+$/, sells: ["clothes"], brand: /timberland/i },
  }),
  shop("clothes", "lacoste.com", "Lacoste", "https://www.lacoste.com/pt/", {
    list: { map: "https://www.lacoste.com/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /lacoste/i },
  }),
  shop("clothes", "tommy.com", "Tommy Hilfiger", "https://pt.tommy.com/", {
    list: { map: "https://pt.tommy.com/sitemap.xml", files: /Product/, sells: ["clothes"], brand: /tommy/i },
  }),
  shop("clothes", "calvinklein.pt", "Calvin Klein", "https://www.calvinklein.pt/", {
    list: { map: "https://www.calvinklein.pt/sitemap.xml", files: /Product/, sells: ["clothes"], brand: /calvin ?klein/i },
  }),
  shop("clothes", "guess.com", "Guess", "https://www.guess.com/pt-pt/guess", {
    list: { map: "https://www.guess.com/sitemap_index.xml", files: /products_pt-pt/, sells: ["clothes"], brand: /guess|marciano/i },
  }),
  shop("clothes", "pepejeans.com", "Pepe Jeans", "https://www.pepejeans.com/pt/pt_pt/", {
    list: { map: "https://www.pepejeans.com/pt/pt_pt/sitemap_index.xml", files: /product/, only: /pt_pt\/pd\//, sells: ["clothes"], brand: /pepe jeans/i },
  }),
  shop("clothes", "desigual.com", "Desigual", "https://www.desigual.com/pt_PT/", {
    reader: "microdata",
    list: { map: "https://www.desigual.com/pt_PT/sitemap_index.xml", files: /product_pt_PT/, sells: ["clothes"], brand: /desigual/i },
  }),
  shop("clothes", "lanidor.com", "Lanidor", "https://www.lanidor.com/pt/", {
    list: { map: "https://www.lanidor.com/sitemap.xml", only: /\/pt\/.*\/prd\//, sells: ["clothes"] },
  }),
  shop("clothes", "calzedonia.com", "Calzedonia", "https://www.calzedonia.com/pt/", {
    list: { map: "https://www.calzedonia.com/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /calzedonia/i },
  }),
  shop("clothes", "intimissimi.com", "Intimissimi", "https://www.intimissimi.com/pt/", {
    list: { map: "https://www.intimissimi.com/pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /intimissimi/i },
  }),
  // `keepQuery` is the part of the address that sets the colour: another colour can have another price.
  shop("clothes", "zara.com", "Zara", "https://www.zara.com/pt/", { visitOnly: true, keepQuery: "v1" }),
  shop("clothes", "pullandbear.com", "Pull&Bear", "https://www.pullandbear.com/pt/", { visitOnly: true, dropQuery: true }),
  shop("clothes", "massimodutti.com", "Massimo Dutti", "https://www.massimodutti.com/pt/", { visitOnly: true, keepQuery: "pelement" }),
  shop("clothes", "bershka.com", "Bershka", "https://www.bershka.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("clothes", "stradivarius.com", "Stradivarius", "https://www.stradivarius.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("clothes", "oysho.com", "Oysho", "https://www.oysho.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("clothes", "lefties.com", "Lefties", "https://www.lefties.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("clothes", "hm.com", "H&M", "https://www2.hm.com/pt_pt/index.html", { visitOnly: true, dropQuery: true }),
  shop("clothes", "uniqlo.com", "Uniqlo", "https://www.uniqlo.com/eu-pt/en/", { visitOnly: true, keepQuery: "colorDisplayCode" }),
  shop("clothes", "zalando.pt", "Zalando", "https://www.zalando.pt/", { visitOnly: true, dropQuery: true }),
  shop("clothes", "adidas.pt", "Adidas", "https://www.adidas.pt/", { visitOnly: true, dropQuery: true }),
  shop("clothes", "kiabi.pt", "Kiabi", "https://www.kiabi.pt/", { visitOnly: true, dropQuery: true }),
  shop("clothes", "jackjones.com", "Jack & Jones", "https://www.jackjones.com/pt-pt", {
    list: { map: "https://www.jackjones.com/feeds/pt-pt/sitemap_index.xml", files: /_products_/, only: /\/product\/(?!.*shop-the-look)/, sells: ["clothes"], brand: /jack ?& ?jones|jjxx/i },
  }),
  shop("clothes", "thenorthface.com", "The North Face", "https://www.thenorthface.com/pt-pt", {
    currency: "EUR",
    list: { map: "https://www.thenorthface.com/sitemaps/commerce/commerce-pt-pt.xml", only: /\/p\/.*NF0A\w+$/, sells: ["clothes"], brand: /north face/i },
  }),
  shop("clothes", "reebok.eu", "Reebok", "https://www.reebok.eu/pt-pt", {
    list: { map: "https://www.reebok.eu/sitemap.xml", files: /\/pt-pt\/sitemap_products/, only: /\/products\//, sells: ["clothes"], brand: /reebok/i },
  }),
  shop("clothes", "billabong.pt", "Billabong", "https://www.billabong.pt/", {
    list: { map: "https://www.billabong.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /billabong/i },
  }),
  shop("clothes", "quiksilver.pt", "Quiksilver", "https://www.quiksilver.pt/", {
    list: { map: "https://www.quiksilver.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /quiksilver/i },
  }),
  shop("clothes", "roxy.pt", "Roxy", "https://www.roxy.pt/", {
    list: { map: "https://www.roxy.pt/sitemap_index.xml", files: /product/, sells: ["clothes"], brand: /roxy/i },
  }),
  shop("clothes", "lionofporches.com", "Lion of Porches", "https://www.lionofporches.com/pt/", {
    list: { map: "https://www.lionofporches.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /lion of porches/i },
  }),
  shop("clothes", "decenio.com", "Decénio", "https://www.decenio.com/pt/", {
    list: { map: "https://www.decenio.com/sitemap.xml", files: /products_pt/, sells: ["clothes"], brand: /dec[eé]nio/i },
  }),
  shop("clothes", "bimbaylola.com", "Bimba y Lola", "https://www.bimbaylola.com/pt_pt/", {
    list: { map: "https://www.bimbaylola.com/pt_pt/sitemap_index.xml", only: /\/pt_pt\/.+\.html$/, sells: ["clothes"], brand: /bimba/i },
  }),
  shop("clothes", "mayoral.com", "Mayoral", "https://www.mayoral.com/pt/pt/", {
    list: { map: "https://www.mayoral.com/pt/pt/sitemap-pt-pt-products.xml.gz", sells: ["clothes"], brand: /mayoral/i },
  }),
  shop("clothes", "benetton.com", "Benetton", "https://benetton.com/", {
    list: { map: "https://benetton.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["clothes"], brand: /benetton/i },
  }),
  shop("clothes", "seaside.pt", "Seaside", "https://seaside.pt/", {
    list: { map: "https://seaside.pt/sitemap.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["clothes"] },
  }),
  shop("clothes", "aldoshoes.pt", "Aldo", "https://aldoshoes.pt/pt/", {
    list: { map: "https://aldoshoes.pt/sitemap.xml", files: /m=products&lang=pt/, only: /\/pt\/produtos\//, sells: ["clothes"], brand: /aldo/i },
  }),
  shop("clothes", "geox.com", "Geox", "https://www.geox.com/pt-PT/"),
  shop("clothes", "camper.com", "Camper", "https://www.camper.com/pt_PT", {
    list: { map: "https://www.camper.com/pt_PT/products.xml", sells: ["clothes"], brand: /camper/i },
  }),
  shop("clothes", "crocs.eu", "Crocs", "https://www.crocs.eu/", {
    list: { map: "https://www.crocs.eu/sitemap.xml", only: /eu\/p\//, sells: ["clothes"], brand: /crocs/i },
  }),
  shop("clothes", "drmartens.com", "Dr. Martens", "https://www.drmartens.com/eu/en_eu/", {
    list: { map: "https://www.drmartens.com/eu/en_eu/sitemap.xml", files: /products/, only: /\/p\/\d+/, sells: ["clothes"], brand: /martens/i },
  }),
  shop("clothes", "snipes.com", "Snipes", "https://www.snipes.com/pt-pt", {
    list: { map: "https://www.snipes.com/pt-pt/pt-pt-sitemap-index.xml", files: /products/, sells: ["clothes"] },
  }),
  shop("tech", "darty.pt", "Darty", "https://darty.pt/", {
    list: { map: "https://darty.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["tech"] },
  }),
  shop("tech", "globaldata.pt", "Globaldata", "https://www.globaldata.pt/", {
    list: { map: "https://www.globaldata.pt/sitemap_index.xml", files: /product/, sells: ["tech"] },
  }),
  shop("tech", "novoatalho.pt", "Novo Atalho", "https://www.novoatalho.pt/", {
    list: { map: "https://www.novoatalho.pt/sitemap.xml", sells: ["tech"] },
  }),
  shop("tech", "chip7.pt", "Chip7", "https://chip7.pt/", {
    list: { map: "https://chip7.pt/sitemap.xml", files: /products/, sells: ["tech"] },
  }),
  shop("tech", "radiopopular.pt", "Rádio Popular", "https://www.radiopopular.pt/", {
    reader: "microdata",
    list: { map: "https://s3-0-prd.radiopopular.pt/lojae26-files/sitemaps/sitemap.xml", files: /produtos/, sells: [...EVERYDAY] },
  }),
  shop("tech", "pccomponentes.pt", "PcComponentes", "https://www.pccomponentes.pt/", {
    list: { map: "https://www.pccomponentes.pt/sitemap/sitemap_articles.xml", files: PC_TYPES, sells: ["tech", "home"] },
  }),
  shop("tech", "euronics.pt", "Euronics", "https://www.euronics.pt/pt/", {
    list: { map: "https://www.euronics.pt/sitemap.xml", files: /products_pt/, sells: ["tech", "home"] },
  }),
  shop("tech", "mauser.pt", "Mauser", "https://mauser.pt/", {
    list: { map: "https://mauser.pt/sitemap.xml", files: /\/products/, sells: ["tech"] },
  }),
  shop("tech", "pcbem.pt", "PCBEM", "https://www.pcbem.pt/", {
    list: { map: "https://www.pcbem.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/loja\/./, sells: ["tech"] },
  }),
  shop("tech", "clickfiel.pt", "Clickfiel", "https://www.clickfiel.pt/", {
    list: { map: "https://www.clickfiel.pt/sitemap.xml", only: /pt\/([^/]+\/){3}/, sells: ["tech"] },
  }),
  shop("tech", "aquario.pt", "Aquário", "https://www.aquario.pt/"),
  shop("tech", "iservices.pt", "iServices", "https://iservices.pt/", {
    list: { map: "https://iservices.pt/sitemap.xml", files: /online-products/, only: /\/produto\//, sells: ["tech"] },
  }),
  shop("tech", "refurbed.pt", "Refurbed (recondicionados)", "https://www.refurbed.pt/", { resale: true }),
  shop("tech", "backmarket.pt", "Back Market (recondicionados)", "https://www.backmarket.pt/pt-pt", { resale: true }),
  shop("tech", "dyson.pt", "Dyson", "https://www.dyson.pt/", {
    list: { map: "https://www.dyson.pt/sitemapindex.xml", files: /\/product-/, sells: ["tech"], brand: /dyson/i },
  }),
  shop("beauty", "notino.pt", "Notino", "https://www.notino.pt/", {
    list: { map: "https://www.notino.pt/sitemap.xml", files: /sitemap_detail_(?!reviews)/, sells: ["beauty"] },
  }),
  shop("beauty", "perfumesecompanhia.pt", "Perfumes & Companhia", "https://www.perfumesecompanhia.pt/", {
    list: { map: "https://www.perfumesecompanhia.pt/sitemap_index.xml", files: /-product/, sells: ["beauty"] },
  }),
  shop("beauty", "druni.pt", "Druni", "https://www.druni.pt/", {
    list: { map: "https://www.druni.pt/media/sitemap/sitemap_pt.xml", sells: ["beauty"] },
  }),
  shop("beauty", "wells.pt", "Wells", "https://wells.pt/", {
    list: { map: "https://wells.pt/sitemap_index.xml", files: /product/, sells: ["beauty"] },
  }),
  shop("beauty", "douglas.pt", "Douglas", "https://www.douglas.pt/", { reader: "microdata", // it has the barcode only there
    list: { map: "https://www.douglas.pt/sitemap.xml", files: /products/, sells: ["beauty"] },
  }),
  shop("beauty", "primor.eu", "Primor", "https://pt.primor.eu/pt_pt/", {
    list: { map: "https://pt.primor.eu/media/sitemap_pt_product_product.xml", sells: ["beauty"] },
  }),
  shop("beauty", "atida.com", "Atida", "https://www.atida.com/pt-pt/", {
    list: { map: "https://www.atida.com/media/sitemap/pt/sitemap-products.xml", sells: ["beauty"] },
  }),
  // Its pages always say "out of stock" to automatic checks.
  shop("beauty", "kikocosmetics.com", "KIKO Milano", "https://www.kikocosmetics.com/pt-pt/", { stock: false,
    list: { map: "https://www.kikocosmetics.com/pt-pt/sitemap.xml", only: /\/p\//, sells: ["beauty"], brand: /kiko/i },
  }),
  shop("beauty", "rituals.com", "Rituals", "https://www.rituals.com/pt-pt/home", {
    list: { map: "https://www.rituals.com/pt-pt/sitemap-pt-pt.xml", only: /-\d{6,}\.html$/, sells: ["beauty"], brand: /rituals/i },
  }),
  shop("beauty", "sephora.pt", "Sephora", "https://www.sephora.pt/", { reader: "microdata" }),
  shop("beauty", "sweetcare.pt", "SweetCare", "https://www.sweetcare.pt/", {
    list: { map: "https://www.sweetcare.pt/PT-sitemap.xml", sells: ["beauty"] },
  }),
  shop("beauty", "skin.pt", "Skin.pt", "https://skin.pt/", {
    list: { map: "https://skin.pt/sitemap.xml", files: /product/, sells: ["beauty"] },
  }),
  shop("beauty", "perfumesclub.pt", "Perfume's Club", "https://www.perfumesclub.pt/", {
    list: { map: "https://www.perfumesclub.pt/sitemap.xml", files: /sitemap-[A-Z]+\.xml/, only: /\/p_\d+/, sells: ["beauty"] },
  }),
  shop("beauty", "maquibeauty.pt", "Maquibeauty", "https://www.maquibeauty.pt/", {
    list: { map: "https://www.maquibeauty.pt/sitemapindex_pt.xml", files: /sitemapproducts_pt/, sells: ["beauty"] },
  }),
  shop("beauty", "yves-rocher.pt", "Yves Rocher", "https://www.yves-rocher.pt/", {
    list: { map: "https://www.yves-rocher.pt/sitemap.xml", only: /pt\/([^/]+\/){3}/, sells: ["beauty"], brand: /yves ?rocher/i },
  }),
  shop("beauty", "farmaciasportuguesas.pt", "Farmácias Portuguesas", "https://www.farmaciasportuguesas.pt/", {
    reader: "microdata",
    list: { map: "https://www.farmaciasportuguesas.pt/sitemap.xml", only: /-\d{7}\.html$/, sells: ["beauty"] },
  }),
  shop("home", "conforama.pt", "Conforama", "https://www.conforama.pt/pt/", {
    list: { map: "https://api.conforama.pt/occ/v2/PTPEN/sitemap/pt", files: /Product-pt/, sells: ["home"] },
  }),
  shop("home", "ikea.com", "IKEA", "https://www.ikea.com/pt/pt/", {
    list: { map: "https://www.ikea.com/sitemaps/sitemap.xml", files: /prod-pt-PT_/, sells: ["home"], brand: /ikea/i },
  }),
  shop("home", "kavehome.com", "Kave Home", "https://kavehome.com/pt/pt", {
    list: { map: "https://kavehome.com/pt/pt/products-sitemap.xml", sells: ["home"], brand: /kave/i },
  }),
  shop("home", "jysk.pt", "JYSK", "https://jysk.pt/", {
    list: { map: "https://jysk.pt/sitemap.xml", only: /pt\/([^/]+\/){3}[^/]+$/, sells: ["home"], brand: /jysk/i },
  }),
  shop("home", "jom.pt", "JOM", "https://www.jom.pt/pt/", {
    list: { map: "https://www.jom.pt/sitemap.xml", files: /products_pt/, sells: ["home"] },
  }),
  shop("home", "bricodepot.pt", "Brico Depôt", "https://www.bricodepot.pt/", {
    list: { map: "https://www.bricodepot.pt/media/sitemap/sitemap_ptn.xml", only: /-\d{8,}$/, sells: ["home"] },
  }),
  shop("home", "zarahome.com", "Zara Home", "https://www.zarahome.com/pt/", { visitOnly: true, keepQuery: "colorId" }),
  shop("home", "leroymerlin.pt", "Leroy Merlin", "https://www.leroymerlin.pt/", { visitOnly: true, dropQuery: true }),
  shop("home", "maxmat.pt", "Maxmat", "https://www.maxmat.pt/pt/", {
    list: { map: "https://www.maxmat.pt/sitemap.xml", files: /products_pt/, sells: ["home"] },
  }),
  shop("home", "sklum.com", "Sklum", "https://www.sklum.com/pt/", {
    list: { map: "https://www.sklum.com/pt/img/core/skl/feed/sitemaps/index_sitemap_skl_pt.xml", files: /general/, only: /\/\d+-[^/]+$/, sells: ["home"], brand: /sklum/i },
  }),
  shop("home", "westwing.pt", "Westwing", "https://www.westwing.pt/", {
    list: { map: "https://www.westwing.pt/sitemap.xml", files: /-products/, sells: ["home"] },
  }),
  shop("home", "gatopreto.com", "Gato Preto", "https://gatopreto.com/", {
    list: { map: "https://gatopreto.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["home"], brand: /gato preto/i },
  }),
  shop("home", "area.pt", "Area", "https://area.pt/", {
    list: { map: "https://area.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["home"] },
  }),
  shop("home", "vidaxl.pt", "vidaXL", "https://www.vidaxl.pt/"),
  shop("home", "lecreuset.pt", "Le Creuset", "https://www.lecreuset.pt/", {
    list: { map: "https://www.lecreuset.pt/sitemap_index.xml", files: /product/, sells: ["home"], brand: /creuset/i },
  }),
  shop("home", "tefal.pt", "Tefal", "https://www.tefal.pt/", {
    list: { map: "https://www.tefal.pt/sitemap.xml", files: /Product-pt/, only: /\/p\//, sells: ["home"], brand: /tefal/i },
  }),
  shop("pets", "tiendanimal.pt", "Tiendanimal", "https://www.tiendanimal.pt/", {
    list: { map: "https://www.tiendanimal.pt/sitemap_index.xml", files: /sitemap-products_\d/, sells: ["pets"] },
  }),
  shop("pets", "zooplus.pt", "Zooplus", "https://www.zooplus.pt/"),
  shop("pets", "kiwoko.pt", "Kiwoko", "https://www.kiwoko.pt/", {
    list: { map: "https://www.kiwoko.pt/sitemap_index.xml", files: /sitemap-products_\d/, sells: ["pets"] },
  }),
  // Its standard data has the price without VAT.
  shop("pets", "goldpet.pt", "Goldpet", "https://goldpet.pt/", { reader: "meta",
    list: { map: "https://goldpet.pt/st_1_index_sitemap.xml", files: /_pt_/, only: /\/\d+-.*\.html$/, sells: ["pets"] },
  }),
  shop("pets", "miscota.pt", "Miscota", "https://www.miscota.pt/", {
    reader: "microdata",
    list: { map: "https://www.miscota.pt/xmls/sitemap.xml", files: /sitemap_products/, sells: ["pets"] },
  }),
  shop("pets", "petoutlet.pt", "Pet Outlet", "https://petoutlet.pt/", {
    list: { map: "https://petoutlet.pt/sitemap.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["pets"] },
  }),
  shop("sport", "prozis.com", "Prozis", "https://www.prozis.com/pt/pt", {
    list: { map: "https://prozis.com/sitemap.xml", files: /\/pt\/pt\/sitemap_products/, sells: ["sport"], brand: /prozis/i },
  }),
  shop("sport", "myprotein.pt", "Myprotein", "https://www.myprotein.pt/", {
    list: { map: "https://www.myprotein.pt/sitemapindex-product.xml.gz", sells: ["sport"], brand: /myprotein|^mp\b/i },
  }),
  shop("sport", "tradeinn.com", "Tradeinn", "https://www.tradeinn.com/pt"),
  shop("sport", "deporvillage.pt", "Deporvillage", "https://www.deporvillage.pt/", {
    list: { map: "https://www.deporvillage.pt/sitemaps/pt_sitemap_index.xml", files: /pt_product_pages/, sells: ["sport", "clothes"] },
  }),
  shop("sport", "barrabes.com", "Barrabes", "https://www.barrabes.com/pt", {
    list: { map: "https://cdn.barrabes.com/sitemap/sitemap_b_index.xml", files: /PT_products/, sells: ["sport", "clothes"] },
  }),
  shop("sport", "futbolemotion.com", "Fútbol Emotion", "https://www.futbolemotion.com/pt", {
    list: { map: "https://www.futbolemotion.com/pt/sitemap.xml", files: /\/productos\//, only: /\/pt\/comprar\//, sells: ["sport", "clothes"] },
  }),
  shop("sport", "padelnuestro.com", "Padel Nuestro", "https://www.padelnuestro.com/pt/", {
    list: { map: "https://www.padelnuestro.com/pt/media/sitemap_pt_product.xml", sells: ["sport", "clothes"] },
  }),
  shop("sport", "bikezone.pt", "Bikezone", "https://bikezone.pt/", {
    list: { map: "https://bikezone.pt/1_index_sitemap.xml", only: /\/\d+-[^/]+\.html$/, sells: ["sport"] },
  }),
  shop("jewels", "pandora.net", "Pandora", "https://pt.pandora.net/", {
    list: { map: "https://pt.pandora.net/ie/sitemap_index.xml", files: /product/, only: /net\/pt\//, sells: ["jewels"], brand: /pandora/i },
  }),
  shop("jewels", "swarovski.com", "Swarovski", "https://www.swarovski.com/pt-PT/", {
    list: { map: "https://www.swarovski.com/pt-PT/sitemap-product.xml", sells: ["jewels"], brand: /swarovski/i },
  }),
  shop("jewels", "tous.com", "Tous", "https://www.tous.com/pt-pt/", {
    list: { map: "https://www.tous.com/pt-pt/sitemap_index.xml", files: /product/, sells: ["jewels"], brand: /tous/i },
  }),
  shop("jewels", "portugaljewels.com", "Portugal Jewels", "https://www.portugaljewels.com/", {
    list: { map: "https://www.portugaljewels.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["jewels"], brand: /portugal jewels/i },
  }),
  shop("jewels", "boutiquedosrelogios.pt", "Boutique dos Relógios", "https://boutiquedosrelogios.pt/pt/", {
    list: { map: "https://boutiquedosrelogios.pt/repository/sitemaps/bdr_sitemap_pt_index.xml", files: /products\.xml/, sells: ["jewels"] },
  }),
  shop("jewels", "multiopticas.pt", "MultiOpticas", "https://www.multiopticas.pt/", {
    list: { map: "https://www.multiopticas.pt/sitemap.xml", only: /\/\d{12,}$/, sells: ["jewels"] },
  }),
  shop("jewels", "alensa.pt", "Alensa", "https://www.alensa.pt/", {
    list: { map: "https://www.alensa.pt/export/sitemap/", sells: ["jewels"] },
  }),
  shop("music", "salaomusical.com", "Salão Musical", "https://www.salaomusical.com/pt/", {
    list: { map: "https://www.salaomusical.com/1_index_sitemap.xml", files: /_pt_/, only: /\/\d+-[^/]+\.html$/, sells: ["music"] },
  }),
  shop("music", "egitana.pt", "Egitana", "https://www.egitana.pt/", {
    reader: "microdata",
    list: { map: "https://www.egitana.pt/sitemaps/pt/sitemap.xml", files: /products_/, sells: ["music"] },
  }),
  shop("music", "ludimusic.com", "Ludimusic", "https://www.ludimusic.com/"),
  shop("drinks", "garrafeiranacional.com", "Garrafeira Nacional", "https://www.garrafeiranacional.com/", {
    list: { map: "https://www.garrafeiranacional.com/sitemap.xml", only: /com\/[^/]+\.html$/, sells: ["drinks"] },
  }),
  shop("drinks", "garrafeirasoares.pt", "Garrafeira Soares", "https://www.garrafeirasoares.pt/pt/", {
    list: { map: "https://www.garrafeirasoares.pt/sitemap.xml", files: /products_pt/, sells: ["drinks"] },
  }),
  shop("drinks", "portugalvineyards.com", "Portugal Vineyards", "https://www.portugalvineyards.com/pt/", {
    list: { map: "https://www.portugalvineyards.com/1_index_sitemap.xml", files: /_pt_/, only: /\/\d+-[^/]+\.html$/, sells: ["drinks"] },
  }),
  shop("other", "staples.pt", "Staples", "https://www.staples.pt/"),
  // Second-hand. `ad` is what the address of a single ad looks like: there is only one of each, so it is not looked for in other shops.
  shop("resale", "vinted.pt", "Vinted", "https://www.vinted.pt/", { reader: "vinted", ad: /^\/items\/\d+/, resale: true }),
  shop("resale", "wallapop.com", "Wallapop", "https://pt.wallapop.com/", { ad: /^\/item\/[^/]+-\d+\/?$/, resale: true }),
  shop("resale", "micolet.pt", "Micolet", "https://www.micolet.pt/", { ad: /^\/[^/]+\/[^/]+\/\d{5,}\/?$/, resale: true }),
  shop("resale", "wethenew.com", "Wethenew", "https://wethenew.com/", { resale: true }), // new sneakers, sold again
  ...["es", "com"].map((end) => shop("resale", `ebay.${end}`, `eBay.${end}`, `https://www.ebay.${end}/`, {
    ad: EBAY_AD, visitOnly: true, resale: true, tidy: (url) => (url.pathname = url.pathname.replace(EBAY_AD, "/itm/$1")),
  })),
  // People sell anything here, homes too. visit.js knows where the price is.
  shop("resale", "facebook.com", "Facebook Marketplace", "https://www.facebook.com/marketplace/", {
    ad: /^\/marketplace\/item\/\d+\/?$/, homes: "https://www.facebook.com/marketplace/category/propertyrentals", asTold: true, visitOnly: true, resale: true,
    // The same ad is shared with or without "m." and the last "/".
    tidy: (url) => Object.assign(url, { hostname: "www.facebook.com", pathname: url.pathname.replace(/\/?$/, "/") }),
  }),
];

/** How often you can ask for, in minutes. */
export const INTERVALS = [30, 60, 180, 360, 720, 1440];
export const PAUSE_BETWEEN_REQUESTS_MS = 5000;

const TRACKING = /^(utm_.*|gclid|gbraid|wbraid|fbclid|msclkid|gad.*)$/i;

const BY_DOMAIN = new Map(SITES.map((site) => [site.domain, site]));

export function siteFor(url) {
  if (FLIGHT_SEARCH.test(url)) return FLIGHTS;
  const host = new URL(url).hostname;
  // www.shop.pt, then shop.pt: no need to go through every shop.
  for (let name = host; name.includes("."); name = name.slice(name.indexOf(".") + 1)) {
    if (BY_DOMAIN.has(name)) return BY_DOMAIN.get(name);
  }
  const domain = host.replace(/^www\./, "");
  return { ...GENERIC, domain, name: domain, home: `https://${host}/` };
}

/** Finds the address in what was pasted: apps often share it with some text around. */
export function pastedUrl(text) {
  const found = text.match(/https?:\/\/\S+/i)?.[0] ?? text.trim();
  const url = /^https?:/i.test(found) ? found.replace(/^http:/i, "https:") : "https://" + found;
  if (!URL.canParse(url) || !new URL(url).hostname.includes(".")) throw new AppError("errBadUrl");
  return cleanUrl(url);
}

export function cleanUrl(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new AppError("errHttps");
  url.hash = "";
  const site = siteFor(url.href);
  if (site.dropQuery || (!site.keepQuery && site.ad?.test(url.pathname))) url.search = "";
  site.tidy?.(url);
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING.test(key) || (site.keepQuery && key !== site.keepQuery)) url.searchParams.delete(key);
  }
  return url.href;
}

/** Your choice, which is one for every site, or what suits this one. Flights have their own. */
export const intervalFor = (site, settings) => settings?.[site === FLIGHTS ? "flightInterval" : "interval"] ?? site.intervalMinutes;

export function isActiveHour(site, date) {
  if (!site.activeHours) return true;
  const [from, to] = site.activeHours;
  return date.getHours() >= from && date.getHours() < to;
}
