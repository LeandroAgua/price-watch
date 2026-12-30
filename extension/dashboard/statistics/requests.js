import { dateLike, numberText, percentText } from "../../lib/format.js";
import { locale, t } from "../../lib/i18n.js";
import { priceChanges, ranked, sizeText, spentText } from "../../lib/stats.js";
import { barChart } from "../../ui/charts/bars.js";
import { el, note } from "../../ui/dom.js";
import { siteName, table, useOf } from "./parts.js";

// What was asked in the days you chose. `all` is their total.

const FEW_SITES = 8;
const size = (bytes) => sizeText(bytes, locale());
const spent = (ms) => spentText(ms, locale());
const title = (key) => el("h2", { textContent: t(key) });

export function tiles(all, watches, since) {
  const answered = all.n - all.refused - all.failed;
  const values = {
    statsRequests: numberText(all.n),
    statsAnswered: all.n ? percentText(answered / all.n) : "–",
    statsData: size(all.bytes),
    statsWorking: spent(all.worked),
    statsChanges: numberText(priceChanges(watches, since)),
  };
  return Object.entries(values).map(([key, textContent]) =>
    el("div", { className: "tile" }, el("p", { className: "tile-value", textContent }), note(t(key))));
}

const hourBars = (hours) => Array.from({ length: 24 }, (_, hour) => ({
  value: hours[hour] ?? 0, name: `${String(hour).padStart(2, "0")}:00`, label: hour % 6 ? "" : `${hour}h`,
}));

function dayBars(keys, days) {
  const isWeek = keys.length === 7;
  return keys.map((key, i) => {
    const day = key.slice(key.indexOf(":") + 1);
    const hasLabel = isWeek || (keys.length - 1 - i) % 7 === 0;
    return {
      value: days[i].n,
      name: dateLike(day, { weekday: "long", day: "numeric", month: "short" }),
      label: hasLabel ? dateLike(day, isWeek ? { weekday: "short" } : { day: "numeric", month: "short" }) : "",
    };
  });
}

export function chartPart(keys, days, all) {
  const isToday = keys.length === 1;
  const chart = el("div");
  barChart(chart, isToday ? hourBars(all.hours) : dayBars(keys, days));
  return [title(isToday ? "statsByHour" : "statsByDay"), chart];
}

export function whyPart(all) {
  const rows = ranked(all.why).map(([why, one]) => [useOf(why), numberText(one.n), size(one.bytes)]);
  return [title("statsWhy"), table([t("statsUse"), t("statsRequests"), t("statsData")], rows)];
}

/** The sites asked the most, with those that refuse or fail in view. */
export function sitesPart(all, showAll, onMore) {
  const list = ranked(all.sites);
  const count = showAll ? list.length : FEW_SITES;
  const head = ["statsSite", "statsRequests", "statsBad", "statsAverage", "statsData"].map((key) => t(key));
  const rows = list.slice(0, count).map(([host, one]) => {
    const bad = one.refused + one.failed;
    return [siteName(host), numberText(one.n), { text: numberText(bad), kind: bad ? "error" : "muted" }, spent(one.ms / one.n), size(one.bytes)];
  });
  const more = () => el("button", { type: "button", "data-key": "more-sites", textContent: t("statsMore", { n: list.length - count }), onclick: onMore });
  return [title("statsSites"), el("div", { className: "stack tight" },
    el("div", { className: "wide-table" }, table(head, rows)),
    list.length > count && el("div", {}, more()))];
}
