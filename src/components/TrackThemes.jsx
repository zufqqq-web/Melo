import { resolveDesign } from "../themeProfiles";
import { paletteVars } from "../paletteStudio";
import React from "react";
import { tr } from "../i18n";
import { appearance, Swatches } from "./Explore";
import { usePalette } from "../hooks/usePalette";

export function TrackTheme({
  design,
  visual,
  setVisual,
  title,
  artist,
  cover,
}) {
  const palette = usePalette(cover);
  const options = resolveDesign(
    design,
    visual,
    matchMedia("(prefers-color-scheme: light)").matches,
    palette.source,
  );
  const change = (patch) => setVisual((old) => ({ ...old, ...patch }));
  return (
    <>
      <div
        className="theme-preview"
        data-scheme={options.mode || "dark"}
        style={{
          ...appearance(options, palette),
          ...paletteVars(options.palette),
        }}
      >
        <img src={cover} alt="" />
        <div>
          <small>{visual ? tr("Своя тема") : tr("Общая тема")}</small>
          <strong>{title}</strong>
          <span>{artist}</span>
        </div>
      </div>
      <Swatches theme={options.theme} choose={(theme) => change({ theme })} />
      <div className="chips studio-theme">
        {["dark", "light", "auto"].map((mode) => (
          <button
            type="button"
            key={mode}
            className="pill"
            aria-pressed={mode === (visual?.mode || design.mode || "dark")}
            onClick={() => change({ mode })}
          >
            {mode === "auto"
              ? tr("Авто · как в системе")
              : mode === "dark"
                ? tr("Тёмная")
                : tr("Светлая")}
          </button>
        ))}
        <button
          type="button"
          className="pill"
          disabled={!visual}
          onClick={() => setVisual(null)}
        >
          {tr("Вернуть общую тему")}
        </button>
      </div>
    </>
  );
}
