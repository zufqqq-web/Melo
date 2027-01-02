import { tr, CollectionError } from "./i18n.js";
import { mediaUrl, isDiskFile } from "./desktop";
import initSqlJs from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import {
  ZipReader,
  ZipWriter,
  BlobReader,
  BlobWriter,
  Reader,
} from "@zip.js/zip.js";

// zip.js pulls bounded ranges from Tauri instead of materializing a local audio file.
class AssetReader extends Reader {
  constructor(file) {
    super(file);
    this.size = file.size;
    this.url = mediaUrl(file);
  }
  async readUint8Array(offset, length) {
    const bytes = new Uint8Array(length);
    for (let cursor = 0; cursor < length;) {
      const start = offset + cursor,
        end = Math.min(offset + length, start + 512 * 1024) - 1;
      const r = await fetch(this.url, {
        headers: { Range: "bytes=" + start + "-" + end },
      });
      if (r.status !== 206)
        throw new CollectionError(tr("Ошибка чтения файла с диска"));
      const part = new Uint8Array(await r.arrayBuffer());
      if (part.length !== end - start + 1)
        throw new CollectionError(tr("Файл изменился во время экспорта"));
      bytes.set(part, cursor);
      cursor += part.length;
    }
    return bytes;
  }
}
const archiveReader = (file) =>
  isDiskFile(file) ? new AssetReader(file) : new BlobReader(file);
const sqlite = () => initSqlJs({ locateFile: () => wasm });
const MB = 1024 * 1024;
const schema =
  "CREATE TABLE tracks (position INTEGER PRIMARY KEY, uid TEXT UNIQUE, title TEXT, artist TEXT, album TEXT, duration REAL, audio TEXT, mime TEXT, bytes INTEGER, cover TEXT, favorite INTEGER, offset_ms INTEGER, reading_mode TEXT, lrc TEXT, lyrics TEXT)";
