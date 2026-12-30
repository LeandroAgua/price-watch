import { dateTime, money } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { priceChart } from "../../ui/charts/price.js";
import { el } from "../../ui/dom.js";
import { foldable } from "../../ui/lists.js";

// The price history of an item or of one of its shops.

// Parts of the open item that you unfolded. They stay so when it is drawn again.
const unfolded = new Set();
export const foldAll = () => unfolded.clear();
export const folded = (key, title, content) =>
  foldable(el("summary", { textContent: title }), content, { open: unfolded.has(key), onToggle: (open) => unfolded[open ? "add" : "delete"](key) });

function historyRows({ history, currency }) {
  return history.map(({ t: time, p }, i) => {
    const change = i ? p - history[i - 1].p : null;
    const text = change == null ? t("firstPrice") : (change > 0 ? "+" : "−") + money(Math.abs(change), currency);
    return el("tr", {},
      el("td", { textContent: dateTime(time) }),
      el("td", { className: "num price", textContent: money(p, currency) }),
      el("td", { className: "num muted", textContent: text }));
  }).reverse();
}

/** The graph, and the list of every price below it. */
export function chartOf(record, end, target) {
  const { history, currency } = record;
  const chart = el("div");
  priceChart(chart, { history, end, currency, target });
  return el("div", { className: "stack tight" }, chart, history.length > 1 && el("details", { className: "small" },
    el("summary", { textContent: t("allPrices") }),
    el("table", {}, el("tbody", {}, ...historyRows(record)))));
}

export const historyToggle = (record, end) => folded("history:" + record.id, t("history"), () => chartOf(record, end));
