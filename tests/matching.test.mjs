import assert from "node:assert/strict";
import test from "node:test";
import { shopsFor, shopsToOpen } from "../extension/lib/items.js";
import { candidates } from "../extension/lib/match/candidates.js";
import { barcode, codesOf } from "../extension/lib/match/codes.js";
import { compare } from "../extension/lib/match/compare.js";
import { gameName } from "../extension/lib/match/games.js";
import { kindOf } from "../extension/lib/match/kinds.js";
import { readJsonLd } from "../extension/lib/readers/jsonld.js";
import { isbnIn } from "../extension/lib/readers/page.js";
import { siteFor } from "../extension/lib/sites.js";
import { searchIn } from "../extension/lib/web/catalog.js";
import { ld, product, page } from "./helpers.mjs";

const jd = (title, more) => page(title, { url: "https://www.jdsports.pt/product/x/1_jdsportspt/", brand: "Nike", ...more });
const foot = (title, more) => page(title, { url: "https://www.footlocker.pt/en/product/model/x/1.html", brand: "Nike", ...more });

test("the same wine of another year is another product", () => {
  const wine = (title, url) => ({ title, url, gtin: "5601989980809" });
  const mine = wine("Vinho Tinto Esporao Reserva 2023 75 Cl", "https://www.garrafeirasoares.pt/pt/x.html");
  assert.equal(compare(mine, wine("Esporão Reserva Tinto 2023", "https://www.portugalvineyards.com/pt/alentejo/931-x.html")), "same");
  assert.equal(compare(mine, wine("Esporão Reserva Tinto 2022", "https://www.portugalvineyards.com/pt/alentejo/931-x.html")), "different");
});

test("barcodes: checked digit by digit, zeros ignored, shop codes refused", () => {
  assert.equal(barcode("5702017829173"), "5702017829173");
  assert.equal(barcode("0889698975933"), barcode("889698975933"));
  assert.equal(barcode("00198966851351"), "198966851351");
  for (const bad of ["5702017829174", "8528067", "0000000000000", "2000000000008", null, "NL-MSH-EN"]) assert.equal(barcode(bad), null, bad);
  assert.equal(readJsonLd(ld({ "@type": "Product", name: "X", sku: "5702017829173", brand: { name: "LEGO" }, offers: { price: 5 } })).gtin, "5702017829173");
  assert.equal(readJsonLd(ld({ "@type": "Product", name: "X", sku: "8528067", offers: { price: 5 } })).gtin, undefined);
});

test("same product: codes prove it, names only suggest it", () => {
  const gtin = "5702017829173";
  assert.equal(compare(page("Soundwave", { gtin }), page("LEGO Icons 10358", { gtin })), "same");
  assert.equal(compare(page("LEGO Bonsai 10281"), page("LEGO® Botanicals - Bonsai Tree 10281")), "same");
  assert.equal(compare(page("LEGO Bonsai 10281"), page("Kit de luz LED para LEGO 10281")), "different");
  assert.equal(compare(page("LEGO Bonsai 10281"), page("LEGO Orquídea 10311")), "different");
  assert.equal(codesOf(page("Casota", { url: "https://www.lego.com/pt-pt/product/snoopy-21368" })).set, "21368");
  assert.equal(codesOf(page("LEGO 10281 + 10311")).set, null);
  assert.equal(compare(page("Perfect Order Elite Trainer Box"), page("Pokémon TCG: Mega Evolution - Perfect Order ETB [EN]")), "maybe");
  for (const other of ["Perfect Order Booster Box", "Perfect Order Elite Trainer Box [JP]", "Pitch Black Elite Trainer Box", "Elite Trainer Box"]) {
    assert.equal(compare(page("Perfect Order Elite Trainer Box"), page(other)), "different", other);
  }
  // Another barcode: only worth asking when the name is the same.
  const other = { gtin: "5702018067772" };
  assert.equal(compare(page("Gem Pack Booster Box", { gtin }), page("Gem Pack Booster Box", other)), "maybe");
  assert.equal(compare(page("Gem Pack Booster Box", { gtin }), page("Gem Pack Booster Bundle", other)), "different");
  assert.equal(compare(page("LEGO Bonsai 10281", { gtin }), page("LEGO Bonsai Tree 10281", other)), "maybe");
});

