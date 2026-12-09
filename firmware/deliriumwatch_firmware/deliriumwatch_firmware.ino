
/*
  DELIRIUMWATCH LITE - FINAL HARDWARE FIRMWARE

  Hardware:
  Arduino UNO
  MAX30102
  MPU6050 / MPU6500-compatible I2C sensor
  DS18B20
  Red LED, Green LED, Buzzer

  Serial: 115200 baud
  Output: One JSON line per second

  IMPORTANT:
  SpO2 is an experimental, uncalibrated estimate.
  This prototype is NOT a medical diagnostic device.
*/

#include <Wire.h>
#include "MAX30105.h"
#include "heartRate.h"
#include <OneWire.h>
#include <DallasTemperature.h>
#include <math.h>

// ---------------- PIN CONFIGURATION ----------------

#define TEMP_PIN    2
#define RED_LED     9
#define GREEN_LED   10
#define BUZZER_PIN  8

// ---------------- SENSOR OBJECTS ----------------

MAX30105 pulse;

OneWire oneWire(TEMP_PIN);
DallasTemperature temperatureSensor(&oneWire);

// ---------------- SENSOR STATUS ----------------

bool hasPulse = false;
bool hasTemp = false;
bool hasMotion = false;

#define MPU_ADDRESS 0x68

byte mpuIdentity = 0;

// ---------------- PULSE VARIABLES ----------------

const long FINGER_THRESHOLD = 20000;

const byte RATE_N = 4;
byte rates[RATE_N];
byte rateSpot = 0;
byte beatCount = 0;

long lastBeat = 0;
long lastIR = 0;

int beatAvg = 0;

float lastSpo2 = -1;

const int SPO2_WINDOW = 100;

uint32_t redMin = 0xFFFFFFFF;
uint32_t redMax = 0;

uint32_t irMin = 0xFFFFFFFF;
uint32_t irMax = 0;

double redSum = 0;
double irSum = 0;

int spo2Count = 0;

// ---------------- TEMPERATURE ----------------

float currentTemperature = NAN;

unsigned long lastTemperatureRead = 0;

// ---------------- MOTION ----------------

float motionSum = 0;
long motionCount = 0;

unsigned long lastMotionRead = 0;

float currentMotion = -1;

// ---------------- SERIAL TIMING ----------------

unsigned long lastSend = 0;

// =================================================
// MPU I2C FUNCTIONS
// =================================================

bool writeMPURegister(byte reg, byte value) {

  Wire.beginTransmission(MPU_ADDRESS);

  Wire.write(reg);
  Wire.write(value);

  return Wire.endTransmission() == 0;
}

bool readMPURegister(byte reg, byte &value) {

  Wire.beginTransmission(MPU_ADDRESS);
  Wire.write(reg);

  if (Wire.endTransmission(false) != 0) {
    return false;
  }

  if (Wire.requestFrom((uint8_t)MPU_ADDRESS,
                       (uint8_t)1) != 1) {
    return false;
  }

  value = Wire.read();

  return true;
}

bool readMPU16(byte reg, int16_t &value) {

  Wire.beginTransmission(MPU_ADDRESS);
  Wire.write(reg);

  if (Wire.endTransmission(false) != 0) {
    return false;
  }

  if (Wire.requestFrom((uint8_t)MPU_ADDRESS,
                       (uint8_t)2) != 2) {
    return false;
  }

  byte highByte = Wire.read();
  byte lowByte = Wire.read();

  value = (int16_t)((highByte << 8) | lowByte);

  return true;
}

// =================================================
// MPU INITIALIZATION
// =================================================

bool initializeMPU() {

  byte identity = 0;

  if (!readMPURegister(0x75, identity)) {
    Serial.println("# MPU identity register unavailable");
    return false;
  }

  Serial.print("# MPU WHO_AM_I = 0x");
  Serial.println(identity, HEX);

  // MPU6050 = 0x68
  // MPU6500 = 0x70

  if (identity != 0x68 && identity != 0x70) {
    Serial.println("# Unsupported MPU identity");
    return false;
  }

  mpuIdentity = identity;

  // Wake up sensor
  if (!writeMPURegister(0x6B, 0x00)) {
    return false;
  }

  delay(100);

  // Accelerometer range = +/- 8g
  if (!writeMPURegister(0x1C, 0x10)) {
    return false;
  }

  // Digital low-pass filter
  writeMPURegister(0x1A, 0x03);

  // Sample rate divider
  writeMPURegister(0x19, 0x04);

  Serial.println("# MPU motion sensor initialized");

  return true;
}

