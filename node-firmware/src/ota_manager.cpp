#if defined(TARGET_ESP01_1M) || defined(TARGET_ESP01_PCF8574)
#include "ota_manager.h"

OtaManager::OtaManager()
    : _isUpdating(false),
      _command(U_FLASH),
      _lastError(""),
      _writtenSize(0),
      _updateSuccess(false),
      _targetType("") {}

OtaManager& OtaManager::getInstance() {
    static OtaManager instance;
    return instance;
}

bool OtaManager::begin(const String& hostname) {
    Serial.printf("[OTA] Web OTA ready on hostname: %s\n", hostname.c_str());
    return true;
}

void OtaManager::loop() {
    // Driven by HTTP POST requests (/api/ota/upload)
}

void OtaManager::setExpectedMD5(const String& md5) {
    if (md5.length() == 32) {
        Update.setMD5(md5.c_str());
        Serial.printf("[OTA] Expected MD5 registered: %s\n", md5.c_str());
    }
}

void OtaManager::handleUploadStart(const String& filename, const String& targetType) {
    _isUpdating = true;
    _lastError = "";
    _writtenSize = 0;
    _updateSuccess = false;
    _targetType = targetType;
    Serial.printf("[OTA] Web upload started: %s\n", filename.c_str());

    _command = U_FLASH;
    uint32_t maxSpace = (ESP.getFreeSketchSpace() - 0x1000) & ~0xFFF;
    Serial.printf("[OTA] Initializing Firmware Update max space: %u bytes\n", (unsigned int)maxSpace);

    if (!Update.begin(maxSpace, _command)) {
        _lastError = String(F("Update.begin failed: ")) + String(Update.getErrorString());
        Update.printError(Serial);
    }
}

void OtaManager::handleUploadWrite(uint8_t* data, size_t len) {
    if (_lastError.length() > 0) return;

    if (_writtenSize == 0 && len > 0) {
        // Verification: Sketch Firmware must start with ESP8266 magic byte 0xE9
        if (data[0] != 0xE9) {
            _lastError = F("Verification failed: Magic byte 0xE9 not found. Not a valid ESP8266 firmware binary.");
            Serial.printf("[OTA] ERROR: First byte is 0x%02X, expected 0xE9\n", data[0]);
            Update.end();
            return;
        }
    }

    if (Update.write(data, len) != len) {
        _lastError = String(F("Update.write failed: ")) + String(Update.getErrorString());
        Update.printError(Serial);
        return;
    }

    _writtenSize += len;
}

void OtaManager::handleUploadFinish() {
    if (_lastError.length() > 0) return;

    if (Update.end(true)) {
        _updateSuccess = true;
        _isUpdating = false;
        Serial.printf("[OTA] Application Firmware successfully verified and flashed: %u bytes!\n", (unsigned int)_writtenSize);
    } else {
        _lastError = String(F("Verification/Flash failed: ")) + String(Update.getErrorString());
        Update.printError(Serial);
        _isUpdating = false;
    }
}

void OtaManager::handleUploadAbort() {
    Update.end();
    _isUpdating = false;
    _lastError = F("Upload aborted by client");
    Serial.println(F("[OTA] Upload aborted by client"));
}

void OtaManager::handleUploadEnd(ESP8266WebServer& server) {
    if (_updateSuccess) {
        server.send(200, "application/json", F("{\"success\":true,\"message\":\"Firmware flashed successfully! Rebooting in 2 seconds...\"}"));
        delay(1000);
        ESP.restart();
    } else {
        String err = (_lastError.length() > 0) ? _lastError : F("Unknown update verification error");
        server.send(400, "application/json", "{\"success\":false,\"error\":\"" + err + "\"}");
        _isUpdating = false;
    }
}

#else
#include "ota_manager.h"
#include <LittleFS.h>

extern "C" uint32_t _FS_start;
extern "C" uint32_t _FS_end;

OtaManager::OtaManager()
    : _isUpdating(false),
      _command(U_FLASH),
      _lastError(""),
      _writtenSize(0),
      _updateSuccess(false),
      _targetType("") {}

OtaManager& OtaManager::getInstance() {
    static OtaManager instance;
    return instance;
}

bool OtaManager::begin(const String& hostname) {
#if FEATURE_ARDUINO_OTA
    ArduinoOTA.setHostname(hostname.c_str());

    ArduinoOTA.onStart([]() {
        String type = (ArduinoOTA.getCommand() == U_FLASH) ? "sketch" : "filesystem";
        Serial.println("[OTA] ArduinoOTA Update Starting: " + type);
    });

    ArduinoOTA.onEnd([]() {
        Serial.println(F("\n[OTA] ArduinoOTA Complete"));
    });

    ArduinoOTA.onProgress([](unsigned int progress, unsigned int total) {
        Serial.printf_P(PSTR("[OTA] Progress: %u%%\r"), (progress / (total / 100)));
    });

    ArduinoOTA.onError([](ota_error_t error) {
        Serial.printf_P(PSTR("[OTA] Error [%u]: "), error);
        if (error == OTA_AUTH_ERROR) Serial.println(F("Auth Failed"));
        else if (error == OTA_BEGIN_ERROR) Serial.println(F("Begin Failed"));
        else if (error == OTA_CONNECT_ERROR) Serial.println(F("Connect Failed"));
        else if (error == OTA_RECEIVE_ERROR) Serial.println(F("Receive Failed"));
        else if (error == OTA_END_ERROR) Serial.println(F("End Failed"));
    });

    ArduinoOTA.begin();
    Serial.printf_P(PSTR("[OTA] ArduinoOTA ready on hostname: %s\n"), hostname.c_str());
#else
    (void)hostname;
    Serial.println(F("[OTA] Web OTA ready (/api/ota/upload); ArduinoOTA/mDNS disabled to save RAM"));
#endif
    return true;
}

