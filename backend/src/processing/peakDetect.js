export function dominantPeak({ freqs, mags }) {
  if (!mags.length) return null;
  let bestI = 0;
  for (let i = 1; i < mags.length; i += 1) {
    if (mags[i] > mags[bestI]) bestI = i;
  }
  return { freqHz: freqs[bestI], mag: mags[bestI], index: bestI };
}

export function confidenceFromSpectrum({ mags, peakIndex }) {
  if (!mags.length) return 0;
  const peak = mags[peakIndex] ?? 0;
  const sorted = mags.slice().sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  // Peak-to-median ratio is a simple, stable confidence proxy.
  return median > 0 ? peak / median : peak > 0 ? Infinity : 0;
}

