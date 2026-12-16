package httpapi

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"smarthome-edge/internal/db"
	"smarthome-edge/internal/version"
)

func extractSessionToken(r *http.Request) string {
	authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
	if len(authHeader) > 7 && strings.EqualFold(authHeader[:7], "Bearer ") {
		if tok := strings.TrimSpace(authHeader[7:]); tok != "" {
			return tok
		}
	}
	if cookie, err := r.Cookie("session"); err == nil && strings.TrimSpace(cookie.Value) != "" {
		return strings.TrimSpace(cookie.Value)
	}
	if qTok := strings.TrimSpace(r.URL.Query().Get("token")); qTok != "" {
		return qTok
	}
	return ""
}

func formatUserPayload(u *db.UserRecord) map[string]interface{} {
	if u == nil {
		return nil
	}
	primaryRole := "FAMILY_MEMBER"
	if len(u.Roles) > 0 {
		primaryRole = u.Roles[0]
	} else if u.IsSuperuser {
		primaryRole = "SUPER_ADMIN"
	}
	scopes := u.Scopes
	if scopes == nil {
		scopes = make([]db.ScopeRecord, 0)
	}
	perms := u.Permissions
	if perms == nil {
		perms = make([]string, 0)
	}
	roles := u.Roles
	if roles == nil {
		roles = make([]string, 0)
	}
	return map[string]interface{}{
		"id":              u.ID,
		"username":        u.Username,
		"full_name":       u.FullName,
		"email":           u.Email,
		"is_active":       u.IsActive,
		"is_superuser":    u.IsSuperuser,
		"role":            primaryRole,
		"roles":           roles,
		"permissions":     perms,
		"scopes":          scopes,
		"active_sessions": u.ActiveSessions,
		"created_at":      u.CreatedAt,
		"assigned_nodes":  []string{"*"},
	}
}

func isAdminUser(u *db.UserRecord) bool {
	if u == nil {
		return false
	}
	if u.IsSuperuser {
		return true
	}
	for _, r := range u.Roles {
		up := strings.ToUpper(r)
		if up == "SUPER_ADMIN" || up == "ADMIN" || up == "HOME_OWNER" {
			return true
		}
	}
	for _, p := range u.Permissions {
		if p == "*" || p == "users:manage" || p == "roles:manage" || p == "scopes:manage" {
			return true
		}
	}
	return false
}

func canUserManage(u *db.UserRecord) bool {
	if isAdminUser(u) {
		return true
	}
	if u == nil {
		return false
	}
	for _, r := range u.Roles {
		up := strings.ToUpper(r)
		if up == "HOME_ADMIN" || up == "DEVICE_MANAGER" || up == "DEVELOPER" {
			return true
		}
	}
	for _, p := range u.Permissions {
		if p == "*" || p == "rooms:manage" || p == "homes:manage" || p == "devices:manage" || p == "config:manage" || p == "firmware:deploy" || p == "system:manage" {
			return true
		}
	}
	return false
}

func canUserControl(u *db.UserRecord) bool {
	if canUserManage(u) {
		return true
	}
	if u == nil {
		return false
	}
	for _, r := range u.Roles {
		up := strings.ToUpper(r)
		if up == "FAMILY_MEMBER" || up == "OPERATOR" || up == "GUEST" {
			return true
		}
	}
	for _, p := range u.Permissions {
		if p == "*" || p == "devices:control" || p == "commands:execute" {
			return true
		}
	}
	return false
}

