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
  staticDir: frontendDist
});

const httpServer = http.createServer(app);
const wsServer = createWsServer({
  httpServer,
  getStatus: () => statusRef.current,
  getConfig: () => config
});

const broadcaster = createWebsocketBroadcastService({ wsServer, statusRef });

// Buffer enough to cover FFT window + some slack.
const windowSamples = Math.round(config.processing.sampleRateHz * config.processing.fftWindowSeconds);
const bufferCapacity = Math.max(windowSamples * 3, windowSamples + 50);
const buffer = new RollingBuffer(bufferCapacity);

let lastSampleBroadcastAt = 0;
let lastAnalysisAt = 0;

function updateStatus(patch) {
  statusRef.current = { ...statusRef.current, ...patch, clientCount: wsServer.clientCount() };
  broadcaster.sendStatus();
}

function selectGyroValue(sample) {
  if (config.processing.useGyroMagnitude) {
    return Math.sqrt(sample.gx * sample.gx + sample.gy * sample.gy + sample.gz * sample.gz);
  }
  return sample[config.processing.gyroAxis];
}

function onSample(sample) {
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

  const samples = buffer.latest(windowSamples);
  if (samples.length < windowSamples) {
    updateStatus({ fftActive: false });
    return;
  }

  const values = samples.map(selectGyroValue);
  const analysis = computeDominantFrequency({
    values,
    sampleRateHz: config.processing.sampleRateHz,
    windowSeconds: config.processing.fftWindowSeconds,
    bandMinHz: config.processing.freqBandMinHz,
    bandMaxHz: config.processing.freqBandMaxHz,
    axis: config.processing.useGyroMagnitude ? "mag" : config.processing.gyroAxis,
    enableBandpass: config.processing.enableBandpass
  });

  if (!analysis) {
    updateStatus({ fftActive: false });
    return;
  }

  statusRef.current.lastAnalysisAtMs = now;
  updateStatus({ fftActive: true });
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
  updateStatus({ backendRunning: true });
  ingest.start();
});

// Analysis loop: lightweight interval; ingest is event-driven.
setInterval(runAnalysisTick, 10);

process.on("SIGINT", () => {
  log.info("shutting down");
  try {
    ingest.stop();
  } catch {
    // ignore
  }
  process.exit(0);
});

