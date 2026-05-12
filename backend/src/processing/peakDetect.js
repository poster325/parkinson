export function dominantPeak({ freqs, mags }) {
  if (!mags.length) return null;
  let bestI = 0;
  for (let i = 1; i < mags.length; i += 1) {
    if (mags[i] > mags[bestI]) bestI = i;
  }

  let freqHz = freqs[bestI];
  if (bestI > 0 && bestI < mags.length - 1) {
    const left = mags[bestI - 1];
    const center = mags[bestI];
    const right = mags[bestI + 1];
    const denom = left - 2 * center + right;
    if (denom !== 0) {
      const binOffset = 0.5 * (left - right) / denom;
      const df = freqs[1] - freqs[0];
      if (Number.isFinite(binOffset) && Math.abs(binOffset) <= 0.5 && Number.isFinite(df)) {
        freqHz += binOffset * df;
      }
    }
  }

  return { freqHz, mag: mags[bestI], index: bestI };
}

export function confidenceFromSpectrum({ mags, peakIndex }) {
  if (!mags.length) return 0;
  const peak = mags[peakIndex] ?? 0;
  const sorted = mags.slice().sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  // Peak-to-median ratio is a simple, stable confidence proxy.
  return median > 0 ? peak / median : peak > 0 ? Infinity : 0;
}

