import assert from "node:assert/strict";
import test from "node:test";
import { ReadError } from "../extension/lib/errors.js";
import { shopsFor, tabOf } from "../extension/lib/items.js";
import { barcode } from "../extension/lib/match/codes.js";
import { compare } from "../extension/lib/match/compare.js";
import { kindOf } from "../extension/lib/match/kinds.js";
import { cleanPhoto } from "../extension/lib/photos.js";
import { readJsonLd, readMeta } from "../extension/lib/readers/jsonld.js";
import { parsePrice } from "../extension/lib/readers/price.js";
import { readKobo, readMicrodata, readPiscaPisca, readSapo, readStandvirtual, readSteam } from "../extension/lib/readers/shops.js";
import { mergeAds } from "../extension/lib/search/ads.js";
import { siteFor, SITES } from "../extension/lib/sites.js";
import { readPage } from "../extension/lib/web/fetcher.js";
import { ld, read, page, at } from "./helpers.mjs";

test("parsePrice handles Portuguese and English formats", () => {
  const cases = { "1.299,99 €": 1299.99, "1,299.99": 1299.99, "37.96": 37.96, "5.000": 5000, "4999": 4999, "12,5": 12.5, "0": null, "": null };
  for (const [text, expected] of Object.entries(cases)) assert.equal(parsePrice(text), expected, text);
});

test("readJsonLd finds products in graphs and skips broken blocks", () => {
  const html = '<script type="application/ld+json">{bad</script>' + ld({ "@graph": [{ "@type": "WebSite" }, { "@type": "Product", name: "A &amp; B", offers: { price: "10.50", priceCurrency: "EUR", availability: "http://schema.org/InStock" } }] });
  assert.deepEqual(readJsonLd(html), { title: "A & B", price: 10.5, currency: "EUR", available: true });
});

test("readJsonLd prefers an available offer over a cheaper sold-out one", () => {
  const html = ld({ "@type": "Product", name: "X", offers: [{ price: 5, availability: "OutOfStock" }, { price: 9 }] });
  assert.equal(readJsonLd(html).price, 9);
  assert.throws(() => readJsonLd("<html></html>"), ReadError);
});

test("readJsonLd falls back to meta tags and drops the shop name", () => {
  const html = `<meta property="og:title" content="Booster Box &raquo; Pokebox"><meta content='12,90' property="product:price:amount"><meta property="product:availability" content="out of stock">`;
  assert.deepEqual(readJsonLd(html), { title: "Booster Box", price: 12.9, currency: "EUR", available: false });
});

test("car ads: each format, and never another car's price", () => {
  const sv = (advert) => `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { advert } } })}</script>`;
  assert.deepEqual(readStandvirtual(sv({ title: "Scénic", status: "ACTIVE", price: { value: "4750", currency: "EUR" } })), { title: "Scénic", price: 4750, currency: "EUR", available: true });
  assert.equal(readStandvirtual(sv({ title: "Scénic", status: "REMOVED", price: { value: "4750", currency: "EUR" } })).available, false);
  assert.equal(readPiscaPisca('<meta property="og:description" content="Mercedes-Benz C 220 - Familiar - 14 290€ - Diesel">').price, 14290);
  assert.equal(readPiscaPisca('<meta property="og:description" content="Fiat Punto 1.3 - Familiar - 4290€ - Diesel">').title, "Fiat Punto 1.3");
  const card = '<div class="price"> <span>33.699<small>€</small></span></div>';
  const other = `<div itemprop="itemListElement">${card}</div>`;
  assert.equal(readSapo(`<meta property="og:title" content="BMW X3 de 2021 - SAPO Auto">${card.replace("33.699", "19.499")}${other}`).price, 19499);
  assert.equal(readJsonLd(ld({ "@type": "Vehicle", name: "Audi", offers: { price: 900 } })).price, 900);
  for (const reader of [readStandvirtual, readPiscaPisca]) assert.throws(() => reader("<html></html>"), (e) => e.key === "errNoPrice");
  assert.throws(() => readSapo(other), (e) => e.key === "errNoPrice");
});

