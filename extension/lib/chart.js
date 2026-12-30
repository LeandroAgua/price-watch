import { lowest, money } from "./engine.js";
import { locale, t } from "./i18n.js";
import { dateOnly, dateTime, el } from "./ui.js";

const NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs, text) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text != null) node.textContent = text;
  return node;
}

function ticks(min, max) {
  const raw = (max - min) / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
  return out;
}

/** "230 000 €": the cents of a house only take space. */
const short = (value, currency) => (value >= 10_000 ? money(value, currency).replace(/[.,]00(?!\d)/, "") : money(value, currency));

/** The same line, small, for a card: how the price moved, and between which prices. */
export function smallChart({ history, lastChecked, currency }) {
  const W = 160, H = 36, edge = 3;
  const low = lowest(history), high = Math.max(...history.map((h) => h.p));
  const start = history[0].t, length = Math.max(lastChecked - start, 1);
  const x = (time) => (Math.min(1, (time - start) / length) * W).toFixed(1);
  const y = (p) => (high === low ? H / 2 : edge + ((high - p) / (high - low)) * (H - 2 * edge)).toFixed(1);
  const path = history.slice(1).reduce((d, h) => `${d}H${x(h.t)}V${y(h.p)}`, `M0,${y(history[0].p)}`);
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" });
  root.append(svg("path", { class: "series", d: `${path}H${W}`, "vector-effect": "non-scaling-stroke" }));
  return el("span", { className: "chart small-chart", title: t("priceHistory") }, root, high > low && el("span", { className: "small muted", textContent: `${money(low, currency)} – ${money(high, currency)}` }));
}

/** Step line: a price holds until the check that found it changed. A price that never changed is a short, flat chart. */
export function priceChart(container, { history, end, currency, target }) {
  const H = history.length > 1 || target != null ? 220 : 140, top = 26, bottom = 26;
  const start = history[0].t;
  const until = Math.max(end, start + 1);
  const values = history.map((h) => h.p).concat(target ?? []);
  const spread = Math.max(...values) - Math.min(...values) || values[0] * 0.1;
  const min = Math.max(0, Math.min(...values) - spread * 0.15);
  const max = Math.max(...values) + spread * 0.15;
  const room = (value) => short(value, currency).length * 7;
  const left = Math.max(72, room(max) + 10), right = Math.max(84, room(history.at(-1).p) + 14);

  function draw() {
    const W = container.clientWidth;
    if (!W) return;
    const x = (time) => left + ((time - start) / (until - start)) * (W - left - right);
    const y = (p) => H - bottom - ((p - min) / (max - min)) * (H - top - bottom);
    const root = svg("svg", { height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": t("chartLabel") });
    for (const v of ticks(min, max)) {
      root.append(svg("line", { class: "grid", x1: left, x2: W - right, y1: y(v), y2: y(v) }));
      root.append(svg("text", { x: left - 8, y: y(v) + 4, "text-anchor": "end" }, short(v, currency)));
    }
    root.append(svg("text", { x: left, y: H - 6 }, dateOnly(start)));
    if (dateOnly(start) !== dateOnly(until)) root.append(svg("text", { x: W - right, y: H - 6, "text-anchor": "end" }, dateOnly(until)));
    if (target != null) {
      root.append(svg("line", { class: "target", x1: left, x2: W - right, y1: y(target), y2: y(target) }));
      root.append(svg("text", { x: left + 4, y: y(target) - 6 }, t("target", { price: money(target, currency) })));
    }
    const last = history.at(-1);
    let path = `M${x(start)},${y(history[0].p)}`;
    for (const h of history.slice(1)) path += `H${x(h.t)}V${y(h.p)}`;
    root.append(svg("path", { class: "series", d: path + `H${x(until)}` }));
    root.append(svg("circle", { class: "dot", cx: x(until), cy: y(last.p), r: 5 }));
    root.append(svg("text", { class: "value", x: x(until) + 10, y: y(last.p) + 4 }, short(last.p, currency)));

    const cross = svg("line", { class: "cross", y1: top, y2: H - bottom, visibility: "hidden" });
    const dot = svg("circle", { class: "dot", r: 5, visibility: "hidden" });
    root.append(cross, dot);
    const tip = document.createElement("div");
    tip.className = "tip";
    tip.hidden = true;
    root.onpointermove = (event) => {
      const box = root.getBoundingClientRect();
      const px = Math.min(W - right, Math.max(left, event.clientX - box.left));
      const time = start + ((px - left) / (W - left - right)) * (until - start);
      const point = history.findLast((h) => h.t <= time) ?? history[0];
      for (const [node, attrs] of [[cross, { x1: px, x2: px }], [dot, { cx: px, cy: y(point.p) }]]) {
        for (const [k, v] of Object.entries({ ...attrs, visibility: "visible" })) node.setAttribute(k, v);
      }
      tip.textContent = `${money(point.p, currency)} · ${dateTime(time)}`;
      tip.hidden = false;
      tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, px - tip.offsetWidth / 2)) + "px";
    };
    root.onpointerleave = () => {
      tip.hidden = true;
      cross.setAttribute("visibility", "hidden");
      dot.setAttribute("visibility", "hidden");
    };
    container.replaceChildren(root, tip);
  }
  container.className = "chart";
  new ResizeObserver(draw).observe(container);
}

/** One bar for each hour or day. `bars`: { value, name, label }; few have a label below. */
export function barChart(container, bars) {
  const H = 150, top = 22, bottom = 22, right = 4;
  const most = Math.max(...bars.map((b) => b.value), 1);
  const lines = ticks(0, most).filter((v) => v > 0 && Number.isInteger(v));
  const left = String(most).length * 7 + 14;

  function draw() {
    const W = container.clientWidth;
    if (!W) return;
    const step = (W - left - right) / bars.length;
    const width = Math.min(28, step - 2);
    const y = (value) => H - bottom - (value / most) * (H - top - bottom);
    const root = svg("svg", { height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": bars.filter((b) => b.value).map((b) => `${b.name}: ${b.value}`).join(", ") });
    for (const v of [0, ...lines]) {
      root.append(svg("line", { class: "grid", x1: left, x2: W - right, y1: y(v), y2: y(v) }));
      root.append(svg("text", { x: left - 6, y: y(v) + 4, "text-anchor": "end" }, v.toLocaleString(locale())));
    }
    const tip = el("div", { className: "tip", hidden: true });
    bars.forEach((bar, i) => {
      const middle = left + step * (i + 0.5);
      const x = middle - width / 2, h = y(0) - y(bar.value), r = Math.min(4, h, width / 2);
      const shape = bar.value && svg("path", { class: "bar-mark", d: `M${x},${y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}v${h - r}z` });
      if (shape) root.append(shape);
      if (bar.label) root.append(svg("text", { x: middle, y: H - 6, "text-anchor": i === bars.length - 1 && bars.length > 7 ? "end" : "middle" }, bar.label));
      const area = svg("rect", { x: left + step * i, y: 0, width: step, height: H - bottom, fill: "transparent" }); // easier to point at than the bar
      area.onpointerenter = () => {
        shape?.classList.add("on");
        tip.textContent = `${bar.value.toLocaleString(locale())} · ${bar.name}`;
        tip.hidden = false;
        tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, middle - tip.offsetWidth / 2)) + "px";
      };
      area.onpointerleave = () => {
        shape?.classList.remove("on");
        tip.hidden = true;
      };
      root.append(area);
    });
    container.replaceChildren(root, tip);
  }
  container.className = "chart";
  new ResizeObserver(draw).observe(container);
}
