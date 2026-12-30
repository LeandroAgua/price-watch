import { errorText, locale, t } from "./i18n.js";
import { addPage, adId, BODIES, cleanFilters, DISTRICTS, EXTRAS, findMake, findPlace, FUELS, MAKES, PLACES, placeOf, plan, ROOMS, searchKey } from "./search.js";
import { adPrice, areaPrice, factsOf, nameOf, roomName } from "./searchtext.js";
import { siteFor } from "./sites.js";
import { call, checked, el, link, photoBox, shortList } from "./ui.js";

// The search for homes and cars: its form, its results and the saved ones.

const FIRST = 12;
const MORE = 24;
const FEW_SAVED = 3;

// ---------- the fields ----------

const labelled = (key, node, className = "") => el("label", { className }, el("span", { textContent: t(key) }), node);
const numberInput = (name, value, key, placeholder = "") => el("input", { type: "number", min: 0, step: 1, inputMode: "numeric", name, value: value ?? "", placeholder, "aria-label": t(key) });

/** "Price" with its two ends. */
const rangeField = (key, unit, [min, max], names, f) =>
  el("div", { className: "field wide", role: "group", "aria-label": t(key) }, el("span", { className: "small muted", textContent: `${t(key)} (${unit})` }),
    el("div", { className: "range" }, numberInput(names[0], f[names[0]], min, t("min")), numberInput(names[1], f[names[1]], max, t("max"))));

/** One choice among a few, all of them in sight. */
function segment(name, options, value) {
  const node = el("div", { className: "segment", role: "group", "data-name": name, "data-value": value ?? "" });
  node.append(...options.map(([id, text]) => el("button", { type: "button", textContent: text, "aria-pressed": (value ?? "") === id, onclick: () => {
    node.dataset.value = id;
    for (const each of node.children) each.setAttribute("aria-pressed", each.dataset.id === id);
  }, "data-id": id })));
  return node;
}

