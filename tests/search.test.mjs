import assert from "node:assert/strict";
import test from "node:test";
import { addSearches, makeBackup, readBackup } from "../extension/lib/backup.js";
import { setLanguage } from "../extension/lib/i18n.js";
import { addPage, adId, mergeAds } from "../extension/lib/search/ads.js";
import { findMake, namesModel } from "../extension/lib/search/cars.js";
import { SANTOGAL_CODES } from "../extension/lib/search/data/codes.js";
import { cleanFilters, searchKey } from "../extension/lib/search/filters.js";
import { news } from "../extension/lib/search/news.js";
import { findPlace, PLACES } from "../extension/lib/search/places.js";
import { fits, plan, readAds, SOURCES } from "../extension/lib/search/sources.js";
import { adLine, areaPrice, factsOf, nameOf } from "../extension/lib/search/words.js";
import { siteFor } from "../extension/lib/sites.js";
import { total } from "../extension/lib/stats.js";
import { ld, read, page, at } from "./helpers.mjs";

setLanguage("en");

const flatSearch = (more) => cleanFilters({ kind: "homes", place: "lisboa/cascais", ...more });
const addressesOf = (f, page) => Object.fromEntries(plan(f, page).map((p) => [p.domain, p.url && decodeURIComponent(p.url)]));
const sourceOf = (domain, kind) => SOURCES.find((s) => s.domain === domain && s.kind === kind);

test("a place or a make is found however you write it, and anything else is refused", () => {
  assert.equal(findPlace("cascais").id, "lisboa/cascais");
  assert.equal(findPlace("Lisboa").id, "lisboa/lisboa"); // the town, not the district
  assert.equal(findPlace("Lisboa (distrito)").id, "lisboa");
  assert.equal(findPlace("lagoa").id, "faro/lagoa-algarve"); // there is one in the Azores too
  assert.equal(findPlace("ÉVORA, Évora").id, "evora/evora");
  for (const text of ["", "Narnia"]) assert.equal(findPlace(text), null);
  assert.equal(findMake("Volkswagen").id, "vw");
  assert.equal(findMake("mercedes").id, "mercedes-benz");
  const bmw = findMake("bmw");
  assert.ok(namesModel("BMW 116 d Auto", bmw, "Série 1"));
  assert.ok(!namesModel("BMW 316 d", bmw, "Série 1"));
  assert.ok(namesModel("Mercedes A180 CDi", findMake("mercedes"), "A 180"));
  assert.ok(!namesModel("Mercedes A 180", findMake("mercedes"), "A 200"));
  assert.ok(namesModel("Mercedes CLA 45 AMG", findMake("mercedes"), "Classe CLA"));
  assert.ok(!namesModel("Mercedes CLA 45 AMG", findMake("mercedes"), "Classe CL"));
  assert.ok(namesModel("Porsche 911 Carrera", findMake("porsche"), "911 (Todos)"));
  assert.ok(namesModel("Toyota RAV-4 2.5", findMake("toyota"), "RAV4"));
});

test("filters keep only what a search can have", () => {
  const f = cleanFilters({ kind: "homes", place: "x", min: "500", max: "100", sizeMin: "-4", rooms: [2, 9], extras: ["pool", "gps", "__proto__"], state: "old", deal: "steal", evil: 1 });
  assert.deepEqual(f, { kind: "homes", deal: "buy", type: "flat", min: 100, max: 500, place: null, state: null, sizeMin: null, sizeMax: null, rooms: [2], extras: ["pool"] });
  assert.equal(cleanFilters({ kind: "cars", make: "nope", model: "Golf" }).model, null);
  assert.equal(cleanFilters({ kind: "cars", place: "lisboa/cascais" }).place, "lisboa"); // car sites only know districts
  assert.equal(searchKey({ a: 1, b: 2 }), searchKey({ b: 2, a: 1 }));
});

