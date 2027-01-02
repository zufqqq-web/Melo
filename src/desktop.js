import { language } from "./i18n.js";
import { Channel, convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { parseLrc } from "./music";

export const desktop = typeof window !== "undefined" && isTauri();
export const windowsDesktop = desktop && /Windows/i.test(navigator.userAgent);
export const updateMelo = (file, automatic = false) =>
  invoke("update_melo", { file, automatic, language: language() });
export const isDiskFile = (file) =>
  desktop && file && !(file instanceof Blob) && typeof file.path === "string";
export function mediaUrl(file) {
  return isDiskFile(file)
    ? convertFileSrc(file.path)
    : URL.createObjectURL(file);
}
export function releaseUrl(url) {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
}
export const restoreSources = () =>
  desktop ? invoke("restore_sources") : Promise.resolve([]);
export function forgetAudio(file) {
  if (isDiskFile(file)) return invoke("forget_audio", { path: file.path });
  return Promise.resolve();
}

export async function importNative(source, receive) {
  const batches = new Channel();
  // Large IPC batches may arrive after the command's return value.
  let finish;
  const delivered = new Promise((resolve) => {
    finish = resolve;
  });
  batches.onmessage = ({ tracks, done, total }) => {
    receive(
      tracks.map((t) => ({
        ...t,
        id: "disk:" + t.file.path,
        lrc: t.lrc && parseLrc(t.lrc).length ? t.lrc : null,
      })),
      done,
      total,
    );
    if (done === total) finish();
  };
  const summary = await invoke("import_audio", {
    source,
    batches,
    language: language(),
  });
  if (summary.total) await delivered;
  return summary;
}

export async function saveArchive(url, filename, extension = "zip") {
  const { save } = await import("@tauri-apps/plugin-dialog");
  const path = await save({
    defaultPath: filename,
    filters: [
      { name: "Melo " + extension.toUpperCase(), extensions: [extension] },
    ],
  });
  if (!path) return false;
  const { writeFile } = await import("@tauri-apps/plugin-fs");
  const response = await fetch(url);
  await writeFile(path, response.body);
  return true;
}
export const loadPreferences = () =>
  desktop ? invoke("load_preferences") : Promise.resolve(null);
export const savePreferences = (settings, flush = false) =>
  invoke("save_preferences", { settings, flush });
