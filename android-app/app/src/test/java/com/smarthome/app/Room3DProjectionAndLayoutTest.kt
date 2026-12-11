package com.smarthome.app

import com.smarthome.app.data.model.AppliancePlacement3D
import com.smarthome.app.data.model.RelayCategory
import com.smarthome.app.data.model.RelayModel
import com.smarthome.app.data.model.RoomDimensions
import com.smarthome.app.data.model.RoomFurnitureItem
import com.smarthome.app.data.model.RoomLayoutCodec
import com.smarthome.app.data.model.RoomLayoutState
import com.smarthome.app.data.model.RoomModelLibrary
import com.smarthome.app.data.model.RoomStageProjection
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class Room3DProjectionAndLayoutTest {

    @Test
    fun `3d projection and inverse floor unprojection round-trip screen delta`() {
        val dims = RoomDimensions(width = 5.0f, depth = 4.0f, height = 2.8f)
        val yaw = -36f
        val pitch = 34f
        val pxPerMeter = 80f
        val originX = 400f
        val originY = 300f

        val pStart = RoomStageProjection.projectToScreen(2.0f, 0f, 1.5f, dims, yaw, pitch, pxPerMeter, originX, originY)
        val pEnd = RoomStageProjection.projectToScreen(3.15f, 0f, 2.30f, dims, yaw, pitch, pxPerMeter, originX, originY)

        val (dx, dz) = RoomStageProjection.unprojectFloorDelta(
            screenDx = pEnd.sx - pStart.sx,
            screenDy = pEnd.sy - pStart.sy,
            yawDeg = yaw,
            pitchDeg = pitch,
            pxPerMeter = pxPerMeter
        )

        assertEquals(1.15f, dx, 0.02f)
        assertEquals(0.80f, dz, 0.02f)
    }

    @Test
    fun `higher elevation projects higher up on screen in 3d and collapses in 2d`() {
        val dims = RoomDimensions(5.0f, 4.0f, 2.8f)
        val floor3D = RoomStageProjection.projectToScreen(2.5f, 0.0f, 2.0f, dims, -36f, 34f, 80f, 400f, 300f)
        val ceiling3D = RoomStageProjection.projectToScreen(2.5f, 2.4f, 2.0f, dims, -36f, 34f, 80f, 400f, 300f)
        assertTrue("Ceiling y should have smaller screenY in 3D", ceiling3D.sy < floor3D.sy)

        val floor2D = RoomStageProjection.projectToScreen(2.5f, 0.0f, 2.0f, dims, 0f, 90f, 80f, 400f, 300f)
        val ceiling2D = RoomStageProjection.projectToScreen(2.5f, 2.4f, 2.0f, dims, 0f, 90f, 80f, 400f, 300f)
        assertEquals(floor2D.sy, ceiling2D.sy, 0.01f)
    }

    @Test
    fun `legacy array posX posY layout parses cleanly and encodes canonical metric patch`() {
        val relays = listOf(
            RelayModel(nodeId = "esp1", channelId = 1, name = "Ceiling Fan", function = "Fan", room = "Living Room"),
            RelayModel(nodeId = "esp1", channelId = 2, name = "Main Bulb", function = "Light", room = "Living Room")
        )
        val legacyJson = """
            {
              "view": "3d",
              "dimensions": { "width": 6.0, "depth": 4.5, "height": 3.0 },
              "appliances": [
                { "nodeId": "esp1", "channelId": 1, "posX": 260, "posY": 208 }
              ]
            }
        """.trimIndent()

        val parsed = RoomLayoutCodec.parse(legacyJson, "Living Room", relays)
        assertEquals(6.0f, parsed.dimensions.width, 0.01f)
        assertEquals(4.5f, parsed.dimensions.depth, 0.01f)
        assertEquals(3.0f, parsed.dimensions.height, 0.01f)
        val fanPlacement = parsed.appliances["esp1:1"]!!
        assertEquals(3.0f, fanPlacement.x, 0.1f)
        assertEquals(2.4f, fanPlacement.y, 0.05f)
        assertTrue(parsed.furniture.isNotEmpty())
        assertEquals(3, parsed.scenes.size)

        // Resize furniture & scale appliance, verify round-trip serialization
        val resizedState = RoomLayoutState(
            defaultView = "3d",
            dimensions = parsed.dimensions,
            appliances = parsed.appliances + ("esp1:1" to AppliancePlacement3D("esp1", 1, 3.2f, 2.4f, 2.1f, 1.55f)),
            furniture = listOf(
                RoomFurnitureItem("f_sofa", "sofa", "Modular Sofa", x = 2.8f, y = 0f, z = 3.1f, widthM = 2.75f, depthM = 1.15f, heightM = 0.85f, rotationDeg = 90f)
            ),
            scenes = parsed.scenes
        )
        val patch = RoomLayoutCodec.encodePatch(resizedState)
        assertEquals("3d", patch["view"]?.jsonPrimitive?.content)
        val appObj = patch["appliances"]?.jsonObject?.get("esp1:1")?.jsonObject!!
        assertEquals(1.55f, appObj["scale"]!!.jsonPrimitive.content.toFloat(), 0.01f)

        val reparsed = RoomLayoutCodec.parse(patch.toString(), "Living Room", relays)
        assertEquals(2.75f, reparsed.furniture.first().widthM, 0.01f)
        assertEquals(1.15f, reparsed.furniture.first().depthM, 0.01f)
        assertEquals(90f, reparsed.furniture.first().rotationDeg, 0.01f)
        assertEquals(1.55f, reparsed.appliances["esp1:1"]!!.scale, 0.01f)
    }

    @Test
    fun `relay category classifier classifies fan light media socket accurately`() {
        assertEquals(RelayCategory.FAN, RelayCategory.classify(RelayModel(name = "Bedroom Ceiling Fan", function = "")))
        assertEquals(RelayCategory.LIGHT, RelayCategory.classify(RelayModel(name = "Bed Lamp", function = "Light")))
        assertEquals(RelayCategory.MEDIA, RelayCategory.classify(RelayModel(name = "Split AC", function = "")))
        assertEquals(RelayCategory.SOCKET, RelayCategory.classify(RelayModel(name = "Wall Outlet", function = "Socket")))
    }

    @Test
    fun `2d collision avoidance separates coincident markers within room bounds`() {
        val overlapping = listOf(150f to 150f, 150f to 150f, 154f to 150f)
        val resolved = RoomStageProjection.resolveMarkerCollisions(
            anchors = overlapping,
            minDistancePx = 36f,
            boundsMinX = 40f,
            boundsMaxX = 500f,
            boundsMinY = 40f,
            boundsMaxY = 500f
        )
        assertEquals(3, resolved.size)
        for (i in resolved.indices) {
            for (j in i + 1 until resolved.size) {
                val dist = kotlin.math.hypot(
                    (resolved[j].first - resolved[i].first).toDouble(),
                    (resolved[j].second - resolved[i].second).toDouble()
                )
                assertTrue("Markers $i and $j remained too close ($dist px)", dist >= 28.0)
            }
        }
    }

    @Test
    fun `model library resolves distinct GLB assets for smart home appliances`() {
        assertEquals("ceiling_fan.glb", RoomModelLibrary.resolveApplianceModel(RelayModel(name = "Fan 1")).assetPath.substringAfterLast('/'))
        assertEquals("tube_light.glb", RoomModelLibrary.resolveApplianceModel(RelayModel(name = "Tube Light")).assetPath.substringAfterLast('/'))
        assertEquals("split_ac.glb", RoomModelLibrary.resolveApplianceModel(RelayModel(name = "Split AC")).assetPath.substringAfterLast('/'))
        assertEquals("smart_tv.glb", RoomModelLibrary.resolveApplianceModel(RelayModel(name = "Living Room TV")).assetPath.substringAfterLast('/'))
        assertEquals("bed_lamp.glb", RoomModelLibrary.resolveApplianceModel(RelayModel(name = "Bedside Lamp")).assetPath.substringAfterLast('/'))
        assertEquals("ceiling_light.glb", RoomModelLibrary.resolveApplianceModel(RelayModel(name = "PCF Relay 1", function = "Light")).assetPath.substringAfterLast('/'))
        assertEquals("wall_socket.glb", RoomModelLibrary.resolveApplianceModel(RelayModel(name = "PCF Relay 1", function = "Socket")).assetPath.substringAfterLast('/'))

        val bulbRelay = RelayModel(nodeId = "n1", channelId = 11, name = "Bulb windows", function = "Light", icon = "bulb")
        assertEquals("wall_bulb.glb", RoomModelLibrary.resolveRenderModel(bulbRelay, AppliancePlacement3D("n1", 11, 3.55f, 2.4f, 0.2f)).assetPath.substringAfterLast('/'))
        assertEquals("ceiling_light.glb", RoomModelLibrary.resolveRenderModel(bulbRelay, AppliancePlacement3D("n1", 11, 2.5f, 2.4f, 2.0f)).assetPath.substringAfterLast('/'))
    }
}
