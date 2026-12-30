import { load } from "../lib/storage.js";
import { call } from "./call.js";
import { $ } from "./dom.js";

// The switch of the offline mode, in the popup and in the settings.

export const showOffline = async () => ($("offline").checked = await load("offline", false));

/** `done` is what to do after a change. */
export function listenOffline(done = () => {}) {
  $("offline").onchange = async () => {
    $("offline").disabled = true;
    await call("saveOffline", { on: $("offline").checked }).then(done, showOffline);
    $("offline").disabled = false;
  };
}
