#include "hw_diag.h"

#if FEATURE_HW_DIAGNOSTICS

#include <stdarg.h>
#include <Wire.h>
#include "gpio_manager.h"
#include "automation.h"
#include "storage_manager.h"
#include "wifi_manager.h"
#if FEATURE_PCF8574
#include "drivers/pcf8574_driver.h"
#endif

static const char* wireErrDesc(uint8_t err) {
    switch (err) {
        case 0: return "OK";
        case 1: return "Data too long";
        case 2: return "Address NACK";
        case 3: return "Data NACK";
        case 4: return "Bus Error";
        case 5: return "Read Timeout";
        default: return "Unknown";
    }
}

HwDiagEngine::HwDiagEngine()
    : _railMode(DIAG_RAIL_3V3),
      _lastPollMs(0),
      _initialized(false),
      _i2cOk(false),
      _lastWireErr(0),
      _expectedByte(0xFF),
      _actualByte(0xFF),
      _sdaIdleHigh(true),
      _sclIdleHigh(true),
      _inFaultState(false),
      _autoResync(false),
      _rawAdc(0),
      _pinVolt(0.0f),
      _scaledVolt(0.0f),
      _adcScale(1.0f),
      _adcDipThreshold(0.0f),
      _inVoltageDip(false),
      _lastD3Level(-1),
      _eventHead(0),
      _eventCount(0) {
    resetRailStats(_stats3v3);
    resetRailStats(_stats5v);
}

HwDiagEngine& HwDiagEngine::getInstance() {
    static HwDiagEngine instance;
    return instance;
}

void HwDiagEngine::resetRailStats(RailTestStats& s) {
    s.samples = 0;
    s.i2cErrors = 0;
    s.sdaStuckCount = 0;
    s.sclStuckCount = 0;
    s.porResets = 0;
    s.pinMismatches = 0;
    s.gpioGlitches = 0;
    s.voltageDips = 0;
    s.minVolt = 99.0f;
    s.maxVolt = 0.0f;
    s.lastFaultMs = 0;
    s.lastFault[0] = '\0';
}

void HwDiagEngine::addEvent(uint8_t severity, const String& msg) {
    DiagEventEntry& entry = _events[_eventHead];
    entry.uptimeMs = millis();
    entry.rail = (uint8_t)_railMode;
    entry.severity = severity;

    if (AutomationEngine::getInstance().isTimeSynced()) {
        String ft = AutomationEngine::getInstance().getFormattedTime();
        // Extract HH:MM:SS from "YYYY-MM-DD HH:MM:SS (...)"
        int sp = ft.indexOf(' ');
        if (sp > 0 && ft.length() >= (unsigned int)(sp + 9)) {
            String t = ft.substring(sp + 1, sp + 9);
            strncpy(entry.clockTime, t.c_str(), sizeof(entry.clockTime) - 1);
            entry.clockTime[sizeof(entry.clockTime) - 1] = '\0';
        } else {
            snprintf_P(entry.clockTime, sizeof(entry.clockTime), PSTR("+%lus"), (unsigned long)(entry.uptimeMs / 1000UL));
        }
    } else {
        snprintf_P(entry.clockTime, sizeof(entry.clockTime), PSTR("+%lus"), (unsigned long)(entry.uptimeMs / 1000UL));
    }

    strncpy(entry.message, msg.c_str(), DIAG_EVENT_MSG_LEN - 1);
    entry.message[DIAG_EVENT_MSG_LEN - 1] = '\0';

    _eventHead = (_eventHead + 1) % DIAG_EVENT_CAPACITY;
    if (_eventCount < DIAG_EVENT_CAPACITY) {
        _eventCount++;
    }

    if (severity >= 2) {
        RailTestStats& cur = (_railMode == DIAG_RAIL_3V3) ? _stats3v3 : _stats5v;
        cur.lastFaultMs = entry.uptimeMs;
        strncpy(cur.lastFault, entry.message, sizeof(cur.lastFault) - 1);
        cur.lastFault[sizeof(cur.lastFault) - 1] = '\0';
    }

    Serial.printf_P(PSTR("[HW-DIAG][%s][%s] %s\n"),
                    (_railMode == DIAG_RAIL_3V3) ? "3.3V" : "5V",
                    (severity == 2) ? "FAULT" : ((severity == 1) ? "WARN" : "INFO"),
                    entry.message);
}

