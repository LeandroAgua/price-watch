import { makeBackup, readBackup } from "../../lib/backup.js";
import { dateOnly } from "../../lib/format.js";
import { setLanguage, t } from "../../lib/i18n.js";
import { toItems } from "../../lib/items.js";
import { load } from "../../lib/storage.js";
import { isoDay, MINUTE } from "../../lib/time.js";
import { act, call } from "../../ui/call.js";
import { $, el } from "../../ui/dom.js";
import { renderAll } from "../render.js";
import { renderInterval } from "./settings.js";

// A copy of what you follow, to keep or to take to another Chrome.

$("backup").onclick = () => act($("backup"), $("backup-status"), async () => {
  const saved = await chrome.storage.local.get(["watches", "finds", "searches", "settings", "flightChecks"]);
  const file = new Blob([makeBackup(saved, Date.now())], { type: "application/json" });
  const save = el("a", { href: URL.createObjectURL(file), download: `pricewatch-${isoDay(new Date())}.json` });
  save.click();
  setTimeout(() => URL.revokeObjectURL(save.href), MINUTE);
}, t("backupSaved"));

let copy = null; // the file you chose, until you confirm
function keepCopy(file) {
  copy = file;
  $("restore-now").hidden = !copy;
}
export const forgetCopy = () => keepCopy(null);

$("restore").onclick = () => $("restore-file").click();
$("restore-file").onchange = () => act($("restore"), $("backup-status"), async () => {
  const [file] = $("restore-file").files;
  $("restore-file").value = ""; // so the same file can be chosen again
  forgetCopy();
  if (!file) return;
  const text = await file.text();
  const { watches, savedAt } = readBackup(text);
  const pages = Object.values(watches);
  const origins = pages.filter((w) => w.kind !== "flight").map((w) => new URL(w.url).origin + "/*");
  keepCopy({ text, origins: [...new Set(origins)] });
  $("restore-now").textContent = t("restoreItems", { n: toItems(pages).length, date: savedAt ? dateOnly(savedAt) : "?" });
});

$("restore-now").onclick = () => {
  const { text, origins } = copy;
  // Shops you allowed one by one have to be allowed again in a new Chrome. It only asks when some are missing.
  const allowed = origins.length ? chrome.permissions.request({ origins }) : true;
  let added;
  act($("restore-now"), $("backup-status"), async () => {
    if (!(await allowed)) throw new Error(t("restoreNeedsPermission"));
    added = await call("restoreBackup", { text });
    forgetCopy();
    setLanguage((await load("settings", {})).language);
    await renderAll();
    await renderInterval();
  }, () => t("restored", { n: added }));
};
