import { decode } from "../../readers/html.js";
import { slugify } from "../../text.js";
import { address, pageNumber } from "../address.js";
import { findMake, findModel, namesModel } from "../cars.js";
import { SANTOGAL_CODES } from "../data/codes.js";
import { digits, fuelOf } from "../fields.js";

const SANTOGAL_FUELS = { petrol: "10134", diesel: "10130", hybrid: "10135,10136,10137,10138,10139,10140", electric: "10131", gpl: "440256" };
const SANTOGAL_BODIES = { small: 10181, sedan: 10177, combi: 10170, suv: 10178, coupe: 10174, cabrio: 10169, minivan: 10175 };

/**
 * The codes of the model you wrote, and whether they are of that model alone. It may have
 * it under a shorter name: "Q4 e-tron" is its "Q4", and "Atto 3" is in its "Atto".
 */
function santogalModels(f) {
  const make = findMake(f.make);
  const known = SANTOGAL_CODES.get(f.make)?.models;
  if (!known || !f.model) return { codes: [] };
  const found = findModel(make, f.model);
  const model = found?.model.name ?? f.model;
  let exact = !found?.version;
  const named = known.filter(([name]) => namesModel(name, make, model));
  const plain = (name) => slugify(name).replace(new RegExp(`^${slugify(make.name)}-(?=.)`), "").replaceAll("-", "");
  const words = model.split(" ");
  while (!named.length && words.length > 1) {
    if (/\d/.test(words.pop())) exact = false;
    named.push(...known.filter(([name]) => plain(name) === plain(words.join(" "))));
  }
  return { codes: named.map(([, code]) => code), exact: exact && named.length > 0 };
}

export const santogal = {
  domain: "santogal.pt",
  kind: "cars",
  noText: true,
  extras: () => ({}),
  url(f, page) {
    // It does not say where a car is, and knows an automatic gearbox but not a manual one.
    const known = SANTOGAL_CODES.get(f.make);
    if (f.place || f.gearbox === "manual" || (f.make && !known)) return null;
    const { codes } = santogalModels(f);
    // Anything else, like "Cooper", is looked for in the titles.
    const text = !codes.length && findModel(findMake(f.make), f.model) ? f.model.split(/\s+/).join(",") : null;
    const between = (min, max, most) => (min || max ? `${min ?? 0},${max ?? most}` : null);
    return address("https://www.santogal.pt/pt/search-page/", [
      ["vehicletype", "car"], ["brands", known?.code], ["modelos", codes.join(",")], ["querytext", text],
      ["price", between(f.min, f.max, 9999999)], ["year", between(f.yearMin, null, new Date().getFullYear() + 1)], ["mileage", between(null, f.kmMax)],
      ["fuels", SANTOGAL_FUELS[f.fuel]], ["bodyworks", SANTOGAL_BODIES[f.body]], ["othercriteria", f.gearbox && 10117],
      ["states", { new: "10150", used: "10148,10149,10152,10153" }[f.state]], ["pagina", pageNumber(page)],
    ]);
  },
  read(html, f) {
    const { exact } = santogalModels(f);
    const last = Math.max(...[...html.matchAll(/pagina=(\d+)"[^>]*aria-label="(?:Page )?(?:Last|Next)"/g)].map((m) => Number(m[1])), 0);
    return {
      more: last > Number(/data-cur-page="(\d+)"/.exec(html)?.[1] ?? 1),
      ads: html.split('class="card_car ').slice(1).map((card) => {
        const text = (pattern) => decode(pattern.exec(card)?.[1]);
        const spec = (icon) => text(new RegExp(`icon-${icon}"></use>[\\s\\S]*?<span>([^<]*)</span>`));
        const make = text(/brand_label">([^<]*)/);
        return {
          url: new URL(text(/data-detail-url="([^"]+)"/), "https://www.santogal.pt").href,
          title: `${findMake(make)?.name ?? make} ${text(/model_label">([^<]*)/)}`,
          make, model: exact ? f.model : /data-detail-url="\/[^/"]*\/([^/"]*)/.exec(card)?.[1],
          price: digits(/class="price">\s*([\d.,]+)/.exec(card)?.[1]), currency: "EUR",
          year: digits(spec("year")), km: digits(spec("km")), fuel: fuelOf(spec("fuel")),
          photos: [...card.matchAll(/data-src="(\/media\/[^"]+)"/g)].map((m) => new URL(decode(m[1]), "https://www.santogal.pt").href),
        };
      }),
    };
  },
};