void OtaManager::loop() {
#if FEATURE_ARDUINO_OTA
    ArduinoOTA.handle();
#endif
}

void OtaManager::setExpectedMD5(const String& md5) {
    if (md5.length() == 32) {
        Update.setMD5(md5.c_str());
        Serial.printf_P(PSTR("[OTA] Expected MD5 registered: %s\n"), md5.c_str());
    }
}

void OtaManager::handleUploadStart(const String& filename, const String& targetType) {
    _isUpdating = true;
    _lastError = "";
    _writtenSize = 0;
    _updateSuccess = false;
    _targetType = targetType;
    Serial.printf_P(PSTR("[OTA] Web upload started: %s (Type: %s)\n"), filename.c_str(), targetType.c_str());

    String lower = filename;
    lower.toLowerCase();
    uint32_t maxSpace = 0;

    // Explicit type override takes highest priority; filename heuristics as fallback
    if (targetType.equalsIgnoreCase(F("fs")) || lower.indexOf(F("littlefs")) >= 0 || lower.indexOf(F("spiffs")) >= 0 || lower.indexOf(F("fs.bin")) >= 0) {
        _command = U_FS;
        LittleFS.end();
        maxSpace = ((size_t)&_FS_end - (size_t)&_FS_start);
        Serial.printf_P(PSTR("[OTA] Initializing Filesystem Update (U_FS) max space: %u bytes\n"), (unsigned int)maxSpace);
    } else {
        _command = U_FLASH;
        maxSpace = (ESP.getFreeSketchSpace() - 0x1000) & ~0xFFF;
        Serial.printf_P(PSTR("[OTA] Initializing Firmware Update (U_FLASH) max space: %u bytes\n"), (unsigned int)maxSpace);
    }

    if (!Update.begin(maxSpace, _command)) {
        _lastError = String(F("Update.begin failed: ")) + String(Update.getErrorString());
        Update.printError(Serial);
    }
}

void OtaManager::handleUploadWrite(uint8_t* data, size_t len) {
    if (_lastError.length() > 0) return;

    if (_writtenSize == 0 && len > 0) {
        // Verification 1: Sketch Firmware must start with ESP8266 magic byte 0xE9
        if (_command == U_FLASH) {
            if (data[0] != 0xE9) {
                _lastError = F("Verification failed: Magic byte 0xE9 not found. This is not a valid ESP8266 firmware binary.");
                Serial.printf_P(PSTR("[OTA] ERROR: First byte is 0x%02X, expected 0xE9\n"), data[0]);
                Update.end();
                return;
            }
        }
        // Verification 2: LittleFS image must NOT be a sketch binary (prevents accidental firmware flash to FS)
        else if (_command == U_FS) {
            if (data[0] == 0xE9) {
                _lastError = F("Verification failed: Detected firmware binary (0xE9) in LittleFS upload. Did you select firmware.bin by mistake?");
                Serial.println(F("[OTA] ERROR: Attempted to flash firmware binary into LittleFS partition"));
                Update.end();
                return;
            }
        }
    }

    if (Update.write(data, len) != len) {
        _lastError = String(F("Update.write failed: ")) + String(Update.getErrorString());
        Update.printError(Serial);
        return;
    }

    _writtenSize += len;
}

void OtaManager::handleUploadFinish() {
    if (_lastError.length() > 0) return;

    if (Update.end(true)) {
        _updateSuccess = true;
        _isUpdating = false;
        String typeStr = (_command == U_FS) ? F("Filesystem (LittleFS)") : F("Application Firmware");
        Serial.printf_P(PSTR("[OTA] %s successfully verified and flashed: %u bytes!\n"), typeStr.c_str(), (unsigned int)_writtenSize);
    } else {
        _lastError = String(F("Verification/Flash failed: ")) + String(Update.getErrorString());
        Update.printError(Serial);
        _isUpdating = false;
    }
}

void OtaManager::handleUploadAbort() {
    Update.end();
    _isUpdating = false;
    _lastError = F("Upload aborted by client or network drop");
    Serial.println(F("[OTA] Upload aborted by client"));
}

void OtaManager::handleUploadEnd(ESP8266WebServer& server) {
    if (_updateSuccess) {
        String typeStr = (_command == U_FS) ? String(F("LittleFS Filesystem")) : String(F("Application Firmware"));
        server.send(200, F("application/json"), String(F("{\"success\":true,\"message\":\"")) + typeStr + F(" verified and flashed successfully! Device will reboot in 2 seconds.\"}"));
        delay(1000);
        ESP.restart();
    } else {
        String err = (_lastError.length() > 0) ? _lastError : String(F("Unknown update verification error"));
        server.send(400, F("application/json"), String(F("{\"success\":false,\"error\":\"")) + err + F("\"}"));
        _isUpdating = false;
    }
}

#endif