test("sizes: available while any size is, and only when the price is the same", () => {
  const v = (name, price, stock) => ({ "@type": "Product", name, offers: { price, priceCurrency: "EUR", availability: stock } });
  const group = (...hasVariant) => readJsonLd(ld({ "@type": "ProductGroup", name: "Suit", hasVariant }));
  assert.deepEqual(group(v("Suit / 42", 425, "OutOfStock"), v("Suit / 44", 425, "InStock")), { title: "Suit", price: 425, currency: "EUR", available: true });
  assert.equal(group(v("Suit / 42", 425, "OutOfStock"), v("Suit / 44", 425, "SoldOut")).available, false);
  // A pack and a box are different things: keep to the first, as named.
  assert.deepEqual(group(v("Pack", 5, "OutOfStock"), v("Box", 90, "InStock")), { title: "Pack", price: 5, currency: "EUR", available: false });
});

test("what each page says about the product", () => {
  const offers = { price: 90, priceCurrency: "EUR" };
  const size = (n) => ({ "@type": "Product", name: `Vomero ${n}`, mpn: "HV0823-001", color: "Grey", offers });
  const { mpn, color, brand, gtin } = readJsonLd(ld({ "@type": "ProductGroup", name: "Vomero", brand: { name: "Nike" }, hasVariant: [size(42), { ...size(43), gtin: "5702017829173" }] }));
  assert.deepEqual([mpn, color, brand, gtin], ["HV0823-001", "Grey", "Nike", undefined]); // the barcode is of one size
  const vehicle = { "@type": ["Product", "Car"], name: "Audi", dateVehicleFirstRegistered: "2022-03", mileageFromOdometer: { value: 77000 }, offers };
  assert.deepEqual([readJsonLd(ld(vehicle)).year, readJsonLd(ld(vehicle)).km], [2022, 77000]);
  const olx = ld({ "@type": "Vehicle", name: "Alfa", productionDate: "2011", offers }) + '{\\"key\\":\\"quilometros\\",\\"value\\":\\"153.000 km\\",\\"normalizedValue\\":\\"153000\\"}';
  assert.deepEqual([readJsonLd(olx).year, readJsonLd(olx).km], [2011, 153000]);
  assert.equal(kindOf(page("Sapatilhas Puma")), "clothes");
  assert.equal(kindOf(page("Bola", { url: "https://www.elcorteingles.pt/moda-homem/x/" })), "clothes");
  assert.equal(kindOf(page("Champô")), "any");
});

test("the shop's own words are taken out of the name", () => {
  const html = (title) => `<meta property="og:title" content="${title}"><meta property="product:price:amount" content="19.99">`;
  const read = (domain, title, data = "") => readPage(SITES.find((s) => s.domain === domain), data + html(title), `https://${domain}/x`).title;
  assert.equal(read("xtralife.com", "Comprar Elden Ring PS4 Edición Estándar", ld({ "@type": "Product", name: "Elden Ring", offers: { price: 19.99 } })), "Elden Ring PS4 Edición Estándar");
  assert.equal(read("penguinlivros.pt", "Dia D - Penguin Livros"), "Dia D");
  assert.equal(compare(page("Elden Ring - PS4"), page("Elden Ring PS4 Edición Estándar", { url: "https://www.xtralife.com/producto/elden-ring/1" })), "maybe");
});

test("Steam and Kobo keep the price in their own data", () => {
  const steam = (data) => JSON.stringify({ 1: { success: true, data } });
  assert.deepEqual(readSteam(steam({ name: "ELDEN RING", price_overview: { currency: "EUR", final: 3899 } })), { title: "ELDEN RING", price: 38.99, currency: "EUR", available: true });
  assert.equal(readSteam(steam({ name: "X", header_image: "https://s.com/header.jpg", price_overview: { currency: "EUR", final: 100 } })).photo, "https://s.com/header.jpg");
  for (const text of [steam({ name: "Dota 2", is_free: true }), JSON.stringify({ 1: { success: false } }), "<html>", "null"]) assert.throws(() => readSteam(text), ReadError);
  assert.match(siteFor("https://store.steampowered.com/app/1/").source("https://store.steampowered.com/app/1245620/ELDEN_RING/"), /appids=1245620&cc=pt/);
  const kobo = `<meta property="og:title" content="O Jantar eBook por Freida McFadden - EPUB"/>productPriceDetail\\":{\\"vipPrice\\":{\\"currency\\":\\"EUR\\",\\"price\\":12.99},\\"ourPrice\\":{\\"currency\\":\\"EUR\\",\\"price\\":13.99}} \\"isbn\\":\\"9789895708895\\"`;
  assert.deepEqual(readKobo(kobo), { title: "O Jantar", price: 13.99, currency: "EUR", available: true, gtin: "9789895708895" });
  assert.throws(() => readKobo("<html>"), ReadError);
});

