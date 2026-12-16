package db

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"fmt"
	"strings"
	"time"
)

type CreateUserInput struct {
	Username    string
	Password    string
	FullName    string
	Email       string
	IsSuperuser bool
	RoleNames   []string
	ScopeIDs    []int
}

type UpdateUserInput struct {
	FullName    *string
	Email       *string
	IsActive    *bool
	IsSuperuser *bool
	RoleNames   []string
	HasRoles    bool
	ScopeIDs    []int
	HasScopes   bool
}

var defaultRolesCatalog = []struct {
	Name        string
	Description string
	Perms       []string
}{
	{
		Name:        "SUPER_ADMIN",
		Description: "Master system administrator with unrestricted access",
		Perms: []string{
			"system:manage", "users:manage", "roles:manage", "scopes:manage",
			"homes:view", "homes:manage", "homes:create", "homes:delete",
			"rooms:view", "rooms:manage",
			"devices:view", "devices:manage", "devices:control", "devices:reboot", "devices:delete", "devices:assign", "devices:move",
			"firmware:view", "firmware:upload", "firmware:deploy", "firmware:download",
			"littlefs:view", "littlefs:manage", "littlefs:upload", "littlefs:download", "littlefs:delete", "littlefs:backup",
			"config:view", "config:manage", "config:sync", "config:rollback",
			"commands:execute", "commands:view", "telemetry:view", "audit:view",
		},
	},
	{
		Name:        "ADMIN",
		Description: "Administrator with user, room, device & OTA management",
		Perms: []string{
			"users:manage", "scopes:manage",
			"homes:view", "homes:manage", "homes:create",
			"rooms:view", "rooms:manage",
			"devices:view", "devices:manage", "devices:control", "devices:reboot", "devices:assign", "devices:move",
			"firmware:view", "firmware:upload", "firmware:deploy", "firmware:download",
			"littlefs:view", "littlefs:manage", "littlefs:upload", "littlefs:download", "littlefs:delete", "littlefs:backup",
			"config:view", "config:manage", "config:sync", "config:rollback",
			"commands:execute", "commands:view", "telemetry:view", "audit:view",
		},
	},
	{
		Name:        "HOME_OWNER",
		Description: "Residence owner with full home, room & device control",
		Perms: []string{
			"homes:view", "homes:manage", "homes:delete",
			"rooms:view", "rooms:manage",
			"devices:view", "devices:manage", "devices:control", "devices:reboot", "devices:assign", "devices:move",
			"firmware:view", "firmware:deploy", "firmware:download",
			"littlefs:view", "littlefs:manage", "littlefs:upload", "littlefs:download", "littlefs:backup",
			"config:view", "config:manage", "config:sync", "config:rollback",
			"commands:execute", "commands:view", "telemetry:view", "audit:view",
		},
	},
	{
		Name:        "FAMILY_MEMBER",
		Description: "Everyday household user with room/device/scene control",
		Perms: []string{
			"homes:view", "rooms:view",
			"devices:view", "devices:control",
			"commands:execute", "commands:view", "telemetry:view",
		},
	},
	{
		Name:        "OPERATOR",
		Description: "Operations user with live switching & telemetry access",
		Perms: []string{
			"homes:view", "rooms:view",
			"devices:view", "devices:control", "devices:reboot",
			"commands:execute", "commands:view", "telemetry:view",
		},
	},
	{
		Name:        "GUEST",
		Description: "Temporary visitor access for assigned room controls",
		Perms: []string{
			"homes:view", "rooms:view",
			"devices:view", "devices:control",
			"commands:execute", "commands:view",
		},
	},
	{
		Name:        "VIEWER",
		Description: "Read-only monitoring access across dashboards & telemetry",
		Perms: []string{
			"homes:view", "rooms:view", "devices:view", "commands:view", "telemetry:view",
		},
	},
}

