import { highlights } from "./lib/engine.js";
import { priceText } from "./lib/format.js";
import { setLanguage, t, translatePage } from "./lib/i18n.js";
import { itemKey, toItems } from "./lib/items.js";
import { cleanUrl, FLIGHTS, FUEL, siteFor } from "./lib/sites.js";
import { load } from "./lib/storage.js";
import { call } from "./ui/call.js";
import { removable, watchCard } from "./ui/card.js";
import { $, el, showText } from "./ui/dom.js";
import { trackForm } from "./ui/follow.js";
import { levelTag } from "./ui/tags.js";
import { listenOffline, showOffline } from "./ui/offline.js";
import { removeItems } from "./ui/undo.js";

// What opens when you click the icon: the page you are on, or what moved the most.

const itemsNow = async () => toItems(Object.values(await load("watches", {})));

const items = await itemsNow();
const paused = await load("paused", {});
setLanguage((await load("settings", {})).language);
translatePage();

function status(text, isError = false) {
  showText($("status"), text, isError);
  $("status").classList.toggle("muted", !isError);
}

const openPage = (id = "") => chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") + (id && "#" + id) });
$("open").onclick = () => openPage();

let count = items.length;

function addToCount(n) {
  count += n;
  $("open").textContent = count ? t("seeAllCount", { n: count }) : t("howToStart");
}
addToCount(0);
call("seen").catch(() => {});
await showOffline();
listenOffline(() => location.reload()); // the page you are on can be read now, or no longer

function moveRow(move) {
  const { level, title, reached, watchId, from, ratio } = move;
  const about = reached ? t("reachedShort") : level === "record" ? t("levelRecord") : t("was", { price: priceText(move, from) });
  return el("button", { type: "button", className: `move-row edge-${level}`, title, onclick: () => openPage(watchId) },
    el("span", { className: "one-line", textContent: (reached ? "✓ " : "") + title }),
    el("span", { className: "price", textContent: priceText(move) }),
    el("span", { className: "small muted", textContent: about }),
    levelTag(level, ratio, true));
}

/** A short list: only what moved a lot. Everything else is one click away. */
function showHome() {
  if (!items.length) return;
  const rows = highlights(items, Date.now());
  $("no-moves").hidden = rows.length > 0;
  $("moves").replaceChildren(...rows.map(moveRow));
  $("home").hidden = false;
}

/** The card of an item, whichever of its shops this page is. */
async function showCard({ id }) {
  const item = (await itemsNow()).find(({ offers }) => offers.some((o) => o.id === id));
  if (!item) return;
  const remove = async () => {
    try {
      await removeItems($("undo"), [item], () => {
        showCard(item);
        addToCount(1);
      });
      $("list").hidden = true;
      status("");
      addToCount(-1);
    } catch (error) {
      status(error.message, true);
    }
  };
  $("list").replaceChildren(removable(watchCard(item, () => openPage(item.id), { paused }), item, remove));
  $("list").hidden = false;
}

async function preview(url) {
  status(t("readingPage"));
  try {
    const { existing, reading, site } = await call("preview", { url });
    if (existing) {
      status(t("alreadyTracked"));
      return showCard(existing);
    }
    status("");
    $("form").replaceChildren(trackForm({ url, reading, site, status, done: tracked }));
    $("form").hidden = false;
  } catch (error) {
    status(error.message, true);
    showHome();
  }
}

async function tracked(watch) {
  $("form").hidden = true;
  await showCard(watch);
  // Already followed in another shop? Then it is one more shop, not one more item.
  const joined = items.some((w) => w.key === itemKey(watch));
  status(t(joined ? "joinedItem" : "followed"));
  if (!joined) addToCount(1);
}

/** Chrome only lets us read a site you allowed. */
function askPermission(url, origins) {
  status(t("needPermission", { site: siteFor(url).name }));
  $("allow").hidden = false;
  showHome();
  $("allow").onclick = async () => {
    // Chrome may close this popup while asking. Opening it again continues.
    if (!(await chrome.permissions.request({ origins }))) return;
    $("allow").hidden = true;
    $("home").hidden = true;
    preview(url);
  };
}

/** The address of the page you are on, or null when it is not a shop page. */
async function currentUrl() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    return cleanUrl(tab.url);
  } catch {
    return null;
  }
}

const url = await currentUrl();
if (!url) {
  if (!items.length) status(t("openSomething"));
  showHome();
} else if ([FLIGHTS, FUEL].includes(siteFor(url))) {
  status(t(siteFor(url) === FUEL ? "useFuelForm" : "useFlightForm"));
  showHome();
} else if (siteFor(url).refuses) {
  status(t("errRefuses", { site: siteFor(url).name }));
  showHome();
} else {
  const origins = [new URL(url).origin + "/*"];
  if (await chrome.permissions.contains({ origins })) preview(url);
  else askPermission(url, origins);
}
