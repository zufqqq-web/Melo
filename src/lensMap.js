// R/G encode the inward normal of a rounded rectangle. Only the bevel
// samples a different point in the backdrop, never the foreground.
export function fillLensMap(pixels, width, height, radius, bevel) {
  const r = Math.min(radius, width / 2, height / 2);
  const band = Math.min(bevel, r);
  pixels.fill(128);
  for (let y = 0; y < height; y++) {
    const dy = Math.max(0, Math.abs(y + 0.5 - height / 2) - height / 2 + r);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      pixels[i + 3] = 255;
      const dx = Math.max(0, Math.abs(x + 0.5 - width / 2) - width / 2 + r);
      const length = Math.sqrt(dx * dx + dy * dy);
      const depth = r - length;
      if (!length || depth >= band) continue;
      const t = Math.max(0, depth / band);
      const bend = (126 * (1 - t) ** 2) / length;
      pixels[i] = 128 + (x < width / 2 ? dx : -dx) * bend;
      pixels[i + 1] = 128 + (y < height / 2 ? dy : -dy) * bend;
    }
  }
}
