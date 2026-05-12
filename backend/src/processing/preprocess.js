import { hannWindow } from "./windowing.js";

export function mean(arr) {
  if (!arr.length) return 0;
  let s = 0;
  for (const v of arr) s += v;
  return s / arr.length;
}

export function median(arr) {
  if (!arr.length) return 0;
  const sorted = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function rms(arr) {
  if (!arr.length) return 0;
  let s = 0;
  for (const v of arr) s += v * v;
  return Math.sqrt(s / arr.length);
}

export function removeDc(arr) {
  const m = mean(arr);
  return arr.map((v) => v - m);
}

export function removeMedian(arr) {
  const m = median(arr);
  return arr.map((v) => v - m);
}

export function hampelDespike(arr, windowRadius = 3, sigma = 6) {
  if (arr.length < windowRadius * 2 + 1) return arr.slice();

  const out = arr.slice();
  for (let i = 0; i < arr.length; i += 1) {
    const lo = Math.max(0, i - windowRadius);
    const hi = Math.min(arr.length, i + windowRadius + 1);
    const local = arr.slice(lo, hi);
    const m = median(local);
    const deviations = local.map((v) => Math.abs(v - m));
    const mad = median(deviations);
    const robustSigma = 1.4826 * mad;

    // MPU6050 gyro range in the sketch is +/-500 deg/s. Values far beyond that
    // are almost certainly serial corruption or sensor startup artifacts.
    const impossibleGyroSpike = Math.abs(arr[i]) > 700;
    const localSpike = robustSigma > 0 && Math.abs(arr[i] - m) > sigma * robustSigma;
    if (impossibleGyroSpike || localSpike) out[i] = m;
  }
  return out;
}

export function applyWindow(arr) {
  const w = hannWindow(arr.length);
  const out = new Array(arr.length);
  for (let i = 0; i < arr.length; i += 1) out[i] = arr[i] * w[i];
  return out;
}

// Placeholder hook point for later: enableBandpass could apply a simple IIR/FIR.
// For prototype, DC removal + windowing is typically sufficient for 2-10 Hz peak.
export function maybeBandpass(arr, _sampleRateHz, enableBandpass) {
  if (!enableBandpass) return arr;
  // Minimal bandpass (very lightweight): remove slow drift again.
  // This is NOT a true band-pass; it's a safe placeholder until you add a real filter.
  // Keeping this conservative avoids distorting the signal in early prototypes.
  return removeDc(arr);
}

