import { FREE_CHECKS } from "../lib/flights/service.js";
import { numberText } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { canCheck } from "../lib/items.js";
import { problemsOf, problemStory } from "../lib/problems.js";
import { siteFor } from "../lib/sites.js";
import { load } from "../lib/storage.js";
import { call } from "../ui/call.js";
import { $, cross, el, redraw } from "../ui/dom.js";
import { shortList } from "../ui/lists.js";
import { isChoosing } from "./choose.js";
import { openDetail } from "./detail/detail.js";
import { removeFromList } from "./list.js";
import { TABS } from "./sections.js";
import { itemsOf, sectionId, shown, state } from "./state.js";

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

/** What only you can solve comes first, and what solves itself last. */
const urgency = ({ waiting, pause }) => (waiting ? 2 : pause ? 1 : 0);

/** The pages of this section that can be checked, and what is wrong with those that failed or are paused. */
const checkable = () => pagesHere().filter(canCheck);
const failed = () => problemsOf({ offers: pagesHere() }, state.paused).sort((a, b) => urgency(a) - urgency(b));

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

let listing = false; // the list of what failed is open, because you asked
const FEW_PROBLEMS = 5;

/** One page that failed: the item, the shop, what happened and what comes next. */
function problemRow(problem) {
  const { page } = problem;
  const site = siteFor(page.url).name;
  const title = page.title === site ? page.title : `${page.title} (${site})`;
  return el("div", { className: "card-row" },
    el("button", { type: "button", className: "problem-row", "data-key": "problem:" + page.id, onclick: () => openDetail(page.id) },
      el("span", { className: "title", textContent: page.title }),
      el("span", { className: problem.waiting ? "muted" : "error", textContent: `${site}: ${problemStory(problem)}` })),
    cross(t("removeShop", { site }), () => removeFromList([{ id: page.id, title }]), "remove-problem:" + page.id, t("removeItem", { title })));
}

/** How the check goes, or what failed and why, with the button for it. */
export function drawChecks() {
  const problems = failed();
  const n = problems.length;
  const { left, total } = progress(pagesHere());
  const online = navigator.onLine;
  $("check-all").hidden = isChoosing() || !checkable().length;
  $("check-all").disabled = left > 0 || state.offline || !online;
  const noInternet = !online && !state.offline && checkable().length > 0;
  $("checks").hidden = !(noInternet || left || n || (total && done.has(state.tab)));
  if ($("checks").hidden) return;
  const button = (key, onclick) => el("button", { type: "button", className: "text", "data-key": key, textContent: t(key), onclick });
  const line = (...parts) => el("div", { className: "row", role: "status" }, ...parts);
  if (noInternet) redraw($("checks"), line(t("noInternetNow")));
  else if (left) {
    const stop = () => call("stopChecks", { ids: pagesHere().map((o) => o.id) });
    redraw($("checks"), line(t("checkingMany", { n: total - left + 1, total }), button("stop", stop)));
  } else if (n) {
    const toggle = () => {
      listing = !listing;
      drawChecks();
    };
    const see = button(listing ? "hideProblems" : "seeProblems", toggle);
    see.dataset.key = "problems"; // the same button, so it keeps the keyboard
    see.setAttribute("aria-expanded", listing);
    redraw($("checks"),
      line(el("span", { className: "error", textContent: `! ${t(n === 1 ? "failedOne" : "failedMany", { n })}` }), see,
        !state.offline && button("tryAgain", () => checkPages(problems.map((one) => one.page)))),
      ...(listing ? [shortList(`problems:${sectionId()}`, problems, problemRow, { first: FEW_PROBLEMS, shown })] : []));
  } else redraw($("checks"), line(`✓ ${t("allChecked")}`));
}
for (const change of ["online", "offline"]) addEventListener(change, drawChecks);
