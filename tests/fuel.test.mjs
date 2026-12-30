import assert from "node:assert/strict";
import test from "node:test";
import { addBackup, makeBackup, readBackup } from "../extension/lib/backup.js";
import { applyProduct, highlights, priceLevel } from "../extension/lib/engine.js";
import { priceText } from "../extension/lib/format.js";
import { ALL_FUELS, byStation, FUELS, listSource, readStation, readStations, stationIn, stationsIn } from "../extension/lib/fuel/stations.js";
import { setLanguage } from "../extension/lib/i18n.js";
import { tabOf } from "../extension/lib/items.js";
import { cleanUrl, FUEL, siteFor } from "../extension/lib/sites.js";
import { readPage } from "../extension/lib/web/fetcher.js";
import { at } from "./helpers.mjs";

setLanguage("en");

const DAY = 86_400_000;
const answer = (resultado) => JSON.stringify({ status: true, mensagem: "sucesso", resultado, token: null });
// The shape of real answers, with made-up stations.
const row = (Id, Nome, Marca, Preco, Municipio = "Loures") => ({ Id, Nome, Marca, Preco, Municipio, Distrito: "Lisboa", Morada: "Rua A", Localidade: "Frielas", Latitude: 38.8, Longitude: -9.1 });
const LIST = answer([row(1, "PLENERGY - LOURES I ", "PLENERGY", "1,699 €"), row(2, "Cardosos", "BP", "1,679 €"), row(3, "POSTO DOS OLIVAIS", "GALP", "1,689 €", "Lisboa"), row(4, "No price", "X", "")]);
const ONE = answer({ Nome: "PLENERGY - LOURES I ", Marca: "PLENERGY", Morada: { Municipio: "Loures", Morada: "Rua A", Localidade: "Frielas" }, Combustiveis: [{ TipoCombustivel: "Gasóleo simples", Preco: "1,819 €/litro" }, { TipoCombustivel: "Gasolina simples 95", Preco: "1,679 €/litro" }] });

test("stations come the cheapest first, only those of the town you chose", () => {
  const all = readStations(LIST, 3201);
  assert.deepEqual(all.map((s) => [s.name, s.brand, s.price]), [["Cardosos", "BP", 1.679], ["Posto dos Olivais", "Galp", 1.689], ["Plenergy - Loures I", null, 1.699]]);
  assert.deepEqual(stationsIn(all, "lisboa/loures").map((s) => s.name), ["Cardosos", "Plenergy - Loures I"]);
  assert.equal(stationsIn(all, "lisboa").length, 3);
  assert.match(listSource(3201, "lisboa/loures"), /idsTiposComb=3201&.*idDistrito=11&/);
  assert.match(listSource(2101, "viseu"), /idDistrito=18&/);
});

test("with every fuel, each station is there once with all its prices", () => {
  const sells = (id, name, price, fuel) => ({ ...row(id, name, "", price), Combustivel: fuel });
  const text = answer([
    sells(1, "Only diesel", "1,500 €", "Gasóleo simples"), sells(2, "Dear", "1,800 €", "Gasolina simples 95"), sells(3, "Cheap", "0,900 €", "GPL Auto"),
    sells(3, "Cheap", "1,700 €", "Gasolina simples 95"), sells(3, "Cheap", "1,600 €", "Gasóleo simples"), sells(3, "Cheap", "1,000 €", "Biodiesel B15"),
  ]);
  const found = byStation(stationsIn(readStations(text, ALL_FUELS), "lisboa/loures"));
  assert.deepEqual(found.map((s) => [s.name, s.prices.map((one) => [stationIn(one.url).fuel.id, one.price])]), [
    ["Cheap", [[3201, 1.7], [2101, 1.6], [1120, 0.9]]], ["Dear", [[3201, 1.8]]], ["Only diesel", [[2101, 1.5]]],
  ]);
  assert.match(listSource(ALL_FUELS, "lisboa"), /idsTiposComb=3201,3205,3400,3405,2101,2105,1120&/);
});

