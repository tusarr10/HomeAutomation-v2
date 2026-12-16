package solar

import (
	"encoding/base64"
	"encoding/binary"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

type SolarmanIdentity struct {
	ProductCode     uint16
	SerialNumber    string
	HardwareVersion string
	SoftwareVersion string
	DSPVersion      string
}

type SolarmanClient struct {
	mu            sync.Mutex
	host          string
	port          int
	serial        uint32
	slave         byte
	httpUser      string
	httpPass      string
	seq           uint16
	identity      *SolarmanIdentity
	loggerHTTP    map[string]string
	lastHTTPFetch time.Time
	lastIDAttempt time.Time
	httpClient    *http.Client
}

func NewSolarmanClient(host string, port int, serial uint32, slave int, httpUser, httpPass string) *SolarmanClient {
	if port <= 0 {
		port = 8899
	}
	if slave <= 0 {
		slave = 1
	}
	if httpUser == "" {
		httpUser = "admin"
	}
	if httpPass == "" {
		httpPass = "admin"
	}
	return &SolarmanClient{
		host:       host,
		port:       port,
		serial:     serial,
		slave:      byte(slave),
		httpUser:   httpUser,
		httpPass:   httpPass,
		seq:        1,
		loggerHTTP: make(map[string]string),
		httpClient: &http.Client{Timeout: 2 * time.Second},
	}
}

func (c *SolarmanClient) UpdateConfig(host string, port int, serial uint32, slave int, httpUser, httpPass string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if port <= 0 {
		port = 8899
	}
	if slave <= 0 {
		slave = 1
	}
	if httpUser == "" {
		httpUser = "admin"
	}
	if httpPass == "" {
		httpPass = "admin"
	}
	if c.host != host || c.port != port || c.serial != serial || c.slave != byte(slave) {
		c.identity = nil
		c.loggerHTTP = make(map[string]string)
		c.lastHTTPFetch = time.Time{}
		c.lastIDAttempt = time.Time{}
	}
	c.host = host
	c.port = port
	c.serial = serial
	c.slave = byte(slave)
	c.httpUser = httpUser
	c.httpPass = httpPass
}

func (c *SolarmanClient) nextSeq() uint16 {
	c.seq++
	if c.seq == 0 {
		c.seq = 1
	}
	return c.seq
}

func BuildSolarmanV5Request(slave byte, fc byte, start uint16, count uint16, seq uint16, serial uint32) []byte {
	rtuReq := make([]byte, 8)
	rtuReq[0] = slave
	rtuReq[1] = fc
	binary.BigEndian.PutUint16(rtuReq[2:4], start)
	binary.BigEndian.PutUint16(rtuReq[4:6], count)
	crc := CRC16Modbus(rtuReq[:6])
	binary.LittleEndian.PutUint16(rtuReq[6:8], crc)

	payload := make([]byte, 15+len(rtuReq))
	payload[0] = 0x02
	copy(payload[15:], rtuReq)

	body := make([]byte, 10+len(payload))
	binary.LittleEndian.PutUint16(body[0:2], uint16(len(payload)))
	binary.LittleEndian.PutUint16(body[2:4], 0x4510)
	binary.LittleEndian.PutUint16(body[4:6], seq)
	binary.LittleEndian.PutUint32(body[6:10], serial)
	copy(body[10:], payload)

	var sum int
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

func ParseSolarmanV5Response(resp []byte, slave byte, expFC byte, expBytes int) ([]uint16, []byte, error) {
	if len(resp) < 29 || resp[0] != 0xA5 || resp[len(resp)-1] != 0x15 {
		return nil, nil, fmt.Errorf("invalid Solarman V5 frame (len=%d)", len(resp))
	}
	var sum int
	for _, b := range resp[1 : len(resp)-2] {
		sum += int(b)
	}
	if byte(sum&0xFF) != resp[len(resp)-2] {
		return nil, nil, fmt.Errorf("Solarman V5 frame checksum mismatch")
	}

	rtuResp := resp[25 : len(resp)-2]
	if len(rtuResp) < 5 {
		return nil, nil, fmt.Errorf("short Modbus RTU payload (len=%d)", len(rtuResp))
	}
	expectedCRC := binary.LittleEndian.Uint16(rtuResp[len(rtuResp)-2:])
	if CRC16Modbus(rtuResp[:len(rtuResp)-2]) != expectedCRC {
		return nil, nil, fmt.Errorf("Modbus RTU CRC mismatch (len=%d)", len(rtuResp))
	}
	if rtuResp[0] != slave {
		return nil, nil, fmt.Errorf("unexpected slave ID: %d", rtuResp[0])
	}
	if rtuResp[1]&0x80 != 0 {
		return nil, nil, fmt.Errorf("Modbus exception 0x%02X", rtuResp[2])
	}
	if rtuResp[1] != expFC {
		return nil, nil, fmt.Errorf("unexpected Modbus FC %d (expected %d)", rtuResp[1], expFC)
	}
	nbytes := int(rtuResp[2])
	if nbytes != expBytes || len(rtuResp) != 5+nbytes {
		return nil, nil, fmt.Errorf("unexpected Modbus byte count %d (expected %d)", nbytes, expBytes)
	}

	data := rtuResp[3 : 3+nbytes]
	regs := make([]uint16, nbytes/2)
	for i := 0; i < len(regs); i++ {
		regs[i] = binary.BigEndian.Uint16(data[i*2 : i*2+2])
	}
	return regs, data, nil
}

func (c *SolarmanClient) ReadRegisters(fc byte, start uint16, count uint16, timeout time.Duration, retries int, expectedFC *byte, expectedBytes *int) ([]uint16, []byte, error) {
	expFC := fc
	if expectedFC != nil {
		expFC = *expectedFC
	}
	expBytes := int(count) * 2
	if expectedBytes != nil {
		expBytes = *expectedBytes
	}

	var lastErr error
	for attempt := 0; attempt <= retries; attempt++ {
		c.mu.Lock()
		host := c.host
		port := c.port
		serial := c.serial
		slave := c.slave
		seq := c.nextSeq()
		c.mu.Unlock()

		pkt := BuildSolarmanV5Request(slave, fc, start, count, seq, serial)
		addr := net.JoinHostPort(host, fmt.Sprintf("%d", port))

		conn, err := net.DialTimeout("tcp", addr, timeout)
		if err != nil {
			lastErr = err
			if attempt < retries {
				time.Sleep(350 * time.Millisecond)
			}
			continue
		}

		_ = conn.SetDeadline(time.Now().Add(timeout))
		_, err = conn.Write(pkt)
		if err != nil {
			_ = conn.Close()
			lastErr = err
			if attempt < retries {
				time.Sleep(350 * time.Millisecond)
			}
			continue
		}

		buf := make([]byte, 0, 512)
		tmp := make([]byte, 1024)
		for {
			n, rerr := conn.Read(tmp)
			if n > 0 {
				buf = append(buf, tmp[:n]...)
				if len(buf) >= 3 && buf[0] == 0xA5 {
					frameLen := int(binary.LittleEndian.Uint16(buf[1:3]))
					totalLen := 13 + frameLen
					if len(buf) >= totalLen {
						buf = buf[:totalLen]
						break
					}
				}
			}
			if rerr != nil {
				break
			}
		}
		_ = conn.Close()

		regs, data, perr := ParseSolarmanV5Response(buf, slave, expFC, expBytes)
		if perr == nil {
			return regs, data, nil
		}
		lastErr = perr
		if attempt < retries {
			time.Sleep(350 * time.Millisecond)
		}
	}
	return nil, nil, lastErr
}

func isASCIIAlnum(s string) bool {
	if s == "" {
		return false
	}
	for i := 0; i < len(s); i++ {
		ch := s[i]
		isDigit := ch >= '0' && ch <= '9'
		isUpper := ch >= 'A' && ch <= 'Z'
		isLower := ch >= 'a' && ch <= 'z'
		if !isDigit && !isUpper && !isLower {
			return false
		}
	}
	return true
}

func (c *SolarmanClient) refreshIdentity() {
	c.mu.Lock()
	needID := c.identity == nil && time.Since(c.lastIDAttempt) > 120*time.Second
	if needID {
		c.lastIDAttempt = time.Now()
	}
	needHTTP := time.Since(c.lastHTTPFetch) >= 60*time.Second || len(c.loggerHTTP) == 0
	host := c.host
	httpUser := c.httpUser
	httpPass := c.httpPass
	c.mu.Unlock()

	if needID {
		expFC := byte(4)
		expBytes := 32
		if _, data, err := c.ReadRegisters(3, 0x0200, 10, 2*time.Second, 1, &expFC, &expBytes); err == nil && len(data) >= 28 {
			sn := strings.Trim(string(data[2:16]), "\x00 ")
			hw := strings.Trim(string(data[16:20]), "\x00 ")
			sw := strings.Trim(string(data[20:24]), "\x00 ")
			dsp := strings.Trim(string(data[24:28]), "\x00 ")
			if isASCIIAlnum(sn) {
				c.mu.Lock()
				c.identity = &SolarmanIdentity{
					ProductCode:     binary.BigEndian.Uint16(data[0:2]),
					SerialNumber:    sn,
					HardwareVersion: hw,
					SoftwareVersion: sw,
					DSPVersion:      dsp,
				}
				c.mu.Unlock()
				time.Sleep(300 * time.Millisecond)
			}
		} else if err != nil {
			log.Printf("[Solarman] 0x0200 identity read skipped: %v", err)
		}
	}

	if needHTTP {
		req, err := http.NewRequest("GET", fmt.Sprintf("http://%s/status.html", host), nil)
		if err == nil {
			tok := base64.StdEncoding.EncodeToString([]byte(httpUser + ":" + httpPass))
			req.Header.Set("Authorization", "Basic "+tok)
			resp, err := c.httpClient.Do(req)
			if err == nil {
				bodyBytes, readErr := io.ReadAll(resp.Body)
				_ = resp.Body.Close()
				if readErr == nil && resp.StatusCode == http.StatusOK {
					html := string(bodyBytes)
					keys := []string{
						"cover_mid", "cover_ver", "cover_wmode", "cover_sta_ssid",
						"cover_sta_rssi", "cover_sta_ip", "cover_sta_mac", "status_a", "status_b",
					}
					extracted := make(map[string]string)
					for _, k := range keys {
						re := regexp.MustCompile(fmt.Sprintf(`var\s+%s\s*=\s*"([^"]*)";`, regexp.QuoteMeta(k)))
						if m := re.FindStringSubmatch(html); len(m) == 2 {
							extracted[k] = m[1]
						}
					}
					c.mu.Lock()
					c.loggerHTTP = extracted
					c.lastHTTPFetch = time.Now()
					c.mu.Unlock()
				}
			}
		}
	}
}

func (c *SolarmanClient) Poll() (*InverterSnapshot, error) {
	t0 := time.Now()
	c.refreshIdentity()

	regs, _, err := c.ReadRegisters(3, 0x0000, 40, 2500*time.Millisecond, 2, nil, nil)
	if err != nil {
		return nil, err
	}
	host, port, serial, id, loggerHTTP := c.snapshotMeta()
	return DecodeSofarRegisters(regs, host, port, serial, id, loggerHTTP, time.Since(t0))
}

func (c *SolarmanClient) snapshotMeta() (string, int, uint32, *SolarmanIdentity, map[string]string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	httpCopy := make(map[string]string, len(c.loggerHTTP))
	for k, v := range c.loggerHTTP {
		httpCopy[k] = v
	}
	var idCopy *SolarmanIdentity
	if c.identity != nil {
		tmp := *c.identity
		idCopy = &tmp
	}
	return c.host, c.port, c.serial, idCopy, httpCopy
}

func DecodeSofarRegisters(regs []uint16, host string, port int, serial uint32, id *SolarmanIdentity, loggerHTTP map[string]string, latency time.Duration) (*InverterSnapshot, error) {
	if len(regs) < 40 {
		return nil, fmt.Errorf("expected 40 registers, got %d", len(regs))
	}

	statusCode := int(regs[0x00])
	f1, f2, f3, f4, f5 := regs[0x01], regs[0x02], regs[0x03], regs[0x04], regs[0x05]

	faults := make([]string, 0)
	faults = append(faults, DecodeBitmask16(f1, SofarFault1, "")...)
	faults = append(faults, DecodeBitmask16(f2, SofarFault2, "")...)
	if f3 != 0 {
		faults = append(faults, fmt.Sprintf("Fault3 0x%04X", f3))
	}
	faults = append(faults, DecodeBitmask16(f4, SofarFault4, "")...)
	faults = append(faults, DecodeBitmask16(f5, SofarFault5, "")...)

	pv1V := roundTo(float64(regs[0x06])*0.1, 1)
	pv1I := roundTo(float64(regs[0x07])*0.01, 2)
	pv2V := roundTo(float64(regs[0x08])*0.1, 1)
	pv2I := roundTo(float64(regs[0x09])*0.01, 2)
	pv1P := int(regs[0x0A]) * 10
	pv2P := int(regs[0x0B]) * 10

	acPowerW := S16(regs[0x0C]) * 10
	reactiveKVar := roundTo(float64(S16(regs[0x0D]))*0.01, 2)
	gridFreq := roundTo(float64(regs[0x0E])*0.01, 2)
	gridV := roundTo(float64(regs[0x0F])*0.1, 1)
	gridI := roundTo(float64(regs[0x10])*0.01, 2)

	totalKWh := U32(regs[0x15], regs[0x16])
	totalHours := U32(regs[0x17], regs[0x18])
	dailyKWh := roundTo(float64(regs[0x19])*0.01, 2)
	dailyMin := int(regs[0x1A])

	tempModule := S16(regs[0x1B])
	tempInner := S16(regs[0x1C])
	busV := roundTo(float64(regs[0x1D])*0.1, 1)
	countdownS := int(regs[0x20])
	alertMsg := int(regs[0x21])
	inputMode := int(regs[0x22])
	commMsg := int(regs[0x23])
	isoPV1 := int(regs[0x24])
	isoPV2 := int(regs[0x25])
	isoPVNeg := int(regs[0x26])
	countryCode := int(regs[0x27])

	sn := "SA3ES430Q55795"
	hw := "G430"
	sw := "V200"
	dsp := "V430"
	if id != nil {
		if id.SerialNumber != "" {
			sn = id.SerialNumber
		}
		if id.HardwareVersion != "" {
			hw = id.HardwareVersion
		}
		if id.SoftwareVersion != "" {
			sw = id.SoftwareVersion
		}
		if id.DSPVersion != "" {
			dsp = id.DSPVersion
		}
	}

	modelPrefix := sn
	if len(modelPrefix) > 6 {
		modelPrefix = modelPrefix[:6]
	}

	loggerFW := loggerHTTP["cover_ver"]
	if loggerFW == "" {
		loggerFW = "LSW3"
	}
	wifiSSID := loggerHTTP["cover_sta_ssid"]
	if wifiSSID == "" {
		wifiSSID = "Highspeed Net 0"
	}
	wifiRSSI := loggerHTTP["cover_sta_rssi"]
	if wifiRSSI == "" {
		wifiRSSI = "N/A"
	}
	cloudStatus := "Unknown"
	if loggerHTTP["status_a"] == "1" {
		cloudStatus = "Connected"
	}

	country := SofarCountries[countryCode]
	if country == "" {
		country = fmt.Sprintf("Code %d", countryCode)
	}
	statusLabel := SofarStatus[statusCode]
	if statusLabel == "" {
		statusLabel = fmt.Sprintf("Unknown (%d)", statusCode)
	}

	warnings := make([]string, 0)
	if alertMsg != 0 {
		warnings = append(warnings, fmt.Sprintf("Alert Message Code: %d", alertMsg))
	}

	raw := make(map[string]uint16, len(regs))
	for i, rv := range regs {
		raw[fmt.Sprintf("0x%04X (%d)", i, i)] = rv
	}

	return &InverterSnapshot{
		ID:        "solarman_sofar",
		Name:      "Sofar Solar (Solarman Smart)",
		Online:    true,
		Stale:     false,
		LatencyMS: roundTo(float64(latency.Microseconds())/1000.0, 1),
		Timestamp: time.Now().Format("2006-01-02T15:04:05"),
		Connection: InverterConnection{
			LoggerIP:    host,
			Port:        port,
			Protocol:    "Solarman V5 (Modbus RTU)",
			LoggerSN:    fmt.Sprintf("%d", serial),
			LoggerFW:    loggerFW,
			WifiSSID:    wifiSSID,
			WifiRSSI:    wifiRSSI,
			CloudStatus: cloudStatus,
			APNode:      "T-Media-Mesh-01 (192.168.1.2)",
		},
		Device: InverterDevice{
			Brand:        "Sofar Solar",
			Model:        fmt.Sprintf("Sofar G3 (%s)", modelPrefix),
			SerialNumber: sn,
			Firmware:     fmt.Sprintf("HW:%s SW:%s DSP:%s", hw, sw, dsp),
			Country:      country,
		},
		Status: InverterStatus{
			Code:     statusCode,
			Label:    statusLabel,
			HasFault: len(faults) > 0 || statusCode == 3 || statusCode == 4,
			Faults:   faults,
			Warnings: warnings,
			FaultRegisters: map[string]interface{}{
				"fault1":   f1,
				"fault2":   f2,
				"fault3":   f3,
				"fault4":   f4,
				"fault5":   f5,
				"alert":    alertMsg,
				"comm_msg": commMsg,
			},
		},
		Metrics: map[string]interface{}{
			"ac_power_w":        acPowerW,
			"pv_power_w":        pv1P + pv2P,
			"reactive_kvar":     reactiveKVar,
			"grid_voltage_v":    gridV,
			"grid_current_a":    gridI,
			"grid_frequency_hz": gridFreq,
			"pv1_voltage_v":     pv1V,
			"pv1_current_a":     pv1I,
			"pv1_power_w":       pv1P,
			"pv2_voltage_v":     pv2V,
			"pv2_current_a":     pv2I,
			"pv2_power_w":       pv2P,
			"bus_voltage_v":     busV,
			"daily_energy_kwh":  dailyKWh,
			"total_energy_kwh":  totalKWh,
			"daily_hours":       roundTo(float64(dailyMin)/60.0, 2),
			"daily_minutes":     dailyMin,
			"total_hours":       totalHours,
			"temp_inverter_c":   tempModule,
			"temp_inner_c":      tempInner,
			"insulation_kohm":   isoPV1,
			"iso_pv2_kohm":      isoPV2,
			"iso_pv_neg_kohm":   isoPVNeg,
			"countdown_s":       countdownS,
			"input_mode":        inputMode,
		},
		RawRegisters: raw,
	}, nil
}
