#include <Wire.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>

#include "config.h"

// This sketch is intentionally "data-only" when DATA_MODE=1:
// It outputs exactly one JSON object per line at a fixed rate.
//
// Library choice:
// - Uses Adafruit_MPU6050 (install via Arduino IDE Library Manager).
//
// Units (important for downstream processing):
// - Acceleration from getEvent(): meters per second squared (m/s^2).
// - Gyro from getEvent(): radians per second (rad/s), converted below to degrees per second (deg/s)
//   to match typical tremor analysis expectations.
//
// If you prefer using raw values and applying your own scaling/calibration, swap the library or
// adapt the conversion here, but keep the JSON keys stable for the Node.js parser.

Adafruit_MPU6050 mpu;

static unsigned long nextSampleUs = 0;

// Write one JSON line using snprintf to avoid dynamic String allocations.
static void writeJsonSampleLine(
  unsigned long timestampMs,
  float ax, float ay, float az,
  float gxDeg, float gyDeg, float gzDeg
) {
  // 128 is enough for a single-line JSON with 7 numeric fields at 3 decimals.
  char line[160];

  // Note: Using fixed decimals makes parsing consistent and keeps bandwidth predictable.
  // Example:
  // {"timestamp_ms":123456,"ax":0.120,"ay":-0.030,"az":9.810,"gx":4.210,"gy":-2.100,"gz":0.420}
  //
  // The backend assumes every line is standalone JSON and ends with '\n'.
  snprintf(
    line,
    sizeof(line),
    "{\"timestamp_ms\":%lu,\"ax\":%.*f,\"ay\":%.*f,\"az\":%.*f,\"gx\":%.*f,\"gy\":%.*f,\"gz\":%.*f}\n",
    timestampMs,
    JSON_DECIMALS, ax,
    JSON_DECIMALS, ay,
    JSON_DECIMALS, az,
    JSON_DECIMALS, gxDeg,
    JSON_DECIMALS, gyDeg,
    JSON_DECIMALS, gzDeg
  );

  Serial.print(line);
}

static void failHard() {
  // In DATA_MODE we cannot print errors without corrupting the data stream.
  // So we "fail hard" by halting. (You can observe the failure in the Serial Monitor
  // only if you temporarily set DATA_MODE=0.)
  while (true) {
    delay(1000);
  }
}

void setup() {
  Serial.begin(BAUD_RATE);

  // Wait briefly for Serial on boards that support it (e.g., Leonardo/Micro).
  // Do NOT print banners in DATA_MODE.
  unsigned long startWait = millis();
  while (!Serial && (millis() - startWait < 1500)) {
    delay(10);
  }

  Wire.begin();

  if (!mpu.begin()) {
    failHard();
  }

  // Sensor configuration:
  // - Ranges affect scale and noise; adjust if you clip.
  // - Bandwidth acts as a low-pass filter inside the sensor.
  //
  // For tremor monitoring (2-10 Hz), we generally want low noise and no clipping.
  // These are safe defaults for many setups:
  mpu.setAccelerometerRange(MPU6050_RANGE_8_G);
  mpu.setGyroRange(MPU6050_RANGE_500_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);

  // Fixed-rate sampler: schedule first sample "now + period" to stabilize timing.
  nextSampleUs = micros() + SAMPLE_PERIOD_US;
}

void loop() {
  const unsigned long nowUs = micros();

  // Fixed interval sampling at 100 Hz.
  // Using micros-based scheduling reduces drift compared to delay().
  if ((long)(nowUs - nextSampleUs) < 0) {
    // Not yet time to sample.
    return;
  }

  // Schedule next sample. Using += keeps a stable cadence even if one cycle is late.
  nextSampleUs += SAMPLE_PERIOD_US;

  sensors_event_t accel;
  sensors_event_t gyro;
  sensors_event_t temp;
  mpu.getEvent(&accel, &gyro, &temp);

  const unsigned long tMs = millis();

  // Gyro conversion:
  // Adafruit_MPU6050 returns gyro in rad/s.
  // Convert to deg/s for readability and typical tremor analysis.
  const float RAD_TO_DEG = 57.29577951308232f;
  const float gxDeg = gyro.gyro.x * RAD_TO_DEG;
  const float gyDeg = gyro.gyro.y * RAD_TO_DEG;
  const float gzDeg = gyro.gyro.z * RAD_TO_DEG;

  // Accel is already in m/s^2.
  const float ax = accel.acceleration.x;
  const float ay = accel.acceleration.y;
  const float az = accel.acceleration.z;

  // Calibration note:
  // - If your dominant frequency estimate looks noisy, consider:
  //   1) Keeping the sensor still and measuring gyro bias (DC offset),
  //   2) Subtracting that bias here, or
  //   3) Letting the backend remove DC offset (it should, before FFT).
  //
  // For this prototype, we stream raw scaled readings and let the backend do DC removal.

  writeJsonSampleLine(tMs, ax, ay, az, gxDeg, gyDeg, gzDeg);

  // Catch-up protection: if we fell behind by more than one period (USB hiccup),
  // resync to avoid a long burst of samples that can overwhelm the host.
  const unsigned long afterUs = micros();
  if ((long)(afterUs - nextSampleUs) > (long)SAMPLE_PERIOD_US) {
    nextSampleUs = afterUs + SAMPLE_PERIOD_US;
  }
}

