import { clearlyLower, currencySymbol, money, priceLevel, trend } from "./engine.js";
import { carriersOf, datesText, DAYS_AROUND, flightAbout, isOver, legShort, legText, peopleText } from "./flights.js";
import { errorText, locale, t } from "./i18n.js";
import { tabOf } from "./items.js";
import { siteFor } from "./sites.js";

export async function call(type, data = {}) {
  const reply = await chrome.runtime.sendMessage({ type, ...data });
  if (!reply) throw new Error(t("errNoAnswer"));
  if (reply.error) throw new Error(reply.error);
  return reply.data;
}

/** Small element builder. Text is always set as text, never as HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key in node && key !== "list") node[key] = value; // an input's list can only be set by name
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
}

/** The photos of an ad, with arrows when there are several. Without any, or if they fail, a drawing takes their place. */
export function photoBox(photos, kind, url) {
  const left = [...(photos ?? [])];
  let at = 0;
  const box = el("span", { className: `photo ${kind}` });
  if (!left.length) return box;
  const image = el("img", { alt: "", loading: "lazy", referrerPolicy: "no-referrer", draggable: false });
  const count = el("span", { className: "photo-count" });
  const arrow = (step, key, text) => el("button", { type: "button", className: `arrow ${key}`, title: t(key), "aria-label": t(key), textContent: text, onclick: () => show(at + step) });
  const arrows = [arrow(-1, "previousPhoto", "‹"), arrow(1, "nextPhoto", "›"), count];
  const show = (next) => {
    at = (next + left.length) % left.length;
    image.src = left[at];
    count.textContent = `${at + 1}/${left.length}`;
  };
  image.onerror = () => {
    left.splice(at, 1);
    if (left.length < 2) for (const node of arrows) node.remove();
    if (left.length) show(at % left.length);
    else image.remove();
  };
  show(0);
  box.append(url ? el("a", { href: url, target: "_blank", rel: "noreferrer", tabIndex: -1, "aria-hidden": "true" }, image) : image);
  if (url && left.length > 1) box.append(...arrows);
  return box;
}

export const link = (url, text) =>
  String(url).startsWith("https://") ? el("a", { href: url, target: "_blank", rel: "noreferrer", textContent: text }) : el("span", { textContent: text });

export const dateTime = (time) => new Date(time).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const dateOnly = (time) => new Date(time).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });

export function ago(time) {
  const minutes = Math.round((Date.now() - time) / 60_000);
  if (minutes < 1) return t("justNow");
  const format = new Intl.RelativeTimeFormat(locale(), { numeric: "auto" });
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 60 * 24) return format.format(-Math.round(minutes / 60), "hour");
  return format.format(-Math.round(minutes / 1440), "day");
}

/** "checked 5 minutes ago", with the exact time when you point at it. */
export const checked = (time) =>
  time ? el("span", { className: "checked", "data-time": time, title: dateTime(time), textContent: t("checkedAgo", { when: ago(time) }) }) : null;

/** The page can stay open for hours, so the text has to follow the clock. */
export function keepCheckedTrue() {
  setInterval(() => {
    for (const node of document.querySelectorAll(".checked")) node.textContent = t("checkedAgo", { when: ago(Number(node.dataset.time)) });
  }, 60_000);
}

/** One plain sentence: what is happening with this item. */
export function stateOf(watch, pausedUntil) {
  if (isOver(watch)) return { text: t("flightOver") };
  if (pausedUntil > Date.now()) return { kind: "bad", text: t("pausedUntil", { date: dateTime(pausedUntil) }) };
  if (watch.error) return { kind: "bad", text: errorText(watch.error) };
  const target = watch.target == null ? null : money(watch.target, watch.currency);
  if (watch.available === false) return { text: t("soldOutNow") };
  if (target == null) return { text: t("willTellLowest") };
  if (watch.price <= watch.target) return { kind: "good", text: t("targetMet", { target }) };
  return { text: t("willTellTarget", { target, gap: money(watch.price - watch.target, watch.currency) }) };
}

/** Only what needs you, not the sentence that is the same for every item. */
export const needsYou = (watch, state) => !!state.kind || isOver(watch) || watch.available === false;