test("reads prices marked in the page, and entities with accents", () => {
  const html = '<title>Colar Cora&ccedil;&atilde;o Z&eacute;lia | Desigual.com</title><meta itemprop="name" content="Desigual"><meta itemprop="price" content="99.95"/><meta itemprop="priceCurrency" content="EUR"/><link itemprop="availability" href="http://schema.org/OutOfStock"/>';
  assert.deepEqual(readMicrodata(html), { title: "Colar Coração Zélia", price: 99.95, currency: "EUR", available: false });
  assert.throws(() => readMicrodata("<html></html>"), ReadError);
  assert.equal(readMeta('<meta property="og:title" content="Osso"><meta property="product:price:amount" content="1.56">').price, 1.56);
  assert.equal(parsePrice(16.0325), 16.03);
  assert.equal(readJsonLd(ld({ "@type": "Product", name: "X", Offers: [{ price: "129.90" }] })).price, 129.9);
});

test("corrects what a shop is known to publish wrong", () => {
  const page = (name, offer) => ld({ "@type": "Product", name, offers: { price: 60, ...offer } });
  const read = (url, name, offer) => readPage(siteFor(url), page(name, offer), url);
  assert.equal(read("https://www.timberland.com/pt-pt/p/bota-TB0A5M5NEEQ", "Bota", { priceCurrency: "USD" }).currency, "EUR");
  assert.equal(read("https://www.kikocosmetics.com/pt-pt/p/x-1/", "Blush", { availability: "OutOfStock" }).available, true);
  const douglas = '<meta property="og:title" content="DIOR Sauvage compre online em douglas.pt | DOUGLAS"><meta itemprop="price" content="84"><meta itemprop="gtin13" content="3348901292276">';
  const sauvage = readPage(siteFor("https://www.douglas.pt/p/x-1"), douglas, "https://www.douglas.pt/p/x-1");
  assert.deepEqual([sauvage.title, sauvage.price, sauvage.gtin], ["DIOR Sauvage", 84, "3348901292276"]);
  assert.equal(read("https://www.lanidor.com/pt/x/prd/1/5", "Camisola | LANIDOR").title, "Camisola");
  assert.equal(read("https://www.staples.pt/pt/pt/x-1", "Godés em Branco em staples.pt.").title, "Godés em Branco");
  assert.equal(read("https://www.lanidor.com/pt/x/prd/1/5", "Creme | 50 ml").title, "Creme | 50 ml");
});

test("a home is read from each way agencies write its price", () => {
  const at = (domain, path, html) => readPage(siteFor(`https://${domain}`), html, `https://${domain}${path}`);
  const listing = { "@type": "RealEstateListing", name: "Apartamento T2 / Lisboa" };
  const home = { title: "Apartamento T2 / Lisboa", price: 420000, currency: "EUR", available: true, home: true };
  assert.deepEqual(at("www.era.pt", "/imovel/x-441260088", ld({ ...listing, offers: { "@type": "Offer", price: 420000 } })), home);
  // The offer has its own place, and the page writes "+" in another way.
  const apart = ld({ "@graph": [{ ...listing, offers: { "@id": "#offer" } }, { "@id": "#offer", "@type": "Offer", price: 420000, priceSpecification: { price: 4910.71 } }] });
  assert.deepEqual(at("supercasa.pt", "/venda/i2086384", apart.replace("ld+json", "ld&#x2B;json")), home);
  assert.deepEqual(at("casayes.pt", "/pt/imovel/x/Alg", ld({ ...listing, mainEntity: { "@type": "Offer", price: 420000, priceCurrency: "EUR" } })), home);
  assert.deepEqual(at("casa.sapo.pt", "/x.html", ld({ "@type": "RealEstateListing", mainEntity: { name: listing.name }, offers: { price: ["420.000 €"], priceCurrency: ["€"] } })), home);
  assert.deepEqual(at("www.kwportugal.pt", "/pt/Imovel/x/1/2", ld({ ...listing, price: "420.000€", priceCurrency: "EUR" })), home);
  const iad = `<meta property="og:title" content="${listing.name}">`;
  assert.deepEqual(at("www.iadportugal.pt", "/anuncio/x/r1", iad + ld({ "@graph": [{ "@type": "Offer", price: "420 000 €" }, { "@type": "Offer", price: 9 }] })), home);
  assert.throws(() => at("www.iadportugal.pt", "/anuncio/x/r1", iad + ld([{ "@type": "Offer" }, { "@type": "Offer", price: 9 }])), ReadError); // price on request
  // An agency that is not listed.
  assert.deepEqual(at("agencia.example", "/casa", ld({ ...listing, offers: { price: 420000 } })), home);
  assert.equal(at("www.decisoesesolucoes.com", "/x", `<meta property="og:title" content="Terreno , Aveiro, , Venda - DECISÕES E SOLUÇÕES">` + ld({ "@type": "Product", name: "Terreno", offers: { price: 43000 } })).title, "Terreno, Aveiro, Venda");
});

