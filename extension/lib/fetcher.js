import { AppError } from "./i18n.js";
import { isbnIn, isCar, isHome, photoOf, pageTitle, READERS, ReadError } from "./readers.js";
import { startRequest } from "./meter.js";
import { parseRobots, isAllowed } from "./robots.js";
import { siteFor } from "./sites.js";

/** The site refused us. We stop asking for a while instead of insisting. */
export class BlockedError extends AppError {}

const ROBOTS_TTL = 24 * 3600_000;
const robotsCache = new Map();
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Some shops still use the older alphabet, and "Calças" would lose its accents. */
async function textOf(response) {
  const old = /charset=["']?(iso-8859-1|iso-8859-15|windows-1252)/i;
  const copy = response.clone();
  const text = await response.text();
  const charset = response.headers.get("content-type")?.match(old)?.[1] ?? (text.includes("\ufffd") ? text.slice(0, 5000).match(old)?.[1] : null);
  return charset ? new TextDecoder(charset).decode(await copy.arrayBuffer()) : text;
}

async function get(url, why) {
  const done = startRequest(url, why);
  let response;
  let text;
  try {
    // No cookies: we read the public page, never your account.
    response = await fetch(url, { credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(25_000) });
  } catch {
    done();
    throw new AppError("errUnreachable");
  }
  try {
    text = await textOf(response);
  } finally {
    done(text == null ? 0 : response.status, text);
  }
  return { status: response.status, finalUrl: response.url || url, text };
}

async function checkRobots(url, why) {
  const { origin } = new URL(url);
  let entry = robotsCache.get(origin);
  if (!entry || Date.now() - entry.at > ROBOTS_TTL) {
    const { status, text } = await get(origin + "/robots.txt", why);
    if (status >= 500) throw new AppError("errServer");
    entry = { at: Date.now(), rules: status === 200 ? parseRobots(text) : [] };
    robotsCache.set(origin, entry);
  }
  if (!isAllowed(entry.rules, url)) throw new ReadError("errRobots");
}

/** Reads one file of a shop's product list, which can be compressed. */
export async function readList(url) {
  await checkRobots(url, "find");
  const done = startRequest(url, "find");
  let response;
  let text;
  try {
    response = await fetch(url, { credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(60_000) });
    if ([401, 403, 429, 503].includes(response.status)) throw new BlockedError("errRefused", { status: response.status });
    if (response.status !== 200) throw new AppError("errStatus", { status: response.status });
    const blob = await response.blob();
    const [a, b] = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    const zipped = a === 0x1f && b === 0x8b;
    text = await new Response(zipped ? blob.stream().pipeThrough(new DecompressionStream("gzip")) : blob).text();
    return text;
  } catch (error) {
    throw error instanceof AppError ? error : new AppError("errUnreachable");
  } finally {
    done(response?.status === 200 && text == null ? 0 : response?.status, text);
  }
}

/** The text of a page the site lets us read. `why` is for the statistics. */
export async function getPage(url, why) {
  await checkRobots(url, why);
  const { status, finalUrl, text } = await get(url, why);
  if ([401, 403, 429, 503].includes(status) || /<title>\s*Just a moment/i.test(text)) {
    throw new BlockedError("errRefused", { status });
  }
  if (status === 404 || status === 410) throw new ReadError("errGone");
  if (status !== 200) throw new AppError("errStatus", { status });
  const site = siteFor(url);
  if (siteFor(finalUrl).domain !== site.domain) throw new ReadError("errRedirect");
  // A car that was sold can send us to a list of other cars.
  if (site.ad?.test(new URL(url).pathname) && !site.ad.test(new URL(finalUrl).pathname)) throw new ReadError("errGone");
  return text;
}

/** "Terreno , Aveiro, , Venda" and "Apartamento T3 | Lisboa | 45172039 | CustoJusto.pt" */
function homeTitle(site, title) {
  if (site.domain === "custojusto.pt") title = title.split(" | ")[0];
  return title.replace(/\s*,[\s,]+/g, ", ");
}

/** Reads a page of a shop, and corrects what that shop is known to publish wrong. */
export function readPage(site, html, url) {
  const reading = READERS[site.reader](html, url);
  if (site.fullTitle) reading.title = pageTitle(html) || reading.title;
  // "Product | Shop" and "Product em shop.pt."
  const title = reading.title.replace(/\.$| - https?:\S+$/, "");
  const extra = [site.name, site.domain].flatMap((name) => [` | ${name}`, ` | ${name} Portugal`, ` compre online em ${name}`, ` em ${name}`, ` - ${name}`]).find((end) => title.toLowerCase().endsWith(end.toLowerCase()));
  if (extra) reading.title = title.slice(0, -extra.length);
  if (site.group === "homes" || (site.homes && isHome(html, url))) reading.home = true;
  else if (site.group) delete reading.home;
  if (site.asTold && isCar(html)) reading.car = true;
  const photo = (!site.group || reading.home || reading.car || site.group === "cars") && photoOf(html);
  if (photo) reading.photo = photo;
  if (reading.home) reading.title = homeTitle(site, extra ? reading.title : title);
  if (site.group === "games") reading.title = reading.title.replace(/^(comprar|reservar|buy) /i, "");
  const isbn = site.group === "books" && !reading.gtin && isbnIn(html);
  if (isbn) reading.gtin = isbn;
  if (site.currency) reading.currency = site.currency;
  if (site.stock === false) reading.available = true;
  return reading;
}

export async function readUrl(url, why = "check") {
  const site = siteFor(url);
  if (site.visitOnly) throw new ReadError("errVisitOnly", { site: site.name });
  if (site.ad && !site.ad.test(new URL(url).pathname)) throw new ReadError("errSingleAd", { site: site.name });
  return readPage(site, await getPage(site.source?.(url) ?? url, why), url);
}
