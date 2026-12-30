import { followedSites, groupSites, matches, typeOf } from "../lib/groups.js";
import { t } from "../lib/i18n.js";
import { tabOf } from "../lib/items.js";
import { GROUPS, SITES } from "../lib/sites.js";
import { $, el, note, redraw } from "../ui/dom.js";
import { shortList } from "../ui/lists.js";
import { notOfficial } from "../ui/tags.js";
import { groupList } from "./list.js";
import { isSearched, shown, state } from "./state.js";

// The shops that work: yours first, then every shop by type.

const FEW_SHOPS = 12;
const GRID = { first: 12, shown, className: "sites" };

// Some sites sell more than one kind of thing.
const HAS = {
  homes: (site) => site.homes || site.group === "homes",
  cars: (site) => site.group === "cars" || site.asTold,
  products: (site) => site.goods || !isSearched(site.group),
};

function homeOf(site) {
  if (state.tab === "homes") return site.homes || site.home;
  return (!isSearched() && site.goods) || site.home;
}

/** A shop, as a link that opens in a new tab. `count` is how many items you follow there. */
const siteLink = (site, count = 0, tagged = false) =>
  el("a", { className: "site", href: homeOf(site), target: "_blank", rel: "noreferrer" },
    el("span", { className: "title", textContent: site.name }),
    count > 0 && el("span", { className: "small muted", textContent: t(count === 1 ? "itemsCountOne" : "itemsCount", { n: count }) }),
    tagged && notOfficial());

export function drawShops() {
  const searched = isSearched();
  const kind = searched ? state.tab : "products"; // flights are not a shop
  const sites = SITES.filter(HAS[kind]);
  const many = !searched && sites.length > FEW_SHOPS;
  const query = many ? $("search-shops").value.trim() : "";
  $("search-shops").hidden = !many;
  $("other-shops").hidden = searched;

  const followed = followedSites(state.pages.filter((page) => tabOf(page) === kind));
  const counts = new Map(followed.map(({ site, count }) => [site.domain, count]));
  const row = (site) => siteLink(site, counts.get(site.domain), !searched && site.resale);
  if (query) {
    const found = sites.filter((s) => matches(query, s.name, s.domain, t(GROUPS[typeOf(s)])));
    return redraw($("shops"), found.length ? shortList("shops:" + query, found, row, GRID) : note(t("foundNone", { query })));
  }
  sites.sort((a, b) => a.name.localeCompare(b.name));
  if (searched) return redraw($("shops"), el("div", { className: GRID.className }, ...sites.map(row)));
  const groups = groupSites(sites);
  if (followed.length) groups.unshift({ key: "followed", items: followed.map(({ site }) => site) });
  const describe = ({ key, items }) => {
    if (key !== "resale") return { title: t(GROUPS[key] ?? "yourShops"), content: () => shortList("shops:" + key, items, row, GRID) };
    const untagged = (site) => siteLink(site, counts.get(site.domain)); // once is enough for all of them
    return { title: t(GROUPS[key]), extra: notOfficial(), content: () => shortList("shops:" + key, items, untagged, GRID) };
  };
  redraw($("shops"), ...groups.map(groupList("shops", groups, describe)));
}
$("search-shops").oninput = drawShops;
