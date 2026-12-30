import { slugify } from "../../text.js";
import { address, bodiesOf, list, pageNumber } from "../address.js";
import { findMake, findModel } from "../cars.js";
import { BODY_NAMES, digits, fuelOf, gearboxOf, roomsOf, time } from "../fields.js";
import { placeOf, shortName } from "../places.js";

const OLX_PLACES = { "viana-do-castelo": "vianadocastelo", "castelo-branco": "castelobranco", "vila-real": "vilareal", madeira: "madeira-madeira", acores: null };
const OLX_FUELS = { petrol: ["gasolina"], diesel: ["diesel"], hybrid: ["hibrido", "plugin-hybrid"], electric: ["electrico"], gpl: ["gpl"] };

/** OLX keeps its data as text inside text. */
function olxData(html) {
  const start = html.indexOf('"', html.indexOf("__PRERENDERED_STATE__")) + 1;
  let end = start;
  for (;;) {
    end = html.indexOf('"', end);
    if (end < 0) throw new Error("no data");
    let slashes = 0;
    while (html[end - 1 - slashes] === "\\") slashes += 1;
    if (slashes % 2 === 0) break;
    end += 1;
  }
  return JSON.parse(JSON.parse(`"${html.slice(start, end)}"`));
}

export const olxAds = (html) => {
  const { ads, totalElements, pageNumber: at, totalPages } = olxData(html).listing.listing;
  return {
    total: totalElements,
    more: at + 1 < totalPages,
    ads: ads.map((x) => {
      const value = (key) => x.params.find((p) => p.key === key)?.normalizedValue;
      return {
        // OLX also shows the ads of Imovirtual and Standvirtual.
        url: x.externalUrl || x.url, title: x.title, price: x.price?.regularPrice?.value ?? null, currency: x.price?.regularPrice?.currencyCode,
        place: x.location?.cityName, at: time(x.createdTime), text: x.description, photos: x.photos,
        size: digits(value("area_util")), rooms: roomsOf(value("tipologia")), furnished: value("mobilado") === "mobilado-sim",
        year: digits(value("year")), km: digits(value("quilometros")), fuel: fuelOf(value("combustivel")),
        gearbox: gearboxOf(value("gearbox")), body: BODY_NAMES[value("body_type")],
      };
    }),
  };
};

const regionOf = (district, town) => {
  if (!(district.id in OLX_PLACES)) return district.id;
  return town && district.id === "madeira" ? null : OLX_PLACES[district.id];
};

/** OLX has no towns, only parishes. We search for the name of the town, and then look at the parish. */
function olxPlace(id) {
  const { district, town } = placeOf(id) ?? {};
  const words = town ? slugify(shortName(town)) : district?.id === "acores" ? "acores" : null;
  return [district && regionOf(district, town), words && `q-${words}`].filter(Boolean).map((part) => part + "/").join("");
}
const olxPrice = (f) => [["search[filter_float_price:from]", f.min], ["search[filter_float_price:to]", f.max]];
const olxOrder = (page) => [["search[order]", "created_at:desc"], ["page", pageNumber(page)]];

export const olxHomes = {
  domain: "olx.pt",
  kind: "homes",
  parishOnly: true,
  extras: () => ({ furnished: "mobilado-sim" }),
  url(f, page) {
    const type = f.type === "house" ? "casas-moradias-para-arrendar-vender/moradias" : "apartamento-casa-a-venda/apartamentos";
    const deal = f.deal === "rent" ? "arrenda" : "venda";
    return address(`https://www.olx.pt/imoveis/${type}-${deal}/${olxPlace(f.place)}`, [
      ...olxPrice(f), ["search[filter_float_area_util:from]", f.sizeMin], ["search[filter_float_area_util:to]", f.sizeMax],
      ...list("filter_enum_tipologia", f.rooms.flatMap((n) => (n === 5 ? ["t5", "t6", "t7", "t8", "t9", "t10-ou-superior"] : ["t" + n]))),
      ...list("filter_enum_condicao", { new: ["novo", "em-construcao"], used: ["usado", "renovado", "para-recuperar", "ruina"] }[f.state] ?? []),
      ...list("filter_enum_mobilado", f.extras.includes("furnished") ? ["mobilado-sim"] : []),
      ...olxOrder(page),
    ]);
  },
  read: olxAds,
};

export const olxCars = {
  domain: "olx.pt",
  kind: "cars",
  extras: () => ({}),
  url(f, page) {
    const { model, version } = findModel(findMake(f.make), f.model) ?? {};
    const models = version ? [version.id] : model ? [model.id, ...model.versions.map((v) => v.id)] : [];
    const make = f.make && `${{ vw: "volkswagen-vw" }[f.make] ?? f.make}/`;
    return address(`https://www.olx.pt/carros-motos-e-barcos/carros/${make ?? ""}${olxPlace(f.place)}`, [
      ...list("filter_enum_modelo", models), ...olxPrice(f),
      ["search[filter_float_year:from]", f.yearMin], ["search[filter_float_quilometros:to]", f.kmMax],
      ...list("filter_enum_combustivel", OLX_FUELS[f.fuel] ?? []), ...list("filter_enum_gearbox", f.gearbox ? [f.gearbox] : []),
      ...list("filter_enum_body_type", bodiesOf(f)),
      ...list("filter_enum_condicao", { new: ["novo"], used: ["usado"] }[f.state] ?? []),
      ...olxOrder(page),
    ]);
  },
  read: olxAds,
};
