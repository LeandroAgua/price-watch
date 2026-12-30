import { setLanguage } from "../lib/i18n.js";
import { tabOf } from "../lib/items.js";
import { load } from "../lib/storage.js";
import { call } from "../ui/call.js";
import { $ } from "../ui/dom.js";
import { keepCheckedTrue } from "../ui/tags.js";
import "./add.js";
import { renderAlerts } from "./alerts.js";
import { loadChecks, noteChecks } from "./checks.js";
import { openDetail, refreshDetail } from "./detail/detail.js";
import { renderFlights } from "./flights.js";
import { renderAll, renderItems } from "./render.js";
import { state, TABS } from "./state.js";
import { showStats } from "./tabs.js";

// The dashboard: it draws everything once, and then follows what changes.

/** A click on the dark area around a dialog closes it. Its own scrollbar and edges also count as "dialog", so we look at the position. */
function closeFromOutside(dialog) {
  dialog.addEventListener("mousedown", ({ target, clientX: x, clientY: y }) => {
    const box = dialog.getBoundingClientRect();
    if (target === dialog && (x < box.left || x > box.right || y < box.top || y > box.bottom)) dialog.close();
  });
}
for (const id of ["detail", "settings"]) closeFromOutside($(id));

setLanguage((await load("settings", {})).language);

// An item opened from an alert or the popup brings its own tab.
const wantedId = location.hash.slice(1);
const wanted = (await load("watches", {}))[wantedId];
const first = wanted ? tabOf(wanted) : localStorage.getItem("tab");
if (TABS.includes(first)) state.tab = first;
await loadChecks();
await renderAll();
if (first === "stats") showStats(true);
keepCheckedTrue();

let later;
chrome.storage.onChanged.addListener((changes) => {
  if (changes.checks) noteChecks(changes.checks.newValue);
  if (changes.watches || changes.paused || changes.finds || changes.searches) {
    clearTimeout(later);
    later = setTimeout(async () => {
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