test("homes are told from cars and other things on sites that sell everything", () => {
  const ad = (url, node) => readPage(siteFor(url), ld({ "@type": "Product", name: "X 109,00 m2 | T3 para arrendar | CustoJusto.pt", offers: { price: 900 }, ...node }), url);
  const olx = "https://www.olx.pt/d/anuncio/x-ID1.html";
  assert.equal(ad(olx, { category: "https://www.olx.pt/imoveis/apartamento-casa-a-venda/" }).home, true);
  assert.equal(ad(olx, { category: "https://www.olx.pt/carros-motos-e-barcos/carros/" }).home, undefined);
  const custoJusto = ad("https://www.custojusto.pt/lisboa/imobiliario/apartamentos/x-45172039");
  assert.deepEqual([custoJusto.home, custoJusto.title], [true, "X 109,00 m2"]);
  const facebook = "https://www.facebook.com/marketplace/item/1/";
  assert.equal(ad(facebook, { category: "1468271819871448" }).home, true);
  const car = ad(facebook, { category: "807311116002614" });
  assert.deepEqual([car.home, car.car], [undefined, true]);

  const page = (url, more) => ({ kind: "product", title: "X", url, price: 900, ...more });
  assert.equal(tabOf(page(olx)), "products");
  assert.equal(tabOf(page(olx, { home: true })), "homes");
  assert.equal(tabOf(page(olx, { km: 90000 })), "cars");
  assert.equal(tabOf(page(facebook, { car: true })), "cars");
  assert.equal(tabOf(page("https://www.standvirtual.com/carros/anuncio/x-ID1.html")), "cars");
  assert.equal(tabOf(page("https://www.era.pt/imovel/x-441260088")), "homes");
  assert.equal(tabOf({ kind: "flight", url: "https://www.google.com/travel/flights?q=x" }), "flights");
  assert.deepEqual([kindOf(page(olx)), kindOf(page(olx, { km: 90000 })), kindOf(page(olx, { car: true }))], ["ads", "cars", "cars"]);
  assert.equal(kindOf(page(facebook)), "ads");
  // There is only one of each, so no shop is searched and two are never the same.
  for (const one of [page(olx, { home: true }), page(facebook), page("https://supercasa.pt/x/i1")]) {
    assert.deepEqual(shopsFor([one]), []);
    assert.equal(compare(one, one), "different");
  }
});

test("Vinted: the price of the seller, and whether it is still for sale", () => {
  const page = (closed, buy, reserved, price = "1.005,50 €") => `<meta property="og:title" content="Camisa &amp; cal&#xE7;as | Vinted"/><div data-testid="item-price"><p class="x">${price}</p></div><button aria-label="1.060 € incluindo a taxa Vinted"></button><script>self.__next_f.push([1,"{\\"is_closed\\":${closed},\\"can_buy\\":${buy},\\"currency\\":\\"EUR\\",\\"is_reserved\\":${reserved}}"])</script>`;
  const read = (...state) => readPage(siteFor("https://www.vinted.pt/"), page(...state), "https://www.vinted.pt/items/1-x");
  assert.deepEqual(read(false, true, false), { title: "Camisa & calças", price: 1005.5, currency: "EUR", available: true });
  assert.deepEqual([read(true, false, false), read(false, false, false), read(false, true, true)].map((r) => r.available), [false, false, false]);
  assert.throws(() => readPage(siteFor("https://www.vinted.pt/"), "<html></html>", "https://www.vinted.pt/items/1-x"), (e) => e.key === "errNoPrice");
});

