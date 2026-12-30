// Writing the address of a search.

export const address = (base, params) => {
  const query = params.filter(([, value]) => value != null && value !== "").map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join("&");
  return base + (query ? "?" + query : "");
};

/** Several values of one filter, the way OLX and Standvirtual want them. */
export const list = (name, values) => values.map((value, i) => [`search[${name}][${i}]`, value]);
/** The first page has no number. */
export const pageNumber = (page) => (page > 1 ? page : null);

const SITE_BODIES = { small: ["city-car", "mini", "compact"] }; // the others have the same name in the sites
export const bodiesOf = (f) => (f.body ? SITE_BODIES[f.body] ?? [f.body] : []);
