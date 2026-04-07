import { dftMagnitudesBand } from "../processing/fft.js";
import { applyWindow, maybeBandpass, removeDc } from "../processing/preprocess.js";
import { confidenceFromSpectrum, dominantPeak } from "../processing/peakDetect.js";

export function computeDominantFrequency({
  values,
  sampleRateHz,
  windowSeconds,
  bandMinHz,
  bandMaxHz,
  axis,
  enableBandpass
}) {
  const N = values.length;
  if (!N) return null;

  // Frequency resolution is fs/N.
  // With fs=100 Hz and windowSeconds=4 -> N=400 -> Δf=0.25 Hz.
  const detrended = removeDc(values);
  const filtered = maybeBandpass(detrended, sampleRateHz, enableBandpass);
  const windowed = applyWindow(filtered);

  const { freqs, mags, df } = dftMagnitudesBand({
    x: windowed,
    sampleRateHz,
    fMinHz: bandMinHz,
    fMaxHz: bandMaxHz
  });

  const peak = dominantPeak({ freqs, mags });
  if (!peak) return null;

  const confidence = confidenceFromSpectrum({ mags, peakIndex: peak.index });

  return {
    dominantFrequencyHz: peak.freqHz,
    peakMagnitude: peak.mag,
    confidence,
    axis,
    samplingRateHz: sampleRateHz,
    windowSeconds,
    band: { minHz: bandMinHz, maxHz: bandMaxHz },
    dfHz: df
  };
}

