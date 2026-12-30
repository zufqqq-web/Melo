import React, { useEffect } from "react";
export function usePlayerKeys({
  toggle,
  mini,
  toggleMini,
  focus,
  setMode,
  page,
  menu,
  editingOffset,
  small,
  go,
  previous,
  show,
  editOffset,
  collapse,
  seek,
  time,
}) {
  const key = React.useEffectEvent((e) => {
    if (document.querySelector("dialog[open]")) return;
    if (e.code === "Space") {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.target.isContentEditable ||
        e.target.matches('textarea, select, button, input:not([type="range"])')
      )
        return;
      e.preventDefault();
      if (!e.repeat) toggle();
      return;
    }
    if (e.key === "Escape") {
      if (mini) {
        toggleMini();
        return;
      }
      if (focus) {
        setMode(0);
        return;
      }
      if (page === "player" && !menu && !editingOffset && !small) go(previous);
      show(false);
      editOffset(false);
      collapse(false);
    }
    if (["INPUT", "BUTTON", "SELECT", "TEXTAREA"].includes(e.target.tagName))
      return;
    if (e.key === "ArrowRight") seek(time + 5);
    if (e.key === "ArrowLeft") seek(time - 5);
  });
  useEffect(() => {
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
}
