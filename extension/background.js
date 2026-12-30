import { openAlert, showUnseen } from "./background/alerts.js";
import * as handlers from "./background/handlers.js";
import { tick, upgrade } from "./background/schedule.js";
import { noteVisit } from "./background/visits.js";
import { setLanguage } from "./lib/i18n.js";
import { load } from "./lib/storage.js";

// The part that works by itself. It only listens to Chrome: the work is in background/.

const loadLanguage = async () => setLanguage((await load("settings", {})).language);

/** After you start a new version from the dashboard, which closes with the old one. */
async function openAgain() {
  if (!(await load("reopen", false))) return;
  await chrome.storage.local.remove("reopen");
  await chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
}

showUnseen();
openAgain();
chrome.runtime.onInstalled.addListener(upgrade);
chrome.notifications.onClicked.addListener(openAlert);

chrome.alarms.get("tick").then((alarm) => alarm ?? chrome.alarms.create("tick", { periodInMinutes: 1 }));
chrome.alarms.onAlarm.addListener(async ({ name }) => {
  if (name !== "tick") return;
  await loadLanguage();
  await tick();
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Web pages can only report a visit, and only for the address they are on.
  if (!sender.url?.startsWith(chrome.runtime.getURL(""))) {
    if (message.type === "visit" && sender.url && typeof message.html === "string") {
      loadLanguage().then(() => noteVisit(sender.url, message.html)).catch(() => {});
    }
    return false;
  }
  const handler = Object.hasOwn(handlers, message.type) ? handlers[message.type] : null;
  if (!handler) return false;
  loadLanguage()
    .then(() => handler(message))
    .then((data) => respond({ data }), (error) => respond({ error: error.message }));
  return true;
});
