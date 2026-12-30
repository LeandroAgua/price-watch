import { nextData } from "../../readers/html.js";
import { address, bodiesOf, list, pageNumber } from "../address.js";
import { findMake, findModel } from "../cars.js";
import { BODY_NAMES, digits, fuelOf, gearboxOf, time } from "../fields.js";
import { isIsland, placeOf } from "../places.js";

const STAND_FUELS = { petrol: ["gaz"], diesel: ["diesel"], hybrid: ["hibride-gaz", "hibride-diesel", "plugin-hybrid"], electric: ["electric"], gpl: ["gpl"] };
export const standvirtual = {
  domain: "standvirtual.com",
  kind: "cars",
  noText: true,
  extras: () => ({
    gps: ["navigation_system", ["1"]], camera: ["rear_view_camera", ["1"]], carplay: ["apple_carplay", ["1"]],
    heated: ["heated_seat_driver", ["1"]], sensors: ["park_distance_control_rear", ["1"]],
    sunroof: ["sunroof", ["glass-sunroof-fixed", "glass-tiltslide-sunroof-electric", "glass-tiltslide-sunroof-manual"]],
    cruise: ["cruisecontrol_type", ["cruise-control", "adaptive-cruise-control", "adaptive-cruise-control-predictive"]],
    leather: ["upholstery_type", ["leather-upholstery"]],
  }),
  url(f, page) {
    const { district } = placeOf(f.place) ?? {};
    if (district && isIsland(district)) return null; // it files them by island
    const known = this.extras();
    const extra = ([name, values]) => (values.length > 1 ? list("filter_enum_" + name, values) : [[`search[filter_enum_${name}]`, values[0]]]);
    const model = findModel(findMake(f.make), f.model)?.model.id;
    return address(["https://www.standvirtual.com/carros", { new: "novos", used: "usados" }[f.state], f.make, district?.id].filter(Boolean).join("/"), [
      ["search[filter_enum_model]", model],
      ["search[filter_float_price:from]", f.min], ["search[filter_float_price:to]", f.max],
      ["search[filter_float_first_registration_year:from]", f.yearMin], ["search[filter_float_mileage:to]", f.kmMax],
      ...list("filter_enum_fuel_type", STAND_FUELS[f.fuel] ?? []), ["search[filter_enum_gearbox]", f.gearbox],
      ...list("filter_enum_body_type", bodiesOf(f)),
      ...f.extras.flatMap((x) => extra(known[x])),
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
          url: x.url, title: x.title, price: digits(x.price?.amount?.value ?? x.price?.amount?.units), currency: x.price?.amount?.currencyCode,
          place: [x.location?.city?.name, x.location?.region?.name].filter(Boolean).join(", "), at: time(x.createdAt), photos: [x.thumbnail?.x2],
          year: digits(value("first_registration_year")), km: digits(value("mileage")), fuel: fuelOf(value("fuel_type")),
          gearbox: gearboxOf(value("gearbox")), body: BODY_NAMES[value("body_type")],
        };
      }),
    };
  },
};
