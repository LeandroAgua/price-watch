import { highlights, money } from "./lib/engine.js";
import { itemKey, toItems } from "./lib/items.js";
import { setLanguage, t, translatePage } from "./lib/i18n.js";
import { cleanUrl, FLIGHTS, siteFor } from "./lib/sites.js";
import { call, el, levelTag, removable, removeItems, trackForm, watchCard } from "./lib/ui.js";

const stored = await chrome.storage.local.get(null);
const watches = toItems(Object.values(stored.watches ?? {}));
setLanguage(stored.settings?.language);
translatePage();

const $ = (id) => document.getElementById(id);
const status = (text, isError = false) => {
  $("status").textContent = text;
  $("status").className = isError ? "error small" : "muted small";
  $("status").hidden = !text;
};
const openPage = (id = "") => chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") + (id && "#" + id) });
$("open").onclick = () => openPage();
const showCount = (n) => ($("open").textContent = n ? t("seeAllCount", { n }) : t("howToStart"));
let count = watches.length;
showCount(count);
call("seen").catch(() => {});

/** A short list: only what moved a lot. Everything else is one click away. */
function showHome() {
  if (!watches.length) return;
  const rows = highlights(watches, Date.now());
  $("no-moves").hidden = rows.length > 0;
  $("moves").replaceChildren(...rows.map((row) => el("button", { type: "button", className: `move-row edge-${row.level}`, title: row.title, onclick: () => openPage(row.watchId) },
    el("span", { className: "one-line", textContent: (row.reached ? "✓ " : "") + row.title }),
    el("span", { className: "price", textContent: money(row.price, row.currency) }),
    el("span", { className: "small muted", textContent: row.reached ? t("reachedShort") : row.level === "record" ? t("levelRecord") : t("was", { price: money(row.from, row.currency) }) }),
    levelTag(row.level, row.ratio, true))));
  $("home").hidden = false;
}

/** The card of an item, whichever of its shops this page is. */
async function showCard({ id }) {
  const saved = (await chrome.storage.local.get("watches")).watches ?? {};
  const watch = saved[id] && toItems(Object.values(saved)).find((i) => i.key === itemKey(saved[id]));
  if (!watch) return;
  const remove = async () => {
    try {
      await removeItems($("undo"), [watch], () => {
        showCard(watch);
        showCount(++count);
      });
      $("list").hidden = true;
      status("");
      showCount(--count);
    } catch (error) {
      status(error.message, true);
    }
  };
  $("list").replaceChildren(removable(watchCard(watch, () => openPage(watch.id)), watch, remove));
  $("list").hidden = false;
}

let url;

async function preview() {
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
  const joined = watches.some((w) => w.key === itemKey(watch));
  status(t(joined ? "joinedItem" : "followed"));
  if (!joined) showCount(++count);
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
try {
  url = cleanUrl(tab.url);
} catch {
  // Not a shop page.
  if (!watches.length) status(t("openSomething"));
  showHome();
}
if (url && siteFor(url) === FLIGHTS) {
  status(t("useFlightForm"));
  showHome();
} else if (url) {
  const origins = [new URL(url).origin + "/*"];
  if (await chrome.permissions.contains({ origins })) preview();
  else {
    status(t("needPermission", { site: siteFor(url).name }));
    $("allow").hidden = false;
    showHome();
    $("allow").onclick = async () => {
      // Chrome may close this popup while asking. Opening it again continues.
      if (await chrome.permissions.request({ origins })) {
        $("allow").hidden = true;
        $("home").hidden = true;
        preview();
      }
    };
  }
}
