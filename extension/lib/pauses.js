import { siteFor } from "./sites.js";
import { DAY } from "./time.js";

// A site that refuses us is left alone for a day. `paused` has when each one ends.
// With FIND before its name, only the search for the same item is paused: the
// prices you follow there are other pages.

export const PAUSE = DAY;
export const FIND = "find:";

export const pausedUntil = (paused, url) => paused[siteFor(url).domain] ?? 0;
export const isPaused = (paused, url, now = Date.now()) => pausedUntil(paused, url) > now;

/** The sites that are paused now, the first to come back first. */
export function pausesOf(paused, now) {
  const checking = [];
  const finding = [];
  for (const [key, until] of Object.entries(paused).filter(([, end]) => end > now).sort(([, a], [, b]) => a - b)) {
    (key.startsWith(FIND) ? finding : checking).push({ domain: key.replace(FIND, ""), until });
  }
  return { checking, finding: finding.filter(({ domain }) => !checking.some((one) => one.domain === domain)) };
}
