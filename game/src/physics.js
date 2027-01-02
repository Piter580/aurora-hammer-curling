// Stone physics: sliding friction, curl from rotation, sweeping, collisions.
import { HOUSE, SHEET, STONE_RADIUS, THROW, distance } from './config.js';

let nextStoneId = 1;

// Live ice conditions for the current end (see ICE_PRESETS in config.js).
// Pebble also wears as stones travel: worn paths run a touch faster, so a
// line that worked in end 1 is not quite the same line in end 4.
let ice = { friction: 1, curl: 1 };
let wear = 0;
export function setIceConditions(preset) {
  ice = { friction: preset.friction, curl: preset.curl };
  wear = 0;
}
export const iceWear = () => wear;
const liveFriction = () => THROW.friction * ice.friction * (1 - wear * 0.05);

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, delivered: false, touched: false, removed: false,
    trail: [],
  };
}

export function launchStone(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
  stone.trail = [];
}

export const stoneSpeed = (stone) => Math.hypot(stone.vx, stone.vy);

// One physics step. `sweeping` is true while the delivering team sweeps the
// active stone: friction drops and the curl straightens, so the stone runs
// farther and holds its line.
export function stepStones(stones, active, sweeping, dt, onCollide) {
  for (const stone of stones) {
    if (stone.removed || !stone.moving) continue;
    const speed = stoneSpeed(stone);
    if (speed <= THROW.stopSpeed) { stopStone(stone); continue; }
    const ux = stone.vx / speed, uy = stone.vy / speed;
    const isActive = stone === active;
    const friction = liveFriction() * (isActive && sweeping ? THROW.sweptFriction : 1);
    // Curl grows as the stone slows: late movement is the soul of the sport.
    let curl = stone.spin * ice.curl * Math.min(17, 1050 / (speed + 90));
    if (isActive && sweeping) curl *= THROW.sweptCurl;
    stone.vx += (-ux * friction - uy * curl) * dt;
    stone.vy += (-uy * friction + ux * curl) * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    if (isActive) wear = Math.min(1, wear + speed * dt / 26000);
    stone.angle += stone.spin * dt * 0.9;
    if (isActive) {
      stone.trail.push({ x: stone.x, y: stone.y });
      if (stone.trail.length > 90) stone.trail.shift();
    }
    if (stoneSpeed(stone) <= THROW.stopSpeed) stopStone(stone);
  }
  resolveCollisions(stones, onCollide);
  retireOutOfPlay(stones, active);
}

function stopStone(stone) {
  stone.vx = 0; stone.vy = 0; stone.moving = false;
}

// Equal-mass elastic collisions with a little energy loss.
function resolveCollisions(stones, onCollide) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const relative = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (relative <= 0) continue;
      const impulse = relative * (1 + THROW.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = b.moving = true;
      a.touched = b.touched = true;
      if (onCollide) onCollide(relative);
    }
  }
}

// Stones that leave the sheet, pass the back line, or stop short of the hog
// line without touching anything are taken out of play.
function retireOutOfPlay(stones, active) {
  for (const stone of stones) {
    if (stone.removed) continue;
    // A stone already well past the boards is gone; do not wait for it to stop.
    if (stone.x > SHEET.right + 70 || stone.y < SHEET.top - 60 || stone.y > SHEET.bottom + 60) {
      stone.removed = true; stopStone(stone); continue;
    }
    if (stone.moving) continue;
    const outSide = stone.y < SHEET.top + 6 || stone.y > SHEET.bottom - 6;
    const outBack = stone.x - STONE_RADIUS > SHEET.backX;
    const shortOfHog = stone === active && !stone.touched && stone.x + STONE_RADIUS < SHEET.hogX;
    if (outSide || outBack || shortOfHog) stone.removed = true;
  }
}

export const anyMoving = (stones) => stones.some((s) => !s.removed && s.moving);
export const liveStones = (stones) => stones.filter((s) => !s.removed);
export const inHouse = (stone) =>
  distance(stone.x, stone.y, HOUSE.x, HOUSE.y) <= HOUSE.rings[0] + STONE_RADIUS;

// End scoring: the team with the stone closest to the button scores one
// point for each of its stones closer than the opponent's best.
export function scoreEnd(stones) {
  const counted = liveStones(stones)
    .filter(inHouse)
    .map((s) => ({ team: s.team, d: distance(s.x, s.y, HOUSE.x, HOUSE.y) }))
    .sort((a, b) => a.d - b.d);
  if (counted.length === 0) return { team: null, points: 0 };
  const winner = counted[0].team;
  let points = 0;
  for (const entry of counted) {
    if (entry.team !== winner) break;
    points++;
  }
  return { team: winner, points };
}

// Ghost trajectory for the aim preview: same friction and curl, no collisions.
export function previewPath(angle, speed, spin) {
  const points = [];
  let x = SHEET.hackX, y = SHEET.centerY;
  let vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed;
  const dt = 1 / 120;
  for (let step = 0; step < 1200; step++) {
    const v = Math.hypot(vx, vy);
    if (v <= THROW.stopSpeed) break;
    const ux = vx / v, uy = vy / v;
    const curl = spin * ice.curl * Math.min(17, 1050 / (v + 90));
    vx += (-ux * liveFriction() - uy * curl) * dt;
    vy += (-uy * liveFriction() + ux * curl) * dt;
    x += vx * dt; y += vy * dt;
    if (step % 10 === 0) points.push({ x, y });
    if (x > SHEET.right || y < SHEET.top || y > SHEET.bottom) break;
  }
  return { points, restX: x, restY: y };
}

// Speed that stops a stone at a chosen distance (draw weight helper for AI).
export const speedForDistance = (dist) => Math.sqrt(2 * liveFriction() * Math.max(40, dist));
