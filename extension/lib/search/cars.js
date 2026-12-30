import { plain, slugify } from "../text.js";
import { CARS } from "./data/cars.js";
import { named } from "./named.js";

/** Makes, each with its models. A model such as "Série 1" also has its versions: 116, 118… */
export const MAKES = CARS.trim().split("\n").map((line) => {
  const [make, models] = line.split("|");
  return {
    ...named(make),
    models: models.split(";").filter(Boolean).map((model) => {
      const [name, versions] = model.split(":");
      return { ...named(name), versions: versions?.split(",").map(named) ?? [] };
    }),
  };
}).sort((a, b) => a.name.localeCompare(b.name));

const OTHER_NAMES = { volkswagen: "vw", mercedes: "mercedes-benz" };
export const findMake = (text) => {
  const id = OTHER_NAMES[slugify(text)] ?? slugify(text);
  return MAKES.find((m) => m.id === id || slugify(m.name) === id) ?? null;
};

/** The model you wrote, or the one it is a version of: "116" is a "Série 1". */
export function findModel(make, text) {
  const id = slugify(text);
  if (!make || !id) return null;
  const model = make.models.find((m) => m.id === id || slugify(m.name) === id);
  if (model) return { model };
  for (const model of make.models) {
    const version = model.versions.find((v) => v.id === id || slugify(v.name) === id);
    if (version) return { model, version };
  }
  return null;
}

const asWord = (name) => new RegExp(`(^|[^a-z0-9])${slugify(name).replace(/([a-z])(?=\d)/g, "$1-").split("-").join("[^a-z0-9]*")}(?![0-9])(?![a-z]{2})`);

/** Whether a title names this model, or one of its versions. */
export function namesModel(title, make, text) {
  const found = findModel(make, text);
  const { model, version } = found ?? {};
  const names = version ? [version.name] : model ? [model.name.replace(/^Classe (?=\w{3})| \(Todos\)$/g, ""), ...model.versions.map((v) => v.name)] : [text];
  return names.some((name) => asWord(name).test(plain(title)));
}
