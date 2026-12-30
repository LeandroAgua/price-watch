import { adId } from "../../lib/search/ads.js";
import { $, keepFocus } from "../../ui/dom.js";
import { drawForm, readForm } from "./form.js";
import { drawResults, run } from "./results.js";
import { drawSaved } from "./saved.js";
import { message, view } from "./view.js";

// The search for homes and cars: its form, its results and the saved ones.

$("search-form").onsubmit = (event) => {
  event.preventDefault();
  try {
    run(readForm(view.kind));
  } catch (error) {
    message(error.message, true);
  }
};

/** Shows the search of a tab: "homes", "cars", or nothing. */
export function open(kind) {
  view.kind = kind;
  message("");
  $("saved-section").hidden = true;
  if (!kind) return;
  drawForm();
  drawResults();
  drawSaved();
}

/** What is saved or followed changed. */
export function update(searches, pages) {
  view.searches = searches;
  view.following = new Set(pages.map((page) => adId(page.url)));
  if (!view.kind) return;
  drawSaved();
  keepFocus($("search-results"), drawResults);
}
