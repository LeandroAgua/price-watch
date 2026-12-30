import { cleanFlightKey, findDates, findSellers, readFlight, testKey } from "../lib/flights/service.js";
import { checkedFlight, flightUrl } from "../lib/flights/trip.js";
import { FLIGHTS } from "../lib/sites.js";
import { load, remember, remembered, save } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { exclusive } from "./store.js";

// The price of flights. Only the first answers with your key are free, so each one
// is counted, and asking again within half an hour uses no check.

export const FLIGHT_KEPT = 30 * MINUTE;

const flightKey = async () => (await load("settings", {})).flightKey;
const countCheck = () => exclusive(async () => save({ flightChecks: (await load("flightChecks", 0)) + 1 }));

export const askFlight = async (flight) => readFlight(flight, await flightKey(), countCheck);

async function askOnce(key, ask) {
  const known = await remembered(key);
  if (known) return known;
  const answer = await ask(await flightKey());
  await remember(key, answer, FLIGHT_KEPT);
  return answer;
}

/** Where to buy one flight option. */
export const sellers = ({ option }) => askOnce("sellers:" + option, (key) => findSellers(option, key, countCheck));

/** What the days around a flight cost. */
export async function dates({ flight }) {
  const checked = checkedFlight(flight);
  return askOnce("dates:" + flightUrl(checked), (key) => findDates(checked, key, countCheck));
}

/** Saves the key for flight prices only if the service knows it. */
export async function connectFlights({ key }) {
  const flightKey = cleanFlightKey(key);
  await testKey(flightKey);
  await exclusive(async () => {
    const { [FLIGHTS.domain]: _, ...paused } = await load("paused", {});
    const watches = await load("watches", {});
    for (const watch of Object.values(watches)) if (watch.flight && watch.error) watch.nextCheck = Date.now();
    await save({ settings: { ...(await load("settings", {})), flightKey }, paused, watches });
  });
}
