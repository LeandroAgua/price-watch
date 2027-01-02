import { setLanguage } from "../lib/i18n.js";
import { tabOf } from "../lib/items.js";
import { load } from "../lib/storage.js";
import { call } from "../ui/call.js";
import { $ } from "../ui/dom.js";
import { keepCheckedTrue } from "../ui/tags.js";
import { isOutdated, startNewVersion } from "../ui/version.js";
import "./add.js";
import { renderAlerts } from "./alerts.js";
import { loadChecks, noteChecks } from "./checks.js";
import { openDetail, refreshDetail } from "./detail/detail.js";
import { renderFlights } from "./flights.js";
import { PAGES, showPage } from "./open.js";
import { renderAll, renderItems } from "./render.js";
import { sectionOf } from "./sections.js";
import { state } from "./state.js";

// The dashboard: it draws everything once, and then follows what changes.

/** A click on the dark area around a dialog closes it. Its own scrollbar and edges also count as "dialog", so we look at the position. */
function closeFromOutside(dialog) {
  dialog.addEventListener("mousedown", ({ target, clientX: x, clientY: y }) => {
    const box = dialog.getBoundingClientRect();
    if (target === dialog && (x < box.left || x > box.right || y < box.top || y > box.bottom)) dialog.close();
  });
}
closeFromOutside($("detail"));

setLanguage((await load("settings", {})).language);

// An item opened from an alert or the popup brings its own section.
const wantedId = location.hash.slice(1);
const wanted = (await load("watches", {}))[wantedId];
const first = wanted ? tabOf(wanted) : localStorage.getItem("tab");
const section = sectionOf(first);
if (section) Object.assign(state, { tab: section.tab, type: section.type });
await loadChecks();
await renderAll();
if (PAGES.includes(first)) showPage(first);
keepCheckedTrue();
isOutdated().then((old) => ($("new-version").hidden = !old));
$("start-new").onclick = startNewVersion;

let later = null;
chrome.storage.onChanged.addListener((changes) => {
  if (changes.checks) noteChecks(changes.checks.newValue);
  if (changes.watches || changes.paused || changes.finds || changes.searches || changes.offline) {
    // Waiting for silence would leave the page old while many shops answer, so it draws at most once each time.
    later ??= setTimeout(async () => {
      later = null;
      await renderItems();
      refreshDetail();
    }, 200);
  }
  if (changes.flightChecks || changes.watches) renderFlights();
  if (changes.alerts) {
    renderAlerts();
    if (document.visibilityState === "visible") call("seen").catch(() => {});
  }
});
call("seen").catch(() => {});
if (wantedId) openDetail(wantedId);