test("clothes: brand, model, colour and who they are for", () => {
  assert.equal(compare(jd("Nike Zoom Vomero 5", { color: "cinzento" }), foot("Nike Zoom Vomero 5 - Men Shoes", { color: "Grey/Black" })), "maybe");
  assert.equal(compare(jd("Nike Zoom Vomero 5"), foot("Sapatilhas casual de homem Zoom Vomero 5", { brand: "Nike Sportswear" })), "maybe");
  const different = [["Nike Zoom Vomero 5 - Kids Shoes"], ["Nike Zoom Vomero 6"], ["Nike Zoom Pegasus"], ["Nike Zoom Vomero 5", { color: "branco" }], ["Zoom Vomero 5", { brand: "adidas" }]];
  for (const [title, more] of different) assert.equal(compare(jd("Nike Zoom Vomero 5", { color: "cinzento" }), foot(title, more)), "different", title);
  const long = "Pure Platinum/Cinzento Wolf";
  assert.equal(compare(jd("Nike Zoom Vomero 5", { color: "cinzento" }), foot(`Sapatilhas Nike Zoom Vomero 5 para homem - ${long}`, { color: long })), "maybe");
  assert.equal(compare(jd("Nike Club Hoodie"), foot("Nike Club T-Shirt")), "different");
  assert.equal(compare(jd("Nike T-Shirt preta"), foot("Nike T-Shirt black")), "different"); // no name to go by
  assert.equal(compare(jd("adidas Superstar", { brand: "adidas Originals" }), foot("adidas Superstar - Women Shoes", { brand: "adidas" })), "maybe");
  // The maker's code settles it, also by the look of the address.
  assert.equal(compare(jd("Vomero", { mpn: "HV0823-001" }), foot("Nike Zoom V5", { mpn: "HV0823 001" })), "same");
  assert.equal(compare(jd("Vomero", { mpn: "HV0823-001" }), foot("Vomero", { mpn: "HV0823-001", brand: "Puma" })), "different");
});

test("everything else: the model or the full name, never another size", () => {
  const sony = { brand: "Sony" };
  assert.equal(compare(page("Auscultadores Sony WH-1000XM5 Preto", sony), page("SONY WH1000XM5 Headphones black", sony)), "maybe");
  assert.equal(compare(page("Auscultadores Sony WH-1000XM5 Preto", sony), page("Sony WH-1000XM4 preto", sony)), "different");
  assert.equal(compare(page("Galaxy S24 128 GB", { mpn: "SM-S921B" }), page("Samsung Galaxy S24 256GB", { mpn: "SM-S921B" })), "different");
  const ck = { brand: "Calvin Klein" };
  assert.equal(compare(page("CK One Eau de Toilette 100 ml", ck), page("CK One EDT 100ml", ck)), "maybe");
  assert.equal(compare(page("CK One Eau de Toilette 100 ml", ck), page("CK One EDT 50ml", ck)), "different");
  const pens = [page("Pen SanDisk Ultra 256GB USB3.1", { gtin: "619659171957" }), page("Pen SanDisk Ultra 256GB USB3.1", { gtin: "619659154844" })];
  assert.equal(compare(...pens), "different"); // each has its barcode
  assert.equal(compare(page("Pen Ultra Luxe USB3.1", { brand: "SanDisk" }), page("Pen Dual Go USB3.1", { brand: "SanDisk" })), "different");
  assert.equal(compare(page("Mesa"), page("Mesa")), "different"); // one common word is no name
});

