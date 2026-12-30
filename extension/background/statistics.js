import { siteFor } from "../lib/sites.js";
import { count, dayKey, isDayKey, newDay, oldDays } from "../lib/stats.js";
import { load, save } from "../lib/storage.js";
import { sleep } from "../lib/time.js";
import { listenToRequests } from "../lib/web/meter.js";

// Writes down every request, for the Statistics tab.

const WAIT = 1500; // requests come in groups, so they are written together a moment later
let ended = [];
let writing = null;
let queue = chrome.storage.session.set({ asking: [] }); // Chrome stopped us before: nothing is being asked now

const allKeys = async () => Object.keys(await chrome.storage.local.get(null));

async function write() {
  const list = ended;
  ended = [];
  const days = {};
  let isNew = false;
  for (const request of list) {
    const key = dayKey(request.at);
    days[key] ??= (await load(key, null)) ?? ((isNew = true), newDay());
    count(days[key], { ...request, host: siteFor(`https://${request.host}/`).domain });
  }
  await save(days);
  if (isNew) await chrome.storage.local.remove(oldDays(await allKeys(), Date.now()));
}

listenToRequests((asking, done) => {
  chrome.storage.session.set({ asking });
  if (!done) return;
  ended.push(done);
  writing ??= sleep(WAIT).then(() => {
    writing = null;
    queue = queue.then(write).catch(() => {});
  });
});

/** Forgets the numbers of the Statistics tab. */
export async function clearStats() {
  ended = [];
  await queue;
  await chrome.storage.local.remove((await allKeys()).filter(isDayKey));
}
