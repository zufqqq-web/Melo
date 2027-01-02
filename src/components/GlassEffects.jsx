import GlassLenses from "./GlassLenses";
import { useLayoutEffect } from "react";
import { animate, motion, useReducedMotion } from "motion/react";

const spring = { type: "spring", stiffness: 320, damping: 28, mass: 0.86 };
const quick = { type: "tween", duration: 0.08 };
export function Selection() {
  const reduced = useReducedMotion();
  return (
    <motion.span
      aria-hidden="true"
      className="glass-selection"
      layoutId="player-tab"
      transition={reduced ? quick : spring}
    />
  );
}

export default function GlassEffects({ page, menu, mini, playing, power }) {
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    // Press only the clicked control. No motion wrappers on virtualized rows.
    let held;
    const release = () => {
      if (held) animate(held, { scale: 1 }, reduced ? quick : spring);
      held = null;
    };
    function press(e) {
      const button = e.target.closest?.("button:enabled");
      if (
        !button ||
        button.matches(".corner-mode,.lyrics button,.dock button,.art") ||
        !e.isPrimary ||
        e.button !== 0 ||
        button.closest(".virtual-rows,.entry,.row")
      )
        return;
      release();
      held = button;
      animate(button, { scale: reduced ? 0.99 : 0.94 }, { duration: 0.08 });
    }
    document.addEventListener("pointerdown", press, true);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
      window.removeEventListener("blur", release);
      release();
    };
  }, [reduced]);
  useLayoutEffect(() => {
    const el = document.querySelector(".shell .menu");
    if (!menu || !el) return;
    const entry = animate(
      el,
      {
        y: [reduced ? 0 : -8, 0],
        scale: [reduced ? 1 : 0.94, 1],
        opacity: [0, 1],
      },
      reduced ? quick : { ...spring, opacity: { duration: 0.17 } },
    );
    return () => entry.stop();
  }, [menu, reduced]);
  // Animate the icon independently of the pressed button and its glass lens.
  useLayoutEffect(() => {
    if (reduced) return;
    const icon = document.querySelector(".shell .play svg");
    if (!icon) return;
    const pulse = animate(
      icon,
      { scale: [0.76, 1], rotate: [playing ? -9 : 9, 0] },
      spring,
    );
    return () => pulse.stop();
  }, [playing, reduced]);
  return <GlassLenses power={power} page={page} mini={mini} menu={menu} />;
}
