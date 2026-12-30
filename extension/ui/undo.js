import { t } from "../lib/i18n.js";
import { call } from "./call.js";
import { el } from "./dom.js";

const UNDO_TIME = 30_000;
let timer;

/** Removes items and offers to undo it for a while, inside `bar`. */
export async function removeItems(bar, list, onUndo = () => {}) {
  const removed = await call("remove", { ids: list.flatMap((w) => (w.offers ?? [w]).map((o) => o.id)) });
  const textContent = list.length === 1 ? t("removedOne", { title: list[0].title }) : t("removedMany", { n: list.length });
  const text = el("p", { className: "grow small", role: "status", textContent });
  const hide = () => (bar.hidden = true);
  const undo = el("button", { type: "button", textContent: t("undo"), onclick: async () => {
    clearTimeout(timer);
    undo.disabled = true;
    try {
      await call("restore", { removed });
      hide();
      onUndo();
    } catch (error) {
      text.textContent = error.message;
      undo.disabled = false;
    }
  } });
  bar.replaceChildren(text, undo);
  bar.hidden = false;
  undo.focus({ preventScroll: true });
  clearTimeout(timer);
  timer = setTimeout(hide, UNDO_TIME);
}
