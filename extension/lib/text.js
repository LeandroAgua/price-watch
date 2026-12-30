// Small helpers for text and lists. No browser APIs.

/** Lower case and without accents, to compare texts. */
export const plain = (text) => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** "Vila Nova de Gaia" is "vila-nova-de-gaia". */
export const slugify = (text) => plain(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Only letters and digits, with a space around each word, so " ps5 " is found whole. */
export const flat = (text) => ` ${plain(text).replace(/['’.,®™]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;

/** The title of an ad, as short and clean as it can be shown. */
export const tidyTitle = (text) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 160);

/** The entries that share a key, in the order they came. */
export function groupBy(list, keyOf) {
  const groups = new Map();
  for (const entry of list) {
    const key = keyOf(entry);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  return groups;
}