test("each home site gets its own address, and is left out when it can't do what you asked", () => {
  const all = addressesOf(flatSearch({ min: 200000, max: 600000, sizeMin: 70, rooms: [2, 5], extras: ["garage"] }));
  assert.match(all["imovirtual.com"], /comprar\/apartamento\/lisboa\/cascais\?priceMin=200000&priceMax=600000&areaMin=70&roomsNumber=\[THREE,SIX,SEVEN,.*&extras=\[GARAGE\]/);
  assert.match(all["supercasa.pt"], /comprar-casas\/cascais\/com-apartamentos,t2,t4,preco-min-200000,preco-max-600000,area-min-70,garagem\?/);
  assert.match(all["olx.pt"], /apartamentos-venda\/lisboa\/q-cascais\/\?.*tipologia\]\[0\]=t2.*=t5/);
  assert.match(all["custojusto.pt"], /lisboa\/cascais\/imobiliario\/apartamentos-venda\?ps=200000&pe=600000&ss=70$/);
  const rent = addressesOf(flatSearch({ deal: "rent", type: "house", state: "new" }));
  assert.equal(rent["imovirtual.com"], null); // only has this for sales
  assert.equal(rent["custojusto.pt"], null);
  assert.match(rent["olx.pt"], /moradias-arrenda\/.*condicao\]\[0\]=novo/);
  assert.equal(addressesOf(flatSearch({ extras: ["furnished"] }))["supercasa.pt"], null); // no filter and no text to look at
  assert.equal(addressesOf(cleanFilters({ kind: "homes" }))["supercasa.pt"], null); // needs a place
  assert.match(addressesOf(cleanFilters({ kind: "homes", place: "acores/horta" }))["imovirtual.com"], /ilha-do-faial\/horta/);
  const second = addressesOf(flatSearch(), 2);
  assert.match(second["imovirtual.com"], /page=2/);
  assert.match(second["supercasa.pt"], /\/pagina-2\?/);
  assert.equal(second["custojusto.pt"], null); // its robots.txt asks for this
});

test("each car site gets its own address", () => {
  const all = addressesOf(cleanFilters({ kind: "cars", make: "vw", model: "Golf", place: "porto", max: 20000, yearMin: 2015, kmMax: 120000, fuel: "hybrid", gearbox: "automatic", body: "small" }));
  assert.match(all["standvirtual.com"], /carros\/vw\/porto\?search\[filter_enum_model\]=golf&.*fuel_type\]\[2\]=plugin-hybrid.*body_type\]\[0\]=city-car/);
  assert.match(all["olx.pt"], /carros\/volkswagen-vw\/porto\/\?.*modelo\]\[0\]=golf.*quilometros:to\]=120000/);
  assert.match(all["custojusto.pt"], /porto\/veiculos\/carros-usados\/vw\?pe=20000&rs=2015&me=120000&gb=2$/);
  assert.match(all["piscapisca.pt"], /carros\/volkswagen\/golf\/porto\?preco-ate=20000&ano-de=2015&km-ate=120000/);
  const old = addressesOf(cleanFilters({ kind: "cars", make: "bmw", model: "116", state: "new", extras: ["gps"] }));
  assert.match(old["standvirtual.com"], /carros\/novos\/bmw\?search\[filter_enum_model\]=serie-1.*navigation_system\]=1/);
  assert.match(old["olx.pt"], /modelo\]\[0\]=116&/);
  assert.equal(old["piscapisca.pt"], null);
  const pisca = (more) => addressesOf(cleanFilters({ kind: "cars", fuel: "electric", ...more }))["piscapisca.pt"];
  assert.match(pisca(), /carros\/combustivel\/eletrico$/);
  assert.match(pisca({ place: "porto" }), /carros\/porto$/); // it can't do both
});

