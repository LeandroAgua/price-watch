import { t } from "../../lib/i18n.js";
import { load } from "../../lib/storage.js";
import { ACTIVATION_LINK } from "../../lib/whatsapp.js";
import { act, call } from "../../ui/call.js";
import { $ } from "../../ui/dom.js";

export async function renderWhatsApp() {
  const { phone, apikey } = await load("settings", {});
  $("connect").hidden = $("setup").hidden = !!apikey;
  $("connected").hidden = !apikey;
  $("connected-text").textContent = apikey ? `✓ ${t("connectedTo", { phone })}` : "";
  $("activate").href = ACTIVATION_LINK;
}

$("whatsapp").onsubmit = (event) => {
  event.preventDefault();
  act($("connect-now"), $("whatsapp-status"), async () => {
    await call("connectWhatsApp", { phone: $("phone").value, apikey: $("apikey").value });
    $("phone").value = $("apikey").value = "";
    await renderWhatsApp();
  }, t("testAccepted"));
};
$("test").onclick = () => act($("test"), $("whatsapp-status"), () => call("testWhatsApp"), t("testAccepted"));
$("disconnect").onclick = () => act($("disconnect"), $("whatsapp-status"), async () => {
  await call("disconnectWhatsApp");
  await renderWhatsApp();
}, t("whatsappOff"));
