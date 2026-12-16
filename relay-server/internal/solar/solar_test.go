package solar

import (
	"encoding/binary"
	"testing"
	"time"
)

func buildMockSolarmanV5Response(slave byte, fc byte, payload []byte, seq uint16, serial uint32) []byte {
	rtu := make([]byte, 3+len(payload)+2)
	rtu[0] = slave
	rtu[1] = fc
	rtu[2] = byte(len(payload))
	copy(rtu[3:], payload)
	crc := CRC16Modbus(rtu[:3+len(payload)])
	binary.LittleEndian.PutUint16(rtu[3+len(payload):], crc)

	v5Payload := make([]byte, 14+len(rtu))
	v5Payload[0] = 0x02
	copy(v5Payload[14:], rtu)

	body := make([]byte, 10+len(v5Payload))
	binary.LittleEndian.PutUint16(body[0:2], uint16(len(v5Payload)))
	binary.LittleEndian.PutUint16(body[2:4], 0x1510)
	binary.LittleEndian.PutUint16(body[4:6], seq)
	binary.LittleEndian.PutUint32(body[6:10], serial)
	copy(body[10:], v5Payload)

	sum := 0
	for _, b := range body {
		sum += int(b)
	}
	pkt := make([]byte, 1+len(body)+2)
	pkt[0] = 0xA5
	copy(pkt[1:], body)
	pkt[len(pkt)-2] = byte(sum & 0xFF)
	pkt[len(pkt)-1] = 0x15
	return pkt
}

func TestCRC16Modbus(t *testing.T) {
	// Standard Modbus RTU request: 01 03 00 00 00 28 -> CRC = 45 D4 (LE)
	req := []byte{0x01, 0x03, 0x00, 0x00, 0x00, 0x28}
	got := CRC16Modbus(req)
	if got != 0xD445 {
		t.Fatalf("expected CRC 0xD445, got 0x%04X", got)
	}
}

func TestSolarmanV5FrameRoundTripAndQuirk(t *testing.T) {
	req := BuildSolarmanV5Request(1, 3, 0x0000, 40, 7, 2964136793)
	if req[0] != 0xA5 || req[len(req)-1] != 0x15 {
		t.Fatalf("invalid Solarman V5 delimiters")
	}

	// Simulate Sofar 0x0200 identity quirk: request FC=3, response FC=4 with 32 bytes
	data := make([]byte, 32)
	binary.BigEndian.PutUint16(data[0:2], 0x1234)
	copy(data[2:16], []byte("SA3ES430Q55795"))
	copy(data[16:20], []byte("G430"))
	copy(data[20:24], []byte("V200"))
	copy(data[24:28], []byte("V430"))

	resp := buildMockSolarmanV5Response(1, 4, data, 7, 2964136793)
	regs, raw, err := ParseSolarmanV5Response(resp, 1, 4, 32)
	if err != nil {
		t.Fatalf("ParseSolarmanV5Response failed: %v", err)
	}
	if len(regs) != 16 || len(raw) != 32 {
		t.Fatalf("unexpected decoded lengths: regs=%d raw=%d", len(regs), len(raw))
	}

	// Corrupt checksum
	bad := append([]byte(nil), resp...)
	bad[len(bad)-2] ^= 0xFF
	if _, _, err := ParseSolarmanV5Response(bad, 1, 4, 32); err == nil {
		t.Fatalf("expected checksum error")
	}
}

