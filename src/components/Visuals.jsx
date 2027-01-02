import { migrateDesign, resolveDesign } from "../themeProfiles";
import { paletteVars } from "../paletteStudio";
import { Background } from "./ThemeStudio";
import React, { useMemo } from "react";

import { Backdrop } from "./PlayerParts";
import { appearance } from "./Explore";
import { useStored } from "../hooks/usePlayer";
import { usePalette } from "../hooks/usePalette";
import Spectrum from "./Spectrum";
const PixelSnow = React.lazy(() => import("./PixelSnow"));
const GlassEffects = React.lazy(() => import("./GlassEffects"));

export function useDesign(track, cover, notify, preview) {
  const theme = usePalette(cover);
  const [stored, save] = useStored(
    "design",
    { theme: "cover", scale: 100, align: "" },
    notify,
  );
  const design = useMemo(() => migrateDesign(stored), [stored]);
  const setDesign = React.useCallback(
    (change) =>
      save((old) =>
        typeof change === "function" ? change(migrateDesign(old)) : change,
      ),
    [save],
  );
  const media = useMemo(() => matchMedia("(prefers-color-scheme: light)"), []);
  const [systemLight, setLight] = React.useState(media.matches);
  React.useEffect(() => {
    const sync = () => setLight(media.matches);
    media.addEventListener("change", sync);
    sync();
    return () => media.removeEventListener("change", sync);
  }, [media]);
  const glass = design.style === "glass";
  const playbackDesign = useMemo(
    () => resolveDesign(design, track.visual, systemLight, theme.source),
    [design, track.visual, systemLight, theme.source],
  );
  const activeDesign = useMemo(
    () =>
      preview
        ? resolveDesign(design, null, systemLight, theme.source)
        : playbackDesign,
    [design, playbackDesign, systemLight, preview, theme.source],
  );
  React.useLayoutEffect(() => {
    document.documentElement.dataset.theme = glass ? "glass" : "material";
    document.documentElement.style.background =
      activeDesign.mode === "light" ? "#fffbf8" : "#181413";
  }, [glass, activeDesign.mode]);
  const playerStyle = useMemo(
    () => ({
      ...appearance(activeDesign, theme),
      ...paletteVars(activeDesign.palette),
      "--line-align": activeDesign.align,
    }),
    [activeDesign, theme],
  );
  const visualize = activeDesign.spectrum !== false;
  return {
    design,
    playbackDesign,
    setDesign,
    glass,
    activeDesign,
    playerStyle,
    visualize,
  };
}
const Snow = React.memo(function Snow() {
  const layer = React.useRef(null);
  React.useEffect(() => {
    const flakes = Array.from(layer.current.children);
    // Batch the transforms so glass panels only have to resample at most 24 times/s.
    let frame,
      last = 0;
    const interval = 1000 / 24;
    function draw(now) {
      frame = requestAnimationFrame(draw);
      if (now - last < interval) return;
      last = now - ((now - last) % interval);
      const t = now / 1000;
      for (let i = 0; i < flakes.length; i++) {
        const y = (((t + i * 5.43) / (16 + ((i * 7) % 15))) % 1) * 102;
        const x = Math.sin(i + t * 0.65) * (10 + (i % 22));
        flakes[i].style.transform = "translate(" + x + "px," + y + "vh)";
      }
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={layer} className="snow" aria-hidden="true">
      {Array.from({ length: 48 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37.31) % 100) + "%",
            width: 2 + (i % 4),
            opacity: 0.22 + ((i * 13) % 32) / 100,
          }}
        />
      ))}
    </div>
  );
});
export const Visuals = React.memo(function Visuals({
  cover,
  glass,
  track,
  artwork,
  page,
  menu,
  mini,
  playing,
  visualize,
  graph,
  activate,
  design,
  light,
  palette,
}) {
  return (
    <>
      {palette?.bg && palette.bg !== "auto" ? (
        <Background p={palette} />
      ) : (
        <Backdrop
          cover={cover}
          glass={glass}
          pending={!!track.cover && !artwork}
        />
      )}
      {(!palette?.bg || palette.bg === "auto") && design.dynamic && !mini && (
        <div className="dynamic-art" aria-hidden="true">
          <img
            src={cover}
            alt=""
            style={{ animationPlayState: playing ? "running" : "paused" }}
          />
        </div>
      )}
      {design.snow === true &&
        !mini &&
        (design.snowStyle === "pixel" ? (
          <React.Suspense fallback={null}>
            <PixelSnow light={light} />
          </React.Suspense>
        ) : (
          <Snow />
        ))}
      {glass && (
        <React.Suspense fallback={null}>
          <GlassEffects
            power={palette?.refraction ?? 100}
            page={page}
            menu={menu}
            mini={mini}
            playing={playing}
          />
        </React.Suspense>
      )}
      {visualize && !mini && page === "player" && playing && track.file && (
        <Spectrum graph={graph} activate={activate} />
      )}
    </>
  );
});
