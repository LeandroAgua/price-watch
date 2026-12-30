import { AppError } from "../lib/errors.js";
import { cleanUrl, siteFor } from "../lib/sites.js";
import { load, remember, remembered, save } from "../lib/storage.js";
import { MINUTE, sleep } from "../lib/time.js";
import { readPage, readUrl } from "../lib/web/fetcher.js";
import { checkOnline } from "../lib/web/online.js";
import { addAlerts, sendPending } from "./alerts.js";
import { suggest } from "./same-product.js";
import { exclusive } from "./store.js";
import { applyReading, byUrl, pair } from "./watches.js";

// Shops that refuse automatic checks are read only when you open their pages (see visit.js).

const KEPT = 30 * MINUTE;
const WAIT = 1.5 * MINUTE;

export async function noteVisit(pageUrl, html) {
  const url = cleanUrl(pageUrl);
  const site = siteFor(url);
  if (!site.visitOnly) return;
  let reading;
  try {
    reading = readPage(site, html, url);
  } catch {
    return; // not a product page
  }
  await remember("visit:" + url, reading, KEPT);
  await exclusive(async () => {
    const watches = await load("watches", {});
    const watch = byUrl(watches, url);
    if (!watch) return suggest(url, reading);
    if (watch.price != null && watch.currency !== reading.currency) return;
    const events = await applyReading(watch, reading, watches);
    pair(watches, watch);
    await save({ watches });
    await addAlerts(events);
  });
  sendPending();
}

/** Opens the page for you and waits until it was read. */
async function openAndWait(url) {
  await chrome.tabs.create({ url });
  const deadline = Date.now() + WAIT;
  let reading = null;
  while (!reading && Date.now() < deadline) {
    await sleep(1000);
    reading = await remembered("visit:" + url);
  }
  return reading;
}

/** Reads a page for you. A shop that refuses automatic checks is read from your own visit, which `open` starts. */
export async function readForUser(url, open = false) {
  checkOnline();
  const site = siteFor(url);
  if (!site.visitOnly) return readUrl(url, "add");
  if (site.ad && !site.ad.test(new URL(url).pathname)) throw new AppError("errSingleAd", { site: site.name });
  const reading = (await remembered("visit:" + url)) ?? (open ? await openAndWait(url) : null);
  if (!reading) throw new AppError("errVisitFirst", { site: site.name });
  return reading;
}