void HwDiagEngine::addEventP(uint8_t severity, PGM_P fmt, ...) {
    char buf[DIAG_EVENT_MSG_LEN];
    va_list args;
    va_start(args, fmt);
    vsnprintf_P(buf, sizeof(buf), fmt, args);
    va_end(args);
    addEvent(severity, String(buf));
}

void HwDiagEngine::begin() {
    _initialized = true;
    _lastPollMs = millis();

    String rst = ESP.getResetReason();
    addEventP(0, PSTR("DEV Monitor active | Reset=%s | Boot#%u"),
              rst.c_str(), (unsigned int)StorageManager::getInstance().getBootCount());

#if FEATURE_PCF8574
    if (GpioManager::getInstance().isI2cEnabled()) {
        _expectedByte = Pcf8574Driver::getInstance().getOutputByte();
        uint8_t txErr = 0;
        uint8_t actual = 0xFF;
        _i2cOk = Pcf8574Driver::getInstance().readInputsRaw(actual, txErr);
        _actualByte = actual;
        _lastWireErr = txErr;
        addEventP(_i2cOk ? 0 : 2, PSTR("PCF8574 @ 0x%02X %s (exp=0x%02X act=0x%02X)"),
                  Pcf8574Driver::getInstance().getAddress(),
                  _i2cOk ? "ONLINE" : "OFFLINE",
                  _expectedByte, _actualByte);
    }
#endif
}

void HwDiagEngine::setRailMode(DiagRailMode mode) {
    if (_railMode != mode) {
        _railMode = mode;
        _inFaultState = false;
        _inVoltageDip = false;
        addEventP(0, PSTR("Switched active test tag to %s"),
                  (mode == DIAG_RAIL_3V3) ? "3.3V" : "5V");
    }
}

void HwDiagEngine::setConfig(float adcScale, float adcDipThreshold, bool autoResync) {
    if (adcScale >= 0.1f && adcScale <= 20.0f) {
        _adcScale = adcScale;
    }
    if (adcDipThreshold >= 0.0f && adcDipThreshold <= 12.0f) {
        _adcDipThreshold = adcDipThreshold;
    }
    _autoResync = autoResync;
    addEventP(0, PSTR("Config updated: scale=%.2f dipThresh=%.2fV autoResync=%s"),
              _adcScale, _adcDipThreshold, _autoResync ? "ON" : "OFF");
}

void HwDiagEngine::resetStats() {
    resetRailStats(_stats3v3);
    resetRailStats(_stats5v);
    _eventHead = 0;
    _eventCount = 0;
    _inFaultState = false;
    _inVoltageDip = false;
    addEventP(0, PSTR("Counters and diagnostic logs cleared"));
}

bool HwDiagEngine::resyncPcfOutputs() {
#if FEATURE_PCF8574
    if (!GpioManager::getInstance().isI2cEnabled()) return false;
    uint8_t expByte = Pcf8574Driver::getInstance().getOutputByte();
    bool ok = Pcf8574Driver::getInstance().writeByte(expByte);
    _expectedByte = expByte;
    if (ok) {
        uint8_t txErr = 0;
        Pcf8574Driver::getInstance().readInputsRaw(_actualByte, txErr);
        _i2cOk = (txErr == 0);
        _lastWireErr = txErr;
        _inFaultState = false;
        addEventP(0, PSTR("Manual re-sync wrote 0x%02X to PCF8574"), expByte);
    } else {
        addEventP(2, PSTR("Manual re-sync FAILED on 0x%02X"), Pcf8574Driver::getInstance().getAddress());
    }
    return ok;
#else
    return false;
#endif
}

