import { t } from "../lib/i18n.js";
import { itemKey, tabOf } from "../lib/items.js";
import { FLIGHTS, pastedUrl, siteFor } from "../lib/sites.js";
import { call } from "../ui/call.js";
import { $, showText } from "../ui/dom.js";
import { trackForm } from "../ui/follow.js";
import { openDetail } from "./detail/detail.js";
import { setView, state } from "./state.js";
import { openTab } from "./tabs.js";

// Following a page by its address.

/** Turns what was pasted into an address we may read, and says what comes next. */
export async function allowedUrl(text, status) {
  const url = pastedUrl(text);
  const site = siteFor(url);
  if (site === FLIGHTS) throw new Error(t("useFlightForm"));
  // Has to come first: Chrome only asks right after a click. Known sites are already allowed.
  const allowed = await chrome.permissions.request({ origins: [new URL(url).origin + "/*"] });
  if (!allowed) throw new Error(t("needPermission", { site: site.name }));
  status(site.visitOnly ? t("openingPage", { site: site.name }) : t("readingPage"));
  return url;
}

const status = (text, isError) => showText($("add-status"), text, isError);

function followed(watch) {
  const tab = tabOf(watch);
  $("add-form").hidden = true;
  $("url").value = "";
  setView(tab, "following");
  openTab(tab); // a home or a car goes to its own tab, wherever you pasted it
  status(t(state.items.some((item) => item.key === itemKey(watch)) ? "joinedItem" : "followed"));
}

$("add").onsubmit = async (event) => {
  event.preventDefault();
  $("add-form").hidden = true;
  $("add-button").disabled = true;
  try {
    const url = await allowedUrl($("url").value, status);
    const { existing, reading, site } = await call("preview", { url, open: true });
    if (existing) {
      status(t("alreadyTracked"));
      return openDetail(existing.id);
    }
    status("");
    $("add-form").replaceChildren(trackForm({ url, reading, site, tab: state.tab, status, done: followed }));
    $("add-form").hidden = false;
  } catch (error) {
    status(error.message, true);
  } finally {
    $("add-button").disabled = false;
  }
};
