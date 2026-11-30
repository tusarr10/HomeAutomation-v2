package com.smarthome.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smarthome.app.data.model.RoomModel
import com.smarthome.app.ui.components.GlassCard
import com.smarthome.app.ui.theme.*
import com.smarthome.app.viewmodel.HomeViewModel

@Composable
fun RoomsScreen(
    viewModel: HomeViewModel,
    onSelectRoom: (String) -> Unit,
    onNavigateBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bootstrap by viewModel.bootstrapState.collectAsState()
    var selectedTab by remember { mutableStateOf("Rooms") }

    val allRelays = bootstrap.relays

    // Dynamically derive rooms from server rooms list OR unique rooms from server relays
    val roomsList: List<RoomModel> = remember(bootstrap.rooms, allRelays) {
        if (bootstrap.rooms.isNotEmpty()) {
            bootstrap.rooms
        } else {
            allRelays.map { it.room }.filter { it.isNotBlank() }.distinct().mapIndexed { index, roomName ->
                RoomModel(
                    id = "derived_$index",
                    name = roomName,
                    floor = "Ground Floor",
                    icon = "room",
                    deviceCount = allRelays.count { it.room.equals(roomName, ignoreCase = true) }
                )
            }
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BgDark)
            .padding(16.dp)
    ) {
        // 1. Header with back arrow and title
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onNavigateBack) {
                Icon(
                    imageVector = Icons.Default.ArrowBack,
                    contentDescription = "Back",
                    tint = TextPrimary
                )
            }
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Rooms & Homes",
                style = MaterialTheme.typography.headlineMedium,
                fontWeight = FontWeight.Bold,
                color = TextPrimary
            )
        }

        Spacer(modifier = Modifier.height(16.dp))

        // 2. Segmented Toggle [ Homes | Rooms ]
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(44.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(SurfaceDark)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(18.dp))
                    .background(if (selectedTab == "Homes") BrandBlue else Color.Transparent)
                    .clickable { selectedTab = "Homes" },
                contentAlignment = Alignment.Center
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Home,
                        contentDescription = null,
                        tint = if (selectedTab == "Homes") Color.White else TextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Homes",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (selectedTab == "Homes") Color.White else TextMuted
                    )
                }
            }

            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(18.dp))
                    .background(if (selectedTab == "Rooms") BrandBlue else Color.Transparent)
                    .clickable { selectedTab = "Rooms" },
                contentAlignment = Alignment.Center
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.MeetingRoom,
                        contentDescription = null,
                        tint = if (selectedTab == "Rooms") Color.White else TextMuted,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Rooms (${roomsList.size})",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (selectedTab == "Rooms") Color.White else TextMuted
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        if (roomsList.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    contentPadding = PaddingValues(24.dp)
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Default.MeetingRoom,
                            contentDescription = null,
                            tint = TextMuted,
                            modifier = Modifier.size(44.dp)
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "No Rooms Found",
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "No rooms or relays are registered on the server yet.",
                            fontSize = 13.sp,
                            color = TextSecondary
                        )
                    }
                }
            }
        } else {
            // 3. Grid of Live Server Room Cards
            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                modifier = Modifier.fillMaxSize(),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                contentPadding = PaddingValues(bottom = 90.dp)
            ) {
                items(roomsList) { room ->
                    val deviceCount = allRelays.count { it.room.equals(room.name, ignoreCase = true) }
                    val activeCount = allRelays.count { it.room.equals(room.name, ignoreCase = true) && it.state }

                    val (roomIcon, iconColor) = when (room.name.lowercase()) {
                        "living room" -> Pair(Icons.Default.Weekend, BrandGreen)
                        "bedroom" -> Pair(Icons.Default.Bed, Color(0xFFA855F7))
                        "dining" -> Pair(Icons.Default.Restaurant, Color(0xFFEC4899))
                        "kitchen" -> Pair(Icons.Default.SoupKitchen, BrandAmber)
                        "veranda", "balcony" -> Pair(Icons.Default.Yard, BrandGreen)
                        "utility", "hall" -> Pair(Icons.Default.Settings, BrandCyan)
                        else -> Pair(Icons.Default.MeetingRoom, BrandBlue)
                    }

                    GlassCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(130.dp)
                            .clickable { onSelectRoom(room.name) },
                        borderColor = if (activeCount > 0) BrandGreen.copy(alpha = 0.6f) else CardBorder.copy(alpha = 0.4f),
                        backgroundColor = if (activeCount > 0) CardDark.copy(alpha = 0.95f) else SurfaceDark.copy(alpha = 0.8f),
                        contentPadding = PaddingValues(14.dp)
                    ) {
                        Column(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(iconColor.copy(alpha = 0.15f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = roomIcon,
                                        contentDescription = null,
                                        tint = iconColor,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }

                                if (activeCount > 0) {
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(8.dp))
                                            .background(BrandGreen.copy(alpha = 0.2f))
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                    ) {
                                        Text("$activeCount ON", fontSize = 10.sp, color = BrandGreen, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }

                            Column {
                                Text(
                                    text = room.name,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TextPrimary
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = "$deviceCount devices",
                                    fontSize = 12.sp,
                                    color = TextSecondary
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
