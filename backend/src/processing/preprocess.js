import { hannWindow } from "./windowing.js";

export function mean(arr) {
  if (!arr.length) return 0;
  let s = 0;
  for (const v of arr) s += v;
  return s / arr.length;
}

export function removeDc(arr) {
  const m = mean(arr);
  return arr.map((v) => v - m);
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