/** Several choices at once. */
const chips = (key, name, options, values) =>
  el("div", { className: "row chips", role: "group", "aria-label": t(key) }, el("span", { className: "small muted", textContent: t(key) }),
    ...options.map(([id, text]) => {
      const chip = el("button", { type: "button", className: "chip", "data-many": name, "data-id": id, "aria-pressed": values.includes(id), textContent: text, onclick: () => chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") !== "true") });
      return chip;
    }));

const choice = (name, key, options, value, className) => {
  const node = el("select", { name }, el("option", { value: "", textContent: t(name === "place" ? "everywhere" : "anyOne") }), ...options.map(([id, text]) => el("option", { value: id, textContent: text })));
  node.value = value ?? "";
  return labelled(key, node, className);
};
const stateField = (f) => el("div", { className: "field" }, el("span", { className: "small muted", textContent: t("state") }), segment("state", [["", t("any")], ["new", t("state_new")], ["used", t("state_used")]], f.state));
const extrasField = (f) => chips("extras", "extras", EXTRAS[f.kind].map((x) => [x, t("extra_" + x)]), f.extras);
const priceField = (f) => rangeField("price", "€", ["priceMin", "priceMax"], ["min", "max"], f);

const homeFields = (f) => [
  segment("deal", [["buy", t("buy_")], ["rent", t("rent_")]], f.deal),
  segment("type", [["flat", t("flat")], ["house", t("house")]], f.type),
  el("div", { className: "fields" },
    labelled("place", el("input", { name: "place", value: placeOf(f.place)?.label ?? "", autocomplete: "off", spellcheck: false, placeholder: t("placeExample"), list: "search-places" }), "wide"),
    priceField(f),
    rangeField("size", "m²", ["sizeMin", "sizeMax"], ["sizeMin", "sizeMax"], f)),
  chips("rooms", "rooms", ROOMS.map((n) => [n, roomName(n)]), f.rooms),
  stateField(f),
  extrasField(f),
  el("datalist", { id: "search-places" }, ...PLACES.map((p) => el("option", { value: p.label }))),
];

function carFields(f) {
  const make = el("input", { name: "make", value: findMake(f.make)?.name ?? "", autocomplete: "off", spellcheck: false, list: "search-makes", placeholder: t("anyOne") });
  const model = el("input", { name: "model", value: f.model ?? "", autocomplete: "off", spellcheck: false, list: "search-models", placeholder: t("anyOne") });
  const models = el("datalist", { id: "search-models" });
  const fill = () => {
    const found = findMake(make.value);
    model.disabled = !found;
    models.replaceChildren(...(found?.models ?? []).flatMap((m) => [m, ...m.versions]).map(({ name }) => el("option", { value: name })));
  };
  fill();
  make.oninput = () => {
    model.value = "";
    fill();
  };
  return [
    el("div", { className: "fields" },
      labelled("make", make), labelled("model", model),
      choice("place", "place", DISTRICTS.map((d) => [d.id, d.name]), f.place, "wide"),
      priceField(f),
      labelled("yearMin", numberInput("yearMin", f.yearMin, "yearMin")), labelled("kmMax", numberInput("kmMax", f.kmMax, "kmMax")),
      choice("fuel", "fuel", FUELS.map((x) => [x, t("fuel_" + x)]), f.fuel),
      choice("gearbox", "gearbox", ["manual", "automatic"].map((x) => [x, t("gearbox_" + x)]), f.gearbox),
      choice("body", "body", BODIES.map((x) => [x, t("body_" + x)]), f.body, "wide")),
    stateField(f),
    extrasField(f),
    el("datalist", { id: "search-makes" }, ...MAKES.map((m) => el("option", { value: m.name }))),
    models,
  ];
}

/** What the form says now. A place or make that is not in the lists would search everywhere, so it is refused. */
function readForm(form, kind) {
  const raw = { kind, ...Object.fromEntries(new FormData(form)), rooms: [], extras: [] };
  for (const node of form.querySelectorAll("[data-name]")) raw[node.dataset.name] = node.dataset.value;
  for (const node of form.querySelectorAll('[data-many][aria-pressed="true"]')) raw[node.dataset.many].push(node.dataset.many === "rooms" ? Number(node.dataset.id) : node.dataset.id);
  const wrong = (name, key) => {
    form.elements[name].focus();
    throw new Error(t(key));
  };
  if (kind === "homes" && raw.place.trim()) raw.place = findPlace(raw.place)?.id ?? wrong("place", "errPlaceName");
  if (kind === "cars" && raw.make.trim() && !findMake(raw.make)) wrong("make", "errMakeName");
  return cleanFilters(raw);
}

// ---------- the panel ----------

const newest = null; // the order the sites gave
const SORTS = {
  homes: { sortSites: newest, sortPrice: (a) => a.price, sortDear: (a) => -a.price, sortSize: (a) => (a.size ? a.price / a.size : Infinity) },
  cars: { sortSites: newest, sortPrice: (a) => a.price, sortDear: (a) => -a.price, sortKm: (a) => a.km ?? Infinity },
};

export function searchPanel({ form, status, output, savedSection, savedList }) {
  let kind = null;
  let searches = {};
  let following = new Set(); // the ads you follow
  const savedShown = new Map(); // how far the list was opened
  const last = { homes: null, cars: null }; // the results of each tab stay while the page is open

  const show = (text, isError = false) => {
    status.textContent = text;
    status.classList.toggle("error", isError);
    status.hidden = !text;
  };
  const savedAs = (f) => Object.values(searches).find((s) => searchKey(s.filters) === searchKey(f));
  const remembered = () => {
    try {
      return JSON.parse(localStorage.getItem("search:" + kind)) ?? {};
    } catch {
      return {};
    }
  };

  function drawForm(filters = remembered()) {
    const f = cleanFilters({ ...filters, kind });
    const button = el("button", { className: "primary", textContent: t("search") });
    form.replaceChildren(...(kind === "homes" ? homeFields(f) : carFields(f)), el("div", { className: "go" }, button));
  }

  async function run(filters, news = []) {
    const of = kind;
    const button = form.querySelector("button.primary");
    localStorage.setItem("search:" + of, JSON.stringify(filters));
    button.disabled = true;
    show(t("searchingSites", { n: plan(filters).filter((p) => p.url).length }));
    output.replaceChildren(el("div", { className: "ads", "aria-hidden": "true" }, ...Array.from({ length: 6 }, () => el("div", { className: "ad waiting" }, el("span", { className: "photo" }), el("span", { className: "ad-body" })))));
    if (matchMedia("(max-width: 860px)").matches) output.scrollIntoView({ block: "start" }); // the filters are above, not beside
    try {
      const found = await call("search", { filters });
      last[of] = { ...found, news: new Set(news), page: 1, shown: FIRST, sort: last[of]?.sort ?? "sortSites" };
      if (of === kind) {
        show("");
        drawResults();
      }
      return true;
    } catch (error) {
      if (of === kind) {
        drawResults();
        show(error.message, true);
      }
      return false;
    } finally {
      button.disabled = false;
    }
  }

  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      run(readForm(form, kind));
    } catch (error) {
      show(error.message, true);
    }
  };

  function adCard(ad, { filters, news }) {
    const followed = ad.urls.some((url) => following.has(adId(url)));
    const problem = el("p", { className: "small error", role: "status", hidden: true });
    const known = !!siteFor(ad.url).group; // Chrome only lets us read the sites in the list
    const follow = known && el("button", { type: "button", className: "buy", "data-key": "follow:" + ad.url, disabled: followed, textContent: t(followed ? "followed" : "follow"), "aria-label": `${t(followed ? "followed" : "follow")}: ${ad.title}`, onclick: async () => {
      follow.disabled = true;
      problem.hidden = true;
      try {
        await call("track", { url: ad.url, tab: kind });
        follow.textContent = t("followed");
      } catch (error) {
        problem.textContent = error.message;
        problem.hidden = false;
        follow.disabled = false;
      }
    } });
    const area = areaPrice(ad, filters);
    return el("article", { className: "ad" },
      photoBox(ad.photos, kind, ad.url),
      ad.urls.some((url) => news.has(adId(url))) && el("span", { className: "level down badge", textContent: t("isNews") }),
      el("div", { className: "ad-body" },
        el("p", {}, el("span", { className: "price", textContent: adPrice(ad) }), area && el("span", { className: "small muted", textContent: ` ${area}` })),
        el("p", { className: "title" }, link(ad.url, ad.title)),
        el("p", { className: "small", textContent: factsOf(ad) }),
        ad.place && el("p", { className: "small muted one", title: ad.place, textContent: ad.place }),
        problem),
      el("div", { className: "ad-foot" },
        el("p", { className: "small muted" }, ...ad.urls.flatMap((url, i) => [i > 0 && " · ", i ? link(url, siteFor(url).name) : siteFor(url).name])),
        follow));
  }

  function drawResults() {
    const found = last[kind];
    if (!found) return output.replaceChildren(el("p", { className: "nothing", textContent: t("searchHint") }));
    const { ads, sites, filters } = found;
    const by = SORTS[kind][found.sort] ?? newest;
    const sorted = by ? [...ads].sort((a, b) => by(a) - by(b)) : ads;
    const sort = el("select", { "aria-label": t("sortBy"), onchange: () => {
      found.sort = sort.value;
      drawResults();
    } }, ...Object.keys(SORTS[kind]).map((key) => el("option", { value: key, textContent: t(key) })));
    sort.value = found.sort;

    const mine = savedAs(filters);
    const save = el("button", { type: "button", "data-key": "save", disabled: !!mine, title: t("saveSearchAbout"), textContent: t(mine ? "searchSaved" : "saveSearch"), onclick: async () => {
      save.disabled = true;
      try {
        await call("saveSearch", { filters });
        save.textContent = t("searchSaved");
      } catch (error) {
        show(error.message, true);
        save.disabled = false;
      }
    } });

    const names = (list) => list.map((s) => s.name).join(", ");
    const left = sites.filter((s) => s.state === "left");
    const partial = sites.filter((s) => s.state === "ok" && s.partial);
    const canAsk = sites.some((s) => s.state === "ok" && s.more);
    const more = el("button", { type: "button", className: "more", "data-key": "more-results", hidden: sorted.length <= found.shown && !canAsk, textContent: t("moreResults"), onclick: () => showMore(found, more) });
    const top = el("div", { className: "row spread" },
      el("h3", { textContent: ads.length ? t(ads.length === 1 ? "resultsCountOne" : "resultsCount", { n: ads.length }) : t(sites.some((s) => s.state === "ok") ? "noResults" : "noAnswer") }),
      el("div", { className: "row" }, ads.length > 1 && sort, save));
    output.replaceChildren(
      el("div", { className: "stack notes" },
        top,
        el("p", { className: "small" }, ...sites.filter((s) => s.state === "ok").flatMap((s, i) => [i > 0 && " · ", link(s.url, s.total ? t("adsOf", { site: s.name, n: s.total.toLocaleString(locale()) }) : s.name)].filter(Boolean))),
        left.length > 0 && el("p", { className: "small muted", textContent: t("cantFilter", { sites: names(left) }) }),
        partial.length > 0 && el("p", { className: "small muted", textContent: t("partlyFilter", { sites: names(partial) }) }),
        ...sites.filter((s) => s.state === "failed").map((s) => el("p", { className: "small error", textContent: s.error }))),
      el("div", { className: "ads" }, ...sorted.slice(0, found.shown).map((ad) => adCard(ad, found))),
      el("div", { className: "row" }, more, found.note && el("p", { className: `small ${found.failed ? "error" : "muted"}`, role: "status", textContent: found.note })));
  }

  /** Shows more of what we have, and asks the sites for more when that ends. */
  async function showMore(found, button) {
    const from = found.shown;
    if (found.ads.length <= from) {
      const of = kind;
      button.disabled = true;
      button.textContent = t("working");
      let next;
      try {
        next = await call("search", { filters: found.filters, page: found.page + 1 });
      } catch (error) {
        Object.assign(found, { note: error.message, failed: true });
        return void (of === kind && drawResults());
      }
      if (last[of] !== found) return; // another search started meanwhile
      const before = found.ads.length;
      found.page += 1;
      found.ads = addPage(found.ads, next.ads);
      for (const site of found.sites) {
        const now = next.sites.find((s) => s.domain === site.domain);
        if (site.state === "ok") site.more = now?.state === "ok" && now.more;
      }
      Object.assign(found, { note: found.ads.length > before ? "" : t(found.sites.some((s) => s.more) ? "noneHere" : "noMoreResults"), failed: false });
      if (of !== kind) return;
    }
    found.shown = from + MORE;
    drawResults();
    output.querySelectorAll(".ad")[from]?.querySelector(".title a")?.focus({ preventScroll: true });
  }

  function drawSaved() {
    const mine = Object.values(searches).filter((s) => s.filters.kind === kind).sort((a, b) => b.news.length - a.news.length || b.createdAt - a.createdAt);
    savedSection.hidden = !mine.length;
    const key = savedList.contains(document.activeElement) && document.activeElement.dataset.key;
    savedList.replaceChildren(shortList("saved:" + kind, mine, (search) => {
      const name = nameOf(search.filters);
      const { news } = search;
      return el("div", { className: "card-row" },
        el("button", { type: "button", className: "card", "data-key": "saved:" + search.id, onclick: async () => {
          drawForm(search.filters);
          if (await run(cleanFilters(search.filters), news)) call("seenSearch", { id: search.id }).catch(() => {});
        } },
          el("span", { className: "card-main" }, el("span", { className: "title", textContent: name }), el("span", { className: "small muted" }, search.error ? el("span", { className: "error", textContent: `! ${errorText(search.error)} ` }) : null, checked(search.lastChecked))),
          news.length > 0 && el("span", { className: "level down", textContent: t(news.length === 1 ? "newsCountOne" : "newsCount", { n: news.length }) })),
        el("button", { type: "button", className: "remove", title: t("remove"), "aria-label": t("removeSearch", { name }), "data-key": "unsave:" + search.id, textContent: "✕", onclick: () => call("removeSearch", { id: search.id }).catch((error) => show(error.message, true)) }));
    }, { first: FEW_SAVED, shown: savedShown, className: "stack tight compact" }));
    if (key) savedList.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  }

  return {
    /** Shows the search of a tab: "homes", "cars", or nothing. */
    open(name) {
      kind = name;
      show("");
      if (!kind) return void (savedSection.hidden = true);
      drawForm();
      drawResults();
      drawSaved();
    },
    /** What is saved or followed changed. */
    update(saved, pages) {
      searches = saved;
      following = new Set(pages.map((w) => adId(w.url)));
      if (!kind) return;
      drawSaved();
      const { activeElement } = document;
      const key = output.contains(activeElement) && activeElement.dataset.key;
      drawResults();
      if (key) output.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    },
  };
}
