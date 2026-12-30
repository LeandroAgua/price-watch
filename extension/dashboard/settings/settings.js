import { language, setLanguage } from "../../lib/i18n.js";
import { call } from "../../ui/call.js";
import { $, showText } from "../../ui/dom.js";
import { listenOffline } from "../../ui/offline.js";
import { showPage } from "../open.js";
import { renderAll } from "../render.js";
import { openMenu } from "../sidebar.js";
import { forgetCopy } from "./backup.js";
import { renderPaces } from "./paces.js";
import { showSetup } from "./whatsapp.js";

/** Opens the settings, at one of its parts if you came from a button about it. */
export function openSettings(part) {
  forgetCopy();
  for (const id of ["backup-status", "whatsapp-status", "pace-status", "flight-status"]) showText($(id), "");
  showSetup(part === "whatsapp");
  openMenu(false);
  showPage("settings");
  renderPaces().then(() => part && $(part).scrollIntoView({ block: part === "paces" ? "start" : "center" }));
  if (!part) scrollTo(0, 0);
}

listenOffline();
$("go-online").onclick = () => call("saveOffline", { on: false });
$("tab-settings").onclick = () => openSettings();
$("open-whatsapp").onclick = () => openSettings("whatsapp");
$("language").onchange = async () => {
  setLanguage($("language").value);
  await call("saveLanguage", { language: language() });
  showText($("whatsapp-status"), "");
  await renderAll();
};
