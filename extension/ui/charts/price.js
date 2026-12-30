import { lowest } from "../../lib/engine.js";
import { dateOnly, dateTime, priceText } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { el } from "../dom.js";
import { attributes, drawToFit, svg, ticks, tooltip } from "./svg.js";

// How a price moved. It is a line with steps: a price holds until the check that found it changed.

const TOP = 26, BOTTOM = 26;

/** "230 000 €": the cents of a house only take space. */
const short = (record, value) => (value >= 10_000 ? priceText(record, value).replace(/[.,]00(?!\d)/, "") : priceText(record, value));

const stepsOf = (history, x, y) => history.slice(1).reduce((path, h) => `${path}H${x(h.t)}V${y(h.p)}`, `M${x(history[0].t)},${y(history[0].p)}`);

/** Small, for a card: how the price moved, and between which prices. */
export function smallChart(record) {
  const { history, lastChecked } = record;
  const W = 160, H = 36, edge = 3;
  const low = lowest(history), high = Math.max(...history.map((h) => h.p));
  const start = history[0].t, length = Math.max(lastChecked - start, 1);
  const x = (time) => (Math.min(1, (time - start) / length) * W).toFixed(1);
  const y = (p) => (high === low ? H / 2 : edge + ((high - p) / (high - low)) * (H - 2 * edge)).toFixed(1);
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" });
  root.append(svg("path", { class: "series", d: `${stepsOf(history, x, y)}H${W}`, "vector-effect": "non-scaling-stroke" }));
  const range = high > low && el("span", { className: "small muted", textContent: `${priceText(record, low)} – ${priceText(record, high)}` });
  return el("span", { className: "chart small-chart", title: t("priceHistory") }, root, range);
}

/** A price that never changed is a short, flat graph. */
export function priceChart(container, record, { end, target }) {
  const { history } = record;
  const H = history.length > 1 || target != null ? 220 : 140;
  const start = history[0].t;
  const until = Math.max(end, start + 1);
  const last = history.at(-1).p;
  const values = history.map((h) => h.p).concat(target ?? []);
  const spread = Math.max(...values) - Math.min(...values) || values[0] * 0.1;
  const min = Math.max(0, Math.min(...values) - spread * 0.15);
  const max = Math.max(...values) + spread * 0.15;
  const room = (value) => short(record, value).length * 7;
  const left = Math.max(72, room(max) + 10), right = Math.max(84, room(last) + 14);

  drawToFit(container, (W) => {
    const x = (time) => left + ((time - start) / (until - start)) * (W - left - right);
    const y = (p) => H - BOTTOM - ((p - min) / (max - min)) * (H - TOP - BOTTOM);
    const root = svg("svg", { height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": t("chartLabel") });
    const line = (name, price) => root.append(svg("line", { class: name, x1: left, x2: W - right, y1: y(price), y2: y(price) }));
    for (const v of ticks(min, max)) {
      line("grid", v);
      root.append(svg("text", { x: left - 8, y: y(v) + 4, "text-anchor": "end" }, short(record, v)));
    }
    root.append(svg("text", { x: left, y: H - 6 }, dateOnly(start)));
    if (dateOnly(start) !== dateOnly(until)) root.append(svg("text", { x: W - right, y: H - 6, "text-anchor": "end" }, dateOnly(until)));
    if (target != null) {
      line("target", target);
      root.append(svg("text", { x: left + 4, y: y(target) - 6 }, t("target", { price: priceText(record, target) })));
    }
    root.append(svg("path", { class: "series", d: `${stepsOf(history, x, y)}H${x(until)}` }));
    root.append(svg("circle", { class: "dot", cx: x(until), cy: y(last), r: 5 }));
    root.append(svg("text", { class: "value", x: x(until) + 10, y: y(last) + 4 }, short(record, last)));

    // The price at the time you point at.
    const cross = svg("line", { class: "cross", y1: TOP, y2: H - BOTTOM, visibility: "hidden" });
    const dot = svg("circle", { class: "dot", r: 5, visibility: "hidden" });
    const tip = tooltip();
    root.append(cross, dot);
    root.onpointermove = (event) => {
      const px = Math.min(W - right, Math.max(left, event.clientX - root.getBoundingClientRect().left));
      const time = start + ((px - left) / (W - left - right)) * (until - start);
      const { p } = history.findLast((h) => h.t <= time) ?? history[0];
      attributes(cross, { x1: px, x2: px, visibility: "visible" });
      attributes(dot, { cx: px, cy: y(p), visibility: "visible" });
      tip.show(`${priceText(record, p)} · ${dateTime(time)}`, px, W);
    };
    root.onpointerleave = () => {
      tip.hide();
      for (const node of [cross, dot]) node.setAttribute("visibility", "hidden");
    };
    return [root, tip.node];
  });
}
