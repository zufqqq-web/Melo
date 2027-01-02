import React, { useEffect } from "react";
export function usePlayerKeys({
  toggle,
  full,
  toggleFull,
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
    if (
      (e.code === "F11" || e.key === "F11") &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      !e.shiftKey
    ) {
      e.preventDefault();
      if (!e.repeat && !mini) toggleFull();
      return;
    }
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
      if (full) {
        e.preventDefault();
        toggleFull();
        return;
      }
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
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
}
