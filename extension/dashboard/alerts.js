import { errorText } from "../lib/errors.js";
import { ago } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { tabOf } from "../lib/items.js";
import { FLIGHTS, siteFor } from "../lib/sites.js";
import { load } from "../lib/storage.js";
import { $, el, link, note } from "../ui/dom.js";
import { isFinding, itemsHere, state } from "./state.js";

// The latest alerts of the open section.

const FEW_ALERTS = 4;
let all = false;
export const showFewAlerts = () => (all = false);

function tabOfAlert({ tab, url }) {
  if (tab) return tab; // from a search
  if (!url) return "products";
  const kind = siteFor(url) === FLIGHTS ? "flight" : "product";
  return tabOf(state.pages.find((page) => page.url === url) ?? { url, kind });
}

/** In one type of product, only the alerts of what you follow there. */
function isHere(alert) {
  if (tabOfAlert(alert) !== state.tab) return false;
  return !state.type || itemsHere().some(({ offers }) => offers.some((offer) => offer.url === alert.url));
}

function problemOf({ whatsapp, error }) {
  if (whatsapp === "failed") return t("waFailed");
  return whatsapp === "pending" && error ? t("waRetrying") : "";
}

function alertRow(alert) {
  const problem = problemOf(alert);
  const text = alert.text.split("\n").filter((line) => !line.startsWith("https://")).join("\n");
  return el("div", { className: "alert" },
    el("div", { className: "row spread" },
      el("strong", {}, link(alert.url, alert.title)),
      el("span", { className: "small muted", textContent: ago(alert.at) })),
    el("p", { className: "small lines", textContent: text }),
    problem && note(`${problem} ${errorText(alert.error) ?? ""}`, "error"));
}

export async function renderAlerts() {
  const alerts = (await load("alerts", [])).filter(isHere);
  $("alerts-section").hidden = !alerts.length || isFinding();
  $("more-alerts").hidden = all || alerts.length <= FEW_ALERTS;
  $("alerts").replaceChildren(...alerts.slice(0, all ? undefined : FEW_ALERTS).map(alertRow));
}
$("more-alerts").onclick = () => {
  all = true;
  renderAlerts();
};
