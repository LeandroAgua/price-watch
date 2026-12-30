// Finding things in the text of a page. There is no DOMParser in a service worker,
// so these are plain functions with no browser APIs.

const ACCENTS = { acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303", uml: "\u0308", cedil: "\u0327", ring: "\u030a" };
/** &ccedil; is a c with a cedilla. */
const accented = (code) =>
  code.replace(/^([a-z])(acute|grave|circ|tilde|uml|cedil|ring)$/i, (_, letter, mark) => (letter + ACCENTS[mark.toLowerCase()]).normalize("NFC"));
const ENTITIES = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", raquo: "»" };
export const decode = (text) =>
  String(text ?? "")
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, code) => {
      if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? (accented(code) === code ? all : accented(code));
      const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
    })
    .replace(/\s+/g, " ")
    .trim();

/** The content of a <meta> tag. */
export function meta(html, property) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (tag.match(/\bproperty\s*=\s*["']([^"']*)["']/i)?.[1] !== property) continue;
    return tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i)?.slice(1).find((v) => v != null) ?? "";
  }
  return "";
}

/** The full name some shops keep for the page, as in "Elden Ring PS4". */
export const pageTitle = (html) => decode(meta(html, "og:title"));

/** Each block of standard data (JSON-LD) in the page. */
export function* dataBlocks(html) {
  for (const [, text] of html.matchAll(/<script[^>]*application\/ld(?:\+|&#x2B;)json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      continue; // another block can still be fine
    }
    yield data;
  }
}

function* walk(node) {
  if (Array.isArray(node)) {
    for (const child of node) yield* walk(child);
  } else if (node && typeof node === "object") {
    yield node;
    for (const child of Object.values(node)) yield* walk(child);
  }
}

/** Every object in the standard data, whatever it is inside of. */
export function* productData(html) {
  for (const block of dataBlocks(html)) yield* walk(block);
}
export const isA = (node, ...types) => [node["@type"]].flat().some((type) => types.includes(String(type).split("/").pop()));

/** What sites made with Next.js keep for the page to draw. Undefined when there is none. */
export function nextData(html) {
  const text = html.match(/<script[^>]*__NEXT_DATA__[^>]*>([\s\S]*?)<\/script>/)?.[1];
  return JSON.parse(text ?? "{}").props?.pageProps;
}
