export const colors = {
  cover: ["По обложке", "#ffb190"],
  sunset: ["Закат", "#ffb190", "#492415", "#211616", "#463029"],
  mint: ["Мята", "#82e3c7", "#00382f", "#0c1b19", "#243f3b"],
  sky: ["Небо", "#abcaff", "#0e315c", "#101925", "#28394e"],
  iris: ["Ирис", "#d4bcff", "#38196b", "#1a1424", "#403051"],
  rose: ["Пион", "#ffb1ca", "#5c1234", "#25151f", "#4b293a"],
};

// Match color families independently of the pastel UI swatches. In particular,
// pure blue (240°) is closer to the iris swatch but belongs to the sky profile.
export function coverProfile(rgb) {
  if (!rgb) return "cover";
  const r = (rgb >> 16) & 255,
    g = (rgb >> 8) & 255,
    b = rgb & 255;
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (!range) return "cover";
  const sector =
    max === r
      ? (g - b) / range
      : max === g
        ? 2 + (b - r) / range
        : 4 + (r - g) / range;
  const hue = (sector * 60 + 360) % 360;
  if (hue < 70 || hue >= 355) return "sunset";
  if (hue < 185) return "mint";
  if (hue < 255) return "sky";
  if (hue < 300) return "iris";
  return "rose";
}

// Before 2.3 Studio was keyed only by palette. Keep that look on the
// previously selected style and scheme without copying large wallpapers.
export function themeKey(d) {
  return [d.style || "material", d.mode || "dark", d.theme || "cover"].join(
    "-",
  );
}
export function migrateDesign(d) {
  if (d.profileVersion === 1) return d;
  const next = { ...d, studio: {}, profileVersion: 1 };
  const defaults = {};
  for (const k of [
    "align",
    "scale",
    "snow",
    "snowStyle",
    "dynamic",
    "spectrum",
    "sweep",
    "glow",
  ]) {
    if (d[k] != null) defaults[k] = d[k];
    delete next[k];
  }
  for (const theme of ["cover", "sunset", "mint", "sky", "iris", "rose"])
    next.studio[themeKey({ ...d, theme })] = {
      ...defaults,
      ...d.studio?.[theme],
    };
  return next;
}
export function resolveDesign(design, visual, systemLight, source) {
  const mode = visual?.mode || design.mode;
  const resolved = {
    ...design,
    theme: visual?.theme || design.theme || "cover",
    mode: mode === "auto" ? (systemLight ? "light" : "dark") : mode || "dark",
  };
  const profile =
    resolved.theme === "cover" ? coverProfile(source) : resolved.theme;
  const key = themeKey({ ...resolved, theme: profile });
  const palette = design.studio?.[key] || {};
  return {
    ...resolved,
    scale: 100,
    align: "",
    glow: true,
    ...palette,
    key,
    profile,
    palette,
  };
}
export function patchTheme(design, key, patch, replace = false) {
  return {
    ...design,
    studio: {
      ...design.studio,
      [key]: replace ? patch : { ...design.studio?.[key], ...patch },
    },
  };
}
