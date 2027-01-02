import en from "./texts/en.js";
import pt from "./texts/pt.js";

// Every text people see, including alerts, is in texts/. To add a language, add
// a file with the same keys (a test checks that none is missing).
export const LANGUAGES = { pt, en };

const DEFAULT_LANGUAGE = "pt";
let current = DEFAULT_LANGUAGE;
export const language = () => current;
export const setLanguage = (code) => (current = Object.hasOwn(LANGUAGES, code ?? "") ? code : DEFAULT_LANGUAGE);
export const locale = () => LANGUAGES[current].locale;

export const t = (key, params = {}) => LANGUAGES[current][key].replace(/\{(\w+)\}/g, (all, name) => params[name] ?? all);

/** What `write` gives in each language. */
export function inEveryLanguage(write) {
  const before = current;
  try {
    return Object.keys(LANGUAGES).map((code) => (setLanguage(code), write()));
  } finally {
    current = before;
  }
}

/** Fills in the static texts of a page. */
export function translatePage(root = document) {
  document.documentElement.lang = current;
  for (const node of root.querySelectorAll("[data-t]")) node.textContent = t(node.dataset.t);
}
