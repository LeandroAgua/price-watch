// Replacing the files is not enough: Chrome keeps running the old background program
// until the extension is reloaded, and that one does not know what is new.

/** Whether the files in the folder are from another version than the one running. */
export async function isOutdated() {
  try {
    const response = await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" });
    return (await response.json()).version !== chrome.runtime.getManifest().version;
  } catch {
    return false;
  }
}

/** Starts the new version, which opens the dashboard again (see background.js). */
export async function startNewVersion() {
  await chrome.storage.local.set({ reopen: true });
  chrome.runtime.reload();
}
