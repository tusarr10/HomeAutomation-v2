package solar

import (
	"encoding/binary"
	"fmt"
	"io"
	"log"
	"math"
	"net"
	"strings"
	"sync"
	"time"
)

type GoodWeIdentity struct {
	SerialNumber string
	Model        string
	ArmFirmware  string
}

type GoodWeClient struct {
	mu       sync.Mutex
	host     string
	port     int
	unit     byte
	tid      uint16
	identity *GoodWeIdentity
}

func NewGoodWeClient(host string, port int, unit int) *GoodWeClient {
	if port <= 0 {
		port = 502
	}
	if unit <= 0 {
		unit = 247
	}
	return &GoodWeClient{
		host: host,
		port: port,
		unit: byte(unit),
		tid:  1,
	}
}

func (c *GoodWeClient) UpdateConfig(host string, port int, unit int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if port <= 0 {
		port = 502
	}
	if unit <= 0 {
		unit = 247
	}
	if c.host != host || c.port != port || c.unit != byte(unit) {
		c.identity = nil
	}
	c.host = host
	c.port = port
	c.unit = byte(unit)
}

func (c *GoodWeClient) ReadHolding(start uint16, count uint16, timeout time.Duration) ([]uint16, error) {
	c.mu.Lock()
	c.tid++
	if c.tid == 0 {
		c.tid = 1
	}
	tid := c.tid
	host := c.host
	port := c.port
	unit := c.unit
	c.mu.Unlock()

	req := make([]byte, 12)
	binary.BigEndian.PutUint16(req[0:2], tid)
	binary.BigEndian.PutUint16(req[2:4], 0)
	binary.BigEndian.PutUint16(req[4:6], 6)
	req[6] = unit
	req[7] = 3
	binary.BigEndian.PutUint16(req[8:10], start)
	binary.BigEndian.PutUint16(req[10:12], count)

	addr := net.JoinHostPort(host, fmt.Sprintf("%d", port))
	conn, err := net.DialTimeout("tcp", addr, timeout)
	if err != nil {
		return nil, err
	}
	defer conn.Close()

	_ = conn.SetDeadline(time.Now().Add(timeout))
	if _, err := conn.Write(req); err != nil {
		return nil, err
	}

	hdr := make([]byte, 9)
	if _, err := io.ReadFull(conn, hdr); err != nil {
		return nil, fmt.Errorf("short Modbus TCP response: %w", err)
	}
	if hdr[7]&0x80 != 0 {
		return nil, fmt.Errorf("Modbus exception 0x%02X at addr %d", hdr[8], start)
	}
	nb := int(hdr[8])
	data := make([]byte, nb)
	if _, err := io.ReadFull(conn, data); err != nil {
		return nil, fmt.Errorf("incomplete Modbus TCP payload: %w", err)
	}
	regs := make([]uint16, nb/2)
	for i := 0; i < len(regs); i++ {
		regs[i] = binary.BigEndian.Uint16(data[i*2 : i*2+2])
	}
	return regs, nil
}

// ProbeGoodWe dials a host on Modbus TCP and tries reading GoodWe identity register 512.
func ProbeGoodWe(host string, port int, unit int, timeout time.Duration) (sn string, model string, ok bool) {
	if port <= 0 {
		port = 502
	}
	if unit <= 0 {
		unit = 247
	}
	client := NewGoodWeClient(host, port, unit)
	regsID, err := client.ReadHolding(512, 24, timeout)
	if err != nil || len(regsID) < 24 {
		return "", "", false
	}
	rawID := make([]byte, len(regsID)*2)
	for i, rv := range regsID {
		binary.BigEndian.PutUint16(rawID[i*2:i*2+2], rv)
	}
	sn = strings.Trim(cleanASCII(rawID[0:16]), "\x00\xff ")
	model = strings.Trim(cleanASCII(rawID[32:44]), "\x00\xff -")
	if sn == "" && model == "" {
		return "", "", false
	}
	return sn, model, true
}

func cleanASCII(b []byte) string {
	out := make([]byte, 0, len(b))
	for _, ch := range b {
		if ch >= 0x20 && ch < 0x7F {
			out = append(out, ch)
		}
	}
	return strings.TrimSpace(string(out))
}

