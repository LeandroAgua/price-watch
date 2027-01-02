import { placeCode, placeOptions } from "../lib/flights/places.js";
import { daysLeft, FREE_CHECKS, SIGN_UP } from "../lib/flights/service.js";
import { isOver, lastDay } from "../lib/flights/trip.js";
import { peopleText, timeText } from "../lib/flights/words.js";
import { intervalText, numberText } from "../lib/format.js";
import { t } from "../lib/i18n.js";
import { everyFor, minutesFor } from "../lib/paces.js";
import { isoDay } from "../lib/time.js";
import { act, call } from "../ui/call.js";
import { $, cross, el, option, showText } from "../ui/dom.js";
import { dateFinder, flightOptions } from "../ui/flights.js";
import { trackForm } from "../ui/follow.js";
import { openDetail } from "./detail/detail.js";
import { openSettings } from "./settings/settings.js";

// The form for flights, and the free checks you have left.

const MOST_PEOPLE = 9;
const PLACES = ["flight-from", "flight-to"];
const DAYS = ["flight-departure", "flight-back"];
const HOURS = { "flight-leaves": "flightLeavesWhen", "flight-returns": "flightReturnsWhen" };
const TIME_NAMES = { "": "anyTime", morning: "morning", afternoon: "afternoon", evening: "evening" };
const status = (text, isError) => showText($("flight-message"), text, isError);

// ---------- what does not change with each search ----------

function fillForm() {
  $("flight-signup").href = SIGN_UP;
  $("places").replaceChildren(...placeOptions().map((value) => el("option", { value })));
  for (const id of PLACES) $(id).placeholder = t("flightPlace");
  for (const id of DAYS) Object.assign($(id), { min: isoDay(new Date()), max: lastDay() });
  for (const name of ["title", "aria-label"]) $("flight-swap").setAttribute(name, t("swap"));
  for (const [id, label] of Object.entries(HOURS)) {
    const time = $(id).value; // drawn again when the language changes
    $(id).replaceChildren(...Object.entries(TIME_NAMES).map(([value, text]) => option(value, t(text))));
    $(id).value = time;
    $(id).setAttribute("aria-label", t(label));
    $(id).title = t("timesAbout");
  }
  const people = $("flight-adults").value || "1";
  $("flight-adults").replaceChildren(...Array.from({ length: MOST_PEOPLE }, (_, i) => option(i + 1, peopleText(i + 1))));
  $("flight-adults").value = people;
  $("flight-adults").setAttribute("aria-label", t("flightAdults"));
}

/** The parts about flights, here and in the settings. */
export async function renderFlights() {
  const { settings = {}, flightChecks: used = 0, watches = {} } = await chrome.storage.local.get(["settings", "flightChecks", "watches"]);
  const connected = !!settings.flightKey;
  $("flight-setup").hidden = connected;
  $("flight").hidden = $("flight-settings").hidden = !connected;
  fillForm();

  const [every, soon] = ["flights", "flightsSoon"].map((type) => everyFor(type, settings));
  const paces = Object.values(watches).filter((w) => w.kind === "flight" && !isOver(w)).map((w) => minutesFor(w, settings));
  const n = paces.length;
  const time = timeText(daysLeft(n ? paces : [every], used));
  const left = used >= FREE_CHECKS ? t("flightNoneLeft") : t(n > 1 ? "flightLasts" : "flightLastsOne", { n, time });
  // The free checks are only worth a sentence here when few are left. The settings always show them.
  $("flight-pace").textContent = [intervalText(every), soon !== every && t("flightSoonPace", { every: intervalText(soon).toLowerCase() }), used >= FREE_CHECKS * 0.9 && left].filter(Boolean).join(" · ");
  $("flight-left").textContent = `${t("flightUsed", { n: used, total: numberText(FREE_CHECKS) })} ${left}`;
}

