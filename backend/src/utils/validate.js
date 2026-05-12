export function isFiniteNumber(x) {
  return typeof x === "number" && Number.isFinite(x);
}

export function validateImuSample(obj) {
  if (!obj || typeof obj !== "object") return { ok: false, error: "sample is not an object" };
  const required = ["timestamp_ms", "ax", "ay", "az", "gx", "gy", "gz"];
  for (const k of required) {
    if (!(k in obj)) return { ok: false, error: `missing key "${k}"` };
  }
  if (!isFiniteNumber(obj.timestamp_ms)) return { ok: false, error: "timestamp_ms must be a number" };
  for (const k of ["ax", "ay", "az", "gx", "gy", "gz"]) {
    if (!isFiniteNumber(obj[k])) return { ok: false, error: `${k} must be a finite number` };
  }

  const allMotionZero = ["ax", "ay", "az", "gx", "gy", "gz"].every((k) => obj[k] === 0);

  // The Arduino sketch configures MPU6050_RANGE_500_DEG, so larger gyro values
  // indicate corrupted serial bytes or startup artifacts rather than real motion.
  for (const k of ["gx", "gy", "gz"]) {
    if (Math.abs(obj[k]) > 550) return { ok: false, error: `${k} outside expected gyro range` };
  }

  const accelMag = Math.sqrt(obj.ax * obj.ax + obj.ay * obj.ay + obj.az * obj.az);
  if (!allMotionZero && (accelMag < 1 || accelMag > 40)) {
    return { ok: false, error: "accel magnitude outside expected range" };
  }

  return { ok: true, value: obj };
}

