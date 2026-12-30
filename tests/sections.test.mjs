import assert from "node:assert/strict";
import test from "node:test";
import { sectionOf, SECTIONS } from "../extension/dashboard/sections.js";
import { itemType } from "../extension/lib/groups.js";
import { LANGUAGES, setLanguage, t } from "../extension/lib/i18n.js";
import { GROUPS } from "../extension/lib/sites.js";
import { at } from "./helpers.mjs";

test("the sidebar has every type once, with a name", () => {
  assert.equal(new Set(SECTIONS.map((s) => s.id)).size, SECTIONS.length);
  for (const type of Object.keys(GROUPS)) assert.ok(sectionOf(type) || sectionOf("products:" + type), type);
  for (const { parent } of SECTIONS) assert.ok(!parent || sectionOf(parent));
  assert.equal(sectionOf("old"), null);
  for (const language of Object.keys(LANGUAGES)) {
    setLanguage(language);
    for (const { text } of SECTIONS) assert.notEqual(t(text), text);
  }
});

test("a product has its own type, wherever it is sold", () => {
  const type = (url, title, more) => itemType(at("a", 10, { url, title, ...more }));
  assert.equal(type("https://www.worten.pt/produtos/a-1", "LEGO Technic 42156"), "lego");
  assert.equal(type("https://www.worten.pt/produtos/a-1", "Televisão QLED"), "tech");
  assert.equal(type("https://www.fnac.pt/a1", "O Principezinho", { gtin: "9789722328296" }), "books");
  assert.equal(type("https://www.olx.pt/d/anuncio/x-ID1.html", "LEGO usado"), "resale");
  assert.equal(type("https://unknown-shop.pt/x", "Coisa"), "other");
  for (const url of ["https://www.worten.pt/x", "https://unknown-shop.pt/x"]) assert.ok(GROUPS[type(url, "Coisa")]);
});
