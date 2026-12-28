import { useState, useEffect } from "react";
import { coverTheme } from "./theme";

export function usePalette(cover) {
  const [result, set] = useState(null);
  useEffect(() => {
    if (cover === "/sunset.png") return;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        set({ cover, palette: coverTheme(image) });
      } catch {
        set(null);
      }
    };
    image.src = cover;
    return () => {
      image.onload = null;
    };
  }, [cover]);
  return result?.cover === cover ? result.palette : {};
}