func TestDecodeSofarRegisters(t *testing.T) {
	regs := make([]uint16, 40)
	regs[0x00] = 2     // Normal
	regs[0x01] = 1     // ID01 Grid Over Voltage Protection
	regs[0x06] = 3250  // 325.0 V PV1
	regs[0x07] = 450   // 4.50 A PV1
	regs[0x08] = 3100  // 310.0 V PV2
	regs[0x09] = 400   // 4.00 A PV2
	regs[0x0A] = 146   // 1460 W PV1
	regs[0x0B] = 124   // 1240 W PV2
	regs[0x0C] = 260   // 2600 W AC
	regs[0x0E] = 5001  // 50.01 Hz
	regs[0x0F] = 2315  // 231.5 V
	regs[0x15] = 0     // total kWh hi
	regs[0x16] = 4321  // total kWh lo
	regs[0x19] = 1245  // 12.45 kWh daily
	regs[0x1A] = 330   // 5.5 hrs
	regs[0x1B] = 41    // 41 C
	regs[0x27] = 25    // India

	snap, err := DecodeSofarRegisters(regs, "192.168.1.179", 8899, 2964136793, nil, map[string]string{"status_a": "1"}, 25*time.Millisecond)
	if err != nil {
		t.Fatalf("DecodeSofarRegisters failed: %v", err)
	}
	if snap.Device.Country != "India" {
		t.Fatalf("expected country India, got %s", snap.Device.Country)
	}
	if !snap.Status.HasFault || len(snap.Status.Faults) != 1 {
		t.Fatalf("expected 1 decoded fault, got %+v", snap.Status)
	}
	if snap.Metrics["ac_power_w"] != 2600 || snap.Metrics["pv_power_w"] != 2700 {
		t.Fatalf("unexpected power metrics: %+v", snap.Metrics)
	}
	if snap.Metrics["daily_energy_kwh"] != 12.45 {
		t.Fatalf("expected daily 12.45 kWh, got %v", snap.Metrics["daily_energy_kwh"])
	}
}

func TestDecodeGoodWeRegisters(t *testing.T) {
	regs := make([]uint16, 76)
	for i := range regs {
		regs[i] = 0xFFFF
	}
	r := func(addr int, val uint16) {
		regs[addr-30100] = val
	}
	r(30100, (26<<8)|12) // 2026-12
	r(30101, (13<<8)|10) // 13 10:
	r(30102, (30<<8)|45) // 30:45
	r(30103, 3400)       // 340.0 V PV1
	r(30104, 52)         // 5.2 A PV1
	r(30118, 2324)       // 232.4 V Grid
	r(30121, 75)         // 7.5 A Grid
	r(30124, 5002)       // 50.02 Hz
	r(30127, 0)          // PAC hi
	r(30128, 1740)       // PAC lo = 1740 W
	r(30129, 1)          // Normal
	r(30130, 0)
	r(30131, 0)
	r(30132, 0)
	r(30133, 0)
	r(30134, 1750)
	r(30135, 0)
	r(30136, 0)
	r(30137, 0)
	r(30138, 1800)
	r(30139, 995) // PF 0.995
	r(30141, 385) // 38.5 C
	r(30144, 84)  // 8.4 kWh today
	r(30145, 0)
	r(30146, 12500) // 1250.0 kWh total
	r(30147, 0)
	r(30148, 900)
	r(30149, 31)     // India
	r(30165, 0)      // derating hi
	r(30166, 1<<9)   // Overvoltage Derating (bit 9)
	r(30172, 82)     // RSSI 82%

	snap, err := DecodeGoodWeRegisters(regs, "192.168.1.75", 502, nil, 15*time.Millisecond)
	if err != nil {
		t.Fatalf("DecodeGoodWeRegisters failed: %v", err)
	}
	if snap.InverterRTC != "2026-12-13 10:30:45" {
		t.Fatalf("unexpected RTC: %s", snap.InverterRTC)
	}
	if snap.Device.Country != "India" {
		t.Fatalf("expected country India, got %s", snap.Device.Country)
	}
	if snap.Metrics["ac_power_w"] != int32(1740) || snap.Metrics["daily_energy_kwh"] != 8.4 {
		t.Fatalf("unexpected GoodWe metrics: %+v", snap.Metrics)
	}
	if snap.Metrics["insulation_kohm"].(*int) != nil {
		t.Fatalf("expected nil insulation_kohm when 0xFFFF")
	}
	if len(snap.Status.Warnings) != 1 {
		t.Fatalf("expected 1 derating warning, got %+v", snap.Status.Warnings)
	}
}