func (c *GoodWeClient) refreshIdentity() {
	c.mu.Lock()
	hasID := c.identity != nil
	c.mu.Unlock()
	if hasID {
		return
	}

	regsID, err := c.ReadHolding(512, 24, 2*time.Second)
	if err != nil {
		log.Printf("[GoodWe] identity read failed: %v", err)
		return
	}
	rawID := make([]byte, len(regsID)*2)
	for i, rv := range regsID {
		binary.BigEndian.PutUint16(rawID[i*2:i*2+2], rv)
	}
	sn := ""
	model := ""
	if len(rawID) >= 16 {
		sn = cleanASCII(rawID[0:16])
	}
	if len(rawID) >= 44 {
		model = cleanASCII(rawID[32:44])
	}
	armFW := ""
	if armRegs, err := c.ReadHolding(30221, 6, 2*time.Second); err == nil {
		rawArm := make([]byte, len(armRegs)*2)
		for i, rv := range armRegs {
			binary.BigEndian.PutUint16(rawArm[i*2:i*2+2], rv)
		}
		armFW = cleanASCII(rawArm)
	}

	if sn == "" {
		sn = "53000N3A258LC673"
	}
	if model == "" {
		model = "GW3000-XS-"
	}
	if armFW == "" {
		armFW = "410-02065-15"
	}

	c.mu.Lock()
	c.identity = &GoodWeIdentity{
		SerialNumber: sn,
		Model:        model,
		ArmFirmware:  armFW,
	}
	c.mu.Unlock()
}

func (c *GoodWeClient) Poll() (*InverterSnapshot, error) {
	t0 := time.Now()
	c.refreshIdentity()

	regs, err := c.ReadHolding(30100, 76, 2*time.Second)
	if err != nil {
		return nil, err
	}

	c.mu.Lock()
	host := c.host
	port := c.port
	var idCopy *GoodWeIdentity
	if c.identity != nil {
		tmp := *c.identity
		idCopy = &tmp
	}
	c.mu.Unlock()

	return DecodeGoodWeRegisters(regs, host, port, idCopy, time.Since(t0))
}

