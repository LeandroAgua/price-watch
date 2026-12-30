import { CARS } from "./carlist.js";
import { PORTUGAL } from "./places.js";
import { CASA_CODES, SANTOGAL_CODES } from "./codes.js";
import { cleanPhotos } from "./photos.js";
import { decode } from "./readers.js";

// One search over several sites. Each site gets its own address with your
// filters, and every ad is checked again here, because some sites skip a filter
// they do not know. Pure functions: background.js does the asking.
//
// To add a site: say how to write its address (`url`) and how to read its ads
// (`read`). `url` returns null when the site can't do what you asked, so its
// ads are left out instead of shown as if they matched.

export const slugify = (text) => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const named = (entry) => {
  const at = entry.indexOf("=");
  return at < 0 ? { id: slugify(entry), name: entry } : { id: entry.slice(0, at), name: entry.slice(at + 1) };
};

// ---------- places ----------

/** Districts, each with its towns: { id, name, towns: [{ id, name, parishes }] }. */
export const DISTRICTS = [];
for (const line of PORTUGAL.trim().split("\n")) {
  if (!line.startsWith("  ")) DISTRICTS.push({ ...named(line), towns: [] });
  else {
    const [name, parishes] = line.trim().split("|");
    DISTRICTS.at(-1).towns.push({ ...named(name), parishes: parishes.split(" ") });
  }
}

const isIsland = (district) => /^(acores|madeira)$/.test(district.id);

/** What to choose from: "Cascais, Lisboa" for a town and "Lisboa (distrito)" for a district. */
export const PLACES = DISTRICTS.flatMap((d) => [
  { id: d.id, label: isIsland(d) ? d.name : `${d.name} (distrito)`, district: d },
  ...d.towns.map((town) => ({ id: `${d.id}/${town.id}`, label: `${town.name.replace(/ \(.*/, "")}, ${d.name}`, district: d, town })),
]);
const plainTown = (town) => town.id.replace(/-(acores|algarve)$/, ""); // "Lagoa (Algarve)" is just "lagoa" for most sites
const placeById = new Map(PLACES.map((p) => [p.id, p]));
export const placeOf = (id) => placeById.get(id) ?? null;