void HwDiagEngine::sampleAdc() {
    long sum = 0;
    for (int i = 0; i < 4; i++) {
        sum += analogRead(A0);
    }
    _rawAdc = (int)(sum / 4);
    _pinVolt = ((float)_rawAdc * 3.3f) / 1024.0f;
    _scaledVolt = _pinVolt * _adcScale;

    RailTestStats& cur = (_railMode == DIAG_RAIL_3V3) ? _stats3v3 : _stats5v;
    if (_scaledVolt < cur.minVolt) cur.minVolt = _scaledVolt;
    if (_scaledVolt > cur.maxVolt) cur.maxVolt = _scaledVolt;

    if (_adcDipThreshold > 0.01f) {
        if (_scaledVolt < _adcDipThreshold) {
            if (!_inVoltageDip) {
                _inVoltageDip = true;
                cur.voltageDips++;
                addEventP(2, PSTR("A0 voltage dip: %.2fV < %.2fV (raw=%d)"),
                          _scaledVolt, _adcDipThreshold, _rawAdc);
            }
        } else {
            _inVoltageDip = false;
        }
    }
}

void HwDiagEngine::pollNativeGpio() {
    GpioManager& gm = GpioManager::getInstance();
    if (FACTORY_RESET_PIN < 17 && !gm.isPinAssigned(FACTORY_RESET_PIN)) {
        int lvl = digitalRead(FACTORY_RESET_PIN);
        if (_lastD3Level != -1 && lvl != _lastD3Level) {
            RailTestStats& cur = (_railMode == DIAG_RAIL_3V3) ? _stats3v3 : _stats5v;
            cur.gpioGlitches++;
            addEventP(1, PSTR("GPIO%u (D3) unexpected change: %s -> %s"),
                      (unsigned int)FACTORY_RESET_PIN,
                      _lastD3Level ? "HIGH" : "LOW",
                      lvl ? "HIGH" : "LOW");
        }
        _lastD3Level = lvl;
    }
}

void HwDiagEngine::pollPcf8574() {
#if FEATURE_PCF8574
    GpioManager& gm = GpioManager::getInstance();
    if (!gm.isI2cEnabled()) return;

    RailTestStats& cur = (_railMode == DIAG_RAIL_3V3) ? _stats3v3 : _stats5v;
    Pcf8574Driver& pcf = Pcf8574Driver::getInstance();

    uint8_t sdaPin = gm.getI2cSdaPin();
    uint8_t sclPin = gm.getI2cSclPin();
    _sdaIdleHigh = (digitalRead(sdaPin) == HIGH);
    _sclIdleHigh = (digitalRead(sclPin) == HIGH);

    if (!_sdaIdleHigh) {
        cur.sdaStuckCount++;
        if (!_inFaultState) {
            addEventP(2, PSTR("I2C SDA (GPIO%u) held LOW before poll!"), sdaPin);
        }
    }
    if (!_sclIdleHigh) {
        cur.sclStuckCount++;
        if (!_inFaultState) {
            addEventP(2, PSTR("I2C SCL (GPIO%u) held LOW before poll!"), sclPin);
        }
    }

    uint8_t actual = 0xFF;
    uint8_t txErr = 0;
    bool ok = pcf.readInputsRaw(actual, txErr);
    uint8_t expected = pcf.getOutputByte();

    _expectedByte = expected;
    _lastWireErr = txErr;

    if (!ok) {
        cur.i2cErrors++;
        if (_i2cOk) {
            addEventP(2, PSTR("I2C COMM ERROR @ 0x%02X: err=%u (%s)"),
                      pcf.getAddress(), txErr, wireErrDesc(txErr));
        }
        _i2cOk = false;
        _inFaultState = true;
        return;
    }

    if (!_i2cOk) {
        addEventP(0, PSTR("PCF8574 I2C ACK recovered @ 0x%02X (act=0x%02X)"),
                  pcf.getAddress(), actual);
    }
    _i2cOk = true;

    bool changedFromPrev = (actual != _actualByte);
    _actualByte = actual;

    // Compare P0-P3 (lower nibble) and full byte against expected output latch
    uint8_t expLow4 = expected & 0x0F;
    uint8_t actLow4 = actual & 0x0F;

    if (actual != expected) {
        bool isPor = (actual == 0xFF && expected != 0xFF);
        if (!_inFaultState || changedFromPrev) {
            if (isPor) {
                cur.porResets++;
                addEventP(2, PSTR("POR RESET 0xFF! exp=0x%02X act=0xFF (all relays turned OFF)"),
                          expected);
            } else if (actLow4 != expLow4) {
                cur.pinMismatches++;
                addEventP(2, PSTR("P0-P3 MISMATCH! exp=0x%02X act=0x%02X"),
                          expected, actual);
            } else {
                cur.pinMismatches++;
                addEventP(1, PSTR("P4-P7 Mismatch: exp=0x%02X act=0x%02X"),
                          expected, actual);
            }
        }
        _inFaultState = true;

        if (_autoResync) {
            if (pcf.writeByte(expected)) {
                addEventP(1, PSTR("Auto re-sync wrote 0x%02X back to PCF8574"), expected);
                _inFaultState = false;
            }
        }
    } else {
        if (_inFaultState) {
            addEventP(0, PSTR("PCF8574 outputs match expected 0x%02X again"), expected);
        }
        _inFaultState = false;
    }
#endif
}