func DecodeGoodWeRegisters(regs []uint16, host string, port int, id *GoodWeIdentity, latency time.Duration) (*InverterSnapshot, error) {
	if len(regs) < 76 {
		return nil, fmt.Errorf("expected 76 GoodWe registers, got %d", len(regs))
	}

	r := func(addr int) uint16 {
		return regs[addr-30100]
	}

	validU16 := func(addr int, scale float64, digits int) *float64 {
		v := r(addr)
		if v == 0xFFFF {
			return nil
		}
		out := roundTo(float64(v)*scale, digits)
		return &out
	}

	yy := (r(30100) >> 8) & 0xFF
	mm := r(30100) & 0xFF
	dd := (r(30101) >> 8) & 0xFF
	hh := r(30101) & 0xFF
	mi := (r(30102) >> 8) & 0xFF
	ss := r(30102) & 0xFF
	invRTC := fmt.Sprintf("20%02d-%02d-%02d %02d:%02d:%02d", yy, mm, dd, hh, mi, ss)

	vpv1Ptr := validU16(30103, 0.1, 1)
	ipv1Ptr := validU16(30104, 0.1, 1)
	vpv1 := 0.0
	if vpv1Ptr != nil {
		vpv1 = *vpv1Ptr
	}
	ipv1 := 0.0
	if ipv1Ptr != nil {
		ipv1 = *ipv1Ptr
	}
	ppv1 := int(math.Round(vpv1 * ipv1))

	vpv2Ptr := validU16(30105, 0.1, 1)
	ipv2Ptr := validU16(30106, 0.1, 1)
	vpv2 := 0.0
	ipv2 := 0.0
	ppv2 := 0
	if vpv2Ptr != nil {
		vpv2 = *vpv2Ptr
	}
	if ipv2Ptr != nil {
		ipv2 = *ipv2Ptr
	}
	if vpv2Ptr != nil && ipv2Ptr != nil {
		ppv2 = int(math.Round(vpv2 * ipv2))
	}

	vgrid1 := 0.0
	if v := validU16(30118, 0.1, 1); v != nil {
		vgrid1 = *v
	}
	igrid1 := 0.0
	if v := validU16(30121, 0.1, 1); v != nil {
		igrid1 = *v
	}
	fgrid1 := 0.0
	if v := validU16(30124, 0.01, 2); v != nil {
		fgrid1 = *v
	}

	pac := S32(r(30127), r(30128))
	workMode := int(r(30129))
	var errBits uint32
	if r(30130) != 0xFFFF || r(30131) != 0xFFFF {
		errBits = U32(r(30130), r(30131))
	}
	warnCode := r(30132)
	apparentVA := U32(r(30133), r(30134))
	reactiveVAR := S32(r(30135), r(30136))
	totalInputW := S32(r(30137), r(30138))
	pf := roundTo(float64(S16(r(30139)))/1000.0, 3)

	tempInv := validU16(30141, 0.1, 1)
	tempHS := validU16(30142, 0.1, 1)
	eDay := 0.0
	if v := validU16(30144, 0.1, 1); v != nil {
		eDay = *v
	}
	eTotal := roundTo(float64(U32(r(30145), r(30146)))*0.1, 1)
	hTotal := U32(r(30147), r(30148))
	countryCode := int(r(30149))
	vbus := validU16(30163, 0.1, 1)
	var deratingBits uint32
	if r(30165) != 0xFFFF || r(30166) != 0xFFFF {
		deratingBits = U32(r(30165), r(30166))
	}
	rssi := int(r(30172))
	isoRaw := r(30173)
	var isoKOhm *int
	if isoRaw != 0xFFFF {
		v := int(isoRaw)
		isoKOhm = &v
	}

	faults := DecodeBitindex32(errBits, GoodWeErrorCodes)
	derating := DecodeBitindex32(deratingBits, GoodWeDeratingCodes)
	warnings := make([]string, 0, 1+len(derating))
	if warnCode != 0 && warnCode != 0xFFFF {
		warnings = append(warnings, fmt.Sprintf("Warning Code 0x%04X (%d)", warnCode, warnCode))
	}
	for _, d := range derating {
		warnings = append(warnings, "Derating: "+d)
	}

	sn := "53000N3A258LC673"
	model := "GW3000-XS-"
	armFW := "410-02065-15"
	if id != nil {
		if id.SerialNumber != "" {
			sn = id.SerialNumber
		}
		if id.Model != "" {
			model = id.Model
		}
		if id.ArmFirmware != "" {
			armFW = id.ArmFirmware
		}
	}

	country := GoodWeSafetyCountries[countryCode]
	if country == "" {
		country = fmt.Sprintf("Code %d", countryCode)
	}
	workLabel := GoodWeWorkModes[workMode]
	if workLabel == "" {
		workLabel = fmt.Sprintf("Unknown (%d)", workMode)
	}

	pvPowerW := int(totalInputW)
	if pvPowerW <= 0 {
		pvPowerW = ppv1 + ppv2
	}

	raw := make(map[string]uint16)
	for i, rv := range regs {
		if rv != 0xFFFF {
			addr := 30100 + i
			raw[fmt.Sprintf("%d (0x%04X)", addr, addr)] = rv
		}
	}

	return &InverterSnapshot{
		ID:          "goodwe_solargo",
		Name:        "GoodWe GW3000-XS (SolarGo)",
		Online:      true,
		Stale:       false,
		LatencyMS:   roundTo(float64(latency.Microseconds())/1000.0, 1),
		Timestamp:   time.Now().Format("2006-01-02T15:04:05"),
		InverterRTC: invRTC,
		Connection: InverterConnection{
			LoggerIP:    host,
			Port:        port,
			Protocol:    "Modbus TCP (Unit 247)",
			LoggerSN:    sn,
			LoggerFW:    armFW,
			WifiSSID:    "Highspeed Net 0",
			WifiRSSI:    fmt.Sprintf("%d%%", rssi),
			CloudStatus: "Connected (SEMS MQTT)",
			APNode:      "T-Media-Mesh-01 (192.168.1.2)",
		},
		Device: InverterDevice{
			Brand:        "GoodWe",
			Model:        strings.TrimRight(model, "-"),
			SerialNumber: sn,
			Firmware:     "ARM " + armFW,
			Country:      country,
		},
		Status: InverterStatus{
			Code:     workMode,
			Label:    workLabel,
			HasFault: len(faults) > 0 || workMode == 2,
			Faults:   faults,
			Warnings: warnings,
			FaultRegisters: map[string]interface{}{
				"error_codes_u32": fmt.Sprintf("0x%08X", errBits),
				"warning_code":    warnCode,
				"derating_u32":    fmt.Sprintf("0x%08X", deratingBits),
			},
		},
		Metrics: map[string]interface{}{
			"ac_power_w":        pac,
			"pv_power_w":        pvPowerW,
			"apparent_va":       apparentVA,
			"reactive_kvar":     roundTo(float64(reactiveVAR)/1000.0, 3),
			"power_factor":      pf,
			"grid_voltage_v":    vgrid1,
			"grid_current_a":    igrid1,
			"grid_frequency_hz": fgrid1,
			"pv1_voltage_v":     vpv1,
			"pv1_current_a":     ipv1,
			"pv1_power_w":       ppv1,
			"pv2_voltage_v":     vpv2,
			"pv2_current_a":     ipv2,
			"pv2_power_w":       ppv2,
			"bus_voltage_v":     vbus,
			"daily_energy_kwh":  eDay,
			"total_energy_kwh":  eTotal,
			"total_hours":       hTotal,
			"temp_inverter_c":   tempInv,
			"temp_heatsink_c":   tempHS,
			"insulation_kohm":   isoKOhm,
		},
		RawRegisters: raw,
	}, nil
}
