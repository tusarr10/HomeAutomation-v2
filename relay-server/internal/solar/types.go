package solar

type InverterConnection struct {
	LoggerIP    string `json:"logger_ip"`
	Port        int    `json:"port"`
	Protocol    string `json:"protocol"`
	LoggerSN    string `json:"logger_sn"`
	LoggerFW    string `json:"logger_fw"`
	WifiSSID    string `json:"wifi_ssid"`
	WifiRSSI    string `json:"wifi_rssi"`
	CloudStatus string `json:"cloud_status"`
	APNode      string `json:"ap_node"`
}

type InverterDevice struct {
	Brand        string `json:"brand"`
	Model        string `json:"model"`
	SerialNumber string `json:"serial_number"`
	Firmware     string `json:"firmware"`
	Country      string `json:"country"`
}

type InverterStatus struct {
	Code           int                    `json:"code"`
	Label          string                 `json:"label"`
	HasFault       bool                   `json:"has_fault"`
	Faults         []string               `json:"faults"`
	Warnings       []string               `json:"warnings"`
	FaultRegisters map[string]interface{} `json:"fault_registers"`
}

type InverterSnapshot struct {
	ID           string                 `json:"id"`
	Name         string                 `json:"name"`
	Online       bool                   `json:"online"`
	Stale        bool                   `json:"stale"`
	LatencyMS    float64                `json:"latency_ms"`
	Timestamp    string                 `json:"timestamp"`
	InverterRTC  string                 `json:"inverter_rtc,omitempty"`
	Error        string                 `json:"error,omitempty"`
	LastError    string                 `json:"last_error,omitempty"`
	Connection   InverterConnection     `json:"connection,omitempty"`
	Device       InverterDevice         `json:"device,omitempty"`
	Status       InverterStatus         `json:"status,omitempty"`
	Metrics      map[string]interface{} `json:"metrics,omitempty"`
	RawRegisters map[string]uint16      `json:"raw_registers,omitempty"`
}

type SolarAlertItem struct {
	Inverter string `json:"inverter"`
	Message  string `json:"message"`
}

type SolarPlantSummary struct {
	TotalACPowerW     float64          `json:"total_ac_power_w"`
	TotalPVPowerW     float64          `json:"total_pv_power_w"`
	TotalDailyKWh     float64          `json:"total_daily_kwh"`
	TotalLifetimeKWh  float64          `json:"total_lifetime_kwh"`
	EfficiencyPct     float64          `json:"efficiency_pct"`
	OnlineCount       int              `json:"online_count"`
	FaultCount        int              `json:"fault_count"`
	WarningCount      int              `json:"warning_count"`
	Faults            []SolarAlertItem `json:"faults"`
	Warnings          []SolarAlertItem `json:"warnings"`
}

type SolarHistoryPoint struct {
	T      string   `json:"t"`
	SmW    float64  `json:"sm_w"`
	GwW    float64  `json:"gw_w"`
	TotalW float64  `json:"total_w"`
	SmV    *float64 `json:"sm_v,omitempty"`
	GwV    *float64 `json:"gw_v,omitempty"`
}

type SolarPlantSnapshot struct {
	UpdatedAt string                       `json:"updated_at"`
	Plant     SolarPlantSummary            `json:"plant"`
	Inverters map[string]*InverterSnapshot `json:"inverters"`
	History   []SolarHistoryPoint          `json:"history"`
}
