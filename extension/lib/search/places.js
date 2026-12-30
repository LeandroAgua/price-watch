import { slugify } from "../text.js";
import { PORTUGAL } from "./data/places.js";
import { named } from "./named.js";

/** Districts, each with its towns: { id, name, towns: [{ id, name, parishes }] }. */
export const DISTRICTS = [];
for (const line of PORTUGAL.trim().split("\n")) {
  if (!line.startsWith("  ")) DISTRICTS.push({ ...named(line), towns: [] });
  else {
    const [name, parishes] = line.trim().split("|");
    DISTRICTS.at(-1).towns.push({ ...named(name), parishes: parishes.split(" ") });
  }
}

export const isIsland = (district) => /^(acores|madeira)$/.test(district.id);
/** "Lagoa (Algarve)" is "Lagoa". */
export const shortName = (place) => place.name.replace(/ \(.*/, "");

/** What to choose from: "Cascais, Lisboa" for a town and "Lisboa (distrito)" for a district. */
export const PLACES = DISTRICTS.flatMap((d) => [
  { id: d.id, label: isIsland(d) ? d.name : `${d.name} (distrito)`, district: d },
  ...d.towns.map((town) => ({ id: `${d.id}/${town.id}`, label: `${shortName(town)}, ${d.name}`, district: d, town })),
]);
export const plainTown = (town) => town.id.replace(/-(acores|algarve)$/, ""); // "Lagoa (Algarve)" is just "lagoa" for most sites
const placeById = new Map(PLACES.map((p) => [p.id, p]));
export const placeOf = (id) => placeById.get(id) ?? null;

/** Finds what you wrote. "Cascais" is enough; a town comes before the district of the same name. */
export function findPlace(text) {
  const wanted = slugify(text);
  if (!wanted) return null;
  // Some islands have a town with the same name as one on the mainland, which comes first.
  const towns = PLACES.filter((p) => p.town).sort((a, b) => isIsland(a.district) - isIsland(b.district));
  return PLACES.find((p) => slugify(p.label) === wanted)
    ?? towns.find((p) => slugify(shortName(p.town)) === wanted)
    ?? PLACES.find((p) => p.district.id === wanted)
    ?? null;
}
