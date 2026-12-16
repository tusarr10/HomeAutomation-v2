package com.smarthome.app.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.CreateUtilityBillRequest
import com.smarthome.app.data.model.SolarCalculateRequest
import com.smarthome.app.data.model.SolarSettings
import com.smarthome.app.data.model.UtilityBillRecord
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private data class BillCompareSlot(
    val label: String,
    val solarKwh: Double,
    val loadKwh: Double,
    val billWithoutSolar: Double,
    val netBillWithSolar: Double,
    val savings: Double
)

@Composable
fun SolarBillCompareScreen(
    viewModel: HomeViewModel,
    onNavigateToSolar: () -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val solarLive by viewModel.solarLiveState.collectAsState()
    val balance by viewModel.solarBalanceState.collectAsState()
    val settings by viewModel.solarSettingsState.collectAsState()
    val projection by viewModel.solarProjectionState.collectAsState()
    val hourlyResp by viewModel.solarHourlyState.collectAsState()
    val dailyResp by viewModel.solarDailyState.collectAsState()
    val bills by viewModel.solarBillsState.collectAsState()
    val feedback by viewModel.nodeActionResult.collectAsState()

    var selectedRange by remember { mutableStateOf("24h") }
    var showAddBillDialog by remember { mutableStateOf(false) }
    var showTariffDialog by remember { mutableStateOf(false) }
    val scrollState = rememberScrollState()

    LaunchedEffect(Unit) {
        viewModel.loadSolarBundle()
        viewModel.loadSolarHourly()
        viewModel.loadSolarDaily(30)
        viewModel.loadSolarBillsAndCalc()
    }

    LaunchedEffect(feedback) {
        if (!feedback.isNullOrBlank()) {
            kotlinx.coroutines.delay(2200L)
            viewModel.clearNodeActionResult()
        }
    }

    val cur = settings.currency.ifBlank { "₹" }
    val compareSlots: List<BillCompareSlot> = remember(selectedRange, hourlyResp, dailyResp) {
        if (selectedRange == "24h") {
            hourlyResp.hours.map {
                BillCompareSlot(
                    label = it.label.ifBlank { it.timeSlot.takeLast(5) },
                    solarKwh = it.combinedSolarKwh,
                    loadKwh = it.consumptionKwh,
                    billWithoutSolar = it.billWithoutSolar,
                    netBillWithSolar = it.netBillWithSolar,
                    savings = it.savingsAmount
                )
            }
        } else {
            val daysLimit = when (selectedRange) {
                "7d" -> 7
                "90d" -> 90
                else -> 30
            }
            dailyResp.rows.takeLast(daysLimit).map {
                BillCompareSlot(
                    label = it.date.takeLast(5),
                    solarKwh = it.combinedSolarKwh,
                    loadKwh = it.consumptionKwh,
                    billWithoutSolar = it.billWithoutSolar,
                    netBillWithSolar = it.netBillWithSolar,
                    savings = it.savingsAmount
                )
            }
        }
    }

    val totSolar = compareSlots.sumOf { it.solarKwh }
    val totLoad = compareSlots.sumOf { it.loadKwh }
    val totBillNo = compareSlots.sumOf { it.billWithoutSolar }
    val totBillNet = compareSlots.sumOf { it.netBillWithSolar }
    val totSavings = compareSlots.sumOf { it.savings }

    Box(modifier = modifier.fillMaxSize().background(BgDark)) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // 1. Header
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp, bottom = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    IconButton(onClick = onNavigateBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                    Column {
                        Text(
                            text = "Energy & Bill Compare",
                            fontSize = 19.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "Solar vs Breaker Net-Metering & Bills",
                            fontSize = 11.sp,
                            color = TextSecondary
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(9.dp))
                            .background(SurfaceDark)
                            .border(1.dp, CardBorder, RoundedCornerShape(9.dp))
                            .clickable { showTariffDialog = true }
                            .padding(horizontal = 9.dp, vertical = 6.dp)
                    ) {
                        Text("Tariff", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = BrandCyan)
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(9.dp))
                            .background(BrandGreen.copy(alpha = 0.2f))
                            .border(1.dp, BrandGreen.copy(alpha = 0.5f), RoundedCornerShape(9.dp))
                            .clickable { showAddBillDialog = true }
                            .padding(horizontal = 9.dp, vertical = 6.dp)
                    ) {
                        Text("+ Bill", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = BrandGreen)
                    }
                }
            }

            // 2. Live Net-Metering Balance Card
            val solarAcW = if (solarLive.inverters.isNotEmpty()) solarLive.plant.totalAcPowerW else balance.solarAcPowerW
            val loadW = balance.loadPowerW
            val isExporting = solarAcW >= loadW && solarAcW > 0
            val netBadgeText = when {
                solarAcW <= 0 && loadW <= 0 -> "Idle"
                isExporting -> "Exporting ${"%.0f".format(balance.exportedW)} W"
                else -> "Importing ${"%.0f".format(balance.importedW)} W"
            }
            val netBadgeColor = if (isExporting) BrandGreen else BrandAmber

            GlassCard(
                modifier = Modifier.fillMaxWidth().clickable { onNavigateToSolar() },
                borderColor = netBadgeColor.copy(alpha = 0.45f),
                backgroundColor = CardDark.copy(alpha = 0.95f),
                contentPadding = PaddingValues(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Icon(Icons.Default.CompareArrows, contentDescription = null, tint = BrandGreen, modifier = Modifier.size(18.dp))
                            Text("Live Net-Metering", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(netBadgeColor.copy(alpha = 0.16f))
                                .padding(horizontal = 8.dp, vertical = 3.dp)
                        ) {
                            Text(netBadgeText, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = netBadgeColor)
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        BalanceMiniCell("Solar AC", "${"%.0f".format(solarAcW)} W", BrandAmber, Modifier.weight(1f))
                        BalanceMiniCell("Breaker Load", "${"%.0f".format(loadW)} W", BrandCyan, Modifier.weight(1f))
                        BalanceMiniCell("Today Savings", "$cur${fmtBill2(balance.todayEstimatedSavings)}", BrandGreen, Modifier.weight(1f))
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        BalanceMiniCell("Self-Consumption", "${"%.1f".format(balance.selfConsumptionPct)}%", BrandBlueLight, Modifier.weight(1f))
                        BalanceMiniCell("Grid Independence", "${"%.1f".format(balance.gridIndependencePct)}%", BrandGreen, Modifier.weight(1f))
                        BalanceMiniCell("Today Export", "${fmtBill2(balance.todayExportedKwh)} kWh", BrandPurple, Modifier.weight(1f))
                    }
                }
            }

            // 3. Toggleable Comparison Chart & Financial Table (24h / 7d / 30d / 90d)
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
                        Text("Solar vs Load & Bill", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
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
                                    Text(range, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (active) Color.White else TextSecondary)
                                }
                            }
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        BalanceMiniCell("Solar Out", "${fmtBill1(totSolar)} kWh", BrandGreen, Modifier.weight(1f))
                        BalanceMiniCell("Breaker Load", "${fmtBill1(totLoad)} kWh", BrandCyan, Modifier.weight(1f))
                        BalanceMiniCell("No-Solar Bill", "$cur${fmtBill0(totBillNo)}", TextSecondary, Modifier.weight(1f))
                        BalanceMiniCell("Net Bill", "$cur${fmtBill0(totBillNet)}", BrandAmber, Modifier.weight(1f))
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(BrandGreen.copy(alpha = 0.14f))
                            .padding(horizontal = 10.dp, vertical = 7.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Estimated Savings ($selectedRange)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        Text("$cur${fmtBill2(totSavings)}", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = BrandGreen)
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        CompareDot("Solar Output (kWh)", BrandGreen)
                        CompareDot("Breaker Load (kWh)", BrandCyan)
                    }

                    if (compareSlots.isEmpty()) {
                        Box(modifier = Modifier.fillMaxWidth().height(90.dp), contentAlignment = Alignment.Center) {
                            Text("No comparison history for $selectedRange yet.", fontSize = 12.sp, color = TextMuted)
                        }
                    } else {
                        val maxKwh = (compareSlots.maxOfOrNull { maxOf(it.solarKwh, it.loadKwh) } ?: 1.0).coerceAtLeast(0.1)
                        Canvas(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(130.dp)
                        ) {
                            val n = compareSlots.size.coerceAtLeast(1)
                            val groupW = size.width / n
                            val barW = (groupW * 0.34f).coerceIn(3f, 18f)
                            val chartH = size.height - 10f
                            drawLine(Color(0x33475569), Offset(0f, chartH), Offset(size.width, chartH), 1.5f)
                            compareSlots.forEachIndexed { idx, slot ->
                                val cx = idx * groupW + groupW * 0.5f
                                val hs = ((slot.solarKwh / maxKwh) * chartH).toFloat().coerceIn(0f, chartH)
                                val hl = ((slot.loadKwh / maxKwh) * chartH).toFloat().coerceIn(0f, chartH)
                                if (hs > 0.5f) {
                                    drawRoundRect(BrandGreen, Offset(cx - barW - 1f, chartH - hs), Size(barW, hs), CornerRadius(3f, 3f))
                                }
                                if (hl > 0.5f) {
                                    drawRoundRect(BrandCyan, Offset(cx + 1f, chartH - hl), Size(barW, hl), CornerRadius(3f, 3f))
                                }
                            }
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(SurfaceDark, RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 6.dp)
                        ) {
                            Text("Slot", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextMuted, modifier = Modifier.weight(1.1f))
                            Text("Solar", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandGreen, modifier = Modifier.weight(0.9f))
                            Text("Load", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandCyan, modifier = Modifier.weight(0.9f))
                            Text("No-Sol", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondary, modifier = Modifier.weight(1f))
                            Text("Net", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandAmber, modifier = Modifier.weight(1f))
                            Text("Saved", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = BrandGreen, modifier = Modifier.weight(1f))
                        }

                        compareSlots.reversed().take(12).forEach { s ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 8.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(s.label, fontSize = 10.sp, color = TextPrimary, modifier = Modifier.weight(1.1f))
                                Text(fmtBill1(s.solarKwh), fontSize = 10.sp, color = BrandGreen, modifier = Modifier.weight(0.9f))
                                Text(fmtBill1(s.loadKwh), fontSize = 10.sp, color = BrandCyan, modifier = Modifier.weight(0.9f))
                                Text("$cur${fmtBill0(s.billWithoutSolar)}", fontSize = 10.sp, color = TextSecondary, modifier = Modifier.weight(1f))
                                Text("$cur${fmtBill0(s.netBillWithSolar)}", fontSize = 10.sp, color = BrandAmber, modifier = Modifier.weight(1f))
                                Text("$cur${fmtBill0(s.savings)}", fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = BrandGreen, modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }

            // 4. Tariff & ROI Projection Card
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = BrandPurple.copy(alpha = 0.4f),
                backgroundColor = SurfaceDark.copy(alpha = 0.94f),
                contentPadding = PaddingValues(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Tariff & System ROI", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        Text(
                            text = "Edit Settings ›",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandCyan,
                            modifier = Modifier.clickable { showTariffDialog = true }
                        )
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        BalanceMiniCell("Import / Export", "$cur${fmtBill2(settings.importTariff)} / $cur${fmtBill2(settings.exportTariff)}", TextPrimary, Modifier.weight(1f))
                        BalanceMiniCell("Est. Monthly", "$cur${fmtBill0(projection.estMonthlySavings)}", BrandGreen, Modifier.weight(1f))
                        BalanceMiniCell("Payback / ROI", "${fmtBill1(projection.paybackYears)}y (${fmtBill0(projection.annualRoiPct)}%)", BrandPurple, Modifier.weight(1f))
                    }
                }
            }

            // 5. Logged Utility Bills & Variance Analysis
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = CardBorder.copy(alpha = 0.65f),
                backgroundColor = CardDark.copy(alpha = 0.95f),
                contentPadding = PaddingValues(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Utility Bills vs Logs (${bills.size})", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                        Text(
                            text = "+ Log Utility Bill",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandGreen,
                            modifier = Modifier.clickable { showAddBillDialog = true }
                        )
                    }

                    if (bills.isEmpty()) {
                        Text(
                            text = "No utility bills logged yet. Tap '+ Log Utility Bill' to compare an electricity bill against recorded Inv 1 + Inv 2 + Smart Breaker logs.",
                            fontSize = 12.sp,
                            color = TextMuted
                        )
                    } else {
                        bills.forEach { bill ->
                            UtilityBillCardRow(bill = bill, currency = cur, onDelete = { viewModel.deleteSolarBill(bill.id) })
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

    if (showAddBillDialog) {
        AddUtilityBillDialog(
            settings = settings,
            onDismiss = { showAddBillDialog = false },
            onSubmit = { req ->
                viewModel.createSolarBill(req)
                showAddBillDialog = false
            }
        )
    }

    if (showTariffDialog) {
        TariffSettingsDialog(
            current = settings,
            onDismiss = { showTariffDialog = false },
            onSave = { req ->
                viewModel.saveSolarCalculation(req)
                showTariffDialog = false
            }
        )
    }
}

@Composable
private fun UtilityBillCardRow(
    bill: UtilityBillRecord,
    currency: String,
    onDelete: () -> Unit
) {
    val varianceColor = if (kotlin.math.abs(bill.varianceVsActual) <= 25.0) BrandGreen else BrandAmber
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(SurfaceDark)
            .border(1.dp, CardBorder.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text(bill.billingPeriod.ifBlank { "${bill.startDate} → ${bill.endDate}" }, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                Text("${bill.startDate} to ${bill.endDate}", fontSize = 10.sp, color = TextMuted)
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("$currency${fmtBill2(bill.actualBillAmount)}", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimary)
                IconButton(onClick = onDelete, modifier = Modifier.size(24.dp)) {
                    Icon(Icons.Default.DeleteOutline, contentDescription = "Delete Bill", tint = BrandRed, modifier = Modifier.size(16.dp))
                }
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            BalanceMiniCell("Grid Imp/Exp", "${fmtBill1(bill.gridImportKwh)}/${fmtBill1(bill.gridExportKwh)}", TextSecondary, Modifier.weight(1f))
            BalanceMiniCell("Inv 1+2 Logs", "${fmtBill1(bill.recordedInv1Kwh)}+${fmtBill1(bill.recordedInv2Kwh)}", BrandGreen, Modifier.weight(1f))
            BalanceMiniCell("Breaker Logs", "${fmtBill1(bill.recordedConsumptionKwh)} kWh", BrandCyan, Modifier.weight(1f))
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Est. Net: $currency${fmtBill2(bill.estNetBillWithSolar)} • Saved: $currency${fmtBill2(bill.estSavings)}", fontSize = 10.sp, color = TextSecondary)
            val sign = if (bill.varianceVsActual >= 0) "+" else ""
            Text("Var: $sign$currency${fmtBill2(bill.varianceVsActual)}", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = varianceColor)
        }
    }
}

@Composable
private fun AddUtilityBillDialog(
    settings: SolarSettings,
    onDismiss: () -> Unit,
    onSubmit: (CreateUtilityBillRequest) -> Unit
) {
    val today = remember { SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date()) }
    var period by remember { mutableStateOf(SimpleDateFormat("MMM yyyy", Locale.US).format(Date())) }
    var startDate by remember { mutableStateOf(today.substring(0, 8) + "01") }
    var endDate by remember { mutableStateOf(today) }
    var importKwh by remember { mutableStateOf("") }
    var exportKwh by remember { mutableStateOf("0") }
    var fixedCharges by remember { mutableStateOf(settings.fixedCharge.toString()) }
    var taxes by remember { mutableStateOf("0") }
    var actualAmount by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        titleContentColor = TextPrimary,
        title = { Text("Log Utility Bill", fontWeight = FontWeight.Bold) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                BillTextField("Billing Period", period) { period = it }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BillTextField("Start (YYYY-MM-DD)", startDate, Modifier.weight(1f)) { startDate = it }
                    BillTextField("End (YYYY-MM-DD)", endDate, Modifier.weight(1f)) { endDate = it }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BillTextField("Grid Import kWh", importKwh, Modifier.weight(1f), numeric = true) { importKwh = it }
                    BillTextField("Grid Export kWh", exportKwh, Modifier.weight(1f), numeric = true) { exportKwh = it }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BillTextField("Fixed (${settings.currency})", fixedCharges, Modifier.weight(1f), numeric = true) { fixedCharges = it }
                    BillTextField("Taxes (${settings.currency})", taxes, Modifier.weight(1f), numeric = true) { taxes = it }
                }
                BillTextField("Actual Bill Amount (${settings.currency})", actualAmount, numeric = true) { actualAmount = it }
                BillTextField("Notes", notes) { notes = it }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSubmit(
                        CreateUtilityBillRequest(
                            billingPeriod = period.trim().ifBlank { "$startDate to $endDate" },
                            startDate = startDate.trim(),
                            endDate = endDate.trim(),
                            gridImportKwh = importKwh.toDoubleOrNull() ?: 0.0,
                            gridExportKwh = exportKwh.toDoubleOrNull() ?: 0.0,
                            fixedCharges = fixedCharges.toDoubleOrNull() ?: 0.0,
                            taxesFees = taxes.toDoubleOrNull() ?: 0.0,
                            actualBillAmount = actualAmount.toDoubleOrNull() ?: 0.0,
                            importRate = settings.importTariff,
                            exportRate = settings.exportTariff,
                            notes = notes.trim()
                        )
                    )
                },
                colors = ButtonDefaults.buttonColors(containerColor = BrandGreen)
            ) {
                Text("Save & Compare", color = Color(0xFF04140D), fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
        }
    )
}