// =================================================
// MPU MOTION READING
// =================================================

void readMotion() {

  int16_t axRaw, ayRaw, azRaw;

  if (!readMPU16(0x3B, axRaw)) return;
  if (!readMPU16(0x3D, ayRaw)) return;
  if (!readMPU16(0x3F, azRaw)) return;

  // +/- 8g = 4096 LSB per g
  float ax = (axRaw / 4096.0) * 9.80665;
  float ay = (ayRaw / 4096.0) * 9.80665;
  float az = (azRaw / 4096.0) * 9.80665;

  float magnitude = sqrt(
    ax * ax +
    ay * ay +
    az * az
  );

  float movement = fabs(magnitude - 9.80665);

  motionSum += movement;
  motionCount++;
}

// =================================================
// SPO2 WINDOW RESET
// =================================================

void resetSpo2Window() {

  redMin = 0xFFFFFFFF;
  redMax = 0;

  irMin = 0xFFFFFFFF;
  irMax = 0;

  redSum = 0;
  irSum = 0;

  spo2Count = 0;
}

// =================================================
// EXPERIMENTAL SPO2 ESTIMATE
// =================================================

float calculateSpo2() {

  if (spo2Count < SPO2_WINDOW) {
    return -1;
  }

  float redAC = redMax - redMin;
  float irAC = irMax - irMin;

  float redDC = redSum / spo2Count;
  float irDC = irSum / spo2Count;

  if (redAC <= 0 || irAC <= 0 ||
      redDC <= 0 || irDC <= 0) {
    return -1;
  }

  float ratio =
    (redAC / redDC) / (irAC / irDC);

  float result = 110.0 - (25.0 * ratio);

  return constrain(result, 70.0, 100.0);
}

// =================================================
// MAX30102 READING
// =================================================

void readPulse() {

  pulse.check();

  while (pulse.available()) {

    uint32_t red = pulse.getFIFORed();
    uint32_t ir = pulse.getFIFOIR();

    pulse.nextSample();

    lastIR = ir;

    if (ir < FINGER_THRESHOLD) {

      beatAvg = 0;
      beatCount = 0;
      rateSpot = 0;

      lastSpo2 = -1;

      for (byte i = 0; i < RATE_N; i++) {
        rates[i] = 0;
      }

      resetSpo2Window();

      continue;
    }

    if (red < redMin) redMin = red;
    if (red > redMax) redMax = red;

    if (ir < irMin) irMin = ir;
    if (ir > irMax) irMax = ir;

    redSum += red;
    irSum += ir;

    spo2Count++;

    if (spo2Count >= SPO2_WINDOW) {

      lastSpo2 = calculateSpo2();

      resetSpo2Window();
    }

    if (checkForBeat(ir)) {

      long now = millis();

      if (lastBeat > 0) {

        long delta = now - lastBeat;

        float bpm = 60000.0 / delta;

        if (bpm > 30 && bpm < 220) {

          rates[rateSpot] = (byte)bpm;

          rateSpot++;
          rateSpot %= RATE_N;

          if (beatCount < RATE_N) {
            beatCount++;
          }

          int total = 0;

          for (byte i = 0; i < beatCount; i++) {
            total += rates[i];
          }

          beatAvg = total / beatCount;
        }
      }

      lastBeat = now;
    }
  }
}

// =================================================
// TEMPERATURE READING
// =================================================

void readTemperature() {

  temperatureSensor.requestTemperatures();

  float t = temperatureSensor.getTempCByIndex(0);

  if (t != DEVICE_DISCONNECTED_C &&
      !isnan(t) &&
      t > -20 &&
      t < 60) {

    currentTemperature = t;
  }
}

