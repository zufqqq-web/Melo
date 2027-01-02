import { useState, useEffect } from "react";

export function usePalette(cover) {
  const [result, set] = useState(null);
  useEffect(() => {
    if (cover === "/sunset.png") return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    let live = true;
    image.onload = async () => {
      try {
        const { coverTheme } = await import("../theme");
        if (live) set({ cover, palette: coverTheme(image) });
      } catch {
        if (live) set(null);
      }
    };
    image.src = cover;
    return () => {
      live = false;
      image.onload = null;
    };
  }, [cover]);
  return result?.cover === cover ? result.palette : {};
}
