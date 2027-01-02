import { useEffect, useRef } from "react";
import { spectrumBins } from "../spectrumBins.js";

export default function Spectrum({ graph, activate }) {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    if (!graph.current) activate();
    if (!graph.current) return;
    const { analyser, disconnect } = graph.current.spectrum();
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame, bins, levels, width, height, color;
    let last = -Infinity,
      lastColor = -Infinity;
    function resize() {
      width = el.clientWidth;
      height = el.clientHeight;
      const ratio = Math.min(devicePixelRatio, 2);
      el.width = width * ratio;
      el.height = height * ratio;
      ctx.scale(ratio, ratio);
      bins = spectrumBins(
        analyser.context.sampleRate,
        analyser.fftSize,
        Math.min(144, Math.max(16, Math.floor(width / 10))),
      );
      levels = new Float32Array(bins.length - 1);
    }
    function draw(now) {
      frame = requestAnimationFrame(draw);
      if (now - last < 32) return;
      last = now;
      if (now - lastColor > 250) {
        color = getComputedStyle(el).color;
        lastColor = now;
      }
      analyser.getByteFrequencyData(data);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      const step = width / levels.length;
      for (let i = 0; i < levels.length; i++) {
        let peak = 0;
        for (let k = bins[i]; k < bins[i + 1]; k++)
          peak = Math.max(peak, data[k]);
        const value = peak / 255;
        levels[i] += (value - levels[i]) * (value > levels[i] ? 0.65 : 0.2);
        const h = levels[i] * height;
        if (h < 1) continue;
        ctx.beginPath();
        ctx.roundRect(i * step + 1.5, height - h, step - 3, h + 4, 3);
        ctx.fill();
      }
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      disconnect();
    };
  }, [graph]);
  return <canvas aria-hidden="true" className="spectrum" ref={canvas} />;
}
