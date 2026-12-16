/**
 * SmartHome Inline Vector Icon Library
 * Crisp stroke-based SVG icons for appliances, rooms, switchboards, and navigation.
 */

const SVG_BASE_ATTRS = 'fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"';

const APPLIANCE_SVG_PATHS = {
  fan: `
    <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>
    <path d="M12 9.8C12 6.8 14.2 3.5 16.5 4.2c2 .6 1.5 4-1 5.6"/>
    <path d="M14.2 12c3 0 6.3 2.2 5.6 4.5-.6 2-4 1.5-5.6-1"/>
    <path d="M12 14.2c0 3-2.2 6.3-4.5 5.6-2-.6-1.5-4 1-5.6"/>
    <path d="M9.8 12c-3 0-6.3-2.2-5.6-4.5.6-2 4-1.5 5.6 1"/>
  `,
  exhaust: `
    <circle cx="12" cy="12" r="8.5"/>
    <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/>
    <path d="M12 10.2c0-2.2 1.8-4.2 3.3-3.5 1.3.6.8 2.8-1 3.7"/>
    <path d="M13.8 12c2.2 0 4.2 1.8 3.5 3.3-.6 1.3-2.8.8-3.7-1"/>
    <path d="M12 13.8c0 2.2-1.8 4.2-3.3 3.5-1.3-.6-.8-2.8 1-3.7"/>
    <path d="M10.2 12c-2.2 0-4.2-1.8-3.5-3.3.6-1.3 2.8-.8 3.7 1"/>
  `,
  bulb: `
    <path d="M9.2 17.5h5.6"/>
    <path d="M10 20.5h4"/>
    <path d="M12 3a5.8 5.8 0 0 0-4.1 9.9c.7.7 1.1 1.6 1.1 2.6h6c0-1 .4-1.9 1.1-2.6A5.8 5.8 0 0 0 12 3z"/>
    <path d="M10.5 10.5L12 12.2l1.5-1.7"/>
  `,
  tube: `
    <rect x="3" y="9" width="18" height="4.2" rx="2.1"/>
    <path d="M5.5 7.5v7.2"/>
    <path d="M18.5 7.5v7.2"/>
    <path d="M8 16.5l-.8 2"/>
    <path d="M12 16.5v2.5"/>
    <path d="M16 16.5l.8 2"/>
  `,
  lamp: `
    <path d="M8 4.5h8l2.5 7.5h-13L8 4.5z"/>
    <path d="M12 12v8"/>
    <path d="M8.5 20h7"/>
    <path d="M14.5 12v2.2"/>
  `,
  chandelier: `
    <path d="M12 3v5"/>
    <path d="M5 13a7 7 0 0 0 14 0"/>
    <path d="M12 8v8"/>
    <circle cx="5" cy="11" r="1.4"/>
    <circle cx="12" cy="17.5" r="1.4"/>
    <circle cx="19" cy="11" r="1.4"/>
  `,
  socket: `
    <rect x="4" y="4" width="16" height="16" rx="3.2"/>
    <line x1="12" y1="8" x2="12" y2="10.4"/>
    <circle cx="9" cy="14.5" r="1" fill="currentColor" stroke="none"/>
    <circle cx="15" cy="14.5" r="1" fill="currentColor" stroke="none"/>
  `,
  tv: `
    <rect x="2.8" y="4.8" width="18.4" height="11.5" rx="2"/>
    <path d="M12 16.3v3"/>
    <path d="M7.5 19.3h9"/>
  `,
  ac: `
    <rect x="3" y="4" width="18" height="8.5" rx="2"/>
    <path d="M6 10h12"/>
    <path d="M7.5 15.5c-.7 1.2.7 2.2 0 3.5"/>
    <path d="M12 15.5c-.7 1.2.7 2.2 0 3.5"/>
    <path d="M16.5 15.5c-.7 1.2.7 2.2 0 3.5"/>
  `,
  heater: `
    <path d="M6 19h12"/>
    <path d="M8 15.5c-1.1-2 1.1-4.2 0-6.5"/>
    <path d="M12 15.5c-1.1-2 1.1-4.2 0-6.5"/>
    <path d="M16 15.5c-1.1-2 1.1-4.2 0-6.5"/>
  `,
  pump: `
    <path d="M12 3.2S6.5 9.4 6.5 13.8a5.5 5.5 0 0 0 11 0C17.5 9.4 12 3.2 12 3.2z"/>
    <path d="M9.8 14.5a2.4 2.4 0 0 0 2.4 2.4"/>
  `,
  door: `
    <path d="M5 20V4.5h11V20"/>
    <path d="M3 20h18"/>
    <circle cx="13" cy="12" r="1" fill="currentColor" stroke="none"/>
  `,
  breaker: `
    <path d="M12 2.8l7.5 3.2v5.8c0 4.6-3.1 8-7.5 9.4-4.4-1.4-7.5-4.8-7.5-9.4V6L12 2.8z"/>
    <path d="M13 7.8L9.8 12h3.4l-1.2 4.2 3.2-4.2h-3.4l1.2-4.2z"/>
  `,
  voltage: `
    <path d="M13.2 2.8L5.2 13.5h6l-1.2 7.7 8.8-11.2h-6l.4-7.2z"/>
  `,
  ir: `
    <circle cx="12" cy="18" r="1.4" fill="currentColor" stroke="none"/>
    <path d="M8.5 14.5a5 5 0 0 1 7 0"/>
    <path d="M5.5 11.2a9.3 9.3 0 0 1 13 0"/>
    <path d="M3 8a13 13 0 0 1 18 0"/>
  `,
  motion: `
    <circle cx="12" cy="5.5" r="1.8"/>
    <path d="M9 11l3-1.5 3 2"/>
    <path d="M12 9.5v5l-2.5 5"/>
    <path d="M12 14.5l3 5"/>
    <path d="M17.5 7.5a5 5 0 0 1 0 7"/>
  `,
  temp: `
    <path d="M14 14.76V5a2 2 0 0 0-4 0v9.76a3.5 3.5 0 1 0 4 0z"/>
    <circle cx="12" cy="17.5" r="1.2" fill="currentColor" stroke="none"/>
  `,
  bell: `
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5"/>
    <path d="M13.7 20a2 2 0 0 1-3.4 0"/>
  `,
  sensor: `
    <path d="M4 18v-5"/>
    <path d="M9.3 18V9"/>
    <path d="M14.7 18V5"/>
    <path d="M20 18v-8"/>
  `,
  garden: `
    <path d="M8 14.5h8l-1 5.5H9l-1-5.5z"/>
    <path d="M12 14.5v-7"/>
    <path d="M12 11c-2.6 0-4.2-1.5-4.2-4 2.6 0 4.2 1.5 4.2 4z"/>
    <path d="M12 9c2.6 0 4.2-1.5 4.2-4-2.6 0-4.2 1.5-4.2 4z"/>
  `
};

