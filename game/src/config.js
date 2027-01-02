// Rink geometry, teams and tuning constants for Aurora Hammer Curling.
// The sheet is drawn left (hack) to right (house) in a 1280x720 canvas.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 56, right: 1224, top: 148, bottom: 612,
  centerY: 380, hackX: 168, hogX: 348, backX: 1188,
};

export const HOUSE = { x: 1036, y: 380, rings: [122, 82, 42, 15] };

export const STONE_RADIUS = 18;
export const STONES_PER_END = 6;
export const TOTAL_ENDS = 4;

export const TEAMS = {
  player: { id: 'player', name: 'YOU', color: '#e23b3b', dark: '#8f1d24', light: '#ff8a7a' },
  rival: { id: 'rival', name: 'RIVAL', color: '#0e9db5', dark: '#075e70', light: '#7fe3f2' },
};

export const THROW = {
  minSpeed: 255,          // gentle guard weight
  maxSpeed: 600,          // firm take-out weight
  friction: 72,           // ice deceleration, px/s^2
  sweptFriction: 0.70,    // sweeping cuts friction to this fraction
  sweptCurl: 0.35,        // sweeping also straightens the line
  restitution: 0.93,      // stone-on-stone bounciness
  stopSpeed: 4,
};

// Northern Lights Classic tournament ladder: beat each skip to advance.
// `skill` scales the rival's aiming error (1 = metronome, 0 = club night).
export const OPPONENTS = [
  { name: 'NIA', title: 'ROOKIE', stage: 'QUARTER-FINAL', skill: 0.45, color: '#0e9db5' },
  { name: 'BJÖRN', title: 'PRO SKIP', stage: 'SEMI-FINAL', skill: 0.72, color: '#7c5cd6' },
  { name: 'AURORA', title: 'CHAMPION', stage: 'GRAND FINAL', skill: 0.92, color: '#e8a812' },
];

// Ice changes every end, like a real sheet: keen ice runs long and curls
// hard, heavy ice dies early. friction/curl multiply the base tuning.
export const ICE_PRESETS = [
  { label: 'KEEN ICE', note: 'runs long · big curl', friction: 0.90, curl: 1.22 },
  { label: 'TRUE ICE', note: 'honest weight · honest line', friction: 1.0, curl: 1.0 },
  { label: 'HEAVY ICE', note: 'dies early · straightens', friction: 1.13, curl: 0.78 },
  { label: 'SWINGY ICE', note: 'normal pace · wild curl', friction: 0.97, curl: 1.42 },
];

export const otherTeam = (team) => (team === 'player' ? 'rival' : 'player');
export const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
export const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
