import { nextData } from "../../readers/html.js";
import { address, pageNumber } from "../address.js";
import { time } from "../fields.js";
import { isIsland, placeOf, plainTown } from "../places.js";

// Imovirtual files the islands by island, not by region.
const ISLANDS = {
  "angra-do-heroismo": "ilha-terceira", "praia-da-vitoria": "ilha-terceira", "calheta-acores": "ilha-de-sao-jorge", velas: "ilha-de-sao-jorge", corvo: "ilha-do-corvo", horta: "ilha-do-faial",
  "lagoa-acores": "ilha-de-sao-miguel", nordeste: "ilha-de-sao-miguel", "ponta-delgada": "ilha-de-sao-miguel", povoacao: "ilha-de-sao-miguel", "ribeira-grande": "ilha-de-sao-miguel", "vila-franca-do-campo": "ilha-de-sao-miguel",
  "lajes-das-flores": "ilha-das-flores", "santa-cruz-das-flores": "ilha-das-flores", "lajes-do-pico": "ilha-do-pico", madalena: "ilha-do-pico", "sao-roque-do-pico": "ilha-do-pico", "santa-cruz-da-graciosa": "ilha-da-graciosa", "vila-do-porto": "ilha-de-santa-maria",
  "porto-santo": "ilha-de-porto-santo",
};
const NUMBERS = ["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "MORE"]; // the living room counts too: T0 is "ONE"

export const imovirtual = {
  domain: "imovirtual.com",
  kind: "homes",
  extras: ({ type, deal }) => (type === "house" ? {} : {
    garage: "GARAGE", lift: "LIFT", balcony: "BALCONY", terrace: "TERRACE", garden: "GARDEN", ...(deal === "rent" && { ac: "AIR_CONDITIONING" }),
  }),
  url(f, page) {
    const { district, town } = placeOf(f.place) ?? {};
    if (district?.id === "acores" && !town) return null;
    if (f.state && f.deal === "rent") return null;
    const region = district && (isIsland(district) ? ISLANDS[town?.id] ?? "ilha-da-madeira" : district.id);
    const place = region ? [region, town && plainTown(town)].filter(Boolean).join("/") : "todo-o-pais";
    const known = this.extras(f);
    const rooms = f.rooms.flatMap((n) => (n === 5 ? NUMBERS.slice(5) : [NUMBERS[n]]));
    const deal = f.deal === "rent" ? "arrendar" : "comprar";
    return address(`https://www.imovirtual.com/pt/resultados/${deal}/${f.type === "house" ? "moradia" : "apartamento"}/${place}`, [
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
        size: x.areaInSquareMeters, rooms: NUMBERS.includes(x.roomsNumber) ? NUMBERS.indexOf(x.roomsNumber) : null,
        at: time(x.dateCreated), text: x.shortDescription, photos: x.images?.map((image) => image.url),
      })),
    };
  },
};
