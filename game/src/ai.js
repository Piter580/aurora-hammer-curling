// Rival skip strategy: draws, guards and take-outs with human-like error.
import { HOUSE, SHEET, STONE_RADIUS, THROW, clamp, distance } from './config.js';
import { inHouse, liveStones, speedForDistance } from './physics.js';

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

// Decide the rival's shot from the stones in play.
// Returns { angle, speed, spin, label, sweepPlan } where sweepPlan tells the
// rival sweepers when to work: 'early' to hold the line, 'late' for distance.
export function planRivalShot(stones, stonesLeft, hasHammer, skill = 0.72) {
  // Tournament ladder: a rookie sprays the weight, the champion barely does.
  const err = 1.55 - skill; // 1.10 rookie … 0.63 champion
  const live = liveStones(stones);
  const playerInHouse = live
    .filter((s) => s.team === 'player' && inHouse(s))
    .sort((a, b) => distance(a.x, a.y, HOUSE.x, HOUSE.y) - distance(b.x, b.y, HOUSE.x, HOUSE.y));
  const rivalInHouse = live.filter((s) => s.team === 'rival' && inHouse(s));
  const shotStone = playerInHouse[0];
  const rivalCounting = rivalInHouse.length > 0 &&
    (!shotStone || distance(rivalInHouse[0].x, rivalInHouse[0].y, HOUSE.x, HOUSE.y) <
      distance(shotStone.x, shotStone.y, HOUSE.x, HOUSE.y));

  let targetX, targetY, speed, label;
  if (shotStone && !rivalCounting && Math.random() < 0.78) {
    // Take-out: drive through the counting stone.
    targetX = shotStone.x; targetY = shotStone.y;
    speed = clamp(speedForDistance(distance(SHEET.hackX, SHEET.centerY, targetX, targetY)) * 1.34,
      THROW.minSpeed, THROW.maxSpeed);
    label = 'Rival calls the take-out';
  } else if (rivalCounting && stonesLeft > 1 && Math.random() < 0.55) {
    // Guard the house while ahead.
    targetX = HOUSE.x - 215 + gauss() * 26 * err;
    targetY = HOUSE.y + gauss() * 46 * err;
    speed = speedForDistance(distance(SHEET.hackX, SHEET.centerY, targetX, targetY));
    label = 'Rival throws a guard';
  } else {
    // Draw to the button, or freeze beside a friendly stone.
    const freeze = rivalInHouse[0];
    targetX = freeze ? freeze.x - STONE_RADIUS * 1.6 : HOUSE.x + gauss() * 30 * err;
    targetY = freeze ? freeze.y + gauss() * 14 * err : HOUSE.y + gauss() * 38 * err;
    speed = speedForDistance(distance(SHEET.hackX, SHEET.centerY, targetX, targetY));
    label = hasHammer && stonesLeft === 1 ? 'Rival draws with the hammer' : 'Rival draws to the house';
  }

  const spin = Math.random() < 0.5 ? -1 : 1;
  // Aim off-line so the curl brings the stone back to the target.
  const curlDrift = 34;
  const aimY = targetY - spin * curlDrift;
  const angle = Math.atan2(aimY - SHEET.centerY, targetX - SHEET.hackX) + gauss() * 0.006 * err;
  const weighted = clamp(speed * (1 + gauss() * 0.028 * err), THROW.minSpeed, THROW.maxSpeed);
  return {
    angle, speed: weighted, spin, label,
    sweepPlan: Math.random() < 0.5 ? 'late' : 'early',
  };
}
