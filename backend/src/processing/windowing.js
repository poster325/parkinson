export function hannWindow(n) {
  // Hann window reduces spectral leakage for non-integer cycles in the FFT window.
  const w = new Array(n);
  if (n === 1) {
    w[0] = 1;
    return w;
  }
  for (let i = 0; i < n; i += 1) {
    w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
  }
  return w;
}

