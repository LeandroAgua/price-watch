import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { errorText, ReadError, storeError } from "../extension/lib/errors.js";
import { LANGUAGES, setLanguage } from "../extension/lib/i18n.js";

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