@Composable
private fun TariffSettingsDialog(
    current: SolarSettings,
    onDismiss: () -> Unit,
    onSave: (SolarCalculateRequest) -> Unit
) {
    var importRate by remember { mutableStateOf(current.importTariff.toString()) }
    var exportRate by remember { mutableStateOf(current.exportTariff.toString()) }
    var fixedCharge by remember { mutableStateOf(current.fixedCharge.toString()) }
    var capacityKwp by remember { mutableStateOf(current.capacityKwp.toString()) }
    var systemCost by remember { mutableStateOf(current.systemCost.toString()) }
    var sunHours by remember { mutableStateOf(current.peakSunHours.toString()) }
    var derate by remember { mutableStateOf(current.derateFactor.toString()) }
    var currency by remember { mutableStateOf(current.currency.ifBlank { "₹" }) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = CardDark,
        titleContentColor = TextPrimary,
        title = { Text("Tariff & ROI Calculator", fontWeight = FontWeight.Bold) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BillTextField("Import Rate/kWh", importRate, Modifier.weight(1f), numeric = true) { importRate = it }
                    BillTextField("Export Rate/kWh", exportRate, Modifier.weight(1f), numeric = true) { exportRate = it }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BillTextField("Fixed Charge", fixedCharge, Modifier.weight(1f), numeric = true) { fixedCharge = it }
                    BillTextField("Currency", currency, Modifier.weight(1f)) { currency = it }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BillTextField("Plant kWp", capacityKwp, Modifier.weight(1f), numeric = true) { capacityKwp = it }
                    BillTextField("System Cost", systemCost, Modifier.weight(1f), numeric = true) { systemCost = it }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BillTextField("Peak Sun Hours", sunHours, Modifier.weight(1f), numeric = true) { sunHours = it }
                    BillTextField("Derate Factor", derate, Modifier.weight(1f), numeric = true) { derate = it }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        SolarCalculateRequest(
                            save = true,
                            capacityKwp = capacityKwp.toDoubleOrNull() ?: current.capacityKwp,
                            importTariff = importRate.toDoubleOrNull() ?: current.importTariff,
                            exportTariff = exportRate.toDoubleOrNull() ?: current.exportTariff,
                            systemCost = systemCost.toDoubleOrNull() ?: current.systemCost,
                            peakSunHours = sunHours.toDoubleOrNull() ?: current.peakSunHours,
                            derateFactor = derate.toDoubleOrNull() ?: current.derateFactor,
                            fixedCharge = fixedCharge.toDoubleOrNull() ?: current.fixedCharge,
                            taxPct = current.taxPct,
                            currency = currency.trim().ifBlank { current.currency }
                        )
                    )
                },
                colors = ButtonDefaults.buttonColors(containerColor = BrandCyan)
            ) {
                Text("Save & Calculate", color = Color(0xFF041422), fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = TextSecondary) }
        }
    )
}

@Composable
private fun BillTextField(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    numeric: Boolean = false,
    onValueChange: (String) -> Unit
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label, fontSize = 11.sp, color = TextSecondary) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = if (numeric) KeyboardType.Decimal else KeyboardType.Text),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = BrandCyan,
            unfocusedBorderColor = CardBorder,
            focusedTextColor = TextPrimary,
            unfocusedTextColor = TextPrimary
        ),
        modifier = modifier.fillMaxWidth()
    )
}

@Composable
private fun BalanceMiniCell(label: String, value: String, tint: Color, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(SurfaceDark.copy(alpha = 0.8f))
            .padding(horizontal = 8.dp, vertical = 6.dp)
    ) {
        Text(label, fontSize = 9.sp, color = TextMuted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(value, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = tint, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun CompareDot(label: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(color))
        Text(label, fontSize = 10.sp, color = TextSecondary)
    }
}

private fun fmtBill0(v: Double): String = String.format(Locale.US, "%.0f", v)
private fun fmtBill1(v: Double): String = String.format(Locale.US, "%.1f", v)
private fun fmtBill2(v: Double): String = String.format(Locale.US, "%.2f", v)
