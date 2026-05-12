import dotenv from "dotenv";

dotenv.config();

function numberFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`Invalid ${name}: expected number, got "${raw}"`);
  }
  return n;
}

function booleanFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return raw.toLowerCase() === "true" || raw === "1" || raw.toLowerCase() === "yes";
}

function stringFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return raw;
}

export function loadConfig() {
  const httpPort = numberFromEnv("HTTP_PORT", 3001);
  const httpHost = stringFromEnv("HTTP_HOST", "localhost");
  const serveFrontend = booleanFromEnv("SERVE_FRONTEND", false);

  const serialMode = stringFromEnv("SERIAL_MODE", "serial"); // serial|sim
  const serialPortPath = stringFromEnv("SERIAL_PORT", "");
  const baudRate = numberFromEnv("BAUD_RATE", 115200);

  const sampleRateHz = numberFromEnv("SAMPLE_RATE_HZ", 100);
  const gyroAxis = stringFromEnv("GYRO_AXIS", "gx"); // gx|gy|gz

  const fftWindowSeconds = numberFromEnv("FFT_WINDOW_SECONDS", 4);
  const freqBandMinHz = numberFromEnv("FREQ_BAND_MIN_HZ", 2);
  const freqBandMaxHz = numberFromEnv("FREQ_BAND_MAX_HZ", 10);
  const analysisHz = numberFromEnv("ANALYSIS_HZ", 15);

  const wsSampleBroadcastHz = numberFromEnv("WS_SAMPLE_BROADCAST_HZ", 20);

  const useGyroMagnitude = booleanFromEnv("USE_GYRO_MAGNITUDE", false);
  const enableBandpass = booleanFromEnv("ENABLE_BANDPASS", false);
  const backupEnabled = booleanFromEnv("BACKUP_ENABLED", true);
  const backupDir = stringFromEnv("BACKUP_DIR", "data");

  if (!["serial", "sim"].includes(serialMode)) {
    throw new Error('SERIAL_MODE must be one of "serial", "sim"');
  }

  if (serialMode === "serial" && !serialPortPath) {
    // Keep runnable without hardware: server starts, but serial won't connect.
    // The UI can still connect and show status.
    // The user can set SERIAL_PORT in .env when ready.
  }
  if (sampleRateHz <= 0) throw new Error("SAMPLE_RATE_HZ must be > 0");
  if (fftWindowSeconds <= 0) throw new Error("FFT_WINDOW_SECONDS must be > 0");
  if (analysisHz <= 0) throw new Error("ANALYSIS_HZ must be > 0");
  if (freqBandMinHz < 0 || freqBandMaxHz <= freqBandMinHz) {
    throw new Error("Invalid frequency band: require 0 <= min < max");
  }
  if (!["gx", "gy", "gz"].includes(gyroAxis)) {
    throw new Error('GYRO_AXIS must be one of "gx", "gy", "gz"');
  }

  const sim = {
    freqHz: numberFromEnv("SIM_FREQ_HZ", 5),
    amplitude: numberFromEnv("SIM_AMPLITUDE", 50),
    noiseStd: numberFromEnv("SIM_NOISE_STD", 2),
    sweep: booleanFromEnv("SIM_SWEEP", false),
    sweepMinHz: numberFromEnv("SIM_SWEEP_MIN_HZ", 2),
    sweepMaxHz: numberFromEnv("SIM_SWEEP_MAX_HZ", 10),
    sweepPeriodS: numberFromEnv("SIM_SWEEP_PERIOD_S", 20)
  };

  return {
    httpPort,
    httpHost,
    serveFrontend,
    serial: {
      mode: serialMode,
      path: serialPortPath,
      baudRate
    },
    processing: {
      sampleRateHz,
      gyroAxis,
      useGyroMagnitude,
      enableBandpass,
      fftWindowSeconds,
      freqBandMinHz,
      freqBandMaxHz,
      analysisHz
    },
    ws: {
      sampleBroadcastHz: wsSampleBroadcastHz
    },
    backup: {
      enabled: backupEnabled,
      dir: backupDir
    },
    sim
  };
}

