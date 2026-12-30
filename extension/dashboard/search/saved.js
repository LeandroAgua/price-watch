import { errorText } from "../../lib/errors.js";
import { t } from "../../lib/i18n.js";
import { cleanFilters } from "../../lib/search/filters.js";
import { nameOf } from "../../lib/search/words.js";
import { call } from "../../ui/call.js";
import { $, cross, el, redraw } from "../../ui/dom.js";
import { shortList } from "../../ui/lists.js";
import { checked } from "../../ui/tags.js";
import { drawForm } from "./form.js";
import { run } from "./results.js";
import { message, view } from "./view.js";

// The searches you saved. Those with news come first.

const FEW_SAVED = 3;
const shown = new Map(); // how far the list was opened

function savedRow({ id, filters, news, error, lastChecked }) {
  const name = nameOf(filters);
  const repeat = async () => {
    drawForm(filters);
    if (await run(cleanFilters(filters), news)) call("seenSearch", { id }).catch(() => {});
  };
  const remove = () => call("removeSearch", { id }).catch((problem) => message(problem.message, true));
  return el("div", { className: "card-row" },
    el("button", { type: "button", className: "card", "data-key": "saved:" + id, onclick: repeat },
      el("span", { className: "card-main" },
        el("span", { className: "title", textContent: name }),
        el("span", { className: "small muted" }, error && el("span", { className: "error", textContent: `! ${errorText(error)} ` }), checked(lastChecked))),
      news.length > 0 && el("span", { className: "level down", textContent: t(news.length === 1 ? "newsCountOne" : "newsCount", { n: news.length }) })),
    cross(t("remove"), remove, "unsave:" + id, t("removeSearch", { name })));
}

export function drawSaved() {
  const mine = Object.values(view.searches).filter((s) => s.filters.kind === view.kind);
  mine.sort((a, b) => b.news.length - a.news.length || b.createdAt - a.createdAt);
  $("saved-section").hidden = !mine.length;
  redraw($("saved-searches"), shortList("saved:" + view.kind, mine, savedRow, { first: FEW_SAVED, shown, className: "stack tight compact" }));
}
