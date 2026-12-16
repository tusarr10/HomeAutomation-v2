package com.smarthome.app

import com.smarthome.app.data.api.NetworkClient
import com.smarthome.app.data.model.AuthMeResponse
import com.smarthome.app.data.model.AuthSessionsResponse
import com.smarthome.app.data.model.MobileLoginRequest
import com.smarthome.app.data.model.MobileLoginResponse
import com.smarthome.app.data.model.RoomModel
import com.smarthome.app.data.model.UserInfo
import com.smarthome.app.data.model.UserRecordModel
import com.smarthome.app.data.model.UserScopeModel
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.Request
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.ServerSocket
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

class RbacAndAuthModelsTest {

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
        coerceInputValues = true
    }

    @Test
    fun roleDerivationMatchesRelayServerPolicy() {
        val superAdmin = UserInfo(id = "1", username = "root", isSuperuser = true)
        assertTrue(superAdmin.isAdmin)
        assertTrue(superAdmin.canManage)
        assertTrue(superAdmin.canControl)
        assertFalse(superAdmin.isFamilyOrGuestRestricted)
        assertFalse(superAdmin.isViewerOnly)

        val admin = UserInfo(id = "2", username = "admin", roles = listOf("ADMIN"))
        assertTrue(admin.isAdmin)
        assertTrue(admin.canManage)
        assertTrue(admin.canControl)

        val homeAdmin = UserInfo(id = "3", username = "mgr", roles = listOf("HOME_ADMIN"))
        assertFalse(homeAdmin.isAdmin)
        assertTrue(homeAdmin.canManage)
        assertTrue(homeAdmin.canControl)
        assertFalse(homeAdmin.isFamilyOrGuestRestricted)

        val family = UserInfo(id = "4", username = "kid", roles = listOf("FAMILY_MEMBER"))
        assertFalse(family.isAdmin)
        assertFalse(family.canManage)
        assertTrue(family.canControl)
        assertTrue(family.isFamilyOrGuestRestricted)
        assertFalse(family.isViewerOnly)

        val guest = UserInfo(id = "5", username = "guest", roles = listOf("GUEST"))
        assertFalse(guest.isAdmin)
        assertFalse(guest.canManage)
        assertTrue(guest.canControl)
        assertTrue(guest.isFamilyOrGuestRestricted)

        val viewer = UserInfo(id = "6", username = "viewer", roles = listOf("VIEWER"))
        assertFalse(viewer.isAdmin)
        assertFalse(viewer.canManage)
        assertFalse(viewer.canControl)
        assertTrue(viewer.isFamilyOrGuestRestricted)
        assertTrue(viewer.isViewerOnly)
    }

    @Test
    fun permissionFallbacksGrantExpectedCapabilities() {
        val permAdmin = UserInfo(id = "10", username = "padmin", permissions = listOf("users:manage"))
        assertTrue(permAdmin.isAdmin)
        assertTrue(permAdmin.canManage)
        assertTrue(permAdmin.canControl)

        val permManager = UserInfo(id = "11", username = "pmgr", permissions = listOf("rooms:manage"))
        assertFalse(permManager.isAdmin)
        assertTrue(permManager.canManage)
        assertTrue(permManager.canControl)

        val permOperator = UserInfo(id = "12", username = "pop", permissions = listOf("devices:control"))
        assertFalse(permOperator.isAdmin)
        assertFalse(permOperator.canManage)
        assertTrue(permOperator.canControl)

        val readOnlyPerm = UserInfo(id = "13", username = "pread", permissions = listOf("devices:view", "telemetry:view"))
        assertFalse(readOnlyPerm.isAdmin)
        assertFalse(readOnlyPerm.canManage)
        assertFalse(readOnlyPerm.canControl)
        assertTrue(readOnlyPerm.isViewerOnly)
    }

    @Test
    fun explicitRoomScopeFilteringRestrictsFamilyAndGuestAccounts() {
        val rooms = listOf(
            RoomModel(id = "1", name = "Living Room"),
            RoomModel(id = "2", name = "Bedroom"),
            RoomModel(id = "3", name = "Kitchen")
        )
        val guestScoped = UserInfo(
            id = "20",
            username = "guest_bedroom",
            roles = listOf("GUEST"),
            scopes = listOf(
                UserScopeModel(id = 9, scopeType = "ROOM", scopeIdentifier = "2", name = "Bedroom")
            )
        )

        assertTrue(guestScoped.hasRestrictedRoomScopes())
        val visible = guestScoped.filterAccessibleRooms(rooms)
        assertEquals(listOf("Bedroom"), visible.map { it.name })
        assertTrue(guestScoped.canAccessRoomName("Bedroom", rooms))
        assertFalse(guestScoped.canAccessRoomName("Kitchen", rooms))

        // Global scope overrides room restriction
        val globalGuest = guestScoped.copy(
            scopes = guestScoped.scopes + UserScopeModel(id = 1, scopeType = "GLOBAL", scopeIdentifier = "*", name = "All")
        )
        assertFalse(globalGuest.hasRestrictedRoomScopes())
        assertEquals(3, globalGuest.filterAccessibleRooms(rooms).size)

        // Admin ignores room scope limits
        val adminWithRoomScope = guestScoped.copy(roles = listOf("ADMIN"))
        assertFalse(adminWithRoomScope.hasRestrictedRoomScopes())
        assertEquals(3, adminWithRoomScope.filterAccessibleRooms(rooms).size)
    }

    @Test
    fun authAndSessionPayloadsSerializeAndDeserializeCorrectly() {
        val reqJson = json.encodeToString(MobileLoginRequest("family1", "secret123", rememberMe = false))
        assertTrue(reqJson.contains("\"remember_me\":false"))

        val rawMe = """
            {
              "success": true,
              "user": {
                "id": 7,
                "username": "kid1",
                "full_name": "Alex Doe",
                "email": "alex@home.local",
                "is_active": 1,
                "is_superuser": 0,
                "role": "FAMILY_MEMBER",
                "roles": ["FAMILY_MEMBER"],
                "permissions": ["devices:control", "homes:view"],
                "scopes": [{"id": 3, "scope_type": "ROOM", "scope_identifier": "1", "name": "Living Room"}],
                "active_sessions": 2
              }
            }
        """.trimIndent()
        val meResp = json.decodeFromString<AuthMeResponse>(rawMe)
        assertTrue(meResp.success)
        val usr = meResp.user!!
        assertEquals("7", usr.id)
        assertEquals("Alex Doe", usr.displayName)
        assertFalse(usr.canManage)
        assertTrue(usr.canControl)
        assertEquals(1, usr.scopes.size)
        assertEquals(2, usr.activeSessions)

        val rawSessions = """
            {
              "success": true,
              "sessions": [
                {
                  "token_prefix": "abc123def456...",
                  "user_id": 7,
                  "ip_address": "192.168.1.44",
                  "user_agent": "SmartHomeAndroid/2.0",
                  "last_active_at": "2026-12-13T18:00:00Z",
                  "is_revoked": false,
                  "is_current": true
                }
              ]
            }
        """.trimIndent()
        val sessionsResp = json.decodeFromString<AuthSessionsResponse>(rawSessions)
        assertTrue(sessionsResp.success)
        assertEquals(1, sessionsResp.sessions.size)
        assertTrue(sessionsResp.sessions.first().isCurrent)
        assertEquals("192.168.1.44", sessionsResp.sessions.first().ipAddress)

        val loginResp = json.decodeFromString<MobileLoginResponse>("""{"success":false,"error":"Invalid credentials"}""")
        assertFalse(loginResp.success)
        assertEquals("Invalid credentials", loginResp.error)

        val userRec = UserRecordModel(id = "4", username = "v1", roles = listOf("VIEWER"))
        assertEquals("Read-Only Viewer", userRec.displayRole)
    }

    @Test
    fun networkClientInterceptorTriggers401And403CallbacksAppropriately() {
        val server = ServerSocket(0)
        val port = server.localPort
        val unauthPaths = mutableListOf<String>()
        val forbiddenMsgs = mutableListOf<String>()
        val doneLatch = CountDownLatch(3)

        val serverThread = thread {
            repeat(3) {
                server.accept().use { sock ->
                    val reader = sock.getInputStream().bufferedReader()
                    val firstLine = reader.readLine().orEmpty()
                    while (true) {
                        val line = reader.readLine() ?: break
                        if (line.isEmpty()) break
                    }
                    val out = sock.getOutputStream()
                    val httpResp = when {
                        firstLine.contains("/api/v1/mobile/login") -> {
                            val b = """{"success":false,"error":"Invalid credentials"}"""
                            "HTTP/1.1 401 Unauthorized\r\nContent-Type: application/json\r\nContent-Length: ${b.toByteArray().size}\r\nConnection: close\r\n\r\n$b"
                        }
                        firstLine.contains("/api/v1/auth/me") -> {
                            val b = """{"success":false,"error":"Session expired"}"""
                            "HTTP/1.1 401 Unauthorized\r\nContent-Type: application/json\r\nContent-Length: ${b.toByteArray().size}\r\nConnection: close\r\n\r\n$b"
                        }
                        else -> {
                            val b = """{"success":false,"error":"Family account can play Scenes only"}"""
                            "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json\r\nContent-Length: ${b.toByteArray().size}\r\nConnection: close\r\n\r\n$b"
                        }
                    }
                    out.write(httpResp.toByteArray())
                    out.flush()
                }
            }
        }

        try {
            val client = NetworkClient()
            client.updateConnection("http://127.0.0.1:$port", "test_token")
            client.onUnauthorized = { path ->
                unauthPaths.add(path)
                doneLatch.countDown()
            }
            client.onForbidden = { msg ->
                forbiddenMsgs.add(msg)
                doneLatch.countDown()
            }

            // 1. Login 401 must NOT trigger session-expired callback
            client.okHttpClient.newCall(
                Request.Builder().url("http://127.0.0.1:$port/api/v1/mobile/login").build()
            ).execute().use { resp ->
                assertEquals(401, resp.code)
                doneLatch.countDown()
            }
            assertTrue(unauthPaths.isEmpty())

            // 2. /api/v1/auth/me 401 MUST trigger onUnauthorized
            client.okHttpClient.newCall(
                Request.Builder().url("http://127.0.0.1:$port/api/v1/auth/me").build()
            ).execute().use { resp ->
                assertEquals(401, resp.code)
                assertEquals("Bearer test_token", resp.request.header("Authorization"))
            }

            // 3. 403 MUST trigger onForbidden with server error message and leave body readable
            client.okHttpClient.newCall(
                Request.Builder().url("http://127.0.0.1:$port/api/v1/admin/users").build()
            ).execute().use { resp ->
                assertEquals(403, resp.code)
                val body = resp.body?.string().orEmpty()
                assertTrue(body.contains("Family account can play Scenes only"))
            }

            assertTrue(doneLatch.await(3, TimeUnit.SECONDS))
            assertEquals(listOf("/api/v1/auth/me"), unauthPaths)
            assertEquals(listOf("Family account can play Scenes only"), forbiddenMsgs)
        } finally {
            server.close()
            serverThread.join(1000)
        }
    }
}
