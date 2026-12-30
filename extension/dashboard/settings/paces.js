import { intervalText } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { everyFor, hasPeriod, INTERVALS, PACES, periodFor, PERIODS } from "../../lib/paces.js";
import { tabOf } from "../../lib/items.js";
import { load } from "../../lib/storage.js";
import { act, call } from "../../ui/call.js";
import { $, el, option, redraw } from "../../ui/dom.js";
import { foldable } from "../../ui/lists.js";
import { renderFlights } from "../flights.js";
import { state } from "../state.js";

// How often each type is checked, and how far back a price has to be the lowest to tell you.

let unfolded = false; // the types you follow nothing of

const periodText = (days) => (days === 0 ? t("periodEver") : days === 365 ? t("periodYear") : t("periodDays", { n: days }));

/** The types you follow something of. Flights have two paces. */
async function typesInUse() {
  const types = new Set(state.items.map((item) => item.type ?? tabOf(item)));
  if (types.has("flights")) types.add("flightsSoon");
  if (Object.keys(await load("searches", {})).length) types.add("searches");
  return types;
}

function choice(type, name, values, value, textOf) {
  const select = el("select", { "data-key": `${name}:${type}`, "aria-label": `${t(PACES[type])}: ${t(name === "every" ? "paceEvery" : "pacePeriod")}` },
    ...values.map((v) => option(v, textOf(v))));
  select.value = value;
  select.onchange = () => act(select, $("pace-status"), async () => {
    await call("savePace", { pace: type, [name]: Number(select.value) });
    await Promise.all([renderPaces(), renderFlights()]);
  }, t("saved"));
  return select;
}

const row = (type, settings) => el("div", { className: "pace" },
  el("span", { textContent: t(PACES[type]) }),
  choice(type, "every", INTERVALS, everyFor(type, settings), intervalText),
  hasPeriod(type) ? choice(type, "period", PERIODS, periodFor(type, settings), periodText) : el("span"));

export async function renderPaces() {
  const [settings, used] = await Promise.all([load("settings", {}), typesInUse()]);
  const rows = (types) => types.map((type) => row(type, settings));
  const types = Object.keys(PACES);
  const [mine, others] = [types.filter((type) => used.has(type)), types.filter((type) => !used.has(type))];
  const head = el("div", { className: "pace small muted", "aria-hidden": "true" },
    el("span"), el("span", { textContent: t("paceEvery") }), el("span", { textContent: t("pacePeriod") }));
  redraw($("pace-rows"), head, ...rows(mine), mine.length
    ? foldable(el("summary", { "data-key": "pace-others", textContent: t("pacesOthers", { n: others.length }) }), () => el("div", {}, ...rows(others)), { open: unfolded, onToggle: (open) => (unfolded = open) })
    : el("div", {}, ...rows(others)));
  $("pace-reset").hidden = !settings.every && !settings.period;
}

$("pace-reset").onclick = () => act($("pace-reset"), $("pace-status"), async () => {
  await call("resetPaces");
  await Promise.all([renderPaces(), renderFlights()]);
}, t("saved"));
