export const fonts = [
  "Google Sans",
  "Segoe UI",
  "Arial",
  "Georgia",
  "Verdana",
  "Tahoma",
  "Trebuchet MS",
  "Consolas",
];
export function parseTheme(data) {
  if (
    data?.format !== "melo-theme/1" ||
    !data.palette ||
    typeof data.palette !== "object" ||
    Array.isArray(data.palette)
  )
    throw Error();
  const p = data.palette,
    out = {};
  for (const key of ["accent", "first", "last", "fill"]) {
    if (p[key] !== undefined) {
      if (typeof p[key] !== "string" || !/^#[a-f0-9]{6}$/i.test(p[key]))
        throw Error();
      out[key] = p[key];
    }
  }
  for (const [key, max] of Object.entries({
    radius: 52,
    blur: 100,
    opacity: 100,
    refraction: 180,
    shine: 100,
    soft: 6,
    scale: 180,
    lyricGap: 48,
    lineHeight: 180,
    lineCount: 11,
  })) {
    if (p[key] !== undefined) {
      if (!Number.isFinite(p[key]) || p[key] < 0 || p[key] > max) throw Error();
      out[key] = p[key];
    }
  }
  for (const [key, choices] of Object.entries({
    align: ["", "left", "right", "center"],
    snowStyle: ["classic", "pixel"],
    snow: [true, false],
    dynamic: [true, false],
    spectrum: [true, false],
    sweep: [true, false],
    glow: [true, false],
    font: fonts,
    lyrics: fonts,
    bg: ["auto", "image", "gradient", "solid"],
  })) {
    if (p[key] !== undefined) {
      if (!choices.includes(p[key])) throw Error();
      out[key] = p[key];
    }
  }
  if (out.scale != null && out.scale < 60) throw Error();
  if (out.lineHeight != null && out.lineHeight < 110) throw Error();
  if (out.lineCount != null && !Number.isInteger(out.lineCount)) throw Error();
  if (p.image !== undefined) {
    if (
      typeof p.image !== "string" ||
      p.image.length > 350000 ||
      !/^data:image\/webp;base64,[a-z0-9+/]+=*$/i.test(p.image)
    )
      throw Error();
    out.image = p.image;
  }
  if (out.bg === "image" && !out.image) throw Error();
  return out;
}
export function paletteVars(p = {}) {
  const vars = {};
  if (p.lyricGap != null) {
    vars["--lyric-gap"] = p.lyricGap + "px";
    vars["--reading-bottom"] = "0px";
  }
  if (p.lineHeight != null) vars["--lyric-height"] = p.lineHeight / 100;
  if (p.accent) {
    const [r, g, b] = p.accent
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16));
    vars["--accent"] = vars["--highlight"] = p.accent;
    vars["--on-accent"] =
      r * 0.299 + g * 0.587 + b * 0.114 > 148 ? "#111111" : "#ffffff";
  }
  if (p.radius != null)
    for (const k of ["player", "panel", "menu", "tab", "button"])
      vars["--radius-" + k] = p.radius + "px";
  if (p.blur != null) vars["--wash-blur"] = p.blur + "px";
  if (p.font) vars.fontFamily = p.font + ",sans-serif";
  if (p.lyrics) vars["--verse-font"] = p.lyrics + ",sans-serif";
  if (p.fill) vars["--fill-color"] = p.fill;
  if (p.soft != null)
    vars["--verse-blur"] = p.soft ? "blur(" + p.soft + "px)" : "none";
  if (p.opacity != null) {
    vars["--glass-solid"] = vars["--glass-fill"] =
      "color-mix(in srgb,var(--glass-base) " + p.opacity + "%,transparent)";
    vars["--surface-panel"] =
      "color-mix(in srgb,var(--panel) " + p.opacity + "%,transparent)";
    vars["--card-opacity"] =
      vars["--bar-opacity"] =
      vars["--dock-opacity"] =
        p.opacity + "%";
  }
  if (p.shine != null)
    vars["--glass-glint"] =
      "linear-gradient(158deg,rgb(255 255 255 / " +
      p.shine +
      "%),transparent 35%,transparent 70%,rgb(255 255 255 / " +
      p.shine / 2 +
      "%))";
  return vars;
}
