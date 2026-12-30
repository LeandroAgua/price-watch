import { intervalText } from "../../lib/format.js";
import { language, setLanguage, t } from "../../lib/i18n.js";
import { INTERVALS } from "../../lib/sites.js";
import { load } from "../../lib/storage.js";
import { act, call } from "../../ui/call.js";
import { $, option, showText } from "../../ui/dom.js";
import { renderAll } from "../render.js";
import { forgetCopy } from "./backup.js";

/** One choice for every site. Automatic follows what each site needs: cars change more often than shops. */
export async function renderInterval() {
  const { interval } = await load("settings", {});
  $("interval").replaceChildren(option("", t("everyAuto")), ...INTERVALS.map((m) => option(m, intervalText(m))));
  $("interval").value = interval ?? "";
}

export async function openSettings() {
  forgetCopy();
  for (const id of ["backup-status", "whatsapp-status", "interval-status", "flight-status"]) showText($(id), "");
  await renderInterval();
  $("settings").showModal();
}

$("open-settings").onclick = openSettings;
$("open-whatsapp").onclick = openSettings;
$("close-settings").onclick = () => $("settings").close();
$("interval").onchange = () =>
  act($("interval"), $("interval-status"), () => call("saveInterval", { minutes: Number($("interval").value) || null }), t("saved"));
$("language").onchange = async () => {
  setLanguage($("language").value);
  await call("saveLanguage", { language: language() });
  showText($("whatsapp-status"), "");
  await renderAll();
  await renderInterval();
};
