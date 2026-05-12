import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { loadConfig } from "./config/env.js";
import { createExpressApp } from "./http/expressApp.js";
import { createWsServer } from "./ws/wsServer.js";
import { createLogger } from "./utils/logger.js";
import { RollingBuffer } from "./services/rollingBuffer.js";
import { computeDominantFrequency } from "./services/fftService.js";
import { createWebsocketBroadcastService } from "./services/websocketBroadcastService.js";
import { createSerialIngestService } from "./services/serialIngestService.js";
import { createSimulatedIngestService } from "./services/simulatedIngestService.js";
import { createSampleBackupService } from "./services/sampleBackupService.js";

const log = createLogger("main");

const config = loadConfig();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDist = path.resolve(__dirname, "..", "..", "frontend", "dist");

const statusRef = {
  current: {
    backendRunning: true,
    serialConnected: false,
    ingestMode: config.serial.mode,
    lastSampleAtMs: null,
    lastAnalysisAtMs: null,
    fftActive: false,
    clientCount: 0
  }
};

const app = createExpressApp({
  getStatus: () => statusRef.current,
  getConfig: () => config,
  staticDir: frontendDist,
  serveFrontend: config.serveFrontend
});

const httpServer = http.createServer(app);
const wsServer = createWsServer({
  httpServer,
  getStatus: () => statusRef.current,
  getConfig: () => config
});

const broadcaster = createWebsocketBroadcastService({ wsServer, statusRef });
const backup = createSampleBackupService(config.backup);

// Buffer enough to cover FFT window + some slack.
const windowSamples = Math.round(config.processing.sampleRateHz * config.processing.fftWindowSeconds);
const bufferCapacity = Math.max(windowSamples * 3, windowSamples + 50);
const buffer = new RollingBuffer(bufferCapacity);

let lastSampleBroadcastAt = 0;
let lastAnalysisAt = 0;
let lastStatusBroadcastAt = 0;

function updateStatus(patch, { force = false } = {}) {
  statusRef.current = { ...statusRef.current, ...patch, clientCount: wsServer.clientCount() };
  const now = Date.now();
  if (force || now - lastStatusBroadcastAt >= 1000) {
    lastStatusBroadcastAt = now;
    broadcaster.sendStatus();
  }
}

function selectGyroValue(sample) {
  if (config.processing.useGyroMagnitude) {
    return Math.sqrt(sample.gx * sample.gx + sample.gy * sample.gy + sample.gz * sample.gz);
  }
  return sample[config.processing.gyroAxis];
}

function chooseBestGyroAnalysis(samples, sampleRateHz) {
  if (config.processing.useGyroMagnitude) {
    return computeDominantFrequency({
      values: samples.map(selectGyroValue),
      sampleRateHz,
      windowSeconds: samples.length / sampleRateHz,
      bandMinHz: config.processing.freqBandMinHz,
      bandMaxHz: config.processing.freqBandMaxHz,
      axis: "mag",
      enableBandpass: config.processing.enableBandpass
    });
  }

  const analyses = ["gx", "gy", "gz"]
    .map((axis) =>
      computeDominantFrequency({
        values: samples.map((sample) => sample[axis]),
        sampleRateHz,
        windowSeconds: samples.length / sampleRateHz,
        bandMinHz: config.processing.freqBandMinHz,
        bandMaxHz: config.processing.freqBandMaxHz,
        axis,
        enableBandpass: config.processing.enableBandpass
      })
    )
    .filter(Boolean);

  if (!analyses.length) return null;

  return analyses.reduce((best, current) => {
    const bestScore = (best.signalRms ?? 0) * Math.max(best.confidence ?? 0, 1);
    const currentScore = (current.signalRms ?? 0) * Math.max(current.confidence ?? 0, 1);
    return currentScore > bestScore ? current : best;
  });
}

function estimateSampleRateHz(samples) {
  const diffs = [];
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1].timestamp_ms;
    const next = samples[i].timestamp_ms;
    const dt = next - prev;
    if (Number.isFinite(dt) && dt > 0 && dt < 1000) diffs.push(dt);
  }
  if (diffs.length < 5) return config.processing.sampleRateHz;

  diffs.sort((a, b) => a - b);
  const medianDtMs = diffs[Math.floor(diffs.length / 2)];
  const hz = 1000 / medianDtMs;
  return Number.isFinite(hz) && hz > 0 ? hz : config.processing.sampleRateHz;
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function axisMotionRms(samples, axis) {
  const values = samples.map((sample) => sample[axis]).filter(Number.isFinite);
  const center = median(values);
  let sum = 0;
  for (const v of values) sum += (v - center) * (v - center);
  return values.length ? Math.sqrt(sum / values.length) : 0;
}

