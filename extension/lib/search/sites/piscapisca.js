import { slugify } from "../../text.js";
import { address, pageNumber } from "../address.js";
import { findMake, findModel } from "../cars.js";
import { BODY_NAMES, digits, fuelOf, gearboxOf } from "../fields.js";
import { listings } from "../listings.js";

export const piscaPisca = {
  domain: "piscapisca.pt",
  kind: "cars",
  noText: true,
  extras: () => ({}),
  url(f, page) {
    if (f.state === "new") return null;
    const model = findModel(findMake(f.make), f.model)?.model.id;
    // It filters by fuel only when there is no make or place. With them, the fuel is checked here.
    const fuel = !f.make && !f.place && { petrol: "gasolina", diesel: "diesel", electric: "eletrico", gpl: "gpl" }[f.fuel];
    const make = f.make && ({ vw: "volkswagen" }[f.make] ?? f.make);
    return address(["https://www.piscapisca.pt/carros", fuel && `combustivel/${fuel}`, make, model, f.place].filter(Boolean).join("/"), [
      ["preco-de", f.min], ["preco-ate", f.max], ["ano-de", f.yearMin], ["km-ate", f.kmMax], ["page", pageNumber(page)],
    ]);
  },
  read(html) {
    const ads = listings(html, "Car").map((x) => {
      const { addressLocality: town, addressRegion: region } = x.offers?.seller?.address ?? {};
      return {
        url: x.url, title: x.name, price: digits(x.offers?.price), currency: x.offers?.priceCurrency,
        place: [town, region].filter(Boolean).join(", "), region, make: x.brand?.name,
        year: digits(x.vehicleModelDate), km: digits(x.mileageFromOdometer?.value),
        fuel: fuelOf(x.fuelType), gearbox: gearboxOf(x.vehicleTransmission), body: BODY_NAMES[slugify(x.bodyType)],
      };
    });
    return { ads, more: ads.length >= 20 && /[?&;]page=\d/.test(html) };
  },
};