/** Colored label for a price: symbol and words too, so it never depends on color alone. */
export function levelTag(level, ratio, short = false) {
  const percent = new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 0 }).format(Math.abs(ratio));
  const text = {
    record: short ? `★ ${Math.abs(ratio) < 0.01 ? t("recordShort") : `↓ ${percent}`}` : `★ ${t("levelRecord")}`,
    down: short ? `↓ ${percent}` : `↓ ${t("levelDown", { percent })}`,
    same: short ? "=" : `= ${t("levelSame")}`,
    up: short ? `↑ ${percent}` : `↑ ${t("levelUp", { percent })}`,
  }[level];
  return el("span", { className: `level ${level}`, title: level === "record" ? t("recordAbout") : t("last30Days"), textContent: text });
}

/** Says that a product is sold by people or by other shops, and not by an official one. */
export const notOfficial = () => el("span", { className: "tag", textContent: t("notOfficial") });
export const resaleTag = (page) => tabOf(page) === "products" && siteFor(page.url).resale && notOfficial();

/** A shop, as a link that opens in a new tab. `count` is how many items you follow there. */
export const siteLink = (site, count = 0, tagged = false) =>
  el("a", { className: "site", href: site.home, target: "_blank", rel: "noreferrer" },
    el("span", { className: "title", textContent: site.name }),
    count > 0 && el("span", { className: "small muted", textContent: t(count === 1 ? "itemsCountOne" : "itemsCount", { n: count }) }),
    tagged && notOfficial());

const AIRLINES = 6;
const FEW_SELLERS = 4;

/** "184" as it came, and not "184.00". */
const sellerPrice = (value, currency) => new Intl.NumberFormat(locale(), { style: "currency", currency, trailingZeroDisplay: "stripIfInteger" }).format(value);

const sellerLink = ({ name, agency, fare, price, currency, url }) =>
  el("a", { className: "button seller", href: url, target: "_blank", rel: "noreferrer" },
    el("span", { className: "grow" }, el("span", { className: "title", textContent: name }), el("span", { className: "small muted", textContent: [fare, agency && t("agency")].filter(Boolean).map((x) => ` · ${x}`).join("") })),
    el("span", { className: "price", textContent: `${price ? sellerPrice(price, currency) : ""} ↗` }));

/** Asks where one option is sold, and puts the links under it. */
async function showSellers(id, button, places, googleUrl) {
  button.disabled = true;
  places.hidden = false;
  places.replaceChildren(el("p", { className: "small muted", textContent: t("buySearching") }));
  try {
    const groups = await call("sellers", { option: id });
    const several = groups.length > 1;
    const leg = (name) => t(name === "inbound" ? "flightReturns" : "flightLeaves");
    places.replaceChildren(
      ...(several ? [el("p", { className: "small", textContent: t("buySeveral", { n: groups.length }) })] : []),
      ...groups.flatMap(({ legs, sellers }, i) => [
        ...(several ? [el("h3", { textContent: `${i + 1}. ${legs.map(leg).join(" + ")}` })] : []),
        shortList("sellers", sellers, sellerLink, { first: FEW_SELLERS, shown: new Map() }),
      ]),
      el("p", { className: "small muted", textContent: t("buyConfirm") }));
    button.hidden = true;
  } catch (error) {
    places.replaceChildren(el("p", { className: "small" }, el("span", { className: "error", textContent: error.message + " " }), link(googleUrl, t("flightOpenGoogle"))));
    button.disabled = false;
  }
}

/** The trips you can choose from, the cheapest first, and a button for each airline to see only its own. */
export function flightOptions(key, { options }, currency, { first, shown, url, flight }) {
  const row = ({ id, price, legs }) => {
    const places = el("div", { className: "sellers", hidden: true, role: "status" });
    const buy = id && el("button", { type: "button", className: "buy", textContent: t("buy"), title: t("buyAbout"), "aria-label": `${t("buy")}: ${carriersOf(legs)}, ${money(price, currency)}`, onclick: () => showSellers(id, buy, places, url) });
    return el("div", { className: "option" },
      el("div", { className: "grow" }, el("p", { className: "title", textContent: carriersOf(legs) }), ...legs.map((l) => el("p", { className: "small muted", title: legText(l), textContent: legShort(l, flight) }))),
      el("div", { className: "option-price" },
        el("p", { className: "price", textContent: money(price, currency) }),
        buy),
      places);
  };
  const list = el("div");
  const chips = [];
  const choose = (airline) => {
    for (const chip of chips) chip.setAttribute("aria-pressed", chip.dataset.airline === airline);
    list.replaceChildren(shortList(`options:${key}:${airline}`, options.filter((o) => !airline || carriersOf(o.legs) === airline), row, { first, shown, className: "option-list" }));
  };
  const chip = (airline, textContent) => chips.push(el("button", { type: "button", className: "chip", "data-airline": airline, textContent, onclick: () => choose(airline) }));
  const cheapest = new Map(); // the options come sorted, so the first of each airline is its cheapest
  for (const o of options) if (!cheapest.has(carriersOf(o.legs))) cheapest.set(carriersOf(o.legs), o.price);
  chip("", t("allAirlines"));
  for (const [airline, price] of [...cheapest].slice(0, AIRLINES)) if (airline) chip(airline, `${airline} · ${money(price, currency)}`);
  choose("");
  return el("div", { className: "stack tight" },
    cheapest.size > 1 && el("div", { className: "row chips" }, ...chips),
    list);
}

