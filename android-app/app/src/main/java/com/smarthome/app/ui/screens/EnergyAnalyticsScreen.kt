package com.smarthome.app.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun EnergyAnalyticsScreen(
    viewModel: HomeViewModel,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val energyHistory by viewModel.energyHistoryState.collectAsState()
    val bootstrap by viewModel.bootstrapState.collectAsState()
    var selectedRange by remember { mutableStateOf("24 Hours") }

    LaunchedEffect(selectedRange) {
        val rangeParam = when (selectedRange) {
            "7 Days" -> "7d"
            "30 Days" -> "30d"
            else -> "24h"
        }
        viewModel.refreshEnergyHistory(rangeParam)
    }

    val summary = energyHistory.summary
    val historySlots = energyHistory.history

    val todayKwh = summary?.today?.displayKwh ?: summary?.last24h?.displayKwh ?: bootstrap.breaker.displayEnergy
    val yesterdayKwh = summary?.yesterday?.displayKwh ?: 0.0
    val monthKwh = summary?.thisMonth?.kwh ?: 0.0
    val estBill = summary?.thisMonth?.projectedCost ?: summary?.today?.cost ?: 0.0
    val currency = summary?.settings?.currency ?: "₹"

    val deltaPct: Double? = if (yesterdayKwh > 0.01) {
        ((todayKwh - yesterdayKwh) / yesterdayKwh) * 100.0
    } else null

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(horizontal = 16.dp)
    ) {
        // 1. Top Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onNavigateBack) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                }
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Energy Analytics",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimary
                )
            }

            IconButton(onClick = {
                val r = when (selectedRange) {
                    "7 Days" -> "7d"
                    "30 Days" -> "30d"
                    else -> "24h"
                }
                viewModel.refreshEnergyHistory(r)
            }) {
                Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = TextSecondary)
            }
        }

        // 2. Time Range Selector: [ 24 Hours | 7 Days | 30 Days ]
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(42.dp)
                .clip(RoundedCornerShape(21.dp))
                .background(SurfaceDark)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf("24 Hours", "7 Days", "30 Days").forEach { range ->
                val isSelected = selectedRange == range
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(RoundedCornerShape(17.dp))
                        .background(if (isSelected) BrandBlue else Color.Transparent)
                        .clickable { selectedRange = range },
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = range,
                        fontSize = 12.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) Color.White else TextMuted
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // 3. Hero Metric Card
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            backgroundColor = CardDark.copy(alpha = 0.95f),
            borderColor = CardBorder.copy(alpha = 0.5f),
            contentPadding = PaddingValues(18.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "%.2f kWh".format(todayKwh),
                        fontSize = 30.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimary
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = if (selectedRange == "24 Hours") "Today's Energy" else "$selectedRange Total",
                        fontSize = 13.sp,
                        color = TextSecondary
                    )
                }

                if (deltaPct != null) {
                    val isSaving = deltaPct <= 0
                    val badgeColor = if (isSaving) BrandGreen else BrandAmber
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(badgeColor.copy(alpha = 0.18f))
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = "${if (isSaving) "▼" else "▲"} %.0f%%".format(kotlin.math.abs(deltaPct)),
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = badgeColor
                        )
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(BrandGreenGlow)
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = "LIVE",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandGreen
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // 4. Smooth Curved Spline Line Chart with Y-Axis Scale
        GlassCard(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            backgroundColor = SurfaceDark.copy(alpha = 0.92f),
            contentPadding = PaddingValues(16.dp)
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                if (historySlots.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth(),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                text = "Recording Energy Snapshots...",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimary
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Background power integration is running on the edge server.",
                                fontSize = 11.sp,
                                color = TextMuted
                            )
                        }
                    }
                } else {
                    val maxKwhVal = historySlots.maxOfOrNull { it.kwh.toFloat() }?.coerceAtLeast(0.5f) ?: 1.0f
                    val maxY = maxKwhVal * 1.2f

                    Row(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        // Left Y-Axis Labels
                        Column(
                            modifier = Modifier
                                .fillMaxHeight()
                                .padding(end = 8.dp, top = 6.dp, bottom = 6.dp),
                            verticalArrangement = Arrangement.SpaceBetween,
                            horizontalAlignment = Alignment.End
                        ) {
                            Text("%.1f".format(maxY), fontSize = 10.sp, color = TextMuted)
                            Text("%.1f".format(maxY * 0.66f), fontSize = 10.sp, color = TextMuted)
                            Text("%.1f".format(maxY * 0.33f), fontSize = 10.sp, color = TextMuted)
                            Text("0.0", fontSize = 10.sp, color = TextMuted)
                        }

                        // Chart Canvas
                        Canvas(modifier = Modifier.weight(1f).fillMaxHeight()) {
                            val w = size.width
                            val h = size.height

                            val gridCount = 4
                            for (i in 0..gridCount) {
                                val y = (i.toFloat() / gridCount) * (h - 16.dp.toPx()) + 8.dp.toPx()
                                drawLine(
                                    color = CardBorder.copy(alpha = 0.25f),
                                    start = Offset(0f, y),
                                    end = Offset(w, y),
                                    strokeWidth = 1f
                                )
                            }

                            val points = historySlots.mapIndexed { index, pt ->
                                val x = if (historySlots.size > 1) {
                                    (index.toFloat() / (historySlots.size - 1)) * w
                                } else w / 2
                                val y = h - (pt.kwh.toFloat() / maxY) * (h - 16.dp.toPx()) - 8.dp.toPx()
                                Offset(x, y)
                            }

                            if (points.isNotEmpty()) {
                                val path = Path()
                                val fillPath = Path()

                                path.moveTo(points.first().x, points.first().y)
                                fillPath.moveTo(points.first().x, h)
                                fillPath.lineTo(points.first().x, points.first().y)

                                for (i in 0 until points.size - 1) {
                                    val p0 = points[i]
                                    val p1 = points[i + 1]
                                    val cx = (p0.x + p1.x) / 2
                                    path.cubicTo(cx, p0.y, cx, p1.y, p1.x, p1.y)
                                    fillPath.cubicTo(cx, p0.y, cx, p1.y, p1.x, p1.y)
                                }

                                fillPath.lineTo(points.last().x, h)
                                fillPath.close()

                                drawPath(
                                    path = fillPath,
                                    brush = Brush.verticalGradient(
                                        listOf(BrandCyan.copy(alpha = 0.35f), Color.Transparent)
                                    )
                                )

                                drawPath(
                                    path = path,
                                    color = BrandCyan,
                                    style = Stroke(width = 3.dp.toPx())
                                )

                                points.forEach { pt ->
                                    drawCircle(color = BgDark, radius = 4.dp.toPx(), center = pt)
                                    drawCircle(color = BrandCyan, radius = 2.5.dp.toPx(), center = pt)
                                }
                            }
                        }
                    }

                    // X-Axis Labels
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 28.dp, top = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        val labelsToShow = when {
                            historySlots.size <= 5 -> historySlots.map { it.lbl }
                            else -> listOf(
                                historySlots.first().lbl,
                                historySlots[historySlots.size / 4].lbl,
                                historySlots[historySlots.size / 2].lbl,
                                historySlots[3 * historySlots.size / 4].lbl,
                                historySlots.last().lbl
                            )
                        }

                        labelsToShow.forEach { label ->
                            Text(text = label, fontSize = 10.sp, color = TextMuted)
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(14.dp))

        // 5. Bottom 3 Real Summary Cards
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            AnalyticsSmallCard(
                title = "Yesterday",
                value = "%.2f kWh".format(yesterdayKwh),
                modifier = Modifier.weight(1f)
            )

            AnalyticsSmallCard(
                title = "Month to Date",
                value = "%.2f kWh".format(monthKwh),
                modifier = Modifier.weight(1f)
            )

            AnalyticsSmallCard(
                title = "Est. Bill",
                value = "$currency%.2f".format(estBill),
                highlightColor = BrandGreen,
                modifier = Modifier.weight(1f)
            )
        }

        Spacer(modifier = Modifier.height(18.dp))
    }
}

@Composable
fun AnalyticsSmallCard(
    title: String,
    value: String,
    highlightColor: Color = TextPrimary,
    modifier: Modifier = Modifier
) {
    GlassCard(
        modifier = modifier,
        backgroundColor = SurfaceDark.copy(alpha = 0.9f),
        contentPadding = PaddingValues(12.dp)
    ) {
        Column {
            Text(
                text = title,
                fontSize = 11.sp,
                color = TextMuted,
                fontWeight = FontWeight.Medium
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = value,
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                color = highlightColor
            )
        }
    }
}
