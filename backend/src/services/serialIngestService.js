import { SerialPort } from "serialport";
import { ReadlineParser } from "@serialport/parser-readline";
import { createLogger } from "../utils/logger.js";
import { validateImuSample } from "../utils/validate.js";

const log = createLogger("serial");

export function createSerialIngestService({ path, baudRate, onSample, onStatus }) {
  let port = null;
  let parser = null;

  function start() {
    if (!path) {
      onStatus?.({ serialConnected: false, ingestMode: "serial", error: "SERIAL_PORT not set" });
      return;
    }

    port = new SerialPort({ path, baudRate, autoOpen: false });
    port.open((err) => {
      if (err) {
        log.error("failed to open serial port", { path, error: String(err?.message || err) });
        onStatus?.({ serialConnected: false, ingestMode: "serial", error: String(err?.message || err) });
        return;
      }
      log.info("serial port opened", { path, baudRate });
      onStatus?.({ serialConnected: true, ingestMode: "serial", path, baudRate });
    });

    port.on("close", () => {
      log.warn("serial port closed");
      onStatus?.({ serialConnected: false, ingestMode: "serial" });
    });

    port.on("error", (err) => {
      log.error("serial port error", { error: String(err?.message || err) });
      onStatus?.({ serialConnected: false, ingestMode: "serial", error: String(err?.message || err) });
    });

    // Arduino outputs one JSON object per line. This parser splits on '\n'.
    parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));
    parser.on("data", (line) => {
      const trimmed = String(line).trim();
      if (!trimmed) return;

      let obj;
      try {
        obj = JSON.parse(trimmed);
      } catch (e) {
        // If any non-JSON lines appear, they will land here.
        // The Arduino sketch is designed to avoid that in DATA_MODE.
        onStatus?.({ ingestMode: "serial", parseError: true, lastBadLine: trimmed.slice(0, 200) });
        return;
      }

      const v = validateImuSample(obj);
      if (!v.ok) {
        onStatus?.({ ingestMode: "serial", validationError: v.error });
        return;
      }
      onSample?.(v.value);
    });
  }

  function stop() {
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

