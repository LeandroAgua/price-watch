import { t } from "../../lib/i18n.js";
import { load } from "../../lib/storage.js";
import { ACTIVATION_LINK } from "../../lib/whatsapp.js";
import { act, call } from "../../ui/call.js";
import { $ } from "../../ui/dom.js";

export async function renderWhatsApp() {
  const { phone, apikey } = await load("settings", {});
  $("connect").hidden = $("start-whatsapp").hidden = !!apikey;
  $("connected").hidden = !apikey;
  if (apikey) showSetup(false);
  $("connected-text").textContent = apikey ? `✓ ${t("connectedTo", { phone })}` : t("whatsappOff");
  $("connected-text").classList.toggle("good", !!apikey);
  $("whatsapp-help").textContent = apikey ? t("waTogether") : "";
  $("activate").href = ACTIVATION_LINK;
}

/** The steps to connect only show when you ask for them. */
export function showSetup(on) {
  $("setup").hidden = !on || $("start-whatsapp").hidden;
  $("start-whatsapp").setAttribute("aria-expanded", !$("setup").hidden);
}
$("start-whatsapp").onclick = () => showSetup($("setup").hidden);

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
});
