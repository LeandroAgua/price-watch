import { nextData } from "../../readers/html.js";
import { address } from "../address.js";
import { BODY_NAMES, digits, fuelOf, gearboxOf, roomsOf, time } from "../fields.js";

const CJ_FUELS = { petrol: 1, diesel: 2, electric: 5, gpl: 3 }; // a hybrid can be one of two, so it is checked here
const custoJustoAds = (html, f) => {
  const page = nextData(html);
  return {
    ads: page.listItems.filter((x) => x.type === (f.deal === "rent" ? "let" : "sell")).map((x) => ({
      url: new URL(x.url, "https://www.custojusto.pt").href, title: x.title, price: x.price || null,
      place: [x.locationNames?.parish, x.locationNames?.county].filter(Boolean).join(", "), at: time(x.listTime), text: x.body, photos: [x.imageFullURL],
      size: digits(x.params?.size), rooms: roomsOf(x.params?.rooms),
      year: digits(x.params?.regdate), km: digits(x.params?.mileage), fuel: fuelOf(x.params?.fuel),
      gearbox: gearboxOf(x.params?.gearbox), body: BODY_NAMES[/\/carros-usados\/([a-z-]+)\//.exec(x.url)?.[1]],
    })),
  };
};

// Its rules for robots leave out the minimum of rooms and the other pages, so the rooms are checked here.
export const custoJustoHomes = {
  domain: "custojusto.pt",
  kind: "homes",
  extras: () => ({}),
  url(f, page) {
    if (page > 1 || f.state) return null;
    const type = f.type === "house" ? "moradias" : "apartamentos";
    return address(`https://www.custojusto.pt/${f.place ?? "portugal"}/imobiliario/${type}-${f.deal === "rent" ? "arrendar" : "venda"}`, [
      ["ps", f.min], ["pe", f.max], ["ss", f.sizeMin], ["se", f.sizeMax],
      ["roe", f.rooms.length && !f.rooms.includes(5) ? Math.max(...f.rooms) + 3 : null],
    ]);
  },
  read: custoJustoAds,
};

export const custoJustoCars = {
  domain: "custojusto.pt",
  kind: "cars",
  extras: () => ({}),
  url(f, page) {
    if (page > 1 || f.state === "new") return null;
    return address(["https://www.custojusto.pt", f.place ?? "portugal", "veiculos/carros-usados", f.make].filter(Boolean).join("/"), [
      ["ps", f.min], ["pe", f.max], ["rs", f.yearMin], ["me", f.kmMax], ["gb", { manual: 1, automatic: 2 }[f.gearbox]], ["fu", CJ_FUELS[f.fuel]],
    ]);
  },
  read: custoJustoAds,
};
