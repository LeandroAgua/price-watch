import { AppError } from "../errors.js";

// The offline mode: while it is on, nothing is asked to the internet. background.js
// keeps this true to what is saved, and every request goes through checkOnline.

let offline = false;

export const setOffline = (on) => (offline = !!on);
export const isOffline = () => offline;

export function checkOnline() {
  if (offline) throw new AppError("errOffline");
}
