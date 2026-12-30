import { t } from "../../lib/i18n.js";
import { adId } from "../../lib/search/ads.js";
import { adPrice, areaPrice, factsOf } from "../../lib/search/words.js";
import { siteFor } from "../../lib/sites.js";
import { el, link, note } from "../../ui/dom.js";
import { followButton } from "../../ui/follow.js";
import { photoBox } from "../../ui/photo.js";
import { isFollowed, view } from "./view.js";

/** One ad found by the search. The same one can be in several sites. */
export function adCard(ad, { filters, news }) {
  const { button, problem } = followButton(ad, { tab: view.kind, known: isFollowed(ad), className: "buy" });
  const canFollow = !!siteFor(ad.url).group; // Chrome only lets us read the sites in the list
  const area = areaPrice(ad, filters);
  return el("article", { className: "ad" },
    photoBox(ad.photos, view.kind, ad.url),
    ad.urls.some((url) => news.has(adId(url))) && el("span", { className: "level down badge", textContent: t("isNews") }),
    el("div", { className: "ad-body" },
      el("p", {}, el("span", { className: "price", textContent: adPrice(ad) }), area && el("span", { className: "small muted", textContent: ` ${area}` })),
      el("p", { className: "title" }, link(ad.url, ad.title)),
      el("p", { className: "small", textContent: factsOf(ad) }),
      ad.place && note(ad.place, "muted one", { title: ad.place }),
      problem),
    el("div", { className: "ad-foot" },
      el("p", { className: "small muted" }, ...ad.urls.flatMap((url, i) => {
        const { name } = siteFor(url);
        return i ? [" · ", link(url, name)] : [name];
      })),
      canFollow && button));
}

/** What is shown while the sites answer. */
export const waitingCards = () =>
  el("div", { className: "ads", "aria-hidden": "true" }, ...Array.from({ length: 6 }, () =>
    el("div", { className: "ad waiting" }, el("span", { className: "photo" }), el("span", { className: "ad-body" }))));