test("used cars: the same kilometres, year and model", () => {
  const car = (title, more) => ({ title, url: "https://carmine.pt/carros-usados/x/0c0470a5-61f2-4ccc-84b6-f7bb2608d34f", year: 2021, km: 43323, price: 20000, ...more });
  const a = car("Mercedes-Benz EQA 250 Progressive");
  assert.equal(compare(a, car("Mercedes EQA 250+ de 2021", { price: 21000 })), "same");
  assert.equal(compare({ ...a, km: 43000 }, car("Mercedes EQA 250", { km: 43000 })), "maybe");
  assert.equal(compare(a, car("Mercedes EQA 250", { km: [40000, 49999] })), "maybe");
  for (const other of [{ km: 43324 }, { year: 2020 }, { price: 9000 }, { km: undefined }, { title: "BMW iX1" }]) assert.equal(compare(a, car("Mercedes EQA 250", other)), "different", JSON.stringify(other));
  assert.equal(compare(a, page("Mercedes EQA 250", { year: 2021, km: 43323 })), "different"); // not an ad
});

test("games: same name, platform and region, or it is another product", () => {
  const steam = (title) => page(title, { url: "https://store.steampowered.com/app/1/x" });
  const eneba = (title) => page(title, { url: "https://www.eneba.com/pt/steam-x" });
  const a = steam("The Witcher 3: Wild Hunt");
  assert.equal(kindOf(a), "games");
  for (const title of ["The Witcher III: Wild Hunt (PC) Steam Key GLOBAL", "The Witcher 3 Wild Hunt - PC (GOG) Europe", "The Witcher 3: Wild Hunt"]) assert.equal(compare(a, eneba(title)), "maybe", title);
  for (const title of ["The Witcher 3: Wild Hunt Steam Key TURKEY", "The Witcher 3: Wild Hunt Xbox Live Key EUROPE", "The Witcher 3: Wild Hunt Complete Edition Steam Key", "The Witcher 2 Steam Key GLOBAL", "The Witcher 3: Wild Hunt Steam Account"]) assert.equal(compare(a, eneba(title)), "different", title);
  const disc = (title, more) => page(title, { url: "https://www.pressstart.pt/pt/jogos/x.html", ...more });
  assert.equal(compare(disc("Mario Kart World Switch 2", { gtin: "0045496312345" }), disc("Mario Kart World Nintendo Switch")), "different");
  assert.equal(compare(disc("Lost Ruins PS5", { gtin: "3760328373336" }), page("Jogo PS5 Lost Ruins", { gtin: "3760328373336" })), "same");
  assert.equal(kindOf(page("EA Sports FC 26 - PS5")), "games");
  assert.equal(kindOf(page("LEGO Batman 3 Xbox One")), "games");
  assert.equal(kindOf(page("Comando PS5 DualSense")), "any");
  assert.equal(kindOf(page("TP-Link Switch 8 portas")), "any");
  const urls = ["https://www.pressstart.pt/pt/jogos-ps4/elden-ring-ps4.html", "https://www.pressstart.pt/pt/jogos-ps5/elden-ring-ps5.html", "https://www.pressstart.pt/pt/jogos-ps5/lost-ruins-ps5.html"];
  assert.deepEqual(candidates(urls, page("Elden Ring - PS5")), [urls[1]]);
  const xtralife = (path) => page("Elden Ring", { url: `https://www.xtralife.com/producto/${path}/1` }); // only the address says it
  assert.deepEqual(["elden-ring-ps5", "elden-ring-ps4"].map((path) => compare(page("Elden Ring PS5"), xtralife(path))), ["maybe", "different"]);
  assert.ok(shopsFor([{ ...a, kind: "product" }]).includes("eneba.com"));
});

