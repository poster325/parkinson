import { SerialPort } from "serialport";
import { ReadlineParser } from "@serialport/parser-readline";
import { createLogger } from "../utils/logger.js";
import { validateImuSample } from "../utils/validate.js";

const log = createLogger("serial");

export function createSerialIngestService({ path, baudRate, onSample, onStatus }) {
  let port = null;
  let parser = null;
  let lineCount = 0;
  let lastLineAtMs = null;
  let reconnectTimer = null;
  let staleWatchTimer = null;
  let stopped = false;
  let hasParseError = false;
  let hasValidationError = false;

  function scheduleReconnect(reason) {
    if (stopped) return;
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      log.info("reconnecting serial port", { path, reason });
      openPort();
    }, 2000);
  }

  function startStaleWatch() {
    clearInterval(staleWatchTimer);
    staleWatchTimer = setInterval(() => {
      if (stopped || !port?.isOpen) return;
      const now = Date.now();
      if (lastLineAtMs && now - lastLineAtMs > 5000) {
        log.warn("serial data stalled; reopening port", { path, lastLineAtMs });
        lastLineAtMs = null;
        onStatus?.({
          serialConnected: false,
          ingestMode: "serial",
          error: "Serial data stalled; reconnecting"
        });
        try {
          if (port?.isOpen) port.close();
        } catch {
          // The reconnect timer below will still try to recover.
        }
        scheduleReconnect("data stalled");
      }
    }, 1000);
  }

  function openPort() {
    if (!path) {
      onStatus?.({ serialConnected: false, ingestMode: "serial", error: "SERIAL_PORT not set" });
      return;
    }

    try {
      parser?.removeAllListeners();
      port?.removeAllListeners();
      if (port?.isOpen) port.close();
    } catch {
      // ignore cleanup errors before reconnect
    }

    port = new SerialPort({ path, baudRate, autoOpen: false });
    port.open((err) => {
      if (err) {
        log.error("failed to open serial port", { path, error: String(err?.message || err) });
        onStatus?.({ serialConnected: false, ingestMode: "serial", error: String(err?.message || err) });
        scheduleReconnect("open failed");
        return;
      }
      log.info("serial port opened", { path, baudRate });
      lineCount = 0;
      lastLineAtMs = null;
      startStaleWatch();
      onStatus?.({
        serialConnected: true,
        ingestMode: "serial",
        path,
        baudRate,
        error: null,
        parseError: false,
        validationError: null
      });
    });

    port.on("close", () => {
      log.warn("serial port closed");
      onStatus?.({ serialConnected: false, ingestMode: "serial" });
      scheduleReconnect("closed");
    });

    port.on("error", (err) => {
      log.error("serial port error", { error: String(err?.message || err) });
      onStatus?.({ serialConnected: false, ingestMode: "serial", error: String(err?.message || err) });
      scheduleReconnect("error");
    });

    // Arduino outputs one JSON object per line. This parser splits on '\n'.
    parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));
    parser.on("data", (line) => {
      const trimmed = String(line).trim();
      if (!trimmed) return;

      lineCount += 1;
      lastLineAtMs = Date.now();
      if (lineCount === 1) {
        log.info("first serial line received", { preview: trimmed.slice(0, 120) });
      } else if (lineCount % 200 === 0) {
        log.info("serial ingest heartbeat", { lines: lineCount, lastLineAtMs });
      }

      let obj;
      try {
        const start = trimmed.indexOf("{");
        const end = trimmed.lastIndexOf("}");
        const jsonText = start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed;
        obj = JSON.parse(jsonText);
      } catch (e) {
        // If any non-JSON lines appear, they will land here.
        // The Arduino sketch is designed to avoid that in DATA_MODE.
        hasParseError = true;
        onStatus?.({ ingestMode: "serial", parseError: true, lastBadLine: trimmed.slice(0, 200) });
        return;
      }

      const v = validateImuSample(obj);
      if (!v.ok) {
        hasValidationError = true;
        onStatus?.({ ingestMode: "serial", validationError: v.error });
        return;
      }
      if (hasParseError || hasValidationError) {
        hasParseError = false;
        hasValidationError = false;
        onStatus?.({
          ingestMode: "serial",
          parseError: false,
          validationError: null,
          lastBadLine: null
        });
      }
      onSample?.(v.value);
    });
  }

  function start() {
    stopped = false;
    openPort();
  }

  function stop() {
    stopped = true;
    clearTimeout(reconnectTimer);
    clearInterval(staleWatchTimer);
    try {
      parser?.removeAllListeners();
    } catch {
      // ignore
    }
    try {
      port?.close();
    } catch {
      // ignore
    }
    port = null;
    parser = null;
  }

  return { start, stop };
}

