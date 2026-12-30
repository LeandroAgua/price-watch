import { intervalText } from "../../lib/format.js";
import { language, setLanguage, t } from "../../lib/i18n.js";
import { INTERVALS } from "../../lib/sites.js";
import { load } from "../../lib/storage.js";
import { act, call } from "../../ui/call.js";
import { $, option, showText } from "../../ui/dom.js";
import { listenOffline } from "../../ui/offline.js";
import { showPage } from "../open.js";
import { renderAll } from "../render.js";
import { openMenu } from "../sidebar.js";
import { forgetCopy } from "./backup.js";
import { showSetup } from "./whatsapp.js";

/** One choice for every site. Automatic follows what each site needs: cars change more often than shops. */
export async function renderInterval() {
  const { interval } = await load("settings", {});
  $("interval").replaceChildren(option("", t("everyAuto")), ...INTERVALS.map((m) => option(m, intervalText(m))));
  $("interval").value = interval ?? "";
}

/** Opens the settings, at one of its parts if you came from a button about it. */
export function openSettings(part) {
  forgetCopy();
  for (const id of ["backup-status", "whatsapp-status", "interval-status", "flight-status"]) showText($(id), "");
  showSetup(part === "whatsapp");
  openMenu(false);
  showPage("settings");
  if (part) $(part).scrollIntoView({ block: "center" });
  else scrollTo(0, 0);
}

listenOffline();
$("go-online").onclick = () => call("saveOffline", { on: false });
$("tab-settings").onclick = () => openSettings();
$("open-whatsapp").onclick = () => openSettings("whatsapp");
$("interval").onchange = () =>
  act($("interval"), $("interval-status"), () => call("saveInterval", { minutes: Number($("interval").value) || null }), t("saved"));
$("language").onchange = async () => {
  setLanguage($("language").value);
  await call("saveLanguage", { language: language() });
  showText($("whatsapp-status"), "");
  await renderAll();
};
