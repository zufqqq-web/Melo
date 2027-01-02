import {
  hexFromArgb,
  argbFromRgb,
  QuantizerCelebi,
  Score,
  themeFromSourceColor,
} from "@material/material-color-utilities";

// Limit quantization work even for large embedded album art.
export function coverTheme(image) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return {};
  ctx.drawImage(image, 0, 0, 64, 64);
  const pixels = ctx.getImageData(0, 0, 64, 64).data;
  // An empty or monochrome image must not select Material's fallback blue.
  const opaque = [];
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 255)
      opaque.push(argbFromRgb(pixels[i], pixels[i + 1], pixels[i + 2]));
  }
  if (!opaque.length) return {};
  const [source] = Score.score(QuantizerCelebi.quantize(opaque, 128), {
    fallbackColorARGB: 0,
  });
  if (!source) return {};
  const {
    schemes: { dark, light },
    palettes,
  } = themeFromSourceColor(source);
  return {
    source,
    light: {
      "--accent": hexFromArgb(light.primary),
      "--on-accent": hexFromArgb(light.onPrimary),
      "--highlight": hexFromArgb(palettes.primary.tone(34)),
      "--surface": hexFromArgb(palettes.neutral.tone(98)),
      "--panel": hexFromArgb(palettes.neutralVariant.tone(91)),
      "--ink": hexFromArgb(light.onSurface),
      "--secondary": hexFromArgb(light.onSurfaceVariant),
    },
    dark: {
      "--accent": hexFromArgb(dark.primary),
      "--on-accent": hexFromArgb(dark.onPrimary),
      "--highlight": hexFromArgb(palettes.primary.tone(88)),
      "--surface": hexFromArgb(palettes.neutral.tone(7)),
      "--panel": hexFromArgb(palettes.neutralVariant.tone(19)),
      "--ink": hexFromArgb(palettes.neutral.tone(97)),
      "--secondary": hexFromArgb(dark.onSurfaceVariant),
    },
  };
}
