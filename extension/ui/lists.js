import { t } from "../lib/i18n.js";
import { el } from "./dom.js";

// Long lists and parts that fold, so 500 entries cost the same as 5.

const MORE = 20;

/** Shows the first few entries and a button for the rest. `shown` remembers how many were open when the page redraws. */
export function shortList(key, entries, draw, { first, shown = new Map(), className = "stack tight" }) {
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

/** A part that opens and closes. Its content is only built when it is open: a hidden chart has no width. */
export function foldable(summary, content, { open, onToggle, className = "" }) {
  const node = el("details", { className, open }, summary);
  const fill = () => node.open && node.children.length === 1 && node.append(content());
  fill();
  node.addEventListener("toggle", () => {
    fill();
    onToggle(node.open);
  });
  return node;
}

/** A part that folds, with a title and how many entries it has. */
export function group({ key, title, count, extra, className = "", open, onToggle, content }) {
  const summary = el("summary", { "data-key": "group:" + key },
    el("span", { className: "grow title", textContent: title }), extra, el("span", { className: "count", textContent: count }));
  return foldable(summary, content, { open, onToggle, className: `group ${className}` });
}