$("flight-setup").onsubmit = (event) => {
  event.preventDefault();
  act($("flight-connect"), $("flight-message"), async () => {
    await call("connectFlights", { key: $("flight-key").value });
    $("flight-key").value = "";
    await renderFlights();
    $("flight-from").focus();
  }, t("flightConnected"));
};
$("flight-change").onclick = () => openSettings("paces");
$("flight-disconnect").onclick = () => act($("flight-disconnect"), $("flight-status"), async () => {
  await call("disconnectFlights");
  await renderFlights();
});

// ---------- the form ----------

/** One way hides the return date, and keeps it in case you change your mind. */
function setOneWay(on) {
  $("trip").classList.toggle("one-way", on);
  $("one-way").setAttribute("aria-pressed", on);
  $("round-trip").setAttribute("aria-pressed", !on);
  $("flight-back").required = !on;
  $("flight-back").disabled = on;
}
setOneWay(false);
$("one-way").onclick = () => setOneWay(true);
$("round-trip").onclick = () => setOneWay(false);
$("flight-swap").onclick = () => {
  [$("flight-from").value, $("flight-to").value] = [$("flight-to").value, $("flight-from").value];
};

// The calendar opens from anywhere in the field, not only from its small icon.
for (const id of DAYS) $(id).onclick = () => $(id).showPicker();
$("flight-departure").onchange = () => ($("flight-back").min = $("flight-departure").value || isoDay(new Date()));

$("flight").onsubmit = (event) => {
  event.preventDefault();
  const code = (id) => {
    const found = placeCode($(id).value);
    if (!found) $(id).focus();
    return found;
  };
  const to = code("flight-to");
  const from = code("flight-from"); // the last one, so the keyboard goes to the first that is wrong
  if (!from || !to) return status(t("errPlace"), true);
  askPrice({
    to, from, departure: $("flight-departure").value, back: $("flight-back").disabled ? "" : $("flight-back").value,
    adults: Number($("flight-adults").value), direct: $("flight-direct").checked,
    leaves: $("flight-leaves").value, returns: $("flight-returns").value,
  });
};

/** Puts a flight in the form and gets its price. */
export function searchFlight(flight) {
  const place = (code) => placeOptions().find((one) => one.endsWith(`(${code})`)) ?? code;
  $("detail").close();
  $("flight-from").value = place(flight.from);
  $("flight-to").value = place(flight.to);
  $("flight-departure").value = flight.departure;
  $("flight-back").min = flight.departure;
  if (flight.back) $("flight-back").value = flight.back;
  setOneWay(!flight.back);
  $("flight-adults").value = flight.adults;
  $("flight-direct").checked = flight.direct;
  $("flight-leaves").value = flight.leaves ?? "";
  $("flight-returns").value = flight.returns ?? "";
  $("flight-side").scrollIntoView({ block: "start" });
  askPrice(flight);
}

async function askPrice(flight) {
  $("flight-search").disabled = true;
  status(t("flightSearching"));
  try {
    const answer = await call("preview", { flight });
    if (answer.existing) {
      status(t("alreadyTracked"));
      return openDetail(answer.existing.id);
    }
    showPrice(flight, answer);
    status("");
  } catch (error) {
    status(error.message, true);
  } finally {
    $("flight-search").disabled = false;
  }
}

/** Prices you asked for stay here until you follow them or put them away, so you can compare several flights. */
function showPrice(flight, { reading, url, site }) {
  const { fare, price, currency } = reading;
  const n = fare.options.length;
  for (const node of $("flight-results").children) if (node.dataset.url === url) node.remove();
  // Only the newest starts open, so several flights still fit one above the other.
  for (const open of $("flight-results").querySelectorAll("details[open]")) open.open = false;
  const done = () => {
    node.remove();
    status(t("followed"));
  };
  const node = el("div", { className: "result", "data-url": url },
    trackForm({ url, flight, reading, site, status, done }),
    el("details", { open: true },
      el("summary", { textContent: t(n > 1 ? "seeOptions" : "seeOption", { n }) }),
      flightOptions(url, fare, currency, { first: 3, shown: new Map(), url, flight })),
    dateFinder(flight, price, searchFlight),
    cross(t("close"), () => node.remove()));
  $("flight-results").prepend(node);
}
