import { checkOnline } from "./online.js";

// Counts what the extension asks the internet: which site, what for, how long and how much.
// background/statistics.js keeps the result. Nothing leaves this Chrome.

const active = new Set();
let listen = () => {};
let since = 0; // the last time we counted the time at work
let worked = 0;

/** `onChange(asking, done)`: what is being asked now, and the request that just ended, if any. */
export const listenToRequests = (onChange) => (listen = onChange);

/** Two requests at the same time are the same minute of work, so it is counted once. */
function countWork(now) {
  if (active.size) worked += now - since;
  since = now;
}

/** Call it before a request: in offline mode it stops it. It returns what to call at the end, with the status (0 when there was no answer) and the text. */
export function startRequest(url, why) {
  checkOnline();
  const { hostname } = new URL(url);
  const at = Date.now();
  const request = { host: hostname.replace(/^www\./, ""), why, at };
  countWork(at);
  active.add(request);
  listen([...active]);
  return (status = 0, text = "") => {
    if (!active.has(request)) return;
    const now = Date.now();
    countWork(now);
    active.delete(request);
    const done = { ...request, status, ms: now - at, bytes: new Blob([text]).size, worked };
    worked = 0;
    listen([...active], done);
  };
}
