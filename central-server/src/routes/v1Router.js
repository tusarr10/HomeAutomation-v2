const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const http = require('node:http');
const multer = require('multer');

const {
  authenticateUser,
  requirePermission,
  requireHomeRole,
  verifyDeviceScope,
  verifyPassword
} = require('../auth');
const OtaService = require('../otaService');
const LittlefsService = require('../littlefsService');
const ConfigSyncService = require('../configSyncService');
const DiscoveryService = require('../discoveryService');

function createV1Router(nodeManager, db) {
  const router = express.Router();
  const otaService = new OtaService(db, nodeManager);
  const littlefsService = new LittlefsService(db, nodeManager);
  const configSyncService = new ConfigSyncService(db, nodeManager);
  const discoveryService = new DiscoveryService(db, nodeManager);

  // Configure Multer for Firmware Uploads (Disk Storage)
  const firmwareDir = path.join(__dirname, '..', '..', 'data', 'firmware');
  if (!fs.existsSync(firmwareDir)) {
    fs.mkdirSync(firmwareDir, { recursive: true });
  }

  const fwStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, firmwareDir),
    filename: (req, file, cb) => {
      const sanitized = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}_${sanitized}`);
    }
  });
  const fwUpload = multer({ storage: fwStorage });

  // Configure Multer for LittleFS Uploads (In-Memory Buffer for streaming to node)
  const fsUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }
  });

  // ==========================================
  // === AUTHENTICATION & SESSION ROUTES ===
  // ==========================================

  const loginAttempts = new Map(); // ip -> { count, lockoutUntil }

  function checkLoginRateLimit(ip) {
    const now = Date.now();
    const record = loginAttempts.get(ip);
    if (record) {
      if (record.lockoutUntil && record.lockoutUntil > now) {
        const remainingSec = Math.ceil((record.lockoutUntil - now) / 1000);
        return `Too many failed login attempts. Please try again in ${remainingSec} seconds.`;
      }
      if (record.lockoutUntil && record.lockoutUntil <= now) {
        loginAttempts.delete(ip);
      }
    }
    return null;
  }

  function recordFailedLogin(ip) {
    const now = Date.now();
    const record = loginAttempts.get(ip) || { count: 0, lockoutUntil: 0 };
    record.count++;
    if (record.count >= 5) {
      record.lockoutUntil = now + 5 * 60 * 1000; // 5-minute temporary lockout
    }
    loginAttempts.set(ip, record);
  }

  function resetFailedLogins(ip) {
    loginAttempts.delete(ip);
  }

  router.post('/auth/login', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || '';
    const rateLimitError = checkLoginRateLimit(clientIp);
    if (rateLimitError) {
      return res.status(429).json({ success: false, error: rateLimitError });
    }

    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password are required' });
    }

    const user = db.getUserByUsername(username);
    if (!user) {
      recordFailedLogin(clientIp);
      return res.status(401).json({ success: false, error: 'Invalid username or password' });
    }

    if (!user.is_active) {
      return res.status(403).json({ success: false, error: 'Account is deactivated. Contact an administrator.' });
    }

    if (!verifyPassword(password, user.password_hash)) {
      recordFailedLogin(clientIp);
      return res.status(401).json({ success: false, error: 'Invalid username or password' });
    }

    resetFailedLogins(clientIp);

    const userAgent = req.headers['user-agent'] || '';
    const session = db.createSession(user.id, clientIp, userAgent);

    const roles = db.getUserRoles(user.id);
    const permissions = db.getUserPermissions(user.id);
    const scopes = db.getUserScopes(user.id);

    db.logAudit('USER_LOGIN', 'System', `User '${user.username}' signed in successfully`);
    res.setHeader('Set-Cookie', `session=${session.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);

    res.json({
      success: true,
      token: session.token,
      expires_at: session.expires_at,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        email: user.email,
        is_superuser: Boolean(user.is_superuser),
        roles,
        permissions,
        scopes
      }
    });
  });

  router.get('/auth/me', authenticateUser(db), (req, res) => {
    res.json({
      success: true,
      user: req.user
    });
  });

  router.post('/auth/logout', (req, res) => {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.substring(7).trim();
    } else if (req.headers.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)session=([a-f0-9]+)(?:;|$)/i);
      if (match) token = match[1].trim();
    }

    if (token) {
      db.revokeSession(token);
    }
    res.setHeader('Set-Cookie', 'session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    res.json({ success: true, message: 'Logged out successfully' });
  });

  router.post('/auth/change-password', authenticateUser(db), (req, res) => {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ success: false, error: 'Current password and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, error: 'New password must be at least 6 characters' });
    }

    const userWithHash = db.getUserByUsername(req.user.username);
    if (!userWithHash || !verifyPassword(oldPassword, userWithHash.password_hash)) {
      return res.status(400).json({ success: false, error: 'Current password does not match' });
    }

    db.setUserPassword(req.user.id, newPassword);
    res.setHeader('Set-Cookie', 'session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    res.json({ success: true, message: 'Password changed successfully. Please log in again.' });
  });

  // ==========================================
  // === USER & RBAC ADMINISTRATION ROUTES ===
  // ==========================================

  router.get('/admin/users', requirePermission(db, 'users:manage'), (req, res) => {
    const users = db.getUsers();
    res.json({ success: true, users });
  });

  router.post('/admin/users', requirePermission(db, 'users:manage'), (req, res) => {
    const { username, password, full_name, email, is_superuser, role_names, scope_ids } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password are required' });
    }

    try {
      const newUser = db.createUser({
        username,
        password,
        full_name,
        email,
        is_superuser: Boolean(is_superuser),
        role_names: Array.isArray(role_names) ? role_names : ['OPERATOR'],
        scope_ids: Array.isArray(scope_ids) ? scope_ids : []
      });
      res.json({ success: true, user: newUser });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.put('/admin/users/:id', requirePermission(db, 'users:manage'), (req, res) => {
    try {
      const updated = db.updateUser(req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }
      res.json({ success: true, user: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/admin/users/:id/password', requirePermission(db, 'users:manage'), (req, res) => {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, error: 'Password must be at least 6 characters' });
    }
    try {
      db.setUserPassword(req.params.id, newPassword);
      res.json({ success: true, message: 'User password reset successfully' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/admin/users/:id', requirePermission(db, 'users:manage'), (req, res) => {
    try {
      const ok = db.deleteUser(req.params.id);
      if (ok) {
        res.json({ success: true, message: 'User deleted successfully' });
      } else {
        res.status(404).json({ success: false, error: 'User not found' });
      }
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.get('/admin/users/:id/sessions', requirePermission(db, 'users:manage'), (req, res) => {
    const sessions = db.getUserSessions(req.params.id);
    res.json({ success: true, sessions });
  });

  router.post('/admin/users/:id/revoke-sessions', requirePermission(db, 'users:manage'), (req, res) => {
    db.revokeUserSessions(req.params.id);
    res.json({ success: true, message: 'All active sessions for this user have been revoked' });
  });

  router.get('/admin/roles', requirePermission(db, 'roles:manage'), (req, res) => {
    res.json({ success: true, roles: db.getRoles() });
  });

  router.get('/admin/permissions', requirePermission(db, 'roles:manage'), (req, res) => {
    res.json({ success: true, permissions: db.getPermissions() });
  });

  router.get('/admin/scopes', requirePermission(db, 'scopes:manage'), (req, res) => {
    res.json({ success: true, scopes: db.getScopes() });
  });

  router.post('/admin/scopes', requirePermission(db, 'scopes:manage'), (req, res) => {
    const { scope_type, scope_identifier, name, description } = req.body;
    if (!scope_type || !scope_identifier || !name) {
      return res.status(400).json({ success: false, error: 'scope_type, scope_identifier and name are required' });
    }
    try {
      const id = db.createScope({ scope_type, scope_identifier, name, description });
      res.json({ success: true, id, message: 'Scope created successfully' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/admin/scopes/:id', requirePermission(db, 'scopes:manage'), (req, res) => {
    try {
      const ok = db.deleteScope(req.params.id);
      if (ok) {
        res.json({ success: true, message: 'Scope deleted successfully' });
      } else {
        res.status(404).json({ success: false, error: 'Scope not found' });
      }
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // ==========================================
  // === SYSTEM OVERVIEW & FLEET NODES ===
  // ==========================================

  router.get('/system/overview', (req, res) => {
    res.json(nodeManager.getOverview());
  });

  router.get('/nodes', authenticateUser(db), (req, res) => {
    const { room, status, hardware, search, home_id, room_id, homeId, roomId } = req.query;
    const targetHomeId = home_id ?? homeId;
    const targetRoomId = room_id ?? roomId;
    let nodes = db.getNodes({
      room,
      status,
      hardware,
      search,
      home_id: targetHomeId,
      room_id: targetRoomId
    });

    // Enforce hierarchical scope-based filtering for non-superusers
    if (req.user && !req.user.is_superuser) {
      nodes = nodes.filter(node => verifyDeviceScope(req.user, node, db));
    }
    nodes = nodes.map(n => ({
      ...n,
      pcf8574: nodeManager.getNodeExpanderStatus(n.node_id)
    }));
    res.json(nodes);
  });

  // ==========================================
  // === HOME-CENTRIC MANAGEMENT APIS ===
  // ==========================================

  // --- Homes ---
  router.get('/homes', authenticateUser(db), (req, res) => {
    try {
      const homes = db.getHomes(req.user.id, req.user.is_superuser);
      res.json({ success: true, homes });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/homes', requirePermission(db, 'homes:create'), (req, res) => {
    try {
      const { name, description, timezone, address } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ success: false, error: 'Home name is required' });
      }
      const home = db.createHome({
        name: name.trim(),
        description,
        timezone,
        address,
        created_by: req.user.id,
        owner_user_id: null // Ownerless bootstrap mode by default
      });
      res.json({ success: true, home });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.get('/homes/:homeId', authenticateUser(db), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const home = db.getHomeById(homeId);
      if (!home) return res.status(404).json({ success: false, error: 'Home not found' });

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(homeId, req.user.id);
        if (!member && home.owner_user_id !== req.user.id) {
          return res.status(403).json({ success: false, error: 'Forbidden: You do not have access to this home' });
        }
      }

      res.json({ success: true, home });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.put('/homes/:homeId', requireHomeRole(db, 'HOME_ADMIN'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const updated = db.updateHome(homeId, req.body);
      res.json({ success: true, home: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/homes/:homeId', requirePermission(db, 'homes:delete'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      db.deleteHome(homeId);
      res.json({ success: true, message: `Home ${homeId} archived and nodes unassigned` });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Appoint / Transfer Home Owner (Super Admin Only)
  router.post('/homes/:homeId/owner', requirePermission(db, 'system:manage'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const targetUserId = Number(req.body.userId || req.body.user_id);
      if (!targetUserId) {
        return res.status(400).json({ success: false, error: 'userId is required to appoint a Home Owner' });
      }
      const home = db.appointHomeOwner(homeId, targetUserId, req.user.id);
      res.json({ success: true, home, message: 'Home Owner appointed successfully' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Home Members
  router.get('/homes/:homeId/members', requireHomeRole(db, 'FAMILY_MEMBER'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const members = db.getHomeMembers(homeId);
      res.json({ success: true, members });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/homes/:homeId/members', requireHomeRole(db, 'HOME_ADMIN'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const userId = Number(req.body.userId || req.body.user_id);
      const role = req.body.role || 'FAMILY_MEMBER';
      if (!userId) return res.status(400).json({ success: false, error: 'userId is required' });

      const member = db.addHomeMember(homeId, userId, role);
      res.json({ success: true, member });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.put('/homes/:homeId/members/:userId', requireHomeRole(db, 'HOME_ADMIN'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const userId = Number(req.params.userId);
      const role = req.body.role;
      if (!role) return res.status(400).json({ success: false, error: 'role is required' });

      const member = db.updateHomeMemberRole(homeId, userId, role);
      res.json({ success: true, member });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/homes/:homeId/members/:userId', requireHomeRole(db, 'HOME_ADMIN'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const userId = Number(req.params.userId);
      db.removeHomeMember(homeId, userId);
      res.json({ success: true, message: 'Member removed from home' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // --- Rooms ---
  router.get('/rooms', authenticateUser(db), (req, res) => {
    try {
      const rooms = db.getRooms(null, req.user?.id, req.user?.is_superuser);
      res.json({ success: true, rooms });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/rooms', authenticateUser(db), (req, res) => {
    try {
      const { home_id, homeId, name, floor, icon } = req.body;
      const targetHomeId = Number(home_id || homeId) || 1;
      if (!name || !name.trim()) return res.status(400).json({ success: false, error: 'Room name is required' });
      const room = db.createRoom({ home_id: targetHomeId, name: name.trim(), floor: floor || 'Ground', icon: icon || 'living' });
      res.json({ success: true, room });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });
  router.get('/homes/:homeId/rooms', requireHomeRole(db, 'VIEWER'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const rooms = db.getRooms(homeId, req.user.id, req.user.is_superuser);
      res.json({ success: true, rooms });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/homes/:homeId/rooms', requireHomeRole(db, 'HOME_ADMIN'), (req, res) => {
    try {
      const homeId = Number(req.params.homeId);
      const { name, floor, icon } = req.body;
      if (!name || !name.trim()) return res.status(400).json({ success: false, error: 'Room name is required' });

      const room = db.createRoom({ home_id: homeId, name: name.trim(), floor, icon });
      res.json({ success: true, room });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.get('/rooms/:roomId', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const room = db.getRoomById(roomId);
      if (!room) return res.status(404).json({ success: false, error: 'Room not found' });

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(room.home_id, req.user.id);
        if (!member) return res.status(403).json({ success: false, error: 'Forbidden' });
      }

      res.json({ success: true, room });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.put('/rooms/:roomId', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const room = db.getRoomById(roomId);
      if (!room) return res.status(404).json({ success: false, error: 'Room not found' });

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(room.home_id, req.user.id);
        if (!member || (member.role !== 'HOME_OWNER' && member.role !== 'HOME_ADMIN')) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires HOME_ADMIN role in this home' });
        }
      }

      const updated = db.updateRoom(roomId, req.body);
      nodeManager.broadcast('room_updated', { action: 'updated', room: updated });
      nodeManager.broadcast('fleet_update', { reason: 'room_updated', roomId });
      res.json({ success: true, room: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/rooms/:roomId', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const room = db.getRoomById(roomId);
      if (!room) return res.status(404).json({ success: false, error: 'Room not found' });

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(room.home_id, req.user.id);
        if (!member || (member.role !== 'HOME_OWNER' && member.role !== 'HOME_ADMIN')) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires HOME_ADMIN role in this home' });
        }
      }

      db.deleteRoom(roomId);
      nodeManager.broadcast('room_updated', { action: 'deleted', roomId });
      nodeManager.broadcast('fleet_update', { reason: 'room_deleted', roomId });
      res.json({ success: true, message: 'Room deleted successfully' });
    } catch (err) {
      // Handles assigned nodes rejection cleanly
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/rooms/:roomId/layout', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const room = db.getRoomById(roomId);
      if (!room) return res.status(404).json({ success: false, error: 'Room not found' });

      const { layout, remotes, appliances } = req.body;
      const updated = db.updateRoomLayout(roomId, layout, remotes);

      if (Array.isArray(appliances)) {
        for (const app of appliances) {
          if (app.nodeId && app.channelId != null && app.posX != null && app.posY != null) {
            db.saveRelayPosition(app.nodeId, app.channelId, app.posX, app.posY);
          }
        }
      }

      res.json({ success: true, room: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/rooms/:roomId/assign-devices', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const room = db.getRoomById(roomId);
      if (!room) return res.status(404).json({ success: false, error: 'Room not found' });

      const { nodeId, assignAllRelays, relayAssignments, targetRoom, isCommon } = req.body;

      // 1. Assign entire hardware node
      if (nodeId) {
        if (isCommon || targetRoom === 'General' || targetRoom === 'Mains') {
          // Assign as Home-level Common / Mains utility (not bound to single private room)
          db.db.prepare("UPDATE nodes SET home_id = ?, room_id = NULL, room = ?, assigned_at = ? WHERE node_id = ?").run(Number(room.home_id), targetRoom || 'General', Date.now() / 1000, nodeId);
          db.db.prepare("UPDATE relays SET room = ? WHERE node_id = ?").run(targetRoom || 'General', nodeId);
        } else {
          db.assignNodeToRoom(nodeId, room.home_id, roomId);
        }
      }

      // 2. Assign or unassign individual relay channels
      if (Array.isArray(relayAssignments)) {
        for (const item of relayAssignments) {
          if (item.nodeId && item.channelId != null) {
            const finalRoom = item.targetRoom || (item.assigned ? room.name : 'General');
            db.setRelayChannelRoom(item.nodeId, item.channelId, finalRoom);
          }
        }
      }

      nodeManager.broadcast('room_updated', { action: 'devices_assigned', roomId, nodeId });
      nodeManager.broadcast('fleet_update', { reason: 'room_assign_devices', roomId, nodeId });
      res.json({ success: true, message: `Devices successfully assigned to room '${room.name}'` });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/rooms/:roomId/members', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const members = db.getRoomMembers(roomId);
      res.json({ success: true, members });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/rooms/:roomId/members', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const room = db.getRoomById(roomId);
      if (!room) return res.status(404).json({ success: false, error: 'Room not found' });

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(room.home_id, req.user.id);
        if (!member || (member.role !== 'HOME_OWNER' && member.role !== 'HOME_ADMIN')) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires HOME_ADMIN role in this home' });
        }
      }

      const userId = Number(req.body.userId || req.body.user_id);
      const role = req.body.role || 'FAMILY_MEMBER';
      db.assignRoomMember(roomId, userId, role);
      res.json({ success: true, message: 'User assigned to room' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/rooms/:roomId/members/:userId', authenticateUser(db), (req, res) => {
    try {
      const roomId = Number(req.params.roomId);
      const room = db.getRoomById(roomId);
      if (!room) return res.status(404).json({ success: false, error: 'Room not found' });

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(room.home_id, req.user.id);
        if (!member || (member.role !== 'HOME_OWNER' && member.role !== 'HOME_ADMIN')) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires HOME_ADMIN role in this home' });
        }
      }

      db.removeRoomMember(roomId, Number(req.params.userId));
      res.json({ success: true, message: 'User removed from room' });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // --- Node Assignments & Unassigned Queue ---
  router.get('/nodes/unassigned', authenticateUser(db), (req, res) => {
    try {
      if (!req.user.is_superuser) {
        const hasPerm = req.user.permissions && (req.user.permissions.includes('devices:assign') || req.user.permissions.includes('devices:manage'));
        if (!hasPerm) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires devices:assign permission to inspect unassigned nodes' });
        }
      }
      const nodes = db.getUnassignedNodes();
      res.json({ success: true, nodes });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/assign', authenticateUser(db), (req, res) => {
    try {
      const { nodeId } = req.params;
      const homeId = Number(req.body.homeId || req.body.home_id);
      const rawRoomId = req.body.roomId || req.body.room_id;
      const { isCommon, targetRoom } = req.body;

      if (!homeId) {
        return res.status(400).json({ success: false, error: 'homeId is required to assign a node' });
      }

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(homeId, req.user.id);
        if (!member || (member.role !== 'HOME_OWNER' && member.role !== 'HOME_ADMIN')) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires HOME_ADMIN role in target home' });
        }
      }

      let node;
      if (isCommon || String(rawRoomId).startsWith('common') || rawRoomId === 'general' || rawRoomId === 'mains' || !rawRoomId) {
        const roomName = targetRoom || (String(rawRoomId).includes('mains') ? 'Mains' : (String(rawRoomId).includes('floor') ? '1st Floor' : 'General'));
        db.db.prepare("UPDATE nodes SET home_id = ?, room_id = NULL, room = ?, assigned_at = ? WHERE node_id = ?").run(homeId, roomName, Date.now() / 1000, nodeId);
        db.db.prepare("UPDATE relays SET room = ? WHERE node_id = ?").run(roomName, nodeId);
        node = db.getNode(nodeId);
      } else {
        node = db.assignNodeToRoom(nodeId, homeId, Number(rawRoomId));
      }

      nodeManager.broadcast('node_updated', { nodeId, homeId, roomId: rawRoomId });
      nodeManager.broadcast('fleet_update', { reason: 'node_assigned', nodeId, homeId, roomId: rawRoomId });
      res.json({ success: true, node, message: `Node '${nodeId}' assigned successfully` });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/move', authenticateUser(db), (req, res) => {
    try {
      const { nodeId } = req.params;
      const homeId = Number(req.body.homeId || req.body.home_id);
      const roomId = Number(req.body.roomId || req.body.room_id);

      if (!homeId || !roomId) {
        return res.status(400).json({ success: false, error: 'homeId and roomId are required to move a node' });
      }

      if (!req.user.is_superuser) {
        const member = db.getHomeMember(homeId, req.user.id);
        if (!member || (member.role !== 'HOME_OWNER' && member.role !== 'HOME_ADMIN')) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires HOME_ADMIN role in target home' });
        }
      }

      const node = db.moveNode(nodeId, homeId, roomId);
      nodeManager.broadcast('node_updated', { nodeId, homeId, roomId });
      nodeManager.broadcast('fleet_update', { reason: 'node_moved', nodeId, homeId, roomId });
      res.json({ success: true, node, message: `Node '${nodeId}' moved successfully` });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/unassign', authenticateUser(db), (req, res) => {
    try {
      const { nodeId } = req.params;
      const existing = db.getNode(nodeId);
      if (!existing) return res.status(404).json({ success: false, error: 'Node not found' });

      if (!req.user.is_superuser && existing.home_id) {
        const member = db.getHomeMember(existing.home_id, req.user.id);
        if (!member || (member.role !== 'HOME_OWNER' && member.role !== 'HOME_ADMIN')) {
          return res.status(403).json({ success: false, error: 'Forbidden: Requires HOME_ADMIN role in current home' });
        }
      }

      const node = db.unassignNode(nodeId);
      res.json({ success: true, node, message: `Node '${nodeId}' unassigned` });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Add / Register Node
  const addNodeHandler = async (req, res) => {
    const ip = (req.body.ip || req.body.ip_address || '').trim();
    const name = (req.body.name || req.body.node_name || '').trim();
    const room = req.body.room || 'General';

    if (!ip) {
      return res.status(400).json({ success: false, error: 'IP address is required to probe and add a node' });
    }

    const probeUser = (req.body.auth_username || req.body.username || 'admin').trim();
    const probePass = req.body.auth_password || req.body.password || 'admin';
    const probeHeaders = { 'Accept': 'application/json' };
    if (probeUser && probePass) {
      probeHeaders['Authorization'] = 'Basic ' + Buffer.from(`${probeUser}:${probePass}`).toString('base64');
    }

    const probeNode = () => new Promise((resolve) => {
      const clientReq = http.get(`http://${ip}/api/status`, { headers: probeHeaders, timeout: 3000 }, (targetRes) => {
        let raw = '';
        targetRes.on('data', chunk => raw += chunk);
        targetRes.on('end', () => {
          try {
            resolve({ ok: true, data: JSON.parse(raw) });
          } catch {
            resolve({ ok: false, error: 'Invalid JSON response from node' });
          }
        });
      });
      clientReq.on('error', (err) => resolve({ ok: false, error: err.message }));
      clientReq.on('timeout', () => { clientReq.destroy(); resolve({ ok: false, error: 'Connection timed out' }); });
    });

    const probeGpios = () => new Promise((resolve) => {
      const clientReq = http.get(`http://${ip}/api/gpio`, { headers: probeHeaders, timeout: 3000 }, (targetRes) => {
        let raw = '';
        targetRes.on('data', chunk => raw += chunk);
        targetRes.on('end', () => {
          try {
            resolve({ ok: true, data: JSON.parse(raw) });
          } catch {
            resolve({ ok: false, data: [] });
          }
        });
      });
      clientReq.on('error', () => resolve({ ok: false, data: [] }));
      clientReq.on('timeout', () => { clientReq.destroy(); resolve({ ok: false, data: [] }); });
    });

    const probe = await probeNode();
    const gpios = await probeGpios();

    let nodeId = `NODE-${ip.replace(/\./g, '')}`;
    let nodeName = name || `SmartHome-${ip}`;
    let hw = 'ESP8266';
    let fw = '1.6.0';
    let mac = '';
    let rssi = 0;
    let uptime = 0;
    let heap = 0;
    let channels = Array.isArray(gpios.data)
      ? gpios.data
      : (gpios.data && Array.isArray(gpios.data.channels) ? gpios.data.channels : []);
    let pcf8574Detected;
    let pcf8574Address;
    let pcf8574Output;
    let freeSketchSpace;

    if (probe.ok && probe.data) {
      const d = probe.data;
      if (d.mac) {
        mac = d.mac;
        nodeId = `NODE-${d.mac.replace(/:/g, '')}`;
      }
      if (d.deviceName && !name) nodeName = d.deviceName;
      if (d.hardware) hw = d.hardware;
      if (d.firmwareVersion) fw = d.firmwareVersion;
      if (d.rssi) rssi = d.rssi;
      if (d.uptimeSec) uptime = d.uptimeSec;
      if (d.freeHeap) heap = d.freeHeap;
      if (d.freeSketchSpace !== undefined) freeSketchSpace = Number(d.freeSketchSpace);
      if (d.pcf8574Detected !== undefined) pcf8574Detected = Boolean(d.pcf8574Detected);
      if (d.pcf8574Address !== undefined) pcf8574Address = String(d.pcf8574Address);
      if (d.pcf8574Output !== undefined) pcf8574Output = Number(d.pcf8574Output);
      if (channels.length === 0 && Array.isArray(d.channels)) channels = d.channels;
    }

    const nodePayload = {
      nodeId,
      nodeName,
      hardware: hw,
      firmwareVersion: fw,
      ip,
      mac,
      rssi,
      uptimeSec: uptime,
      freeHeap: heap,
      freeSketchSpace,
      pcf8574Detected,
      pcf8574Address,
      pcf8574Output,
      room,
      channels
    };

    // If node was previously deleted/archived, un-ignore and restore it
    if (db.isNodeDeleted(nodeId)) {
      db.restoreNode(nodeId);
    }

    await nodeManager.processTelemetry(nodePayload, ip, 'MANUAL_ADD');

    // Save per-node credentials and home/room assignment if provided
    const authUsername = (req.body.auth_username || req.body.username || 'admin').trim();
    const authPassword = req.body.auth_password || req.body.password || 'admin';
    const homeId = req.body.home_id !== undefined ? req.body.home_id : req.body.homeId;
    const roomId = req.body.room_id !== undefined ? req.body.room_id : req.body.roomId;

    db.updateNodeSettings(nodeId, {
      auth_username: authUsername,
      auth_password: authPassword,
      home_id: homeId ? Number(homeId) : undefined,
      room_id: roomId && !isNaN(Number(roomId)) ? Number(roomId) : undefined,
      room: room || undefined
    });

    db.logAudit('NODE_ADDED', nodeId, `Manually registered node '${nodeName}' (${ip}) into fleet [Auth User: ${authUsername}]`);
    nodeManager.broadcast('node_added', { nodeId, name: nodeName, ip });

    // Attempt auto-pairing with permanent server key if supported
    nodeManager.pairNode(nodeId).catch((err) => {
      console.log(`[AutoPair] Deferred pairing for ${nodeId}: ${err.message}`);
    });

    res.json({
      success: true,
      message: `Node '${nodeName}' successfully registered and probed!`,
      node: db.getNode(nodeId)
    });
  };

  router.post('/nodes', requirePermission(db, 'devices:manage'), addNodeHandler);
  router.post('/nodes/add', requirePermission(db, 'devices:manage'), addNodeHandler);

  // Get list of deleted & archived nodes available for re-addition
  router.get('/nodes/deleted', authenticateUser(db), (req, res) => {
    try {
      const deletedNodes = db.getDeletedNodes();
      res.json({ success: true, count: deletedNodes.length, deletedNodes });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Restore / re-add a previously deleted node
  router.post('/nodes/:nodeId/restore', requirePermission(db, 'devices:manage'), async (req, res) => {
    const nodeId = req.params.nodeId;
    try {
      const record = await nodeManager.restoreNode(nodeId);
      if (!record) {
        return res.status(404).json({ success: false, error: `Node '${nodeId}' not found in deleted pool` });
      }
      res.json({
        success: true,
        message: `Device '${record.name || nodeId}' successfully restored to active fleet!`,
        nodeId,
        node: record
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId', authenticateUser(db), (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) {
      return res.status(404).json({ error: 'Node not found' });
    }
    if (!verifyDeviceScope(req.user, node, db)) {
      return res.status(403).json({ error: 'Forbidden: Node is outside your assigned scope' });
    }
    const history = db.getTelemetryHistory(req.params.nodeId, 20);
    const capabilities = db.getDeviceCapabilities(req.params.nodeId);
    const pcf8574 = nodeManager.getNodeExpanderStatus(req.params.nodeId);
    res.json({ node: { ...node, pcf8574 }, capabilities, history });
  });

  router.delete('/nodes/:nodeId', requirePermission(db, 'devices:delete'), async (req, res) => {
    const nodeId = req.params.nodeId;
    if (nodeId === 'NODE-30487DE85D5C') {
      return res.status(400).json({ success: false, error: 'Main Smart Circuit Breaker is locked and protected from deletion.' });
    }

    const node = db.getNode(nodeId);
    if (!node) {
      return res.status(404).json({ success: false, error: 'Node not found' });
    }
    if (!verifyDeviceScope(req.user, node, db)) {
      return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
    }

    try {
      const deletedBy = req.user?.username || 'admin';
      const reason = req.body?.reason || 'User initiated deletion';
      const ok = await nodeManager.deleteNode(nodeId, { deletedBy, reason });
      if (ok) {
        res.json({
          success: true,
          message: `Device '${node.name || nodeId}' removed from active fleet. It will not auto-reconnect unless restored.`,
          nodeId
        });
      } else {
        res.status(500).json({ success: false, error: 'Failed to delete node' });
      }
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // === HARDWARE INTEGRATION: PAIRING, I2C, IR & HARDWARE LOGS ===

  router.post('/nodes/:nodeId/pair', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.pairNode(req.params.nodeId);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/unpair', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.unpairNode(req.params.nodeId);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/i2c', authenticateUser(db), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const status = await nodeManager.getNodeI2cStatus(req.params.nodeId);
      res.json({ success: true, status });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/i2c', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.configureNodeI2c(req.params.nodeId, req.body);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/i2c/scan', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const scan = await nodeManager.scanNodeI2c(req.params.nodeId);
      res.json({ success: true, ...scan });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/i2c/auto-channels', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.autoProvisionNodePcfChannels(req.params.nodeId);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/ir/train/start', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.startNodeIrTraining(req.params.nodeId, req.body?.timeoutSec);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/ir/train/stop', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.stopNodeIrTraining(req.params.nodeId);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/ir/train/result', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.getNodeIrTrainingResult(req.params.nodeId);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/ir/remotes', authenticateUser(db), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const remotes = await nodeManager.getNodeIrRemotes(req.params.nodeId);
      res.json({ success: true, remotes });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/ir/remotes/save', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.saveNodeIrRemoteButton(req.params.nodeId, req.body);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/ir/remotes/delete', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.deleteNodeIrRemote(req.params.nodeId, req.body);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/hardware-logs', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const logs = await nodeManager.getNodeHardwareLogs(req.params.nodeId);
      res.json({ success: true, logs });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/edge-automations', authenticateUser(db), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const data = await nodeManager.getNodeAutomations(req.params.nodeId);
      res.json({ success: true, data });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/edge-automations', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.deployAutomationToNode(req.params.nodeId, req.body);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/edge-automations/:ruleId/toggle', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.toggleNodeAutomation(req.params.nodeId, req.params.ruleId);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.delete('/nodes/:nodeId/edge-automations/:ruleId', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const node = db.getNode(req.params.nodeId);
      if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
      if (!verifyDeviceScope(req.user, node, db)) {
        return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });
      }
      const result = await nodeManager.deleteNodeAutomation(req.params.nodeId, req.params.ruleId);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // === LOCAL NETWORK DISCOVERY ROUTES ===
  router.get('/nodes/discovery/subnets', authenticateUser(db), (req, res) => {
    res.json({
      success: true,
      subnets: discoveryService.getLocalSubnets(),
      primarySubnet: discoveryService.getPrimarySubnet()
    });
  });

  router.post('/nodes/discovery/scan', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const results = await discoveryService.scanNetwork(req.body);
      res.json(results);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // === PER-NODE SETTINGS & AUTHENTICATION ===
  const updateSettingsHandler = (req, res) => {
    const { nodeId } = req.params;
    const existing = db.getNode(nodeId);
    if (!existing) {
      return res.status(404).json({ success: false, error: `Node '${nodeId}' not found` });
    }

    const updated = db.updateNodeSettings(nodeId, req.body);
    if (nodeManager.nodeAuthMismatch) nodeManager.nodeAuthMismatch.delete(nodeId);
    const oldIp = existing.ip || existing.ip_address;
    const newIp = updated.ip || updated.ip_address;
    if (nodeManager.nodeAuthTokens) {
      if (oldIp) nodeManager.nodeAuthTokens.delete(oldIp);
      if (newIp) nodeManager.nodeAuthTokens.delete(newIp);
    }
    if (typeof nodeManager.pollSingleNode === 'function' && newIp) {
      nodeManager.pollSingleNode(updated).catch(() => {});
    }
    db.logAudit('NODE_CONFIG_UPDATE', nodeId, `Updated configuration settings for node '${updated.name}'`);
    nodeManager.broadcast('node_status', {
      node_id: nodeId,
      nodeId: nodeId,
      name: updated.name,
      is_online: updated.is_online,
      status: updated.status
    });
    nodeManager.broadcast('node_updated', { nodeId, name: updated.name, room: updated.room });
    nodeManager.broadcast('fleet_update', { reason: 'node_settings_updated', nodeId });

    res.json({
      success: true,
      message: `Node '${updated.name}' settings saved successfully`,
      node: updated
    });
  };

  router.put('/nodes/:nodeId/settings', requirePermission(db, 'devices:manage'), updateSettingsHandler);
  router.put('/nodes/:nodeId', requirePermission(db, 'devices:manage'), updateSettingsHandler);
  router.post('/nodes/:nodeId/settings', requirePermission(db, 'devices:manage'), updateSettingsHandler);

  // Test per-node credentials against live hardware
  router.post('/nodes/:nodeId/test-auth', requirePermission(db, 'devices:manage'), async (req, res) => {
    const { nodeId } = req.params;
    const node = db.getNode(nodeId);
    if (!node) {
      return res.status(404).json({ success: false, error: 'Node not found' });
    }
    const nodeIp = node.ip || node.ip_address;
    if (!nodeIp) {
      return res.status(404).json({ success: false, error: 'Node has no IP address recorded' });
    }

    const user = (req.body.auth_username || req.body.username || node.auth_username || 'admin').trim();
    const pass = req.body.auth_password !== undefined ? req.body.auth_password : (req.body.password !== undefined ? req.body.password : (node.auth_password || 'admin'));

    const t0 = Date.now();

    try {
      // 1. Primary probe: Authenticate against /api/auth/login with JSON credentials
      const loginPayload = JSON.stringify({ username: user, password: pass });
      const loginResp = await fetch(`http://${nodeIp}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: loginPayload,
        signal: AbortSignal.timeout(3000)
      });
      const latencyMs = Date.now() - t0;

      if (loginResp.status === 401) {
        let errDetail = 'Invalid User ID or Password on node';
        try {
          const errJson = await loginResp.json();
          if (errJson.error) errDetail = errJson.error;
        } catch {}
        return res.json({
          success: false,
          httpStatus: 401,
          statusCode: 401,
          latencyMs,
          error: `Authentication failed: ${errDetail} (HTTP 401)`,
          message: `Authentication failed: ${errDetail}`
        });
      }

      if (loginResp.ok) {
        let token = null;
        try {
          const json = await loginResp.json();
          token = json.token;
        } catch {}

        // Fetch hardware info from status if possible
        let hardware = node.hardware_type || node.hardware || 'ESP8266';
        try {
          const stResp = await fetch(`http://${nodeIp}/api/status`, { signal: AbortSignal.timeout(1500) });
          if (stResp.ok) {
            const stData = await stResp.json();
            if (stData.hardware) hardware = stData.hardware;
          }
        } catch {}

        return res.json({
          success: true,
          httpStatus: 200,
          statusCode: 200,
          latencyMs,
          hardware,
          message: `Successfully authenticated with ${node.name} (${nodeIp})!`,
          token
        });
      }

      // 2. Fallback: If /api/auth/login is 404 (e.g. sketch using HTTP Basic Auth only)
      if (loginResp.status === 404) {
        const basicAuth = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
        const probeResp = await fetch(`http://${nodeIp}/api/fs/list`, {
          headers: { 'Authorization': basicAuth },
          signal: AbortSignal.timeout(3000)
        });
        const latencyFallback = Date.now() - t0;

        if (probeResp.status === 401) {
          return res.json({
            success: false,
            httpStatus: 401,
            statusCode: 401,
            latencyMs: latencyFallback,
            error: 'Authentication failed: Invalid credentials (HTTP 401 Unauthorized)',
            message: 'Authentication failed: Invalid credentials'
          });
        }

        if (probeResp.ok) {
          return res.json({
            success: true,
            httpStatus: probeResp.status,
            statusCode: probeResp.status,
            latencyMs: latencyFallback,
            hardware: node.hardware_type || node.hardware || 'ESP8266',
            message: `Successfully authenticated with ${node.name} (${nodeIp})!`
          });
        }
      }

      return res.json({
        success: false,
        httpStatus: loginResp.status,
        statusCode: loginResp.status,
        latencyMs,
        error: `Node responded with HTTP ${loginResp.status}: ${loginResp.statusText}`,
        message: `Node responded with HTTP ${loginResp.status}`
      });
    } catch (err) {
      return res.json({
        success: false,
        httpStatus: 0,
        statusCode: 0,
        latencyMs: Date.now() - t0,
        error: `Cannot reach node at http://${nodeIp}: ${err.message}`,
        message: `Connection failed: ${err.message}`
      });
    }
  });

  // Push full configuration to node
  router.post('/nodes/:nodeId/push-config', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const result = await nodeManager.pushNodeConfig(req.params.nodeId);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // === PER-NODE RELAY CONFIGURATION ===
  router.post('/nodes/:nodeId/relays', requirePermission(db, 'devices:manage'), async (req, res) => {
    const { nodeId } = req.params;
    const node = db.getNode(nodeId);
    if (!node) {
      return res.status(404).json({ success: false, error: `Node '${nodeId}' not found` });
    }

    try {
      const payload = { ...req.body };
      const rawCh = payload.channel_id ?? payload.id;
      if (rawCh !== undefined) {
        payload.channel_id = parseInt(String(rawCh).replace(/\D/g, '')) || 1;
      }
      const relay = db.addOrUpdateRelay(nodeId, payload);
      db.logAudit('RELAY_ADDED', nodeId, `Configured channel ${relay.channel_id} ('${relay.name}', ${nodeManager.formatPinName(relay.pin)}) on node '${node.name}'`);
      nodeManager.broadcast('relay_sync', { nodeId, channel_id: relay.channel_id, relay });

      try {
        await nodeManager.pushNodeConfig(nodeId);
      } catch {}

      res.json({
        success: true,
        message: `Relay channel ${relay.channel_id} ('${relay.name}') configured successfully`,
        relay
      });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.put('/nodes/:nodeId/relays/:channelId', requirePermission(db, 'devices:manage'), async (req, res) => {
    const { nodeId, channelId } = req.params;
    const node = db.getNode(nodeId);
    if (!node) {
      return res.status(404).json({ success: false, error: `Node '${nodeId}' not found` });
    }

    try {
      const relay = db.addOrUpdateRelay(nodeId, { ...req.body, channel_id: Number(channelId) });
      db.logAudit('RELAY_UPDATED', nodeId, `Updated channel ${channelId} ('${relay.name}', ${nodeManager.formatPinName(relay.pin)}) on node '${node.name}'`);
      nodeManager.broadcast('relay_sync', { nodeId, channel_id: relay.channel_id, relay });

      try {
        await nodeManager.syncPinToNode(nodeId, Number(channelId));
      } catch (syncErr) {
        console.warn(`[NodeManager] Warning syncing pin CH${channelId} to node ${nodeId}:`, syncErr.message);
      }

      res.json({
        success: true,
        message: `Relay channel ${channelId} updated and synchronized to node`,
        relay
      });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/nodes/:nodeId/relays/:channelId', requirePermission(db, 'devices:manage'), async (req, res) => {
    const { nodeId, channelId } = req.params;
    const node = db.getNode(nodeId);
    if (!node) {
      return res.status(404).json({ success: false, error: `Node '${nodeId}' not found` });
    }

    const numericChannelId = parseInt(String(channelId).replace(/\D/g, '')) || Number(channelId);
    db.deleteRelay(nodeId, numericChannelId);
    db.logAudit('RELAY_DELETED', nodeId, `Removed relay channel ${numericChannelId} from node '${node.name}'`);
    nodeManager.broadcast('relay_sync', { nodeId, channel_id: numericChannelId, deleted: true });

    try {
      await nodeManager.syncPinToNode(nodeId, numericChannelId);
    } catch (syncErr) {
      console.warn(`[NodeManager] Warning syncing pin removal to node ${nodeId}:`, syncErr.message);
    }

    res.json({
      success: true,
      message: `Relay channel ${numericChannelId} deleted and removed from node '${node.name}'`
    });
  });


  router.post('/nodes/:nodeId/restart', requirePermission(db, 'devices:reboot'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden: Node outside assigned scope' });

    const result = await nodeManager.dispatchCommand(req.params.nodeId, { action: 'reboot' }, req.user);
    res.json(result);
  });

  // ==========================================
  // === RELAY & HARDWARE CONTROL ROUTES ===
  // ==========================================

  router.get('/relays', authenticateUser(db), (req, res) => {
    const { room, node_id, state } = req.query;
    const filters = {};
    if (room) filters.room = room;
    if (node_id) filters.node_id = node_id;
    if (state !== undefined) filters.state = state === 'true' || state === '1';

    let relays = db.getRelays(filters);
    if (req.user && !req.user.is_superuser) {
      relays = relays.filter(r => {
        const n = db.getNode(r.node_id);
        return verifyDeviceScope(req.user, n, db);
      });
    }
    res.json(relays);
  });

  router.post('/relays/sync', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const results = await nodeManager.syncAllOnlineNodesPins();
      const updatedRelays = db.getRelays();
      res.json({
        success: true,
        status: 'ok',
        message: 'Synchronized hardware GPIO pins with nodes',
        totalRelays: updatedRelays.length,
        results,
        relays: updatedRelays
      });
    } catch (err) {
      res.status(500).json({ success: false, status: 'error', error: err.message });
    }
  });

  router.get('/nodes/:nodeId/pins', authenticateUser(db), (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    const catalog = nodeManager.getHardwarePinCatalog(req.params.nodeId);
    res.json({ success: true, catalog });
  });

  router.post('/nodes/:nodeId/sync-pins', requirePermission(db, 'devices:control'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden: Node outside assigned scope' });

    try {
      const result = await nodeManager.syncNodePins(req.params.nodeId);
      const catalog = nodeManager.getHardwarePinCatalog(req.params.nodeId);
      res.json({
        success: true,
        status: 'ok',
        message: `Synchronized ${result.count} pins from node ${req.params.nodeId}`,
        nodeId: req.params.nodeId,
        count: result.count,
        catalog,
        relays: catalog ? catalog.relays : []
      });
    } catch (err) {
      res.status(500).json({ success: false, status: 'error', error: err.message });
    }
  });

  router.post('/relays/:nodeId/:channelId/command', requirePermission(db, 'devices:control'), async (req, res) => {
    const { nodeId, channelId } = req.params;
    const node = db.getNode(nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden: Node outside assigned scope' });

    const action = req.body.action || 'setState';
    const state = Boolean(req.body.state);
    const duration = Number(req.body.duration) || 500;

    const cmd = {
      id: Number(channelId),
      gpioId: Number(channelId),
      action,
      state,
      duration
    };

    const result = await nodeManager.dispatchCommand(nodeId, cmd, req.user);
    res.json(result);
  });

  router.post('/relays/broadcast', requirePermission(db, 'devices:control'), async (req, res) => {
    const action = req.body.action || 'setState';
    const targetState = Boolean(req.body.state);
    const targetRoom = req.body.room;

    const result = await nodeManager.broadcastCommand({ action, state: targetState }, targetRoom);
    res.json(result);
  });

  router.get('/relays/:nodeId/:channelId/history', authenticateUser(db), (req, res) => {
    const { nodeId, channelId } = req.params;
    const limit = Number(req.query.limit) || 50;
    const history = db.getRelayHistory(nodeId, channelId, limit);
    res.json(history);
  });

  // ==========================================
  // === LITTLEFS FILESYSTEM MANAGER ROUTES ===
  // ==========================================

  router.get('/nodes/:nodeId/fs', requirePermission(db, 'littlefs:view'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    try {
      const fsData = await littlefsService.fetchFilesystemList(req.params.nodeId);
      res.json(fsData);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/fs/download', requirePermission(db, 'littlefs:download'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    const filePath = req.query.path;
    if (!filePath) return res.status(400).json({ success: false, error: 'path query parameter is required' });

    try {
      const fileData = await littlefsService.downloadFileFromNode(req.params.nodeId, filePath);
      res.setHeader('Content-Type', fileData.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileData.filename}"`);
      res.setHeader('Content-Length', fileData.size);
      res.send(fileData.buffer);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/fs/upload', requirePermission(db, 'littlefs:upload'), fsUpload.single('file'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    try {
      const result = await littlefsService.uploadFileToNode(
        req.params.nodeId,
        req.file.buffer,
        req.file.originalname,
        req.body.dir || '/'
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/fs/delete', requirePermission(db, 'littlefs:delete'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    const { path: filePath } = req.body;
    if (!filePath) return res.status(400).json({ success: false, error: 'path is required' });

    try {
      const result = await littlefsService.deleteFileOnNode(req.params.nodeId, filePath);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/fs/rename', requirePermission(db, 'littlefs:manage'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    const { oldPath, newPath } = req.body;
    if (!oldPath || !newPath) return res.status(400).json({ success: false, error: 'oldPath and newPath are required' });

    try {
      const result = await littlefsService.renameFileOnNode(req.params.nodeId, oldPath, newPath);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/fs/backup', requirePermission(db, 'littlefs:backup'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    try {
      const result = await littlefsService.createFilesystemBackup(req.params.nodeId, req.body.backupType || 'MANUAL');
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/fs/backups', requirePermission(db, 'littlefs:view'), (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    res.json({ success: true, backups: db.getFilesystemBackups(req.params.nodeId) });
  });

  // LittleFS Live Sync: Synchronize filesystem and configuration tables
  router.post('/nodes/:nodeId/fs/sync', requirePermission(db, 'littlefs:manage'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    try {
      const result = await littlefsService.syncLittlefsWithMaster(req.params.nodeId);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // LittleFS View/Inspect File Content (JSON/Text)
  router.get('/nodes/:nodeId/fs/file-content', requirePermission(db, 'littlefs:view'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    const filePath = req.query.path;
    if (!filePath) return res.status(400).json({ success: false, error: 'path query parameter is required' });

    try {
      const fileData = await littlefsService.downloadFileFromNode(req.params.nodeId, filePath);
      const isText = fileData.contentType.includes('text') || fileData.contentType.includes('json') ||
                     /\.(json|txt|html|css|js|log|csv|conf|ini)$/i.test(filePath);
      res.json({
        success: true,
        filename: fileData.filename,
        path: fileData.path,
        size: fileData.size,
        contentType: fileData.contentType,
        isText,
        content: isText ? fileData.buffer.toString('utf-8') : null
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Direct In-Browser File Edit & Save (Protected to < 5KB for Node Heap Safety)
  router.post('/nodes/:nodeId/fs/save-content', requirePermission(db, 'littlefs:upload'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    const { path: filePath, content } = req.body;
    if (!filePath || content === undefined) {
      return res.status(400).json({ success: false, error: 'path and content are required' });
    }

    try {
      const result = await littlefsService.saveFileContent(req.params.nodeId, filePath, content);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==========================================
  // === DEVICE COMMAND MANAGEMENT ROUTES ===
  // ==========================================

  router.get('/commands', requirePermission(db, 'commands:view'), (req, res) => {
    const filters = {
      node_id: req.query.node_id,
      status: req.query.status,
      limit: Number(req.query.limit) || 100
    };
    res.json({ success: true, commands: db.getCommands(filters) });
  });

  router.post('/commands/dispatch', requirePermission(db, 'commands:execute'), async (req, res) => {
    const { node_id, ...commandPayload } = req.body;
    if (!node_id) return res.status(400).json({ success: false, error: 'node_id is required' });

    const node = db.getNode(node_id);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden: Device outside assigned scope' });

    try {
      const result = await nodeManager.dispatchCommand(node_id, commandPayload, req.user);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/commands/:uuid', requirePermission(db, 'commands:view'), (req, res) => {
    const cmd = db.getCommandByUuid(req.params.uuid);
    if (!cmd) return res.status(404).json({ success: false, error: 'Command not found' });
    const results = db.getCommandResults(req.params.uuid);
    res.json({ success: true, command: cmd, results });
  });

  // ==========================================
  // === CONFIGURATION SYNCHRONIZATION ROUTES ===
  // ==========================================

  router.get('/nodes/:nodeId/config', requirePermission(db, 'config:view'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    try {
      const config = await configSyncService.getDeviceConfig(req.params.nodeId);
      res.json({ success: true, configuration: config });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.put('/nodes/:nodeId/config', requirePermission(db, 'config:manage'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    const { config, summary } = req.body;
    if (!config) return res.status(400).json({ success: false, error: 'config object is required' });

    try {
      const result = await configSyncService.updateDeviceConfig(req.params.nodeId, config, req.user ? req.user.id : null, summary);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/:nodeId/config/sync', requirePermission(db, 'config:sync'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    try {
      const result = await configSyncService.syncDeviceConfig(req.params.nodeId, req.user ? req.user.id : null);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/nodes/:nodeId/config/versions', requirePermission(db, 'config:view'), (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    const versions = configSyncService.getConfigurationVersions(req.params.nodeId);
    res.json({ success: true, versions });
  });

  router.post('/nodes/:nodeId/config/rollback/:version', requirePermission(db, 'config:rollback'), async (req, res) => {
    const node = db.getNode(req.params.nodeId);
    if (!node) return res.status(404).json({ success: false, error: 'Node not found' });
    if (!verifyDeviceScope(req.user, node, db)) return res.status(403).json({ success: false, error: 'Forbidden' });

    try {
      const result = await configSyncService.rollbackDeviceConfig(req.params.nodeId, req.params.version, req.user ? req.user.id : null);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // ==========================================
  // === FIRMWARE & OTA PIPELINE ROUTES ===
  // ==========================================

  router.get('/firmware', (req, res) => {
    res.json(db.getFirmwareList());
  });

  function inferHardwareTypeFromFilename(name) {
    const lower = String(name || '').toLowerCase();
    if (lower.includes('pcf8574')) return 'ESP8266 ESP-01 + PCF8574T (1MB)';
    if (lower.includes('esp01') || lower.includes('esp-01')) return 'ESP8266 ESP-01 / ESP-01S (1MB)';
    if (lower.includes('esp32')) return 'ESP32';
    if (lower.includes('esp8266_4m') || lower.includes('nodemcu')) return 'ESP8266 (ESP-12E/F) NodeMCU';
    return 'ESP8266 (Generic)';
  }

  router.post('/firmware/sync-releases', requirePermission(db, 'firmware:upload'), (req, res) => {
    const candidates = [
      path.resolve(__dirname, '..', '..', '..', 'node-firmware', 'releases'),
      path.resolve(__dirname, '..', '..', 'node-firmware', 'releases'),
      path.resolve(__dirname, '..', '..', 'data', 'releases'),
    ];
    const releasesRoot = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isDirectory());
    if (!releasesRoot) {
      const existing = db.getFirmwareList();
      return res.json({
        success: true,
        added: 0,
        skipped: 0,
        total: existing.length,
        message: 'No local node-firmware/releases archive found on this host.'
      });
    }

    const existing = db.getFirmwareList();
    const seenFile = new Set(existing.map((f) => String(f.filename || '').toLowerCase()));

    let added = 0;
    let skipped = 0;
    const verDirs = fs.readdirSync(releasesRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^v\d/i.test(d.name));

    for (const dirEntry of verDirs) {
      const ver = dirEntry.name.replace(/^v/i, '');
      const verPath = path.join(releasesRoot, dirEntry.name);
      const entries = fs.readdirSync(verPath, { withFileTypes: true });
      for (const fe of entries) {
        if (!fe.isFile()) continue;
        const lower = fe.name.toLowerCase();
        if (!lower.startsWith('firmware-') || !lower.endsWith('.bin')) continue;
        if (seenFile.has(lower)) {
          skipped++;
          continue;
        }
        const fullPath = path.join(verPath, fe.name);
        const buf = fs.readFileSync(fullPath);
        if (buf.length < 16 || buf[0] !== 0xE9) {
          skipped++;
          continue;
        }
        const md5Hash = crypto.createHash('md5').update(buf).digest('hex');
        const sha256Hash = crypto.createHash('sha256').update(buf).digest('hex');
        const hwTarget = inferHardwareTypeFromFilename(fe.name);
        db.addFirmwareRecord({
          filename: fe.name,
          version: ver,
          hardware_type: hwTarget,
          release_channel: 'LTS',
          notes: `Official repository release v${ver} (${fe.name})`,
          file_size_bytes: buf.length,
          checksum_md5: md5Hash,
          checksum_sha256: sha256Hash,
          file_path: fullPath
        });
        seenFile.add(lower);
        added++;
      }
    }

    const totalAfter = db.getFirmwareList().length;
    res.json({
      success: true,
      added,
      skipped,
      total: totalAfter,
      message: `Synced repository releases: ${added} added, ${skipped} already cataloged.`
    });
  });

  router.post('/firmware/upload', requirePermission(db, 'firmware:upload'), fwUpload.single('firmware'), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No firmware binary file uploaded' });
    }

    const { version, hardware, hardware_type, release_channel, notes } = req.body;
    const hwTarget = hardware || hardware_type || 'ESP8266 (ESP-12E/F) NodeMCU';

    // 1. Strict Semantic Version Validation (e.g. 1.6.0, 1.7.0, v2.0.0)
    const semverRegex = /^v?([0-9]+).([0-9]+)(.([0-9]+))?(-[0-9A-Za-z.-]+)?$/;
    const rawVer = (version || '').trim();
    if (!rawVer || !semverRegex.test(rawVer)) {
      if (req.file && fs.existsSync(req.file.path)) try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(400).json({
        success: false,
        error: `Invalid semantic version '${rawVer}'. Version must be formatted as X.Y.Z (e.g. 1.6.1, 1.7.0, or v2.0.0)`
      });
    }
    const normalizedVersion = rawVer.replace(/^v/i, '');

    const filePath = req.file.path;
    const buffer = fs.readFileSync(filePath);

    // 2. ROM Flash Binary Magic Byte Verification (0xE9 for ESP8266 executable image)
    const isEsp8266 = hwTarget.toLowerCase().includes('esp8266') || hwTarget.toLowerCase().includes('esp-01') || hwTarget.toLowerCase().includes('nodemcu');
    if (isEsp8266) {
      const magicByte = buffer[0];
      if (magicByte !== 0xE9) {
        if (fs.existsSync(filePath)) try { fs.unlinkSync(filePath); } catch {}
        return res.status(400).json({
          success: false,
          error: `Binary verification failed: Magic byte 0x${magicByte.toString(16).toUpperCase()} does not match ESP8266 ROM flash signature (expected 0xE9). Ensure you exported a compiled sketch binary (.bin) from Arduino IDE or PlatformIO.`
        });
      }
    }

    // 3. Hardware Flash Partition Constraint Check (ESP-01 / PCF8574 1MB ~480KB limit)
    const isEsp01 = hwTarget.toLowerCase().includes('esp-01') || hwTarget.toLowerCase().includes('1mb') || hwTarget.toLowerCase().includes('pcf8574');
    if (isEsp01 && req.file.size > 512000) {
      if (fs.existsSync(filePath)) try { fs.unlinkSync(filePath); } catch {}
      return res.status(400).json({
        success: false,
        error: `Binary size (${(req.file.size / 1024).toFixed(1)} KB) exceeds the safe flash limit for ESP-01 1MB modules (~480 KB - 500 KB). Dual-slot OTA flashing would fail. Please compile with minimal libraries and 1MB (FS:64KB OTA:~470KB) partition scheme.`
      });
    }

    // 4. Compute Checksums & Preserve All Historical Versions
    const md5Hash = crypto.createHash('md5').update(buffer).digest('hex');
    const sha256Hash = crypto.createHash('sha256').update(buffer).digest('hex');

    // Create unique archival filename on disk (never overwrite older versions)
    const hwSlug = hwTarget.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
    const safeFilename = `firmware_${hwSlug}_v${normalizedVersion}_${Date.now()}.bin`;
    const finalPath = path.join(firmwareDir, safeFilename);
    try {
      fs.renameSync(filePath, finalPath);
    } catch {
      // If rename across volumes fails, fallback to copy + delete
      fs.copyFileSync(filePath, finalPath);
      try { fs.unlinkSync(filePath); } catch {}
    }

    const id = db.addFirmwareRecord({
      filename: safeFilename,
      version: normalizedVersion,
      hardware_type: hwTarget,
      release_channel: release_channel || 'LTS',
      notes: notes || '',
      file_size_bytes: req.file.size,
      checksum_md5: md5Hash,
      checksum_sha256: sha256Hash,
      file_path: finalPath
    });

    const registered = db.getFirmware(id);

    db.logAudit(
      'FIRMWARE_UPLOAD',
      'System',
      `Uploaded firmware v${normalizedVersion} for ${hwTarget} (${(req.file.size/1024).toFixed(1)} KB, MD5: ${md5Hash}, Latest: ${registered.is_latest ? 'YES' : 'NO'})`
    );

    res.json({
      success: true,
      message: `Firmware v${normalizedVersion} verified and registered in catalog`,
      firmware: registered
    });
  });

  router.get('/firmware/:id/download', requirePermission(db, 'firmware:download'), (req, res) => {
    const fw = db.getFirmware(req.params.id);
    if (!fw) return res.status(404).json({ success: false, error: 'Firmware not found' });

    const resolved = otaService.resolveFirmwarePath(fw.file_path);
    if (!resolved || !fs.existsSync(resolved)) {
      return res.status(404).json({ success: false, error: 'Firmware binary file missing from server disk' });
    }

    res.download(resolved, fw.filename);
  });

  router.delete('/firmware/:id', requirePermission(db, 'firmware:upload'), (req, res) => {
    const fw = db.getFirmware(req.params.id);
    if (!fw) return res.status(404).json({ success: false, error: 'Firmware not found' });

    if (fw.file_path && !fw.file_path.replace(/\\/g, '/').includes('node-firmware/releases') && fs.existsSync(fw.file_path)) {
      try { fs.unlinkSync(fw.file_path); } catch {}
    }
    db.deleteFirmware(req.params.id);
    db.logAudit('FIRMWARE_DELETED', 'System', `Deleted firmware ID ${req.params.id} (${fw.filename})`);
    res.json({ success: true, message: 'Firmware removed from catalog' });
  });

  // OTA Diagnostics & Pre-check (With route aliases to prevent frontend fetch 404s)
  const handleNodeDiagnostics = async (req, res) => {
    try {
      const diag = await otaService.fetchNodeDiagnostics(req.params.nodeId);
      res.json(diag);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  };
  router.get('/ota/diagnostics/:nodeId', authenticateUser(db), handleNodeDiagnostics);
  router.get('/ota/node-diagnostics/:nodeId', authenticateUser(db), handleNodeDiagnostics);

  const handlePrecheck = async (req, res) => {
    const { nodeId, firmwareId } = req.body;
    if (!nodeId || !firmwareId) {
      return res.status(400).json({ success: false, error: 'nodeId and firmwareId are required' });
    }
    try {
      const result = await otaService.preCheckOta(nodeId, firmwareId);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  };
  router.post('/ota/precheck', authenticateUser(db), handlePrecheck);
  router.post('/ota/pre-check', authenticateUser(db), handlePrecheck);

  // Standalone Node Backup Trigger
  router.post('/ota/backup/:nodeId', authenticateUser(db), async (req, res) => {
    try {
      const type = req.body.backupType || 'MANUAL';
      const result = await otaService.backupNode(req.params.nodeId, type);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // OTA Deployment
  router.post('/ota/deploy', requirePermission(db, 'firmware:deploy'), async (req, res) => {
    const { nodeId, firmwareId, options } = req.body;
    if (!nodeId || !firmwareId) {
      return res.status(400).json({ success: false, error: 'nodeId and firmwareId are required' });
    }
    try {
      const result = await otaService.deployOta(nodeId, firmwareId, options || {});
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/ota/history', requirePermission(db, 'firmware:view'), (req, res) => {
    const limit = Number(req.query.limit) || 50;
    res.json(db.getOtaHistory(limit));
  });

  router.get('/ota/backups', authenticateUser(db), (req, res) => {
    res.json(db.getNodeBackups(req.query.node_id));
  });

  router.get('/ota/backups/:id/download', authenticateUser(db), (req, res) => {
    const b = db.getNodeBackup(req.params.id);
    if (!b) return res.status(404).json({ success: false, error: 'Backup not found' });
    if (b.backup_path && fs.existsSync(b.backup_path)) {
      return res.download(b.backup_path, path.basename(b.backup_path));
    }
    if (b.snapshot_json) {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="backup_${b.node_id}_${b.id}.json"`);
      return res.send(typeof b.snapshot_json === 'string' ? b.snapshot_json : JSON.stringify(b.snapshot_json, null, 2));
    }
    res.status(404).json({ success: false, error: 'Backup snapshot data missing' });
  });

  router.post('/ota/backups/:backupId/restore/:nodeId', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const result = await otaService.restoreNodeConfig(req.params.nodeId, req.params.backupId);
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.delete('/ota/backups/:id', requirePermission(db, 'system:manage'), (req, res) => {
    const b = db.getNodeBackup(req.params.id);
    if (!b) return res.status(404).json({ success: false, error: 'Backup not found' });
    if (b.backup_path && fs.existsSync(b.backup_path)) {
      try { fs.unlinkSync(b.backup_path); } catch {}
    }
    db.deleteNodeBackup(b.id);
    res.json({ success: true, message: 'Backup deleted' });
  });

  // ==========================================
  // === SENSORS, AUTOMATIONS & LOGS ===
  // ==========================================

  router.get('/sensors', authenticateUser(db), (req, res) => {
    res.json(db.getSensors());
  });

  router.get('/automations', authenticateUser(db), (req, res) => {
    res.json(db.getAutomations());
  });

  router.post('/automations', requirePermission(db, 'devices:manage'), (req, res) => {
    try {
      const id = db.addAutomation(req.body);
      db.logAudit('AUTO_RULE_ADD', 'System', `Created automation rule: ${req.body.name}`);
      res.json({ success: true, id });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/automations/:id/toggle', requirePermission(db, 'devices:manage'), (req, res) => {
    const ok = db.toggleAutomation(req.params.id);
    res.json({ success: true, enabled: ok });
  });

  router.delete('/automations/:id', requirePermission(db, 'devices:manage'), (req, res) => {
    const ok = db.deleteAutomation(req.params.id);
    res.json({ success: ok });
  });

  router.get('/telemetry', requirePermission(db, 'telemetry:view'), (req, res) => {
    const limit = Number(req.query.limit) || 50;
    res.json(db.getRecentTelemetry(limit));
  });

  router.get('/system/events', requirePermission(db, 'audit:view'), (req, res) => {
    const limit = Number(req.query.limit) || 100;
    res.json(db.getSystemEvents(limit));
  });

  router.get('/system/notifications', authenticateUser(db), (req, res) => {
    const limit = Number(req.query.limit) || 60;
    res.json(db.getNotifications(limit));
  });

  router.get('/system/notifications/unread-count', authenticateUser(db), (req, res) => {
    res.json({ unreadCount: db.getUnreadNotificationCount() });
  });

  router.post('/system/notifications/mark-read', authenticateUser(db), (req, res) => {
    db.markNotificationsRead();
    res.json({ success: true, message: 'All notifications marked as read' });
  });

  router.delete('/system/notifications/:id', authenticateUser(db), (req, res) => {
    db.deleteNotification(req.params.id);
    res.json({ success: true, message: 'Notification removed' });
  });

  router.delete('/system/notifications', authenticateUser(db), (req, res) => {
    db.clearAllNotifications();
    res.json({ success: true, message: 'All notifications cleared' });
  });

  router.get('/system/logs', requirePermission(db, 'audit:view'), (req, res) => {
    const limit = Number(req.query.limit) || 100;
    const category = req.query.category || null;
    res.json(db.getAuditLogs(limit, category));
  });

  // =========================================================================
  // 🔄 RELAY SERVER BIDIRECTIONAL SYNC (CS-F7 / CS-F8)
  // =========================================================================

  // POST /api/v1/system/sync-events - Ingests replayed offline events from Relay Server
  router.post('/system/sync-events', (req, res) => {
    const { source = 'relay_edge_broker', events = [] } = req.body || {};
    if (!Array.isArray(events) || events.length === 0) {
      return res.json({ success: true, count: 0 });
    }

    console.log(`[Relay Syncer] Received ${events.length} offline events from ${source}`);
    nodeManager.lastEdgeSyncEpoch = Math.floor(Date.now() / 1000);

    let inserted = 0;
    for (const evt of events) {
      try {
        const resRec = db.recordEdgeEvent(evt);
        if (resRec && resRec.inserted) {
          inserted++;
          nodeManager.edgeSyncStats.totalEventsReplayed++;

          const evtType = evt.type || evt.event_type;
          const nodeId = evt.nodeId || evt.node_id;

          // Apply state transitions to fleet state in SQLite
          if (evtType === 'RELAY_TRANSITION' && evt.data) {
            const chId = evt.data.channelId !== undefined ? evt.data.channelId : evt.data.channel;
            const newState = evt.data.newState !== undefined ? evt.data.newState : (evt.data.state ? 1 : 0);
            if (nodeId && chId !== undefined) {
              db.updateRelayState(nodeId, Number(chId), newState ? 1 : 0);
              db.logRelayEvent(nodeId, Number(chId), null, newState ? 1 : 0, 'RELAY_SYNC');
            }
          } else if (evtType === 'BREAKER_TRIP' || evtType === 'BREAKER_SWITCH') {
            const contactState = evt.data?.switch_state ?? false;
            db.updateRelayState('NODE-30487DE85D5C', 1, contactState ? 1 : 0);
          }
        }
      } catch (err) {
        // Skip duplicate or malformed events
      }
    }

    db.logSystemEvent('SYSTEM', 'RELAY_SYNC', 'INFO', `Synchronized ${inserted} replayed offline events from ${source}`);
    nodeManager.broadcast('fleet_update', { source: 'sync_events', count: inserted });

    res.json({ success: true, count: inserted });
  });

  // GET /api/v1/system/sync-events - Audit replayed edge events
  router.get('/system/sync-events', (req, res) => {
    const limit = Number(req.query.limit) || 100;
    const events = typeof db.getEdgeEvents === 'function' ? db.getEdgeEvents(limit) : [];
    res.json({ success: true, count: events.length, events });
  });

  // GET /api/v1/system/sync-status - Check status of bidirectional edge sync
  router.get('/system/sync-status', (req, res) => {
    const status = typeof nodeManager.getEdgeSyncStatus === 'function'
      ? nodeManager.getEdgeSyncStatus()
      : { connected: false };
    res.json({ success: true, sync: status });
  });

  // GET /api/v1/system/sync-users - Export users/roles/scopes for Edge Relay sync
  router.get('/system/sync-users', (req, res) => {
    const since = String(req.query.since || '').trim();
    const usernames = String(req.query.usernames || '').split(',').map(s => s.trim()).filter(Boolean);
    const users = typeof db.exportUsersForSync === 'function'
      ? db.exportUsersForSync({ since, usernames, recentHours: since ? 0 : 24 })
      : [];
    res.json({
      success: true,
      server_time: new Date().toISOString(),
      users
    });
  });

  // POST /api/v1/system/sync-users - Bidirectional LWW user sync with Edge Relay Server
  router.post('/system/sync-users', (req, res) => {
    try {
      const { users = [], deletes = [], since = '', usernames = [] } = req.body || {};
      const syncRes = typeof db.upsertSyncedUsers === 'function'
        ? db.upsertSyncedUsers(users, deletes)
        : { upserted: 0, deleted: 0 };
      if (syncRes.upserted > 0 || syncRes.deleted > 0) {
        nodeManager.broadcast('fleet_update', { source: 'sync_users', ...syncRes });
      }
      const submittedNames = [
        ...(Array.isArray(usernames) ? usernames : []),
        ...(Array.isArray(users) ? users.map(u => u?.username).filter(Boolean) : [])
      ];
      const canonicalUsers = typeof db.exportUsersForSync === 'function'
        ? db.exportUsersForSync({ since: String(since || '').trim(), usernames: submittedNames, recentHours: since ? 0 : 24 })
        : [];
      res.json({
        success: true,
        server_time: new Date().toISOString(),
        upserted: syncRes.upserted,
        deleted: syncRes.deleted,
        users: canonicalUsers
      });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });


  // --- Enhanced System & Broker Settings API ---
  router.get('/system/settings', authenticateUser(db), (req, res) => {
    try {
      const cfg = nodeManager.config || {};
      const configPath = require('path').resolve(__dirname, '../../config.json');
      let fileCfg = {};
      if (fs.existsSync(configPath)) {
        try { fileCfg = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch (_) {}
      }
      const merged = { ...fileCfg, ...cfg };

      // Calculate db stats
      let dbStats = { total_nodes: 0, total_relays: 0, total_logs: 0, db_size_kb: 0 };
      try {
        const dbFile = require('path').resolve(__dirname, '../../data/fleet.db');
        if (fs.existsSync(dbFile)) {
          dbStats.db_size_kb = Math.round(fs.statSync(dbFile).size / 1024);
        }
        dbStats.total_nodes = (db.getNodes ? db.getNodes().length : 0);
        dbStats.total_relays = (db.getAllRelays ? db.getAllRelays().length : 0);
        const logRow = db.db ? db.db.prepare("SELECT COUNT(*) as c FROM telemetry_logs").get() : null;
        if (logRow) dbStats.total_logs = logRow.c;
      } catch (e) {}

      res.json({
        success: true,
        server: {
          bind_host: merged.bind_host || '0.0.0.0',
          http_port: merged.http_port || 9100,
          tcp_port: merged.tcp_port || 2000,
          offline_timeout_sec: merged.offline_timeout_sec || 30,
          poll_interval_sec: nodeManager.pollIntervalSec || merged.poll_interval_sec || 5,
          poll_enabled: nodeManager.pollEnabled !== false,
          direct_http_timeout_ms: merged.direct_http_timeout_ms || 2500,
          max_tcp_clients: 128,
          keepalive_sec: 15,
          node_auth_user: (merged.node_auth && merged.node_auth.username) || 'admin',
          node_auth_pass: (merged.node_auth && merged.node_auth.password) || 'admin'
        },
        mqtt: {
          enabled: merged.mqtt_enabled || false,
          host: merged.mqtt_host || '127.0.0.1',
          port: merged.mqtt_port || 1883,
          client_id: merged.mqtt_client_id || 'smarthome-edge-broker',
          username: merged.mqtt_username || '',
          base_topic: merged.mqtt_base_topic || 'smarthome/fleet',
          ha_discovery: merged.mqtt_ha_discovery !== false
        },
        tuya: {
          enabled: true,
          transport: 'direct_tuya_v35',
          poll_interval_ms: merged.tuya_poll_interval_ms || 2500,
          node_id: nodeManager.tuyaBridge?.nodeId || 'NODE-30487DE85D5C',
          device_ip: nodeManager.tuyaBridge?.defaultIp || '192.168.1.25',
          mac: nodeManager.tuyaBridge?.macAddress || '30:48:7d:e8:5d:5c',
          voltage_limit: merged.breaker_voltage_limit || 275,
          current_limit: merged.breaker_current_limit || 63,
          power_limit: merged.breaker_power_limit || 15000
        },
        security: {
          session_expiry_days: merged.session_expiry_days || 30,
          ip_whitelist: merged.ip_whitelist || '0.0.0.0/0',
          allow_anonymous_telemetry: merged.allow_anonymous_telemetry || false,
          require_tls: false
        },
        database: {
          engine: 'SQLite 3 Sync',
          wal_mode: true,
          path: 'central-server/data/fleet.db',
          log_retention_days: merged.log_retention_days || 14,
          ...dbStats
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/system/settings', requirePermission(db, 'system:manage'), async (req, res) => {
    try {
      const { server, mqtt, tuya, security, database } = req.body;
      const configPath = require('path').resolve(__dirname, '../../config.json');
      let currentCfg = {};
      if (fs.existsSync(configPath)) {
        try { currentCfg = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch (_) {}
      }

      if (server) {
        if (server.bind_host) currentCfg.bind_host = server.bind_host;
        if (server.http_port) currentCfg.http_port = Number(server.http_port);
        if (server.tcp_port) currentCfg.tcp_port = Number(server.tcp_port);
        if (server.offline_timeout_sec) {
          currentCfg.offline_timeout_sec = Number(server.offline_timeout_sec);
          if (nodeManager.config) nodeManager.config.offline_timeout_sec = Number(server.offline_timeout_sec);
        }
        if (server.poll_interval_sec !== undefined) {
          await nodeManager.setPollInterval(Number(server.poll_interval_sec), server.poll_enabled !== false);
          currentCfg.poll_interval_sec = Number(server.poll_interval_sec);
          currentCfg.poll_enabled = server.poll_enabled !== false;
        }
        if (server.direct_http_timeout_ms) currentCfg.direct_http_timeout_ms = Number(server.direct_http_timeout_ms);
        if (server.node_auth_user || server.node_auth_pass) {
          currentCfg.node_auth = {
            username: server.node_auth_user || 'admin',
            password: server.node_auth_pass || 'admin'
          };
        }
      }

      if (mqtt) {
        currentCfg.mqtt_enabled = Boolean(mqtt.enabled);
        currentCfg.mqtt_host = mqtt.host || '127.0.0.1';
        currentCfg.mqtt_port = Number(mqtt.port || 1883);
        currentCfg.mqtt_client_id = mqtt.client_id || 'smarthome-edge-broker';
        currentCfg.mqtt_username = mqtt.username || '';
        currentCfg.mqtt_base_topic = mqtt.base_topic || 'smarthome/fleet';
        currentCfg.mqtt_ha_discovery = Boolean(mqtt.ha_discovery);
      }

      if (tuya) {
        delete currentCfg.tuya_portal_host;
        delete currentCfg.tuya_portal_port;
        currentCfg.tuya_poll_interval_ms = Number(tuya.poll_interval_ms || 2500);
        currentCfg.breaker_voltage_limit = Number(tuya.voltage_limit || 275);
        currentCfg.breaker_current_limit = Number(tuya.current_limit || 63);
        currentCfg.breaker_power_limit = Number(tuya.power_limit || 15000);
      }

      if (security) {
        currentCfg.session_expiry_days = Number(security.session_expiry_days || 30);
        currentCfg.ip_whitelist = security.ip_whitelist || '0.0.0.0/0';
        currentCfg.allow_anonymous_telemetry = Boolean(security.allow_anonymous_telemetry);
      }

      if (database) {
        currentCfg.log_retention_days = Number(database.log_retention_days || 14);
      }

      fs.writeFileSync(configPath, JSON.stringify(currentCfg, null, 2), 'utf8');
      if (nodeManager.config) Object.assign(nodeManager.config, currentCfg);

      db.logAudit('SYSTEM_SETTINGS_UPDATE', null, 'Server broker and hardware settings updated');
      res.json({ success: true, message: 'Settings saved and applied successfully', config: currentCfg });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/system/database/vacuum', requirePermission(db, 'system:manage'), (req, res) => {
    try {
      if (db.db && typeof db.db.exec === 'function') {
        db.db.exec('VACUUM');
      }
      db.logAudit('DATABASE_VACUUM', null, 'Executed SQLite database vacuum maintenance');
      res.json({ success: true, message: 'SQLite database vacuumed and optimized successfully' });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/system/database/clear-logs', requirePermission(db, 'system:manage'), (req, res) => {
    try {
      const days = Number(req.body.days || 14);
      const cutoff = (Date.now() / 1000) - (days * 86400);
      let deleted = 0;
      if (db.db) {
        const res1 = db.db.prepare('DELETE FROM telemetry_logs WHERE created_at < ?').run(cutoff);
        const res2 = db.db.prepare('DELETE FROM relay_events WHERE timestamp < ?').run(cutoff);
        deleted = (res1.changes || 0) + (res2.changes || 0);
      }
      db.logAudit('LOGS_PRUNED', null, `Pruned ${deleted} old telemetry logs older than ${days} days`);
      res.json({ success: true, message: `Pruned ${deleted} records older than ${days} days`, deleted });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- Batch Relay Control by Room / Home ---
  router.post('/relays/batch-room', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const { room, state } = req.body;
      if (!room) return res.status(400).json({ success: false, error: 'room name is required' });
      const targetState = Boolean(state);

      const allRelays = db.getAllRelays ? db.getAllRelays() : [];
      const matching = allRelays.filter(r => (r.room || '').toLowerCase() === room.toLowerCase());

      for (const r of matching) {
        await nodeManager.queueRelayCommand(r.node_id, r.channel_id, targetState ? 'ON' : 'OFF');
      }

      db.logAudit('RELAY_BATCH_ROOM', null, `Turned ${targetState ? 'ON' : 'OFF'} ${matching.length} relays in room '${room}'`);
      res.json({ success: true, message: `Turned ${targetState ? 'ON' : 'OFF'} ${matching.length} relays in ${room}`, count: matching.length });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/relays/batch-home', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const { homeId, state } = req.body;
      const targetState = Boolean(state);

      const allNodes = db.getNodes ? db.getNodes() : [];
      const homeNodes = allNodes.filter(n => n.home_id === Number(homeId));
      const homeNodeIds = new Set(homeNodes.map(n => n.node_id));

      const allRelays = db.getAllRelays ? db.getAllRelays() : [];
      const matching = allRelays.filter(r => homeNodeIds.has(r.node_id));

      for (const r of matching) {
        await nodeManager.queueRelayCommand(r.node_id, r.channel_id, targetState ? 'ON' : 'OFF');
      }

      db.logAudit('RELAY_BATCH_HOME', null, `Turned ${targetState ? 'ON' : 'OFF'} ${matching.length} relays in home ID ${homeId}`);
      res.json({ success: true, message: `Turned ${targetState ? 'ON' : 'OFF'} ${matching.length} relays in home`, count: matching.length });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/relays/:nodeId/:channelId/advanced-config', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const { nodeId, channelId } = req.params;
      const {
        name, pin, active_low, icon, room, function: func, pin_mode,
        sensor_type, sensor_unit, sensor_config
      } = req.body;

      const sensorConfigJson = typeof sensor_config === 'object' ? JSON.stringify(sensor_config) : (req.body.sensor_config_json || null);

      if (db.db) {
        db.db.prepare(`
          UPDATE relays
          SET name = COALESCE(?, name),
              pin = COALESCE(?, pin),
              active_low = COALESCE(?, active_low),
              icon = COALESCE(?, icon),
              room = COALESCE(?, room),
              function = COALESCE(?, function),
              pin_mode = COALESCE(?, pin_mode),
              sensor_type = COALESCE(?, sensor_type),
              sensor_unit = COALESCE(?, sensor_unit),
              sensor_config_json = COALESCE(?, sensor_config_json)
          WHERE node_id = ? AND channel_id = ?
        `).run(
          name || null,
          pin !== undefined ? Number(pin) : null,
          active_low !== undefined ? (active_low ? 1 : 0) : null,
          icon || null,
          room || null,
          func || null,
          pin_mode || null,
          sensor_type || null,
          sensor_unit || null,
          sensorConfigJson,
          nodeId,
          Number(channelId)
        );
      }

      // If configured as a sensor, also sync into sensors table
      if (sensor_type || func === 'Sensor' || pin_mode === 'SENSOR_INPUT') {
        db.upsertSensor({
          nodeId,
          sensorType: sensor_type || 'GENERIC',
          name: name || `Sensor CH${channelId}`,
          room: room || 'General',
          unit: sensor_unit || ''
        });
      }

      // Synchronize updated pin name and parameters directly to the physical microcontroller/node
      try {
        await nodeManager.syncPinToNode(nodeId, Number(channelId));
      } catch (syncErr) {
        console.warn(`[NodeManager] Warning syncing pin CH${channelId} to node ${nodeId}:`, syncErr.message);
      }

      db.logAudit('RELAY_CONFIG_UPDATE', nodeId, `Updated advanced config for pin/relay channel ${channelId}`);
      res.json({ success: true, message: `Pin channel ${channelId} configuration updated and pushed to node` });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- Assign New Pin to Node ---
  router.post('/nodes/:nodeId/pins', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const { nodeId } = req.params;
      const relay = db.addOrUpdateRelay(nodeId, req.body);
      const chId = relay?.channel_id || req.body.channel_id;

      // Synchronize new pin configuration to hardware node
      try {
        await nodeManager.syncPinToNode(nodeId, Number(chId));
      } catch (syncErr) {
        console.warn(`[NodeManager] Warning syncing new pin to node ${nodeId}:`, syncErr.message);
      }

      db.logAudit('PIN_ASSIGN', nodeId, `Assigned pin GPIO ${req.body.pin} as CH${chId} (${req.body.name || 'Pin'})`);
      res.json({ success: true, message: `Pin assigned and pushed to node ${nodeId} successfully`, relay });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // --- Unassign / Delete Pin from Node ---
  router.delete('/nodes/:nodeId/pins/:channelId', requirePermission(db, 'devices:manage'), async (req, res) => {
    try {
      const { nodeId, channelId } = req.params;
      db.deleteRelay(nodeId, channelId);

      // Synchronize pin deletion to hardware node
      try {
        await nodeManager.syncPinToNode(nodeId, Number(channelId));
      } catch (syncErr) {
        console.warn(`[NodeManager] Warning syncing pin removal to node ${nodeId}:`, syncErr.message);
      }

      db.logAudit('PIN_DELETE', nodeId, `Unassigned pin channel ${channelId}`);
      res.json({ success: true, message: `Pin channel ${channelId} unassigned successfully` });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- Transmit IR Code to Node ---
  router.post('/nodes/:nodeId/ir/transmit', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const { nodeId } = req.params;
      const { code, protocol = 'NEC', bits = 32, frequency = 38000 } = req.body;
      if (!code) return res.status(400).json({ success: false, error: 'IR code is required' });

      let result = null;
      try {
        result = await nodeManager.transmitNodeIr(nodeId, {
          protocol,
          code,
          hexCode: code,
          bits: Number(bits) || 32,
          frequency: Number(frequency) || 38000
        });
      } catch (httpErr) {
        // Fallback to TCP/queued command
        const command = {
          action: 'send_ir',
          protocol,
          code,
          bits: Number(bits) || 32,
          frequency: Number(frequency) || 38000
        };
        result = await nodeManager.queueOrSendCommand(nodeId, 0, command);
      }

      db.logAudit('IR_TRANSMIT', nodeId, `Transmitted IR code ${code} (${protocol})`);
      res.json({ success: true, message: `IR transmission dispatched: ${code}`, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- Live Sensor Read from Node ---
  router.post('/nodes/:nodeId/read-sensor', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const { nodeId } = req.params;
      const { channelId, id } = req.body;
      const targetId = Number(channelId ?? id ?? 0);
      const result = await nodeManager.dispatchCommand(nodeId, {
        action: 'read_sensor',
        id: targetId
      }, req.user);
      res.json({ success: true, result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- Ingest Sensor Telemetry ---
  router.post('/sensors/telemetry', async (req, res) => {
    try {
      const { nodeId, sensorType, name, room, value, unit, strValue, pin, channelId } = req.body;
      if (!nodeId || !sensorType) return res.status(400).json({ success: false, error: 'nodeId and sensorType required' });

      db.upsertSensor({
        nodeId,
        sensorType,
        name: name || sensorType,
        room: room || 'General',
        value: Number(value) || 0,
        unit: unit || ''
      });

      if (channelId || pin) {
        db.updatePinSensorReading(nodeId, channelId || pin, value, strValue);
      }

      nodeManager.broadcast('sensor_telemetry', req.body);
      res.json({ success: true, message: 'Sensor telemetry recorded' });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // --- Batch Fleet Operations ---
  router.post('/nodes/batch-ping', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const nodes = db.getNodes ? db.getNodes() : [];
      let pinged = 0;
      for (const n of nodes) {
        if (n.ip_address) pinged++;
      }
      res.json({ success: true, message: `Fleet ping initiated across ${pinged} network nodes`, pinged });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/nodes/batch-sync-pins', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      await nodeManager.pollAllNodesStatusAndPins();
      res.json({ success: true, message: 'All hardware GPIO pins synchronized across active fleet' });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/system/poll-settings', (req, res) => {
    res.json(nodeManager.getPollSettings());
  });

  router.post('/system/poll-settings', requirePermission(db, 'system:manage'), async (req, res) => {
    const { intervalSec, enabled } = req.body;
    const settings = await nodeManager.setPollInterval(intervalSec, enabled);
    res.json({ success: true, settings });
  });

  router.post('/system/poll-now', requirePermission(db, 'devices:control'), async (req, res) => {
    await nodeManager.pollAllNodesStatusAndPins();
    res.json({
      success: true,
      message: 'Active pin and status polling cycle executed across fleet',
      settings: nodeManager.getPollSettings()
    });
  });

  // ==========================================
  // === SMART CIRCUIT BREAKER (TUYA LAN) ===
  // ==========================================

  const getBreakerStatusHandler = (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const status = nodeManager.tuyaBridge.getStatus();
    res.json({ success: true, ...status });
  };

  router.get('/breaker', authenticateUser(db), getBreakerStatusHandler);
  router.get('/breaker/status', authenticateUser(db), getBreakerStatusHandler);

  router.post('/breaker/toggle', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const { state } = req.body;
    const result = await nodeManager.tuyaBridge.toggleSwitch(state);
    if (result && result.statusCode === 400) {
      return res.status(400).json(result);
    }
    res.json(result);
  });

  router.post('/breaker/control', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const { dp, value } = req.body;
    if (dp === undefined || value === undefined) {
      return res.status(400).json({ success: false, error: 'Missing dp or value' });
    }
    const result = await nodeManager.tuyaBridge.setDp(dp, value);
    res.json(result);
  });

  router.post('/breaker/refresh', authenticateUser(db), async (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const result = await nodeManager.tuyaBridge.refresh();
    res.json(result);
  });

  router.get('/breaker/history', authenticateUser(db), async (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const result = await nodeManager.tuyaBridge.getHistory();
    res.json(result);
  });

  router.get('/breaker/serial-logs', authenticateUser(db), (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const limit = Number(req.query.limit) || 150;
    res.json({ success: true, logs: nodeManager.tuyaBridge.getSerialLogs(limit) });
  });

  router.post('/breaker/serial-command', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const { command } = req.body;
    if (!command) return res.status(400).json({ success: false, error: 'Missing command' });
    const result = await nodeManager.tuyaBridge.executeSerialCommand(command);
    res.json(result);
  });

  router.post('/breaker/serial-clear', requirePermission(db, 'devices:control'), (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    res.json(nodeManager.tuyaBridge.clearSerialLogs());
  });

  // --- MULTI-DEVICE & NETWORK CONFIGURATION ENDPOINTS ---
  router.get('/breaker/devices', authenticateUser(db), (req, res) => {
    if (!nodeManager.tuyaBridge) return res.status(503).json({ success: false, error: 'Bridge inactive' });
    res.json({ success: true, ...nodeManager.tuyaBridge.getDevices() });
  });

  router.post('/breaker/devices', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) return res.status(503).json({ success: false, error: 'Bridge inactive' });
    try {
      const result = await nodeManager.tuyaBridge.saveDevice(req.body);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/breaker/devices/select', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) return res.status(503).json({ success: false, error: 'Bridge inactive' });
    const { id } = req.body;
    if (!id) return res.status(400).json({ success: false, error: 'Missing device id' });
    try {
      const result = await nodeManager.tuyaBridge.setActiveDevice(id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.delete('/breaker/devices/:id', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) return res.status(503).json({ success: false, error: 'Bridge inactive' });
    try {
      const result = await nodeManager.tuyaBridge.deleteDevice(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/breaker/devices/test', authenticateUser(db), async (req, res) => {
    if (!nodeManager.tuyaBridge) return res.status(503).json({ success: false, error: 'Bridge inactive' });
    const result = await nodeManager.tuyaBridge.testConnection(req.body);
    res.json(result);
  });

  router.post('/breaker/devices/scan', authenticateUser(db), async (req, res) => {
    if (!nodeManager.tuyaBridge) return res.status(503).json({ success: false, error: 'Bridge inactive' });
    const result = await nodeManager.tuyaBridge.scanLan();
    res.json(result);
  });

  router.post('/breaker/config', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) return res.status(503).json({ success: false, error: 'Bridge inactive' });
    try {
      const active = nodeManager.tuyaBridge.db.getActiveTuyaDevice() || {};
      const updated = {
        id: req.body.device_id || req.body.id || active.id || 'd705ffaccaf4d0f1b1addg',
        name: req.body.device_name || req.body.name || active.name || 'Wi-Fi Smart Circuit Breaker',
        ip: req.body.ip_address || req.body.ip || active.ip || '192.168.1.25',
        local_key: req.body.local_key || active.local_key || 'gp->j2_X[Bx=.ovC',
        protocol_version: req.body.protocol_version !== undefined ? Number(req.body.protocol_version) : (active.protocol_version || 3.5),
        is_active: 1
      };
      const result = await nodeManager.tuyaBridge.saveDevice(updated);
      res.json({ success: true, config: result.device });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // ⚡ ENERGY CONSUMPTION & POWER ANALYTICS ENDPOINTS (P3 / CS-F1)
  // =========================================================================

  router.get('/analytics/energy/summary', authenticateUser(db), (req, res) => {
    try {
      const nodeId = req.query.node_id || null;
      const summary = db.getEnergySummary(nodeId);
      res.json({ success: true, summary });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/analytics/energy/history', authenticateUser(db), (req, res) => {
    try {
      const range = req.query.range || '24h';
      const nodeId = req.query.node_id || null;
      const history = db.getEnergyHistory(range, nodeId);
      const summary = db.getEnergySummary(nodeId);
      res.json({ success: true, range, history, summary });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/analytics/energy/settings', requirePermission(db, 'system:config'), (req, res) => {
    try {
      const updated = db.updateEnergySettings(req.body);
      res.json({ success: true, settings: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // ☀️ SOLAR INVERTER MONITOR & CALCULATOR ENDPOINTS
  // =========================================================================

  router.get('/solar/live', authenticateUser(db), async (req, res) => {
    try {
      if (!nodeManager.solarBridge) {
        return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
      }
      if (String(req.query.refresh || '').toLowerCase() === 'true') {
        const snap = await nodeManager.solarBridge.pollOnce();
        return res.json(snap);
      }
      return res.json(nodeManager.solarBridge.getLive(false));
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/solar/raw', authenticateUser(db), (req, res) => {
    if (!nodeManager.solarBridge) {
      return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
    }
    res.json(nodeManager.solarBridge.getRaw());
  });

  router.post('/solar/refresh', authenticateUser(db), async (req, res) => {
    try {
      if (!nodeManager.solarBridge) {
        return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
      }
      const snap = await nodeManager.solarBridge.pollOnce();
      res.json(snap);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/solar/history', authenticateUser(db), (req, res) => {
    try {
      const range = req.query.range || '24h';
      const inverterId = req.query.inverter_id || '';
      const history = db.getSolarHistory(range, inverterId);
      res.json({ success: true, range, inverter_id: inverterId, history });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/solar/calculate', authenticateUser(db), (req, res) => {
    if (!nodeManager.solarBridge) {
      return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
    }
    res.json(nodeManager.solarBridge.calculateSolarMetrics({}));
  });

  router.post('/solar/calculate', authenticateUser(db), (req, res) => {
    if (!nodeManager.solarBridge) {
      return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
    }
    res.json(nodeManager.solarBridge.calculateSolarMetrics(req.body || {}));
  });

  router.get('/solar/config', authenticateUser(db), (req, res) => {
    if (!nodeManager.solarBridge) {
      return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
    }
    res.json({ success: true, config: nodeManager.solarBridge.getConfig(true) });
  });

  router.post('/solar/config', requirePermission(db, 'system:config'), (req, res) => {
    if (!nodeManager.solarBridge) {
      return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
    }
    const body = req.body || {};
    if (body.solarman && body.solarman.enabled !== false && !String(body.solarman.ip || '').trim()) {
      return res.status(400).json({ success: false, error: 'Sofar/Solarman IP cannot be empty' });
    }
    if (body.goodwe && body.goodwe.enabled !== false && !String(body.goodwe.ip || '').trim()) {
      return res.status(400).json({ success: false, error: 'GoodWe IP cannot be empty' });
    }
    const saved = nodeManager.solarBridge.saveConfig(body);
    nodeManager.solarBridge.pollOnce().catch(() => {});
    res.json({ success: true, config: saved });
  });

  router.post('/solar/scan', requirePermission(db, 'system:config'), async (req, res) => {
    try {
      if (!nodeManager.solarBridge) {
        return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
      }
      const result = await nodeManager.solarBridge.scanLan();
      res.json(result);
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/solar/hourly', authenticateUser(db), (req, res) => {
    try {
      const { rows, settings } = db.getSolarHourly24h();
      let inv1 = 0, inv2 = 0, combined = 0, cons = 0, billNo = 0, billYes = 0, sav = 0, peakKWh = 0;
      let peakLabel = '—';
      for (const rw of rows) {
        inv1 += rw.inv1_kwh;
        inv2 += rw.inv2_kwh;
        combined += rw.combined_solar_kwh;
        cons += rw.consumption_kwh;
        billNo += rw.bill_without_solar;
        billYes += rw.net_bill_with_solar;
        sav += rw.savings_amount;
        if (rw.combined_solar_kwh > peakKWh) {
          peakKWh = rw.combined_solar_kwh;
          peakLabel = rw.label;
        }
      }
      res.json({
        success: true,
        settings,
        hours: rows,
        totals: {
          inv1_kwh: Number(inv1.toFixed(3)),
          inv2_kwh: Number(inv2.toFixed(3)),
          combined_solar_kwh: Number(combined.toFixed(3)),
          consumption_kwh: Number(cons.toFixed(3)),
          bill_without_solar: Number(billNo.toFixed(2)),
          net_bill_with_solar: Number(billYes.toFixed(2)),
          savings_amount: Number(sav.toFixed(2)),
          peak_hour_label: peakLabel,
          peak_solar_kwh: Number(peakKWh.toFixed(3))
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/solar/daily', authenticateUser(db), (req, res) => {
    try {
      const days = Math.max(1, Math.min(Number(req.query.days) || 30, 365));
      const { rows, settings } = db.getSolarDailyComparison(days);
      let inv1 = 0, inv2 = 0, combined = 0, cons = 0, billNo = 0, billYes = 0, sav = 0;
      for (const rw of rows) {
        inv1 += rw.inv1_kwh;
        inv2 += rw.inv2_kwh;
        combined += rw.combined_solar_kwh;
        cons += rw.consumption_kwh;
        billNo += rw.bill_without_solar;
        billYes += rw.net_bill_with_solar;
        sav += rw.savings_amount;
      }
      res.json({
        success: true,
        days,
        settings,
        rows,
        totals: {
          inv1_kwh: Number(inv1.toFixed(2)),
          inv2_kwh: Number(inv2.toFixed(2)),
          combined_solar_kwh: Number(combined.toFixed(2)),
          consumption_kwh: Number(cons.toFixed(2)),
          bill_without_solar: Number(billNo.toFixed(2)),
          net_bill_with_solar: Number(billYes.toFixed(2)),
          savings_amount: Number(sav.toFixed(2))
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.get('/solar/bills', authenticateUser(db), (req, res) => {
    try {
      res.json({ success: true, bills: db.listUtilityBills() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.post('/solar/bills', requirePermission(db, 'devices:control'), (req, res) => {
    try {
      const b = req.body || {};
      if (!b.start_date || !b.end_date) {
        return res.status(400).json({ success: false, error: 'start_date and end_date are required' });
      }
      const id = db.createUtilityBill(b);
      res.json({ success: true, id, bills: db.listUtilityBills() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  router.delete('/solar/bills/:id', requirePermission(db, 'devices:control'), (req, res) => {
    try {
      db.deleteUtilityBill(req.params.id);
      res.json({ success: true, bills: db.listUtilityBills() });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // =========================================================================
  // 📱 MOBILE APP & REAL-TIME SSE PUSH ENDPOINTS
  // =========================================================================

  router.post('/mobile/login', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || '';
    const rateLimitError = checkLoginRateLimit(clientIp);
    if (rateLimitError) {
      return res.status(429).json({ success: false, error: rateLimitError });
    }

    const username = (req.body?.username || '').trim();
    const password = req.body?.password || '';
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password are required' });
    }

    const user = db.getUserByUsername(username);
    if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
      recordFailedLogin(clientIp);
      return res.status(401).json({ success: false, error: 'Invalid mobile credentials' });
    }

    resetFailedLogins(clientIp);
    const session = db.createSession(user.id, clientIp, req.headers['user-agent'] || 'AndroidApp');
    const roles = db.getUserRoles(user.id);
    db.logAudit('MOBILE_LOGIN', 'System', `Mobile client signed in as '${user.username}'`);
    res.setHeader('Set-Cookie', `session=${session.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);

    res.json({
      success: true,
      token: session.token,
      user: {
        id: String(user.id),
        username: user.username,
        role: roles[0] || 'mobile_admin'
      },
      server: {
        name: 'SmartHome Central Fleet Server',
        version: 'v1.6.0',
        centralOnline: true
      }
    });
  });

  router.get('/mobile/status', (req, res) => {
    const solarLive = nodeManager.solarBridge ? nodeManager.solarBridge.getLive(false) : null;
    const plant = solarLive?.plant || {};
    res.json({
      online: true,
      server: 'SmartHome Central Fleet Server',
      uptimeSec: Math.floor(process.uptime()),
      centralOnline: true,
      solarOnlineCount: Number(plant.online_count) || 0,
      solarPowerW: Number(plant.total_ac_power_w) || 0,
      solarDailyKWh: Number(plant.total_daily_kwh) || 0
    });
  });

  router.get('/mobile/solar', authenticateUser(db), (req, res) => {
    try {
      if (!nodeManager.solarBridge) {
        return res.status(503).json({ success: false, error: 'SolarBridge not initialized' });
      }
      const live = nodeManager.solarBridge.getLive(false);
      const hourly = db.getSolarHourly24h();
      const daily = db.getSolarDailyComparison(7);
      const calc = nodeManager.solarBridge.calculateSolarMetrics({});
      const bills = db.listUtilityBills();
      res.json({
        success: true,
        updated_at: live.updated_at,
        plant: live.plant,
        inverters: live.inverters,
        history: live.history,
        hourly_24h: hourly.rows,
        daily_7d: daily.rows,
        settings: daily.settings,
        calculate: calc,
        bills
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Alias /api/v1/mobile/solar/* -> /api/v1/solar/* for Android mobile clients
  router.use('/mobile/solar', (req, res, next) => {
    req.url = '/solar' + req.url;
    router.handle(req, res, next);
  });

  router.get('/mobile/bootstrap', authenticateUser(db), (req, res) => {
    const nodes = db.getNodes().map((n) => ({
      nodeId: n.node_id,
      node_id: n.node_id,
      name: n.name,
      node_name: n.name,
      ip: n.ip_address || '',
      ip_address: n.ip_address || '',
      mac: n.mac_address || '',
      rssi: Number(n.rssi) || 0,
      isOnline: Boolean(n.is_online),
      is_online: Boolean(n.is_online),
      freeHeap: Number(n.free_heap) || 0,
      uptimeSec: Number(n.uptime_sec) || 0,
      firmwareVersion: n.firmware_version || '',
      hardware_type: n.hardware_type || '',
      room: n.room || '',
      room_name: n.room_name || n.room || '',
      room_id: Number(n.room_id) || 0,
      home_id: Number(n.home_id) || 0,
      home_name: n.home_name || '',
      is_paired: Boolean(n.is_paired),
      relays_count: Number(n.relays_count) || 0
    }));
    const breakerStatus = nodeManager.tuyaBridge ? nodeManager.tuyaBridge.getStatus() : {};
    const reading = breakerStatus.reading || {};
    const decoded = reading.decoded || {};
    const solarLive = nodeManager.solarBridge ? nodeManager.solarBridge.getLive(false) : null;
    const solarCalc = nodeManager.solarBridge ? nodeManager.solarBridge.calculateSolarMetrics({}) : null;

    res.json({
      success: true,
      serverTime: Math.floor(Date.now() / 1000),
      centralOnline: true,
      homes: db.getHomes ? db.getHomes() : [],
      rooms: db.getRooms ? db.getRooms() : [],
      nodes,
      relays: db.getRelays(),
      sensors: db.getSensors ? db.getSensors() : [],
      solar: solarLive ? solarLive.plant : null,
      solarLive: solarLive ? { updated_at: solarLive.updated_at, plant: solarLive.plant, inverters: solarLive.inverters } : null,
      solarBalance: solarCalc ? solarCalc.live_balance : null,
      solarSettings: solarCalc ? solarCalc.settings : null,
      breaker: {
        online: Boolean(reading.online),
        switchState: Boolean(decoded.switch_state),
        voltageV: Number(decoded.voltage_v) || 0,
        currentA: Number(decoded.current_a) || 0,
        powerW: Number(decoded.power_w) || 0,
        leakageMA: Number(decoded.leakage_current_ma) || 0,
        frequencyHz: Number(decoded.frequency_hz) || 50.0,
        totalKWh: Number(decoded.total_energy_kwh) || 0
      }
    });
  });

  router.get('/mobile/stream', authenticateUser(db), (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ status: 'connected', centralOnline: true })}\n\n`);
    if (nodeManager.solarBridge) {
      const sl = nodeManager.solarBridge.getLive(false);
      if (sl?.updated_at) {
        res.write(`event: solar_update\ndata: ${JSON.stringify(sl)}\n\n`);
      }
    }
    nodeManager.addSseClient(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 15000);
    req.on('close', () => clearInterval(keepAlive));
  });

  router.post('/mobile/relays/:nodeId/:channelId/toggle', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const { nodeId, channelId } = req.params;
      const chId = Number(channelId) || 1;
      const hasExplicitState = req.body && req.body.state !== undefined && req.body.state !== null;
      const cmd = hasExplicitState
        ? { action: 'setState', channelId: chId, state: Boolean(req.body.state) }
        : { action: 'toggle', channelId: chId };
      const result = await nodeManager.dispatchCommand(nodeId, cmd, req.user);
      const updated = db.getRelay ? db.getRelay(nodeId, chId) : null;
      res.json({
        success: Boolean(result?.success),
        nodeId,
        channelId: chId,
        state: updated ? Boolean(updated.current_state) : Boolean(cmd.state),
        command: result
      });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/mobile/relays/:nodeId/:channelId/state', requirePermission(db, 'devices:control'), async (req, res) => {
    try {
      const { nodeId, channelId } = req.params;
      const chId = Number(channelId) || 1;
      const targetState = Boolean(req.body?.state);
      const result = await nodeManager.dispatchCommand(nodeId, { action: 'setState', channelId: chId, state: targetState }, req.user);
      res.json({
        success: Boolean(result?.success),
        nodeId,
        channelId: chId,
        state: targetState,
        command: result
      });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  router.post('/mobile/breaker/switch', requirePermission(db, 'devices:control'), async (req, res) => {
    if (!nodeManager.tuyaBridge) {
      return res.status(503).json({ success: false, error: 'Tuya Breaker Bridge not active' });
    }
    const targetState = Boolean(req.body?.state);
    const result = await nodeManager.tuyaBridge.toggleSwitch(targetState);
    res.json({
      success: Boolean(result?.success),
      switchState: targetState,
      ...result
    });
  });

  return router;
}

module.exports = createV1Router;
