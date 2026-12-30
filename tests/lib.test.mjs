import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { LANGUAGES, setLanguage, storeError, errorText } from "../extension/lib/i18n.js";
import { parsePrice, readJsonLd, readPiscaPisca, readSapo, readStandvirtual, ReadError, readMicrodata, readMeta, readKobo, readSteam, isbnIn } from "../extension/lib/readers.js";
import { applyProduct, highlights, priceLevel, trend } from "../extension/lib/engine.js";
import { parseRobots, isAllowed } from "../extension/lib/robots.js";
import { followedSites, groupSites, groupWatches, matches, typeOf } from "../extension/lib/groups.js";
import { cleanUrl, FLIGHTS, INTERVALS, intervalFor, pastedUrl, siteFor, isActiveHour, GROUPS, SITES } from "../extension/lib/sites.js";
import { cleanKey, cleanPhone, composeMessage, sendWhatsApp } from "../extension/lib/whatsapp.js";
import { readPage, readUrl, BlockedError } from "../extension/lib/fetcher.js";
import { barcode, candidates, codesOf, compare, kindOf } from "../extension/lib/match.js";
import { addresses } from "../extension/lib/catalog.js";
import { placeCode, placeName, placeOptions } from "../extension/lib/airports.js";
import { checkedFlight, daysLeft, flightAbout, flightTitle, findSellers, datesAround, findDates, readDates, flightUrl, isOver, legShort, legText, readFares, readFlight, readSellers, testKey, timeText } from "../extension/lib/flights.js";
import { addBackup, addSearches, makeBackup, readBackup } from "../extension/lib/backup.js";
import { cleanPhoto } from "../extension/lib/photos.js";
import { adId, addPage, cleanFilters, findMake, findPlace, fits, mergeAds, namesModel, news, PLACES, plan, readAds, searchKey, SOURCES } from "../extension/lib/search.js";
import { isUsed, USED_SITES, usedAds, usedSearch } from "../extension/lib/secondhand.js";
import { listenToRequests, startRequest } from "../extension/lib/meter.js";
import { count, dayKey, lastDays, newDay, oldDays, pausesOf, priceChanges, ranked, sizeText, spentText, total } from "../extension/lib/stats.js";
import { SANTOGAL_CODES } from "../extension/lib/codes.js";
import { adLine, areaPrice, factsOf, nameOf } from "../extension/lib/searchtext.js";
import { join, shopsFor, tabOf, toItems, twinOf, withoutSearches } from "../extension/lib/items.js";

setLanguage("en");

test("both languages have the same keys and placeholders, and Portuguese is the default", () => {
  const holes = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();
  const { pt, en } = LANGUAGES;
  assert.deepEqual(Object.keys(pt).sort(), Object.keys(en).sort());
  for (const key of Object.keys(pt)) assert.equal(holes(pt[key]), holes(en[key]), key);
  assert.equal(setLanguage(undefined), "pt");
  const stored = storeError(new ReadError("errRefused", { status: 403 }));
  assert.match(errorText(stored), /recusou .*403/);
  setLanguage("en");
  assert.match(errorText(stored), /refused .*403/);
});