var defaultPermissionsCatalog = []PermissionRecord{
	{Code: "system:manage", Name: "System Administration", Category: "SYSTEM", Description: "Manage system settings, backups and global recovery"},
	{Code: "users:manage", Name: "User Administration", Category: "USERS", Description: "Create, edit, deactivate users and reset passwords"},
	{Code: "roles:manage", Name: "Role & Permission Administration", Category: "USERS", Description: "Inspect roles and permissions"},
	{Code: "scopes:manage", Name: "Scope Administration", Category: "USERS", Description: "Create, edit and manage resource scopes"},
	{Code: "homes:view", Name: "View Homes", Category: "HOMES", Description: "View accessible homes and summaries"},
	{Code: "homes:manage", Name: "Manage Homes", Category: "HOMES", Description: "Configure homes and settings"},
	{Code: "homes:create", Name: "Create Homes", Category: "HOMES", Description: "Create new homes"},
	{Code: "homes:delete", Name: "Delete Homes", Category: "HOMES", Description: "Delete homes"},
	{Code: "rooms:view", Name: "View Rooms", Category: "ROOMS", Description: "View rooms and switchboards"},
	{Code: "rooms:manage", Name: "Manage Rooms", Category: "ROOMS", Description: "Create, rename and organize rooms"},
	{Code: "devices:view", Name: "View Devices", Category: "DEVICES", Description: "View ESP node status and relays"},
	{Code: "devices:manage", Name: "Manage Devices", Category: "DEVICES", Description: "Register, configure and edit devices"},
	{Code: "devices:control", Name: "Control Devices", Category: "DEVICES", Description: "Switch relays, run scenes and timers"},
	{Code: "devices:reboot", Name: "Reboot Devices", Category: "DEVICES", Description: "Restart nodes remotely"},
	{Code: "devices:delete", Name: "Delete Devices", Category: "DEVICES", Description: "Remove devices from fleet"},
	{Code: "devices:assign", Name: "Assign Devices", Category: "DEVICES", Description: "Assign switchboards or pins to rooms"},
	{Code: "devices:move", Name: "Move Devices", Category: "DEVICES", Description: "Move devices across rooms and homes"},
	{Code: "firmware:view", Name: "View Firmware", Category: "FIRMWARE", Description: "View firmware catalog"},
	{Code: "firmware:upload", Name: "Upload Firmware", Category: "FIRMWARE", Description: "Upload firmware binaries"},
	{Code: "firmware:deploy", Name: "Deploy OTA", Category: "FIRMWARE", Description: "Deploy OTA updates to nodes"},
	{Code: "firmware:download", Name: "Download Firmware", Category: "FIRMWARE", Description: "Download stored firmware"},
	{Code: "littlefs:view", Name: "View LittleFS", Category: "FILESYSTEM", Description: "Browse node filesystem"},
	{Code: "littlefs:manage", Name: "Manage LittleFS", Category: "FILESYSTEM", Description: "Manage LittleFS files"},
	{Code: "littlefs:upload", Name: "Upload LittleFS", Category: "FILESYSTEM", Description: "Upload LittleFS files"},
	{Code: "littlefs:download", Name: "Download LittleFS", Category: "FILESYSTEM", Description: "Download LittleFS files"},
	{Code: "littlefs:delete", Name: "Delete LittleFS", Category: "FILESYSTEM", Description: "Delete LittleFS files"},
	{Code: "littlefs:backup", Name: "Backup LittleFS", Category: "FILESYSTEM", Description: "Create LittleFS backups"},
	{Code: "config:view", Name: "View Config", Category: "CONFIG", Description: "Inspect node config"},
	{Code: "config:manage", Name: "Manage Config", Category: "CONFIG", Description: "Edit node config"},
	{Code: "config:sync", Name: "Sync Config", Category: "CONFIG", Description: "Synchronize pin/config state"},
	{Code: "config:rollback", Name: "Rollback Config", Category: "CONFIG", Description: "Restore prior config snapshots"},
	{Code: "commands:execute", Name: "Execute Commands", Category: "DEVICES", Description: "Execute relay/breaker commands"},
	{Code: "commands:view", Name: "View Commands", Category: "DEVICES", Description: "Inspect command log"},
	{Code: "telemetry:view", Name: "View Telemetry", Category: "TELEMETRY", Description: "Access live telemetry & energy metrics"},
	{Code: "audit:view", Name: "View Audit Logs", Category: "SYSTEM", Description: "Inspect security audit logs & events"},
}

func (db *DB) seedRBACDefaults(now string) {
	// 1. Permissions
	permIDByCode := make(map[string]int64, len(defaultPermissionsCatalog))
	for _, p := range defaultPermissionsCatalog {
		_, _ = db.Exec(`
			INSERT OR IGNORE INTO permissions (code, name, category, description)
			VALUES (?, ?, ?, ?)
		`, p.Code, p.Name, p.Category, p.Description)
		var pid int64
		if db.QueryRow("SELECT id FROM permissions WHERE code = ?", p.Code).Scan(&pid) == nil {
			permIDByCode[p.Code] = pid
		}
	}

	// 2. Roles & Role-Permissions
	for _, r := range defaultRolesCatalog {
		_, _ = db.Exec(`
			INSERT OR IGNORE INTO roles (name, description, is_system, created_at)
			VALUES (?, ?, 1, ?)
		`, r.Name, r.Description, now)
		var rid int64
		if db.QueryRow("SELECT id FROM roles WHERE name = ?", r.Name).Scan(&rid) == nil {
			for _, pCode := range r.Perms {
				if pid, ok := permIDByCode[pCode]; ok {
					_, _ = db.Exec("INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)", rid, pid)
				}
			}
		}
	}

	// 3. Default Global Scope
	_, _ = db.Exec(`
		INSERT OR IGNORE INTO scopes (scope_type, scope_identifier, name, description, created_at)
		VALUES ('GLOBAL', 'global', 'Global Fleet Access', 'Unrestricted access across all homes, rooms & devices', ?)
	`, now)

	// 4. Ensure primary 'admin' account has SUPER_ADMIN role + global scope
	var adminUID int
	if db.QueryRow("SELECT id FROM users WHERE username = 'admin'").Scan(&adminUID) == nil && adminUID > 0 {
		var superRoleID int
		if db.QueryRow("SELECT id FROM roles WHERE name = 'SUPER_ADMIN'").Scan(&superRoleID) == nil {
			_, _ = db.Exec("INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)", adminUID, superRoleID)
		}
		var globalScopeID int
		if db.QueryRow("SELECT id FROM scopes WHERE scope_identifier = 'global'").Scan(&globalScopeID) == nil {
			_, _ = db.Exec("INSERT OR IGNORE INTO user_scopes (user_id, scope_id) VALUES (?, ?)", adminUID, globalScopeID)
		}
	}
}