test("games are looked for in Steam and GOG by name, and in Epic by you", async (t) => {
  const game = (title, url = "https://www.allkeyshop.com/blog/buy-x/") => [{ ...page(title, { url }), kind: "product" }];
  const [item] = game("RimWorld");
  assert.equal(kindOf(item), "games");
  const shops = shopsFor([item]);
  assert.ok(["steampowered.com", "gog.com", "eneba.com"].every((domain) => shops.includes(domain)) && !shops.includes("epicgames.com"));
  const answers = {
    "store.steampowered.com": { items: [{ type: "app", id: 1, name: "RimWorld - Odyssey" }, { type: "app", id: 294100, name: "RimWorld" }, { type: "sub", id: 3, name: "RimWorld" }] },
    "catalog.gog.com": { products: [{ title: "RimWorld", storeLink: "https://www.gog.com/en/game/rimworld" }, { title: "RimWorld - Royalty", storeLink: "https://www.gog.com/en/game/r" }] },
  };
  const asked = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/robots.txt")) return new Response("");
    asked.push(new URL(url));
    return new Response(JSON.stringify(answers[new URL(url).hostname]));
  });
  const find = (home) => searchIn(siteFor(home), { ...item, title: "RimWorld (PC) Steam Key GLOBAL" });
  assert.deepEqual(await find("https://store.steampowered.com/"), ["https://store.steampowered.com/app/294100/"]);
  assert.deepEqual(await find("https://www.gog.com/"), ["https://www.gog.com/en/game/rimworld"]);
  assert.deepEqual(asked.map((url) => url.searchParams.get("term") ?? url.searchParams.get("query")), ["RimWorld", "like:RimWorld"]);
  assert.deepEqual(shopsToOpen([item]).map((s) => [s.name, new URL(s.url).searchParams.get("q")]), [["Epic Games", "RimWorld"]]);
  assert.deepEqual([...shopsToOpen(game("Elden Ring PS5", "https://www.xtralife.com/x")), ...shopsToOpen(game("RimWorld", "https://store.epicgames.com/p/rimworld")), ...shopsToOpen(game("TV", "https://www.worten.pt/tv"))], []);
});

test("a book is looked for in Wook by you, by its ISBN or by its name", () => {
  const book = (more) => [{ ...page("O Palácio das Lágrimas", { url: "https://www.bertrand.pt/livro/x/1", ...more }), kind: "product" }];
  const wook = (offers) => shopsToOpen(offers).map((s) => [s.name, new URL(s.url).searchParams.get("keyword")]);
  assert.deepEqual(wook(book({ gtin: "9789895874125" })), [["Wook", "9789895874125"]]);
  assert.deepEqual(wook(book()), [["Wook", "O Palácio das Lágrimas"]]);
  assert.deepEqual(wook(book({ url: "https://www.wook.pt/livro/x/1" })), []);
  assert.ok(!shopsFor(book()).includes("wook.pt")); // it refuses automatic requests
});

test("the name to search for has no shop, platform or key in it", () => {
  const names = { "The Witcher 3: Wild Hunt - PC (GOG) Europe": "The Witcher 3: Wild Hunt", "EA SPORTS FC™ 26 Steam Key": "EA SPORTS FC 26", "Need for Speed Heat": "Need for Speed Heat", "PC Building Simulator": "PC Building Simulator", "Keystone": "Keystone" };
  assert.deepEqual(Object.keys(names).map(gameName), Object.values(names));
});

test("books: the ISBN decides, and without one the name is only a question", () => {
  const book = (title, gtin) => page(title, { url: "https://www.presenca.pt/products/x", gtin });
  assert.equal(compare(book("Jane Eyre", "9789722345033"), page("Jane Eyre - Charlotte Brontë", { gtin: "9789722345033" })), "same");
  assert.equal(compare(book("Jane Eyre", "9789722345033"), book("Jane Eyre", "9789722350389")), "different"); // another edition
  assert.equal(compare(book("Jane Eyre", "9789722345033"), book("Jane Eyre (capa dura)")), "maybe");
  assert.equal(compare(book("Jane Eyre"), book("Emma")), "different");
  assert.equal(kindOf(book("Funko Loki", "889698615242")), "any");
  const isbn = "9789896762674";
  assert.equal(isbnIn('<b>ISBN:</b> <span>978-989-676-267-4</span><p>9789722345033</p>'), isbn);
  assert.equal(isbnIn(`"ISBN\\u003c\\/strong\\u003e 978-989-676-267-4"`), isbn);
  assert.equal(isbnIn(`<meta property="og:image" content="https://x.pt/500_${isbn}_capa.jpg">`), isbn);
  assert.equal(isbnIn("<p>9789722345033</p>"), null);
});

