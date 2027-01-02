import { memo, useEffect, useRef } from "react";
import "../styles/PixelSnow.css";

// Draw a single branch, then rotate it around a central pixel. Cache the
// small bitmaps once so animation only moves already rasterized crystals.
function crystal(radius, pixel, diagonal, ink) {
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = (2 * radius + 1) * pixel;
  const brush = stamp.getContext("2d");
  brush.fillStyle = ink;
  brush.translate(radius * pixel, radius * pixel);
  const dot = (x, y) => brush.fillRect(x * pixel, y * pixel, pixel, pixel);
  dot(0, 0);
  for (let arm = 0; arm < 4; arm++) {
    for (let r = 1; r <= radius; r++) dot(r, diagonal ? r : 0);
    if (radius >= 3) {
      if (diagonal) {
        dot(radius - 1, radius - 2);
        dot(radius - 2, radius - 1);
        dot(2, 0);
      } else {
        dot(radius - 1, -1);
        dot(radius - 1, 1);
        if (radius > 3) dot(1, 1);
      }
    }
    brush.translate(pixel, 0);
    brush.rotate(Math.PI / 2);
  }
  return stamp;
}

export default memo(function PixelSnow({ light }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const ink = light ? "#445675" : "#e0efff";
    const stamps = [
      [0, 2, false],
      [1, 2, true],
      [2, 2, false],
      [3, 2, true],
      [4, 2, false],
      [4, 2, true],
    ].map(([r, p, d]) => crystal(r, p, d, ink));
    let width,
      height,
      flakes = [],
      frame,
      last,
      seconds = 0;
    function paint() {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        const x =
          ((f.x + seconds * f.drift + 14 * Math.sin(seconds * 0.48 + f.phase)) %
            (width + 80)) -
          40;
        const y = ((f.y + seconds * f.speed) % (height + 48)) - 24;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(f.image, Math.round(x), Math.round(y));
      }
    }
    function size() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      // Keep the backing store bounded even on a 4K monitor.
      const scale = Math.min(1, 1920 / width, 1200 / height);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const count = Math.min(420, Math.ceil((width * height) / 5300));
      flakes = Array.from({ length: count }, () => {
        const depth = Math.random();
        return {
          image: stamps[Math.floor(depth ** 2 * stamps.length)],
          x: Math.random() * (width + 80),
          y: Math.random() * (height + 48),
          alpha: 0.35 + 0.6 * depth,
          speed: 14 + depth * 24,
          drift: 3 + depth * 4,
          phase: Math.random() * Math.PI * 2,
        };
      });
      paint();
    }
    const period = 1000 / 24;
    function draw(now) {
      frame = requestAnimationFrame(draw);
      if (now - last < period) return;
      const elapsed = now - last;
      last = now - (elapsed % period);
      seconds += (Math.min(3, Math.floor(elapsed / period)) * period) / 1000;
      paint();
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (document.hidden || motion.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
    const observer = new ResizeObserver(size);
    observer.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    sync();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [light]);
  return (
    <div className="pixel-winter" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
});
