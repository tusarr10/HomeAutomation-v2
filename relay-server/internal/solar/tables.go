package solar

import (
	"fmt"
	"math"
	"sort"
)

var SofarStatus = map[int]string{
	0: "Stand-by",
	1: "Self-checking",
	2: "Normal",
	3: "FAULT",
	4: "Permanent Fault",
}

var SofarFault1 = map[uint16]string{
	1:     "ID01 Grid Over Voltage Protection",
	2:     "ID02 Grid Under Voltage Protection",
	4:     "ID03 Grid Over Frequency Protection",
	8:     "ID04 Grid Under Frequency Protection",
	16:    "ID05 PV Under Voltage Protection",
	32:    "ID06 Grid Low Voltage Ride Through",
	64:    "ID07 Fault",
	128:   "ID08 Fault",
	256:   "ID09 PV Over Voltage Protection",
	512:   "ID10 PV Input Current Unbalanced",
	1024:  "ID11 PV Input Mode Wrong Configuration",
	2048:  "ID12 GFCI Fault",
	4096:  "ID13 Phase Sequence Fault",
	8192:  "ID14 Hardware Boost Over Current Protection",
	16384: "ID15 Hardware AC Over Current Protection",
	32768: "ID16 Grid Current Too High",
}

var SofarFault2 = map[uint16]string{
	1:     "ID17 Grid Current Sampling Error",
	2:     "ID18 DCI Sampling Error",
	4:     "ID19 Grid Voltage Sampling Error",
	8:     "ID20 GFCI Device Sampling Error",
	16:    "ID21 Main Chip Fault",
	32:    "ID22 Hardware Auxiliary Power Fault",
	64:    "ID23 Bus Voltage Zero Fault",
	128:   "ID24 Output Current Not Balanced",
	256:   "ID25 Bus Under Voltage Protection",
	512:   "ID26 Bus Over Voltage Protection",
	1024:  "ID27 Bus Voltage Unbalanced",
	2048:  "ID28 DCI Too High",
	4096:  "ID29 Grid Current Too High",
	8192:  "ID30 Input Current Too High",
	16384: "ID31 Fault",
	32768: "ID32 Fault",
}

var SofarFault4 = map[uint16]string{
	1:    "ID49 Grid Voltage Master/Slave DSP Mismatch",
	2:    "ID50 Grid Frequency Master/Slave DSP Mismatch",
	4:    "ID51 DCI Master/Slave DSP Mismatch",
	8:    "ID52 GFCI Master/Slave DSP Mismatch",
	16:   "ID53 Master/Slave DSP Comm Failure",
	32:   "ID54 Slave/Comm Board Comm Failure",
	64:   "ID55 Relay Fault",
	128:  "ID56 PV Array Insulation Too Low",
	256:  "ID57 Inverter Temperature Too High",
	512:  "ID58 Boost Temperature Too High",
	1024: "ID59 Environment Temperature Too High",
	2048: "ID60 Ground (PE) Not Connected",
}

var SofarFault5 = map[uint16]string{
	1:    "ID65 Unrecoverable Grid Over Current",
	2:    "ID66 Unrecoverable Bus Over Voltage",
	4:    "ID67 Unrecoverable Grid Current Unbalanced",
	8:    "ID68 Unrecoverable Input Current Unbalanced",
	16:   "ID69 Unrecoverable Bus Voltage Unbalanced",
	32:   "ID70 Unrecoverable Grid Current Too High",
	64:   "ID71 Unrecoverable PV Input Mode Config Error",
	512:  "ID74 Unrecoverable Input Current Too High",
	1024: "ID75 EEPROM Read Error",
	2048: "ID76 EEPROM Write Error",
	4096: "ID77 Unrecoverable Relay Failure",
}

var SofarCountries = map[int]string{
	0:  "Germany",
	1:  "CEI0-21 Internal",
	2:  "Australia",
	3:  "Spain RD1699",
	7:  "Netherlands",
	10: "China",
	18: "EU EN50438",
	19: "EU EN61727",
	22: "Europe General",
	25: "India",
	26: "Philippines",
}

var GoodWeWorkModes = map[int]string{
	0: "Wait Mode",
	1: "Normal",
	2: "Error",
	4: "Check Mode",
}

var GoodWeErrorCodes = map[int]string{
	31: "Internal Communication Failure",
	30: "EEPROM R/W Failure",
	29: "Fac Failure",
	28: "DSP Communication Failure",
	27: "PhaseAngleFailure",
	25: "Relay Check Failure",
	23: "Vac Consistency Failure",
	22: "Fac Consistency Failure",
	20: "Back-Up Over Load",
	19: "DC Injection High",
	18: "Isolation Failure",
	17: "Vac Failure",
	16: "External Fan Failure",
	15: "PV Over Voltage",
	14: "Utility Phase Failure",
	13: "Over Temperature",
	12: "Internal Fan Failure",
	11: "DC Bus High",
	10: "Ground I Failure",
	9:  "Utility Loss",
	8:  "AC HCT Failure",
	7:  "Relay Device Failure",
	6:  "GFCI Device Failure",
	4:  "GFCI Consistency Failure",
	3:  "DCI Consistency Failure",
	1:  "AC HCT Check Failure",
	0:  "GFCI Device Check Failure",
}

var GoodWeDeratingCodes = map[int]string{
	10: "Power Calibration Limit Power",
	9:  "Overvoltage Derating",
	8:  "Maximum Current Derating",
	7:  "Limited Power Start Derating",
	6:  "DRED Derating",
	5:  "Export Power Derating",
	4:  "PU Curve",
	3:  "Power vs Frequency",
	2:  "Reactive Power Derating",
	1:  "Active Power Derating",
	0:  "Overtemperature Derating",
}

var GoodWeSafetyCountries = map[int]string{
	31: "India",
	54: "India Higher",
	32: "50Hz 230Vac Default",
}

func DecodeBitmask16(val uint16, table map[uint16]string, prefix string) []string {
	out := make([]string, 0)
	if val == 0 {
		return out
	}
	keys := make([]int, 0, len(table))
	for k := range table {
		keys = append(keys, int(k))
	}
	sort.Ints(keys)
	for _, k := range keys {
		bitVal := uint16(k)
		if val&bitVal != 0 {
			out = append(out, prefix+table[bitVal])
		}
	}
	if len(out) == 0 {
		out = append(out, fmt.Sprintf("%sUnknown bitmask 0x%04X", prefix, val))
	}
	return out
}

func DecodeBitindex32(val uint32, table map[int]string) []string {
	out := make([]string, 0)
	if val == 0 {
		return out
	}
	for bit := 0; bit < 32; bit++ {
		if val&(1<<bit) != 0 {
			label, ok := table[bit]
			if !ok || label == "" {
				label = fmt.Sprintf("Bit %d", bit)
			}
			out = append(out, fmt.Sprintf("%s (bit %d)", label, bit))
		}
	}
	return out
}

func S16(val uint16) int {
	return int(int16(val))
}

func U32(hi, lo uint16) uint32 {
	return (uint32(hi) << 16) | uint32(lo)
}

func S32(hi, lo uint16) int32 {
	return int32(U32(hi, lo))
}

func CRC16Modbus(data []byte) uint16 {
	crc := uint16(0xFFFF)
	for _, b := range data {
		crc ^= uint16(b)
		for i := 0; i < 8; i++ {
			if crc&1 != 0 {
				crc = (crc >> 1) ^ 0xA001
			} else {
				crc >>= 1
			}
		}
	}
	return crc
}

func roundTo(v float64, digits int) float64 {
	p := math.Pow(10, float64(digits))
	return math.Round(v*p) / p
}