test("every text used in the code exists", () => {
  const dir = new URL("../extension/", import.meta.url);
  const used = new Set();
  for (const file of fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(js|html)$/.test(f) && !f.endsWith("i18n.js"))) {
    const text = fs.readFileSync(new URL(file.replaceAll("\\", "/"), dir), "utf8");
    for (const m of text.matchAll(/\bt\("(\w+)"|data-t="(\w+)"|(?:App|Read|Blocked)Error\("(\w+)"/g)) used.add(m[1] ?? m[2] ?? m[3]);
  }
  assert.ok(used.size > 60);
  const all = Object.keys(LANGUAGES.pt);
  for (const key of used) assert.ok(key.endsWith("_") && !(key in LANGUAGES.pt) ? all.some((k) => k.startsWith(key)) : key in LANGUAGES.pt, key); // t("fuel_" + name)
});

const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;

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

test("every listed shop has a link, a description and permission in the manifest", () => {
  const manifest = JSON.parse(fs.readFileSync(new URL("../extension/manifest.json", import.meta.url), "utf8"));
  for (const site of SITES) {
    assert.ok(manifest.host_permissions.includes(new URL(site.home).origin + "/*"), site.name);
    assert.equal(siteFor(site.home), site);
    assert.ok(GROUPS[site.group] in LANGUAGES.pt);
  }
  const visited = manifest.content_scripts.flatMap((c) => c.matches);
  assert.deepEqual(visited, SITES.filter((s) => s.visitOnly).map((s) => (s.domain === "facebook.com" ? s.home : new URL(s.home).origin + "/") + "*"));
});

test("the new types of shop look for an item only in shops of that type", () => {
  const offer = (url, title, more) => ({ kind: "product", url, title, currency: "EUR", history: [], ...more });
  assert.equal(kindOf({ url: "https://www.garrafeiranacional.com/2016-tinto.html", title: "2016 Tinto" }), "drinks");
  assert.equal(kindOf({ url: "https://www.salaomusical.com/pt/1-x.html", title: "Hohner Corona II" }), "music");
  assert.equal(kindOf({ url: "https://bikezone.pt/meias/1-x.html", title: "Meias Troy Lee" }), "clothes");
  assert.deepEqual(shopsFor([offer("https://www.garrafeiranacional.com/2016-tinto.html", "2016 Tinto")]), ["garrafeirasoares.pt", "portugalvineyards.com"]);
  assert.deepEqual(shopsFor([offer("https://www.santogal.pt/bmw/ix/3118410/", "BMW iX", { used: true })]), []);
});

test("the same wine of another year is another product", () => {
  const wine = (title, url) => ({ title, url, gtin: "5601989980809" });
  const mine = wine("Vinho Tinto Esporao Reserva 2023 75 Cl", "https://www.garrafeirasoares.pt/pt/x.html");
  assert.equal(compare(mine, wine("Esporão Reserva Tinto 2023", "https://www.portugalvineyards.com/pt/alentejo/931-x.html")), "same");
  assert.equal(compare(mine, wine("Esporão Reserva Tinto 2022", "https://www.portugalvineyards.com/pt/alentejo/931-x.html")), "different");
});

test("an ad keeps the part of its address that says which one it is", () => {
  assert.equal(cleanUrl("https://comprarcasa.pt/imovel/moradia/t3/usado?id=110661&utm_source=x"), "https://comprarcasa.pt/imovel/moradia/t3/usado?id=110661");
  assert.equal(cleanUrl("https://www.santogal.pt/honda/zr-v/3040825/?ref=1"), "https://www.santogal.pt/honda/zr-v/3040825/");
});

test("Zara and Massimo Dutti keep the part of the address that sets the colour and the price", () => {
  assert.equal(cleanUrl("https://www.massimodutti.com/pt/camisola-l05692578?pelement=62516493&utm_source=x&foo=1#a"), "https://www.massimodutti.com/pt/camisola-l05692578?pelement=62516493");
  assert.equal(cleanUrl("https://www.zara.com/pt/pt/camisola-p02142192.html?v1=610871100&v2=5"), "https://www.zara.com/pt/pt/camisola-p02142192.html?v1=610871100");
});

test("Fnac is never fetched, and its tracking parameters are dropped", async (t) => {
  const fetched = t.mock.method(globalThis, "fetch", async () => new Response(""));
  await assert.rejects(readUrl("https://www.fnac.pt/Livro/a123"), (e) => e.key === "errVisitOnly");
  assert.equal(fetched.mock.callCount(), 0);
  assert.equal(cleanUrl("https://www.fnac.pt/Livro/a123?oref=x#y"), "https://www.fnac.pt/Livro/a123");
});

const product = (target = null) => ({ title: "TV", url: "https://x.pt/tv", target, history: [] });
const read = (price, available = true) => ({ title: "TV", price, currency: "EUR", available });

test("target alert fires once, and again only after the price goes back up", () => {
  const w = product(100);
  assert.equal(applyProduct(w, read(120), 1).length, 0);
  assert.equal(applyProduct(w, read(99), 2)[0].title, "Target price reached");
  assert.equal(applyProduct(w, read(99), 3).length, 0);
  assert.equal(applyProduct(w, read(130), 4).length, 0);
  assert.equal(applyProduct(w, read(100), 5)[0].title, "Target price reached");
  assert.deepEqual(w.history.map((h) => h.p), [120, 99, 130, 100]);
});

test("no target alert while sold out, alert when it is back", () => {
  const w = product(100);
  assert.equal(applyProduct(w, read(90, false), 1).length, 0);
  assert.equal(applyProduct(w, read(90, true), 2).length, 1);
});

test("new lowest price alerts without a target", () => {
  const w = product();
  applyProduct(w, read(50), 1);
  applyProduct(w, read(60), 2);
  assert.equal(applyProduct(w, read(55), 3).length, 0);
  assert.equal(applyProduct(w, read(45), 4)[0].title, "New lowest price");
});

test("small drops add up before you are told", () => {
  const w = product();
  const told = [100, 99.99, 99, 98.5, 97.9, 97, 95].map((price, i) => applyProduct(w, read(price), i + 1).length);
  assert.deepEqual(told, [0, 0, 0, 0, 1, 0, 1]);
  const old = { ...product(), price: 60, history: [{ t: 1, p: 50 }, { t: 2, p: 60 }] }; // followed before this rule
  assert.equal(applyProduct(old, read(49.5), 3).length, 0);
  assert.equal(applyProduct(old, read(49), 4).length, 1);
});

test("back in stock: one alert, also when it comes back cheaper, and not when another shop had it", () => {
  const titles = (events) => events.map((e) => e.title);
  const w = product();
  applyProduct(w, read(100), 1);
  assert.deepEqual(applyProduct(w, read(70, false), 2), []);
  assert.deepEqual(titles(applyProduct(w, read(70), 3)), ["📦 Back in stock"]);
  assert.deepEqual(applyProduct(w, read(70), 4), []);
  assert.deepEqual(applyProduct(w, read(69.5), 5), []);
  const wanted = product(80);
  applyProduct(wanted, read(70, false), 1);
  assert.deepEqual(titles(applyProduct(wanted, read(70), 2)), ["Target price reached"]);
  const shop = (price, available) => ({ url: "https://y.pt/tv", price, available, history: [{ t: 1, p: price }] });
  for (const [other, n] of [[shop(60, true), 0], [shop(90, true), 1], [shop(60, false), 1]]) {
    const out = product();
    applyProduct(out, read(70, false), 1);
    assert.equal(applyProduct(out, read(70), 2, [other]).length, n);
  }
});

test("absurd prices wait for a second confirmation", () => {
  const w = product(500);
  applyProduct(w, read(1000), 1);
  assert.match(applyProduct(w, read(1), 2)[0].title, /Unusual/);
  assert.equal(w.price, 1000);
  applyProduct(w, read(1000), 3);
  assert.equal(w.pending, undefined);
  applyProduct(w, read(100), 4);
  assert.equal(applyProduct(w, read(100), 5)[0].title, "Target price reached");
});

test("trend looks at the last 30 days only", () => {
  const D = 86_400_000;
  const now = 100 * D;
  assert.equal(trend({ price: 80, history: [{ t: 10 * D, p: 200 }, { t: 60 * D, p: 100 }, { t: 90 * D, p: 80 }] }, now).from, 100);
  assert.equal(trend({ price: 80, history: [{ t: 95 * D, p: 80 }] }, now).ratio, 0);
});

test("price levels", () => {
  const D = 86_400_000;
  const at = (days, ...prices) => priceLevel({ price: prices.at(-1), history: prices.map((p, i) => ({ t: (100 - days) * D + i * D, p })) }, 100 * D);
  assert.equal(at(5, 100), "same");
  assert.equal(at(5, 100, 99.5), "same");
  assert.equal(at(5, 100, 120), "up");
  assert.equal(at(5, 100, 80), "down"); // too early to call it a record
  assert.equal(at(20, 100, 80), "record");
  assert.equal(at(20, 100, 70, 80), "down");
  assert.equal(at(60, 100, 80), "record"); // still the lowest, though it did not move lately
  assert.equal(at(60, 100), "same");
});

test("highlights: reached targets first, then big moves, small ones left out", () => {
  const w = (id, from, price, more = {}) => ({ id, kind: "product", title: id, price, currency: "EUR", history: [{ t: 1, p: from }, { t: 2, p: price }], ...more });
  const rows = highlights([w("small", 100, 98), w("up", 100, 110), w("down", 100, 50), w("goal", 100, 99, { targetMet: true })], 3);
  assert.deepEqual(rows.map((r) => r.title), ["goal", "down", "up"]);
  const D = 86_400_000;
  const car = w("car", 4000, 3000, { used: true, history: [{ t: 0, p: 4000 }, { t: 39 * D, p: 3000 }] });
  assert.equal(highlights([car], 40 * D)[0].level, "down");
});

test("robots rules: wildcard group, wildcards, anchors, longest match", () => {
  const rules = parseRobots("User-agent: Bad\nDisallow: /\n\nUser-agent: *\nDisallow: /search\nDisallow: /*?page=\nDisallow: /x\nAllow: /x/ok$");
  const ok = (path) => isAllowed(rules, "https://a.pt" + path);
  assert.equal(ok("/produtos/tv"), true);
  assert.equal(ok("/search?q=tv"), false);
  assert.equal(ok("/tv?page=2"), false);
  assert.equal(ok("/x/ok"), true);
  assert.equal(ok("/x/ok/no"), false);
});

test("sites and urls", () => {
  assert.equal(siteFor("https://www.worten.pt/a").name, "Worten");
  assert.equal(siteFor("https://notworten.pt/a").name, "notworten.pt");
  assert.equal(cleanUrl("https://www.worten.pt/p?utm_source=x&id=1#top"), "https://www.worten.pt/p?id=1");
  assert.throws(() => cleanUrl("http://a.pt"));
  const stand = siteFor("https://www.standvirtual.com/carros");
  assert.equal(isActiveHour(stand, new Date(2026, 0, 1, 7)), false);
  assert.equal(isActiveHour(stand, new Date(2026, 0, 1, 8)), true);
  assert.equal(isActiveHour(stand, new Date(2026, 0, 1, 23)), false);
});

test("phone and WhatsApp errors", async (t) => {
  assert.equal(cleanPhone("00351 912 345 678"), "+351912345678");
  assert.equal(cleanPhone("912 345 678"), "+351912345678");
  assert.throws(() => cleanPhone("12345"));
  t.mock.method(globalThis, "fetch", async () => new Response("<p>ERROR: APIKey 777 is wrong", { status: 201 }));
  await assert.rejects(sendWhatsApp({ phone: "+351912345678", apikey: "777" }, "hi"), (e) => /accept/.test(e.message) && !e.message.includes("777"));
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url.searchParams.get("phone"), "+351912345678");
    return new Response("Message queued");
  });
  await sendWhatsApp({ phone: "+351912345678", apikey: "777" }, "hi");
});

test("CallMeBot replies: the echoed text never counts as an error, a bad code does", async (t) => {
  const details = { phone: "912345678", apikey: "777" };
  const reply = (status, end) => t.mock.method(globalThis, "fetch", async (url) => new Response(`<p>Message to: +351912345678<p>Text to send: ${url.searchParams.get("text")}<p>${end}`, { status }));
  reply(200, "Message queued.");
  await sendWhatsApp(details, "*TV*\nThe site answered with an error (500). APIKey is invalid");
  reply(203, "<b>APIKey is invalid.</b> Please create a new one");
  await assert.rejects(sendWhatsApp(details, "hi"), (e) => e.key === "errBadKey");
  reply(210, "User is paused");
  await assert.rejects(sendWhatsApp(details, "a long alert ".repeat(40)), (e) => e.params.reason === "User is paused");
});

