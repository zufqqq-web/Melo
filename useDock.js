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
    // Set the final layout once. Glide from the previous on-screen positions
    // without resizing the lens or measuring the navigation on every frame.
    let glides = [];
    function stopGlides() {
      glides.forEach((animation) => animation.cancel());
      glides = [];
    }
    function glide(next, repeat) {
      const targets = [pill, ...tabs.map((t) => t.icon)];
      const before = targets.map((el) => el.getBoundingClientRect());
      stopGlides();
      reset();
      const after = targets.map((el) => el.getBoundingClientRect());
      const timing = { duration: 440, easing: "cubic-bezier(.22,.8,.24,1)" };
      glides = targets.map((el, i) => {
        const dx = before[i].left - after[i].left;
        const ratio =
          i === 0 && after[i].width ? before[i].width / after[i].width : 1;
        return el.animate(
          [
            { transform: "translateX(" + dx + "px) scaleX(" + ratio + ")" },
            { transform: "none" },
          ],
          { ...timing, composite: "add" },
        );
      });
      if (!repeat)
        glides.push(
          next.label.animate(
            [
              { opacity: 0, transform: "translateX(-8px)" },
              { opacity: 1, transform: "none" },
            ],
            { ...timing, delay: 70, duration: 280, fill: "backwards" },
          ),
        );
      glides.push(
        next.icon.animate(
          [
            { scale: 0.84, offset: 0 },
            { scale: 1.09, offset: 0.55 },
            { scale: 1 },
          ],
          timing,
        ),
      );
    }
    pick.current = (repeat = false) => {
      const next = tabs.find((t) => t.button.hasAttribute("aria-current"));
      if (current === next && !repeat) return;
      if (reduced.matches) return reset();
      if (document.documentElement.dataset.theme === "glass")
        return glide(next, repeat);
      stopGlides();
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
    const motionChange = () => {
      stopGlides();
      reset();
    };
    reduced.addEventListener("change", motionChange);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      stopGlides();
      reduced.removeEventListener("change", motionChange);
    };
  }, []);
  useLayoutEffect(() => pick.current(), [page]);
  return [root, () => pick.current(true)];
}
