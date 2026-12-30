import { load, save } from "../lib/storage.js";

// All writes go through one queue, so two checks can never overwrite each other.
// Never call one of these from inside another: it would wait for itself.

let queue = Promise.resolve();

export function exclusive(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

/** Changes one thing that is kept. `edit` changes it in place, or returns the new one. */
export const change = (key, edit) =>
  exclusive(async () => {
    const value = await load(key, {});
    await save({ [key]: (await edit(value)) ?? value });
  });
