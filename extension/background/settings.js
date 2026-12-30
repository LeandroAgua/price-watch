import { addBackup, addSearches, readBackup } from "../lib/backup.js";
import { AppError } from "../lib/errors.js";
import { LANGUAGES, setLanguage, t } from "../lib/i18n.js";
import { toItems } from "../lib/items.js";
import { cleanPaces, everyFor } from "../lib/paces.js";
import { load, save } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { setOffline } from "../lib/web/online.js";
import { cleanKey, cleanPhone, sendWhatsApp } from "../lib/whatsapp.js";
import { showUnseen } from "./alerts.js";
import { stopAllChecks } from "./check-many.js";
import { change, exclusive } from "./store.js";
import { nextCheckOf } from "./watches.js";

const sendTest = (details) => sendWhatsApp(details, `*PriceWatch*\n${t("testMessage")}`);
const forget = (...keys) => change("settings", (settings) => {
  for (const key of keys) delete settings[key];
});

/** Saves the details only if the test message is accepted. */
export async function connectWhatsApp({ phone, apikey }) {
  const details = { phone: cleanPhone(phone), apikey: cleanKey(apikey) };
  await sendTest(details);
  await change("settings", (settings) => ({ ...settings, ...details }));
}
export const disconnectWhatsApp = () => forget("phone", "apikey");
export const disconnectFlights = () => forget("flightKey");

export async function testWhatsApp() {
  const settings = await load("settings", {});
  if (!settings.apikey) throw new AppError("errNoWhatsapp");
  await sendTest(settings);
}

export const saveLanguage = ({ language }) =>
  change("settings", (settings) => {
    if (!Object.hasOwn(LANGUAGES, language)) return;
    settings.language = language;
    setLanguage(language);
  });

/** Offline, PriceWatch asks nothing to the internet. What was due in the meantime is checked when you are back. */
export async function saveOffline({ on }) {
  setOffline(on);
  await save({ offline: !!on });
  if (on) await stopAllChecks();
  await showUnseen();
}

/** What was checked keeps its time, so a new choice counts from the last check. */
const savePaces = (edit) =>
  exclusive(async () => {
    const settings = cleanPaces(edit(await load("settings", {})));
    const [watches, searches] = [await load("watches", {}), await load("searches", {})];
    for (const watch of Object.values(watches)) watch.nextCheck = nextCheckOf(watches, watch, settings, watch.lastChecked ?? Date.now());
    for (const search of Object.values(searches)) search.nextCheck = (search.lastChecked ?? Date.now()) + everyFor("searches", settings) * MINUTE;
    await save({ settings, watches, searches });
  });

/** Your choice for one pace (see lib/paces.js): `every`, in minutes, or `period`, in days. */
export const savePace = ({ pace, every, period }) =>
  savePaces((settings) => ({ ...settings, every: { ...settings.every, ...(every != null && { [pace]: every }) }, period: { ...settings.period, ...(period != null && { [pace]: period }) } }));
/** Every type goes back to what we suggest. */
export const resetPaces = () => savePaces(({ every, period, ...settings }) => settings);

/** Adds what a saved copy has. Nothing you follow here is lost. Says how many items and searches were added. */
export const restoreBackup = ({ text }) =>
  exclusive(async () => {
    const copy = readBackup(text);
    const now = { watches: await load("watches", {}), finds: await load("finds", {}), settings: await load("settings", {}), flightChecks: await load("flightChecks", 0) };
    const mine = await load("searches", {});
    const countAll = (watches, searches) => toItems(Object.values(watches)).length + Object.keys(searches).length;
    const before = countAll(now.watches, mine);
    const joined = addBackup(now, copy);
    const searches = addSearches(mine, copy.searches, () => crypto.randomUUID());
    await save({ ...joined, searches });
    return countAll(joined.watches, searches) - before;
  });
