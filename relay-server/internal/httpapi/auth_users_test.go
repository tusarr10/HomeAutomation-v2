package httpapi

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"smarthome-edge/internal/auth"
	"smarthome-edge/internal/config"
	"smarthome-edge/internal/db"
	"smarthome-edge/internal/state"
)

func setupAuthTestRouter(t *testing.T) (*Router, *db.DB) {
	t.Helper()
	database, err := db.Open(filepath.Join(t.TempDir(), "auth_test.db"))
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(func() { _ = database.Close() })

	cfg := &config.Config{
		Security: config.SecurityConfig{
			SharedSecret: "test-secret-key",
		},
	}
	sm := state.NewStateManager(database)
	authenticator := auth.NewAuthenticator(&cfg.Security)
	rt := NewRouter(cfg, sm, authenticator, nil, nil, nil, "", database)
	return rt, database
}

func doJSONRequest(rt *Router, method, path, token string, body interface{}) *httptest.ResponseRecorder {
	var buf *bytes.Reader
	if body != nil {
		raw, _ := json.Marshal(body)
		buf = bytes.NewReader(raw)
	} else {
		buf = bytes.NewReader(nil)
	}
	req := httptest.NewRequest(method, path, buf)
	req.RemoteAddr = "192.168.1.50:12345"
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	rt.ServeHTTP(rec, req)
	return rec
}

