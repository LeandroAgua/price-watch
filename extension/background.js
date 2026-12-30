import { openAlert, showUnseen } from "./background/alerts.js";
import * as handlers from "./background/handlers.js";
import { tick, upgrade } from "./background/schedule.js";
import { noteVisit } from "./background/visits.js";
import { setLanguage } from "./lib/i18n.js";
import { load } from "./lib/storage.js";
import { isOffline, setOffline } from "./lib/web/online.js";

// The part that works by itself. It only listens to Chrome: the work is in background/.

/** Chrome stops this script when it is idle, so what it has to know is read again each time. */
async function wakeUp() {
  setLanguage((await load("settings", {})).language);
  setOffline(await load("offline", false));
}
chrome.storage.onChanged.addListener(({ offline }) => offline && setOffline(offline.newValue));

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
  await wakeUp();
  await tick();
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Web pages can only report a visit, and only for the address they are on.
  if (!sender.url?.startsWith(chrome.runtime.getURL(""))) {
    if (message.type === "visit" && sender.url && typeof message.html === "string") {
      wakeUp().then(() => isOffline() || noteVisit(sender.url, message.html)).catch(() => {});
    }
    return false;
  }
  const handler = Object.hasOwn(handlers, message.type) ? handlers[message.type] : null;
  if (!handler) return false;
  wakeUp()
    .then(() => handler(message))
    .then((data) => respond({ data }), (error) => respond({ error: error.message }));
  return true;
});