const images = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/bmp": "bmp",
};
function check(ok, message = tr("Неверный формат коллекции Melo")) {
  if (!ok) throw new CollectionError(message);
}
function safeName(s) {
  return s.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 90);
}
async function uid(t) {
  if (t.id.startsWith("melo:") && /^melo:[a-f0-9]{64}$/.test(t.id))
    return t.id.slice(5);
  const bytes = new TextEncoder().encode(t.id);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

export async function exportCollection(tracks, offsets, progress) {
  const SQL = await sqlite();
  const db = new SQL.Database();
  const zip = new ZipWriter(new BlobWriter("application/zip"), { level: 0 });
  check(
    tracks.length > 0 && tracks.length <= 10000,
    tr("Выберите от 1 до 10 000 треков"),
  );
  try {
    db.run(schema);
    db.run("PRAGMA user_version=1; BEGIN");
    for (const [i, t] of tracks.entries()) {
      progress(i + 1, tracks.length);
      const n = String(i + 1).padStart(4, "0");
      const audio =
        "Music/" +
        n +
        " " +
        safeName(t.title) +
        (t.file.name.match(/\.[a-z0-9]{1,8}$/i)?.[0] || ".audio");
      const ext =
        images[t.cover?.type?.toLowerCase().replace("image/jpg", "image/jpeg")];
      const cover = ext ? "Covers/" + n + "." + ext : null;
      if (t.cover)
        check(
          cover && t.cover.size <= 32 * MB,
          tr("Недопустимая обложка · ") + t.title,
        );
      await zip.add(audio, archiveReader(t.file));
      if (cover) await zip.add(cover, archiveReader(t.cover));
      // Optional sidecars keep the v1 SQLite layout readable by older players.
      if (t.translation)
        await zip.add(
          "Translations/" + n + ".txt",
          archiveReader(new Blob([t.translation])),
        );
      if (t.motionCover) {
        check(
          ["video/mp4", "video/webm"].includes(t.motionCover.type) &&
            t.motionCover.size <= 32 * MB,
        );
        await zip.add(
          "Motion/" + n + "." + t.motionCover.type.slice(6),
          archiveReader(t.motionCover),
        );
      }
      db.run("INSERT INTO tracks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", [
        i,
        await uid(t),
        t.title,
        t.artist || "",
        t.album || "",
        t.duration || 0,
        audio,
        t.file.type,
        t.file.size,
        cover,
        Number(!!t.favorite),
        offsets[t.id] ?? t.offsetMs ?? 0,
        t.readingMode || "auto",
        t.lrc || null,
        JSON.stringify(t.selectedLyrics || null),
      ]);
    }
    db.run("COMMIT");
    const data = db.export();
    check(
      data.length <= 64 * MB,
      tr("База больше 64 МБ. Выберите меньше треков."),
    );
    await zip.add("melo.sqlite", new BlobReader(new Blob([data])));
    return await zip.close();
  } finally {
    db.close();
  }
}

function readLyrics(raw) {
  const value = JSON.parse(raw);
  if (!value) return null;
  if (value.plain) check(typeof value.plain === "string");
  else {
    check(Array.isArray(value.lines) && value.lines.length > 0);
    for (const line of value.lines) {
      check(typeof line.text === "string" && Number.isFinite(line.time));
      if (line.words != null)
        check(
          Array.isArray(line.words) &&
            line.words.every(
              (w) =>
                typeof w.text === "string" &&
                Number.isFinite(w.time) &&
                (w.end == null || Number.isFinite(w.end)),
            ),
        );
    }
  }
  return value;
}

function readRows(SQL, bytes) {
  const db = new SQL.Database(bytes);
  try {
    db.run("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON");
    check(
      db.exec("PRAGMA user_version")[0]?.values[0][0] === 1,
      tr("Версия базы Melo не поддерживается"),
    );
    check(
      db.exec(
        "SELECT sql FROM sqlite_schema WHERE type='table' AND name='tracks'",
      )[0]?.values[0][0] === schema,
    );
    const rows = [];
    const stmt = db.prepare(
      "SELECT * FROM tracks ORDER BY position LIMIT 10001",
    );
    while (stmt.step()) {
      const r = stmt.getAsObject();
      check(
        rows.length < 10000 &&
          r.position === rows.length &&
          /^[a-f0-9]{64}$/.test(r.uid),
      );
      check(
        [r.title, r.artist, r.album, r.mime, r.audio].every(
          (s) => typeof s === "string",
        ),
      );
      check(
        /^Music\/[^/\\]+$/.test(r.audio) &&
          r.bytes > 0 &&
          Number.isFinite(r.duration),
      );
      check(
        !r.cover ||
          /^Covers\/[0-9]+\.(jpg|png|webp|gif|avif|bmp)$/.test(r.cover),
      );
      check(Number.isFinite(r.offset_ms) && Math.abs(r.offset_ms) <= 10000);
      check(
        ["auto", "ja", "off"].includes(r.reading_mode) &&
          (!r.lrc || typeof r.lrc === "string"),
      );
      rows.push({ ...r, selected: readLyrics(r.lyrics) });
    }
    stmt.free();
    check(rows.length, tr("Коллекция пуста"));
    return rows;
  } finally {
    db.close();
  }
}

export async function openCollection(files, existing) {
  const zip =
    files.length === 1 && /\.zip$/i.test(files[0].name)
      ? new ZipReader(new BlobReader(files[0]))
      : null;
  try {
    const entries = new Map();
    function register(path, size, read) {
      check(!entries.has(path) && !path.split("/").includes(".."));
      entries.set(path, { size, read });
    }
    if (zip) {
      for await (const e of zip.getEntriesGenerator()) {
        if (e.directory) continue;
        check(
          entries.size < 40001 &&
            !e.encrypted &&
            e.uncompressedSize <= Math.max(MB, e.compressedSize * 200),
        );
        register(e.filename, e.uncompressedSize, () =>
          e.getData(new BlobWriter(), {
            checkSignature: true,
            checkOverlappingEntry: true,
          }),
        );
      }
    } else
      for (const f of files)
        register(f.webkitRelativePath || f.name, f.size, () => f);
    const databases = [...entries.keys()].filter((path) =>
      /(^|\/)melo\.sqlite$/i.test(path),
    );
    check(
      databases.length === 1,
      tr("Выберите ZIP или папку с одной базой melo.sqlite"),
    );
    const dbPath = databases[0],
      root = dbPath.slice(0, -11);
    const dbFile = entries.get(dbPath);
    check(dbFile.size <= 64 * MB, tr("База Melo больше 64 МБ"));
    const SQL = await sqlite();
    const rows = readRows(
      SQL,
      new Uint8Array(await (await dbFile.read()).arrayBuffer()),
    );
    const known = new Map(
      await Promise.all(existing.map(async (t) => [await uid(t), t])),
    );
    const fresh = rows.filter((r) => !known.has(r.uid));
    const used = new Set();
    for (const r of rows) {
      check(
        !used.has(r.audio) && entries.get(root + r.audio)?.size === r.bytes,
        tr("Отсутствует или изменён файл · ") + r.title,
      );
      used.add(r.audio);
      if (r.cover) {
        check(
          !used.has(r.cover) && entries.get(root + r.cover)?.size <= 32 * MB,
          tr("Проверьте обложку · ") + r.title,
        );
        used.add(r.cover);
      }
    }
    return {
      rows: fresh,
      allRows: rows,
      skipped: rows.length - fresh.length,
      close: () => zip?.close(),
      async unpack(progress, replace = false) {
        const selected = replace ? rows : fresh;
        const tracks = [];
        const order = Math.max(Date.now(), ...existing.map((t) => t.order + 1));
        for (const [i, r] of selected.entries()) {
          progress(i + 1, selected.length);
          const current = known.get(r.uid);
          const data =
            current?.file ?? (await entries.get(root + r.audio).read());
          check(
            data.size === r.bytes,
            tr("Размер аудио не совпадает · ") + r.title,
          );
          const file =
            current?.file ??
            new File([data], r.audio.slice(6), {
              type: /^audio\/[a-z0-9+.\-]+$/i.test(r.mime) ? r.mime : "",
            });
          let cover;
          if (r.cover) {
            const type = Object.keys(images).find((key) =>
              r.cover.endsWith("." + images[key]),
            );
            cover = new Blob([await entries.get(root + r.cover).read()], {
              type,
            });
          }
          const n = String(r.position + 1).padStart(4, "0");
          const translation = entries.get(root + "Translations/" + n + ".txt");
          if (translation) check(translation.size <= 4 * MB);
          let motionCover;
          for (const ext of ["mp4", "webm"]) {
            const entry = entries.get(root + "Motion/" + n + "." + ext);
            if (!entry) continue;
            check(!motionCover && entry.size <= 32 * MB);
            motionCover = new Blob([await entry.read()], {
              type: "video/" + ext,
            });
          }
          tracks.push({
            motionCover,
            translation: translation
              ? await (await translation.read()).text()
              : "",
            visual: current?.visual,
            id: current?.id ?? "melo:" + r.uid,
            order: current?.order ?? order + i,
            edited: true,
            file,
            cover,
            title: r.title,
            artist: r.artist,
            album: r.album,
            duration: r.duration,
            favorite: !!r.favorite,
            offsetMs: r.offset_ms,
            readingMode: r.reading_mode,
            lrc: r.lrc,
            selectedLyrics: r.selected,
          });
        }
        return tracks;
      },
    };
  } catch (err) {
    await zip?.close();
    throw err;
  }
}
