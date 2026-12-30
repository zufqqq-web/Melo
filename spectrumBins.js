// Logarithmic bands, with at least one FFT bin per bar at low frequencies.
export function spectrumBins(rate, size, count) {
  const first = Math.max(1, Math.floor((35 * size) / rate));
  const end = Math.min(size / 2, Math.ceil((16000 * size) / rate));
  const n = Math.min(count, end - first);
  const bins = [first];
  for (let i = 1; i < n; i++)
    bins.push(
      Math.max(bins[i - 1] + 1, Math.round(first * (end / first) ** (i / n))),
    );
  bins.push(end);
  return bins;
}
