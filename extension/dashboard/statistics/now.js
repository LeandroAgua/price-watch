import { dateTime, soon } from "../../lib/format.js";
import { t } from "../../lib/i18n.js";
import { isPaused, pausesOf } from "../../lib/pauses.js";
import { siteFor } from "../../lib/sites.js";
import { el, note } from "../../ui/dom.js";
import { siteName, useOf } from "./parts.js";

const STUCK = 90_000; // a request never takes this long: Chrome stopped it

const requestLine = ({ host, why }) =>
  el("p", {}, el("strong", { textContent: siteName(host) }), el("span", { className: "muted", textContent: ` · ${useOf(why)}` }));

function idleLine(watches, paused, offline) {
  if (offline) return el("p", { textContent: t("offlineNow") });
  const next = Math.min(...watches.filter((w) => !siteFor(w.url).visitOnly && !isPaused(paused, w.url)).map((w) => w.nextCheck));
  const textContent = [t("statsIdle"), Number.isFinite(next) && t("statsNext", { when: soon(next) })].filter(Boolean).join(" ");
  return el("p", { textContent });
}

/** What is being asked now, what comes next and the sites that are paused. */
export function nowBlock({ watches = {}, paused = {}, offline }, { asking = [], checks }) {
  const active = asking.filter((request) => Date.now() - request.at < STUCK);
  const waiting = checks?.left.length ?? 0;
  const { checking, finding } = pausesOf(paused, Date.now());
  const names = (list) => list.map(({ domain, until }) => `${siteName(domain)} (${t("statsUntil", { when: dateTime(until) })})`).join(", ");
  return [
    ...(active.length ? active.map(requestLine) : [idleLine(Object.values(watches), paused, offline)]),
    waiting > 0 && note(t("statsWaiting", { n: waiting })),
    checking.length > 0 && note(t("statsPaused", { sites: names(checking) }), "error"),
    finding.length > 0 && note(t("statsPausedFind", { sites: names(finding) })),
  ];
}