// enforceAuthenticatedRolePolicy enforces least-privilege permissions when an authenticated non-admin
// user session (e.g. FAMILY_MEMBER, GUEST, VIEWER) is attached to a request.
// Returns true if the request was rejected and handled (403 Forbidden).
func (rt *Router) enforceAuthenticatedRolePolicy(w http.ResponseWriter, r *http.Request, path string) bool {
	tok := extractSessionToken(r)
	if tok == "" {
		return false
	}
	u, _, err := rt.resolveSessionUser(r)
	if err != nil || u == nil {
		return false
	}
	if canUserManage(u) {
		return false
	}

	// Read-only endpoints for Home UI + Mobile Bootstrap are allowed; restrict sensitive admin/system/logs reads
	if r.Method == http.MethodGet || r.Method == http.MethodHead {
		if strings.HasPrefix(path, "/api/v1/admin/") ||
			strings.HasPrefix(path, "/api/v1/system/") ||
			strings.HasPrefix(path, "/api/v1/audit") ||
			strings.HasPrefix(path, "/api/v1/logs") ||
			strings.HasPrefix(path, "/api/v1/littlefs") {
			// Allow unread-count polling cleanly for shared topbar helpers
			if path == "/api/v1/system/notifications/unread-count" {
				return false
			}
			sendJSON(w, http.StatusForbidden, map[string]interface{}{
				"success": false,
				"error":   "Restricted access: Home control & Scenes only",
			})
			return true
		}
		return false
	}

	// Consumer control allowlist: relay switching, room/home batch OFF/ON, IR transmit, and playing SCENE presets
	isRelayControl := (strings.HasPrefix(path, "/api/v1/relays/") && strings.HasSuffix(path, "/command")) ||
		(strings.HasPrefix(path, "/api/v1/mobile/relays/") && (strings.HasSuffix(path, "/toggle") || strings.HasSuffix(path, "/state"))) ||
		path == "/api/v1/relays/batch-room" ||
		path == "/api/v1/relays/batch-home" ||
		path == "/api/v1/commands/dispatch" ||
		(strings.HasPrefix(path, "/api/v1/nodes/") && strings.HasSuffix(path, "/ir/transmit"))

	if isRelayControl {
		if !canUserControl(u) {
			sendJSON(w, http.StatusForbidden, map[string]interface{}{
				"success": false,
				"error":   "Read-only user cannot switch devices",
			})
			return true
		}
		return false
	}

	// Playing Scenes: allowed ONLY for TriggerType == "SCENE"
	isTrigger := (strings.HasPrefix(path, "/api/v1/automations/") || strings.HasPrefix(path, "/api/v1/mobile/automations/")) &&
		strings.HasSuffix(path, "/trigger") && r.Method == http.MethodPost
	if isTrigger {
		if !canUserControl(u) {
			sendJSON(w, http.StatusForbidden, map[string]interface{}{
				"success": false,
				"error":   "Read-only user cannot trigger scenes",
			})
			return true
		}
		parts := strings.Split(strings.Trim(path, "/"), "/")
		idStr := ""
		if len(parts) >= 4 {
			if parts[2] == "automations" {
				idStr = parts[3]
			} else if len(parts) >= 5 && parts[3] == "automations" {
				idStr = parts[4]
			}
		}
		idInt, _ := strconv.Atoi(idStr)
		if rt.database != nil && idInt > 0 {
			if rec, recErr := rt.database.GetAutomationByID(idInt); recErr == nil && rec != nil {
				if strings.EqualFold(strings.TrimSpace(rec.TriggerType), "SCENE") {
					return false
				}
			}
		}
		sendJSON(w, http.StatusForbidden, map[string]interface{}{
			"success": false,
			"error":   "Family account can play Scenes only (editing/running rules is restricted)",
		})
		return true
	}

	// All other mutations (edit room layout, rename pins/boards, create/delete rooms/homes/scenes/automations/tasks/users/settings/OTA) are blocked
	sendJSON(w, http.StatusForbidden, map[string]interface{}{
		"success": false,
		"error":   "Permission denied: Family account can only control Home switches and play Scenes (editing is disabled)",
	})
	return true
}

func (rt *Router) resolveSessionUser(r *http.Request) (*db.UserRecord, string, error) {
	tok := extractSessionToken(r)
	if tok == "" {
		return nil, "", fmt.Errorf("missing authentication token")
	}

	if rt.database != nil {
		if u, err := rt.database.ValidateSessionToken(tok); err == nil && u != nil {
			return u, tok, nil
		}
	}

	// Fallback: signed JWT bearer token mapped to DB user
	if strings.Count(tok, ".") == 2 && rt.auth != nil {
		claims, err := rt.auth.ValidateJWTClaims(tok)
		if err != nil {
			return nil, tok, err
		}
		if rt.database != nil && claims.Subject != "" {
			if u, uErr := rt.database.GetUserByUsername(claims.Subject); uErr == nil && u != nil {
				if !u.IsActive {
					return nil, tok, fmt.Errorf("account is deactivated")
				}
				return u, tok, nil
			}
		}
		return &db.UserRecord{
			ID:          1,
			Username:    claims.Subject,
			FullName:    claims.Subject,
			IsActive:    true,
			IsSuperuser: false,
			Roles:       []string{"OPERATOR"},
			Permissions: claims.Permissions,
		}, tok, nil
	}

	return nil, tok, fmt.Errorf("invalid or expired session")
}