const ROOM_SVG_PATHS = {
  bed: `
    <path d="M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7"/>
    <path d="M3 15h18"/>
    <path d="M5 9V6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5V9"/>
    <path d="M7 11.5h4V15H7z"/>
    <path d="M13 11.5h4V15h-4z"/>
  `,
  sofa: `
    <path d="M5 11V7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5V11"/>
    <path d="M3 12a2 2 0 0 1 2-2h1v4h12v-4h1a2 2 0 0 1 2 2v5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17v-5z"/>
    <path d="M6 18.5V20"/>
    <path d="M18 18.5V20"/>
  `,
  pot: `
    <path d="M5 10.5h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6z"/>
    <path d="M3 10.5h18"/>
    <path d="M8.5 7.5h7"/>
    <path d="M12 4.5v3"/>
  `,
  corridor: `
    <path d="M4 20h16"/>
    <path d="M6.5 20V10a5.5 5.5 0 0 1 11 0v10"/>
    <circle cx="14.5" cy="14.5" r="0.9" fill="currentColor" stroke="none"/>
  `,
  plant: APPLIANCE_SVG_PATHS.garden,
  bath: `
    <path d="M6 9a6 6 0 0 1 12 0H6z"/>
    <path d="M12 3v1.5"/>
    <path d="M9 14v2.2"/>
    <path d="M12 13v3.5"/>
    <path d="M15 14v2.2"/>
  `,
  desk: `
    <rect x="4" y="4.5" width="16" height="10" rx="1.8"/>
    <path d="M12 14.5v3.5"/>
    <path d="M8 18h8"/>
  `
};

