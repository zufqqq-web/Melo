// Runs synchronously before React and the first paint, including in WebView2.
try {
  const design = JSON.parse(localStorage.getItem("melo.design"));
  if (design?.style === "glass")
    document.documentElement.dataset.theme = "glass";
  if (
    design?.mode === "light" ||
    (design?.mode === "auto" &&
      matchMedia("(prefers-color-scheme: light)").matches)
  )
    document.documentElement.style.background = "#fffbf8";
} catch {
  /* Keep Material on first launch or an unreadable profile. */
}