func TestAuthAndUsersRBACLifecycle(t *testing.T) {
	rt, _ := setupAuthTestRouter(t)

	// 1. Blank credentials MUST be rejected (no silent default admin login)
	blankRec := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/login", "", map[string]string{})
	if blankRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on empty credentials, got %d: %s", blankRec.Code, blankRec.Body.String())
	}

	// 2. Unauthenticated /auth/me MUST return 401 (no hardcoded admin)
	unauthMe := doJSONRequest(rt, http.MethodGet, "/api/v1/auth/me", "", nil)
	if unauthMe.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on unauthenticated /auth/me, got %d", unauthMe.Code)
	}

	// 3. Login as seeded admin/admin123
	loginRec := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/login", "", map[string]interface{}{
		"username": "admin",
		"password": "admin123",
	})
	if loginRec.Code != http.StatusOK {
		t.Fatalf("admin login failed: %d %s", loginRec.Code, loginRec.Body.String())
	}
	var adminLogin struct {
		Success bool   `json:"success"`
		Token   string `json:"token"`
		User    struct {
			ID          int      `json:"id"`
			Username    string   `json:"username"`
			IsSuperuser bool     `json:"is_superuser"`
			Roles       []string `json:"roles"`
		} `json:"user"`
	}
	_ = json.Unmarshal(loginRec.Body.Bytes(), &adminLogin)
	if !adminLogin.Success || adminLogin.Token == "" || adminLogin.User.Username != "admin" || !adminLogin.User.IsSuperuser {
		t.Fatalf("unexpected admin login payload: %+v", adminLogin)
	}

	// 4. Unauthenticated /admin/users -> 401
	unauthAdmin := doJSONRequest(rt, http.MethodGet, "/api/v1/admin/users", "", nil)
	if unauthAdmin.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on /admin/users without token, got %d", unauthAdmin.Code)
	}

	// 5. Admin creates a ROOM scope & a non-admin FAMILY_MEMBER user
	scopeRec := doJSONRequest(rt, http.MethodPost, "/api/v1/admin/scopes", adminLogin.Token, map[string]string{
		"scope_type":       "ROOM",
		"scope_identifier": "bedroom",
		"name":             "Bedroom Only",
		"description":      "Bedroom devices",
	})
	if scopeRec.Code != http.StatusOK {
		t.Fatalf("create scope failed: %d %s", scopeRec.Code, scopeRec.Body.String())
	}
	var scResp struct {
		ID int `json:"id"`
	}
	_ = json.Unmarshal(scopeRec.Body.Bytes(), &scResp)

	createUserRec := doJSONRequest(rt, http.MethodPost, "/api/v1/admin/users", adminLogin.Token, map[string]interface{}{
		"username":     "family1",
		"password":     "pass1234",
		"full_name":    "Family Member",
		"email":        "family1@smarthome.local",
		"is_superuser": false,
		"role_names":   []string{"FAMILY_MEMBER"},
		"scope_ids":    []int{scResp.ID},
	})
	if createUserRec.Code != http.StatusOK {
		t.Fatalf("create family1 user failed: %d %s", createUserRec.Code, createUserRec.Body.String())
	}
	var cuResp struct {
		User struct {
			ID int `json:"id"`
		} `json:"user"`
	}
	_ = json.Unmarshal(createUserRec.Body.Bytes(), &cuResp)

	// 6. Family member logs in -> /auth/me MUST return FAMILY_MEMBER (not admin!)
	famLoginRec := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/login", "", map[string]interface{}{
		"username": "family1",
		"password": "pass1234",
	})
	if famLoginRec.Code != http.StatusOK {
		t.Fatalf("family1 login failed: %d %s", famLoginRec.Code, famLoginRec.Body.String())
	}
	var famLogin struct {
		Token string `json:"token"`
		User  struct {
			Username    string   `json:"username"`
			IsSuperuser bool     `json:"is_superuser"`
			Roles       []string `json:"roles"`
		} `json:"user"`
	}
	_ = json.Unmarshal(famLoginRec.Body.Bytes(), &famLogin)
	if famLogin.User.IsSuperuser || len(famLogin.User.Roles) == 0 || famLogin.User.Roles[0] != "FAMILY_MEMBER" {
		t.Fatalf("expected non-admin FAMILY_MEMBER role, got %+v", famLogin.User)
	}

	famMeRec := doJSONRequest(rt, http.MethodGet, "/api/v1/auth/me", famLogin.Token, nil)
	if famMeRec.Code != http.StatusOK {
		t.Fatalf("family1 /auth/me failed: %d %s", famMeRec.Code, famMeRec.Body.String())
	}
	var famMe struct {
		User struct {
			Username    string `json:"username"`
			IsSuperuser bool   `json:"is_superuser"`
			Role        string `json:"role"`
		} `json:"user"`
	}
	_ = json.Unmarshal(famMeRec.Body.Bytes(), &famMe)
	if famMe.User.Username != "family1" || famMe.User.IsSuperuser || famMe.User.Role != "FAMILY_MEMBER" {
		t.Fatalf("/auth/me lied or returned wrong user: %+v", famMe.User)
	}

	// 7. Non-admin calling /api/v1/admin/users MUST be denied (403 Forbidden)
	forbRec := doJSONRequest(rt, http.MethodGet, "/api/v1/admin/users", famLogin.Token, nil)
	if forbRec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 Forbidden for FAMILY_MEMBER on /admin/users, got %d", forbRec.Code)
	}

	// 8. Profile update & Change password + automatic session invalidation
	profRec := doJSONRequest(rt, http.MethodPut, "/api/v1/auth/profile", famLogin.Token, map[string]string{
		"full_name": "Updated Family Name",
		"email":     "updated@smarthome.local",
	})
	if profRec.Code != http.StatusOK {
		t.Fatalf("profile update failed: %d %s", profRec.Code, profRec.Body.String())
	}

	badPwdRec := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/change-password", famLogin.Token, map[string]string{
		"oldPassword": "wrong-password",
		"newPassword": "newpass123",
	})
	if badPwdRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on wrong current password, got %d", badPwdRec.Code)
	}

	okPwdRec := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/change-password", famLogin.Token, map[string]string{
		"oldPassword": "pass1234",
		"newPassword": "newpass123",
	})
	if okPwdRec.Code != http.StatusOK {
		t.Fatalf("password change failed: %d %s", okPwdRec.Code, okPwdRec.Body.String())
	}

	// Old session MUST now be revoked -> 401
	revokedMe := doJSONRequest(rt, http.MethodGet, "/api/v1/auth/me", famLogin.Token, nil)
	if revokedMe.Code != http.StatusUnauthorized {
		t.Fatalf("expected old session token to be revoked after password change, got %d", revokedMe.Code)
	}

	// Old password fails; new password works
	oldPassLogin := doJSONRequest(rt, http.MethodPost, "/api/v1/mobile/login", "", map[string]string{
		"username": "family1",
		"password": "pass1234",
	})
	if oldPassLogin.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 with old password after change, got %d", oldPassLogin.Code)
	}
	newPassLogin := doJSONRequest(rt, http.MethodPost, "/api/v1/mobile/login", "", map[string]string{
		"username": "family1",
		"password": "newpass123",
	})
	if newPassLogin.Code != http.StatusOK {
		t.Fatalf("expected 200 mobile login with new password, got %d: %s", newPassLogin.Code, newPassLogin.Body.String())
	}

	// 9. Admin inspects sessions, revokes sessions, and deletes family1 (cannot delete primary admin)
	sessRec := doJSONRequest(rt, http.MethodGet, fmt.Sprintf("/api/v1/admin/users/%d/sessions", cuResp.User.ID), adminLogin.Token, nil)
	if sessRec.Code != http.StatusOK {
		t.Fatalf("admin get user sessions failed: %d %s", sessRec.Code, sessRec.Body.String())
	}
	rolesRec := doJSONRequest(rt, http.MethodGet, "/api/v1/admin/roles", adminLogin.Token, nil)
	if rolesRec.Code != http.StatusOK {
		t.Fatalf("admin get roles failed: %d %s", rolesRec.Code, rolesRec.Body.String())
	}

	delSelfRec := doJSONRequest(rt, http.MethodDelete, fmt.Sprintf("/api/v1/admin/users/%d", adminLogin.User.ID), adminLogin.Token, nil)
	if delSelfRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when attempting self-delete, got %d", delSelfRec.Code)
	}

	delFamRec := doJSONRequest(rt, http.MethodDelete, fmt.Sprintf("/api/v1/admin/users/%d", cuResp.User.ID), adminLogin.Token, nil)
	if delFamRec.Code != http.StatusOK {
		t.Fatalf("delete family1 failed: %d %s", delFamRec.Code, delFamRec.Body.String())
	}

	// 10. Logout revokes admin session
	logoutRec := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/logout", adminLogin.Token, nil)
	if logoutRec.Code != http.StatusOK {
		t.Fatalf("logout failed: %d", logoutRec.Code)
	}
	afterLogout := doJSONRequest(rt, http.MethodGet, "/api/v1/auth/me", adminLogin.Token, nil)
	if afterLogout.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 after logout, got %d", afterLogout.Code)
	}
}