test("ComprarCasa: its address, its places and its ads", () => {
  const at = (more, page) => addressesOf(flatSearch(more), page)["comprarcasa.pt"]?.replace("https://www.comprarcasa.pt/imoveis/", "");
  assert.equal(at({ min: 200000, max: 600000, sizeMin: 70, rooms: [2, 5], extras: ["garage", "ac"] }), "1/2/1/69/768/-/-/200000|600000/70/-/2,5,6,7,8,9,10/-/-/-/-/-/-/-/74/-/0,0,0,0,0,0,1,0,0,0/1/?adv=1&el=32&orderby=0");
  assert.match(at({ place: "porto", deal: "rent", type: "house", max: 900, state: "new" }, 2), /^1\/6\/2\/71\/-\/-\/-\/0\|900\/-\/-\/-\/-\/-\/-\/-\/1\/.*&p=1$/);
  assert.match(at({ place: null }), /^1\/2\/1\/-\/-\//);
  assert.match(at({ place: "acores/ponta-delgada" }), /^1\/2\/1\/80\/\d+\//);
  assert.deepEqual([at({ place: "acores" }), at({ place: "acores/horta" }), at({ extras: ["lift"] })], [undefined, undefined, undefined]);
  for (const line of PLACES.filter((p) => p.town && !["acores", "madeira"].includes(p.district.id))) assert.match(at({ place: line.id }), /^1\/2\/1\/\d+\/\d+\//, line.id);

  const card = (id, state, price, stamp = "Comprar") => `<li><a class="prop " href="/imovel/apartamento/t2-2-quartos/venda/cascais/${state}?id=${id}"><span class="stamp ">${stamp}</span><div style="background-image: url(https://cdn.proppy.app/a/${id}.jpg?quality=70&amp;width=360&amp;height=222&amp;mode=crop);"></div><div data-bg="https://cdn.proppy.app/b/${id}.jpg"></div><h2 class="prop_title">Apartamento T2 | ${price}</h2><h3 class="prop_subTitle">Cascais e Estoril, Cascais, Lisboa</h3><i class="icon-housearea"></i> 75,64m<sup>2</sup><i class="icon-bed"></i> 2</a></li>`;
  const page = `<h1><span>93</span> resultados</h1>${card(9, "usado", "235 000 €")}${card(8, "novo", "245 000 €")}${card(7, "usado", "1 €", "Vendido")}${card(6, "usado", "Pre&#231;o sob consulta")}P&#225;gina 1 de 3`;
  const read = (more) => readAds(sourceOf("comprarcasa.pt", "homes"), page, flatSearch(more));
  const { ads, total, more } = read({ rooms: [2] });
  assert.deepEqual([ads.length, total, more], [2, 93, true]);
  assert.deepEqual([ads[0].url, ads[0].title, ads[0].price, ads[0].place, ads[0].size, ads[0].rooms, ads[0].serial], ["https://comprarcasa.pt/imovel/apartamento/t2-2-quartos/venda/cascais/usado?id=9", "Apartamento T2", 235000, "Cascais, Lisboa", 75.64, 2, 9]);
  assert.deepEqual(ads[0].photos, ["https://cdn.proppy.app/a/9.jpg?quality=70&width=640&height=400&mode=crop", "https://cdn.proppy.app/b/9.jpg"]);
  assert.deepEqual([read({ state: "used" }).ads.map((a) => a.serial), read({ state: "used" }).total], [[9], null]);
});

test("Santogal: its address and its ads", () => {
  const isCar = (path) => siteFor("https://www.santogal.pt/").ad.test(path);
  assert.deepEqual(["/bmw/serie-5/3119907/", "/audi/a3-sportback/a3-sportback-8y-26/", "/pt/search-page/", "/pt/concessionarios/oficina-bmw-lisboa/"].map(isCar), [true, true, false, false]); // new cars have a name for a number
  const at = (more, page) => addressesOf(cleanFilters({ kind: "cars", ...more }), page)["santogal.pt"];
  assert.equal(at({ make: "bmw", model: "Série 1", max: 30000, yearMin: 2020, kmMax: 90000, fuel: "diesel", gearbox: "automatic", body: "combi", state: "used" }, 2),
    `https://www.santogal.pt/pt/search-page/?vehicletype=car&brands=24895&modelos=MODELS&price=0,30000&year=2020,${new Date().getFullYear() + 1}&mileage=0,90000&fuels=10130&bodyworks=10170&othercriteria=10117&states=10148,10149,10152,10153&pagina=2`.replace("MODELS", SANTOGAL_CODES.get("bmw").models.find(([name]) => /^s[ée]rie 1$/i.test(name))[1]));
  assert.match(at({ make: "mini", model: "Cooper" }), /brands=24877$/); // no model has that name: the titles do
  assert.match(at({ make: "toyota", model: "Celica" }), /querytext=Celica/); // a model it does not have
  assert.match(at({ make: "audi", model: "A3" }), /modelos=271624,(\d+,)*25143/); // the A3 Sportback is an A3
  const named = (make, model) => { const codes = /modelos=([\d,]+)/.exec(at({ make, model }))?.[1].split(",") ?? []; return SANTOGAL_CODES.get(findMake(make).id).models.filter(([, code]) => codes.includes(code)).map(([name]) => name); };
  assert.deepEqual([named("audi", "Q4 e-tron"), named("mazda", "3 Sedan"), named("jaecoo", "5 EV"), named("mercedes", "Classe CLA"), named("byd", "Atto 3"), named("peugeot", "208")], [["Q4"], ["3"], ["Jaecoo 5"], ["CLA"], ["Atto"], ["208"]]);
  for (const make of SANTOGAL_CODES.keys()) assert.ok(findMake(make), make);
  assert.deepEqual([at({ place: "porto" }), at({ gearbox: "manual" }), at({ make: "Lancia" }), at({ extras: ["gps"] })], [null, null, null, null]);
  const card = (id, make, model, price) => `<div class="card_car x" data-detail-url="/x/y/${id}/"><img src="/media/a/${id}.jpg?width=328&amp;height=205" data-src="/media/a/${id}.jpg?width=328&amp;height=205"><h2 class="brand_label">${make}</h2><h3 class="model_label">${model}</h3><i><svg><use xlink:href="#icon-km"></use></svg></i><span>99.828 kms</span><i><svg><use xlink:href="#icon-fuel"></use></svg></i><span>El&#xE9;trico</span><i><svg><use xlink:href="#icon-year"></use></svg></i><span>2023</span><span class="price">${price}&#x20AC;</span></div>`;
  const html = `<div data-cur-page="1"><a href="?pagina=2" aria-label="Next"></a></div>${card(1, "MERCEDES", "EQA 250", "39.990")}${card(2, "MERCEDES", "A 200", "29.990")}`;
  const { ads, more } = readAds(sourceOf("santogal.pt", "cars"), html, cleanFilters({ kind: "cars", make: "mercedes", model: "A 200" }));
  assert.equal(more, true);
  const byd = `${card(3, "BYD", "ATTO 2 Boost", "29.000")}${card(4, "BYD", "ATTO 3 Design", "35.000")}`;
  assert.deepEqual(readAds(sourceOf("santogal.pt", "cars"), byd, cleanFilters({ kind: "cars", make: "byd", model: "Atto 3" })).ads.map((a) => a.price), [35000]);
  assert.deepEqual(ads.map((a) => [a.url, a.title, a.price, a.year, a.km, a.fuel, a.photos]), [["https://www.santogal.pt/x/y/2/", "Mercedes-Benz A 200", 29990, 2023, 99828, "electric", ["https://www.santogal.pt/media/a/2.jpg?width=640&height=400"]]]);
});

test("ads are read from the pages of each site and checked again", () => {
  const next = (props) => `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: props } })}</script>`;
  const f = flatSearch({ max: 400000, rooms: [2], extras: ["garage"] });

  const item = (more) => ({ title: "T2", slug: "t2-ID1abc", totalPrice: { value: 330000, currency: "EUR" }, areaInSquareMeters: 60, roomsNumber: "THREE", dateCreated: "2026-11-03T16:07:11Z", ...more });
  const imo = readAds(sourceOf("imovirtual.com", "homes"), next({ data: { searchAds: { items: [item(), item(), item({ slug: "b", totalPrice: null }), item({ slug: "c", roomsNumber: "FOUR" })], pagination: { totalItems: 80, currentPage: 1, totalPages: 3 } } } }), f);
  assert.deepEqual([imo.ads.length, imo.total, imo.more, imo.partial], [1, 80, true, false]);
  assert.deepEqual([imo.ads[0].url, imo.ads[0].rooms, imo.ads[0].price], ["https://www.imovirtual.com/pt/anuncio/t2-ID1abc", 2, 330000]);

  const olxAd = (id, more = {}) => ({ url: `https://www.olx.pt/d/anuncio/x-ID${id}.html`, title: 'T2 "novo"', description: "Com garagem", createdTime: "2026-12-01T10:00:00Z", price: { regularPrice: { value: 300000, currencyCode: "EUR" } }, location: { cityName: "Cascais E Estoril" }, params: [{ key: "tipologia", normalizedValue: "t2" }], ...more });
  const listing = { listing: { listing: { totalElements: 5, pageNumber: 0, totalPages: 1, ads: [olxAd("a"), olxAd("b", { description: "Sem garagem" }), olxAd("c", { location: { cityName: "Benfica" } }), olxAd("d", { title: "Moradia T2" })] } } };
  const olx = readAds(sourceOf("olx.pt", "homes"), `<script>window.__PRERENDERED_STATE__= ${JSON.stringify(JSON.stringify(listing))};</script>`, f);
  assert.deepEqual(olx.ads.map((a) => a.url), ["https://www.olx.pt/d/anuncio/x-IDa.html"]);
  assert.equal(olx.partial, true);

  const casa = { "@type": "RealEstateListing", url: "https://supercasa.pt/venda-apartamento-t2-cascais/i123", offers: [{ price: 350000, priceCurrency: "EUR", itemOffered: { floorSize: { value: 90 }, numberOfBedrooms: 2 } }] };
  const [home] = readAds(sourceOf("supercasa.pt", "homes"), ld({ "@type": "ItemList", itemListElement: [{ "@type": "ListItem", item: casa }] }), f).ads;
  assert.deepEqual([home.title, home.place, home.size, home.serial], ["Apartamento T2", "Cascais", 90, 123]);

  // Its photos come apart from the list.
  const image = (n) => `https://imagens.supercasa.pt/Z720x540/x/Tphoto/${n}.jpg`;
  const slides = `<script>swiperSlides: [{"id":99,"limit":10,"slides":[{"image2x":"${image(9)}"}]},{"id":123,"limit":10,"slides":[{"image1x":"no","image2x":"${image(1)}"},{"image2x":"${image(2)}"}]}]</script>`;
  const [shown] = readAds(sourceOf("supercasa.pt", "homes"), ld({ "@type": "ItemList", itemListElement: [{ "@type": "ListItem", item: casa }] }) + slides, f).ads;
  assert.deepEqual([shown.photos, home.photos], [[image(1), image(2)], []]);

  const cars = cleanFilters({ kind: "cars", make: "bmw", model: "Série 1", place: "lisboa", fuel: "diesel" });
  const cj = (title, fuel = "Diesel") => ({ title, price: 13990, type: "sell", url: "/lisboa/veiculos/carros-usados/citadino/x-" + title.length + "5442331", listTime: "2026-12-29T23:24:01Z", params: { fuel, regdate: "2018", gearbox: "Manual" } });
  assert.deepEqual(readAds(sourceOf("custojusto.pt", "cars"), next({ listItems: [cj("BMW 116  d"), cj("BMW 520 d xDrive"), cj("BMW 118 i Sport", "Gasolina")] }), cars).ads.map((a) => a.title), ["BMW 116 d"]);
  assert.throws(() => readAds(sourceOf("olx.pt", "cars"), "<html>", cars));

  const source = sourceOf("custojusto.pt", "homes");
  const ad = (text, more) => ({ url: "https://x.pt/1", title: "Apartamento T2", price: 1, text, ...more });
  assert.ok(fits(ad("tem piscina"), flatSearch({ extras: ["pool"] }), source));
  assert.ok(!fits(ad("prédio sem elevador nem piscina"), flatSearch({ extras: ["pool"] }), source));
  assert.ok(!fits(ad("", { size: 50 }), flatSearch({ sizeMin: 60 }), source));
});

test("the same ad in two sites is one line, and no site hides the others", () => {
  const ad = (url, more) => ({ url, title: "T2", price: 300000, size: 80, rooms: 2, ...more });
  const list = (domain, ...ads) => ({ domain, ads });
  const imo = "https://www.imovirtual.com/pt/anuncio/t2-ID1a";
  const merged = mergeAds([
    list("imovirtual.com", ad(imo), ad(imo.replace("1a", "1b"), { price: 1 }), ad(imo.replace("1a", "1c"))),
    list("olx.pt", ad(imo), ad("https://www.olx.pt/d/anuncio/x-IDz.html")),
    list("supercasa.pt", ad("https://supercasa.pt/x/i9", { price: 5 })),
  ]);
  assert.deepEqual(merged.map((a) => [a.price, a.urls.length, a.from]), [
    [300000, 2, ["imovirtual.com", "olx.pt"]], // OLX shows it, and has its own copy too
    [5, 1, ["supercasa.pt"]], [1, 1, ["imovirtual.com"]],
    [300000, 1, ["imovirtual.com"]], // two of the same site stay apart: a new building has many alike
  ]);
  assert.equal(adId("https://www.standvirtual.com/carros/anuncio/bmw-ver-d-ID8Q1.html"), adId("https://www.standvirtual.com/carros/anuncio/bmw-d-ID8Q1.html"));
  assert.equal(addPage(merged, [ad(imo), ad("https://supercasa.pt/x/i10")].map((a) => ({ ...a, urls: [a.url] }))).length, 5);
});

test("a saved search only tells what is really new or clearly cheaper", () => {
  const day = 24 * 3600_000;
  const now = 100 * day;
  const lower = (price, than) => price <= than * 0.98;
  const ad = (id, price, more) => ({ url: "https://x.pt/" + id, urls: ["https://x.pt/" + id], from: ["a"], price, ...more });
  const first = news({}, [ad(1, 100, { at: now }), ad(2, 200, { serial: 10 })], ["a"], lower);
  assert.deepEqual([first.fresh, first.cheaper, first.serial], [[], [], { "x.pt": 10 }]); // what you just saw is not news
  const search = { ...first, lastChecked: now };
  const later = news(search, [
    ad(1, 99, { at: now }), ad(2, 150, { serial: 10 }), // a small drop and a big one
    ad(3, 1, { at: now + day }), ad(4, 1, { at: now - 30 * day }), // new, and an old one that moved up
    ad(5, 1, { serial: 11 }), ad(6, 1, { serial: 9 }), ad(7, 1), // by number, and one we can't tell
    ad(8, 1, { at: now + day, from: ["b"] }), // a site that did not answer the first time
  ], ["a", "b"], lower);
  assert.deepEqual(later.fresh.map((a) => a.url.at(-1)), ["3", "5"]);
  assert.deepEqual(later.cheaper.map((a) => [a.url.at(-1), a.before]), [["2", 200]]);
  assert.deepEqual(later.read, ["a", "b"]);
  assert.equal(later.seen["https://x.pt/1"], 100); // small drops add up
  const again = news({ ...later, lastChecked: now + day }, [ad(1, 97.5, { at: now }), ad(3, 1, { at: now + day })], ["a"], lower);
  assert.deepEqual([again.fresh.length, again.cheaper.length], [0, 1]);
  // Each site has its own numbers. One number alone is from an older version, and is of Supercasa.
  const home = (site, serial) => ({ url: `https://${site}/${serial}`, urls: [`https://${site}/${serial}`], from: [site], price: 1, serial });
  const both = news({ lastChecked: now, serial: 900, read: ["supercasa.pt", "comprarcasa.pt"] }, [home("supercasa.pt", 901), home("comprarcasa.pt", 50)], [], lower);
  assert.deepEqual([both.fresh.map((a) => a.serial), both.serial], [[901], { "supercasa.pt": 901, "comprarcasa.pt": 50 }]);
  assert.equal(news({ ...both, lastChecked: now }, [home("comprarcasa.pt", 51)], [], lower).fresh.length, 1);
});

test("searches have a readable name, and go in the saved copy without their ads", () => {
  const f = flatSearch({ max: 600000, rooms: [2, 5], extras: ["lift"], deal: "rent" });
  assert.equal(nameOf(f), "Apartment · to rent · Cascais · T2, T5+ · up to €600,000 · Lift");
  assert.equal(nameOf(cleanFilters({ kind: "cars", make: "bmw", model: "série 1", yearMin: 2015, fuel: "diesel" })), "BMW Série 1 · from 2015 · Diesel");
  assert.equal(nameOf(cleanFilters({ kind: "cars" })), "Cars");
  const ad = { title: "BMW 116 d", price: 13990, currency: "EUR", year: 2018, km: 91000, fuel: "diesel", place: "Loures" };
  assert.equal(adLine(ad), "BMW 116 d · 2018 · €13,990");
  assert.equal(factsOf(ad), "2018 · 91,000 km · Diesel");
  assert.equal(factsOf({ rooms: 2, size: 88.4 }), "T2 · 88 m²");
  assert.equal(areaPrice({ price: 370000, size: 88 }, flatSearch()), "€4,205/m²");
  assert.equal(areaPrice({ price: 900, size: 88 }, f), ""); // not for rents

  const text = makeBackup({ searches: { s: { id: "s", filters: f, createdAt: 5, seen: { x: 1 }, news: ["x"] } } }, 9);
  assert.ok(!text.includes("seen"));
  const copy = readBackup(text);
  let n = 0;
  const added = addSearches({}, copy.searches, () => "n" + n++);
  assert.deepEqual(added, { n0: { id: "n0", filters: f, createdAt: 5, nextCheck: 0, seen: {}, news: [] } });
  assert.deepEqual(addSearches(added, copy.searches, () => "n" + n++), added); // twice changes nothing
  assert.deepEqual(readBackup(JSON.stringify({ app: "PriceWatch", watches: {}, searches: [null, { filters: 1 }, { filters: { kind: "cars", make: "<b>" } }] })).searches, [{ filters: cleanFilters({ kind: "cars" }), createdAt: 0 }]);
});
