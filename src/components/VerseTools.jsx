import React, { useState } from "react";
import { tr } from "../i18n";
import { parseLrc } from "../music";
import { duet } from "../verses";
import { exportFile } from "../exportFile";
import { fonts } from "../paletteStudio";

async function quote(text, track) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  const style = getComputedStyle(document.querySelector(".shell"));
  const g = ctx.createLinearGradient(0, 0, 1080, 1350);
  g.addColorStop(0, style.getPropertyValue("--accent").trim() || "#b598ed");
  g.addColorStop(1, "#161420");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = "#100b1c88";
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 42px Segoe UI";
  ctx.fillText("Melo", 85, 120);
  ctx.font = "bold 176px Georgia";
  ctx.fillText("“", 76, 352);
  for (let size = 78; size >= 26; size -= 4) {
    ctx.font = "bold " + size + "px Segoe UI";
    const rows = [""];
    for (const word of text.split(/\s+/)) {
      if (ctx.measureText(rows.at(-1) + " " + word).width > 900 && rows.at(-1))
        rows.push("");
      rows[rows.length - 1] = (rows.at(-1) + " " + word).trim();
    }
    if (rows.length * size * 1.24 > 680) continue;
    rows.forEach((row, i) => ctx.fillText(row, 85, 410 + i * size * 1.24, 910));
    break;
  }
  ctx.font = "bold 48px Segoe UI";
  ctx.fillText(track.title, 85, 1140, 900);
  ctx.font = "38px Segoe UI";
  ctx.fillText(track.artist || "", 85, 1210, 900);
  await exportFile(
    await new Promise((resolve) => canvas.toBlob(resolve)),
    "Melo-quote",
    "png",
  );
}
export function VerseTools({ text, draft, update, fail }) {
  const [i, pick] = useState(0);
  const lines = React.useMemo(() => {
    const timed = parseLrc(text);
    return timed.length
      ? timed.map((l) => duet(l).text)
      : text.split(/\r?\n/).filter(Boolean);
  }, [text]);
  return (
    <details className="customize">
      <summary>{tr("Перевод и цитата")}</summary>
      <p>{tr("Дуэт")}: A: ← · B: →</p>
      <label>
        {tr("Перевод по строкам или LRC")}
        <textarea
          value={draft.translation}
          onChange={(e) => update({ translation: e.target.value })}
          maxLength={1000000}
        />
      </label>
      {!!lines.length && (
        <div className="adjust">
          <select
            aria-label={tr("Цитата")}
            value={lines[i] ? i : 0}
            onChange={(e) => pick(+e.target.value)}
          >
            {lines.map((s, n) => (
              <option value={n} key={n}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="pill"
            onClick={() =>
              quote(lines[i] || lines[0], draft).catch(() =>
                fail(tr("Не удалось обработать файл")),
              )
            }
          >
            {tr("Цитата")} ↓ PNG
          </button>
        </div>
      )}
    </details>
  );
}
export function OverlayOptions({ value, set }) {
  const p = value.overlay || {};
  const patch = (v) => set({ ...value, overlay: { ...p, ...v } });
  return (
    <details className="customize">
      <summary>Desktop Lyrics</summary>
      <div className="adjust">
        <label>
          {tr("Шрифт текста")}
          <select
            value={p.font || "Segoe UI"}
            onChange={(e) => patch({ font: e.target.value })}
          >
            {fonts.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          {tr("Размер текста")} · {p.size ?? 32}
          <input
            type="range"
            min="16"
            max="52"
            value={p.size ?? 32}
            onChange={(e) => patch({ size: +e.target.value })}
          />
        </label>
        <label>
          {tr("Заливка текста")}
          <input
            type="color"
            value={p.color || "#ffffff"}
            onChange={(e) => patch({ color: e.target.value })}
          />
        </label>
        <label>
          {tr("Непрозрачность")} · {p.alpha ?? 90}%
          <input
            type="range"
            min="0"
            max="100"
            value={p.alpha ?? 90}
            onChange={(e) => patch({ alpha: +e.target.value })}
          />
        </label>
        <label>
          {tr("Вторая строка")}
          <select
            value={p.second || "next"}
            onChange={(e) => patch({ second: e.target.value })}
          >
            <option value="next">{tr("Следующая строка")}</option>
            <option value="translation">{tr("Перевод")}</option>
            <option value="none">—</option>
          </select>
        </label>
      </div>
    </details>
  );
}
