import { storeError } from "../lib/errors.js";
import { load, save } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { isOffline } from "../lib/web/online.js";
import { composeMessage, sendWhatsApp } from "../lib/whatsapp.js";
import { exclusive } from "./store.js";

// Telling you: Chrome notifications, the number on the icon and WhatsApp.

const MAX_SEND_ATTEMPTS = 5;
const PAUSE_BETWEEN_MESSAGES = 15 * MINUTE;
const ALERT_LOG_SIZE = 50;

/** The number on the icon: alerts you have not looked at yet. In offline mode it says "off". */
export async function showUnseen() {
  const unseen = await load("unseen", 0);
  const offline = await load("offline", false);
  await chrome.action.setBadgeBackgroundColor({ color: offline ? "#666666" : "#2370cd" });
  await chrome.action.setBadgeTextColor({ color: "#ffffff" });
  await chrome.action.setBadgeText({ text: offline ? "off" : unseen > 99 ? "99+" : unseen ? String(unseen) : "" });
}

export const seen = () =>
  exclusive(async () => {
    await save({ unseen: 0 });
    await showUnseen();
  });

/** Call it from inside `exclusive`. */
export async function addAlerts(events) {
  if (!events.length) return;
  const alerts = await load("alerts", []);
  const { apikey } = await load("settings", {});
  for (const event of events) {
    const alert = { id: crypto.randomUUID(), at: Date.now(), ...event, attempts: 0, whatsapp: apikey ? "pending" : "off" };
    alerts.unshift(alert);
    chrome.notifications.create(alert.id, { type: "basic", iconUrl: "icons/128.png", title: alert.title, message: alert.text.slice(0, 300) });
  }
  const kept = alerts.filter((a, i) => i < ALERT_LOG_SIZE || a.whatsapp === "pending");
  await save({ alerts: kept, unseen: (await load("unseen", 0)) + events.length });
  await showUnseen();
}

export async function openAlert(id) {
  const alert = (await load("alerts", [])).find((a) => a.id === id);
  if (alert?.url?.startsWith("https://")) chrome.tabs.create({ url: alert.url });
  chrome.notifications.clear(id);
}

let sending = false;

/**
 * The first alert leaves at once. Those that follow wait a little and leave
 * together, so a day of sales does not become dozens of messages.
 */
export async function sendPending() {
  if (sending || isOffline()) return;
  sending = true;
  try {
    const settings = await load("settings", {});
    const sinceLast = Date.now() - (await load("lastMessage", 0));
    if (!settings.apikey || (sinceLast >= 0 && sinceLast < PAUSE_BETWEEN_MESSAGES)) return;
    const pending = (await load("alerts", [])).filter((a) => a.whatsapp === "pending").reverse();
    if (pending.length) await send(settings, pending);
  } finally {
    sending = false;
  }
}

async function send(settings, pending) {
  let error = null;
  try {
    await sendWhatsApp(settings, composeMessage(pending));
    await save({ lastMessage: Date.now() });
  } catch (e) {
    if (isOffline()) return; // they leave when you are back
    error = storeError(e); // try again on the next tick
  }
  const ids = new Set(pending.map((a) => a.id));
  await exclusive(async () => {
    const alerts = await load("alerts", []);
    for (const alert of alerts.filter((a) => ids.has(a.id))) {
      alert.attempts += 1;
      alert.error = error;
      alert.whatsapp = !error ? "sent" : alert.attempts >= MAX_SEND_ATTEMPTS ? "failed" : "pending";
    }
    await save({ alerts });
  });
}