test("the code can be pasted with the bot's whole message", () => {
  assert.equal(cleanKey(" 123 123 "), "123123");
  assert.equal(cleanKey("API Activated for your phone number. Your APIKEY is 123123"), "123123");
  assert.equal(cleanKey("Your apikey is: 123123"), "123123");
  assert.equal(cleanKey("CallMeBot API Activated for 34000000000\nYour apikey is: 123123\n\nhttps://api.callmebot.com/whatsapp.php?phone=34000000000&text=This+is+a+test&apikey=123123"), "123123");
  assert.throws(() => cleanKey("  "));
});

test("a refused page raises BlockedError", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => new Response("", { status: String(url).endsWith("robots.txt") ? 404 : 403 }));
  await assert.rejects(readUrl("https://blocked.pt/p"), BlockedError);
});

test("how often: one choice for every site, or what suits each", () => {
  const [shop, cars] = ["https://www.worten.pt/", "https://www.standvirtual.com/"].map(siteFor);
  assert.deepEqual([intervalFor(shop, {}), intervalFor(cars, {})], [720, 60]);
  assert.deepEqual([intervalFor(shop, { interval: 180 }), intervalFor(cars, { interval: 180 })], [180, 180]);
  assert.equal(intervalFor(shop, { intervals: { "worten.pt": 30 } }), 720); // the old setting, one per site
  assert(Math.min(...INTERVALS) >= 30);
});

test("search ignores accents and word order", () => {
  assert.ok(matches("japones booster", "Booster Pack (Japonês)", "PokeBox Store"));
  assert.ok(matches("pokebox elite", "Elite Trainer Box", "PokeBox Store"));
  assert.ok(!matches("elite worten", "Elite Trainer Box", "PokeBox Store"));
});

test("groups", () => {
  const D = 86_400_000;
  const w = (id, url, prices, more) => ({ id, url, kind: "product", price: prices.at(-1), history: prices.map((p, i) => ({ t: (95 + i) * D, p })), ...more });
  const list = [
    w("same", "https://www.worten.pt/a", [10]),
    w("down", "https://pokeboxstore.pt/b", [10, 8]),
    w("up", "https://pokeboxstore.pt/c", [10, 12]),
    w("met", "https://unknown.example/d", [10, 8], { targetMet: true }),
    w("bad", "https://unknown.example/e", [10, 8], { error: { key: "errGone" } }),
    w("wait", "https://diver.pt/f", [10]),
    w("cars", "https://www.standvirtual.com/carros/anuncio/x", [3000]),
  ];
  const keys = (by, paused = {}) => groupWatches(list, by, paused, 100 * D).map((g) => `${g.key}:${g.items.map((i) => i.id)}`);
  assert.deepEqual(keys("status"), ["reached:met", "down:down", "up:up", "problem:bad", "same:same,wait,cars"]);
  assert.deepEqual(keys("status", { "diver.pt": 101 * D })[3], "problem:bad,wait");
  assert.deepEqual(keys("type"), ["cards:down,up,wait", "cars:cars", "tech:same", "other:met,bad"]);
  assert.deepEqual(keys("shop").slice(0, 2), ["pokeboxstore.pt:down,up", "unknown.example:met,bad"]);
  assert.deepEqual(followedSites(list)[0], { site: siteFor("https://pokeboxstore.pt/"), count: 2 });
  assert.deepEqual(groupSites(SITES).map((g) => g.key), ["cards", "lego", "games", "books", "clothes", "cars", "homes", "tech", "beauty", "home", "sport", "jewels", "music", "drinks", "pets", "resale", "other"]);
});

test("several alerts become one message", () => {
  const alert = (title, name, priority) => ({ title, text: `${name}\nNow 5 €`, url: `https://x.pt/${name}`, priority });
  assert.equal(composeMessage([alert("Drop", "a")]), "*Drop*\na\nNow 5 €\nhttps://x.pt/a");
  const text = composeMessage([alert("Broken", "z", "low"), alert("Drop", "a"), alert("Target", "t", "high"), alert("Drop", "b")]);
  assert.match(text, /^\*PriceWatch: 4 /);
  const order = ["*Target*", "x.pt/t", "*Drop*", "x.pt/a", "x.pt/b", "*Broken*", "x.pt/z"].map((part) => text.indexOf(part));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), text);
  assert.equal(text.split("*Drop*").length, 2);

  const many = composeMessage([...Array.from({ length: 100 }, (_, i) => alert("Drop", "item" + i)), alert("Target", "wanted", "high")]);
  assert.ok(many.length < 1900);
  assert.ok(many.includes("wanted"));
  const listed = many.match(/https:/g).length;
  assert.ok(many.includes(String(101 - listed)), "the rest is counted");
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

test("car sites take the address of one ad, not of a search", async (t) => {
  const ads = {
    "standvirtual.com": "https://www.standvirtual.com/carros/anuncio/audi-a3-ID8Q1zWA.html",
    "olx.pt": "https://www.olx.pt/d/anuncio/carrinha-megane-ano-99-IDJG8QD.html",
    "custojusto.pt": "https://www.custojusto.pt/coimbra/veiculos/carros-usados/sedan/bmw-725-tds-45605307",
    "piscapisca.pt": "https://www.piscapisca.pt/carros/usados/fiat-punto-evo-diesel/5rZzg",
    "autouncle.pt": "https://www.autouncle.pt/pt/d/6762108-usado-2002-audi-a4-131-cv",
    "auto.sapo.pt": "https://auto.sapo.pt/carro-usado/6a6861e76e0117c97da1cafc/peugeot-2008",
    "carmine.pt": "https://carmine.pt/carros-usados/audi-a3/0c0470a5-61f2-4ccc-84b6-f7bb2608d34f",
    "auto.pt": "https://www.auto.pt/carros-usados/fiat-500-1-3-id-UJ5ogp3D",
    "auto.moto.pt": "https://auto.moto.pt/carros/utilitario/mini/cooper/santarem/6941747",
    "santogal.pt": "https://www.santogal.pt/honda/zr-v/3040825/",
    "benecar.pt": "https://benecar.pt/carros/Peugeot/308/allure-12-puretech-gasolina-2024-121530",
  };
  const fetched = t.mock.method(globalThis, "fetch", async () => new Response("", { status: 404 }));
  const cars = SITES.filter((s) => s.group === "cars");
  assert.deepEqual(cars.map((s) => s.domain).sort(), Object.keys(ads).sort());
  for (const site of cars) {
    assert.equal(siteFor(ads[site.domain]), site);
    assert.ok(site.ad.test(new URL(ads[site.domain]).pathname), site.name);
    assert.equal(cleanUrl(ads[site.domain] + "?utm=1&vw=2"), ads[site.domain]);
    await assert.rejects(readUrl(site.home), (e) => e.key === "errSingleAd");
  }
  assert.equal(fetched.mock.callCount(), 0);
});

test("a sold car that sends us to a list counts as gone", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    const response = new Response("", { status: String(url).endsWith("robots.txt") ? 404 : 200 });
    Object.defineProperty(response, "url", { value: "https://www.auto.pt/carros-usados" });
    return response;
  });
  await assert.rejects(readUrl("https://www.auto.pt/carros-usados/fiat-id-abc"), (e) => e.key === "errGone");
});

test("pasted addresses", () => {
  assert.equal(pastedUrl(" www.worten.pt/tv "), "https://www.worten.pt/tv");
  assert.equal(pastedUrl("Olha isto: http://www.olx.pt/d/anuncio/x-ID1.html?reason=share"), "https://www.olx.pt/d/anuncio/x-ID1.html");
  for (const bad of ["", "um carro", "carro"]) assert.throws(() => pastedUrl(bad), (e) => e.key === "errBadUrl", bad);
});

test("used cars are never gold", () => {
  const D = 86_400_000;
  const record = { price: 80, history: [{ t: 0, p: 100 }, { t: 19 * D, p: 80 }] };
  assert.equal(priceLevel(record, 20 * D), "record");
  assert.equal(priceLevel({ ...record, used: true }, 20 * D), "down");
});