test("Xbox: the price for everyone, and not the one for who has Game Pass", () => {
  const offer = (listPrice, eligibility, ...availabilityActions) => ({ price: { listPrice, currency: "EUR", eligibilityInfo: { eligibility }, availabilityActions } });
  const state = { core2: { products: {
    productSummaries: { "9ABC": { title: "Forza Horizon 5" } },
    availabilitySummaries: { "9ABC": { "0010": { a: offer(29.99, "Remediation", "Purchase"), b: offer(39.99, "None", "Purchase"), c: offer(9.99, "None", "Details") }, "0017": { d: offer(0, "None", "Purchase") } }, OTHER: { "0010": { e: offer(1, "None", "Purchase") } } },
  } } };
  const url = "https://www.xbox.com/pt-PT/games/store/forza-horizon-5/9abc";
  const html = (data) => `<script>\n window.__PRELOADED_STATE__ = ${JSON.stringify(data)};\n window.env = {};</script>`;
  const { title, price, currency } = readPage(siteFor(url), html(state), url);
  assert.deepEqual([title, price, currency], ["Forza Horizon 5", 39.99, "EUR"]);
  assert.equal(readPage(siteFor(url), ld({ "@type": "Product", name: "Elden Ring", offers: { price: 38.99 } }) + html(state), url).price, 38.99);
  for (const other of [html({}), "<html></html>"]) assert.throws(() => readPage(siteFor(url), other, url), (e) => e.key === "errNoPrice");
});

test("Wook says the price and the ISBN of a book", () => {
  const url = "https://www.wook.pt/livro/o-palacio-das-lagrimas/33915120";
  const html = `<meta property="og:title" content="O Palácio das Lágrimas de José Rodrigues dos Santos - Livro - WOOK">` + ld({ "@context": "http://schema.org/", "@type": "Book", additionalType: "http://schema.org/Product", name: "O Palácio das Lágrimas", url, offers: { price: "24.75" }, isbn: "9789895874125", type: "Book" });
  const { title, price, currency, gtin } = readPage(siteFor(url), html, url);
  assert.deepEqual({ title, price, currency, gtin }, { title: "O Palácio das Lágrimas", price: 24.75, currency: "EUR", gtin: "9789895874125" });
});

test("photos are shown from the sites that allow it, at the size of a card", () => {
  const apollo = "https://ireland.apollo.olxcdn.com/v1/files/abc-PT/image";
  for (const end of ["", ";s=1200x0", ";s=320x240"]) assert.equal(cleanPhoto(apollo + end), apollo + ";s=640x480");
  assert.equal(cleanPhoto("https://prod-images.custojusto.pt/gallery/1-x.jpg"), "https://prod-images.custojusto.pt/play/1-x.jpg");
  for (const url of [null, undefined, "", "x", "http://x.pt/1.jpg", "javascript:alert(1)", "data:image/png;base64,AA", "https://static.piscapisca.pt/m_1.jpg", "https://x.pt/" + "a".repeat(1000)]) assert.equal(cleanPhoto(url), null, url);

  const page = (url, html = "") => readPage(siteFor(url), `<meta property="og:image" content="https://x.pt/a.jpg?a=1&amp;b=2">` + ld({ "@type": "Product", name: "X", offers: { price: 900 } }) + html, url);
  assert.equal(page("https://www.custojusto.pt/lisboa/imobiliario/apartamentos/x-45172039").photo, "https://x.pt/a.jpg?a=1&b=2");
  assert.equal(page("https://www.olx.pt/d/anuncio/x-ID1.html").photo, "https://x.pt/a.jpg?a=1&b=2");
  assert.equal(page("https://www.worten.pt/produtos/x-1").photo, undefined); // products have none, except games
  assert.equal(page("https://www.gog.com/en/game/x").photo, "https://x.pt/a.jpg?a=1&b=2");

  const uncle = "https://www.autouncle.pt/pt/d/1-usado-x";
  const banner = `<meta property="og:image" content="https://autouncle-rating-banners.s3.amazonaws.com/1.jpg">`;
  assert.equal(readPage(siteFor(uncle), banner + ld({ "@type": "Car", name: "X", image: ["https://images.autouncle.com/1.jpg"], offers: { price: 900 } }), uncle).photo, "https://images.autouncle.com/1.jpg");

  const ad = (url, photos) => ({ url, title: "T2", price: 1, size: 80, rooms: 2, photos });
  const [one] = mergeAds([{ domain: "a", ads: [ad("https://a.pt/1", [])] }, { domain: "b", ads: [ad("https://b.pt/1", ["https://b.pt/1.jpg"])] }]);
  assert.deepEqual(one.photos, ["https://b.pt/1.jpg"]); // from the site that has them
});
