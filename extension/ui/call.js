import { t } from "../lib/i18n.js";
import { showText } from "./dom.js";
import { isOutdated } from "./version.js";

/** Asks the background program for something: one of the names in background/handlers.js. */
export async function call(type, data = {}) {
  const reply = await chrome.runtime.sendMessage({ type, ...data });
  if (!reply) throw new Error(t((await isOutdated()) ? "errOutdated" : "errNoAnswer"));
  if (reply.error) throw new Error(reply.error);
  return reply.data;
}

/** Runs an action from a button and shows the result next to it. `done` is the text, or a function that gives it. */
export async function act(button, output, action, done = "") {
  button.disabled = true;
  showText(output, t("working"));
  try {
    await action();
    showText(output, typeof done === "function" ? done() : done);
  } catch (error) {
    showText(output, error.message, true);
  } finally {
    button.disabled = false;
  }
}
