import { AppError } from "../lib/errors.js";
import { atTimes, checkedFlight, flightUrl, hasOwnTitle } from "../lib/flights/trip.js";
import { stationIn } from "../lib/fuel/stations.js";
import { itemKey, offersOf, setTarget } from "../lib/items.js";
import { isPaused } from "../lib/pauses.js";
import { cleanUrl, FLIGHTS, FUEL, siteFor } from "../lib/sites.js";
import { load, remember, remembered, save } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { readUrl } from "../lib/web/fetcher.js";
import { addAlerts, sendPending } from "./alerts.js";
import { askFlight, FLIGHT_KEPT } from "./flights.js";
import { findSoon, lookAgain } from "./same-product.js";
import { exclusive } from "./store.js";
import { addShop, applyReading, byUrl, newWatch, pair } from "./watches.js";

// Following, changing and removing items.

const PAGE_KEPT = 5 * MINUTE; // so following what you just saw does not read it again

function parseTarget(target) {
  if (target == null || target === "") return null;
  const value = Number(target);
  if (!(value > 0)) throw new AppError("errTarget");
  return value;
}

/** What to follow: a page, a fuel station, or a flight by its route and dates. */
function wantedPage({ url, flight }) {
  if (flight) {
    const checked = checkedFlight(flight);
    return { url: flightUrl(checked), more: { kind: "flight", flight: checked }, read: () => askFlight(checked) };
  }
  const clean = cleanUrl(url);
  if (siteFor(clean) === FLIGHTS) throw new AppError("useFlightForm");
  const isFuel = siteFor(clean) === FUEL;
  if (isFuel && !stationIn(clean)) throw new AppError("useFuelForm");
  return { url: clean, more: isFuel ? { kind: "fuel" } : {}, read: () => readUrl(clean, "add") };
}

/** The price of a page, before you follow it. A flight you asked for a moment ago does not use another check. */
export async function preview({ url: address, flight }) {
  const { url, read } = wantedPage({ url: address, flight });
  const site = siteFor(url);
  const existing = byUrl(await load("watches", {}), url);
  if (existing) return { existing };
  if (isPaused(await load("paused", {}), url)) throw new AppError("errPaused", { site: site.name });
  const key = "preview:" + url;
  let reading = flight ? await remembered(key) : null;
  if (!reading) {
    reading = await read();
    await remember(key, reading, flight ? FLIGHT_KEPT : PAGE_KEPT);
  }
  return { reading, url, site: { name: site.name } };
}

/** One more shop for an item you already follow. */
async function trackInto(watches, id, url, reading) {
  const main = watches[id];
  if (!main) throw new AppError("errNotTracked");
  if (main.currency !== reading.currency) throw new AppError("errCurrency");
  await addShop(watches, main, { url, reading });
  await save({ watches });
  await lookAgain(itemKey(main)); // the new page can bring the barcode
  return main;
}

async function trackNew(watches, url, reading, target, more) {
  const existing = byUrl(watches, url);
  if (existing) return existing;
  const created = newWatch(url, reading, { target, ...more });
  const events = await applyReading(created, reading);
  watches[created.id] = created;
  pair(watches, created);
  if (target != null) for (const offer of offersOf(watches, itemKey(created))) setTarget(offer, target);
  await save({ watches });
  await addAlerts(events);
  return created;
}

/** Follows a page. With `into`, it is one more shop of an item you already follow. `tab` is where you added it. */
export async function track({ url: address, flight, target, into, tab }) {
  const { url, more, read } = wantedPage({ url: address, flight });
  const parsedTarget = parseTarget(target);
  const key = "preview:" + url;
  const reading = (await remembered(key)) ?? (await read());
  await chrome.storage.session.remove(key);
  const site = siteFor(url);
  if (tab === "homes" && !site.group) reading.home = true; // the others say what they sell
  if (tab === "cars" && !reading.home) reading.car = true;
  const watch = await exclusive(async () => {
    const watches = await load("watches", {});
    return into ? trackInto(watches, into, url, reading) : trackNew(watches, url, reading, parsedTarget, more);
  });
  sendPending();
  findSoon();
  return watch;
}

/** Changes only the fields it is given. */
export const update = ({ id, title, target }) =>
  exclusive(async () => {
    const parsed = parseTarget(target);
    const name = String(title ?? "").trim().slice(0, 200);
    const watches = await load("watches", {});
    if (!watches[id]) throw new AppError("errNotTracked");
    for (const offer of offersOf(watches, itemKey(watches[id]))) {
      if (name) offer.title = name;
      // The price is already known, so there is nothing to read again. For a flight, that would use a check.
      if (target !== undefined) setTarget(offer, parsed);
    }
    await save({ watches });
  });

/** Another time of day for a flight you follow. It is only changed if there are flights at that time. */
export async function changeTimes({ id, leaves, returns }) {
  const followed = (watches) => {
    if (!watches[id]?.flight) throw new AppError("errNotTracked");
    return watches[id];
  };
  const old = followed(await load("watches", {}));
  const flight = checkedFlight(atTimes(old.flight, { leaves, returns }));
  if (flightUrl(flight) === old.url) return;
  const { existing, reading, url } = await preview({ flight });
  if (existing) throw new AppError("errSameFlight");
  await exclusive(async () => {
    const watches = await load("watches", {});
    const { createdAt, target, targetMet, title, ...before } = followed(watches);
    if (byUrl(watches, url)) throw new AppError("errSameFlight"); // followed while we were asking
    // The prices so far are of other flights: compared with them, the new ones would raise false alerts.
    const name = hasOwnTitle({ title, flight: before.flight }) ? reading.title : title;
    const watch = newWatch(url, reading, { id, createdAt, target, targetMet, title: name, kind: "flight", flight });
    watches[id] = watch;
    const events = await applyReading(watch, reading, watches);
    await save({ watches });
    await addAlerts(events);
  });
  await chrome.storage.session.remove("preview:" + url);
  sendPending();
}

/** A shop you took out of an item must not be found again. Undoing it allows it again. */
async function refuse(watches, removed, on) {
  const finds = await load("finds", {});
  for (const { watch } of removed) {
    const find = finds[itemKey(watch)];
    if (!find) continue;
    find.skip = find.skip.filter((url) => url !== watch.url);
    if (on && offersOf(watches, itemKey(watch)).length) find.skip.push(watch.url);
  }
  return finds;
}

/** Gives back everything it removed, so the page can undo it. */
export const remove = ({ ids }) =>
  exclusive(async () => {
    const watches = await load("watches", {});
    const removed = [];
    for (const id of ids.filter((one) => Object.hasOwn(watches, one))) {
      removed.push({ watch: watches[id] });
      delete watches[id];
    }
    await save({ watches, finds: await refuse(watches, removed, true) });
    return removed;
  });

export const restore = ({ removed }) =>
  exclusive(async () => {
    const watches = await load("watches", {});
    for (const { watch } of removed) if (!byUrl(watches, watch.url)) watches[watch.id] = watch; // unless followed again in the meantime
    await save({ watches, finds: await refuse(watches, removed, false) });
  });
