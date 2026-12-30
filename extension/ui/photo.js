import { t } from "../lib/i18n.js";
import { el } from "./dom.js";

/** The photos of an ad, with arrows when there are several. Without any, or if they fail, a drawing takes their place. */
export function photoBox(photos, kind, url) {
  const left = [...(photos ?? [])];
  let at = 0;
  const box = el("span", { className: `photo ${kind}` });
  if (!left.length) return box;
  const image = el("img", { alt: "", loading: "lazy", referrerPolicy: "no-referrer", draggable: false });
  const count = el("span", { className: "photo-count" });
  const show = (next) => {
    at = (next + left.length) % left.length;
    image.src = left[at];
    count.textContent = `${at + 1}/${left.length}`;
  };
  const arrow = (step, key, textContent) =>
    el("button", { type: "button", className: `arrow ${key}`, title: t(key), "aria-label": t(key), textContent, onclick: () => show(at + step) });
  const controls = [arrow(-1, "previousPhoto", "‹"), arrow(1, "nextPhoto", "›"), count];
  image.onerror = () => {
    left.splice(at, 1);
    if (left.length < 2) for (const node of controls) node.remove();
    if (left.length) show(at % left.length);
    else image.remove();
  };
  show(0);
  box.append(url ? el("a", { href: url, target: "_blank", rel: "noreferrer", tabIndex: -1, "aria-hidden": "true" }, image) : image);
  if (url && left.length > 1) box.append(...controls);
  return box;
}

const working = new Set(); // the pictures that showed, so drawing the item again does not make it jump

/** The picture of a product: the first that loads from any of its shops. Until then, or if none does, it takes no space. */
export function productPhoto(photos, url) {
  const link = el("a", { href: url, target: "_blank", rel: "noreferrer", tabIndex: -1, "aria-hidden": "true" });
  const box = el("span", { className: "photo products", hidden: true }, link);
  const known = photos.find((src) => working.has(src));
  for (const src of known ? [known] : new Set(photos)) {
    const image = el("img", { alt: "", referrerPolicy: "no-referrer", draggable: false });
    const show = () => {
      if (link.firstChild) return;
      working.add(src);
      link.append(image);
      box.hidden = false;
    };
    image.onload = show;
    image.src = src;
    if (known) show();
  }
  return box;
}
