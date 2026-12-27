import {
  hexFromArgb,
  sourceColorFromImageBytes,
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
  const source = sourceColorFromImageBytes(pixels);
  const {
    schemes: { dark, light },
    palettes,
  } = themeFromSourceColor(source);
  return {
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