void HwDiagEngine::loop() {
    if (!_initialized) return;

    unsigned long now = millis();
    if (now - _lastPollMs < DIAG_POLL_INTERVAL_MS) {
        return;
    }
    _lastPollMs = now;

    RailTestStats& cur = (_railMode == DIAG_RAIL_3V3) ? _stats3v3 : _stats5v;
    cur.samples++;

    sampleAdc();
    pollNativeGpio();
    pollPcf8574();
}

static void writeStatsJson(JsonObject obj, const RailTestStats& s) {
    obj["samples"] = s.samples;
    obj["i2cErrors"] = s.i2cErrors;
    obj["sdaStuckCount"] = s.sdaStuckCount;
    obj["sclStuckCount"] = s.sclStuckCount;
    obj["porResets"] = s.porResets;
    obj["pinMismatches"] = s.pinMismatches;
    obj["gpioGlitches"] = s.gpioGlitches;
    obj["voltageDips"] = s.voltageDips;
    obj["minVolt"] = (s.samples > 0 && s.minVolt < 90.0f) ? s.minVolt : 0.0f;
    obj["maxVolt"] = s.maxVolt;
    obj["lastFaultMs"] = s.lastFaultMs;
    obj["lastFault"] = s.lastFault;
}

void HwDiagEngine::toJson(JsonDocument& doc) const {
    doc["devMode"] = true;
    doc["activeRail"] = (_railMode == DIAG_RAIL_3V3) ? "3.3V" : "5V";
    doc["pollIntervalMs"] = DIAG_POLL_INTERVAL_MS;
    doc["autoResync"] = _autoResync;

    // 1. ESP8266 System Status
    JsonObject sys = doc.createNestedObject("esp");
    sys["uptimeSec"] = millis() / 1000UL;
    sys["uptimeMs"] = millis();
    sys["bootCount"] = StorageManager::getInstance().getBootCount();
    sys["resetReason"] = ESP.getResetReason();
    sys["freeHeap"] = ESP.getFreeHeap();
    sys["rssi"] = WiFi.RSSI();
    sys["ip"] = WifiManager::getInstance().isSTAConnected() ? WiFi.localIP().toString() : WiFi.softAPIP().toString();
    sys["formattedTime"] = AutomationEngine::getInstance().getFormattedTime();

    // 2. PCF8574 & I2C Bus Status
    GpioManager& gm = GpioManager::getInstance();
    JsonObject pcf = doc.createNestedObject("pcf");
    pcf["i2cEnabled"] = gm.isI2cEnabled();
    pcf["sdaPin"] = gm.getI2cSdaPin();
    pcf["sclPin"] = gm.getI2cSclPin();
    pcf["sdaIdleHigh"] = _sdaIdleHigh;
    pcf["sclIdleHigh"] = _sclIdleHigh;
#if FEATURE_PCF8574
    pcf["address"] = Pcf8574Driver::getInstance().getAddress();
    char hexAddr[8];
    snprintf_P(hexAddr, sizeof(hexAddr), PSTR("0x%02X"), Pcf8574Driver::getInstance().getAddress());
    pcf["addressHex"] = hexAddr;
#else
    pcf["address"] = 0;
    pcf["addressHex"] = "N/A";
#endif
    pcf["i2cOk"] = _i2cOk;
    pcf["lastWireErr"] = _lastWireErr;
    pcf["lastWireErrDesc"] = wireErrDesc(_lastWireErr);
    pcf["expectedByte"] = _expectedByte;
    pcf["actualByte"] = _actualByte;
    char expHex[8], actHex[8];
    snprintf_P(expHex, sizeof(expHex), PSTR("0x%02X"), _expectedByte);
    snprintf_P(actHex, sizeof(actHex), PSTR("0x%02X"), _actualByte);
    pcf["expectedHex"] = expHex;
    pcf["actualHex"] = actHex;
    pcf["inFaultState"] = _inFaultState;
    pcf["porDetectedNow"] = (_actualByte == 0xFF && _expectedByte != 0xFF);

    // 3. P0-P3 (and P4-P7) channel comparison
    JsonArray pins = doc.createNestedArray("pins");
    const auto& channels = gm.getChannels();
    for (uint8_t idx = 0; idx < 8; idx++) {
        JsonObject p = pins.createNestedObject();
        p["bit"] = idx;
        p["pinName"] = String("P") + String(idx);
        bool expHigh = (_expectedByte & (1 << idx)) != 0;
        bool actHigh = (_actualByte & (1 << idx)) != 0;
        bool activeLow = true;
        bool cfgState = !expHigh;
        const char* chName = "";
        for (const auto& ch : channels) {
            if (ch.pin == (PCF_PIN_BASE + idx)) {
                activeLow = ch.activeLow;
                cfgState = ch.currentState;
                chName = ch.name;
                break;
            }
        }
        bool actualRelayOn = activeLow ? !actHigh : actHigh;
        p["name"] = chName;
        p["activeLow"] = activeLow;
        p["expectedPinHigh"] = expHigh;
        p["actualPinHigh"] = actHigh;
        p["expectedRelayOn"] = cfgState;
        p["actualRelayOn"] = actualRelayOn;
        p["mismatch"] = (expHigh != actHigh);
    }

    // 4. Analog A0 Monitor
    JsonObject adc = doc.createNestedObject("adc");
    adc["raw"] = _rawAdc;
    adc["pinVolt"] = _pinVolt;
    adc["scaledVolt"] = _scaledVolt;
    adc["scale"] = _adcScale;
    adc["dipThreshold"] = _adcDipThreshold;
    adc["inVoltageDip"] = _inVoltageDip;

    // 5. 3.3V vs 5V Comparison
    JsonObject cmp = doc.createNestedObject("comparison");
    writeStatsJson(cmp.createNestedObject("rail3v3"), _stats3v3);
    writeStatsJson(cmp.createNestedObject("rail5v"), _stats5v);

    // 6. Timestamped Event Log (newest first)
    JsonArray logs = doc.createNestedArray("events");
    for (size_t i = 0; i < _eventCount; i++) {
        size_t pos = (_eventHead + DIAG_EVENT_CAPACITY - 1 - i) % DIAG_EVENT_CAPACITY;
        const DiagEventEntry& e = _events[pos];
        JsonObject lo = logs.createNestedObject();
        lo["uptimeMs"] = e.uptimeMs;
        lo["time"] = e.clockTime;
        lo["rail"] = (e.rail == DIAG_RAIL_3V3) ? "3.3V" : "5V";
        lo["severity"] = (e.severity == 2) ? "FAULT" : ((e.severity == 1) ? "WARN" : "INFO");
        lo["msg"] = e.message;
    }
}

#endif // FEATURE_HW_DIAGNOSTICS
