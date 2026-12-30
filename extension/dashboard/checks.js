import { FREE_CHECKS } from "../lib/flights/service.js";
import { numberText } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { canCheck } from "../lib/items.js";
import { isPaused } from "../lib/pauses.js";
import { load } from "../lib/storage.js";
import { call } from "../ui/call.js";
import { $, el, redraw } from "../ui/dom.js";
import { isChoosing } from "./choose.js";
import { TABS } from "./sections.js";
import { itemsOf, state } from "./state.js";

// Checking everything in a section now, and how it goes.

const NONE = { left: [], all: [] };
let checks = NONE; // the pages being checked, because you asked
const done = new Set(); // the tabs where a check of everything has just ended

export const forgetCheck = (tab) => done.delete(tab);
export const loadChecks = async () => (checks = (await chrome.storage.session.get("checks")).checks ?? NONE);

const pagesOf = (tab, type) => itemsOf(tab, type).flatMap((item) => item.offers);
const pagesHere = () => pagesOf(state.tab, state.type);

/** How the check of these pages goes. */
function progress(pages) {
  const ids = new Set(pages.map((o) => o.id));
  const count = (list) => list.filter((id) => ids.has(id)).length;
  return { left: count(checks.left), total: count(checks.all) };
}

export function noteChecks(now = NONE) {
  const before = TABS.filter((tab) => progress(pagesOf(tab)).left);
  checks = now;
  for (const tab of before) {
    const { left, total } = progress(pagesOf(tab));
    if (!left && total) done.add(tab); // and not stopped
  }
  drawChecks();
}

/** The pages of this section that can be checked, and those that failed or are paused. */
const checkable = () => pagesHere().filter(canCheck);
const failed = () => checkable().filter((o) => o.error || isPaused(state.paused, o.url));

async function checkPages(pages) {
  if (state.tab === "flights" && pages.length > 1) { // they use up the free checks
    const left = Math.max(0, FREE_CHECKS - (await load("flightChecks", 0)));
    if (!confirm(t("confirmFlights", { n: pages.length, left: numberText(left) }))) return;
  }
  done.delete(state.tab);
  $("check-all").disabled = true;
  try {
    await call("checkMany", { ids: pages.map((o) => o.id) });
  } catch (error) {
    alert(error.message);
  }
  drawChecks();
}
$("check-all").onclick = () => checkPages(checkable());

/** One line: how the check goes, or what failed, with the button for it. */
export function drawChecks() {
  const n = failed().length;
  const { left, total } = progress(pagesHere());
  $("check-all").hidden = isChoosing() || !checkable().length;
  $("check-all").disabled = left > 0 || state.offline;
  $("checks").hidden = !(left || n || (total && done.has(state.tab)));
  if ($("checks").hidden) return;
  const button = (key, onclick) => el("button", { type: "button", className: "text", "data-key": key, textContent: t(key), onclick });
  if (left) {
    const stop = () => call("stopChecks", { ids: pagesHere().map((o) => o.id) });
    redraw($("checks"), t("checkingMany", { n: total - left + 1, total }), button("stop", stop));
  } else if (n) {
    const problem = el("span", { className: "error", textContent: `! ${t(n === 1 ? "failedOne" : "failedMany", { n })}` });
    redraw($("checks"), problem, button("tryAgain", () => checkPages(failed())));
  } else redraw($("checks"), `✓ ${t("allChecked")}`);
}
