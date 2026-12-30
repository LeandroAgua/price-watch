import { readStation } from "../fuel/stations.js";
import { readJsonLd, readMeta } from "./jsonld.js";
import { readIad, readKobo, readMicrodata, readPiscaPisca, readSapo, readStandvirtual, readSteam, readVinted, readXbox } from "./shops.js";

// Readers turn a page's HTML into { title, price, currency, available } and what
// helps to recognise the product. Each shop names the one it uses (see shops/).

export const READERS = {
  jsonld: readJsonLd,
  meta: readMeta,
  microdata: readMicrodata,
  steam: readSteam,
  kobo: readKobo,
  iad: readIad,
  standvirtual: readStandvirtual,
  piscapisca: readPiscaPisca,
  sapo: readSapo,
  vinted: readVinted,
  xbox: readXbox,
  fuel: readStation,
};