test("sizes: available while any size is, and only when the price is the same", () => {
  const v = (name, price, stock) => ({ "@type": "Product", name, offers: { price, priceCurrency: "EUR", availability: stock } });
  const group = (...hasVariant) => readJsonLd(ld({ "@type": "ProductGroup", name: "Suit", hasVariant }));
  assert.deepEqual(group(v("Suit / 42", 425, "OutOfStock"), v("Suit / 44", 425, "InStock")), { title: "Suit", price: 425, currency: "EUR", available: true });
  assert.equal(group(v("Suit / 42", 425, "OutOfStock"), v("Suit / 44", 425, "SoldOut")).available, false);
  // A pack and a box are different things: keep to the first, as named.
  assert.deepEqual(group(v("Pack", 5, "OutOfStock"), v("Box", 90, "InStock")), { title: "Pack", price: 5, currency: "EUR", available: false });
});

const page = (title, more = {}) => ({ title, url: "https://a.pt/p/x", ...more });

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

const jd = (title, more) => page(title, { url: "https://www.jdsports.pt/product/x/1_jdsportspt/", brand: "Nike", ...more });
const foot = (title, more) => page(title, { url: "https://www.footlocker.pt/en/product/model/x/1.html", brand: "Nike", ...more });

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
  for (const text of [steam({ name: "Dota 2", is_free: true }), JSON.stringify({ 1: { success: false } }), "<html>", "null"]) assert.throws(() => readSteam(text), ReadError);
  assert.match(siteFor("https://store.steampowered.com/app/1/").source("https://store.steampowered.com/app/1245620/ELDEN_RING/"), /appids=1245620&cc=pt/);
  const kobo = `<meta property="og:title" content="O Jantar eBook por Freida McFadden - EPUB"/>productPriceDetail\\":{\\"vipPrice\\":{\\"currency\\":\\"EUR\\",\\"price\\":12.99},\\"ourPrice\\":{\\"currency\\":\\"EUR\\",\\"price\\":13.99}} \\"isbn\\":\\"9789895708895\\"`;
  assert.deepEqual(readKobo(kobo), { title: "O Jantar", price: 13.99, currency: "EUR", available: true, gtin: "9789895708895" });
  assert.throws(() => readKobo("<html>"), ReadError);
});

