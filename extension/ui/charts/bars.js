import { numberText } from "../../lib/format.js";
import { drawToFit, svg, ticks, tooltip } from "./svg.js";

const H = 150, TOP = 22, BOTTOM = 22, RIGHT = 4;

/** A bar with its two top corners round. */
function barShape(x, height, width) {
  const r = Math.min(4, height, width / 2);
  const side = height - r;
  return svg("path", { class: "bar-mark", d: `M${x},${H - BOTTOM}v${-side}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}v${side}z` });
}

/** One bar for each hour or day. `bars`: { value, name, label }; few have a label below. */
export function barChart(container, bars) {
  const most = Math.max(...bars.map((b) => b.value), 1);
  const lines = ticks(0, most).filter((v) => v > 0 && Number.isInteger(v));
  const left = String(most).length * 7 + 14;
  const label = bars.filter((b) => b.value).map((b) => `${b.name}: ${b.value}`).join(", ");

  drawToFit(container, (W) => {
    const step = (W - left - RIGHT) / bars.length;
    const width = Math.min(28, step - 2);
    const y = (value) => H - BOTTOM - (value / most) * (H - TOP - BOTTOM);
    const root = svg("svg", { height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label });
    for (const v of [0, ...lines]) {
      root.append(svg("line", { class: "grid", x1: left, x2: W - RIGHT, y1: y(v), y2: y(v) }));
      root.append(svg("text", { x: left - 6, y: y(v) + 4, "text-anchor": "end" }, numberText(v)));
    }
    const tip = tooltip();
    bars.forEach((bar, i) => {
      const middle = left + step * (i + 0.5);
      const shape = bar.value && barShape(middle - width / 2, y(0) - y(bar.value), width);
      if (shape) root.append(shape);
      const isEnd = i === bars.length - 1 && bars.length > 7;
      if (bar.label) root.append(svg("text", { x: middle, y: H - 6, "text-anchor": isEnd ? "end" : "middle" }, bar.label));
      // Easier to point at than the bar.
      const area = svg("rect", { x: left + step * i, y: 0, width: step, height: H - BOTTOM, fill: "transparent" });
      area.onpointerenter = () => {
        shape?.classList.add("on");
        tip.show(`${numberText(bar.value)} · ${bar.name}`, middle, W);
      };
      area.onpointerleave = () => {
        shape?.classList.remove("on");
        tip.hide();
      };
      root.append(area);
    });
    return [root, tip.node];
  });
}
