import { errorText } from "../lib/errors.js";
import { itemKey, offersOf, pageOf } from "../lib/items.js";
import { usedAds } from "../lib/secondhand/matches.js";
import { USED_SITES } from "../lib/secondhand/sites.js";
import { usedSearch } from "../lib/secondhand/wanted.js";
import { load, remember, remembered } from "../lib/storage.js";
import { MINUTE } from "../lib/time.js";
import { isOffline } from "../lib/web/online.js";
import { askSite } from "./ask-site.js";

const KEPT = 180 * MINUTE;
const KEPT_WHEN_FAILED = 10 * MINUTE; // less, but the site that answered is not asked at every opening

/** Second-hand ads of an item, to look at. They are not kept with it. Null when it makes no sense to look for any. */
export async function secondHand({ id }) {
  const watches = await load("watches", {});
  if (watches[id]?.kind !== "product" || watches[id].currency !== "EUR") return null; // these sites have their prices in euros
  const wanted = usedSearch(offersOf(watches, itemKey(watches[id])).map(pageOf));
  if (!wanted) return null;
  const key = "used:" + JSON.stringify(wanted);
  const kept = await remembered(key);
  if (kept) return kept;
  if (isOffline()) return null;
  const paused = await load("paused", {});
  const answers = await Promise.all(USED_SITES.map(({ domain, url, read }) => askSite(domain, url(wanted.query), paused, "used", (html) => ({ ads: read(html) }))));
  const found = {
    ads: usedAds(answers.map((a) => a.ads ?? []), wanted),
    sites: answers.map(({ name, url, error }) => ({ name, url, error: errorText(error) })),
  };
  const answered = answers.filter((a) => a.state === "ok").length;
  if (answered) await remember(key, found, answered === answers.length ? KEPT : KEPT_WHEN_FAILED);
  return found;
}
