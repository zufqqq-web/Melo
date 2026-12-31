import React, { useState } from "react";
import { tr } from "./i18n";
import { fonts, parseTheme } from "./paletteStudio";
import { exportFile } from "./exportFile";
import "./studio22.css";

async function compress(file) {
  if (file.size > 32000000 || !/^image\/(jpeg|png|webp|avif)$/.test(file.type))
    throw Error();
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    for (const max of [1920, 1440, 1080, 800, 560]) {
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      canvas.width = Math.max(1, image.width * scale);
      canvas.height = Math.max(1, image.height * scale);
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/webp", 0.77);
      if (data.length <= 350000) return data;
    }
    throw Error();
  } finally {
    image.close();
  }
}
export function Background({ p }) {
  const a = p.first || "#604499",
    b = p.last || "#142935";
  const background =
    p.bg === "gradient"
      ? "linear-gradient(130deg," + a + "," + b + ")"
      : p.bg === "image"
        ? "center / cover url(" + p.image + ")"
        : "radial-gradient(ellipse at 20% 20%,color-mix(in srgb," +
          a +
          " 68%,white)," +
          a +
          " 68%)";
  const blur = p.blur ?? (p.bg === "solid" ? 65 : 0);
  return (
    <div
      className="custom-wall"
      aria-hidden="true"
      style={{
        background,
        inset: -blur * 2,
        filter: blur ? "blur(" + blur + "px)" : undefined,
      }}
    />
  );
}
export function ThemeStudio({ value, set }) {
  const key = value.theme || "cover",
    p = value.studio?.[key] || {};
  const [error, fail] = useState(false);
  function update(fields, reset = false) {
    set((d) => ({
      ...d,
      studio: {
        ...d.studio,
        [key]: reset ? fields : { ...d.studio?.[key], ...fields },
      },
    }));
  }
  async function load(e, image) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    fail(false);
    try {
      if (image) update({ image: await compress(file), bg: "image" });
      else {
        if (file.size > 400000) throw Error();
        const next = parseTheme(JSON.parse(await file.text()));
        if (next.image) {
          const check = new Image();
          check.src = next.image;
          await check.decode();
        }
        update(next, true);
      }
    } catch {
      fail(true);
    }
  }
  const slider = (k, label, max, initial) => (
    <label>
      {label} · {p[k] ?? initial}
      <input
        type="range"
        min="0"
        max={max}
        value={p[k] ?? initial}
        style={{ "--p": (100 * (p[k] ?? initial)) / max + "%" }}
        onChange={(e) => update({ [k]: +e.target.value })}
      />
    </label>
  );
  const color = (k, label, initial) => (
    <label>
      {label}
      <input
        type="color"
        value={p[k] || initial}
        onChange={(e) => update({ [k]: e.target.value })}
      />
    </label>
  );
  return (
    <details className="customize">
      <summary>Theme Studio</summary>
      <div className="adjust">
        <label>
          {tr("Фон этой палитры")}
          <select
            value={p.bg || "auto"}
            onChange={(e) => update({ bg: e.target.value })}
          >
            <option value="auto">{tr("Авто")}</option>
            <option value="solid">{tr("Размытый цвет")}</option>
            <option value="gradient">{tr("Градиент")}</option>
            {p.image && <option value="image">{tr("Изображение")}</option>}
          </select>
        </label>
        <label className="pill">
          {tr("Выбрать фон")}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif"
            onChange={(e) => load(e, true)}
          />
        </label>
        {["solid", "gradient"].includes(p.bg) &&
          color("first", tr("Цвет фона"), "#604499")}
        {p.bg === "gradient" && color("last", tr("Второй цвет"), "#142935")}
        {color("accent", tr("Акцент"), "#ffb190")}
        {color("fill", tr("Заливка текста"), "#ffffff")}
        {slider(
          "blur",
          tr("Размытие"),
          100,
          p.bg === "solid"
            ? 65
            : p.bg === "image" || p.bg === "gradient"
              ? 0
              : 95,
        )}
        {slider("opacity", tr("Непрозрачность"), 100, 80)}
        {slider("radius", tr("Скругление"), 52, 28)}
        {slider("soft", tr("Размытие строк"), 6, 0)}
        {value.style === "glass" && (
          <>
            {slider("refraction", tr("Преломление"), 180, 100)}
            {slider("shine", tr("Блики"), 100, 14)}
          </>
        )}
        {["font", "lyrics"].map((k) => (
          <label key={k}>
            {k === "font" ? tr("Шрифт интерфейса") : tr("Шрифт текста")}
            <select
              value={p[k] || ""}
              onChange={(e) => update({ [k]: e.target.value || undefined })}
            >
              <option value="">{tr("Авто")}</option>
              {fonts.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="chips">
        <label className="pill">
          ↑ .melo-theme
          <input
            type="file"
            accept=".melo-theme"
            onChange={(e) => load(e, false)}
          />
        </label>
        <button
          className="pill"
          onClick={() =>
            exportFile(
              new Blob([
                JSON.stringify({ format: "melo-theme/1", palette: p }),
              ]),
              "Melo-" + key,
              "melo-theme",
            ).catch(() => fail(true))
          }
        >
          ↓ .melo-theme
        </button>
        <button
          className="pill"
          onClick={() => {
            fail(false);
            update({}, true);
          }}
        >
          {tr("Сбросить")}
        </button>
      </div>
      {error && <p role="alert">{tr("Не удалось обработать файл")}</p>}
    </details>
  );
}
