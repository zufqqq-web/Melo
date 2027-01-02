import { tr } from "./i18n.js";
import { mergeBatch } from "./libraryState.js";

export async function scanLibrary(
  source,
  tracks,
  store,
  setProgress,
  importNative,
) {
  const existing = new Map(tracks.map((t) => [t.id, t]));
  const startOrder = Date.now();
  let count = 0;
  const pending = [];
  setProgress(
    source === "refresh" ? tr("Обновляем папки…") : tr("Выберите музыку…"),
  );
  const summary = await importNative(source, (batch, done, total) => {
    setProgress(tr("Чтение треков · ") + done + " / " + total);
    const added = batch.map((item) => {
      const old = existing.get(item.id);
      if (old)
        return {
          ...old,
          file: item.file,
          replayGain: item.replayGain,
          quality: item.quality,
          duration: item.duration || old.duration,
          ...(!old.edited
            ? {
                title: item.title,
                artist: item.artist,
                album: item.album,
                cover: item.cover,
                lrc: item.lrc || old.lrc,
              }
            : {}),
        };
      return { ...item, order: startOrder + count++ };
    });
    pending.push(...added);
  });
  // Rust persists file grants before importNative resolves.

  const [first] = await store.commit((current) =>
    mergeBatch(current, pending, existing),
  );
  return { first, summary, count };
}