func (db *DB) loadUserRolesAndPermsLocked(u *UserRecord) {
	u.Roles = make([]string, 0)
	u.Permissions = make([]string, 0)
	u.Scopes = make([]ScopeRecord, 0)

	rRows, err := db.Query("SELECT r.name FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = ? ORDER BY r.id ASC", u.ID)
	if err == nil {
		for rRows.Next() {
			var rName string
			if rRows.Scan(&rName) == nil {
				u.Roles = append(u.Roles, rName)
			}
		}
		rRows.Close()
	}
	if len(u.Roles) == 0 {
		if u.IsSuperuser {
			u.Roles = []string{"SUPER_ADMIN"}
		} else {
			u.Roles = []string{"FAMILY_MEMBER"}
		}
	}

	if u.IsSuperuser {
		u.Permissions = []string{"*"}
	} else {
		pRows, pErr := db.Query(`
			SELECT DISTINCT p.code
			FROM permissions p
			JOIN role_permissions rp ON rp.permission_id = p.id
			JOIN user_roles ur ON ur.role_id = rp.role_id
			WHERE ur.user_id = ?
			ORDER BY p.code ASC
		`, u.ID)
		if pErr == nil {
			for pRows.Next() {
				var code string
				if pRows.Scan(&code) == nil {
					u.Permissions = append(u.Permissions, code)
				}
			}
			pRows.Close()
		}
	}

	sRows, sErr := db.Query(`
		SELECT s.id, s.scope_type, s.scope_identifier, s.name, s.description, s.created_at
		FROM scopes s
		JOIN user_scopes us ON us.scope_id = s.id
		WHERE us.user_id = ?
		ORDER BY s.id ASC
	`, u.ID)
	if sErr == nil {
		for sRows.Next() {
			var sc ScopeRecord
			var desc, cAt sql.NullString
			if sRows.Scan(&sc.ID, &sc.ScopeType, &sc.ScopeIdentifier, &sc.Name, &desc, &cAt) == nil {
				sc.Description = desc.String
				sc.CreatedAt = cAt.String
				u.Scopes = append(u.Scopes, sc)
			}
		}
		sRows.Close()
	}

	var sessCnt int
	_ = db.QueryRow("SELECT COUNT(*) FROM user_sessions WHERE user_id = ? AND is_revoked = 0", u.ID).Scan(&sessCnt)
	u.ActiveSessions = sessCnt
}

func (db *DB) GetAllUsers() ([]UserRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	rows, err := db.Query(`
		SELECT id, username, full_name, email, is_active, is_superuser, created_at, updated_at
		FROM users ORDER BY id ASC
	`)
	if err != nil {
		return nil, err
	}

	users := make([]UserRecord, 0)
	for rows.Next() {
		var u UserRecord
		var fn, em, cAt, uAt sql.NullString
		var active, super int
		if rows.Scan(&u.ID, &u.Username, &fn, &em, &active, &super, &cAt, &uAt) != nil {
			continue
		}
		u.FullName = fn.String
		u.Email = em.String
		u.CreatedAt = cAt.String
		u.UpdatedAt = uAt.String
		u.IsActive = active == 1
		u.IsSuperuser = super == 1
		users = append(users, u)
	}
	rows.Close()

	for i := range users {
		db.loadUserRolesAndPermsLocked(&users[i])
	}
	return users, nil
}

func (db *DB) GetUserByID(id int) (*UserRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	var u UserRecord
	var fn, em, cAt, uAt sql.NullString
	var active, super int
	err := db.QueryRow(`
		SELECT id, username, full_name, email, is_active, is_superuser, created_at, updated_at
		FROM users WHERE id = ?
	`, id).Scan(&u.ID, &u.Username, &fn, &em, &active, &super, &cAt, &uAt)
	if err != nil {
		return nil, err
	}
	u.FullName = fn.String
	u.Email = em.String
	u.CreatedAt = cAt.String
	u.UpdatedAt = uAt.String
	u.IsActive = active == 1
	u.IsSuperuser = super == 1
	db.loadUserRolesAndPermsLocked(&u)
	return &u, nil
}

func (db *DB) GetUserByUsername(username string) (*UserRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	var u UserRecord
	var fn, em, cAt, uAt sql.NullString
	var active, super int
	err := db.QueryRow(`
		SELECT id, username, full_name, email, is_active, is_superuser, created_at, updated_at
		FROM users WHERE LOWER(username) = LOWER(?)
	`, strings.TrimSpace(username)).Scan(&u.ID, &u.Username, &fn, &em, &active, &super, &cAt, &uAt)
	if err != nil {
		return nil, err
	}
	u.FullName = fn.String
	u.Email = em.String
	u.CreatedAt = cAt.String
	u.UpdatedAt = uAt.String
	u.IsActive = active == 1
	u.IsSuperuser = super == 1
	db.loadUserRolesAndPermsLocked(&u)
	return &u, nil
}