/** Finds what you wrote. "Cascais" is enough; a town comes before the district of the same name. */
export function findPlace(text) {
  const wanted = slugify(text);
  if (!wanted) return null;
  // Some islands have a town with the same name as one on the mainland, which comes first.
  const towns = PLACES.filter((p) => p.town).sort((a, b) => isIsland(a.district) - isIsland(b.district));
  return PLACES.find((p) => slugify(p.label) === wanted)
    ?? towns.find((p) => slugify(p.town.name.replace(/ \(.*/, "")) === wanted)
    ?? PLACES.find((p) => p.district.id === wanted)
    ?? null;
}

// ---------- cars ----------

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
const flat = (text) => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Whether a title names this model, or one of its versions. */
export function namesModel(title, make, text) {
  const found = findModel(make, text);
  const names = !found ? [text] : found.version ? [found.version.name] : [found.model.name.replace(/^Classe (?=\w{3})| \(Todos\)$/g, ""), ...found.model.versions.map((v) => v.name)];
  return names.some((name) => asWord(name).test(flat(title)));
}

// ---------- filters ----------

export const ROOMS = [0, 1, 2, 3, 4, 5]; // 5 is "5 or more"
export const FUELS = ["petrol", "diesel", "hybrid", "electric", "gpl"];
export const BODIES = ["small", "sedan", "combi", "suv", "coupe", "cabrio", "minivan"];

/** Words that say an ad has an extra, for the sites that have no filter for it. */
const EXTRA_WORDS = {
  garage: /garagem|estacionamento|parqueamento/,
  lift: /elevador/,
  balcony: /varanda/,
  terrace: /terraco/,
  garden: /jardim/,
  pool: /piscina/,
  ac: /ar[ -]condicionado|climatiza/,
  furnished: /mobilad[oa]/,
  gps: /\bgps\b|navegacao/,
  camera: /camara (de )?(marcha|traseira|estacionamento|360|tras)|camara 360/,
  carplay: /car ?play|android auto/,
  sunroof: /te[ct]*o (de abrir|panoramico)|panoramic/,
  heated: /(bancos|assentos)[^.]{0,30}aquecid/,
  sensors: /sensor(es)? (de )?(estacionamento|parqueamento|traseiro|parking)/,
  cruise: /cruise ?control/,
  leather: /(estofos|bancos|interior)[^.]{0,25}pele/,
};
export const EXTRAS = {
  homes: ["garage", "lift", "balcony", "terrace", "garden", "pool", "ac", "furnished"],
  cars: ["gps", "camera", "carplay", "sunroof", "heated", "sensors", "cruise", "leather"],
};
/** "sem garagem" and "não tem elevador" do not count. */
const says = (extra, text) => EXTRA_WORDS[extra].test(flat(text).replace(/\b(sem|nao tem|nao possui) [a-z]+( (nem|ou) [a-z]+)?/g, " "));

const number = (value) => {
  const n = Math.round(Number(value));
  return value !== "" && value != null && Number.isFinite(n) && n > 0 ? n : null;
};
const oneOf = (value, list) => (list.includes(value) ? value : null);
const some = (values, list) => (Array.isArray(values) ? list.filter((x) => values.includes(x)) : []);
const range = (min, max) => (min && max && min > max ? [max, min] : [min, max]);

/** Keeps only what a search can have, whether it comes from the form or from a saved copy. */
export function cleanFilters(raw = {}) {
  const [min, max] = range(number(raw.min), number(raw.max));
  const common = { min, max, place: placeOf(raw.place)?.id ?? null, state: oneOf(raw.state, ["new", "used"]) };
  if (raw.kind === "homes") {
    const [sizeMin, sizeMax] = range(number(raw.sizeMin), number(raw.sizeMax));
    return { kind: "homes", deal: raw.deal === "rent" ? "rent" : "buy", type: raw.type === "house" ? "house" : "flat", ...common, sizeMin, sizeMax, rooms: some(raw.rooms, ROOMS), extras: some(raw.extras, EXTRAS.homes) };
  }
  const make = findMake(raw.make);
  return {
    kind: "cars", make: make?.id ?? null, model: (make && String(raw.model ?? "").trim().slice(0, 60)) || null, ...common, place: placeOf(raw.place)?.district.id ?? null,
    yearMin: number(raw.yearMin), kmMax: number(raw.kmMax), fuel: oneOf(raw.fuel, FUELS), gearbox: oneOf(raw.gearbox, ["manual", "automatic"]), body: oneOf(raw.body, BODIES), extras: some(raw.extras, EXTRAS.cars),
  };
}

// ---------- reading ----------

const nextData = (html) => {
  const start = html.indexOf(">", html.indexOf('id="__NEXT_DATA__"')) + 1;
  return JSON.parse(html.slice(start, html.indexOf("</script>", start))).props.pageProps;
};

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

/** Every entry of this type in the page's JSON-LD, whatever it is inside of. */
function linkedData(html, type) {
  const found = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    if (node["@type"] === type) return void found.push(node);
    Object.values(node).forEach(walk);
  };
  for (const [, text] of html.matchAll(/<script[^>]*ld(?:\+|&#x2B;)json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      walk(JSON.parse(text));
    } catch {
      // another block can still be fine
    }
  }
  return found;
}

const digits = (value) => {
  const n = parseFloat(String(value ?? "").replace(/[^\d.,]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};
const time = (value) => Date.parse(value) || null;

export function fuelOf(text) {
  const value = flat(text);
  if (/hibri|hybrid|hibride|plug/.test(value)) return "hybrid";
  if (/eletric|electric/.test(value)) return "electric";
  if (/diesel/.test(value)) return "diesel";
  if (/gpl/.test(value)) return "gpl";
  return /gasolina|^gaz$/.test(value) ? "petrol" : null;
}
const gearboxOf = (text) => (/^aut/i.test(text ?? "") ? "automatic" : /^man/i.test(text ?? "") ? "manual" : null);
const BODY_NAMES = {
  "city-car": "small", mini: "small", compact: "small", citadino: "small", utilitario: "small", hatchback: "small", "pequeno-citadino": "small",
  sedan: "sedan", familiar: "sedan", executivo: "sedan", combi: "combi", carrinha: "combi", wagon: "combi", suv: "suv", "suv-tt": "suv",
  coupe: "coupe", cabrio: "cabrio", convertible: "cabrio", minivan: "minivan", monovolume: "minivan", van: "van",
};
const roomsOf = (text) => {
  const found = /^t(\d+)/i.exec(text ?? "");
  return found ? Number(found[1]) : null;
};

// ---------- sites ----------

const address = (base, params) => {
  const query = params.filter(([, value]) => value != null && value !== "").map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join("&");
  return base + (query ? "?" + query : "");
};
const list = (name, values) => values.map((value, i) => [`search[${name}][${i}]`, value]);
const pageNumber = (page) => (page > 1 ? page : null);

// Imovirtual files the islands by island, not by region.
const ISLANDS = {
  "angra-do-heroismo": "ilha-terceira", "praia-da-vitoria": "ilha-terceira", "calheta-acores": "ilha-de-sao-jorge", velas: "ilha-de-sao-jorge", corvo: "ilha-do-corvo", horta: "ilha-do-faial",
  "lagoa-acores": "ilha-de-sao-miguel", nordeste: "ilha-de-sao-miguel", "ponta-delgada": "ilha-de-sao-miguel", povoacao: "ilha-de-sao-miguel", "ribeira-grande": "ilha-de-sao-miguel", "vila-franca-do-campo": "ilha-de-sao-miguel",
  "lajes-das-flores": "ilha-das-flores", "santa-cruz-das-flores": "ilha-das-flores", "lajes-do-pico": "ilha-do-pico", madalena: "ilha-do-pico", "sao-roque-do-pico": "ilha-do-pico", "santa-cruz-da-graciosa": "ilha-da-graciosa", "vila-do-porto": "ilha-de-santa-maria",
  "porto-santo": "ilha-de-porto-santo",
};
const NUMBERS = ["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "MORE"]; // the living room counts too: T0 is "ONE"

const imovirtual = {
  domain: "imovirtual.com",
  kind: "homes",
  extras: ({ type, deal }) => (type === "house" ? {} : { garage: "GARAGE", lift: "LIFT", balcony: "BALCONY", terrace: "TERRACE", garden: "GARDEN", ...(deal === "rent" && { ac: "AIR_CONDITIONING" }) }),
  url(f, page) {
    const { district, town } = placeOf(f.place) ?? {};
    if (district?.id === "acores" && !town) return null;
    if (f.state && f.deal === "rent") return null;
    const place = !district ? "todo-o-pais" : [isIsland(district) ? ISLANDS[town?.id] ?? "ilha-da-madeira" : district.id, town && plainTown(town)].filter(Boolean).join("/");
    const known = this.extras(f);
    const rooms = f.rooms.flatMap((n) => (n === 5 ? NUMBERS.slice(5) : [NUMBERS[n]]));
    return address(`https://www.imovirtual.com/pt/resultados/${f.deal === "rent" ? "arrendar" : "comprar"}/${f.type === "house" ? "moradia" : "apartamento"}/${place}`, [
      ["priceMin", f.min], ["priceMax", f.max], ["areaMin", f.sizeMin], ["areaMax", f.sizeMax],
      ["roomsNumber", rooms.length ? `[${rooms}]` : null],
      ["extras", f.extras.some((x) => known[x]) ? `[${f.extras.map((x) => known[x]).filter(Boolean)}]` : null],
      ["market", { new: "PRIMARY", used: "SECONDARY" }[f.state]],
      ["by", "LATEST"], ["direction", "DESC"], ["page", pageNumber(page)],
    ]);
  },
  read(html) {
    const { items, pagination } = nextData(html).data.searchAds;
    return {
      total: pagination.totalItems,
      more: pagination.currentPage < pagination.totalPages,
      ads: items.map((x) => ({
        url: `https://www.imovirtual.com/pt/anuncio/${x.slug}`, title: x.title, price: x.totalPrice?.value ?? null, currency: x.totalPrice?.currency,
        place: x.location?.reverseGeocoding?.locations?.at(-1)?.fullName?.split(", ").slice(0, 2).join(", "),
        size: x.areaInSquareMeters, rooms: NUMBERS.includes(x.roomsNumber) ? NUMBERS.indexOf(x.roomsNumber) : null, at: time(x.dateCreated), text: x.shortDescription, photos: x.images?.map((image) => image.url),
      })),
    };
  },
};

const OLX_PLACES = { "viana-do-castelo": "vianadocastelo", "castelo-branco": "castelobranco", "vila-real": "vilareal", madeira: "madeira-madeira", acores: null };
const OLX_FUELS = { petrol: ["gasolina"], diesel: ["diesel"], hybrid: ["hibrido", "plugin-hybrid"], electric: ["electrico"], gpl: ["gpl"] };
const SITE_BODIES = { small: ["city-car", "mini", "compact"] }; // the others have the same name in the sites

export const olxAds = (html) => {
  const { ads, totalElements, pageNumber: at, totalPages } = olxData(html).listing.listing;
  return {
    total: totalElements,
    more: at + 1 < totalPages,
    ads: ads.map((x) => {
      const value = (key) => x.params.find((p) => p.key === key)?.normalizedValue;
      return {
        // OLX also shows the ads of Imovirtual and Standvirtual.
        url: x.externalUrl || x.url, title: x.title, price: x.price?.regularPrice?.value ?? null, currency: x.price?.regularPrice?.currencyCode, place: x.location?.cityName, at: time(x.createdTime), text: x.description, photos: x.photos,
        size: digits(value("area_util")), rooms: roomsOf(value("tipologia")), furnished: value("mobilado") === "mobilado-sim",
        year: digits(value("year")), km: digits(value("quilometros")), fuel: fuelOf(value("combustivel")), gearbox: gearboxOf(value("gearbox")), body: BODY_NAMES[value("body_type")],
      };
    }),
  };
};
/** OLX has no towns, only parishes. We search for the name of the town, and then look at the parish. */
const olxPlace = ({ district, town } = {}) => {
  const region = district && (district.id in OLX_PLACES ? (town && district.id === "madeira" ? null : OLX_PLACES[district.id]) : district.id);
  const words = town ? slugify(town.name.replace(/ \(.*/, "")) : district?.id === "acores" ? "acores" : null;
  return [region, words && `q-${words}`].filter(Boolean).map((part) => part + "/").join("");
};
const olxPrice = (f) => [["search[filter_float_price:from]", f.min], ["search[filter_float_price:to]", f.max]];
const olxOrder = (page) => [["search[order]", "created_at:desc"], ["page", pageNumber(page)]];

const olxHomes = {
  domain: "olx.pt",
  kind: "homes",
  parishOnly: true,
  extras: () => ({ furnished: "mobilado-sim" }),
  url(f, page) {
    const type = f.type === "house" ? `casas-moradias-para-arrendar-vender/moradias-${f.deal === "rent" ? "arrenda" : "venda"}` : `apartamento-casa-a-venda/apartamentos-${f.deal === "rent" ? "arrenda" : "venda"}`;
    return address(`https://www.olx.pt/imoveis/${type}/${olxPlace(placeOf(f.place) ?? {})}`, [
      ...olxPrice(f), ["search[filter_float_area_util:from]", f.sizeMin], ["search[filter_float_area_util:to]", f.sizeMax],
      ...list("filter_enum_tipologia", f.rooms.flatMap((n) => (n === 5 ? ["t5", "t6", "t7", "t8", "t9", "t10-ou-superior"] : ["t" + n]))),
      ...list("filter_enum_condicao", { new: ["novo", "em-construcao"], used: ["usado", "renovado", "para-recuperar", "ruina"] }[f.state] ?? []),
      ...list("filter_enum_mobilado", f.extras.includes("furnished") ? ["mobilado-sim"] : []),
      ...olxOrder(page),
    ]);
  },
  read: olxAds,
};

const CJ_FUELS = { petrol: 1, diesel: 2, electric: 5, gpl: 3 }; // a hybrid can be one of two, so it is checked here
const custoJustoAds = (html, f) => {
  const page = nextData(html);
  return {
    ads: page.listItems.filter((x) => x.type === (f.deal === "rent" ? "let" : "sell")).map((x) => ({
      url: new URL(x.url, "https://www.custojusto.pt").href, title: x.title, price: x.price || null, place: [x.locationNames?.parish, x.locationNames?.county].filter(Boolean).join(", "), at: time(x.listTime), text: x.body, photos: [x.imageFullURL],
      size: digits(x.params?.size), rooms: roomsOf(x.params?.rooms),
      year: digits(x.params?.regdate), km: digits(x.params?.mileage), fuel: fuelOf(x.params?.fuel), gearbox: gearboxOf(x.params?.gearbox), body: BODY_NAMES[/\/carros-usados\/([a-z-]+)\//.exec(x.url)?.[1]],
    })),
  };
};
// Its rules for robots leave out the minimum of rooms and the other pages, so the rooms are checked here.
const custoJustoHomes = {
  domain: "custojusto.pt",
  kind: "homes",
  extras: () => ({}),
  url: (f, page) =>
    page > 1 || f.state ? null : address(`https://www.custojusto.pt/${f.place ?? "portugal"}/imobiliario/${f.type === "house" ? "moradias" : "apartamentos"}-${f.deal === "rent" ? "arrendar" : "venda"}`, [
      ["ps", f.min], ["pe", f.max], ["ss", f.sizeMin], ["se", f.sizeMax], ["roe", f.rooms.length && !f.rooms.includes(5) ? Math.max(...f.rooms) + 3 : null],
    ]),
  read: custoJustoAds,
};

const superCasa = {
  domain: "supercasa.pt",
  kind: "homes",
  noText: true,
  extras: () => ({ ac: "ar-condicionado", lift: "elevador", garage: "garagem", garden: "jardim", pool: "piscina", terrace: "terraco" }),
  url(f, page) {
    const { district, town } = placeOf(f.place) ?? {};
    if (!district || (district.id === "acores" && !town) || /-acores$/.test(town?.id)) return null; // it needs a place, and mixes up the towns with the same name
    const known = this.extras(f);
    const filters = [
      f.type === "house" ? "moradias" : "apartamentos",
      ...new Set(f.rooms.map((n) => "t" + Math.min(n, 4))), // "t4" is 4 or more
      f.min && `preco-min-${f.min}`, f.max && `preco-max-${f.max}`, f.sizeMin && `area-min-${f.sizeMin}`, f.sizeMax && `area-max-${f.sizeMax}`,
      { new: "novo", used: "bom-estado" }[f.state],
      ...Object.keys(known).filter((x) => f.extras.includes(x)).map((x) => known[x]),
    ].filter(Boolean).join(",");
    return `https://supercasa.pt/${f.deal === "rent" ? "arrendar" : "comprar"}-casas/${town ? plainTown(town) : district.id + "-distrito"}/com-${filters}${page > 1 ? `/pagina-${page}` : ""}?ordem=atualizado-desc`;
  },
  read(html, f) {
    // Its list of ads has no photos. They come apart, for the page to draw.
    const photos = new Map(html.split(/\{"id":(?=\d+,"limit":)/).slice(1).map((part) => [/^\d+/.exec(part)[0], [...part.matchAll(/"image2x":"([^"]+)"/g)].map((m) => m[1])]));
    const ads = linkedData(html, "RealEstateListing").map((x) => {
      const offer = [x.offers].flat()[0] ?? {};
      const home = offer.itemOffered ?? {};
      const rooms = home.numberOfBedrooms ?? null;
      // It gives no title, and no date either, but its newer ads have higher numbers.
      const title = [f.type === "house" ? "Moradia" : "Apartamento", rooms != null && `T${rooms}`].filter(Boolean).join(" ");
      const number = /\/i(\d+)/.exec(x.url)?.[1];
      return { url: x.url, serial: Number(number) || null, photos: photos.get(number), title, price: digits(offer.price), currency: offer.priceCurrency, place: (placeOf(f.place).town ?? placeOf(f.place).district).name.replace(/ \(.*/, ""), size: home.floorSize?.value ?? null, rooms };
    });
    return { ads, more: /pagina-\d+/.test(html) && ads.length >= 20 };
  },
};

const casaPlace = ({ district, town } = {}) => {
  if (!district) return ["-", "-"];
  const { code, towns } = CASA_CODES.get(district.id);
  if (!town) return code ? [code, "-"] : null;
  const found = towns[district.towns.indexOf(town)];
  return found === "-" ? null : code ? [code, found] : found.split("/");
};
const GONE = /class="stamp[^>]*>(Vendido|Reservado|Arrendado|Comprado|Concretizado)</;
const comprarCasa = {
  domain: "comprarcasa.pt",
  kind: "homes",
  noText: true,
  extras: () => ({ terrace: 5, garage: 6, pool: 8, balcony: 9, ac: "74" }), // a number is the position of a yes or no
  url(f, page) {
    const place = casaPlace(placeOf(f.place) ?? {});
    if (!place) return null;
    const known = this.extras();
    const wants = Array.from({ length: 10 }, (_, i) => (f.extras.some((x) => known[x] === i) ? 1 : 0));
    const between = (min, max) => (max ? `${min ?? 0}|${max}` : min ?? "-");
    const rooms = f.rooms.flatMap((n) => (n === 5 ? [5, 6, 7, 8, 9, 10] : [n]));
    return address(`https://www.comprarcasa.pt/imoveis/${[
      1, f.deal === "rent" ? 6 : 2, f.type === "house" ? 2 : 1, ...place, "-", "-", between(f.min, f.max), between(f.sizeMin, f.sizeMax), "-", rooms.join(",") || "-",
      "-", "-", "-", "-", f.state === "new" ? 1 : "-", "-", "-", f.extras.includes("ac") ? known.ac : "-", "-", wants.join(","), 1,
    ].map((part) => encodeURIComponent(part)).join("/")}/`, [["adv", 1], ["el", 32], ["orderby", 0], ["p", page > 1 ? page - 1 : null]]);
  },
  read(html, f) {
    const [, at, last] = /P(?:á|&#225;)gina (\d+) de (\d+)/.exec(html) ?? [];
    const ads = html.split('<a class="prop').slice(1).filter((card) => !GONE.test(card)).map((card) => {
      const path = decode(/href="([^"]+)"/.exec(card)?.[1]);
      const [name, price] = decode(/class="prop_title">([\s\S]*?)<\/h2>/.exec(card)?.[1]).split("|");
      return {
        url: "https://comprarcasa.pt" + path, title: name, price: /\d/.test(price) ? digits(price) : null, currency: "EUR", serial: Number(/[?&]id=(\d+)/.exec(path)?.[1]) || null,
        place: decode(/class="prop_subTitle">([^<]*)/.exec(card)?.[1]).replace(/ ?\([^)]*\)/g, "").split(", ").slice(-2).join(", "),
        size: digits(/icon-housearea"><\/i>([^<]*)/.exec(card)?.[1]), rooms: roomsOf(/\bT\d+/.exec(name)?.[0]) ?? digits(/icon-bed"><\/i>([^<]*)/.exec(card)?.[1]),
        photos: [...card.matchAll(/(?:url\(|data-bg=")(https:[^)"]+)/g)].map((m) => decode(m[1])),
      };
    });
    // It can only ask for one state. The others are in the address of each ad.
    return { total: f.state === "used" ? null : digits(/<span>([\d.\s]+)<\/span> resultados/.exec(html)?.[1]), more: Number(at) < Number(last), ads: f.state === "used" ? ads.filter((ad) => !/\/(novo|em-construcao|projecto)\?/.test(ad.url)) : ads };
  },
};

const STAND_FUELS = { petrol: ["gaz"], diesel: ["diesel"], hybrid: ["hibride-gaz", "hibride-diesel", "plugin-hybrid"], electric: ["electric"], gpl: ["gpl"] };
const standvirtual = {
  domain: "standvirtual.com",
  kind: "cars",
  noText: true,
  extras: () => ({
    gps: ["navigation_system", ["1"]], camera: ["rear_view_camera", ["1"]], carplay: ["apple_carplay", ["1"]], heated: ["heated_seat_driver", ["1"]], sensors: ["park_distance_control_rear", ["1"]],
    sunroof: ["sunroof", ["glass-sunroof-fixed", "glass-tiltslide-sunroof-electric", "glass-tiltslide-sunroof-manual"]],
    cruise: ["cruisecontrol_type", ["cruise-control", "adaptive-cruise-control", "adaptive-cruise-control-predictive"]],
    leather: ["upholstery_type", ["leather-upholstery"]],
  }),
  url(f, page) {
    const { district } = placeOf(f.place) ?? {};
    if (district && isIsland(district)) return null; // it files them by island
    const known = this.extras();
    const model = findModel(findMake(f.make), f.model)?.model.id;
    return address(["https://www.standvirtual.com/carros", { new: "novos", used: "usados" }[f.state], f.make, district?.id].filter(Boolean).join("/"), [
      ["search[filter_enum_model]", model],
      ["search[filter_float_price:from]", f.min], ["search[filter_float_price:to]", f.max],
      ["search[filter_float_first_registration_year:from]", f.yearMin], ["search[filter_float_mileage:to]", f.kmMax],
      ...list("filter_enum_fuel_type", STAND_FUELS[f.fuel] ?? []), ["search[filter_enum_gearbox]", f.gearbox],
      ...list("filter_enum_body_type", f.body ? SITE_BODIES[f.body] ?? [f.body] : []),
      ...f.extras.flatMap((x) => (known[x][1].length > 1 ? list("filter_enum_" + known[x][0], known[x][1]) : [[`search[filter_enum_${known[x][0]}]`, known[x][1][0]]])),
      ["search[order]", "created_at_first:desc"], ["page", pageNumber(page)],
    ]);
  },
  read(html) {
    const found = Object.values(nextData(html).urqlState).map((x) => JSON.parse(x.data)).find((x) => x?.advertSearch).advertSearch;
    return {
      total: found.totalCount,
      more: found.pageInfo.currentOffset + found.pageInfo.pageSize < found.totalCount,
      ads: found.edges.map(({ node: x }) => {
        const value = (key) => x.parameters.find((p) => p.key === key)?.value;
        return {
          url: x.url, title: x.title, price: digits(x.price?.amount?.value ?? x.price?.amount?.units), currency: x.price?.amount?.currencyCode, place: [x.location?.city?.name, x.location?.region?.name].filter(Boolean).join(", "), at: time(x.createdAt), photos: [x.thumbnail?.x2],
          year: digits(value("first_registration_year")), km: digits(value("mileage")), fuel: fuelOf(value("fuel_type")), gearbox: gearboxOf(value("gearbox")), body: BODY_NAMES[value("body_type")],
        };
      }),
    };
  },
};

const olxCars = {
  domain: "olx.pt",
  kind: "cars",
  extras: () => ({}),
  url(f, page) {
    const found = findModel(findMake(f.make), f.model);
    const models = !found ? [] : found.version ? [found.version.id] : found.model.versions.length ? [found.model.id, ...found.model.versions.map((v) => v.id)] : [found.model.id];
    return address(`https://www.olx.pt/carros-motos-e-barcos/carros/${f.make ? ({ vw: "volkswagen-vw" }[f.make] ?? f.make) + "/" : ""}${olxPlace(placeOf(f.place) ?? {})}`, [
      ...list("filter_enum_modelo", models), ...olxPrice(f),
      ["search[filter_float_year:from]", f.yearMin], ["search[filter_float_quilometros:to]", f.kmMax],
      ...list("filter_enum_combustivel", OLX_FUELS[f.fuel] ?? []), ...list("filter_enum_gearbox", f.gearbox ? [f.gearbox] : []),
      ...list("filter_enum_body_type", f.body ? SITE_BODIES[f.body] ?? [f.body] : []),
      ...list("filter_enum_condicao", { new: ["novo"], used: ["usado"] }[f.state] ?? []),
      ...olxOrder(page),
    ]);
  },
  read: olxAds,
};

const custoJustoCars = {
  domain: "custojusto.pt",
  kind: "cars",
  extras: () => ({}),
  url: (f, page) =>
    page > 1 || f.state === "new" ? null : address(["https://www.custojusto.pt", f.place ?? "portugal", "veiculos/carros-usados", f.make].filter(Boolean).join("/"), [
      ["ps", f.min], ["pe", f.max], ["rs", f.yearMin], ["me", f.kmMax], ["gb", { manual: 1, automatic: 2 }[f.gearbox]], ["fu", CJ_FUELS[f.fuel]],
    ]),
  read: custoJustoAds,
};

const piscaPisca = {
  domain: "piscapisca.pt",
  kind: "cars",
  noText: true,
  extras: () => ({}),
  url(f, page) {
    if (f.state === "new") return null;
    const model = findModel(findMake(f.make), f.model)?.model.id;
    // It filters by fuel only when there is no make or place. With them, the fuel is checked here.
    const fuel = !f.make && !f.place && { petrol: "gasolina", diesel: "diesel", electric: "eletrico", gpl: "gpl" }[f.fuel];
    return address(["https://www.piscapisca.pt/carros", fuel && `combustivel/${fuel}`, f.make && ({ vw: "volkswagen" }[f.make] ?? f.make), model, f.place].filter(Boolean).join("/"), [
      ["preco-de", f.min], ["preco-ate", f.max], ["ano-de", f.yearMin], ["km-ate", f.kmMax], ["page", pageNumber(page)],
    ]);
  },
  read(html) {
    const ads = linkedData(html, "Car").map((x) => ({
      url: x.url, title: x.name, price: digits(x.offers?.price), currency: x.offers?.priceCurrency, place: [x.offers?.seller?.address?.addressLocality, x.offers?.seller?.address?.addressRegion].filter(Boolean).join(", "), region: x.offers?.seller?.address?.addressRegion, make: x.brand?.name,
      year: digits(x.vehicleModelDate), km: digits(x.mileageFromOdometer?.value), fuel: fuelOf(x.fuelType), gearbox: gearboxOf(x.vehicleTransmission), body: BODY_NAMES[slugify(x.bodyType)],
    }));
    return { ads, more: ads.length >= 20 && /[?&;]page=\d/.test(html) };
  },
};

const SANTOGAL_FUELS = { petrol: "10134", diesel: "10130", hybrid: "10135,10136,10137,10138,10139,10140", electric: "10131", gpl: "440256" };
const SANTOGAL_BODIES = { small: 10181, sedan: 10177, combi: 10170, suv: 10178, coupe: 10174, cabrio: 10169, minivan: 10175 };
/** The codes of the model you wrote, and whether they are of that model alone. It may have it under a shorter name: "Q4 e-tron" is its "Q4", and "Atto 3" is in its "Atto". */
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
const santogal = {
  domain: "santogal.pt",
  kind: "cars",
  noText: true,
  extras: () => ({}),
  url(f, page) {
    // It does not say where a car is, and knows an automatic gearbox but not a manual one.
    const known = SANTOGAL_CODES.get(f.make);
    if (f.place || f.gearbox === "manual" || (f.make && !known)) return null;
    const { codes } = santogalModels(f);
    const text = !codes.length && findModel(findMake(f.make), f.model) ? f.model.split(/\s+/).join(",") : null; // anything else, like "Cooper", is looked for in the titles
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
          url: new URL(text(/data-detail-url="([^"]+)"/), "https://www.santogal.pt").href, title: `${findMake(make)?.name ?? make} ${text(/model_label">([^<]*)/)}`, make, model: exact ? f.model : /data-detail-url="\/[^/"]*\/([^/"]*)/.exec(card)?.[1], price: digits(/class="price">\s*([\d.,]+)/.exec(card)?.[1]), currency: "EUR",
          year: digits(spec("year")), km: digits(spec("km")), fuel: fuelOf(spec("fuel")),
          photos: [...card.matchAll(/data-src="(\/media\/[^"]+)"/g)].map((m) => new URL(decode(m[1]), "https://www.santogal.pt").href),
        };
      }),
    };
  },
};

export const SOURCES = [imovirtual, superCasa, olxHomes, custoJustoHomes, comprarCasa, standvirtual, olxCars, custoJustoCars, piscaPisca, santogal];

/** The sites of a search, each with its address, or without one when it can't do what you asked. */
export function plan(f, page = 1) {
  return SOURCES.filter((s) => s.kind === f.kind).map((source) => {
    const known = source.extras(f);
    const blind = source.noText && f.extras.some((x) => !known[x]); // nothing there would tell us
    return { source, domain: source.domain, url: blind ? null : source.url(f, page) };
  });
}

// ---------- what matches ----------

const inside = (value, min, max) => value == null || ((!min || value >= min) && (!max || value <= max));

/** Checks one ad against the filters. What an ad does not say counts as a match, because the site already filtered. */
export function fits(ad, f, source) {
  if (!ad.price || !ad.url || !inside(ad.price, f.min, f.max)) return false;
  const known = source.extras(f);
  if (f.extras.some((x) => !known[x] && !says(x, `${ad.title}. ${ad.text ?? ""}`))) return false;
  if (f.kind === "homes") {
    const { town } = placeOf(f.place) ?? {};
    if (town && source.parishOnly && ad.place && !slugifyParts(ad.place).some((part) => town.parishes.includes(part) || part === slugify(town.name))) return false;
    if (f.type === "flat" && /\b(moradia|vivenda)\b/i.test(ad.title) && !/apartamento/i.test(ad.title)) return false;
    return inside(ad.size, f.sizeMin, f.sizeMax) && (!f.rooms.length || ad.rooms == null || f.rooms.includes(Math.min(ad.rooms, 5)));
  }
  const make = findMake(f.make);
  if (make && ad.make && findMake(ad.make)?.id !== make.id) return false; // sent to another page
  const byHand = !["standvirtual.com", "olx.pt"].includes(source.domain) || !findModel(make, f.model) || (source.domain === "standvirtual.com" && findModel(make, f.model).version);
  if (f.model && byHand && !namesModel(`${ad.title} ${ad.model ?? ""}`, make, f.model)) return false;
  if (f.place && ad.region && slugify(ad.region) !== f.place) return false;
  return inside(ad.year, f.yearMin, null) && inside(ad.km, null, f.kmMax) && ["fuel", "gearbox", "body"].every((key) => !f[key] || !ad[key] || ad[key] === f[key]);
}
const slugifyParts = (place) => place.replace(/\([^)]*\)/g, "").split(/,| e /i).map(slugify);

/** The ads of one site that match, ready to show. */
export function readAds(source, html, f) {
  const { ads, total, more = false } = source.read(html, f);
  const seen = new Set();
  const kept = ads.filter((ad) => fits(ad, f, source) && !seen.has(ad.url) && seen.add(ad.url)).map(({ url, title, price, currency, place, size, rooms, year, km, fuel, gearbox, at, serial, photos }) => ({ url, title: String(title ?? "").replace(/\s+/g, " ").trim().slice(0, 160), price, currency: currency || "EUR", place, size, rooms, year, km, fuel, gearbox, at, serial, photos: cleanPhotos(photos) }));
  const known = source.extras(f);
  return { ads: kept, total: total ?? null, more, partial: f.extras.some((x) => !known[x]) };
}

/** What identifies an ad. OLX links to those of other sites with a slightly different address. */
export const adId = (url) => /-(ID\w+)(\.html)?$/.exec(url)?.[1] ?? url;

/** The same home or car in two sites: same price, and the same size and rooms, or year and kilometres. */
const sameKey = (ad) => (ad.km && ad.year ? `${ad.price}|${ad.year}|${ad.km}` : ad.size && ad.rooms != null ? `${ad.price}|${Math.round(ad.size)}|${ad.rooms}` : null);

/** One list from every site: one of each in turn, so no site hides the others. The same ad in two sites is one line. */
export function mergeAds(lists) {
  const merged = [];
  const byKey = new Map();
  const byId = new Map();
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.ads.length)); i += 1) {
    for (const { domain, ads } of lists) {
      const ad = ads[i];
      if (!ad) continue;
      const known = byId.get(adId(ad.url));
      if (known) {
        if (!known.from.includes(domain)) known.from.push(domain);
        continue;
      }
      const host = new URL(ad.url).hostname;
      const key = sameKey(ad);
      const twin = key && byKey.get(key)?.find((other) => !other.urls.some((url) => new URL(url).hostname === host));
      if (twin) {
        twin.urls.push(ad.url);
        if (!twin.from.includes(domain)) twin.from.push(domain);
        if (!twin.photos?.length) twin.photos = ad.photos;
        byId.set(adId(ad.url), twin);
        continue;
      }
      const entry = { ...ad, urls: [ad.url], from: [domain] };
      merged.push(entry);
      byId.set(adId(ad.url), entry);
      if (key) byKey.set(key, [...(byKey.get(key) ?? []), entry]);
    }
  }
  return merged;
}

// ---------- saved searches ----------

export const SEEN_LIMIT = 1500;
const CLOCKS = 48 * 3600_000; // an ad can show up a little after it was written

/**
 * What is new since the last check. An older ad can move up into the first page
 * when others are removed, so it has to be recent, by its date or its number. A
 * site that gives neither only tells you about lower prices. `read` are the
 * sites that answered now: nothing is new in a site we had never read.
 */
export function news(search, ads, read, clearlyLower) {
  const fresh = [];
  const cheaper = [];
  const seen = { ...search.seen };
  const since = (search.lastChecked ?? Infinity) - CLOCKS;
  // Each site counts its ads its own way. Before version 1.30 only Supercasa was counted.
  const serials = typeof search.serial === "number" ? { "supercasa.pt": search.serial } : { ...search.serial };
  const last = { ...serials };
  for (const ad of ads) {
    const ids = ad.urls.map(adId);
    const before = ids.map((id) => seen[id]).find((p) => p != null);
    const site = new URL(ad.url).hostname;
    const recent = ad.at ? ad.at >= since : ad.serial > (last[site] ?? Infinity);
    if (ad.serial) serials[site] = Math.max(serials[site] ?? 0, ad.serial);
    if (before == null) {
      if (recent && ad.from.some((domain) => search.read?.includes(domain))) fresh.push(ad);
    } else if (clearlyLower(ad.price, before)) cheaper.push({ ...ad, before });
    // Small drops leave the old price there, so several of them add up to one alert.
    const price = before != null && ad.price < before && !clearlyLower(ad.price, before) ? before : ad.price;
    for (const id of ids) {
      delete seen[id]; // so the ones still there stay last
      seen[id] = price;
    }
  }
  return {
    fresh, cheaper,
    seen: Object.fromEntries(Object.entries(seen).slice(-SEEN_LIMIT)),
    serial: serials,
    read: [...new Set([...(search.read ?? []), ...read])],
  };
}

/** Adds the next page to what is on the screen, without repeating ads. */
export function addPage(ads, next) {
  const have = new Set(ads.flatMap((ad) => ad.urls.map(adId)));
  return [...ads, ...next.filter((ad) => !ad.urls.some((url) => have.has(adId(url))))];
}

/** Two searches with the same filters are the same search. */
export const searchKey = (f) => JSON.stringify(Object.entries(f).sort(([a], [b]) => a.localeCompare(b)));
