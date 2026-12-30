import { AppError, BlockedError, storeError } from "../lib/errors.js";
import { isPaused } from "../lib/pauses.js";
import { siteFor } from "../lib/sites.js";
import { getPage } from "../lib/web/fetcher.js";
import { pauseSite, politely } from "./pace.js";

/** One page of results of a site. `read` takes the ads out of it. It never fails: `state` and `error` say how it went. */
export async function askSite(domain, url, paused, why, read) {
  const { name } = siteFor(url);
  const failed = (error) => ({ domain, name, url, state: "failed", error: storeError(error) });
  if (isPaused(paused, url)) return failed(new AppError("errPaused", { site: name }));
  try {
    await politely(domain);
    return { domain, name, url, state: "ok", ...read(await getPage(url, why)) };
  } catch (error) {
    if (error instanceof BlockedError) await pauseSite(domain);
    return failed(error instanceof AppError ? error : new AppError("errSearchPage", { site: name }));
  }
}
