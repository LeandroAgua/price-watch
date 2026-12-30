// Small helpers to build and change what is on the page.

export const $ = (id) => document.getElementById(id);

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

export const link = (url, text) =>
  String(url).startsWith("https://")
    ? el("a", { href: url, target: "_blank", rel: "noreferrer", textContent: text })
    : el("span", { textContent: text });

export const option = (value, textContent) => el("option", { value, textContent });

/** A small line of text. `kind` is "muted" or "error". */
export const note = (textContent, kind = "muted", props = {}) => el("p", { className: `small ${kind}`, textContent, ...props });

/** The ✕ in a corner. `label` says what it removes, for those who can't see where it is. */
export const cross = (title, onclick, key, label = title) =>
  el("button", { type: "button", className: "remove", title, "aria-label": label, ...(key && { "data-key": key }), textContent: "✕", onclick });

/** Puts text in a line that is hidden when it has nothing to say. */
export function showText(node, text, isError = false) {
  node.textContent = text;
  node.classList.toggle("error", isError);
  node.hidden = !text;
}

// What can have the keyboard has a `data-key`, so it can be found again after drawing.
export const focusedKey = (node) => node.contains(document.activeElement) && document.activeElement.dataset.key;
export const findKey = (node, key) => node.querySelector(`[data-key="${CSS.escape(key)}"]`);

/** Draws a part of the page again without losing the keyboard position. */
export function keepFocus(node, draw) {
  const key = focusedKey(node);
  draw();
  if (key) findKey(node, key)?.focus({ preventScroll: true });
}
export const redraw = (node, ...children) => keepFocus(node, () => node.replaceChildren(...children));
