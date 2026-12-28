import { createStore, get, set, del } from "idb-keyval";
import { desktop, loadPreferences, savePreferences } from "./desktop";
import { restoreProfile } from "./recovery";
const journal = "melo.restore.pending";
const library = createStore("keyval-store", "keyval");
async function apply({ values, settings }) {
  for (const [key, value] of values) {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  }
  if (desktop && settings) await savePreferences(settings, true);
}
// A crash before the library transaction finishes leaves the old profile in the journal.
export async function recover() {
  const before = await get(journal);
  if (before) {
    await apply(before);
    await del(journal);
  }
  sessionStorage.removeItem("melo.restoring");
}
export function restoreBackup(copy, current) {
  return restoreProfile(copy, {
    read: (key) => localStorage.getItem(key),
    settings: async () => (await loadPreferences()) ?? current,
    prepare: (before) => set(journal, before),
    apply,
    clear: () => del(journal),
    commit: (tracks) =>
      library(
        "readwrite",
        (store) =>
          new Promise((resolve, reject) => {
            const tx = store.transaction;
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error);
            try {
              for (const t of tracks) store.put(t, t.id);
              store.delete(journal);
            } catch (error) {
              tx.abort();
              reject(error);
            }
          }),
      ),
  });
}
