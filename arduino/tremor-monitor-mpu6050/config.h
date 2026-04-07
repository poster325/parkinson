#pragma once

// -----------------------------
// Serial + sampling configuration
// -----------------------------
// Keep this in sync with backend .env:
// - BAUD_RATE
// - SAMPLE_RATE_HZ
static const unsigned long BAUD_RATE = 115200;

// Fixed sample rate requirement: 100 Hz => 10 ms period.
static const int SAMPLE_RATE_HZ = 100;
static const unsigned long SAMPLE_PERIOD_US = 1000000UL / SAMPLE_RATE_HZ;

// -----------------------------
// Output mode
// -----------------------------
// DATA_MODE = 1 means:
// - Output ONLY newline-delimited JSON samples.
// - NO debug prints, NO startup banners, nothing else.
//
// This is critical: Node.js parsing assumes every line is valid JSON.
#define DATA_MODE 1

// Number formatting in JSON. 3 decimals keeps lines short and parseable.
static const int JSON_DECIMALS = 3;

