import { useLayoutEffect, useRef } from "react";

// DesignBookmark Bottom Bar — component-specific springs, including the 520/14 icon.
function spring(x, k, c) {
  return { x, v: 0, target: x, k, c };
}
function advance(s, dt) {
  s.v += (s.k * (s.target - s.x) - s.c * s.v) * dt;
  s.x += s.v * dt;
}
function settle(s) {
  s.x = s.target;
  s.v = 0;
}
export function useDock(page) {
  const root = useRef(null),
    pick = useRef(null);
  useLayoutEffect(() => {
    const nav = root.current;
    const pill = nav.querySelector("i");
    const tabs = Array.from(nav.querySelectorAll("button"), (button) => ({
      button,
      label: button.querySelector("span"),
      text: button.querySelector("b"),
      icon: button.querySelector("svg"),
      width: spring(0, 300, 26),
      pop: spring(1, 520, 14),
    }));
    const x = spring(0, 340, 28),
      width = spring(0, 340, 28);
    const springs = [x, width, ...tabs.flatMap((t) => [t.width, t.pop])];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame, last, current;
    function paint() {
      for (const t of tabs) {
        const w = Math.max(0, t.width.x),
          ratio = Math.min(1, w / t.full);
        t.label.style.width = w + "px";
        t.label.style.paddingLeft = 8 * ratio + "px";
        t.label.style.opacity = Math.max(0, ratio * 1.4 - 0.4);
        t.icon.style.transform = "scale(" + t.pop.x + ")";
      }
      pill.style.transform = "translateX(" + x.x + "px)";
      pill.style.width = width.x + "px";
    }
    function follow() {
      x.target = current.button.offsetLeft;
      width.target = current.button.offsetWidth;
    }
    function reset() {
      cancelAnimationFrame(frame);
      current = tabs.find((t) => t.button.hasAttribute("aria-current"));
      for (const t of tabs) {
        t.full = t.text.offsetWidth + 8;
        t.width.target = t === current ? t.full : 0;
      }
      springs.forEach(settle);
      paint();
      follow();
      settle(x);
      settle(width);
      paint();
    }
    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30) / 4;
      last = now;
      follow();
      for (let i = 0; i < 4; i++) for (const s of springs) advance(s, dt);
      paint();
      if (
        springs.some(
          (s) => Math.abs(s.target - s.x) > 0.01 || Math.abs(s.v) > 0.05,
        )
      )
        frame = requestAnimationFrame(tick);
      else reset();
    }
    pick.current = (repeat = false) => {
      const next = tabs.find((t) => t.button.hasAttribute("aria-current"));
      if (reduced.matches || document.documentElement.dataset.theme === "glass")
        return reset();
      if (current === next && !repeat) return;
      current = next;
      for (const t of tabs) t.width.target = t === current ? t.full : 0;
      current.pop.x = 0.72;
      current.pop.v = 6;
      cancelAnimationFrame(frame);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    reset();
    const observer = new ResizeObserver(reset);
    tabs.forEach((t) => observer.observe(t.text));
    reduced.addEventListener("change", reset);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", reset);
    };
  }, []);
  useLayoutEffect(() => pick.current(), [page]);
  return [root, () => pick.current(true)];
}
