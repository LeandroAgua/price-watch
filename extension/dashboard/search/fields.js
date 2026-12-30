import { t } from "../../lib/i18n.js";
import { el, option } from "../../ui/dom.js";

// The kinds of field the search form is made of. Options come as [id, text].

export const labelled = (key, node, className = "") => el("label", { className }, el("span", { textContent: t(key) }), node);

export const textInput = (name, value, placeholder, list) =>
  el("input", { name, value: value ?? "", autocomplete: "off", spellcheck: false, placeholder, list });

export const numberInput = (name, value, key, placeholder = "") =>
  el("input", { type: "number", min: 0, step: 1, inputMode: "numeric", name, value: value ?? "", placeholder, "aria-label": t(key) });

/** "Price", with its two ends. `min` and `max` are { name, key }. */
export const rangeField = (key, unit, min, max, f) =>
  el("div", { className: "field wide", role: "group", "aria-label": t(key) },
    el("span", { className: "small muted", textContent: `${t(key)} (${unit})` }),
    el("div", { className: "range" },
      numberInput(min.name, f[min.name], min.key, t("min")),
      numberInput(max.name, f[max.name], max.key, t("max"))));

/** One choice among a few, all of them in sight. */
export function segment(name, options, chosen) {
  const value = chosen ?? "";
  const node = el("div", { className: "segment", role: "group", "data-name": name, "data-value": value });
  const choose = (id) => {
    node.dataset.value = id;
    for (const each of node.children) each.setAttribute("aria-pressed", each.dataset.id === id);
  };
  node.append(...options.map(([id, textContent]) =>
    el("button", { type: "button", textContent, "aria-pressed": value === id, onclick: () => choose(id), "data-id": id })));
  return node;
}

/** Several choices at once. */
export function chips(name, options, values) {
  const toggle = ({ currentTarget: chip }) => chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") !== "true");
  return el("div", { className: "row chips", role: "group", "aria-label": t(name) },
    el("span", { className: "small muted", textContent: t(name) }),
    ...options.map(([id, textContent]) =>
      el("button", { type: "button", className: "chip", "data-many": name, "data-id": id, "aria-pressed": values.includes(id), textContent, onclick: toggle })));
}

/** A list to choose one from, or none. */
export function choice(name, options, value, className) {
  const none = option("", t(name === "place" ? "everywhere" : "anyOne"));
  const node = el("select", { name }, none, ...options.map(([id, text]) => option(id, text)));
  node.value = value ?? "";
  return labelled(name, node, className);
}

/** What is offered while you write. */
export const suggestions = (id, values = []) => el("datalist", { id }, ...values.map((value) => el("option", { value })));

/** What the form says now, by the name of each field. */
export function valuesOf(form) {
  const values = { rooms: [], extras: [], ...Object.fromEntries(new FormData(form)) };
  for (const { dataset } of form.querySelectorAll("[data-name]")) values[dataset.name] = dataset.value;
  for (const { dataset } of form.querySelectorAll('[data-many][aria-pressed="true"]')) values[dataset.many].push(dataset.id);
  return values;
}
