// Practical prototype FFT:
// For N ~ 400 samples and analysis ~ 10-20 Hz, a direct DFT over only the
// frequencies of interest is fast enough and avoids extra dependencies.
//
// We compute magnitudes only for k bins spanning the tremor band.

export function dftMagnitudesBand({ x, sampleRateHz, fMinHz, fMaxHz }) {
  const N = x.length;
  if (N === 0) return { mags: [], freqs: [], kMin: 0, kMax: -1 };

  // Frequency resolution:
  //   Δf = fs / N
  // With fs=100 Hz and N=400 (4 seconds), Δf = 0.25 Hz.
  const df = sampleRateHz / N;

  const kMin = Math.max(1, Math.ceil(fMinHz / df)); // skip k=0 (DC)
  const kMax = Math.min(Math.floor(fMaxHz / df), Math.floor(N / 2));

  const freqs = [];
  const mags = [];

  for (let k = kMin; k <= kMax; k += 1) {
    // X[k] = Σ x[n] * e^(-j*2πkn/N)
    let re = 0;
    let im = 0;
    const angCoef = (-2 * Math.PI * k) / N;
    for (let n = 0; n < N; n += 1) {
      const ang = angCoef * n;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      re += x[n] * c;
      im += x[n] * s;
    }
    const mag = Math.sqrt(re * re + im * im);
    freqs.push(k * df);
    mags.push(mag);
  }

  return { freqs, mags, kMin, kMax, df };
}

