// What this Chrome keeps for the extension.

export const load = async (key, fallback) => (await chrome.storage.local.get(key))[key] ?? fallback;
export const save = (values) => chrome.storage.local.set(values);

// Answers worth keeping for a while. Chrome clears a stopped script's memory, but not this.
export const remember = (key, value, time) => chrome.storage.session.set({ [key]: { value, until: Date.now() + time } });

export async function remembered(key) {
  const found = (await chrome.storage.session.get(key))[key];
  return found?.until > Date.now() ? found.value : null;
}
