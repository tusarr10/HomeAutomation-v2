#ifndef PCF8574_DRIVER_H
#define PCF8574_DRIVER_H

#include <Arduino.h>
#include <Wire.h>
#include <vector>
#include "config.h"

#if FEATURE_PCF8574

#if defined(TARGET_ESP01_PCF8574)
#define DEFAULT_I2C_SDA ESP01_I2C_SDA
#define DEFAULT_I2C_SCL ESP01_I2C_SCL
#elif defined(TARGET_NODEMCU_PCF8574)
#define DEFAULT_I2C_SDA NODEMCU_I2C_SDA
#define DEFAULT_I2C_SCL NODEMCU_I2C_SCL
#else
#define DEFAULT_I2C_SDA 4
#define DEFAULT_I2C_SCL 5
#endif

#ifndef PCF8574_DEFAULT_ADDR
#define PCF8574_DEFAULT_ADDR 0x20
#endif

class Pcf8574Driver {
public:
    static Pcf8574Driver& getInstance();

    void resetBus(uint8_t sdaPin, uint8_t sclPin);
    bool begin(uint8_t sdaPin = DEFAULT_I2C_SDA, uint8_t sclPin = DEFAULT_I2C_SCL, uint8_t defaultAddr = PCF8574_DEFAULT_ADDR);
    bool setPin(uint8_t pinIndex, bool physicalLevel);
    bool getPin(uint8_t pinIndex) const;
    uint8_t readInputs();
    bool readInputsRaw(uint8_t& outByte, uint8_t& outTxErr);

    bool writeByte(uint8_t byteVal);
    bool probe(uint8_t addr = 0, bool force = false);
    uint8_t scanAddress(uint8_t preferredAddr = 0);

    bool isDetected() const { return _detected; }
    uint8_t getAddress() const { return _i2cAddress; }
    uint8_t getOutputByte() const { return _outputByte; }
    uint8_t getSdaPin() const { return _sdaPin; }
    uint8_t getSclPin() const { return _sclPin; }

    bool reinit(uint8_t sdaPin, uint8_t sclPin, uint8_t defaultAddr = PCF8574_DEFAULT_ADDR);
    std::vector<uint8_t> scanBus(uint8_t sdaPin, uint8_t sclPin);

private:
    Pcf8574Driver();
    bool _detected;
    uint8_t _i2cAddress;
    uint8_t _outputByte;
    uint8_t _sdaPin;
    uint8_t _sclPin;
    unsigned long _lastProbeMs;
};

#endif // FEATURE_PCF8574
#endif // PCF8574_DRIVER_H