func (db *DB) AuthenticateUser(username, password string) (*UserRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	var u UserRecord
	var passHash string
	var active, super int
	var fn, em, cAt, uAt sql.NullString

	err := db.QueryRow(`
		SELECT id, username, password_hash, full_name, email, is_active, is_superuser, created_at, updated_at
		FROM users WHERE LOWER(username) = LOWER(?)
	`, strings.TrimSpace(username)).Scan(
		&u.ID, &u.Username, &passHash, &fn, &em, &active, &super, &cAt, &uAt,
	)
	if err != nil {
		return nil, fmt.Errorf("user not found")
	}

	u.IsActive = active == 1
	u.IsSuperuser = super == 1
	u.FullName = fn.String
	u.Email = em.String
	u.CreatedAt = cAt.String
	u.UpdatedAt = uAt.String

	if !u.IsActive {
		return nil, fmt.Errorf("account is deactivated")
	}

	if !VerifyPassword(password, passHash) {
		return nil, fmt.Errorf("invalid credentials")
	}

	db.loadUserRolesAndPermsLocked(&u)
	return &u, nil
}

func (db *DB) VerifyUserPasswordByID(userID int, password string) bool {
	db.mu.RLock()
	defer db.mu.RUnlock()

	var passHash string
	if err := db.QueryRow("SELECT password_hash FROM users WHERE id = ?", userID).Scan(&passHash); err != nil {
		return false
	}
	return VerifyPassword(password, passHash)
}

func (db *DB) assignRolesLocked(userID int, roleNames []string) {
	_, _ = db.Exec("DELETE FROM user_roles WHERE user_id = ?", userID)
	if len(roleNames) == 0 {
		roleNames = []string{"FAMILY_MEMBER"}
	}
	for _, rName := range roleNames {
		norm := strings.ToUpper(strings.TrimSpace(rName))
		if norm == "" {
			continue
		}
		var roleID int
		if db.QueryRow("SELECT id FROM roles WHERE UPPER(name) = ?", norm).Scan(&roleID) == nil {
			_, _ = db.Exec("INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)", userID, roleID)
		}
	}
}

func (db *DB) assignScopesLocked(userID int, scopeIDs []int) {
	_, _ = db.Exec("DELETE FROM user_scopes WHERE user_id = ?", userID)
	for _, sid := range scopeIDs {
		if sid > 0 {
			_, _ = db.Exec("INSERT OR IGNORE INTO user_scopes (user_id, scope_id) VALUES (?, ?)", userID, sid)
		}
	}
}

func (db *DB) CreateUser(in CreateUserInput) (*UserRecord, error) {
	username := strings.TrimSpace(in.Username)
	if len(username) < 3 {
		return nil, fmt.Errorf("username must be at least 3 characters")
	}
	if len(in.Password) < 6 {
		return nil, fmt.Errorf("password must be at least 6 characters")
	}

	db.mu.Lock()
	var existing int
	if db.QueryRow("SELECT COUNT(*) FROM users WHERE LOWER(username) = LOWER(?)", username).Scan(&existing) == nil && existing > 0 {
		db.mu.Unlock()
		return nil, fmt.Errorf("username '%s' already exists", username)
	}

	nowStr := time.Now().UTC().Format(time.RFC3339)
	hash := HashPassword(in.Password)
	supInt := 0
	if in.IsSuperuser {
		supInt = 1
	}

	res, err := db.Exec(`
		INSERT INTO users (username, password_hash, full_name, email, is_active, is_superuser, created_at, updated_at)
		VALUES (?, ?, ?, ?, 1, ?, ?, ?)
	`, username, hash, strings.TrimSpace(in.FullName), strings.TrimSpace(in.Email), supInt, nowStr, nowStr)
	if err != nil {
		db.mu.Unlock()
		return nil, err
	}
	uid64, _ := res.LastInsertId()
	uid := int(uid64)

	roleNames := in.RoleNames
	if len(roleNames) == 0 {
		if in.IsSuperuser {
			roleNames = []string{"SUPER_ADMIN"}
		} else {
			roleNames = []string{"FAMILY_MEMBER"}
		}
	}
	db.assignRolesLocked(uid, roleNames)
	db.assignScopesLocked(uid, in.ScopeIDs)
	db.mu.Unlock()

	return db.GetUserByID(uid)
}

