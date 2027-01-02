import { AppError } from "../errors.js";

// The offline mode: while it is on, nothing is asked to the internet. background.js
// keeps this true to what is saved, and every request goes through checkOnline.
// Without internet it is the same: no site failed, so nothing is tried until it is back.

let offline = false;

export const setOffline = (on) => (offline = !!on);
const hasInternet = () => globalThis.navigator?.onLine !== false;
export const isOffline = () => offline || !hasInternet();

export function checkOnline() {
  if (offline) throw new AppError("errOffline");
  if (!hasInternet()) throw new AppError("errNoInternet");
}
