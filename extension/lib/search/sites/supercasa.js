import { listings } from "../listings.js";
import { digits } from "../fields.js";
import { placeOf, plainTown, shortName } from "../places.js";

export const superCasa = {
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
    const place = town ? plainTown(town) : `${district.id}-distrito`;
    return `https://supercasa.pt/${f.deal === "rent" ? "arrendar" : "comprar"}-casas/${place}/com-${filters}${page > 1 ? `/pagina-${page}` : ""}?ordem=atualizado-desc`;
  },
  read(html, f) {
    // Its list of ads has no photos. They come apart, for the page to draw.
    const photosIn = (part) => [...part.matchAll(/"image2x":"([^"]+)"/g)].map((m) => m[1]);
    const photos = new Map(html.split(/\{"id":(?=\d+,"limit":)/).slice(1).map((part) => [/^\d+/.exec(part)[0], photosIn(part)]));
    const { town, district } = placeOf(f.place);
    const ads = listings(html, "RealEstateListing").map((x) => {
      const offer = [x.offers].flat()[0] ?? {};
      const home = offer.itemOffered ?? {};
      const rooms = home.numberOfBedrooms ?? null;
      // It gives no title, and no date either, but its newer ads have higher numbers.
      const title = [f.type === "house" ? "Moradia" : "Apartamento", rooms != null && `T${rooms}`].filter(Boolean).join(" ");
      const number = /\/i(\d+)/.exec(x.url)?.[1];
      return {
        url: x.url, serial: Number(number) || null, photos: photos.get(number), title, price: digits(offer.price), currency: offer.priceCurrency,
        place: shortName(town ?? district), size: home.floorSize?.value ?? null, rooms,
      };
    });
    return { ads, more: /pagina-\d+/.test(html) && ads.length >= 20 };
  },
};
