import { useLayoutEffect, useRef } from "react";
import { fillLensMap } from "../lensMap";

const surfaces = {
  tabs: ".shell:not(.mini-shell) .tabs",
  dock: ".dock",
  bar: ".now",
  transport: ".shell:not(.mini-shell) .controls",
  mini: ".mini-shell .player",
  menu: ".shell .menu",
};

function Lens({ name, selector, scene, power }) {
  const map = useRef(null);
  const id = "melo-lens-" + name;
  useLayoutEffect(() => {
    const element = document.querySelector(selector);
    if (!element) return;
    const image = map.current;
    let timer;
    // Construct once at layout size. A transform, audio tick or a scroll
    // never invalidates the map. Coalesce changes during window resizing.
    function resize() {
      const w = element.offsetWidth,
        h = element.offsetHeight;
      if (!w || !h) return;
      const ratio = Math.min(1, 1200 / w, 480 / h);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const data = ctx.createImageData(canvas.width, canvas.height);
      const r = parseFloat(getComputedStyle(element).borderTopLeftRadius);
      fillLensMap(
        data.data,
        canvas.width,
        canvas.height,
        r * ratio,
        Math.min(18, h * 0.22) * ratio,
      );
      ctx.putImageData(data, 0, 0);
      const url = canvas.toDataURL();
      image.setAttribute("href", url);
      element.dataset.lens = name;
    }
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(resize, 70);
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
      clearTimeout(timer);

      delete element.dataset.lens;
    };
  }, [name, selector, scene]);
  // Separate the red and blue samples by less than one CSS pixel at
  // maximum bending. The flat center uses identical coordinates.
  const strength = ((name === "tabs" ? 18 : 26) * power) / 100;
  return (
    <filter
      id={id}
      x="0%"
      y="0%"
      width="100%"
      height="100%"
      colorInterpolationFilters="sRGB"
    >
      <feImage
        ref={map}
        x="0"
        y="0"
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        result="map"
      />
      <feDisplacementMap
        in="SourceGraphic"
        in2="map"
        scale={strength + 0.9}
        xChannelSelector="R"
        yChannelSelector="G"
        result="warm"
      />
      <feColorMatrix
        in="warm"
        values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
        result="red"
      />
      <feDisplacementMap
        in="SourceGraphic"
        in2="map"
        scale={strength - 0.9}
        xChannelSelector="R"
        yChannelSelector="G"
        result="cool"
      />
      <feColorMatrix
        in="cool"
        values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"
        result="cyan"
      />
      <feBlend in="red" in2="cyan" mode="screen" />
    </filter>
  );
}

export default function GlassLenses({ page, mini, menu, power }) {
  return (
    <svg width="0" height="0" className="glass-filter" aria-hidden="true">
      <defs>
        {Object.entries(surfaces).map(([name, selector]) => (
          <Lens
            power={power}
            key={name}
            name={name}
            selector={selector}
            scene={name === "menu" ? menu : mini ? "mini" : page}
          />
        ))}
      </defs>
    </svg>
  );
}
