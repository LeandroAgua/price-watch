import { slugify } from "../text.js";

/** The lists in data/ have a name, or "id=name" when the id is another. */
export const named = (entry) => {
  const at = entry.indexOf("=");
  return at < 0 ? { id: slugify(entry), name: entry } : { id: entry.slice(0, at), name: entry.slice(at + 1) };
};
