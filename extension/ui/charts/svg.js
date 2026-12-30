import { el } from "../dom.js";

// What every graph needs.

export function attributes(node, values) {
  for (const [key, value] of Object.entries(values)) node.setAttribute(key, value);
}

export function svg(tag, values, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  attributes(node, values);
  if (text != null) node.textContent = text;
  return node;
}

/** A few round numbers between two values, for the lines of the graph. */
export function ticks(min, max) {
  const raw = (max - min) / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
  return out;
}

/** Draws in `container` now, and again each time its width changes. `draw` gets the width and gives what to show. */
export function drawToFit(container, draw) {
  container.className = "chart";
  const fit = () => container.clientWidth && container.replaceChildren(...draw(container.clientWidth));
  new ResizeObserver(fit).observe(container);
}

/** The label that follows the pointer. */
export function tooltip() {
  const node = el("div", { className: "tip", hidden: true });
  return {
    node,
    show(text, x, width) {
      node.textContent = text;
      node.hidden = false;
      node.style.left = Math.max(0, Math.min(width - node.offsetWidth, x - node.offsetWidth / 2)) + "px";
    },
    hide: () => (node.hidden = true),
  };
}