func (db *DB) UpdateUser(id int, in UpdateUserInput) (*UserRecord, error) {
	db.mu.Lock()
	var username, curFull, curEmail string
	var curActive, curSuper int
	err := db.QueryRow(`
		SELECT username, COALESCE(full_name, ''), COALESCE(email, ''), is_active, is_superuser
		FROM users WHERE id = ?
	`, id).Scan(&username, &curFull, &curEmail, &curActive, &curSuper)
	if err != nil {
		db.mu.Unlock()
		return nil, nil
	}

	nextFull := curFull
	if in.FullName != nil {
		nextFull = strings.TrimSpace(*in.FullName)
	}
	nextEmail := curEmail
	if in.Email != nil {
		nextEmail = strings.TrimSpace(*in.Email)
	}
	nextActive := curActive
	if in.IsActive != nil {
		if strings.EqualFold(username, "admin") && !*in.IsActive {
			db.mu.Unlock()
			return nil, fmt.Errorf("cannot deactivate primary admin account")
		}
		if *in.IsActive {
			nextActive = 1
		} else {
			nextActive = 0
		}
	}
	nextSuper := curSuper
	if in.IsSuperuser != nil {
		if strings.EqualFold(username, "admin") && !*in.IsSuperuser {
			db.mu.Unlock()
			return nil, fmt.Errorf("cannot remove superuser authority from primary admin")
		}
		if *in.IsSuperuser {
			nextSuper = 1
		} else {
			nextSuper = 0
		}
	}

	nowStr := time.Now().UTC().Format(time.RFC3339)
	_, err = db.Exec(`
		UPDATE users SET full_name = ?, email = ?, is_active = ?, is_superuser = ?, updated_at = ?
		WHERE id = ?
	`, nextFull, nextEmail, nextActive, nextSuper, nowStr, id)
	if err != nil {
		db.mu.Unlock()
		return nil, err
	}

	if in.HasRoles {
		db.assignRolesLocked(id, in.RoleNames)
	}
	if in.HasScopes {
		db.assignScopesLocked(id, in.ScopeIDs)
	}
	// If deactivated, revoke active sessions immediately
	if nextActive == 0 {
		_, _ = db.Exec("UPDATE user_sessions SET is_revoked = 1 WHERE user_id = ?", id)
	}
	db.mu.Unlock()

	return db.GetUserByID(id)
}

func (db *DB) SetUserPassword(userID int, newPassword string) error {
	if len(newPassword) < 6 {
		return fmt.Errorf("password must be at least 6 characters")
	}
	db.mu.Lock()
	defer db.mu.Unlock()

	nowStr := time.Now().UTC().Format(time.RFC3339)
	hash := HashPassword(newPassword)
	res, err := db.Exec("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", hash, nowStr, userID)
	if err != nil {
		return err
	}
	if aff, _ := res.RowsAffected(); aff == 0 {
		return fmt.Errorf("user not found")
	}
	_, _ = db.Exec("UPDATE user_sessions SET is_revoked = 1 WHERE user_id = ?", userID)
	return nil
}

func (db *DB) DeleteUser(id int) (string, error) {
	db.mu.Lock()
	defer db.mu.Unlock()

	var username string
	if err := db.QueryRow("SELECT username FROM users WHERE id = ?", id).Scan(&username); err != nil {
		return "", fmt.Errorf("user not found")
	}
	if strings.EqualFold(username, "admin") {
		return "", fmt.Errorf("cannot delete primary admin user")
	}

	_, _ = db.Exec("DELETE FROM user_roles WHERE user_id = ?", id)
	_, _ = db.Exec("DELETE FROM user_scopes WHERE user_id = ?", id)
	_, _ = db.Exec("DELETE FROM user_sessions WHERE user_id = ?", id)
	_, err := db.Exec("DELETE FROM users WHERE id = ?", id)
	return username, err
}

func (db *DB) CreateSession(userID int, ip, ua string) (string, error) {
	tok, _, err := db.CreateSessionWithTTL(userID, ip, ua, 30*24*time.Hour)
	return tok, err
}

func (db *DB) CreateSessionWithTTL(userID int, ip, ua string, ttl time.Duration) (string, string, error) {
	db.mu.Lock()
	defer db.mu.Unlock()

	if ttl <= 0 {
		ttl = 24 * time.Hour
	}
	tokenBytes := make([]byte, 32)
	_, _ = rand.Read(tokenBytes)
	token := hex.EncodeToString(tokenBytes)

	now := time.Now().UTC()
	nowStr := now.Format(time.RFC3339)
	expiresStr := now.Add(ttl).Format(time.RFC3339)

	_, err := db.Exec(`
		INSERT INTO user_sessions (token, user_id, ip_address, user_agent, created_at, last_active_at, expires_at, is_revoked)
		VALUES (?, ?, ?, ?, ?, ?, ?, 0)
	`, token, userID, ip, ua, nowStr, nowStr, expiresStr)
	return token, expiresStr, err
}

func (db *DB) ValidateSessionToken(token string) (*UserRecord, error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return nil, fmt.Errorf("empty session token")
	}

	db.mu.Lock()
	var uid, revoked int
	var expiresAt string
	err := db.QueryRow(`
		SELECT user_id, is_revoked, expires_at
		FROM user_sessions WHERE token = ?
	`, token).Scan(&uid, &revoked, &expiresAt)
	if err != nil {
		db.mu.Unlock()
		return nil, fmt.Errorf("session not found")
	}
	if revoked != 0 {
		db.mu.Unlock()
		return nil, fmt.Errorf("session has been revoked")
	}
	if expTime, parseErr := time.Parse(time.RFC3339, expiresAt); parseErr == nil && time.Now().UTC().After(expTime) {
		_, _ = db.Exec("UPDATE user_sessions SET is_revoked = 1 WHERE token = ?", token)
		db.mu.Unlock()
		return nil, fmt.Errorf("session expired")
	}
	_, _ = db.Exec("UPDATE user_sessions SET last_active_at = ? WHERE token = ?", time.Now().UTC().Format(time.RFC3339), token)
	db.mu.Unlock()

	u, err := db.GetUserByID(uid)
	if err != nil {
		return nil, err
	}
	if !u.IsActive {
		return nil, fmt.Errorf("account is deactivated")
	}
	return u, nil
}

