package com.smarthome.app.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.InverterSnapshot
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel
import java.util.Locale

private data class SolarGenSlot(
    val label: String,
    val inv1Kwh: Double,
    val inv2Kwh: Double,
    val combinedKwh: Double,
    val peakW: Double
)

@Composable
fun SolarScreen(
    viewModel: HomeViewModel,
    onNavigateToBillCompare: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val solarLive by viewModel.solarLiveState.collectAsState()
    val solarBalance by viewModel.solarBalanceState.collectAsState()
    val solarSettings by viewModel.solarSettingsState.collectAsState()
    val hourlyResp by viewModel.solarHourlyState.collectAsState()
    val dailyResp by viewModel.solarDailyState.collectAsState()
    val feedback by viewModel.nodeActionResult.collectAsState()

    var selectedRange by remember { mutableStateOf("24h") }
    val scrollState = rememberScrollState()

    LaunchedEffect(Unit) {
        viewModel.loadSolarBundle()
        viewModel.loadSolarHourly()
        viewModel.loadSolarDaily(30)
    }

    LaunchedEffect(feedback) {
        if (!feedback.isNullOrBlank()) {
            kotlinx.coroutines.delay(2200L)
            viewModel.clearNodeActionResult()
        }
    }

    val plant = solarLive.plant
    val inv1 = solarLive.inverters["solarman_sofar"]
    val inv2 = solarLive.inverters["goodwe_solargo"]

    val genSlots: List<SolarGenSlot> = remember(selectedRange, hourlyResp, dailyResp) {
        if (selectedRange == "24h") {
            hourlyResp.hours.map {
                SolarGenSlot(
                    label = it.label.ifBlank { it.timeSlot.takeLast(5) },
                    inv1Kwh = it.inv1Kwh,
                    inv2Kwh = it.inv2Kwh,
                    combinedKwh = it.combinedSolarKwh,
                    peakW = it.combinedPeakW
                )
            }
        } else {
            val daysLimit = when (selectedRange) {
                "7d" -> 7
                "90d" -> 90
                else -> 30
            }
            dailyResp.rows.takeLast(daysLimit).map {
                SolarGenSlot(
                    label = it.date.takeLast(5),
                    inv1Kwh = it.inv1Kwh,
                    inv2Kwh = it.inv2Kwh,
                    combinedKwh = it.combinedSolarKwh,
                    peakW = it.combinedPeakW
                )
            }
        }
    }

    val hasAlerts = plant.faultCount > 0 || plant.warningCount > 0
    val statusColor = when {
        plant.faultCount > 0 -> BrandRed
        plant.warningCount > 0 -> BrandAmber
        plant.onlineCount > 0 -> BrandGreen
        else -> TextMuted
    }

    Box(modifier = modifier.fillMaxSize().background(BgDark)) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // 1. Header: Title + Online Count + Refresh Now + Bill Compare Shortcut
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp, bottom = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    IconButton(onClick = onNavigateBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                    Column {
                        Text(
                            text = "Solar System",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(if (plant.onlineCount > 0) BrandGreen else BrandAmber)
                            )
                            Text(
                                text = "${plant.onlineCount}/2 Inverters Online",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (plant.onlineCount > 0) BrandGreen else BrandAmber
                            )
                        }
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(BrandGreen.copy(alpha = 0.16f))
                            .border(1.dp, BrandGreen.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                            .clickable { onNavigateToBillCompare() }
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(Icons.Default.CompareArrows, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(14.dp))
                            Text("Bill Compare", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = BrandGreen)
                        }
                    }

                    IconButton(
                        onClick = { viewModel.refreshSolarLive(forceRefresh = true) },
                        modifier = Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(SurfaceDark)
                            .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
                    ) {
                        Icon(Icons.Default.Refresh, contentDescription = "Refresh Now", tint = BrandCyan, modifier = Modifier.size(18.dp))
                    }
                }
            }

            // 2. System Status Banner
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = statusColor.copy(alpha = 0.5f),
                backgroundColor = statusColor.copy(alpha = 0.10f),
                contentPadding = PaddingValues(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = if (hasAlerts) Icons.Default.Warning else Icons.Default.WbSunny,
                        contentDescription = null,
                        tint = statusColor,
                        modifier = Modifier.size(20.dp)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        val title = when {
                            plant.faultCount > 0 -> "${plant.faultCount} Active Solar Fault(s)"
                            plant.warningCount > 0 -> "${plant.warningCount} Solar Warning(s)"
                            plant.onlineCount == 2 -> "Dual-Inverter Plant Optimal"
                            plant.onlineCount == 1 -> "Partial Generation (1/2 Inverters)"
                            else -> "Solar Inverters Offline / Standby"
                        }
                        Text(title, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        val detail = if (plant.faults.isNotEmpty()) {
                            plant.faults.joinToString("; ") { "${it.inverter}: ${it.message}" }
                        } else {
                            val updatedText = solarLive.updatedAt.takeIf { it.isNotBlank() }?.takeLast(8) ?: "--:--:--"
                            "Efficiency ${fmtSolar1(plant.efficiencyPct)}% • Self-Use ${fmtSolar1(solarBalance.selfConsumptionPct)}% • Synced $updatedText"
                        }
                        Text(detail, fontSize = 11.sp, color = TextSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }

            // 3. 2x2 KPI Cards
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                SolarKpiCard(
                    title = "Combined AC Output",
                    value = formatSolarWatts(plant.totalAcPowerW),
                    subtitle = "PV Input: ${formatSolarWatts(plant.totalPvPowerW)}",
                    icon = Icons.Default.WbSunny,
                    tint = BrandAmber,
                    modifier = Modifier.weight(1f)
                )
                SolarKpiCard(
                    title = "Today's Generation",
                    value = "${fmtSolar2(plant.totalDailyKwh)} kWh",
                    subtitle = "Saved ${solarSettings.currency}${fmtSolar2(solarBalance.todayEstimatedSavings)}",
                    icon = Icons.Default.EnergySavingsLeaf,
                    tint = BrandGreen,
                    modifier = Modifier.weight(1f)
                )
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                SolarKpiCard(
                    title = "Lifetime Generation",
                    value = "${fmtSolar1(plant.totalLifetimeKwh)} kWh",
                    subtitle = "CO₂ Offset: ${fmtSolar1(solarBalance.co2OffsetLifetimeKg)} kg",
                    icon = Icons.Default.ElectricMeter,
                    tint = BrandCyan,
                    modifier = Modifier.weight(1f)
                )
                SolarKpiCard(
                    title = "Faults & Warnings",
                    value = "${plant.faultCount} / ${plant.warningCount}",
                    subtitle = if (hasAlerts) "Inspect registers below" else "All clear",
                    icon = Icons.Default.VerifiedUser,
                    tint = if (hasAlerts) BrandRed else BrandPurple,
                    modifier = Modifier.weight(1f)
                )
            }

            // 4. Individual Inverter Telemetry Cards (Sofar Solar + GoodWe GW3000-XS)
            SolarInverterDetailCard(
                titleFallback = "Inverter 1 — Sofar Solar (Solarman V5)",
                snapshot = inv1,
                accent = BrandAmber
            )

            SolarInverterDetailCard(
                titleFallback = "Inverter 2 — GoodWe GW3000-XS (Modbus TCP)",
                snapshot = inv2,
                accent = BrandCyan
            )

            // 5. Generation Analytics: 24h (Hourly) & Daily (7d / 30d / 90d)
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = CardBorder.copy(alpha = 0.65f),
                backgroundColor = CardDark.copy(alpha = 0.94f),
                contentPadding = PaddingValues(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (selectedRange == "24h") "Last 24h Hourly Generation" else "Daily Generation ($selectedRange)",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf("24h", "7d", "30d", "90d").forEach { range ->
                                val active = selectedRange == range
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(if (active) BrandBlue else SurfaceDark)
                                        .clickable {
                                            selectedRange = range
                                            when (range) {
                                                "24h" -> viewModel.loadSolarHourly()
                                                "7d" -> viewModel.loadSolarDaily(7)
                                                "90d" -> viewModel.loadSolarDaily(90)
                                                else -> viewModel.loadSolarDaily(30)
                                            }
                                        }
                                        .padding(horizontal = 9.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = range,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (active) Color.White else TextSecondary
                                    )
                                }
                            }
                        }
                    }

                    // Legend
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        ChartLegendDot("Inv 1 (Sofar)", BrandAmber)
                        ChartLegendDot("Inv 2 (GoodWe)", BrandCyan)
                        ChartLegendDot("Combined", BrandGreen)
                    }

                    if (genSlots.isEmpty()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(110.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "Waiting for recorded solar generation logs...",
                                fontSize = 12.sp,
                                color = TextMuted
                            )
                        }
                    } else {
                        val maxKwh = (genSlots.maxOfOrNull { it.combinedKwh } ?: 1.0).coerceAtLeast(0.1)
                        Canvas(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(135.dp)
                                .padding(top = 4.dp)
                        ) {
                            val count = genSlots.size.coerceAtLeast(1)
                            val groupW = size.width / count
                            val barW = (groupW * 0.28f).coerceIn(3f, 16f)
                            val chartH = size.height - 14f

                            // Horizontal baseline
                            drawLine(
                                color = Color(0x33475569),
                                start = Offset(0f, chartH),
                                end = Offset(size.width, chartH),
                                strokeWidth = 1.5f
                            )

                            genSlots.forEachIndexed { idx, slot ->
                                val cx = idx * groupW + groupW * 0.5f
                                val h1 = ((slot.inv1Kwh / maxKwh) * chartH).toFloat().coerceIn(0f, chartH)
                                val h2 = ((slot.inv2Kwh / maxKwh) * chartH).toFloat().coerceIn(0f, chartH)
                                val hC = ((slot.combinedKwh / maxKwh) * chartH).toFloat().coerceIn(0f, chartH)

                                if (h1 > 0.5f) {
                                    drawRoundRect(
                                        color = BrandAmber,
                                        topLeft = Offset(cx - barW * 1.4f, chartH - h1),
                                        size = Size(barW, h1),
                                        cornerRadius = CornerRadius(3f, 3f)
                                    )
                                }
                                if (h2 > 0.5f) {
                                    drawRoundRect(
                                        color = BrandCyan,
                                        topLeft = Offset(cx - barW * 0.25f, chartH - h2),
                                        size = Size(barW, h2),
                                        cornerRadius = CornerRadius(3f, 3f)
                                    )
                                }
                                if (hC > 0.5f) {
                                    drawRoundRect(
                                        color = BrandGreen.copy(alpha = 0.55f),
                                        topLeft = Offset(cx + barW * 0.9f, chartH - hC),
                                        size = Size(barW * 0.7f, hC),
                                        cornerRadius = CornerRadius(3f, 3f)
                                    )
                                }
                            }
                        }

                        // Table Header
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(SurfaceDark, RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 6.dp)
                        ) {
                            Text("Period", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextMuted, modifier = Modifier.weight(1.2f))
                            Text("Inv 1", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandAmber, modifier = Modifier.weight(1f))
                            Text("Inv 2", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandCyan, modifier = Modifier.weight(1f))
                            Text("Total", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandGreen, modifier = Modifier.weight(1f))
                            Text("Peak", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextMuted, modifier = Modifier.weight(1f))
                        }

                        val displayRows = genSlots.reversed().take(12)
                        displayRows.forEach { slot ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 8.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(slot.label, fontSize = 11.sp, color = TextPrimary, modifier = Modifier.weight(1.2f))
                                Text("${fmtSolar2(slot.inv1Kwh)}", fontSize = 11.sp, color = TextSecondary, modifier = Modifier.weight(1f))
                                Text("${fmtSolar2(slot.inv2Kwh)}", fontSize = 11.sp, color = TextSecondary, modifier = Modifier.weight(1f))
                                Text("${fmtSolar2(slot.combinedKwh)}", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = BrandGreen, modifier = Modifier.weight(1f))
                                Text("${"%.0f".format(slot.peakW)}W", fontSize = 11.sp, color = TextMuted, modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(20.dp))
        }

        feedback?.takeIf { it.isNotBlank() }?.let { msg ->
            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 56.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xEB0B2922))
                    .border(1.dp, BrandGreen, RoundedCornerShape(10.dp))
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.Check, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(14.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(msg, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun SolarKpiCard(
    title: String,
    value: String,
    subtitle: String,
    icon: ImageVector,
    tint: Color,
    modifier: Modifier = Modifier
) {
    GlassCard(
        modifier = modifier,
        borderColor = tint.copy(alpha = 0.35f),
        backgroundColor = CardDark.copy(alpha = 0.94f),
        contentPadding = PaddingValues(12.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(tint.copy(alpha = 0.16f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(15.dp))
                }
                Text(title, fontSize = 11.sp, color = TextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Text(value, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
            Text(subtitle, fontSize = 10.sp, color = TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun SolarInverterDetailCard(
    titleFallback: String,
    snapshot: InverterSnapshot?,
    accent: Color
) {
    val isOnline = snapshot?.online == true
    val hasFault = snapshot?.status?.hasFault == true
    val borderCol = when {
        hasFault -> BrandRed.copy(alpha = 0.6f)
        isOnline -> accent.copy(alpha = 0.45f)
        else -> CardBorder.copy(alpha = 0.45f)
    }

    GlassCard(
        modifier = Modifier.fillMaxWidth(),
        borderColor = borderCol,
        backgroundColor = CardDark.copy(alpha = 0.95f),
        contentPadding = PaddingValues(14.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            // Inverter Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = snapshot?.name?.takeIf { it.isNotBlank() } ?: titleFallback,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    val meta = buildString {
                        val brandModel = listOf(snapshot?.device?.brand.orEmpty(), snapshot?.device?.model.orEmpty())
                            .filter { it.isNotBlank() }.joinToString(" ")
                        if (brandModel.isNotBlank()) append(brandModel)
                        val proto = snapshot?.connection?.protocol.orEmpty()
                        val ip = snapshot?.connection?.loggerIp.orEmpty()
                        if (proto.isNotBlank() || ip.isNotBlank()) {
                            if (isNotEmpty()) append(" • ")
                            append(listOf(ip, proto).filter { it.isNotBlank() }.joinToString(" / "))
                        }
                    }.ifBlank { "Awaiting telemetry snapshot" }
                    Text(meta, fontSize = 11.sp, color = TextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }

                Column(horizontalAlignment = Alignment.End) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (isOnline) BrandGreen.copy(alpha = 0.16f) else Color(0x2864748B))
                            .padding(horizontal = 8.dp, vertical = 3.dp)
                    ) {
                        Text(
                            text = if (isOnline) (snapshot?.status?.label?.ifBlank { "ONLINE" } ?: "ONLINE") else "OFFLINE",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isOnline) BrandGreen else TextMuted
                        )
                    }
                    if (snapshot != null && snapshot.latencyMs > 0) {
                        Text("${"%.0f".format(snapshot.latencyMs)} ms", fontSize = 10.sp, color = TextMuted)
                    }
                }
            }

            if (snapshot == null) {
                Text(
                    text = "No snapshot received yet from relay server.",
                    fontSize = 12.sp,
                    color = TextMuted
                )
            } else {
                // 1. AC Output & Grid
                SolarSectionBlock("AC Output & Grid") {
                    SolarMetricRow(
                        "AC Power" to formatSolarWatts(snapshot.metricDouble("ac_power_w") ?: 0.0),
                        "Grid Voltage" to "${fmtSolar1(snapshot.metricDouble("grid_voltage_v") ?: 0.0)} V",
                        "Grid Current" to "${fmtSolar2(snapshot.metricDouble("grid_current_a") ?: 0.0)} A"
                    )
                    SolarMetricRow(
                        "Grid Freq" to "${fmtSolar2(snapshot.metricDouble("grid_frequency_hz") ?: 0.0)} Hz",
                        "Power Factor" to fmtSolar2(snapshot.metricDouble("power_factor") ?: 0.0),
                        "Reactive" to "${fmtSolar2(snapshot.metricDouble("reactive_kvar") ?: 0.0)} kVAR"
                    )
                }

                // 2. PV DC Input & Yield
                SolarSectionBlock("PV DC Input & Yield") {
                    SolarMetricRow(
                        "PV1" to "${fmtSolar0(snapshot.metricDouble("pv1_voltage_v") ?: 0.0)}V / ${fmtSolar1(snapshot.metricDouble("pv1_current_a") ?: 0.0)}A / ${fmtSolar0(snapshot.metricDouble("pv1_power_w") ?: 0.0)}W",
                        "PV2" to "${fmtSolar0(snapshot.metricDouble("pv2_voltage_v") ?: 0.0)}V / ${fmtSolar1(snapshot.metricDouble("pv2_current_a") ?: 0.0)}A / ${fmtSolar0(snapshot.metricDouble("pv2_power_w") ?: 0.0)}W",
                        "Bus V" to "${fmtSolar0(snapshot.metricDouble("bus_voltage_v") ?: 0.0)} V"
                    )
                    SolarMetricRow(
                        "Today Yield" to "${fmtSolar2(snapshot.metricDouble("daily_energy_kwh") ?: 0.0)} kWh",
                        "Total Yield" to "${fmtSolar1(snapshot.metricDouble("total_energy_kwh") ?: 0.0)} kWh",
                        "Total Hours" to "${fmtSolar0(snapshot.metricDouble("total_hours") ?: 0.0)} h"
                    )
                }

                // 3. Health & Firmware
                val tempInv = snapshot.metricDouble("temp_inverter_c")
                val tempHs = snapshot.metricDouble("temp_heatsink_c") ?: snapshot.metricDouble("temp_inner_c")
                val iso = snapshot.metricDouble("insulation_kohm")
                SolarSectionBlock("Health & Firmware") {
                    SolarMetricRow(
                        "Inverter Temp" to (tempInv?.let { "${fmtSolar1(it)} °C" } ?: "—"),
                        "Heatsink / Inner" to (tempHs?.let { "${fmtSolar1(it)} °C" } ?: "—"),
                        "Insulation" to (iso?.let { "${fmtSolar0(it)} kΩ" } ?: "—")
                    )
                    SolarMetricRow(
                        "Firmware" to snapshot.device.firmware.ifBlank { snapshot.connection.loggerFw.ifBlank { "—" } },
                        "Serial" to snapshot.device.serialNumber.ifBlank { snapshot.connection.loggerSn.ifBlank { "—" } },
                        "Wi-Fi RSSI" to snapshot.connection.wifiRssi.ifBlank { "—" }
                    )
                }

                // 4. Fault Registers
                val errReg = snapshot.metricText("error_codes_u32")
                    ?: snapshot.status.faultRegisters["error_codes_u32"]?.toString()?.trim('"')
                    ?: snapshot.status.faultRegisters["fault1"]?.toString()?.trim('"')
                    ?: "0x0000"
                val warnReg = snapshot.metricText("warning_code")
                    ?: snapshot.status.faultRegisters["warning_code"]?.toString()?.trim('"')
                    ?: "0"
                val commText = snapshot.status.faultRegisters["alert"]?.toString()?.trim('"')
                    ?: snapshot.error.ifBlank { "No active faults" }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(if (hasFault) BrandRed.copy(alpha = 0.14f) else SurfaceDark)
                        .padding(horizontal = 10.dp, vertical = 7.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Fault Registers: Err $errReg • Warn $warnReg",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (hasFault) BrandRed else TextSecondary
                        )
                        Text(
                            text = if (snapshot.status.faults.isNotEmpty()) snapshot.status.faults.joinToString(", ") else commText,
                            fontSize = 10.sp,
                            color = if (hasFault) BrandAmber else TextMuted,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SolarSectionBlock(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(SurfaceDark.copy(alpha = 0.72f))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Text(title, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandBlueLight)
        content()
    }
}

@Composable
private fun SolarMetricRow(vararg items: Pair<String, String>) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        items.forEach { (k, v) ->
            Column(modifier = Modifier.weight(1f)) {
                Text(k, fontSize = 9.sp, color = TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(v, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

@Composable
private fun ChartLegendDot(label: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(label, fontSize = 10.sp, color = TextSecondary)
    }
}

private fun formatSolarWatts(w: Double): String =
    if (w >= 1000.0) String.format(Locale.US, "%.2f kW", w / 1000.0) else String.format(Locale.US, "%.0f W", w)

private fun fmtSolar0(v: Double): String = String.format(Locale.US, "%.0f", v)
private fun fmtSolar1(v: Double): String = String.format(Locale.US, "%.1f", v)
private fun fmtSolar2(v: Double): String = String.format(Locale.US, "%.2f", v)
