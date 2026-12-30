import { t } from "../../lib/i18n.js";
import { siteFor } from "../../lib/sites.js";
import { el, note } from "../../ui/dom.js";

// The pieces the Statistics tab is made of.

const SERVICES = { "api.callmebot.com": "CallMeBot", "ignav.com": "Ignav", "api.ignav.com": "Ignav" };
export const siteName = (host) => SERVICES[host] ?? siteFor(`https://${host}/`).name;

const WHY = {
  check: "whyCheck", add: "whyAdd", find: "whyFind", search: "whySearch", used: "secondHand", flights: "typeFlights", fuel: "typeFuel", whatsapp: "whyWhatsapp",
};
export const useOf = (why) => t(WHY[why] ?? "whyOther");

/** One part of the page. If it can't be drawn it says why, and the others are still shown. */
export function part(className, draw) {
  try {
    return el("section", { className }, ...draw());
  } catch (error) {
    console.error(error);
    return el("section", { className }, note(t("statsError", { reason: String(error?.message ?? error) }), "error"));
  }
}

/** Numbers in columns. `head` names them. A cell is a text, or { text, kind } for one that stands out. */
export function table(head, rows) {
  const row = (tag, cells) => el("tr", {}, ...cells.map((cell, i) => {
    const { text, kind = "" } = typeof cell === "object" ? cell : { text: cell };
    return el(tag, { className: `${i ? "num" : ""} ${kind}`.trim(), ...(tag === "th" && { scope: "col" }), textContent: text });
  }));
  return el("table", { className: "stats-table" },
    head && el("thead", {}, row("th", head)),
    el("tbody", {}, ...rows.map((cells) => row("td", cells))));
}
