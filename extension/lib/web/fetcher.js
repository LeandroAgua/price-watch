import { AppError, BlockedError, ReadError } from "../errors.js";
import { isbnIn, isHome, photoOf } from "../readers/page.js";
import { pageTitle } from "../readers/html.js";
import { READERS } from "../readers/index.js";
import { siteFor } from "../sites.js";
import { DAY } from "../time.js";
import { startRequest } from "./meter.js";
import { checkOnline } from "./online.js";
import { isAllowed, parseRobots } from "./robots.js";

// Everything that is read from shops goes through here.

const ROBOTS_TTL = DAY;
const robotsCache = new Map();
const REFUSED = [401, 403, 429, 503];

/** Some shops still use the older alphabet, and "Calças" would lose its accents. */
async function textOf(response) {
  const old = /charset=["']?(iso-8859-1|iso-8859-15|windows-1252)/i;
  const copy = response.clone();
  const text = await response.text();
  const charset = response.headers.get("content-type")?.match(old)?.[1] ?? (text.includes("\ufffd") ? text.slice(0, 5000).match(old)?.[1] : null);
  return charset ? new TextDecoder(charset).decode(await copy.arrayBuffer()) : text;
}

/** Shops can compress the files of their product lists. */
async function unzipped(response) {
  const blob = await response.blob();
  const [a, b] = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const zipped = a === 0x1f && b === 0x8b;
  return new Response(zipped ? blob.stream().pipeThrough(new DecompressionStream("gzip")) : blob).text();
}

/** One request, counted for the statistics under `why`. No cookies: we read the public page, never your account. */
async function get(url, why, { read = textOf, seconds = 25 } = {}) {
  const done = startRequest(url, why);
  let response;
  let text;
  try {
    response = await fetch(url, { credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(seconds * 1000) });
    text = await read(response);
  } catch {
    checkOnline(); // it may be our own connection
    throw new AppError("errUnreachable");
  } finally {
    done(text == null ? 0 : response.status, text);
  }
  return { status: response.status, finalUrl: response.url || url, text };
}

/** Some shops answer 200 with a page that checks if you are a person. That is a refusal too. */
const isBotCheck = (text) => /<title>\s*(Just a moment|Client Challenge)/i.test(text.slice(0, 20_000));

function checkStatus(status, text) {
  if (REFUSED.includes(status) || isBotCheck(text)) throw new BlockedError("errRefused", { status });
  if (status !== 200) throw new AppError("errStatus", { status });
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
  const { status, text } = await get(url, "find", { read: unzipped, seconds: 60 });
  checkStatus(status, text);
  return text;
}

/** The text of a page the site lets us read. `why` is for the statistics. */
export async function getPage(url, why) {
  await checkRobots(url, why);
  const { status, finalUrl, text } = await get(url, why);
  if (status === 404 || status === 410) throw new ReadError("errGone");
  checkStatus(status, text);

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
  const endings = [site.name, site.domain].flatMap((name) => [` | ${name}`, ` | ${name} Portugal`, ` compre online em ${name}`, ` em ${name}`, ` - ${name}`]);
  const extra = endings.find((end) => title.toLowerCase().endsWith(end.toLowerCase()));
  if (extra) reading.title = title.slice(0, -extra.length);
  if (site.group === "homes" || (site.homes && isHome(html, url))) reading.home = true;
  else if (site.group) delete reading.home;
  const photo = (!site.group || reading.home || reading.car || ["cars", "games"].includes(site.group)) && photoOf(html);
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
  if (site.refuses) throw new ReadError("errRefuses", { site: site.name });
  if (site.ad && !site.ad.test(new URL(url).pathname)) throw new ReadError("errSingleAd", { site: site.name });
  return readPage(site, await getPage(site.source?.(url) ?? url, why), url);
}