// =================================================
// JSON FIELD OUTPUT
// =================================================

void printField(
  bool &first,
  const char *name,
  float value,
  int decimals
) {

  if (!first) {
    Serial.print(",");
  }

  first = false;

  Serial.print("\"");
  Serial.print(name);
  Serial.print("\":");

  Serial.print(value, decimals);
}

// =================================================
// JSON OUTPUT FOR WEBSITE
// =================================================

void sendJSON() {

  bool first = true;

  bool fingerDetected =
    hasPulse && lastIR >= FINGER_THRESHOLD;

  Serial.print("{");

  if (fingerDetected && beatAvg > 0) {
    printField(first, "hr", beatAvg, 0);
  }

  if (fingerDetected && lastSpo2 > 0) {
    printField(first, "spo2", lastSpo2, 0);
  }

  if (hasTemp && !isnan(currentTemperature)) {
    printField(first, "temp", currentTemperature, 1);
  }

  if (hasMotion && currentMotion >= 0) {
    printField(first, "motion", currentMotion, 2);
  }

  if (hasPulse) {

    printField(
      first,
      "finger",
      fingerDetected ? 1 : 0,
      0
    );

    printField(first, "ir", lastIR, 0);
  }

  Serial.println("}");
}

// =================================================
// SETUP
// =================================================

void setup() {

  Serial.begin(115200);

  pinMode(RED_LED, OUTPUT);
  pinMode(GREEN_LED, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  digitalWrite(RED_LED, LOW);
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(BUZZER_PIN, LOW);

  Wire.begin();
  Wire.setClock(100000);

#ifdef WIRE_HAS_TIMEOUT
  Wire.setWireTimeout(25000, true);
#endif

  Serial.println("# DeliriumWatch Lite starting");

  // Startup confirmation beep
  tone(BUZZER_PIN, 2000, 100);
  delay(150);
  noTone(BUZZER_PIN);

  // MAX30102
  hasPulse = pulse.begin(Wire, I2C_SPEED_STANDARD);

  if (hasPulse) {

    pulse.setup(
      0x3C,
      4,
      2,
      100,
      411,
      16384
    );

    pulse.setPulseAmplitudeRed(0x3F);
    pulse.setPulseAmplitudeIR(0x3F);

    Serial.println("# MAX30102 detected");
  } else {

    Serial.println("# MAX30102 not detected");
  }

  // DS18B20
  temperatureSensor.begin();

  temperatureSensor.setResolution(10);

  temperatureSensor.setWaitForConversion(true);

  readTemperature();

  hasTemp = !isnan(currentTemperature);

  if (hasTemp) {
    Serial.println("# DS18B20 detected");
  } else {
    Serial.println("# DS18B20 not detected");
  }

  // MPU6050 / MPU6500
  hasMotion = initializeMPU();

  // Sensor status
  Serial.print("# sensors pulse=");
  Serial.print(hasPulse);

  Serial.print(" temp=");
  Serial.print(hasTemp);

  Serial.print(" motion=");
  Serial.println(hasMotion);

  // Green means all sensors initialized.
  bool allReady = hasPulse && hasTemp && hasMotion;

  digitalWrite(GREEN_LED, allReady ? HIGH : LOW);
  digitalWrite(RED_LED, allReady ? LOW : HIGH);

  lastTemperatureRead = millis();
  lastMotionRead = millis();
  lastSend = millis();
}

// =================================================
// MAIN LOOP
// =================================================

void loop() {

  if (hasPulse) {
    readPulse();
  }

  if (hasMotion &&
      millis() - lastMotionRead >= 20) {

    lastMotionRead = millis();

    readMotion();
  }

  if (millis() - lastTemperatureRead >= 1000) {

    lastTemperatureRead = millis();

    readTemperature();
  }

  if (millis() - lastSend >= 1000) {

    lastSend = millis();

    if (hasMotion && motionCount > 0) {

      currentMotion = constrain(
        (motionSum / motionCount) / 1.5,
        0.0,
        1.0
      );
    }

    sendJSON();

    motionSum = 0;
    motionCount = 0;
  }
}
