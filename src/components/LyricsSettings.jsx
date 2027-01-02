import React from "react";
import { tr } from "../i18n";
import "../styles/lyricsSettings.css";

export function LyricsSettings({ value, change, dialog = false }) {
  const { scale, lyricGap, lineCount = 0, lineHeight = 132 } = value;
  function slider(
    field,
    title,
    current,
    min,
    max,
    step,
    unit,
    automatic = false,
  ) {
    const label = automatic && current === min ? tr("Авто") : current + unit;
    return (
      <label className="lyric-option">
        <span>{title}</span>
        <span className="lyric-value">{label}</span>
        <input
          type="range"
          aria-label={title}
          aria-valuetext={label}
          min={min}
          max={max}
          step={step}
          value={current}
          style={{ "--p": (100 * (current - min)) / (max - min) + "%" }}
          onChange={(e) => {
            const n = Number(e.target.value);
            change({ [field]: n === -1 ? undefined : n });
          }}
        />
      </label>
    );
  }
  return (
    <div className="lyric-settings">
      <div className="lyric-heading">
        {!dialog && <h3>{tr("Настройки текста")}</h3>}
        <button
          className="pill"
          onClick={() =>
            change({
              scale: 100,
              align: "",
              lyricGap: undefined,
              lineHeight: undefined,
              lineCount: 0,
            })
          }
        >
          {tr("Сбросить")}
        </button>
      </div>
      <div className="sample" style={{ textAlign: value.align || "left" }}>
        {lineCount !== 1 && lineCount !== 2 && (
          <div>{tr("Тают крыши вдали")}</div>
        )}
        <b>{tr("Солнце тонет в волнах")}</b>
        {lineCount !== 1 && <div>{tr("Небо цвета огня")}</div>}
      </div>
      {slider("scale", tr("Размер текста"), scale, 60, 180, 5, "%")}
      {slider(
        "lyricGap",
        tr("Интервал между строками"),
        lyricGap ?? -1,
        -1,
        48,
        1,
        " px",
        true,
      )}
      {slider("lineCount", tr("Видимые строки"), lineCount, 0, 11, 1, "", true)}
      <small>
        {tr(
          "Количество строк ограничено высотой окна. Перевод остаётся вместе со строкой.",
        )}
      </small>
      {slider("lineHeight", tr("Высота строки"), lineHeight, 110, 180, 1, "%")}
      <h3>{tr("Расположение текста")}</h3>
      <div className="chips">
        {[
          ["", tr("Авто")],
          ["left", tr("Слева")],
          ["center", tr("По центру")],
          ["right", tr("Справа")],
        ].map(([align, name]) => (
          <button
            className="pill"
            key={name}
            aria-pressed={value.align === align}
            onClick={() => change({ align })}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
