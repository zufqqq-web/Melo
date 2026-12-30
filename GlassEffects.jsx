import { useLayoutEffect } from "react";
import { animate, motion, useReducedMotion } from "motion/react";

const spring = { type: "spring", stiffness: 480, damping: 32, mass: 0.75 };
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

export default function GlassEffects({ page, menu, mini, queue }) {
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
        button.matches(".corner-mode,.lyrics button") ||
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
    const elements = document.querySelectorAll(
      page === "player" || mini ? ".player,.side" : ".desk,.now .song-info",
    );
    const animations = Array.from(elements, (el) =>
      animate(
        el,
        { opacity: [0, 1], scale: [reduced ? 1 : 0.98, 1] },
        reduced ? quick : spring,
      ),
    );
    const clear = (el) => {
      el.style.removeProperty("opacity");
      el.style.removeProperty("transform");
    };
    animations.forEach((a, i) => a.then(() => clear(elements[i])));
    return () =>
      animations.forEach((a, i) => {
        a.stop();
        clear(elements[i]);
      });
  }, [page, mini, reduced]);
  useLayoutEffect(() => {
    const el = document.querySelector(".shell .menu");
    if (menu && el)
      animate(
        el,
        { scale: [reduced ? 1 : 0.94, 1], opacity: [0, 1] },
        reduced ? quick : spring,
      );
  }, [menu, reduced]);
  useLayoutEffect(() => {
    const el = document.querySelector(".queue-scroll, .side .lyrics");
    if (el)
      animate(el, { opacity: [0, 1] }, { duration: reduced ? 0.06 : 0.18 });
  }, [queue, reduced]);
  return (
    <svg width="0" height="0" className="glass-filter" aria-hidden="true">
      <defs>
        <filter
          id="melo-lens"
          x="-5%"
          y="-10%"
          width="110%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.024"
            numOctaves="1"
            seed="7"
            result="texture"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="texture"
            scale="7"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
