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
export function resolveDesign(design, visual, systemLight) {
  const mode = visual?.mode || design.mode;
  const resolved = {
    ...design,
    theme: visual?.theme || design.theme || "cover",
    mode: mode === "auto" ? (systemLight ? "light" : "dark") : mode || "dark",
  };
  const key = themeKey(resolved);
  const palette = design.studio?.[key] || {};
  return {
    ...resolved,
    scale: 100,
    align: "",
    glow: true,
    ...palette,
    key,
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
