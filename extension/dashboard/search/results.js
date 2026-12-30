import { numberText } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { addPage } from "../../lib/search/ads.js";
import { plan } from "../../lib/search/sources.js";
import { call } from "../../ui/call.js";
import { $, el, link, note, option } from "../../ui/dom.js";
import { adCard, waitingCards } from "./ad-card.js";
import { rememberFilters } from "./form.js";
import { message, savedAs, view } from "./view.js";

// Asking the sites, and showing what they answered.

const FIRST = 12;
const MORE = 24;

const cheapest = (ad) => ad.price;
const dearest = (ad) => -ad.price;
const SORTS = {
  homes: { sortSites: null, sortPrice: cheapest, sortDear: dearest, sortSize: (ad) => (ad.size ? ad.price / ad.size : Infinity) },
  cars: { sortSites: null, sortPrice: cheapest, sortDear: dearest, sortKm: (ad) => ad.km ?? Infinity },
};

const output = $("search-results");

/** Searches with these filters. True when it worked. `news` are the ads to point out. */
export async function run(filters, news = []) {
  const { kind } = filters;
  const isHere = () => view.kind === kind; // you can go to another tab while it searches
  const button = $("search-form").querySelector("button.primary");
  rememberFilters(filters);
  button.disabled = true;
  message(t("searchingSites", { n: plan(filters).filter((p) => p.url).length }));
  output.replaceChildren(waitingCards());
  if (matchMedia("(max-width: 1080px)").matches) output.scrollIntoView({ block: "start" }); // the filters are above, not beside
  try {
    const found = await call("search", { filters });
    view.last[kind] = { ...found, news: new Set(news), page: 1, shown: FIRST, sort: view.last[kind]?.sort ?? "sortSites" };
    if (isHere()) {
      message("");
      drawResults();
    }
    return true;
  } catch (error) {
    if (isHere()) {
      drawResults();
      message(error.message, true);
    }
    return false;
  } finally {
    button.disabled = false;
  }
}

function sortMenu(found) {
  const node = el("select", { "aria-label": t("sortBy"), onchange: () => {
    found.sort = node.value;
    drawResults();
  } }, ...Object.keys(SORTS[view.kind]).map((key) => option(key, t(key))));
  node.value = found.sort;
  return node;
}

function saveButton(filters) {
  const isSaved = !!savedAs(filters);
  const textContent = t(isSaved ? "searchSaved" : "saveSearch");
  const button = el("button", { type: "button", "data-key": "save", disabled: isSaved, title: t("saveSearchAbout"), textContent, onclick: async () => {
    button.disabled = true;
    try {
      await call("saveSearch", { filters });
      button.textContent = t("searchSaved");
    } catch (error) {
      message(error.message, true);
      button.disabled = false;
    }
  } });
  return button;
}

/** How each site answered. */
function siteNotes(sites) {
  const names = (list) => list.map((s) => s.name).join(", ");
  const answered = sites.filter((s) => s.state === "ok");
  const left = sites.filter((s) => s.state === "left");
  const partial = answered.filter((s) => s.partial);
  const textOf = (s) => (s.total ? t("adsOf", { site: s.name, n: numberText(s.total) }) : s.name);
  return [
    el("p", { className: "small" }, ...answered.flatMap((s, i) => [i > 0 && " · ", link(s.url, textOf(s))])),
    left.length > 0 && note(t("cantFilter", { sites: names(left) })),
    partial.length > 0 && note(t("partlyFilter", { sites: names(partial) })),
    ...sites.filter((s) => s.state === "failed").map((s) => note(s.error, "error")),
  ];
}

function countText(n, sites) {
  if (n) return t(n === 1 ? "resultsCountOne" : "resultsCount", { n });
  return t(sites.some((s) => s.state === "ok") ? "noResults" : "noAnswer");
}

export function drawResults() {
  const found = view.last[view.kind];
  if (!found) return output.replaceChildren(el("p", { className: "nothing", textContent: t("searchHint") }));
  const { ads, sites, filters } = found;
  const by = SORTS[view.kind][found.sort];
  const sorted = by ? [...ads].sort((a, b) => by(a) - by(b)) : ads;
  const canAsk = sites.some((s) => s.state === "ok" && s.more);
  const more = el("button", {
    type: "button", className: "more", "data-key": "more-results", hidden: sorted.length <= found.shown && !canAsk,
    textContent: t("moreResults"), onclick: () => showMore(found, more),
  });
  output.replaceChildren(
    el("div", { className: "stack notes" },
      el("div", { className: "row spread" },
        el("h3", { textContent: countText(ads.length, sites) }),
        el("div", { className: "row" }, ads.length > 1 && sortMenu(found), saveButton(filters))),
      ...siteNotes(sites)),
    el("div", { className: "ads" }, ...sorted.slice(0, found.shown).map((ad) => adCard(ad, found))),
    el("div", { className: "row" }, more, found.note && note(found.note, found.failed ? "error" : "muted", { role: "status" })));
}

/** Asks the sites for their next page, and adds what is new to `found`. False when it failed. */
async function askMore(found, kind) {
  let next;
  try {
    next = await call("search", { filters: found.filters, page: found.page + 1 });
  } catch (error) {
    Object.assign(found, { note: error.message, failed: true });
    return false;
  }
  if (view.last[kind] !== found) return false; // another search started meanwhile
  const before = found.ads.length;
  found.page += 1;
  found.ads = addPage(found.ads, next.ads);
  for (const site of found.sites) {
    const now = next.sites.find((s) => s.domain === site.domain);
    if (site.state === "ok") site.more = now?.state === "ok" && now.more;
  }
  const nothing = t(found.sites.some((s) => s.more) ? "noneHere" : "noMoreResults");
  Object.assign(found, { note: found.ads.length > before ? "" : nothing, failed: false });
  return true;
}

/** Shows more of what we have, and asks the sites for more when that ends. */
async function showMore(found, button) {
  const { kind } = view;
  const from = found.shown;
  if (found.ads.length <= from) {
    button.disabled = true;
    button.textContent = t("working");
    const worked = await askMore(found, kind);
    if (view.kind !== kind || view.last[kind] !== found) return;
    if (!worked) return drawResults();
  }
  found.shown = from + MORE;
  drawResults();
  output.querySelectorAll(".ad")[from]?.querySelector(".title a")?.focus({ preventScroll: true });
}
