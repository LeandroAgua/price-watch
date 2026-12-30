import { AppError } from "./errors.js";
import { t } from "./i18n.js";
import { groupBy } from "./text.js";
import { startRequest } from "./web/meter.js";

// WhatsApp messages go through CallMeBot, a free third-party service for
// personal use. To use another provider, change only this file.
// The bot number comes from CallMeBot's setup page. If it changes, update it here.
export const ACTIVATION_LINK = "https://wa.me/34644815878?text=" + encodeURIComponent("I allow callmebot to send me messages");

export const cleanPhone = (phone) => {
  let digits = String(phone ?? "").replace(/[^\d+]/g, "").replace(/^00/, "+");
  if (/^9\d{8}$/.test(digits)) digits = "+351" + digits; // Portuguese mobile without the country code
  if (!/^\+\d{8,15}$/.test(digits)) throw new AppError("errPhone");
  return digits;
};

/** People paste the whole reply ("Your apikey is: 123123"), so pick the code out of it. */
export function cleanKey(text) {
  const value = String(text ?? "").trim();
  const key = value.match(/api\s*key\s*(?:is)?\s*[:=]?\s*(\w*\d\w*)/i)?.[1] ?? value.replace(/\s+/g, "");
  if (!key) throw new AppError("errKey");
  return key;
}

const withoutTags = (text) => text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

const MAX_LENGTH = 1800;
const RANK = { high: 0, low: 2 };

/**
 * One message for all these alerts, under one heading per kind. Prices you
 * asked for come first and problems last; what does not fit is only counted.
 */
export function composeMessage(alerts) {
  const body = (a) => (a.text.includes(a.url) ? a.text : `${a.text}\n${a.url}`);
  if (alerts.length === 1) return `*${alerts[0].title}*\n${body(alerts[0])}`;
  const inOrder = [...alerts].sort((a, b) => (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1));
  const groups = groupBy(inOrder, (alert) => alert.title);
  let text = `*PriceWatch: ${t("alertsCount", { n: alerts.length })}*`;
  let included = 0;
  for (const [title, group] of groups) {
    for (const [i, alert] of group.entries()) {
      const next = `${i ? "" : `\n\n*${title}*`}\n${i ? "\n" : ""}${body(alert)}`;
      if (included && text.length + next.length > MAX_LENGTH) return `${text}\n\n${t("moreInApp", { n: alerts.length - included })}`;
      text += next;
      included += 1;
    }
  }
  return text;
}

export async function sendWhatsApp({ phone, apikey }, text) {
  const url = new URL("https://api.callmebot.com/whatsapp.php");
  url.search = new URLSearchParams({ phone: cleanPhone(phone), text, apikey });
  const done = startRequest(url, "whatsapp");
  let response;
  let answer = "";
  try {
    response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(25_000) });
    answer = await response.text();
  } catch {
    throw new AppError("errBotUnreachable");
  } finally {
    done(response?.status, answer);
  }
  // The reply repeats our message before the result. Drop it, or a word such as
  // "error" inside an alert would look like a failure.
  const reply = withoutTags(answer).replace(withoutTags(text), " ").replace(/^.*?Text to send:/i, "").trim();
  if (response.status === 203 || /apikey is invalid/i.test(reply)) throw new AppError("errBadKey");
  if (response.status !== 200 || /\berror\b/i.test(reply)) {
    // The reply can echo the key, so keep it out of the message.
    throw new AppError("errBotRefused", { reason: reply.replaceAll(apikey, "•••").slice(0, 160) || response.status });
  }
}
