// What the address of a page says about its product.

const decoded = (text) => {
  try {
    return text.includes("%") ? decodeURIComponent(text) : text;
  } catch {
    return text;
  }
};
const pathOf = (url) => url.replace(/^https:\/\/[^/]+/, "").split(/[?#]/)[0];
const ending = /\.\w{3,4}$/;

/** All of the path, without ".html". */
export const pathText = (url) => decoded(pathOf(url).replace(ending, ""));

/** The last part of an address: usually the name of the product. */
export function slug(url) {
  const path = pathOf(url).replace(/\/+$/, "");
  return decoded(path.slice(path.lastIndexOf("/") + 1).replace(ending, ""));
}
