import { dftMagnitudesBand } from "../processing/fft.js";
import { applyWindow, hampelDespike, maybeBandpass, removeMedian, rms } from "../processing/preprocess.js";
import { confidenceFromSpectrum, dominantPeak } from "../processing/peakDetect.js";

const MIN_SIGNAL_RMS_DEG_PER_SEC = 0.045;
const MIN_CONFIDENCE_RATIO = 3;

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
  // With fs=100 Hz and windowSeconds=4 -> N=400 -> df=0.25 Hz.
  const despiked = hampelDespike(values);
  const detrended = removeMedian(despiked);
  const signalRms = rms(detrended);

  if (signalRms < MIN_SIGNAL_RMS_DEG_PER_SEC) {
    return {
      dominantFrequencyHz: 0,
      peakMagnitude: 0,
      confidence: 0,
      axis,
      samplingRateHz: sampleRateHz,
      windowSeconds,
      band: { minHz: bandMinHz, maxHz: bandMaxHz },
      dfHz: sampleRateHz / N,
      signalRms,
      reliable: false,
      reason: "low_signal"
    };
  }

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
  const reliable = confidence >= MIN_CONFIDENCE_RATIO;

  return {
    dominantFrequencyHz: peak.freqHz,
    peakMagnitude: peak.mag,
    confidence,
    axis,
    samplingRateHz: sampleRateHz,
    windowSeconds,
    band: { minHz: bandMinHz, maxHz: bandMaxHz },
    dfHz: df,
    signalRms,
    reliable,
    reason: reliable ? null : "weak_peak"
  };
}