func (rt *Router) requireAdminUser(w http.ResponseWriter, r *http.Request) (*db.UserRecord, string, bool) {
	u, tok, err := rt.resolveSessionUser(r)
	if err != nil || u == nil {
		sendJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"error":   "Authentication required",
		})
		return nil, "", false
	}
	if !isAdminUser(u) {
		sendJSON(w, http.StatusForbidden, map[string]interface{}{
			"success": false,
			"error":   "Administrator privileges required for this action",
		})
		return nil, tok, false
	}
	return u, tok, true
}

func (rt *Router) handleAuthRoutes(w http.ResponseWriter, r *http.Request, path string) bool {
	if (path == "/api/v1/auth/login" || path == "/api/v1/mobile/login") && r.Method == http.MethodPost {
		isMobile := path == "/api/v1/mobile/login"
		clientIP := getClientIP(r)
		if rt.limiter != nil && !rt.limiter.Allow(clientIP) {
			sendJSON(w, http.StatusTooManyRequests, map[string]interface{}{
				"success": false,
				"error":   "Too many failed login attempts. Please wait 1 minute before retrying.",
			})
			return true
		}

		var loginReq struct {
			Username   string `json:"username"`
			Password   string `json:"password"`
			RememberMe *bool  `json:"remember_me"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 16*1024)).Decode(&loginReq); err != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{
				"success": false,
				"error":   "Invalid JSON credentials payload",
			})
			return true
		}

		user := strings.TrimSpace(loginReq.Username)
		pass := loginReq.Password
		if user == "" || pass == "" {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{
				"success": false,
				"error":   "Username and password are required",
			})
			return true
		}

		if rt.database == nil {
			sendJSON(w, http.StatusServiceUnavailable, map[string]interface{}{
				"success": false,
				"error":   "User database unavailable",
			})
			return true
		}

		u, err := rt.database.AuthenticateUser(user, pass)
		if err != nil {
			if strings.Contains(err.Error(), "deactivated") {
				sendJSON(w, http.StatusForbidden, map[string]interface{}{
					"success": false,
					"error":   "Account is deactivated. Contact an administrator.",
				})
				return true
			}
			if rt.limiter != nil {
				rt.limiter.RecordFail(clientIP)
			}
			sendJSON(w, http.StatusUnauthorized, map[string]interface{}{
				"success": false,
				"error":   "Invalid username or password",
			})
			return true
		}

		if rt.limiter != nil {
			rt.limiter.Reset(clientIP)
		}

		ttl := 30 * 24 * time.Hour
		maxAge := 2592000
		if loginReq.RememberMe != nil && !*loginReq.RememberMe {
			ttl = 24 * time.Hour
			maxAge = 86400
		}

		token, expiresAt, sessErr := rt.database.CreateSessionWithTTL(u.ID, clientIP, r.UserAgent(), ttl)
		if sessErr != nil || token == "" {
			if rt.auth != nil {
				roleStr := "FAMILY_MEMBER"
				if len(u.Roles) > 0 {
					roleStr = u.Roles[0]
				}
				token, _ = rt.auth.GenerateUserToken(u.Username, roleStr)
			}
		}

		rt.database.LogAudit("USER_LOGIN", "System", fmt.Sprintf("User '%s' signed in from %s (mobile=%v)", u.Username, clientIP, isMobile))
		w.Header().Set("Set-Cookie", fmt.Sprintf("session=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d", token, maxAge))

		resp := map[string]interface{}{
			"success":    true,
			"token":      token,
			"expires_at": expiresAt,
			"user":       formatUserPayload(u),
		}
		if isMobile {
			centralOn := false
			if rt.syncer != nil {
				centralOn = rt.syncer.IsCentralOnline()
			}
			resp["server"] = map[string]interface{}{
				"name":          "SmartHome Go Edge Gateway",
				"version":       version.Version,
				"centralOnline": centralOn,
			}
		}
		sendJSON(w, http.StatusOK, resp)
		return true
	}

	if path == "/api/v1/auth/me" && r.Method == http.MethodGet {
		u, _, err := rt.resolveSessionUser(r)
		if err != nil || u == nil {
			w.Header().Set("Set-Cookie", "session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
			sendJSON(w, http.StatusUnauthorized, map[string]interface{}{
				"success": false,
				"error":   "Session invalid or expired",
			})
			return true
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"user":    formatUserPayload(u),
		})
		return true
	}

	if path == "/api/v1/auth/profile" && (r.Method == http.MethodPut || r.Method == http.MethodPost) {
		u, _, err := rt.resolveSessionUser(r)
		if err != nil || u == nil || rt.database == nil {
			sendJSON(w, http.StatusUnauthorized, map[string]interface{}{"success": false, "error": "Unauthorized"})
			return true
		}
		var body struct {
			FullName string `json:"full_name"`
			Email    string `json:"email"`
		}
		if decErr := json.NewDecoder(io.LimitReader(r.Body, 16*1024)).Decode(&body); decErr != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid JSON body"})
			return true
		}
		updated, upErr := rt.database.UpdateUser(u.ID, db.UpdateUserInput{
			FullName: &body.FullName,
			Email:    &body.Email,
		})
		if upErr != nil || updated == nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": fmt.Sprint(upErr)})
			return true
		}
		rt.database.LogAudit("PROFILE_UPDATED", "System", fmt.Sprintf("User '%s' updated own profile", u.Username))
		rt.syncUsersAsync()
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"user":    formatUserPayload(updated),
			"message": "Profile updated successfully",
		})
		return true
	}

	if path == "/api/v1/auth/sessions" && r.Method == http.MethodGet {
		u, tok, err := rt.resolveSessionUser(r)
		if err != nil || u == nil || rt.database == nil {
			sendJSON(w, http.StatusUnauthorized, map[string]interface{}{"success": false, "error": "Unauthorized"})
			return true
		}
		sessions, _ := rt.database.GetUserSessions(u.ID, tok)
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":  true,
			"sessions": sessions,
		})
		return true
	}

	if path == "/api/v1/auth/sessions/revoke-others" && r.Method == http.MethodPost {
		u, tok, err := rt.resolveSessionUser(r)
		if err != nil || u == nil || rt.database == nil {
			sendJSON(w, http.StatusUnauthorized, map[string]interface{}{"success": false, "error": "Unauthorized"})
			return true
		}
		_ = rt.database.RevokeOtherUserSessions(u.ID, tok)
		rt.database.LogAudit("SESSIONS_REVOKED_OTHERS", "System", fmt.Sprintf("User '%s' revoked all other active sessions", u.Username))
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"message": "All other devices have been signed out",
		})
		return true
	}

	if path == "/api/v1/auth/logout" && r.Method == http.MethodPost {
		tok := extractSessionToken(r)
		if tok != "" && rt.database != nil {
			if u, _, _ := rt.resolveSessionUser(r); u != nil {
				rt.database.LogAudit("USER_LOGOUT", "System", fmt.Sprintf("User '%s' signed out", u.Username))
			}
			_ = rt.database.RevokeSession(tok)
		}
		w.Header().Set("Set-Cookie", "session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"message": "Signed out successfully",
		})
		return true
	}

	if path == "/api/v1/auth/change-password" && r.Method == http.MethodPost {
		u, _, err := rt.resolveSessionUser(r)
		if err != nil || u == nil || rt.database == nil {
			sendJSON(w, http.StatusUnauthorized, map[string]interface{}{
				"success": false,
				"error":   "Authentication required",
			})
			return true
		}

		var req struct {
			OldPassword string `json:"oldPassword"`
			NewPassword string `json:"newPassword"`
		}
		if decErr := json.NewDecoder(io.LimitReader(r.Body, 16*1024)).Decode(&req); decErr != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid JSON body"})
			return true
		}
		if req.OldPassword == "" || req.NewPassword == "" {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Current password and new password are required"})
			return true
		}
		if len(req.NewPassword) < 6 {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "New password must be at least 6 characters"})
			return true
		}
		if !rt.database.VerifyUserPasswordByID(u.ID, req.OldPassword) {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Current password does not match"})
			return true
		}
		if setErr := rt.database.SetUserPassword(u.ID, req.NewPassword); setErr != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": setErr.Error()})
			return true
		}

		rt.database.LogAudit("PASSWORD_CHANGED", "System", fmt.Sprintf("User '%s' changed password; active sessions revoked", u.Username))
		rt.syncUsersAsync()
		w.Header().Set("Set-Cookie", "session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"message": "Password updated successfully. Please sign in again.",
		})
		return true
	}

	return false
}

func (rt *Router) handleAdminUsersRoutes(w http.ResponseWriter, r *http.Request, path string) bool {
	if !strings.HasPrefix(path, "/api/v1/admin/") {
		return false
	}

	actor, curTok, ok := rt.requireAdminUser(w, r)
	if !ok {
		return true
	}
	if rt.database == nil {
		sendJSON(w, http.StatusServiceUnavailable, map[string]interface{}{"success": false, "error": "Database unavailable"})
		return true
	}

	if path == "/api/v1/admin/users/sync-central" && r.Method == http.MethodPost {
		if rt.syncer == nil {
			sendJSON(w, http.StatusServiceUnavailable, map[string]interface{}{"success": false, "error": "Central syncer unavailable"})
			return true
		}
		pushed, deleted, pulled, err := rt.syncer.SyncUsersWithCentral()
		if err != nil {
			sendJSON(w, http.StatusBadGateway, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		users, _ := rt.database.GetAllUsers()
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success":          true,
			"central_upserted": pushed,
			"central_deleted":  deleted,
			"local_pulled":     pulled,
			"users":            users,
		})
		return true
	}

	if path == "/api/v1/admin/users" && r.Method == http.MethodGet {
		users, err := rt.database.GetAllUsers()
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"users":   users,
		})
		return true
	}

	if path == "/api/v1/admin/users" && r.Method == http.MethodPost {
		var body struct {
			Username    string   `json:"username"`
			Password    string   `json:"password"`
			FullName    string   `json:"full_name"`
			Email       string   `json:"email"`
			IsSuperuser bool     `json:"is_superuser"`
			RoleNames   []string `json:"role_names"`
			ScopeIDs    []int    `json:"scope_ids"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 32*1024)).Decode(&body); err != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid JSON body"})
			return true
		}
		created, err := rt.database.CreateUser(db.CreateUserInput{
			Username:    body.Username,
			Password:    body.Password,
			FullName:    body.FullName,
			Email:       body.Email,
			IsSuperuser: body.IsSuperuser,
			RoleNames:   body.RoleNames,
			ScopeIDs:    body.ScopeIDs,
		})
		if err != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		rt.database.LogAudit("USER_CREATED", "System", fmt.Sprintf("Admin '%s' created user '%s' (roles=%v)", actor.Username, created.Username, created.Roles))
		rt.syncUsersAsync()
		sendJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
			"user":    created,
		})
		return true
	}

	if strings.HasPrefix(path, "/api/v1/admin/users/") {
		parts := strings.Split(strings.Trim(path, "/"), "/")
		// ["api","v1","admin","users",":id",...]
		if len(parts) < 5 {
			sendJSON(w, http.StatusNotFound, map[string]interface{}{"success": false, "error": "Invalid user route"})
			return true
		}
		targetID, convErr := strconv.Atoi(parts[4])
		if convErr != nil || targetID <= 0 {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid user ID"})
			return true
		}

		// GET /api/v1/admin/users/:id/sessions
		if len(parts) == 6 && parts[5] == "sessions" && r.Method == http.MethodGet {
			sessions, err := rt.database.GetUserSessions(targetID, curTok)
			if err != nil {
				sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
				return true
			}
			sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "sessions": sessions})
			return true
		}

		// POST /api/v1/admin/users/:id/revoke-sessions
		if len(parts) == 6 && parts[5] == "revoke-sessions" && r.Method == http.MethodPost {
			if err := rt.database.RevokeUserSessions(targetID); err != nil {
				sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
				return true
			}
			rt.database.LogAudit("USER_SESSIONS_REVOKED", "System", fmt.Sprintf("Admin '%s' revoked all sessions for user #%d", actor.Username, targetID))
			sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "message": "All sessions revoked"})
			return true
		}

		// POST /api/v1/admin/users/:id/password
		if len(parts) == 6 && parts[5] == "password" && r.Method == http.MethodPost {
			var body struct {
				NewPassword string `json:"newPassword"`
			}
			if err := json.NewDecoder(io.LimitReader(r.Body, 16*1024)).Decode(&body); err != nil {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid JSON body"})
				return true
			}
			if err := rt.database.SetUserPassword(targetID, body.NewPassword); err != nil {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": err.Error()})
				return true
			}
			rt.database.LogAudit("ADMIN_PASSWORD_RESET", "System", fmt.Sprintf("Admin '%s' reset password for user #%d", actor.Username, targetID))
			rt.syncUsersAsync()
			sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "message": "Password reset and active sessions revoked"})
			return true
		}

		// PUT /api/v1/admin/users/:id
		if len(parts) == 5 && r.Method == http.MethodPut {
			var raw map[string]interface{}
			if err := json.NewDecoder(io.LimitReader(r.Body, 32*1024)).Decode(&raw); err != nil {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid JSON body"})
				return true
			}
			var in db.UpdateUserInput
			if v, ok := raw["full_name"].(string); ok {
				in.FullName = &v
			}
			if v, ok := raw["email"].(string); ok {
				in.Email = &v
			}
			if v, ok := raw["is_active"].(bool); ok {
				if targetID == actor.ID && !v {
					sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "You cannot deactivate your own active account"})
					return true
				}
				in.IsActive = &v
			}
			if v, ok := raw["is_superuser"].(bool); ok {
				in.IsSuperuser = &v
			}
			if arr, ok := raw["role_names"].([]interface{}); ok {
				in.HasRoles = true
				for _, item := range arr {
					if s, okStr := item.(string); okStr {
						in.RoleNames = append(in.RoleNames, s)
					}
				}
			}
			if arr, ok := raw["scope_ids"].([]interface{}); ok {
				in.HasScopes = true
				for _, item := range arr {
					if sid := parseIntAny(item); sid > 0 {
						in.ScopeIDs = append(in.ScopeIDs, sid)
					}
				}
			}

			updated, err := rt.database.UpdateUser(targetID, in)
			if err != nil {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": err.Error()})
				return true
			}
			if updated == nil {
				sendJSON(w, http.StatusNotFound, map[string]interface{}{"success": false, "error": "User not found"})
				return true
			}
			rt.database.LogAudit("USER_UPDATED", "System", fmt.Sprintf("Admin '%s' updated user '%s'", actor.Username, updated.Username))
			rt.syncUsersAsync()
			sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "user": updated})
			return true
		}

		// DELETE /api/v1/admin/users/:id
		if len(parts) == 5 && r.Method == http.MethodDelete {
			if targetID == actor.ID {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "You cannot delete your own currently signed-in account"})
				return true
			}
			delName, err := rt.database.DeleteUser(targetID)
			if err != nil {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": err.Error()})
				return true
			}
			rt.database.LogAudit("USER_DELETED", "System", fmt.Sprintf("Admin '%s' deleted user '%s'", actor.Username, delName))
			rt.syncUsersAsync(delName)
			sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "message": "User deleted"})
			return true
		}
	}

	if path == "/api/v1/admin/roles" && r.Method == http.MethodGet {
		roles, err := rt.database.GetAllRolesWithPermissions()
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "roles": roles})
		return true
	}

	if path == "/api/v1/admin/permissions" && r.Method == http.MethodGet {
		perms, err := rt.database.GetAllPermissions()
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "permissions": perms})
		return true
	}

	if path == "/api/v1/admin/scopes" && r.Method == http.MethodGet {
		scopes, err := rt.database.GetAllScopes()
		if err != nil {
			sendJSON(w, http.StatusInternalServerError, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "scopes": scopes})
		return true
	}

	if path == "/api/v1/admin/scopes" && r.Method == http.MethodPost {
		var body struct {
			ScopeType       string `json:"scope_type"`
			ScopeIdentifier string `json:"scope_identifier"`
			Name            string `json:"name"`
			Description     string `json:"description"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 16*1024)).Decode(&body); err != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid JSON body"})
			return true
		}
		sc, err := rt.database.CreateScope(body.ScopeType, body.ScopeIdentifier, body.Name, body.Description)
		if err != nil {
			sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": err.Error()})
			return true
		}
		rt.database.LogAudit("SCOPE_CREATED", "System", fmt.Sprintf("Admin '%s' created scope '%s' (%s)", actor.Username, sc.Name, sc.ScopeIdentifier))
		sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "scope": sc, "id": sc.ID})
		return true
	}

	if strings.HasPrefix(path, "/api/v1/admin/scopes/") && r.Method == http.MethodDelete {
		parts := strings.Split(strings.Trim(path, "/"), "/")
		if len(parts) == 5 {
			sid, err := strconv.Atoi(parts[4])
			if err != nil || sid <= 0 {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": "Invalid scope ID"})
				return true
			}
			if err := rt.database.DeleteScope(sid); err != nil {
				sendJSON(w, http.StatusBadRequest, map[string]interface{}{"success": false, "error": err.Error()})
				return true
			}
			rt.database.LogAudit("SCOPE_DELETED", "System", fmt.Sprintf("Admin '%s' deleted scope #%d", actor.Username, sid))
			sendJSON(w, http.StatusOK, map[string]interface{}{"success": true, "message": "Scope deleted"})
			return true
		}
	}

	return false
}

func (rt *Router) syncUsersAsync(deletes ...string) {
	if rt.syncer == nil {
		return
	}
	go func() {
		_, _, _, _ = rt.syncer.SyncUsersWithCentral(deletes...)
	}()
}
