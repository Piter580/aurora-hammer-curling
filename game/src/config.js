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

export const otherTeam = (team) => (team === 'player' ? 'rival' : 'player');
export const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
export const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
