import { ago, dateTime, percentText } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { tabOf } from "../lib/items.js";
import { siteFor } from "../lib/sites.js";
import { el } from "./dom.js";

// The small marks next to a price or a shop.

const checkedText = (time) => t("checkedAgo", { when: ago(time) });

/** "checked 5 minutes ago", with the exact time when you point at it. */
export const checked = (time) =>
  time ? el("span", { className: "checked", "data-time": time, title: dateTime(time), textContent: checkedText(time) }) : null;

/** The page can stay open for hours, so the text has to follow the clock. */
export function keepCheckedTrue() {
  setInterval(() => {
    for (const node of document.querySelectorAll(".checked")) node.textContent = checkedText(Number(node.dataset.time));
  }, 60_000);
}

const LEVELS = {
  record: { mark: "★", text: "levelRecord" },
  down: { mark: "↓", text: "levelDown" },
  same: { mark: "=", text: "levelSame" },
  up: { mark: "↑", text: "levelUp" },
};

function shortLevel(level, ratio, percent) {
  if (level === "same") return "";
  if (level === "record") return Math.abs(ratio) < 0.01 ? t("recordShort") : `↓ ${percent}`;
  return percent;
}

/** Colored label for a price: symbol and words too, so it never depends on color alone. */
export function levelTag(level, ratio, short = false) {
  const percent = percentText(Math.abs(ratio));
  const { mark, text } = LEVELS[level];
  const words = short ? shortLevel(level, ratio, percent) : t(text, { percent });
  return el("span", { className: `level ${level}`, title: t(level === "record" ? "recordAbout" : "last30Days"), textContent: `${mark} ${words}`.trim() });
}

/** Says that a product is sold by people or by other shops, and not by an official one. */
export const notOfficial = () => el("span", { className: "tag", textContent: t("notOfficial") });
export const resaleTag = (page) => tabOf(page) === "products" && siteFor(page.url).resale && notOfficial();
