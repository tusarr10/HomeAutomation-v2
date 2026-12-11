/**
 * Room & Switchboard Classifier Helpers
 * Pure domain helpers shared across Home Control, Switchboards, Scenes, and Rooms GUI.
 */

export function isSensorChannel(ch = {}) {
  const fn = String(ch.function || '').toLowerCase();
  const mode = String(ch.pin_mode || '').toUpperCase();
  const st = String(ch.sensor_type || '').toUpperCase();
  return (
    mode === 'SENSOR_INPUT' ||
    Boolean(st) ||
    fn.includes('sensor') ||
    fn.includes('voltage') ||
    fn.includes('receiver') ||
    fn.includes('transmitter') ||
    fn.includes('motion') ||
    fn.includes('temp') ||
    fn.includes('ir ')
  );
}

/**
 * Classifies a relay/channel into user-friendly everyday buckets:
 * 'fan' | 'light' | 'socket' | 'media' | 'sensor'
 */
export function classifyRelayCategory(r = {}) {
  if (isSensorChannel(r)) return 'sensor';
  const text = `${r.name || ''} ${r.function || ''} ${r.icon || ''}`.toLowerCase();
  if (text.includes('fan') || text.includes('exhaust') || text.includes('cooler')) return 'fan';
  if (
    text.includes('light') ||
    text.includes('bulb') ||
    text.includes('lamp') ||
    text.includes('tube') ||
    text.includes('led') ||
    text.includes('chandelier') ||
    text.includes('porch') ||
    text.includes('pendant') ||
    text.includes('night')
  ) {
    return 'light';
  }
  if (
    text.includes('tv') ||
    text.includes('media') ||
    text.includes('speaker') ||
    text.includes('stb') ||
    text.includes('projector') ||
    text.includes('cinema') ||
    text.includes('ac') ||
    text.includes('aircon')
  ) {
    return 'media';
  }
  if (
    text.includes('socket') ||
    text.includes('plug') ||
    text.includes('outlet') ||
    text.includes('charger') ||
    text.includes('geyser') ||
    text.includes('heater') ||
    text.includes('pump')
  ) {
    return 'socket';
  }
  // Default relay actuators whose function wasn't specified behave as switches/sockets or lights
  if (String(r.function || '').toLowerCase() === 'light') return 'light';
  return 'socket';
}

export function getCategoryLabel(cat) {
  switch (cat) {
    case 'fan': return { label: 'Fans', icon: '🌀', singular: 'Fan' };
    case 'light': return { label: 'Lights', icon: '💡', singular: 'Light' };
    case 'socket': return { label: 'Sockets', icon: '🔌', singular: 'Socket' };
    case 'media': return { label: 'Media', icon: '📺', singular: 'Media' };
    case 'sensor': return { label: 'Sensors', icon: '📊', singular: 'Sensor' };
    default: return { label: 'All', icon: '⚡', singular: 'Device' };
  }
}

export function parseRoomLayout(room = {}) {
  if (!room || !room.layout_json) return {};
  try {
    const parsed = JSON.parse(room.layout_json);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch {
    return {};
  }
}

export function getRoomRelays(room, relays = [], nodes = []) {
  if (!room) return [];
  const targetRoom = String(room.name || '').trim().toLowerCase();
  return (relays || []).filter(r => {
    const relayRoom = String(r.room || '').trim().toLowerCase();
    if (relayRoom && relayRoom === targetRoom) return true;
    if (relayRoom && relayRoom !== 'general' && relayRoom !== targetRoom) return false;

    const parentNode = (nodes || []).find(n => n.node_id === r.node_id);
    if (parentNode && (Number(parentNode.room_id) === Number(room.id) || String(parentNode.room || '').trim().toLowerCase() === targetRoom)) {
      const text = `${r.function || ''} ${r.name || ''}`.toLowerCase();
      if (text.includes('voltage') || text.includes('breaker')) return false;
      return true;
    }
    return false;
  });
}

export function getRoomNodes(room, nodes = [], roomRelays = []) {
  if (!room) return [];
  const targetRoom = String(room.name || '').trim().toLowerCase();
  const relayNodeIds = new Set((roomRelays || []).map(r => r.node_id));
  return (nodes || []).filter(n => {
    const isBreaker = String(n.node_id || '').includes('30487D') || String(n.hardware_type || '').toLowerCase().includes('tuya');
    if (isBreaker) return false;
    return (
      relayNodeIds.has(n.node_id) ||
      (n.room_id != null && Number(n.room_id) === Number(room.id)) ||
      String(n.room || '').trim().toLowerCase() === targetRoom
    );
  });
}

export function groupRelaysByBoard(roomRelays = [], nodes = [], layout = {}) {
  const boardOrder = Array.isArray(layout.boardOrder) ? layout.boardOrder : [];
  const byNode = new Map();

  for (const r of roomRelays) {
    const nid = r.node_id || 'UNKNOWN';
    if (!byNode.has(nid)) {
      const node = (nodes || []).find(n => n.node_id === nid) || {};
      const customName = layout.boardMeta?.[nid]?.name || '';
      byNode.set(nid, {
        nodeId: nid,
        boardName: customName || r.node_name || node.name || node.node_name || nid,
        isOnline: Boolean(node.is_online ?? node.isOnline ?? r.node_online),
        rssi: Number(node.rssi ?? 0),
        ip: node.ip_address || node.ip || r.node_ip || '',
        relays: []
      });
    }
    byNode.get(nid).relays.push(r);
  }

  const boards = Array.from(byNode.values()).map((b, idx) => {
    b.relays.sort((a, c) => Number(a.channel_id) - Number(c.channel_id));
    b.activeCount = b.relays.filter(r => !isSensorChannel(r) && Boolean(r.current_state)).length;
    b.actuatorCount = b.relays.filter(r => !isSensorChannel(r)).length;
    b.displayIndex = idx + 1;
    return b;
  });

  if (boardOrder.length > 0) {
    boards.sort((a, b) => {
      const ia = boardOrder.indexOf(a.nodeId);
      const ib = boardOrder.indexOf(b.nodeId);
      if (ia === -1 && ib === -1) return a.boardName.localeCompare(b.boardName);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }
  return boards;
}

export function computeRoomStats(roomRelays = [], nodes = [], layout = {}) {
  const stats = {
    total: roomRelays.length,
    actuators: 0,
    active: 0,
    lightsOn: 0,
    lightsTotal: 0,
    fansOn: 0,
    fansTotal: 0,
    socketsOn: 0,
    socketsTotal: 0,
    mediaOn: 0,
    mediaTotal: 0,
    sensorsTotal: 0,
    boardsCount: 0,
  };

  const boardIds = new Set();
  for (const r of roomRelays) {
    if (r.node_id) boardIds.add(r.node_id);
    const cat = classifyRelayCategory(r);
    const isOn = Boolean(r.current_state);
    if (cat === 'sensor') {
      stats.sensorsTotal++;
      continue;
    }
    stats.actuators++;
    if (isOn) stats.active++;
    if (cat === 'light') {
      stats.lightsTotal++;
      if (isOn) stats.lightsOn++;
    } else if (cat === 'fan') {
      stats.fansTotal++;
      if (isOn) stats.fansOn++;
    } else if (cat === 'media') {
      stats.mediaTotal++;
      if (isOn) stats.mediaOn++;
    } else {
      stats.socketsTotal++;
      if (isOn) stats.socketsOn++;
    }
  }
  stats.boardsCount = boardIds.size || getRoomNodes({ name: '' }, nodes, roomRelays).length;
  return stats;
}