test("finding clothes, gadgets and cars in a list", () => {
  const urls = ["https://www.jdsports.pt/product/preto-nike-zoom-vomero-5/18209634_jdsportspt/", "https://www.jdsports.pt/product/cinzento-nike-zoom-vomero-5/18209633_jdsportspt/", "https://www.jdsports.pt/product/cinzento-nike-club-hoodie/1_jdsportspt/", "https://s.pt/auscultadores-sony-wh-1000xm5", "https://s.pt/tv-sony-55", "https://s.pt/p/kit/CMP32GX5M2X7200C34.html"];
  assert.equal(candidates(urls, foot("Nike Zoom Vomero 5 - Men Shoes", { color: "grey" }))[0], urls[1]);
  assert.deepEqual(candidates(urls, foot("Nike Zoom Vomero 6 - Men Shoes", { color: "grey" })), []);
  assert.equal(candidates(urls, page("Sony WH1000XM5"))[0], urls[3]);
  assert.deepEqual(candidates(urls, page("Corsair Dominator", { mpn: "CMP32GX5M2X7200C34" })), [urls[5]]);
});

test("finding a product in a shop's list", () => {
  const urls = ["https://s.pt/lego-technic-mota-42238-8931907.html", "https://s.pt/lego-soundwave-10358-8528067.html", "https://s.pt/lego-bonsai-10281-1.html", "https://s.pt/perfect-order-elite-trainer-box", "https://s.pt/perfect-order-booster-box"];
  assert.deepEqual(candidates(urls, page("LEGO Transformers 10358")), [urls[1]]);
  assert.deepEqual(candidates(urls, page("LEGO Bonsai 99999")), []);
  assert.equal(candidates(urls, page("Pokémon Perfect Order ETB"))[0], urls[3]);
  assert.deepEqual(candidates(urls, page("Frigorífico Bosch")), []);
});

test("a colour with its own page is not mixed with the others", () => {
  const variant = (color, page, price, stock) => ({ "@type": "Product", name: `Shirt - ${color}`, color, offers: { url: `https://www2.hm.com/pt_pt/productpage.${page}.html`, price, availability: stock } });
  const html = ld({ "@type": "ProductGroup", name: "Shirt", hasVariant: [variant("Beige", 1001, 9.99, "OutOfStock"), variant("Black", 1002, 19.99, "InStock"), variant("Black", 1002, 19.99, "OutOfStock")] });
  const black = readJsonLd(html, "https://www2.hm.com/pt_pt/productpage.1002.html");
  assert.deepEqual([black.price, black.available, black.color], [19.99, true, "Black"]);
  assert.equal(readJsonLd(html, "https://www2.hm.com/pt_pt/productpage.1003.html").price, 9.99); // not listed: as before
  // Puma: every colour has the same page, with another query.
  const swatch = (color, id, price) => ({ "@type": "Product", color, offers: { price, url: `https://eu.puma.com/pt/en/pd/trinity/400230?swatch=${id}` } });
  const puma = ld({ "@type": "ProductGroup", name: "Trinity", hasVariant: [swatch("White", "01", 60), swatch("Black", "02", 47)] });
  assert.equal(readJsonLd(puma, "https://eu.puma.com/pt/en/pd/trinity/400230?swatch=02").price, 47);
  assert.equal(readJsonLd(puma, "https://eu.puma.com/pt/en/pd/trinity/400230").price, 60);
  // Adidas: other colours come first, with no price, and each size has its own query.
  const adidas = ld({ "@type": "ProductGroup", name: "Jersey", hasVariant: [{ name: "Other", url: "/other/KB2.html" }, { name: "Jersey (S)", url: "https://www.adidas.pt/jersey/KB1.html?forceSelSize=S", offers: { price: 150 } }] });
  assert.equal(readJsonLd(adidas, "https://www.adidas.pt/jersey/KB1.html").price, 150);
});
