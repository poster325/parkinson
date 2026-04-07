import { createLogger } from "../utils/logger.js";

const log = createLogger("sim");

function randn() {
  // Box–Muller transform
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

export function createSimulatedIngestService({ sampleRateHz, simConfig, onSample, onStatus }) {
  let timer = null;
  let running = false;
  let t0 = Date.now();

  function currentFreqHz(tSec) {
    if (!simConfig.sweep) return simConfig.freqHz;
    const minF = simConfig.sweepMinHz;
    const maxF = simConfig.sweepMaxHz;
    const period = Math.max(1e-6, simConfig.sweepPeriodS);
    // Smooth sweep using a sine mapped to [min,max]
    const phase = (2 * Math.PI * (tSec % period)) / period;
    const s = 0.5 * (1 + Math.sin(phase));
    return minF + s * (maxF - minF);
  }

  function start() {
    if (running) return;
    running = true;
    t0 = Date.now();
    onStatus?.({ serialConnected: true, ingestMode: "sim" });
    log.info("simulator started", { sampleRateHz });

    const dtMs = 1000 / sampleRateHz;
    timer = setInterval(() => {
      const now = Date.now();
      const tSec = (now - t0) / 1000;
      const f = currentFreqHz(tSec);
      const amp = simConfig.amplitude;
      const noise = simConfig.noiseStd;

      // Simulate tremor primarily on gx. Values in deg/s-ish range.
      const gx =
        amp * Math.sin(2 * Math.PI * f * tSec) +
        0.25 * amp * Math.sin(2 * Math.PI * (2 * f) * tSec) +
        noise * randn();

      // Smaller components on other axes for realism.
      const gy = 0.15 * amp * Math.sin(2 * Math.PI * (f + 0.4) * tSec) + 0.8 * noise * randn();
      const gz = 0.10 * amp * Math.sin(2 * Math.PI * (f - 0.3) * tSec) + 0.8 * noise * randn();

      // Accel: near-gravity on z with small tremor-induced vibration.
      const az = 9.81 + 0.10 * Math.sin(2 * Math.PI * f * tSec) + 0.05 * noise * randn();
      const ax = 0.05 * Math.sin(2 * Math.PI * (f + 0.2) * tSec) + 0.03 * noise * randn();
      const ay = 0.05 * Math.sin(2 * Math.PI * (f - 0.2) * tSec) + 0.03 * noise * randn();

      onSample?.({
        timestamp_ms: now,
        ax: clamp(ax, -20, 20),
        ay: clamp(ay, -20, 20),
        az: clamp(az, -40, 40),
        gx: clamp(gx, -2000, 2000),
        gy: clamp(gy, -2000, 2000),
        gz: clamp(gz, -2000, 2000)
      });
    }, dtMs);
  }

  function stop() {
    if (!running) return;
    running = false;
    clearInterval(timer);
    timer = null;
    onStatus?.({ serialConnected: false, ingestMode: "sim" });
    log.info("simulator stopped");
  }

  return { start, stop };
}

