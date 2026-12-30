import assert from "node:assert/strict";
import test from "node:test";
import { isUsed, usedAds } from "../extension/lib/secondhand/matches.js";
import { USED_SITES } from "../extension/lib/secondhand/sites.js";
import { usedSearch } from "../extension/lib/secondhand/wanted.js";
import { product, read, page } from "./helpers.mjs";

test("second-hand ads of an item: what to look for", () => {
  const search = (url, title, more) => usedSearch([{ url, title, price: 100, ...more }]);
  const worten = "https://www.worten.pt/produtos/x";
  const zelda = [["https://www.allkeyshop.com/blog/x", "The Legend of Zelda Ocarina of Time"], ["https://www.xtralife.com/producto/x", "The Legend of Zelda: Ocarina of Time Switch 2"]].map(([url, title]) => ({ url, title, price: 50 }));
  assert.equal(usedSearch(zelda).query, "legend zelda ocarina time switch 2");
  assert.equal(search(worten, "Auscultadores Bluetooth SONY WH-1000XM5 (Over Ear - Preto)", { brand: "Sony" }).query, "sony wh 1000xm5");
  assert.equal(search(worten, "iPhone 15 APPLE (6.1'' - 128 GB - Preto)", { brand: "Apple" }).query, "apple iphone 15");
  assert.equal(search("https://www.lego.com/pt-pt/product/x-77255", "Faísca McQueen", { brand: "LEGO" }).query, "lego 77255");
  assert.equal(search("https://www.bertrand.pt/livro/x", "Ensaio sobre a Cegueira").query, "ensaio sobre cegueira");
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
  assert.deepEqual(right({ url: "https://www.bertrand.pt/livro/x", title: "Ensaio sobre a Cegueira", price: 18 }, [["DVD - Ensaio sobre a cegueira", 3], ["Ensaio sobre a Cegueira - José Saramago", 5]]), ["Ensaio sobre a Cegueira - José Saramago"]);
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