const FEW_DATES = 5;

/** A button that looks for cheaper days near a flight. `choose` gets the same flight on the day you click. */
export function dateFinder(flight, price, choose) {
  const places = el("div", { className: "stack tight", role: "status", hidden: true });
  const row = (day) =>
    el("button", { type: "button", className: "button seller", onclick: () => choose({ ...flight, departure: day.departure, back: day.back }) },
      el("span", { className: "grow title", textContent: datesText(day) }),
      el("span", { className: "level down", textContent: `↓ ${sellerPrice(price - day.price, day.currency)}` }),
      el("span", { className: "price", textContent: `${sellerPrice(day.price, day.currency)} ›` }));
  const button = el("button", { type: "button", className: "text", textContent: t("cheaperDates"), title: t("cheaperDatesAbout"), onclick: async () => {
    button.disabled = true;
    places.hidden = false;
    places.replaceChildren(el("p", { className: "small muted", textContent: t("buySearching") }));
    try {
      const days = (await call("dates", { flight })).filter((d) => d.departure !== flight.departure && clearlyLower(d.price, price));
      places.replaceChildren(...(days.length
        ? [shortList("dates", days, row, { first: FEW_DATES, shown: new Map() }), el("p", { className: "small muted", textContent: t("datesEstimate") })]
        : [el("p", { className: "small muted", textContent: t("noCheaperDates", { n: DAYS_AROUND }) })]));
      button.hidden = true;
    } catch (error) {
      places.replaceChildren(el("p", { className: "small error", textContent: error.message }));
      button.disabled = false;
    }
  } });
  return el("div", { className: "stack tight dates" }, el("div", {}, button), places);
}

/** What was read from a page, with an optional target price and the button to follow it. */
export function trackForm({ url, flight, reading, site, tab, status, done }) {
  const target = el("input", { type: "number", min: 0.01, step: 0.01, inputMode: "decimal" });
  const button = el("button", { className: "primary", textContent: t("trackPrice") });
  const chips = [5, 10, 20].map((percent) => {
    const value = Math.floor(reading.price * (100 - percent)) / 100;
    return el("button", { type: "button", className: "chip", textContent: `−${percent}% · ${money(value, reading.currency)}`, onclick: () => (target.value = value) });
  });
  const onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    status(t("saving"));
    try {
      done(await call("track", { url, flight, tab, target: target.value }));
    } catch (error) {
      status(error.message, true);
      button.disabled = false;
    }
  };
  const symbol = currencySymbol(reading.currency);
  target.placeholder = t("alertOptional", { symbol });
  target.setAttribute("aria-label", t("alertAt", { symbol }));
  const about = flight ? flight.adults > 1 && peopleText(flight.adults) : reading.available ? site.name : `${site.name} · ${t("outOfStock")}`;
  return el("form", { className: "stack tight follow", onsubmit },
    el("div", { className: "row spread top nowrap" },
      el("div", { className: "grow" }, el("p", { className: "title", textContent: reading.title }), about && el("p", { className: "muted small" }, about, !flight && !["homes", "cars"].includes(tab) && resaleTag({ ...reading, url }))),
      el("p", { className: "price found", textContent: money(reading.price, reading.currency) })),
    el("div", { className: "row nowrap" }, target, button),
    !flight && el("div", { className: "row" }, ...chips));
}

const MORE = 20;

/**
 * Shows the first few entries and a button for the rest, so 500 entries cost
 * the same as 5. `shown` remembers how many were open when the page redraws.
 */
export function shortList(key, entries, draw, { first, shown, className = "stack tight" }) {
  const list = el("div", { className });
  const more = el("button", { type: "button", className: "more", "data-key": "more:" + key });
  let count = 0;
  const grow = (to) => {
    const nodes = entries.slice(count, to).map(draw);
    list.append(...nodes);
    count = Math.min(to, entries.length);
    more.hidden = count >= entries.length;
    more.textContent = t("showMoreCount", { n: entries.length - count });
    return nodes[0];
  };
  grow(Math.max(first, shown.get(key) ?? 0));
  more.onclick = () => {
    const next = grow(count + MORE);
    shown.set(key, count);
    if (more.hidden) next?.focus();
  };
  return el("div", { className: "stack tight" }, list, more);
}

