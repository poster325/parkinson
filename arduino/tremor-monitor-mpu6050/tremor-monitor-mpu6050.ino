// MPU6050 -> Serial JSON streamer (Arduino UNO)
//
// Goal: stream newline-delimited JSON for the Node backend + web dashboard.
//
// Hardware (your wiring):
// - MPU6050 SDA -> A4 (UNO SDA)
// - MPU6050 SCL -> A5 (UNO SCL)

#include <Wire.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_Sensor.h>

// =====================
// Settings (must match backend/.env)
// =====================
static const unsigned long BAUD_RATE = 115200;
// Start at a conservative rate to ensure reliable USB serial throughput on UNO.
// If everything works, you can raise this back to 100.
static const int SAMPLE_RATE_HZ = 50;
static const unsigned long SAMPLE_PERIOD_US = 1000000UL / SAMPLE_RATE_HZ;
static const int JSON_DECIMALS = 3;

Adafruit_MPU6050 mpu;
static unsigned long nextSampleUs = 0;
static int zeroReadStreak = 0;

static bool beginAndConfigureMpu() {
  if (!mpu.begin()) return false;

  // Reasonable defaults; can tweak later.
  mpu.setAccelerometerRange(MPU6050_RANGE_8_G);
  mpu.setGyroRange(MPU6050_RANGE_500_DEG);
  mpu.setFilterBandwidth(MPU6050_BAND_21_HZ);
  zeroReadStreak = 0;
  return true;
}

static void writeJsonSampleLine(
  unsigned long timestampMs,
  float ax, float ay, float az,
  float gxDeg, float gyDeg, float gzDeg
) {
  // IMPORTANT: backend expects ONE valid JSON object per line and nothing else.
  //
  // NOTE: On Arduino UNO (AVR), printf/snprintf typically does NOT support %f,
  // so we build JSON using Serial.print to ensure floats are printed correctly.
  Serial.print("{\"timestamp_ms\":");
  Serial.print(timestampMs);
  Serial.print(",\"ax\":");
  Serial.print(ax, JSON_DECIMALS);
  Serial.print(",\"ay\":");
  Serial.print(ay, JSON_DECIMALS);
  Serial.print(",\"az\":");
  Serial.print(az, JSON_DECIMALS);
  Serial.print(",\"gx\":");
  Serial.print(gxDeg, JSON_DECIMALS);
  Serial.print(",\"gy\":");
  Serial.print(gyDeg, JSON_DECIMALS);
  Serial.print(",\"gz\":");
  Serial.print(gzDeg, JSON_DECIMALS);
  Serial.println("}");
}

void setup() {
  Serial.begin(BAUD_RATE);
  // When the host opens the serial port, UNO typically resets.
  // Give the host a moment to finish re-opening the port before streaming.
  delay(1500);

  // UNO uses fixed I2C pins (A4/A5). No pin args needed.
  Wire.begin();
  Wire.setClock(400000); // 400kHz

  if (!beginAndConfigureMpu()) {
    while (true) delay(1000);
  }

  nextSampleUs = micros() + SAMPLE_PERIOD_US;
}

void loop() {
  const unsigned long nowUs = micros();
  if ((long)(nowUs - nextSampleUs) < 0) return;
  nextSampleUs += SAMPLE_PERIOD_US;

  sensors_event_t accel, gyro, temp;
  mpu.getEvent(&accel, &gyro, &temp);

  const unsigned long tMs = millis();

  // Adafruit gyro is rad/s -> convert to deg/s (for readability / tremor analysis)
  const float RAD_PER_SEC_TO_DEG_PER_SEC = 57.29577951308232f;
  const float gxDeg = gyro.gyro.x * RAD_PER_SEC_TO_DEG_PER_SEC;
  const float gyDeg = gyro.gyro.y * RAD_PER_SEC_TO_DEG_PER_SEC;
  const float gzDeg = gyro.gyro.z * RAD_PER_SEC_TO_DEG_PER_SEC;

  // Accel is already m/s^2.
  const float ax = accel.acceleration.x;
  const float ay = accel.acceleration.y;
  const float az = accel.acceleration.z;

  if (ax == 0.0f && ay == 0.0f && az == 0.0f && gxDeg == 0.0f && gyDeg == 0.0f && gzDeg == 0.0f) {
    zeroReadStreak += 1;
    if (zeroReadStreak >= 10) {
      beginAndConfigureMpu();
      nextSampleUs = micros() + SAMPLE_PERIOD_US;
    }
  } else {
    zeroReadStreak = 0;
  }

  writeJsonSampleLine(tMs, ax, ay, az, gxDeg, gyDeg, gzDeg);

  // Catch-up protection if USB/loop stalls: avoid bursts.
  const unsigned long afterUs = micros();
  if ((long)(afterUs - nextSampleUs) > (long)SAMPLE_PERIOD_US) {
    nextSampleUs = afterUs + SAMPLE_PERIOD_US;
  }
}
