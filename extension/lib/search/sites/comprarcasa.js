import { decode } from "../../readers/html.js";
import { address } from "../address.js";
import { CASA_CODES } from "../data/codes.js";
import { digits, roomsOf } from "../fields.js";
import { placeOf } from "../places.js";

const casaPlace = ({ district, town } = {}) => {
  if (!district) return ["-", "-"];
  const { code, towns } = CASA_CODES.get(district.id);
  if (!town) return code ? [code, "-"] : null;
  const found = towns[district.towns.indexOf(town)];
  return found === "-" ? null : code ? [code, found] : found.split("/");
};
const GONE = /class="stamp[^>]*>(Vendido|Reservado|Arrendado|Comprado|Concretizado)</;
export const comprarCasa = {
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
        url: "https://comprarcasa.pt" + path, title: name, price: /\d/.test(price) ? digits(price) : null, currency: "EUR",
        serial: Number(/[?&]id=(\d+)/.exec(path)?.[1]) || null,
        place: decode(/class="prop_subTitle">([^<]*)/.exec(card)?.[1]).replace(/ ?\([^)]*\)/g, "").split(", ").slice(-2).join(", "),
        size: digits(/icon-housearea"><\/i>([^<]*)/.exec(card)?.[1]),
        rooms: roomsOf(/\bT\d+/.exec(name)?.[0]) ?? digits(/icon-bed"><\/i>([^<]*)/.exec(card)?.[1]),
        photos: [...card.matchAll(/(?:url\(|data-bg=")(https:[^)"]+)/g)].map((m) => decode(m[1])),
      };
    });
    const more = Number(at) < Number(last);
    // It can only ask for one state. The others are in the address of each ad.
    if (f.state === "used") return { total: null, more, ads: ads.filter((ad) => !/\/(novo|em-construcao|projecto)\?/.test(ad.url)) };
    return { total: digits(/<span>([\d.\s]+)<\/span> resultados/.exec(html)?.[1]), more, ads };
  },
};