function totalGyroMotionRms(samples) {
  const gx = axisMotionRms(samples, "gx");
  const gy = axisMotionRms(samples, "gy");
  const gz = axisMotionRms(samples, "gz");
  return Math.sqrt(gx * gx + gy * gy + gz * gz);
}

function suppressStationaryFrequency(analysis, samples) {
  const motionRms = totalGyroMotionRms(samples);
  const stationaryThreshold = 0.35;
  const tooWeak = motionRms < stationaryThreshold || (analysis?.signalRms ?? 0) < 0.12;
  if (!tooWeak) return { ...analysis, motionRms };

  return {
    ...analysis,
    dominantFrequencyHz: 0,
    peakMagnitude: 0,
    confidence: 0,
    reliable: false,
    reason: "stationary",
    motionRms
  };
}

function onSample(sample) {
  backup.append(sample);
  buffer.push(sample);
  statusRef.current.lastSampleAtMs = Date.now();

  // Broadcast raw samples at a throttled rate (UI friendliness).
  const now = Date.now();
  const minPeriodMs = 1000 / config.ws.sampleBroadcastHz;
  if (now - lastSampleBroadcastAt >= minPeriodMs) {
    lastSampleBroadcastAt = now;
    broadcaster.sendSample(sample);
  }
}

function runAnalysisTick() {
  const now = Date.now();
  const minPeriodMs = 1000 / config.processing.analysisHz;
  if (now - lastAnalysisAt < minPeriodMs) return;
  lastAnalysisAt = now;

  if (!statusRef.current.lastSampleAtMs || now - statusRef.current.lastSampleAtMs > 8000) {
    statusRef.current = { ...statusRef.current, fftActive: false, clientCount: wsServer.clientCount() };
    broadcaster.sendAnalysis({
      dominantFrequencyHz: 0,
      peakMagnitude: 0,
      confidence: 0,
      axis: config.processing.useGyroMagnitude ? "mag" : config.processing.gyroAxis,
      samplingRateHz: config.processing.sampleRateHz,
      windowSeconds: config.processing.fftWindowSeconds,
      band: { minHz: config.processing.freqBandMinHz, maxHz: config.processing.freqBandMaxHz },
      reliable: false,
      reason: "serial_data_stalled"
    });
    return;
  }

  const samples = buffer.latest(windowSamples);
  if (samples.length < windowSamples) {
    updateStatus({ fftActive: statusRef.current.serialConnected });
    broadcaster.sendAnalysis({
      dominantFrequencyHz: 0,
      peakMagnitude: 0,
      confidence: 0,
      axis: config.processing.useGyroMagnitude ? "mag" : config.processing.gyroAxis,
      samplingRateHz: config.processing.sampleRateHz,
      windowSeconds: config.processing.fftWindowSeconds,
      band: { minHz: config.processing.freqBandMinHz, maxHz: config.processing.freqBandMaxHz },
      reliable: false,
      reason: "warming_up"
    });
    return;
  }

  const sampleRateHz = estimateSampleRateHz(samples);
  const analysis = suppressStationaryFrequency(chooseBestGyroAnalysis(samples, sampleRateHz), samples);

  if (!analysis) {
    updateStatus({ fftActive: false });
    return;
  }

  statusRef.current.lastAnalysisAtMs = now;
  statusRef.current = { ...statusRef.current, fftActive: true, clientCount: wsServer.clientCount() };
  broadcaster.sendAnalysis(analysis);
}

// Ingest selection: serial or simulator.
const ingest =
  config.serial.mode === "sim"
    ? createSimulatedIngestService({
        sampleRateHz: config.processing.sampleRateHz,
        simConfig: config.sim,
        onSample,
        onStatus: (s) => updateStatus({ ...s })
      })
    : createSerialIngestService({
        path: config.serial.path,
        baudRate: config.serial.baudRate,
        onSample,
        onStatus: (s) => updateStatus({ ...s })
      });

httpServer.listen(config.httpPort, config.httpHost, () => {
  log.info("server listening", { httpHost: config.httpHost, httpPort: config.httpPort, ws: "same-port" });
  updateStatus({ backendRunning: true }, { force: true });
  ingest.start();
});

// Analysis loop: lightweight interval; ingest is event-driven.
setInterval(runAnalysisTick, 10);

process.on("SIGINT", () => {
  log.info("shutting down");
  try {
    ingest.stop();
    backup.close();
  } catch {
    // ignore
  }
  process.exit(0);
});