const UI_SVG_PATHS = {
  home: `<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z"/>`,
  board: `<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/><path d="M15 4v16"/><path d="M3 12h18"/>`,
  blueprint: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h9v10"/><path d="M12 14h9"/>`,
  iso3d: `<path d="M12 2.8l8.5 4.9v8.6L12 21.2l-8.5-4.9V7.7L12 2.8z"/><path d="M12 12l8.5-4.3"/><path d="M12 12v9.2"/><path d="M12 12L3.5 7.7"/>`,
  bolt: APPLIANCE_SVG_PATHS.voltage,
  gauge: `<path d="M12 14l4-4"/><path d="M4.6 17A9 9 0 1 1 19.4 17"/><circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none"/>`,
  shield: APPLIANCE_SVG_PATHS.breaker,
  power: `<path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>`,
  moon: `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>`,
  movie: `<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7.5 6l2 4"/><path d="M13.5 6l2 4"/>`,
  leave: `<path d="M9 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>`,
  sparkles: `<path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z"/><path d="M19 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z"/>`,
  automation: `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9c.2.7.8 1.1 1.5 1.2H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>`,
  tasks: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>`,
  sensors: APPLIANCE_SVG_PATHS.sensor,
  events: `<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><circle cx="4" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1" fill="currentColor" stroke="none"/>`,
  notifications: APPLIANCE_SVG_PATHS.bell,
  overview: `<rect x="3" y="3" width="7.5" height="8.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="5" rx="1.5"/><rect x="13.5" y="10.5" width="7.5" height="10.5" rx="1.5"/><rect x="3" y="14" width="7.5" height="7" rx="1.5"/>`,
  rooms: ROOM_SVG_PATHS.sofa,
  nodes: `<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>`,
  relays: APPLIANCE_SVG_PATHS.socket,
  firmware: `<path d="M12 16V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16"/>`,
  littlefs: `<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2h9A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-12z"/>`,
  network: `<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18"/><path d="M12 3a13 13 0 0 0 0 18"/>`,
  users: `<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16.5 6.5a2.6 2.6 0 0 1 0 5"/><path d="M20.5 19a4.5 4.5 0 0 0-3-4.2"/>`,
  database: `<ellipse cx="12" cy="5.5" rx="7.5" ry="2.5"/><path d="M4.5 5.5v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V5.5"/><path d="M4.5 12v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V12"/>`,
  settings: `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.7-3.7a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.7 3.7z"/>`,
  api: `<path d="M8 9l-4 3 4 3"/><path d="M16 9l4 3-4 3"/><path d="M13.5 6l-3 12"/>`,
  edit: `<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>`,
  rssi: `<path d="M5 12.6a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none"/>`,
  solar: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>`,
  bill: `<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6M9 16h4"/>`
};

const EMOJI_TO_KEY = {
  '💡': 'bulb',
  '🔦': 'tube',
  '🏮': 'chandelier',
  '🛋️': 'lamp',
  '🌀': 'fan',
  '💨': 'exhaust',
  '📺': 'tv',
  '❄️': 'ac',
  '♨️': 'heater',
  '🔥': 'heater',
  '🔌': 'socket',
  '🚰': 'pump',
  '🚿': 'pump',
  '🚪': 'door',
  '🔒': 'door',
  '🔔': 'bell',
  '🔊': 'bell',
  '⚡': 'voltage',
  '🛡️': 'breaker',
  '📊': 'sensor',
  '📡': 'ir',
  '🚶': 'motion',
  '🌡️': 'temp',
  '🔬': 'sensor',
  '🌳': 'garden',
  '🌙': 'moon',
  '🎬': 'movie',
  '✨': 'sparkles'
};

export function resolveApplianceIconKey(name = '', func = '', iconKey = '') {
  const raw = String(iconKey || '').trim();
  if (raw) {
    const low = raw.toLowerCase();
    if (APPLIANCE_SVG_PATHS[low]) return low;
    if (low === 'light') return 'bulb';
    if (low === 'gate') return 'door';
    if (EMOJI_TO_KEY[raw]) return EMOJI_TO_KEY[raw];
  }

  const s = `${name || ''} ${func || ''} ${raw}`.toLowerCase();
  if (s.includes('tube') || s.includes('batten') || s.includes('strip')) return 'tube';
  if (s.includes('exhaust')) return 'exhaust';
  if (s.includes('fan') || s.includes('cooler')) return 'fan';
  if (s.includes('ac') || s.includes('air con') || s.includes('aircon') || s.includes('cool')) return 'ac';
  if (s.includes('tv') || s.includes('television') || s.includes('oled') || s.includes('screen') || s.includes('media')) return 'tv';
  if (s.includes('socket') || s.includes('plug') || s.includes('outlet') || s.includes('charger')) return 'socket';
  if (s.includes('chandelier') || s.includes('pendant') || s.includes('porch')) return 'chandelier';
  if (s.includes('lamp') || s.includes('bedside') || s.includes('desk lamp') || s.includes('night') || s.includes('corner')) return 'lamp';
  if (s.includes('pump') || s.includes('water') || s.includes('shower')) return 'pump';
  if (s.includes('heater') || s.includes('geyser') || s.includes('boiler')) return 'heater';
  if (s.includes('breaker')) return 'breaker';
  if (s.includes('voltage') || s.includes('mains')) return 'voltage';
  if (s.includes('ir') || s.includes('remote') || s.includes('blaster')) return 'ir';
  if (s.includes('motion') || s.includes('pir')) return 'motion';
  if (s.includes('temp') || s.includes('humid')) return 'temp';
  if (s.includes('bell') || s.includes('alarm') || s.includes('buzzer')) return 'bell';
  if (s.includes('gate') || s.includes('door') || s.includes('curtain') || s.includes('lock')) return 'door';
  if (s.includes('garden') || s.includes('plant')) return 'garden';
  if (s.includes('sensor')) return 'sensor';
  return 'bulb';
}