/** A group that opens and closes. Its content is only built when it is open. */
export function group({ key, title, count, extra, className = "", open, onToggle, content }) {
  const node = el("details", { className: `group ${className}`, open },
    el("summary", { "data-key": "group:" + key }, el("span", { className: "grow title", textContent: title }), extra, el("span", { className: "count", textContent: count })));
  const fill = () => node.open && node.children.length === 1 && node.append(content());
  fill();
  node.addEventListener("toggle", () => {
    fill();
    onToggle(node.open);
  });
  return node;
}

/** A card with a small button to remove it. */
export const removable = (card, watch, onRemove) =>
  el("div", { className: "card-row" }, card,
    el("button", { type: "button", className: "remove", title: t("remove"), "aria-label": t("removeItem", { title: watch.title }), "data-key": "remove:" + watch.id, textContent: "✕", onclick: onRemove }));

const UNDO_TIME = 30_000;
let undoTimer;

/** Removes items and offers to undo it for a while, inside `bar`. */
export async function removeItems(bar, list, onUndo = () => {}) {
  const removed = await call("remove", { ids: list.flatMap((w) => (w.offers ?? [w]).map((o) => o.id)) });
  const text = el("p", { className: "grow small", role: "status", textContent: list.length === 1 ? t("removedOne", { title: list[0].title }) : t("removedMany", { n: list.length }) });
  const hide = () => (bar.hidden = true);
  const later = () => {
    clearTimeout(undoTimer);
    undoTimer = setTimeout(hide, UNDO_TIME);
  };
  const undo = el("button", { type: "button", textContent: t("undo"), onclick: async () => {
    clearTimeout(undoTimer);
    undo.disabled = true;
    try {
      await call("restore", { removed });
      hide();
      onUndo();
    } catch (error) {
      text.textContent = error.message;
      undo.disabled = false;
    }
  } });
  bar.replaceChildren(text, undo);
  bar.hidden = false;
  undo.focus({ preventScroll: true });
  later();
}

/** An item. With `kind` ("homes" or "cars") it has a photo, and `graph` goes next to the price. */
export function watchCard(watch, onclick, pausedUntil = 0, kind = null, graph = null) {
  const { name: site, visitOnly } = siteFor(watch.url);
  const price = watch.price == null ? "–" : (kind ? sellerPrice : money)(watch.price, watch.currency); // no cents in a house
  const shops = watch.offers?.length ?? 1;
  const about = [
    kind === "cars" && watch.year,
    kind === "cars" && watch.km && `${[watch.km].flat().map((n) => n.toLocaleString(locale())).join("–")} km`,
    watch.flight ? flightAbout(watch) : shops > 1 ? t("cheapestOf", { site, n: shops }) : site,
    visitOnly && shops === 1 && t("visitOnly"),
    watch.maybe > 0 && t(watch.maybe === 1 ? "toConfirmOne" : "toConfirm", { n: watch.maybe }),
  ].filter(Boolean).join(" · ");
  const seen = checked((watch.offers?.[0] ?? watch).lastChecked); // of the price shown, not of the other shops
  const level = watch.price == null ? null : priceLevel(watch, Date.now());
  const state = stateOf(watch, pausedUntil);
  const mark = { good: "✓ ", bad: "! " }[state.kind] ?? "";
  return el("button", { type: "button", "data-key": watch.id, className: `card ${kind ? "ad" : ""} ${level ? "edge-" + level : ""}`, onclick },
    kind && photoBox(watch.photo && [watch.photo], kind),
    el("span", { className: "card-main" },
      el("span", { className: "title", textContent: watch.title }),
      el("span", { className: "small muted" }, about, watch.fare?.options?.length > 1 && el("span", { className: "see", textContent: ` · ${t("seeOptions", { n: watch.fare.options.length })} ›` }), seen && " · ", seen, resaleTag(watch)),
      (needsYou(watch, state) || watch.target != null) && el("span", { className: `small state ${state.kind ?? "muted"}`, textContent: mark + state.text })),
    graph,
    el("span", { className: "card-price" },
      el("span", { className: "price", textContent: price }),
      level && level !== "same" && levelTag(level, trend(watch, Date.now()).ratio)));
}
