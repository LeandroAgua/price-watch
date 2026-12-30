import { PAUSE } from "../lib/pauses.js";
import { PAUSE_BETWEEN_REQUESTS_MS } from "../lib/sites.js";
import { sleep } from "../lib/time.js";
import { change } from "./store.js";

// Asking each site slowly, and leaving alone those that refuse.

const lastAsked = new Map();

/** Waits for your turn in this site. */
export async function politely(domain) {
  const at = Math.max(Date.now(), (lastAsked.get(domain) ?? 0) + PAUSE_BETWEEN_REQUESTS_MS);
  lastAsked.set(domain, at); // taken before waiting, so two at once don't leave together
  await sleep(at - Date.now());
}

/** `key` is the domain of the site, with FIND before it when only the search stops. */
export const pauseSite = (key) => change("paused", (paused) => ({ ...paused, [key]: Date.now() + PAUSE }));