func (db *DB) RevokeSession(token string) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	_, err := db.Exec("UPDATE user_sessions SET is_revoked = 1 WHERE token = ?", strings.TrimSpace(token))
	return err
}

func (db *DB) RevokeUserSessions(userID int) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	_, err := db.Exec("UPDATE user_sessions SET is_revoked = 1 WHERE user_id = ?", userID)
	return err
}

func (db *DB) RevokeOtherUserSessions(userID int, keepToken string) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	_, err := db.Exec("UPDATE user_sessions SET is_revoked = 1 WHERE user_id = ? AND token != ?", userID, keepToken)
	return err
}

func (db *DB) GetUserSessions(userID int, currentToken string) ([]UserSessionRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	rows, err := db.Query(`
		SELECT token, user_id, COALESCE(ip_address, ''), COALESCE(user_agent, ''),
		       COALESCE(created_at, ''), COALESCE(last_active_at, ''), COALESCE(expires_at, ''), is_revoked
		FROM user_sessions
		WHERE user_id = ?
		ORDER BY is_revoked ASC, last_active_at DESC
		LIMIT 25
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]UserSessionRecord, 0)
	for rows.Next() {
		var tok string
		var rec UserSessionRecord
		var rev int
		if rows.Scan(&tok, &rec.UserID, &rec.IPAddress, &rec.UserAgent, &rec.CreatedAt, &rec.LastActiveAt, &rec.ExpiresAt, &rev) != nil {
			continue
		}
		if len(tok) > 12 {
			rec.TokenPrefix = tok[:12] + "..."
		} else {
			rec.TokenPrefix = tok
		}
		rec.IsRevoked = rev != 0
		rec.IsCurrent = currentToken != "" && tok == currentToken
		list = append(list, rec)
	}
	return list, nil
}

func (db *DB) GetAllRolesWithPermissions() ([]RoleRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	rows, err := db.Query("SELECT id, name, COALESCE(description, ''), is_system FROM roles ORDER BY id ASC")
	if err != nil {
		return nil, err
	}
	roles := make([]RoleRecord, 0)
	for rows.Next() {
		var r RoleRecord
		var sys int
		if rows.Scan(&r.ID, &r.Name, &r.Description, &sys) != nil {
			continue
		}
		r.IsSystem = sys == 1
		r.Permissions = make([]string, 0)
		roles = append(roles, r)
	}
	rows.Close()

	for i := range roles {
		pRows, pErr := db.Query(`
			SELECT p.code FROM permissions p
			JOIN role_permissions rp ON rp.permission_id = p.id
			WHERE rp.role_id = ?
			ORDER BY p.code ASC
		`, roles[i].ID)
		if pErr == nil {
			for pRows.Next() {
				var code string
				if pRows.Scan(&code) == nil {
					roles[i].Permissions = append(roles[i].Permissions, code)
				}
			}
			pRows.Close()
		}
	}
	return roles, nil
}

func (db *DB) GetAllPermissions() ([]PermissionRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	rows, err := db.Query("SELECT id, code, name, category, COALESCE(description, '') FROM permissions ORDER BY category ASC, code ASC")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]PermissionRecord, 0)
	for rows.Next() {
		var p PermissionRecord
		if rows.Scan(&p.ID, &p.Code, &p.Name, &p.Category, &p.Description) == nil {
			list = append(list, p)
		}
	}
	return list, nil
}

func (db *DB) GetAllScopes() ([]ScopeRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	rows, err := db.Query("SELECT id, scope_type, scope_identifier, name, COALESCE(description, ''), COALESCE(created_at, '') FROM scopes ORDER BY id ASC")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]ScopeRecord, 0)
	for rows.Next() {
		var s ScopeRecord
		if rows.Scan(&s.ID, &s.ScopeType, &s.ScopeIdentifier, &s.Name, &s.Description, &s.CreatedAt) == nil {
			list = append(list, s)
		}
	}
	return list, nil
}

func (db *DB) CreateScope(scopeType, identifier, name, desc string) (*ScopeRecord, error) {
	scopeType = strings.ToUpper(strings.TrimSpace(scopeType))
	identifier = strings.TrimSpace(identifier)
	name = strings.TrimSpace(name)
	if scopeType == "" || identifier == "" || name == "" {
		return nil, fmt.Errorf("scope_type, scope_identifier, and name are required")
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	nowStr := time.Now().UTC().Format(time.RFC3339)
	res, err := db.Exec(`
		INSERT INTO scopes (scope_type, scope_identifier, name, description, created_at)
		VALUES (?, ?, ?, ?, ?)
	`, scopeType, identifier, name, strings.TrimSpace(desc), nowStr)
	if err != nil {
		return nil, err
	}
	id, _ := res.LastInsertId()
	return &ScopeRecord{
		ID:              int(id),
		ScopeType:       scopeType,
		ScopeIdentifier: identifier,
		Name:            name,
		Description:     strings.TrimSpace(desc),
		CreatedAt:       nowStr,
	}, nil
}

func (db *DB) DeleteScope(id int) error {
	db.mu.Lock()
	defer db.mu.Unlock()

	var ident string
	if err := db.QueryRow("SELECT scope_identifier FROM scopes WHERE id = ?", id).Scan(&ident); err != nil {
		return fmt.Errorf("scope not found")
	}
	if ident == "global" {
		return fmt.Errorf("cannot delete master global scope")
	}
	_, _ = db.Exec("DELETE FROM user_scopes WHERE scope_id = ?", id)
	_, err := db.Exec("DELETE FROM scopes WHERE id = ?", id)
	return err
}

// SyncUserScope is a portable scope payload exchanged with Central Server without DB primary-key coupling.
type SyncUserScope struct {
	ScopeType       string `json:"scope_type"`
	ScopeIdentifier string `json:"scope_identifier"`
	Name            string `json:"name"`
	Description     string `json:"description,omitempty"`
}

// SyncUserRecord carries user profile, PBKDF2 hash, roles, and scopes for Relay <-> Central sync.
type SyncUserRecord struct {
	Username     string          `json:"username"`
	PasswordHash string          `json:"password_hash"`
	FullName     string          `json:"full_name"`
	Email        string          `json:"email"`
	IsActive     bool            `json:"is_active"`
	IsSuperuser  bool            `json:"is_superuser"`
	Roles        []string        `json:"roles"`
	Scopes       []SyncUserScope `json:"scopes"`
	CreatedAt    string          `json:"created_at"`
	UpdatedAt    string          `json:"updated_at"`
}

func parseSyncTimestamp(raw string) (time.Time, bool) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return time.Time{}, false
	}
	for _, layout := range []string{time.RFC3339Nano, time.RFC3339, "2006-01-02 15:04:05"} {
		if ts, err := time.Parse(layout, s); err == nil {
			return ts.UTC(), true
		}
	}
	return time.Time{}, false
}

func (db *DB) GetSystemSetting(key string) string {
	db.mu.RLock()
	defer db.mu.RUnlock()
	var val string
	_ = db.QueryRow("SELECT value FROM system_settings WHERE key = ?", strings.TrimSpace(key)).Scan(&val)
	return val
}

func (db *DB) SetSystemSetting(key, value string) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	nowStr := time.Now().UTC().Format(time.RFC3339Nano)
	_, err := db.Exec(`
		INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
	`, strings.TrimSpace(key), value, nowStr)
	return err
}

func (db *DB) ExportUsersForSync() ([]SyncUserRecord, error) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	rows, err := db.Query(`
		SELECT id, username, COALESCE(password_hash, ''), COALESCE(full_name, ''), COALESCE(email, ''),
		       is_active, is_superuser, COALESCE(created_at, ''), COALESCE(updated_at, '')
		FROM users ORDER BY id ASC
	`)
	if err != nil {
		return nil, err
	}

	type rawRow struct {
		id  int
		rec SyncUserRecord
	}
	var list []rawRow
	for rows.Next() {
		var r rawRow
		var active, super int
		if rows.Scan(&r.id, &r.rec.Username, &r.rec.PasswordHash, &r.rec.FullName, &r.rec.Email, &active, &super, &r.rec.CreatedAt, &r.rec.UpdatedAt) == nil {
			r.rec.IsActive = active == 1
			r.rec.IsSuperuser = super == 1
			if r.rec.UpdatedAt == "" {
				r.rec.UpdatedAt = r.rec.CreatedAt
			}
			list = append(list, r)
		}
	}
	rows.Close()

	out := make([]SyncUserRecord, 0, len(list))
	for _, item := range list {
		var tmp UserRecord
		tmp.ID = item.id
		tmp.IsSuperuser = item.rec.IsSuperuser
		db.loadUserRolesAndPermsLocked(&tmp)
		item.rec.Roles = tmp.Roles
		item.rec.Scopes = make([]SyncUserScope, 0, len(tmp.Scopes))
		for _, sc := range tmp.Scopes {
			item.rec.Scopes = append(item.rec.Scopes, SyncUserScope{
				ScopeType:       sc.ScopeType,
				ScopeIdentifier: sc.ScopeIdentifier,
				Name:            sc.Name,
				Description:     sc.Description,
			})
		}
		out = append(out, item.rec)
	}
	return out, nil
}

func (db *DB) UpsertSyncedUsers(users []SyncUserRecord, deletes []string) (int, int, error) {
	db.mu.Lock()
	defer db.mu.Unlock()

	nowStr := time.Now().UTC().Format(time.RFC3339Nano)
	upserted := 0
	deleted := 0

	resolveScopeIDs := func(scopes []SyncUserScope) []int {
		var ids []int
		for _, sc := range scopes {
			sType := strings.ToUpper(strings.TrimSpace(sc.ScopeType))
			sIdent := strings.TrimSpace(sc.ScopeIdentifier)
			if sType == "" || sIdent == "" {
				continue
			}
			var sid int
			err := db.QueryRow("SELECT id FROM scopes WHERE UPPER(scope_type) = ? AND LOWER(scope_identifier) = LOWER(?)", sType, sIdent).Scan(&sid)
			if err != nil {
				sName := strings.TrimSpace(sc.Name)
				if sName == "" {
					sName = fmt.Sprintf("%s:%s", sType, sIdent)
				}
				if res, insErr := db.Exec(`
					INSERT INTO scopes (scope_type, scope_identifier, name, description, created_at)
					VALUES (?, ?, ?, ?, ?)
				`, sType, sIdent, sName, strings.TrimSpace(sc.Description), nowStr); insErr == nil {
					if newID, idErr := res.LastInsertId(); idErr == nil && newID > 0 {
						sid = int(newID)
					}
				}
			}
			if sid > 0 {
				ids = append(ids, sid)
			}
		}
		return ids
	}

	for _, raw := range users {
		username := strings.TrimSpace(raw.Username)
		if username == "" {
			continue
		}
		incUpdatedAt := strings.TrimSpace(raw.UpdatedAt)
		if incUpdatedAt == "" {
			incUpdatedAt = strings.TrimSpace(raw.CreatedAt)
		}
		if incUpdatedAt == "" {
			incUpdatedAt = nowStr
		}
		incTs, hasIncTs := parseSyncTimestamp(incUpdatedAt)

		var curID, curActive, curSuper int
		var curHash, curCreated, curUpdated string
		err := db.QueryRow(`
			SELECT id, COALESCE(password_hash, ''), is_active, is_superuser, COALESCE(created_at, ''), COALESCE(updated_at, '')
			FROM users WHERE LOWER(username) = LOWER(?)
		`, username).Scan(&curID, &curHash, &curActive, &curSuper, &curCreated, &curUpdated)

		activeInt := 0
		if raw.IsActive {
			activeInt = 1
		}
		superInt := 0
		if raw.IsSuperuser {
			superInt = 1
		}
		scopeIDs := resolveScopeIDs(raw.Scopes)

		if err == sql.ErrNoRows {
			if strings.TrimSpace(raw.PasswordHash) == "" {
				continue
			}
			createdAt := strings.TrimSpace(raw.CreatedAt)
			if createdAt == "" {
				createdAt = incUpdatedAt
			}
			res, insErr := db.Exec(`
				INSERT INTO users (username, password_hash, full_name, email, is_active, is_superuser, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			`, username, raw.PasswordHash, strings.TrimSpace(raw.FullName), strings.TrimSpace(raw.Email), activeInt, superInt, createdAt, incUpdatedAt)
			if insErr != nil {
				continue
			}
			uid64, _ := res.LastInsertId()
			uid := int(uid64)
			db.assignRolesLocked(uid, raw.Roles)
			db.assignScopesLocked(uid, scopeIDs)
			upserted++
			continue
		} else if err != nil {
			continue
		}

		curCompare := strings.TrimSpace(curUpdated)
		if curCompare == "" {
			curCompare = strings.TrimSpace(curCreated)
		}
		curTs, hasCurTs := parseSyncTimestamp(curCompare)
		shouldOverwrite := !hasCurTs || (hasIncTs && incTs.After(curTs))
		if !shouldOverwrite {
			continue
		}

		nextHash := strings.TrimSpace(raw.PasswordHash)
		if nextHash == "" {
			nextHash = curHash
		}
		passChanged := nextHash != curHash

		isPrimaryAdmin := strings.EqualFold(username, "admin")
		if isPrimaryAdmin {
			activeInt = 1
			superInt = 1
		}

		_, upErr := db.Exec(`
			UPDATE users SET password_hash = ?, full_name = ?, email = ?, is_active = ?, is_superuser = ?, updated_at = ?
			WHERE id = ?
		`, nextHash, strings.TrimSpace(raw.FullName), strings.TrimSpace(raw.Email), activeInt, superInt, incUpdatedAt, curID)
		if upErr != nil {
			continue
		}
		if len(raw.Roles) > 0 {
			db.assignRolesLocked(curID, raw.Roles)
		}
		if raw.Scopes != nil {
			db.assignScopesLocked(curID, scopeIDs)
		}
		if activeInt == 0 || passChanged {
			_, _ = db.Exec("UPDATE user_sessions SET is_revoked = 1 WHERE user_id = ?", curID)
		}
		upserted++
	}

	for _, delRaw := range deletes {
		delName := strings.TrimSpace(delRaw)
		if delName == "" || strings.EqualFold(delName, "admin") {
			continue
		}
		var uid int
		if db.QueryRow("SELECT id FROM users WHERE LOWER(username) = LOWER(?)", delName).Scan(&uid) == nil && uid > 0 {
			_, _ = db.Exec("DELETE FROM user_roles WHERE user_id = ?", uid)
			_, _ = db.Exec("DELETE FROM user_scopes WHERE user_id = ?", uid)
			_, _ = db.Exec("DELETE FROM user_sessions WHERE user_id = ?", uid)
			if res, dErr := db.Exec("DELETE FROM users WHERE id = ?", uid); dErr == nil {
				if aff, _ := res.RowsAffected(); aff > 0 {
					deleted++
				}
			}
		}
	}

	return upserted, deleted, nil
}