export function renderApplianceSvg(name = '', func = '', iconKey = '', opts = {}) {
  const key = resolveApplianceIconKey(name, func, iconKey);
  const size = Number(opts.size) || 22;
  const cls = opts.className ? ` ${opts.className}` : '';
  const body = APPLIANCE_SVG_PATHS[key] || APPLIANCE_SVG_PATHS.bulb;
  return `<svg class="sh-svg sh-svg-${key}${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" ${SVG_BASE_ATTRS} aria-hidden="true">${body}</svg>`;
}

export function renderRoomSvg(roomName = '', size = 22) {
  const s = String(roomName || '').toLowerCase();
  let key = 'sofa';
  if (s.includes('bed') || s.includes('master') || s.includes('guest')) key = 'bed';
  else if (s.includes('kitchen') || s.includes('dining') || s.includes('pantry')) key = 'pot';
  else if (s.includes('veranda') || s.includes('balcony') || s.includes('garden') || s.includes('patio') || s.includes('terrace')) key = 'plant';
  else if (s.includes('corridor') || s.includes('hall') || s.includes('foyer') || s.includes('stair') || s.includes('entry')) key = 'corridor';
  else if (s.includes('bath') || s.includes('wash') || s.includes('toilet')) key = 'bath';
  else if (s.includes('office') || s.includes('study') || s.includes('lab') || s.includes('work')) key = 'desk';
  const body = ROOM_SVG_PATHS[key] || ROOM_SVG_PATHS.sofa;
  return `<svg class="sh-svg sh-room-svg-${key}" width="${size}" height="${size}" viewBox="0 0 24 24" ${SVG_BASE_ATTRS} aria-hidden="true">${body}</svg>`;
}

export function renderUiSvg(key = 'home', size = 16, className = '') {
  const mapped = EMOJI_TO_KEY[key] || key;
  const body = UI_SVG_PATHS[mapped] || APPLIANCE_SVG_PATHS[mapped] || ROOM_SVG_PATHS[mapped] || UI_SVG_PATHS.sparkles;
  const k = (UI_SVG_PATHS[mapped] || APPLIANCE_SVG_PATHS[mapped] || ROOM_SVG_PATHS[mapped]) ? mapped : 'sparkles';
  const cls = className ? ` ${className}` : '';
  return `<svg class="sh-svg sh-ui-${k}${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" ${SVG_BASE_ATTRS} aria-hidden="true">${body}</svg>`;
}

export const QUICK_ICON_OPTIONS = [
  { key: 'bulb', label: 'Main Bulb' },
  { key: 'tube', label: 'Tube Light' },
  { key: 'lamp', label: 'Bed / Corner Lamp' },
  { key: 'chandelier', label: 'Chandelier' },
  { key: 'fan', label: 'Ceiling Fan' },
  { key: 'exhaust', label: 'Exhaust Fan' },
  { key: 'socket', label: 'Wall Socket' },
  { key: 'tv', label: 'Smart TV' },
  { key: 'ac', label: 'Air Conditioner' },
  { key: 'heater', label: 'Heater / Geyser' },
  { key: 'pump', label: 'Water Pump' },
  { key: 'door', label: 'Door / Gate' },
  { key: 'breaker', label: 'Breaker' },
  { key: 'voltage', label: 'Voltage Meter' },
  { key: 'ir', label: 'IR Blaster' },
  { key: 'motion', label: 'Motion Sensor' },
  { key: 'temp', label: 'Temperature' },
  { key: 'bell', label: 'Bell / Alarm' },
  { key: 'garden', label: 'Garden / Outdoor' },
  { key: 'sensor', label: 'Generic Sensor' }
];