test("product lists: XML or one address per line", () => {
  assert.deepEqual(addresses("<urlset><url><loc><![CDATA[https://s.pt/a?x=1&amp;y=2]]></loc></url></urlset>"), ["https://s.pt/a?x=1&y=2"]);
  assert.deepEqual(addresses("https://s.pt/a\r\nhttps://s.pt/b\n"), ["https://s.pt/a", "https://s.pt/b"]);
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

const at = (id, price, more = {}) => ({ id, kind: "product", url: `https://${id}.pt/x`, title: "TV " + id, currency: "EUR", available: true, price, target: null, history: [{ t: 0, p: price }], createdAt: 1, lastChecked: 1, ...more });

test("one item, several shops: the best price you can get", () => {
  const watches = { a: at("a", 100, { target: 85 }), b: at("b", 80, { createdAt: 2 }), c: at("c", 60, { createdAt: 3, available: false }), d: at("d", 5) };
  join(watches, watches.a, watches.b);
  join(watches, watches.b, watches.c);
  const [item, alone] = toItems(Object.values(watches));
  assert.deepEqual([item.id, item.title, item.price, item.url, item.offers.length, item.target, item.targetMet], ["a", "TV a", 80, "https://b.pt/x", 3, 85, true]);
  assert.equal(alone.offers.length, 1);
  // Finding a cheaper shop is not a price drop.
  assert.equal(trend(item, 10).ratio, 0);
  watches.b.history.push({ t: 5, p: 90 });
  watches.b.price = 90;
  assert.equal(trend(toItems(Object.values(watches))[0], 10).from, 80);
});

test("only the best shop raises an alert", () => {
  const a = at("a", 100, { target: 70 });
  const b = at("b", 80, { target: 70 });
  assert.equal(applyProduct(a, read(90), 1, [b]).length, 0); // 80 was already seen
  assert.match(applyProduct(b, read(65), 2, [a])[0].text, /TV b \(b\.pt\)/);
  assert.equal(applyProduct(a, read(68), 3, [b]).length, 0);
  assert.equal(applyProduct(a, read(60), 4, [b]).length, 1);
});

test("what you already follow is recognised, and only some things are looked for", () => {
  const gtin = "5702017829173";
  const watches = { a: at("a", 9, { gtin }), b: at("b", 8, { gtin }), c: at("c", 7, { gtin, currency: "USD" }) };
  assert.equal(twinOf(watches, watches.a), watches.b);
  assert.equal(twinOf(watches, watches.c), undefined);
  assert(shopsFor([at("a", 9, { name: "LEGO Bonsai 10281" })]).includes("gstuds.pt"));
  assert(!shopsFor([at("a", 9, { name: "Pokémon ETB" })]).includes("gstuds.pt"));
  assert(!shopsFor([at("a", 9, { name: "LEGO Bonsai 10281", url: "https://gstuds.pt/products/x" })]).includes("gstuds.pt"));
  // Clothes: shops with many brands, and the brand's own.
  const shoe = shopsFor([at("a", 9, { url: "https://www.jdsports.pt/product/x/1_jdsportspt/", brand: "Nike" })]);
  assert(["nike.com", "footlocker.pt", "elcorteingles.pt"].every((d) => shoe.includes(d)));
  assert(!shoe.some((d) => ["jdsports.pt", "salsajeans.com", "pcdiga.com", "lego.com"].includes(d)));
  // A car needs its year and kilometres.
  const car = { url: "https://www.olx.pt/d/anuncio/x.html", used: true };
  assert.deepEqual(shopsFor([at("a", 9, car)]), []);
  assert.deepEqual(shopsFor([at("a", 9, { ...car, year: 2019, km: 42123 })]).sort(), ["auto.moto.pt", "auto.pt", "auto.sapo.pt", "benecar.pt", "carmine.pt", "custojusto.pt", "santogal.pt"]);
  // When the kind is unknown we look in every shop with everyday things, but not in those with clothes only.
  const any = shopsFor([at("a", 9)]);
  assert(any.includes("darty.pt") && any.includes("notino.pt") && !any.includes("nike.com") && !any.includes("biridama.pt"));
  assert(!shopsFor([at("a", 9, { url: "https://www.notino.pt/x/y/" })]).includes("darty.pt"));
});

// ---------- flights ----------

const NOW = new Date(2026, 11, 29, 12).getTime();
const TRIP = { from: "LIS", to: "PAR", departure: "2027-03-12", back: "2027-03-19", adults: 1, direct: false };
const segment = (code, number, from, to, departs, arrives) => ({ marketing_carrier_code: code, flight_number: number, departure_airport: from, arrival_airport: to, departure_time_local: departs, arrival_time_local: arrives });
const trip = (amount, status, carrier, segments, inbound) => ({ price: { amount, currency: "EUR", status }, price_context: { level: "low", typical_low: 125, typical_high: 199 }, outbound: { carrier, duration_minutes: 150, segments }, ...(inbound && { inbound: { carrier, duration_minutes: 155, segments: inbound } }) });
// Values from a real answer for this route.
const RYANAIR = trip(91.98, "verified", "Ryanair", [segment("FR", "1083", "LIS", "BVA", "2027-03-12T19:20:00", "2027-03-12T22:50:00")], [segment("FR", "1084", "BVA", "LIS", "2027-03-19T17:10:00", "2027-03-19T18:45:00")]);
const TRANSAVIA = trip(120, "verified", "Transavia France", [segment("TO", "7651", "LIS", "ORY", "2027-03-12T13:50:00", "2027-03-12T17:15:00")], [segment("TO", "7650", "ORY", "LIS", "2027-03-19T11:20:00", "2027-03-19T13:00:00")]);

test("a place is found by its code or its name in both languages", () => {
  const cases = { "Lisboa (LIS)": "LIS", lis: "LIS", lisbon: "LIS", Londres: "LON", "nova iorque": "NYC", funchal: "FNC", "SAO PAULO": "SAO", heathrow: "LHR", porto: "OPO", BGC: "BGC", tenerife: null, x: null, "": null };
  for (const [text, code] of Object.entries(cases)) assert.equal(placeCode(text), code, text);
  const options = placeOptions();
  assert.equal(new Set(options.map(placeCode)).size, options.length);
  assert.deepEqual([placeName("PAR"), placeName("BGC")], ["Paris", "BGC"]);
});

test("a flight with a mistake is refused before it costs a check", () => {
  const bad = (more) => assert.throws(() => checkedFlight({ ...TRIP, ...more }, NOW));
  assert.deepEqual(checkedFlight({ ...TRIP, back: "" }, NOW), { ...TRIP, back: null });
  checkedFlight({ ...TRIP, departure: "2026-12-29" }, NOW);
  for (const more of [{ from: "Lisboa" }, { to: "LIS" }, { departure: "2026-12-28" }, { departure: "" }, { departure: "2027-13-40" }, { back: "2027-03-11" }, { back: "2028-03-01" }, { adults: 0 }, { adults: 10 }, { adults: 1.5 }]) bad(more);
});

test("the link opens the same trip, and each trip has its own", () => {
  const url = flightUrl(TRIP);
  assert.equal(new URL(url).searchParams.get("q"), "Flights to PAR from LIS on 2027-03-12 through 2027-03-19");
  assert.equal(siteFor(url), FLIGHTS);
  assert.notEqual(siteFor("https://www.google.com/search?q=x"), FLIGHTS);
  const others = [{ back: null }, { adults: 2 }, { direct: true }].map((more) => flightUrl({ ...TRIP, ...more }));
  assert.equal(new Set([url, ...others]).size, 4);
  assert.equal(new URL(others[1]).searchParams.get("hl"), "en");
});

test("the price is the cheapest confirmed trip, never an estimate", () => {
  const cheapGuess = trip(20, "unverified", "X", RYANAIR.outbound.segments, RYANAIR.inbound.segments);
  const oneWay = { ...RYANAIR, inbound: undefined, price: { ...RYANAIR.price, amount: 30 } };
  const reading = readFares({ itineraries: [cheapGuess, TRANSAVIA, oneWay, RYANAIR] }, TRIP);
  assert.deepEqual([reading.price, reading.currency, reading.fare.usual], [91.98, "EUR", { low: 125, high: 199 }]);
  assert.equal(reading.title, "Lisbon ⇄ Paris · 12 Mar – 19 Mar 2027");
  assert.equal(flightAbout({ fare: reading.fare, flight: { ...TRIP, adults: 2 } }), "Ryanair · direct · 2 adults");
  assert.equal(legText(reading.fare.legs[0]), "12 Mar, 19:20 → 22:50 · LIS–BVA · FR1083 · direct · 2h30");
  assert.deepEqual(reading.fare.options.map((o) => [o.price, o.legs.length, o.legs[0].carrier]), [[91.98, 2, "Ryanair"], [120, 2, "Transavia France"]]);
  assert.throws(() => readFares({ itineraries: [cheapGuess] }, TRIP), { key: "errOnlyEstimates" });
  assert.throws(() => readFares({ itineraries: [] }, TRIP), { key: "errNoFlights" });
  assert.equal(flightAbout({ fare: reading.fare, flight: TRIP }), "Ryanair · direct");
  assert.equal(legShort(reading.fare.legs[0], TRIP), "19:20 → 22:50 · LIS–BVA · direct · 2h30");
  assert.equal(legShort(reading.fare.legs[1], { from: "LIS", to: "BVA" }), "17:10 → 18:45 · direct · 2h35");
  assert.match(legText({ ...reading.fare.legs[0], arrives: "2027-03-13T06:10:00", stops: 1 }), /06:10 \(\+1\).*1 stop/);
});

test("a flight keeps many options: each once, the cheapest first, and one of every airline", () => {
  const at = (amount, carrier, number, stops = 0, minutes = 150) => {
    const one = trip(amount, "verified", carrier, Array.from({ length: stops + 1 }, () => segment("XX", String(number), "LIS", "ORY", "2027-03-12T08:00:00", "2027-03-12T11:00:00")));
    one.outbound.duration_minutes = minutes;
    return one;
  };
  const many = Array.from({ length: 60 }, (_, i) => at(100 + i, "Ryanair", i));
  const { price, fare } = readFares({ itineraries: [at(500, "TAP", 900, 1), at(510, "TAP", 901, 1), ...many, at(130, "Ryanair", 5), at(100, "Vueling", 700, 0, 90)] }, { ...TRIP, back: null });
  assert.deepEqual([price, fare.options.length], [100, 42]); // the 40 cheapest and both from TAP
  assert.equal(fare.legs[0].carrier, "Vueling"); // same price, but faster
  assert.deepEqual([fare.options.at(-2).price, fare.options.filter((o) => o.legs[0].numbers[0] === "XX5").length], [500, 1]);
});

test("where to buy: the airline first, only secure links, and never half of a trip", async (t) => {
  // The shape and prices come from a real answer for this route.
  const seller = (provider_name, provider_type, amount, url, status = "verified") => ({ provider_name, provider_type, price: { amount, currency: "EUR", status }, url });
  const both = ["outbound", "inbound"];
  const links = [seller("Kiwi.com", "third_party", 184, "https://www.kiwi.com/deep?x=1"), seller("Rumbo", "third_party", 183, "https://www.rumbo.pt/msr"), seller("Bad", "third_party", 1, "javascript:alert(1)"), seller("Old", "third_party", 2, "http://old.example/"), seller("Ryanair", "airline", 0, "https://www.ryanair.com/pt/pt/trip", "unverified")];
  const [group] = readSellers({ booking_options: [{ legs: both, links }] });
  assert.deepEqual(group.sellers.map((s) => [s.name, s.agency, s.price]), [["Ryanair", false, null], ["Rumbo", true, 183], ["Kiwi.com", true, 184]]);
  assert.throws(() => readSellers({ booking_options: [{ legs: ["outbound"], links }, { legs: ["inbound"], links: [] }] }), { key: "errNoBuyLinks" });
  assert.throws(() => readSellers({}), { key: "errNoBuyLinks" });
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let sent, used = 0;
  const answer = (status, body) => (globalThis.fetch = async (url, options) => ((sent = [url, JSON.parse(options.body)]), new Response(JSON.stringify(body), { status })));
  answer(200, { booking_options: [{ legs: both, links }] });
  assert.equal((await findSellers("abc", "test-key-1", () => (used += 1))).length, 1);
  assert.deepEqual(sent, ["https://ignav.com/api/fares/booking-links", { ignav_id: "abc", allow_third_party: true }]);
  for (const [code, key] of [["ignav_id_not_found", "errBuyExpired"], ["itinerary_not_found", "errNoBuyLinks"]]) {
    answer(404, { error: { code } });
    await assert.rejects(findSellers("abc", "test-key-1", () => (used += 1)), { key });
  }
  assert.equal(used, 1); // a refusal costs nothing
});

test("asking for a flight: what is sent, what counts, and what each refusal means", async (t) => {
  const real = globalThis.fetch;
  t.after(() => (globalThis.fetch = real));
  let sent;
  const answer = (status, body) => (globalThis.fetch = async (url, options) => ((sent = { url, ...options, body: JSON.parse(options.body) }), new Response(JSON.stringify(body), { status })));
  const later = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
  const flight = { ...TRIP, departure: later, back: null, direct: true, adults: 2 };
  let used = 0;
  const ask = (key = "test-key-1") => readFlight(flight, key, () => (used += 1));
  answer(200, { itineraries: [RYANAIR] });
  assert.equal((await ask()).price, 91.98);
  assert.equal(sent.url, "https://ignav.com/api/fares/one-way");
  assert.deepEqual(sent.body, { origin: "LIS", destination: "PAR", departure_date: later, adults: 2, market: "PT", max_stops: 0 });
  assert.equal(sent.headers["X-Api-Key"], "test-key-1");
  assert.equal(used, 1);
  const refusals = [[401, "invalid_api_key", "errFlightKey"], [403, "email_not_verified", "errFlightEmail"], [424, "unsupported_search", "errFlightRange"], [424, "unable_to_complete_request", "errServer"], [503, "server_busy", "errServer"], [400, "invalid_airport_code", "errPlaceUnknown"], [402, "billing_required", "errFlightFree"], [429, "monthly_spend_limit_reached", "errFlightLimit"]];
  for (const [status, code, key] of refusals) {
    answer(status, { error: { code } });
    await assert.rejects(ask(), (e) => e.key === key && e instanceof BlockedError === [402, 429].includes(status), code);
  }
  await assert.rejects(ask(null), { key: "errNoFlightKey" });
  assert.equal(used, 1); // only answers count
  answer(400, { error: { code: "invalid_request_body" } });
  await testKey("test-key-1");
  answer(401, { error: { code: "invalid_api_key" } });
  await assert.rejects(testKey("test-key-1"), { key: "errFlightKey" });
});

test("flights: their own pace, how long the free checks last, and when they end", () => {
  assert.deepEqual([intervalFor(FLIGHTS, { interval: 30 }), intervalFor(FLIGHTS, { flightInterval: 30 }), intervalFor(siteFor("https://www.worten.pt/"), { flightInterval: 30 })], [360, 30, 720]);
  assert.deepEqual([daysLeft(1, 30, 0), daysLeft(1, 360, 0), daysLeft(2, 360, 0), daysLeft(0, 360, 1200)], [20, 250, 125, 0]);
  assert.deepEqual([timeText(20), timeText(250)], ["20 days", "8 months"]);
  const watch = { kind: "flight", flight: TRIP };
  assert.deepEqual([isOver(watch, new Date(2027, 2, 12, 23).getTime()), isOver(watch, new Date(2027, 2, 13, 1).getTime()), isOver({ kind: "product" })], [false, true, false]);
});

test("a flight gets the same alerts as a product", () => {
  const watch = { kind: "flight", flight: TRIP, url: flightUrl(TRIP), title: "", target: 80, history: [] };
  const read = (price) => ({ ...readFares({ itineraries: [{ ...RYANAIR, price: { ...RYANAIR.price, amount: price } }] }, TRIP) });
  assert.equal(applyProduct(watch, read(92), NOW).length, 0);
  assert.equal(applyProduct(watch, read(88), NOW + 1)[0].title, LANGUAGES.en.evLowest);
  assert.equal(applyProduct(watch, read(79), NOW + 2)[0].title, LANGUAGES.en.evTarget);
  assert.equal(watch.title, flightTitle(TRIP));
});

test("books are products too", () => {
  const book = readJsonLd(ld({ "@type": "Book", name: "Os Maias", isbn: "9789720049582", offers: { price: "12.50", priceCurrency: "EUR" } }));
  assert.equal(book.price, 12.5);
});

test("an old car search becomes an item that says it no longer works", () => {
  const url = "https://www.standvirtual.com/carros?search=1";
  const all = withoutSearches({ a: { id: "a", kind: "search", url, title: "Cars", price: 3000, currency: "EUR", createdAt: 5 }, b: { id: "b", kind: "search", url, price: null }, c: { id: "c", kind: "product" } });
  assert.deepEqual(Object.keys(all), ["a", "c"]);
  assert.match(errorText(all.a.error), /a single ad/);
  assert.equal(toItems([all.a])[0].history.length, 1);
});

test("cheaper dates: the days around yours, never in the past nor too far ahead", async (t) => {
  const now = new Date("2027-01-10T12:00").getTime();
  assert.deepEqual(datesAround({ departure: "2027-03-20", back: "2027-03-27" }, now), { start: "2027-03-05", end: "2027-04-04", stay: 7 });
  assert.deepEqual(datesAround({ departure: "2027-01-15" }, now), { start: "2027-01-11", end: "2027-01-30", stay: null });
  assert.equal(datesAround({ departure: "2027-01-10" }, now).start, "2027-01-10");
  assert.equal(datesAround({ departure: "2027-12-01" }, now).end, "2027-12-05");
  assert.throws(() => datesAround({ departure: "2028-01-09" }, now), (e) => e.key === "errFlightRange");
  const answer = { dates: [{ departure_date: "2027-03-05", return_date: "2027-03-12", price: { amount: 90, currency: "EUR" } }, { departure_date: "2027-03-06", price: null, status: "no_price" }, { departure_date: "2027-03-07", return_date: "2027-03-14", price: { amount: 80, currency: "EUR" } }] };
  assert.deepEqual(readDates(answer).map((d) => d.price), [80, 90]);
  const asked = t.mock.method(globalThis, "fetch", async () => Response.json(answer));
  const departure = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
  let used = 0;
  await findDates({ from: "LIS", to: "PAR", departure, back: null, adults: 2, direct: true }, "key", () => (used += 1));
  const [url, { body }] = asked.mock.calls[0].arguments;
  assert.match(url, /cheapest-dates$/);
  const sent = JSON.parse(body);
  assert.equal(sent.stay_days, undefined);
  assert.equal(sent.max_stops, 0);
  assert.equal((Date.parse(sent.departure_date_range.end) - Date.parse(sent.departure_date_range.start)) / 86_400_000, 30);
  assert.equal(used, 1);
});

const kept = (id, url, history, more = {}) => ({ id, kind: "product", url, title: id, price: history.at(-1).p, currency: "EUR", target: null, createdAt: 1, history, ...more });

test("a copy has your items and never your phone or keys", () => {
  const watches = { a: kept("a", "https://x.pt/a", [{ t: 1, p: 10 }, { t: 2, p: 8 }], { target: 7 }) };
  const text = makeBackup({ watches, settings: { language: "en", interval: 60, phone: "PHONE", apikey: "CODE", flightKey: "KEY" }, flightChecks: 12 }, 99);
  assert.doesNotMatch(text, /PHONE|CODE|KEY/);
  const copy = readBackup(text);
  const back = addBackup({ watches: {}, finds: {}, settings: { apikey: "mine" }, flightChecks: 3 }, copy);
  assert.deepEqual(back.watches.a.history, watches.a.history);
  assert.equal(back.watches.a.target, 7);
  assert.deepEqual(back.settings, { language: "en", interval: 60, apikey: "mine" });
  assert.equal(back.flightChecks, 12);
});

test("restoring adds what is missing and keeps what you have", () => {
  const copy = readBackup(makeBackup({ watches: {
    a: kept("a", "https://x.pt/a", [{ t: 1, p: 10 }, { t: 5, p: 9 }]),
    b: kept("b", "https://y.pt/a", [{ t: 1, p: 12 }], { item: "a" }),
  } }, 9));
  const mine = { z: kept("z", "https://x.pt/a", [{ t: 4, p: 11 }, { t: 6, p: 7 }], { title: "My name", target: 20 }) };
  const { watches } = addBackup({ watches: mine, finds: {}, settings: {}, flightChecks: 0 }, copy);
  assert.deepEqual(Object.keys(watches), ["z", "b"]);
  assert.deepEqual(watches.z.history.map((h) => h.p), [10, 11, 7]);
  const [item, ...rest] = toItems(Object.values(watches));
  assert.equal(rest.length, 0);
  assert.equal(item.title, "My name");
  assert.equal(watches.b.target, 20);
  assert.equal(watches.b.targetMet, true);
  assert.deepEqual(Object.keys(addBackup({ watches, finds: {}, settings: {}, flightChecks: 0 }, copy).watches), ["z", "b"]); // twice changes nothing
});

test("a damaged or foreign file is refused, and bad parts are left out", () => {
  for (const text of ["", "{", "[]", "null", '{"app":"Other","watches":{}}']) assert.throws(() => readBackup(text), (e) => e.key === "errBackup", text);
  const good = kept("good", "https://x.pt/a", [{ t: 1, p: 10 }], { extra: "<b>", history: [{ t: 1, p: 10 }, { t: "x", p: 1 }] });
  const bad = { script: { ...good, url: "javascript:alert(1)" }, http: { ...good, url: "http://x.pt" }, none: { ...good, history: [] }, flight: { ...good, kind: "flight" }, nothing: null };
  const { watches } = readBackup(JSON.stringify({ app: "PriceWatch", watches: { good, ...bad } }));
  assert.deepEqual(Object.keys(watches), ["good"]);
  assert.equal(watches.good.extra, undefined);
  assert.equal(watches.good.history.length, 1);
  assert.throws(() => readBackup(JSON.stringify({ app: "PriceWatch", watches: bad })), (e) => e.key === "errBackupEmpty");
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

test("addresses keep only what sets the colour", () => {
  assert.equal(cleanUrl("https://eu.puma.com/pt/en/pd/trinity/400230?swatch=26&size=1"), "https://eu.puma.com/pt/en/pd/trinity/400230?swatch=26");
  assert.equal(cleanUrl("https://www.bershka.com/pt/x-c0p1.html?colorId=600&stylismId=1"), "https://www.bershka.com/pt/x-c0p1.html?colorId=600");
  assert.equal(cleanUrl("https://www.zalando.pt/x-mu312k052-o11.html?size=40"), "https://www.zalando.pt/x-mu312k052-o11.html");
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

test("second-hand sites: one ad has one address, and is never taken for a product of a shop", async (t) => {
  const ads = {
    "vinted.pt": "https://www.vinted.pt/items/11369245439-camisa",
    "wallapop.com": "https://pt.wallapop.com/item/lego-speed-champions-77255-1338899060",
    "micolet.pt": "https://www.micolet.pt/roupa-homem-segunda-mao/mango/8744415",
    "ebay.es": "https://www.ebay.es/itm/318301240560",
    "ebay.com": "https://www.ebay.com/itm/318301240560",
  };
  for (const [domain, url] of Object.entries(ads)) {
    const site = siteFor(url);
    assert.deepEqual([site.domain, site.resale, cleanUrl(url + "?referrer=x&_trkparms=1")], [domain, true, url]);
    const page = { kind: "product", title: "LEGO 77255", url, price: 9 };
    assert.deepEqual([kindOf(page), tabOf(page), shopsFor([page])], ["ads", "products", []]);
    assert.equal(compare(page, { title: "LEGO 77255", url: "https://www.lego.com/pt-pt/product/x-77255", price: 30 }), "different");
    assert.ok(!site.ad.test(new URL(site.home).pathname));
  }
  assert.equal(cleanUrl("https://www.ebay.es/itm/Consola-Nintendo/318301240560?var=1"), ads["ebay.es"]);
  const fetched = t.mock.method(globalThis, "fetch", async () => new Response(""));
  await assert.rejects(readUrl(ads["ebay.es"]), (e) => e.key === "errVisitOnly");
  assert.equal(fetched.mock.callCount(), 0);
  // The sites of cars that sell everything are among the second-hand ones too. A shop of its own brand is not.
  assert.deepEqual(["olx.pt", "custojusto.pt", "facebook.com", "worten.pt", "standvirtual.com"].map((d) => typeOf(siteFor(`https://${d}/`))), ["resale", "resale", "resale", "tech", "cars"]);
  assert.deepEqual(["eneba.com", "webuy.com", "steampowered.com", "worten.pt", "nike.com"].map((d) => !!siteFor(`https://${d}/`).resale), [true, true, false, false, false]);
});

test("Vinted: the price of the seller, and whether it is still for sale", () => {
  const page = (closed, buy, reserved, price = "1.005,50 €") => `<meta property="og:title" content="Camisa &amp; cal&#xE7;as | Vinted"/><div data-testid="item-price"><p class="x">${price}</p></div><button aria-label="1.060 € incluindo a taxa Vinted"></button><script>self.__next_f.push([1,"{\\"is_closed\\":${closed},\\"can_buy\\":${buy},\\"currency\\":\\"EUR\\",\\"is_reserved\\":${reserved}}"])</script>`;
  const read = (...state) => readPage(siteFor("https://www.vinted.pt/"), page(...state), "https://www.vinted.pt/items/1-x");
  assert.deepEqual(read(false, true, false), { title: "Camisa & calças", price: 1005.5, currency: "EUR", available: true });
  assert.deepEqual([read(true, false, false), read(false, false, false), read(false, true, true)].map((r) => r.available), [false, false, false]);
  assert.throws(() => readPage(siteFor("https://www.vinted.pt/"), "<html></html>", "https://www.vinted.pt/items/1-x"), (e) => e.key === "errNoPrice");
});

test("statistics: every request is counted once, and time at work does not add up requests made together", (t) => {
  let now = new Date(2026, 11, 30, 10).getTime();
  t.mock.method(Date, "now", () => now);
  const ended = [];
  const asking = [];
  listenToRequests((active, done) => (asking.push(active.length), done && ended.push(done)));
  t.after(() => listenToRequests(() => {}));
  const a = startRequest("https://www.worten.pt/x", "check");
  now += 1000;
  const b = startRequest("https://www.olx.pt/y", "used");
  now += 1000;
  a(200, "olá");
  a(200, "twice"); // ignored
  now += 1000;
  b(403);
  now += 60_000; // nothing to do
  startRequest("https://www.olx.pt/z", "used")(); // no answer
  assert.deepEqual(asking, [1, 2, 1, 0, 1, 0]);
  assert.deepEqual(ended.map((r) => [r.host, r.why, r.status, r.ms, r.bytes, r.worked]), [["worten.pt", "check", 200, 2000, 4, 2000], ["olx.pt", "used", 403, 2000, 0, 1000], ["olx.pt", "used", 0, 0, 0, 0]]);
  const day = ended.reduce(count, newDay());
  assert.deepEqual([day.n, day.refused, day.failed, day.bytes, day.worked, day.hours], [3, 1, 1, 4, 3000, { 10: 3 }]);
  const all = total([day, newDay(), day]);
  assert.deepEqual([all.n, all.worked, all.hours[10], ranked(all.sites).map(([site, one]) => [site, one.n])], [6, 6000, 6, [["olx.pt", 4], ["worten.pt", 2]]]);
  assert.equal(day.n, 3); // adding days changes none
});

test("statistics: a shop where only the search is paused is a real shop", () => {
  const paused = { "find:lego.com": 30, "olx.pt": 20, "find:olx.pt": 25, "ignav.com": 15, "wook.pt": 5 };
  const { checking, finding } = pausesOf(paused, 10);
  assert.deepEqual(checking, [{ domain: "ignav.com", until: 15 }, { domain: "olx.pt", until: 20 }]);
  assert.deepEqual(finding, [{ domain: "lego.com", until: 30 }]);
  for (const { domain } of [...checking, ...finding]) assert.equal(siteFor(`https://${domain}/`).domain, domain);
});

test("statistics: days, price changes and texts", () => {
  const now = new Date(2026, 2, 30, 0, 30).getTime(); // a day after the clock changed
  assert.deepEqual(lastDays(3, now), ["stats:2026-03-28", "stats:2026-03-29", "stats:2026-03-30"]);
  assert.equal(new Set(lastDays(30, now)).size, 30);
  assert.deepEqual(oldDays(["watches", "stats:2026-02-28", "stats:2026-03-01", dayKey(now)], now), ["stats:2026-02-28"]);
  assert.equal(priceChanges([{ history: [{ t: 5, p: 1 }, { t: 6, p: 2 }] }, { history: [{ t: 1, p: 1 }, { t: 2, p: 2 }] }, {}], 5), 1);
  assert.deepEqual([0, 4200, 25_300_000, 3e9].map((n) => sizeText(n, "en-GB")), ["0 KB", "4.2 KB", "25 MB", "3 GB"]);
  assert.deepEqual([800, 42_000, 300_000, 7_200_000, 7_500_000].map((n) => spentText(n, "en-GB")), ["0.8 s", "42 s", "5 min", "2 h", "2 h 5 min"]);
});

test("second-hand ads of an item: what to look for", () => {
  const search = (url, title, more) => usedSearch([{ url, title, price: 100, ...more }]);
  const worten = "https://www.worten.pt/produtos/x";
  const zelda = [["https://www.allkeyshop.com/blog/x", "The Legend of Zelda Ocarina of Time"], ["https://www.xtralife.com/producto/x", "The Legend of Zelda: Ocarina of Time Switch 2"]].map(([url, title]) => ({ url, title, price: 50 }));
  assert.equal(usedSearch(zelda).query, "legend zelda ocarina time switch 2");
  assert.equal(search(worten, "Auscultadores Bluetooth SONY WH-1000XM5 (Over Ear - Preto)", { brand: "Sony" }).query, "sony wh 1000xm5");
  assert.equal(search(worten, "iPhone 15 APPLE (6.1'' - 128 GB - Preto)", { brand: "Apple" }).query, "apple iphone 15");
  assert.equal(search("https://www.lego.com/pt-pt/product/x-77255", "Faísca McQueen", { brand: "LEGO" }).query, "lego 77255");
  assert.equal(search("https://www.wook.pt/livro/x", "Ensaio sobre a Cegueira").query, "ensaio sobre cegueira");
  // An ad, a wine and a game for PC have nothing to look for.
  assert.equal(search("https://www.vinted.pt/items/1-camisa", "Camisa"), null);
  assert.equal(search("https://www.garrafeiranacional.com/x.html", "Pêra-Manca 2015"), null);
  assert.equal(search("https://www.instant-gaming.com/pt/1-x/", "Hades II - PC (Steam)"), null);
  assert.deepEqual(USED_SITES.map((s) => s.url("lego 77255")), ["https://www.vinted.pt/catalog?search_text=lego+77255", "https://www.olx.pt/ads/q-lego-77255/"]);
});

test("second-hand ads of an item: only the ones that are it", () => {
  const right = (page, ads) => {
    const wanted = usedSearch([{ price: 50, ...page }]);
    return ads.filter(([title, price = 45]) => isUsed({ title, price, url: "https://www.vinted.pt/items/1-x" }, wanted)).map(([title]) => title);
  };
  const good = ["Zelda Ocarina of Time - Nintendo Switch 2", "Zelda ocarina of time nsw2", "The Legend of Zelda: Ocarina of Time", "Zelda Ocarina of Time selado novo"];
  const bad = ["Zelda ocarina of time n64", "Zelda Ocarina of Time 3DS", "Caixa Zelda Ocarina of Time", "Zelda Ocarina of Time Mok", "Ocarina Zelda", "Zelda Breath of the Wild Switch 2", "Zelda Ocarina of Time Nintendo Switch", "Porta-chaves Zelda Ocarina of Time"];
  assert.deepEqual(right({ url: "https://www.xtralife.com/producto/x", title: "The Legend of Zelda Ocarina of Time Switch 2" }, [...good, ...bad].map((x) => [x]).concat([["Zelda Ocarina of Time", 5], ["Nintendo Switch 2 + Zelda Ocarina of Time", 400], ["Zelda Ocarina of Time", null]])), good);
  const phone = { url: "https://www.worten.pt/x", title: "iPhone 15 APPLE (128 GB)", brand: "Apple", price: 700 };
  assert.deepEqual(right(phone, [["iPhone 15 128GB azul", 400], ["iPhone 15 Pro 128GB", 500], ["iPhone 15 à réparer", 220], ["iPhone 15 cassé", 220], ["Capa iPhone 15", 200], ["iPhone 14", 300]]), ["iPhone 15 128GB azul"]);
  assert.deepEqual(right({ url: "https://www.worten.pt/x", title: "Auscultadores SONY WH-1000XM5", brand: "Sony", price: 300 }, [["Sony WF-1000XM5", 100], ["Sony WH1000XM5 pretos", 150]]), ["Sony WH1000XM5 pretos"]);
  assert.deepEqual(right({ url: "https://www.lego.com/pt-pt/product/x-77255", title: "Faísca McQueen", price: 28 }, [["Support pour lego 77255", 9], ["Lego 77255 McQueen", 19], ["Lego 77256", 19]]), ["Lego 77255 McQueen"]);
  assert.deepEqual(right({ url: "https://www.wook.pt/livro/x", title: "Ensaio sobre a Cegueira", price: 18 }, [["DVD - Ensaio sobre a cegueira", 3], ["Ensaio sobre a Cegueira - José Saramago", 5]]), ["Ensaio sobre a Cegueira - José Saramago"]);
});

test("second-hand ads are read from Vinted, and the surest come first", () => {
  const item = (id, title, amount) => ({ id, productItem: { id, title, url: `/items/${id}-x`, price: { amount, currencyCode: "EUR" }, thumbnailUrl: `https://images1.vinted.net/${id}.webp`, itemBox: { firstLine: title } } });
  const text = `x:{"items":{"items":[${[item(1, 'Zelda "Ocarina" of Time {novo}', "30.00"), item(2, "Zelda Ocarina of Time Switch 2", "47.00")].map((x) => JSON.stringify(x)).join()}]}}`;
  const page = [text.slice(0, 150), text.slice(150)].map((part) => `<script>self.__next_f.push(${JSON.stringify([1, part])})</script>`).join("");
  const wanted = usedSearch([{ url: "https://www.xtralife.com/producto/x", title: "The Legend of Zelda Ocarina of Time Switch 2", price: 50 }]);
  const ads = usedAds([USED_SITES[0].read(page)], wanted);
  assert.deepEqual(ads.map((a) => [a.url, a.price, a.photo]), [["https://www.vinted.pt/items/2-x", 47, "https://images1.vinted.net/2.webp"], ["https://www.vinted.pt/items/1-x", 30, "https://images1.vinted.net/1.webp"]]);
  assert.throws(() => USED_SITES[0].read("<html></html>")); // the site changed, or did not answer with results
});

test("Facebook Marketplace is never fetched, and one ad has one address", async (t) => {
  const fetched = t.mock.method(globalThis, "fetch", async () => new Response(""));
  const ad = "https://www.facebook.com/marketplace/item/1509880914583269/";
  for (const url of [ad, ad.slice(0, -1), ad + "?ref=browse_tab", ad.replace("www", "m")]) assert.equal(cleanUrl(url), ad);
  await assert.rejects(readUrl(ad), (e) => e.key === "errVisitOnly");
  assert.equal(fetched.mock.callCount(), 0);
});

// ---------- searches for homes and cars ----------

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

test("photos are shown from the sites that allow it, at the size of a card", () => {
  const apollo = "https://ireland.apollo.olxcdn.com/v1/files/abc-PT/image";
  for (const end of ["", ";s=1200x0", ";s=320x240"]) assert.equal(cleanPhoto(apollo + end), apollo + ";s=640x480");
  assert.equal(cleanPhoto("https://prod-images.custojusto.pt/gallery/1-x.jpg"), "https://prod-images.custojusto.pt/play/1-x.jpg");
  for (const url of [null, undefined, "", "x", "http://x.pt/1.jpg", "javascript:alert(1)", "data:image/png;base64,AA", "https://static.piscapisca.pt/m_1.jpg", "https://x.pt/" + "a".repeat(1000)]) assert.equal(cleanPhoto(url), null, url);

  const page = (url, html = "") => readPage(siteFor(url), `<meta property="og:image" content="https://x.pt/a.jpg?a=1&amp;b=2">` + ld({ "@type": "Product", name: "X", offers: { price: 900 } }) + html, url);
  assert.equal(page("https://www.custojusto.pt/lisboa/imobiliario/apartamentos/x-45172039").photo, "https://x.pt/a.jpg?a=1&b=2");
  assert.equal(page("https://www.olx.pt/d/anuncio/x-ID1.html").photo, "https://x.pt/a.jpg?a=1&b=2");
  assert.equal(page("https://www.worten.pt/produtos/x-1").photo, undefined); // products have none

  const uncle = "https://www.autouncle.pt/pt/d/1-usado-x";
  const banner = `<meta property="og:image" content="https://autouncle-rating-banners.s3.amazonaws.com/1.jpg">`;
  assert.equal(readPage(siteFor(uncle), banner + ld({ "@type": "Car", name: "X", image: ["https://images.autouncle.com/1.jpg"], offers: { price: 900 } }), uncle).photo, "https://images.autouncle.com/1.jpg");

  const ad = (url, photos) => ({ url, title: "T2", price: 1, size: 80, rooms: 2, photos });
  const [one] = mergeAds([{ domain: "a", ads: [ad("https://a.pt/1", [])] }, { domain: "b", ads: [ad("https://b.pt/1", ["https://b.pt/1.jpg"])] }]);
  assert.deepEqual(one.photos, ["https://b.pt/1.jpg"]); // from the site that has them
});
