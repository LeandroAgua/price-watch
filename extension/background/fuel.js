import { AppError, BlockedError } from "../lib/errors.js";
import { ALL_FUELS, fuelOf, listSource, readStations, stationsIn } from "../lib/fuel/stations.js";
import { isPaused } from "../lib/pauses.js";
import { isIsland, placeOf } from "../lib/search/places.js";
import { FUEL } from "../lib/sites.js";
import { load, remember, remembered } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { getPage } from "../lib/web/fetcher.js";
import { pauseSite, politely } from "./pace.js";

// The stations to choose from. Those you follow are checked like any other page.

const KEPT = 10 * MINUTE; // so another town of the same district asks nothing

async function askStations(url, fuel) {
  const known = await remembered(url);
  if (known) return known;
  if (isPaused(await load("paused", {}), url)) throw new AppError("errPaused", { site: FUEL.name });
  await politely(FUEL.domain);
  try {
    const stations = readStations(await getPage(url, "fuel"), fuel);
    await remember(url, stations, KEPT);
    return stations;
  } catch (error) {
    if (error instanceof BlockedError) await pauseSite(FUEL.domain);
    throw error;
  }
}

/** The prices of a fuel, or of all, in the stations of a place. The cheapest first. */
export async function stations({ fuel, place }) {
  const where = placeOf(place);
  if ((fuel !== ALL_FUELS && !fuelOf(fuel)) || !where) throw new AppError("errPlaceName");
  if (isIsland(where.district)) throw new AppError("errFuelIslands");
  return stationsIn(await askStations(listSource(fuel, place), fuel), place);
}
