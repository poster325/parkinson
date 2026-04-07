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
  return { ok: true, value: obj };
}