func TestFamilyMemberControlOnlyPolicy(t *testing.T) {
	rt, _ := setupAuthTestRouter(t)

	// Seed node + channel + room + home
	_, _ = rt.sm.IngestRawTelemetry([]byte(`{
		"nodeId": "NODE-FAM1",
		"nodeName": "Bedroom Board",
		"ip": "127.0.0.1",
		"channels": [
			{"id": 1, "channelId": 1, "pin": 12, "name": "Ceiling Light", "room": "Bedroom", "function": "Light", "state": false}
		]
	}`), "127.0.0.1", "TCP")

	// Login admin to create SCENE + RULE + FAMILY_MEMBER + VIEWER
	adLogin := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/login", "", map[string]string{"username": "admin", "password": "admin123"})
	var adResp struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(adLogin.Body.Bytes(), &adResp)

	sceneRec := doJSONRequest(rt, http.MethodPost, "/api/v1/automations", adResp.Token, map[string]interface{}{
		"name":         "Movie Light Scene",
		"trigger_type": "SCENE",
		"actions":      []map[string]interface{}{{"node_id": "NODE-FAM1", "channel_id": 1, "state": true}},
		"enabled":      true,
	})
	var scOut struct {
		ID int `json:"id"`
	}
	_ = json.Unmarshal(sceneRec.Body.Bytes(), &scOut)

	ruleRec := doJSONRequest(rt, http.MethodPost, "/api/v1/automations", adResp.Token, map[string]interface{}{
		"name":         "Night Rule",
		"trigger_type": "RULE",
		"actions":      []map[string]interface{}{{"node_id": "NODE-FAM1", "channel_id": 1, "state": false}},
		"enabled":      true,
	})
	var rlOut struct {
		ID int `json:"id"`
	}
	_ = json.Unmarshal(ruleRec.Body.Bytes(), &rlOut)

	_ = doJSONRequest(rt, http.MethodPost, "/api/v1/admin/users", adResp.Token, map[string]interface{}{
		"username":   "kid1",
		"password":   "kidpass12",
		"full_name":  "Family Kid",
		"role_names": []string{"FAMILY_MEMBER"},
	})
	_ = doJSONRequest(rt, http.MethodPost, "/api/v1/admin/users", adResp.Token, map[string]interface{}{
		"username":   "guestview",
		"password":   "viewpass12",
		"full_name":  "Read Only Viewer",
		"role_names": []string{"VIEWER"},
	})

	kidLogin := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/login", "", map[string]string{"username": "kid1", "password": "kidpass12"})
	var kidResp struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(kidLogin.Body.Bytes(), &kidResp)

	// 1. FAMILY_MEMBER CAN switch relay ON/OFF & Room All OFF
	cmdRec := doJSONRequest(rt, http.MethodPost, "/api/v1/relays/NODE-FAM1/1/command", kidResp.Token, map[string]interface{}{"state": true})
	if cmdRec.Code != http.StatusOK {
		t.Fatalf("expected FAMILY_MEMBER to switch relay, got %d: %s", cmdRec.Code, cmdRec.Body.String())
	}
	batchRec := doJSONRequest(rt, http.MethodPost, "/api/v1/relays/batch-room", kidResp.Token, map[string]interface{}{"room": "Bedroom", "state": false})
	if batchRec.Code != http.StatusOK {
		t.Fatalf("expected FAMILY_MEMBER to toggle room batch, got %d: %s", batchRec.Code, batchRec.Body.String())
	}

	// 2. FAMILY_MEMBER CAN play a SCENE
	playSceneRec := doJSONRequest(rt, http.MethodPost, fmt.Sprintf("/api/v1/automations/%d/trigger", scOut.ID), kidResp.Token, nil)
	if playSceneRec.Code != http.StatusOK {
		t.Fatalf("expected FAMILY_MEMBER to play SCENE, got %d: %s", playSceneRec.Code, playSceneRec.Body.String())
	}

	// 3. FAMILY_MEMBER CANNOT trigger non-Scene RULE, edit scenes/rooms/relays/tasks, or read system settings
	blockedCases := []struct {
		method string
		path   string
		body   interface{}
	}{
		{http.MethodPost, fmt.Sprintf("/api/v1/automations/%d/trigger", rlOut.ID), nil},
		{http.MethodPost, "/api/v1/automations", map[string]interface{}{"name": "Hack Rule", "trigger_type": "SCENE"}},
		{http.MethodDelete, fmt.Sprintf("/api/v1/automations/%d", scOut.ID), nil},
		{http.MethodPost, "/api/v1/rooms/1/layout", map[string]interface{}{"view": "2d"}},
		{http.MethodPost, "/api/v1/relays/NODE-FAM1/1/advanced-config", map[string]interface{}{"name": "Hacked Name"}},
		{http.MethodPost, "/api/v1/tasks", map[string]interface{}{"node_id": "NODE-FAM1", "channel_id": 1, "state": false, "delay_seconds": 60}},
		{http.MethodGet, "/api/v1/system/settings", nil},
		{http.MethodGet, "/api/v1/admin/users", nil},
	}
	for _, tc := range blockedCases {
		res := doJSONRequest(rt, tc.method, tc.path, kidResp.Token, tc.body)
		if res.Code != http.StatusForbidden {
			t.Fatalf("expected 403 Forbidden for FAMILY_MEMBER on %s %s, got %d: %s", tc.method, tc.path, res.Code, res.Body.String())
		}
	}

	// 4. VIEWER CANNOT switch relays either
	viewLogin := doJSONRequest(rt, http.MethodPost, "/api/v1/auth/login", "", map[string]string{"username": "guestview", "password": "viewpass12"})
	var viewResp struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(viewLogin.Body.Bytes(), &viewResp)
	viewCmd := doJSONRequest(rt, http.MethodPost, "/api/v1/relays/NODE-FAM1/1/command", viewResp.Token, map[string]interface{}{"state": true})
	if viewCmd.Code != http.StatusForbidden {
		t.Fatalf("expected 403 Forbidden for VIEWER switching relay, got %d", viewCmd.Code)
	}
}
