import fs from "fs";
import path from "path";
import { createLogger } from "../utils/logger.js";

const log = createLogger("backup");

function dateKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

export function createSampleBackupService({ enabled, dir }) {
  let stream = null;
  let currentKey = null;
  let resolvedDir = null;

  function ensureStream() {
    if (!enabled) return null;

    const key = dateKey();
    if (stream && currentKey === key) return stream;

    if (stream) {
      stream.end();
      stream = null;
    }

    resolvedDir = path.resolve(process.cwd(), dir || "data");
    fs.mkdirSync(resolvedDir, { recursive: true });

    const filePath = path.join(resolvedDir, `samples-${key}.jsonl`);
    stream = fs.createWriteStream(filePath, { flags: "a" });
    currentKey = key;
    log.info("sample backup enabled", { filePath });
    return stream;
  }

  function append(sample) {
    const s = ensureStream();
    if (!s) return;
    s.write(`${JSON.stringify({ received_at_ms: Date.now(), ...sample })}\n`);
  }

  function close() {
    if (!stream) return;
    stream.end();
    stream = null;
  }

  return { append, close };
}
