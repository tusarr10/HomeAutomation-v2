#ifndef HW_DIAG_H
#define HW_DIAG_H

#if FEATURE_HW_DIAGNOSTICS

#include <Arduino.h>
#include <ArduinoJson.h>
#include "config.h"

#define DIAG_EVENT_CAPACITY   40
#define DIAG_EVENT_MSG_LEN    96
#define DIAG_POLL_INTERVAL_MS 50

enum DiagRailMode {
    DIAG_RAIL_3V3 = 0,
    DIAG_RAIL_5V  = 1
};

struct DiagEventEntry {
    uint32_t uptimeMs;
    char clockTime[16];
    uint8_t rail;       // 0 = 3.3V, 1 = 5V
    uint8_t severity;   // 0 = INFO, 1 = WARN, 2 = FAULT
    char message[DIAG_EVENT_MSG_LEN];
};

struct RailTestStats {
    uint32_t samples;
    uint32_t i2cErrors;
    uint32_t sdaStuckCount;
    uint32_t sclStuckCount;
    uint32_t porResets;
    uint32_t pinMismatches;
    uint32_t gpioGlitches;
    uint32_t voltageDips;
    float minVolt;
    float maxVolt;
    uint32_t lastFaultMs;
    char lastFault[64];
};

class HwDiagEngine {
public:
    static HwDiagEngine& getInstance();

    void begin();
    void loop();

    void setRailMode(DiagRailMode mode);
    DiagRailMode getRailMode() const { return _railMode; }

    void setConfig(float adcScale, float adcDipThreshold, bool autoResync);
    void resetStats();
    bool resyncPcfOutputs();

    void toJson(JsonDocument& doc) const;

private:
    HwDiagEngine();

    void addEvent(uint8_t severity, const String& msg);
    void addEventP(uint8_t severity, PGM_P fmt, ...);
    void resetRailStats(RailTestStats& s);
    void sampleAdc();
    void pollPcf8574();
    void pollNativeGpio();

    DiagRailMode _railMode;
    RailTestStats _stats3v3;
    RailTestStats _stats5v;

    unsigned long _lastPollMs;
    bool _initialized;

    // Live PCF8574 snapshot
    bool _i2cOk;
    uint8_t _lastWireErr;
    uint8_t _expectedByte;
    uint8_t _actualByte;
    bool _sdaIdleHigh;
    bool _sclIdleHigh;
    bool _inFaultState;
    bool _autoResync;

    // Live A0 snapshot
    int _rawAdc;
    float _pinVolt;
    float _scaledVolt;
    float _adcScale;
    float _adcDipThreshold;
    bool _inVoltageDip;

    // Native GPIO glitch check (D3 / GPIO0)
    int _lastD3Level;

    // Timestamped event ring buffer
    DiagEventEntry _events[DIAG_EVENT_CAPACITY];
    size_t _eventHead;
    size_t _eventCount;
};

#endif // FEATURE_HW_DIAGNOSTICS
#endif // HW_DIAG_H