test("a station and its fuel have one address, which is on the map", () => {
  const [{ url }] = readStations(LIST, 3201);
  assert.deepEqual([stationIn(url).id, stationIn(url).fuel.id], [2, 3201]);
  assert.equal(cleanUrl(url), url);
  assert.equal(siteFor(url), FUEL);
  assert.equal(tabOf({ url, kind: "fuel" }), "fuel");
  for (const other of ["https://www.google.com/maps/search/?api=1&query=1,2", url.replace("fuel=3201", "fuel=1"), "https://www.worten.pt/x"]) assert.equal(stationIn(other), null);
  assert.equal(siteFor("https://precoscombustiveis.dgeg.gov.pt/x"), FUEL);
});

test("the price of one fuel in one station keeps its three decimals", () => {
  const url = readStations(LIST, 3201)[2].url;
  const reading = readPage(FUEL, ONE, url);
  assert.deepEqual(reading, { title: "Plenergy - Loures I · Petrol 95", price: 1.679, currency: "EUR", available: true, fuel: { type: 3201, brand: null, place: "Loures", address: "Rua A, Frielas" } });
  assert.equal(priceText({ kind: "fuel", ...reading }), "€1.679");
  assert.equal(priceText({ kind: "product", price: 1.5, currency: "EUR" }), "€1.50");
  const fails = (text, address, key) => assert.throws(() => readStation(text, address), { key });
  fails(ONE, url.replace("3201", "1120"), "errNoFuel");
  fails(answer({ Nome: null, Combustiveis: null }), url, "errGone");
  fails("<html>", url, "errFuelAnswer");
  fails('{"status":false}', url, "errFuelAnswer");
});

test("a cent matters for fuel, and only for fuel", () => {
  const story = (kind, prices) => {
    const watch = { kind, title: "A", url: "https://x.pt/a", target: null, history: [] };
    return [watch, prices.map((price, i) => applyProduct(watch, { title: "A", price, currency: "EUR", available: true }, i * DAY).length)];
  };
  assert.deepEqual(story("fuel", [1.7, 1.69, 1.68, 1.679])[1], [0, 0, 1, 0]); // one cent is not enough, two are
  assert.deepEqual(story("product", [1.7, 1.69, 1.68, 1.679])[1], [0, 0, 0, 0]);
  const [fuel] = story("fuel", [1.7, 1.66]);
  const [other] = story("product", [1.7, 1.69]);
  assert.equal(priceLevel(fuel, 2 * DAY), "down");
  assert.equal(priceLevel(other, 2 * DAY), "same");
  assert.deepEqual(highlights([{ ...fuel, id: "f" }], 2 * DAY).map((h) => [h.watchId, h.kind]), [["f", "fuel"]]);
});

test("a copy brings the stations back, and leaves out the damaged ones", () => {
  const [{ url }] = readStations(LIST, 3201);
  const good = at("f", 1.679, { kind: "fuel", url, title: "Cardosos", fuel: { type: 3201, brand: "BP", place: "Loures", address: "Rua A" } });
  const watches = { f: good, g: { ...good, id: "g", fuel: { type: 5, place: "Loures" } }, h: { ...good, id: "h", url: "https://x.pt/" }, i: { ...good, id: "i", fuel: null } };
  const copy = readBackup(makeBackup({ watches }, 1));
  assert.deepEqual(Object.keys(copy.watches), ["f"]);
  const back = addBackup({ watches: {}, finds: {}, settings: {}, flightChecks: 0 }, copy).watches.f;
  assert.deepEqual([back.kind, back.fuel, back.price], ["fuel", good.fuel, 1.679]);
});

test("every fuel has its own number and name", () => {
  for (const key of ["id", "name", "text"]) assert.equal(new Set(FUELS.map((f) => f[key])).size, FUELS.length);
});
