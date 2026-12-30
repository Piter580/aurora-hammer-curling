// Aurora Hammer Curling: match flow, input and the main loop.
// You skip the red stones against a rival skip over four ends; the hammer
// (last stone) passes to the team that did not score.
import { HOUSE, SHEET, STONES_PER_END, THROW, TOTAL_ENDS, VIEW, clamp, otherTeam } from './config.js';
import { anyMoving, launchStone, makeStone, previewPath, scoreEnd, stepStones, stoneSpeed } from './physics.js';
import { planRivalShot } from './ai.js';
import { RinkAudio } from './audio.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const audio = new RinkAudio();

const game = {
  state: 'title', stones: [], activeStone: null, turnTeam: 'player',
  end: 1, hammer: 'player', score: { player: 0, rival: 0 },
  stonesLeft: { player: STONES_PER_END, rival: STONES_PER_END },
  turnIndex: 0, angle: 0, power: 0.5, spin: 1, chargeDir: 1,
  sweeping: false, brushTrail: [], particles: [], preview: null,
  message: 'Welcome to Aurora Curling Club',
  hint: 'Mouse aims · hold & release sets weight · Q / E turn · hold Space to sweep',
  banner: null, lastEndResult: null, rivalPlan: null, rivalTimer: 0,
  frozen: false, mouse: { x: 900, y: SHEET.centerY, down: false, speed: 0 },
  keys: new Set(),
};

function turnOrder() {
  const first = otherTeam(game.hammer);
  return Array.from({ length: STONES_PER_END * 2 }, (_, i) => (i % 2 === 0 ? first : game.hammer));
}

function startMatch() {
  game.score = { player: 0, rival: 0 };
  game.end = 1;
  game.hammer = Math.random() < 0.5 ? 'player' : 'rival';
  startEnd();
}

function startEnd() {
  game.stones = [];
  game.brushTrail = [];
  game.particles = [];
  game.turnIndex = 0;
  game.stonesLeft = { player: STONES_PER_END, rival: STONES_PER_END };
  showBanner(`End ${game.end} — ${game.hammer === 'player' ? 'you hold' : 'rival holds'} the hammer 🔨`);
  beginTurn();
}

function beginTurn() {
  game.turnTeam = turnOrder()[game.turnIndex];
  game.activeStone = makeStone(game.turnTeam, SHEET.hackX, SHEET.centerY);
  game.stones.push(game.activeStone);
  game.sweeping = false;
  game.brushTrail = [];
  if (game.turnTeam === 'player') {
    game.state = 'aim';
    game.power = 0.5; game.angle = 0;
    const last = game.stonesLeft.player === 1;
    game.message = last && game.hammer === 'player'
      ? 'Your hammer stone — make it count!'
      : 'Your stone: aim with the mouse';
    game.hint = 'Hold mouse / Space to charge weight, release to deliver · Q / E set the turn';
  } else {
    game.state = 'rivalAim';
    game.rivalTimer = 1.5;
    game.rivalPlan = planRivalShot(game.stones, game.stonesLeft.rival, game.hammer === 'rival');
    game.message = game.rivalPlan.label + '…';
    game.hint = 'Watch the line — you will sweep your own stones, not theirs';
  }
}

function deliver(angle, speed, spin) {
  launchStone(game.activeStone, angle, speed, spin);
  game.stonesLeft[game.turnTeam]--;
  game.state = 'sliding';
  game.message = game.turnTeam === 'player'
    ? 'Away she goes — sweep to carry it farther!'
    : 'Rival stone sliding…';
  game.hint = game.turnTeam === 'player'
    ? 'Hold Space / mouse (or scrub the mouse) to sweep: less friction, straighter line'
    : 'Sweeping bends the line and adds distance — the rival knows it too';
}

function finishTurn() {
  audio.setRumble(0); audio.setSweep(false);
  game.sweeping = false;
  game.turnIndex++;
  if (game.turnIndex < STONES_PER_END * 2) { beginTurn(); return; }
  const result = scoreEnd(game.stones);
  game.lastEndResult = result;
  if (result.team) {
    game.score[result.team] += result.points;
    game.hammer = otherTeam(result.team);
  }
  audio.chime(result.team === 'player');
  game.end++;
  game.activeStone = null;
  if (game.end > TOTAL_ENDS) {
    game.state = 'matchEnd';
    game.message = 'Match complete';
    game.hint = 'Press R or click for a rematch';
  } else {
    game.state = 'endSummary';
    game.message = `End ${game.end - 1} scored`;
    game.hint = 'Click to start the next end';
  }
}

function showBanner(text) { game.banner = { text, life: 2.6 }; }

function updateSweeping(dt) {
  const stone = game.activeStone;
  if (!stone || !stone.moving) { game.sweeping = false; return; }
  if (game.turnTeam === 'player') {
    game.sweeping = game.keys.has(' ') || game.mouse.down || game.mouse.speed > 900;
  } else {
    const plan = game.rivalPlan;
    game.sweeping = plan && ((plan.sweepPlan === 'early' && stone.x < 640) ||
      (plan.sweepPlan === 'late' && stoneSpeed(stone) < 185 && stone.x > 560));
  }
  if (game.sweeping) {
    const speed = stoneSpeed(stone) || 1;
    const aheadX = stone.x + (stone.vx / speed) * 34;
    const aheadY = stone.y + (stone.vy / speed) * 34;
    game.brushTrail.push({ x: aheadX, y: aheadY });
    if (game.brushTrail.length > 130) game.brushTrail.shift();
    for (let i = 0; i < 3; i++) {
      game.particles.push({
        x: aheadX + (Math.random() - 0.5) * 44, y: aheadY + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40,
        r: 1.5 + Math.random() * 2.6, life: 0.7,
      });
    }
  } else if (game.brushTrail.length > 0 && Math.random() < 0.3) {
    game.brushTrail.shift();
  }
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.4;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  audio.setSweep(game.sweeping);
  audio.setRumble(Math.min(1, stoneSpeed(stone) / 420));
}

function update(dt) {
  if (game.banner) {
    game.banner.life -= dt;
    if (game.banner.life <= 0) game.banner = null;
  }
  if (game.frozen) return;
  if (game.state === 'aim' || game.state === 'charge') {
    if (game.state === 'charge') {
      game.power += game.chargeDir * dt * 0.85;
      if (game.power >= 1) { game.power = 1; game.chargeDir = -1; }
      if (game.power <= 0) { game.power = 0; game.chargeDir = 1; }
    }
    const speed = THROW.minSpeed + game.power * (THROW.maxSpeed - THROW.minSpeed);
    game.preview = previewPath(game.angle, speed, game.spin);
  }
  if (game.state === 'rivalAim') {
    game.rivalTimer -= dt;
    if (game.rivalTimer <= 0) {
      const plan = game.rivalPlan;
      deliver(plan.angle, plan.speed, plan.spin);
    }
  }
  if (game.state === 'sliding') {
    updateSweeping(dt);
    // Fixed substeps keep collisions stable at take-out weight.
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      stepStones(game.stones, game.activeStone, game.sweeping, dt / steps,
        (strength) => audio.clack(strength));
    }
    if (!anyMoving(game.stones)) finishTurn();
  }
  game.mouse.speed *= 0.82;
}

// ---- Input ---------------------------------------------------------------

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const pos = pointerPosition(event);
  game.mouse.speed = Math.hypot(pos.x - game.mouse.x, pos.y - game.mouse.y) * 60;
  game.mouse.x = pos.x; game.mouse.y = pos.y;
  if (game.state === 'aim') {
    game.angle = clamp(Math.atan2(pos.y - SHEET.centerY, 720), -0.17, 0.17);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  game.mouse.down = true;
  if (game.state === 'title') startMatch();
  else if (game.state === 'endSummary') startEnd();
  else if (game.state === 'matchEnd') startMatch();
  else if (game.state === 'aim') { game.state = 'charge'; game.chargeDir = 1; }
  event.preventDefault();
});

window.addEventListener('pointerup', () => {
  game.mouse.down = false;
  if (game.state === 'charge') {
    const speed = THROW.minSpeed + game.power * (THROW.maxSpeed - THROW.minSpeed);
    deliver(game.angle, speed, game.spin);
  }
});

canvas.addEventListener('wheel', (event) => {
  if (game.state === 'aim') {
    game.power = clamp(game.power - Math.sign(event.deltaY) * 0.03, 0, 1);
    event.preventDefault();
  }
}, { passive: false });

window.addEventListener('keydown', (event) => {
  audio.unlock();
  const key = event.key.toLowerCase();
  if (key === ' ') event.preventDefault();
  game.keys.add(key);
  if (key === 'm') game.hint = audio.toggleMute() ? 'Sound off (M to unmute)' : 'Sound on';
  if (key === 'r' && game.state !== 'title') startMatch();
  if (key === 'enter') {
    if (game.state === 'title' || game.state === 'matchEnd') startMatch();
    else if (game.state === 'endSummary') startEnd();
    else if (game.state === 'aim') {
      const speed = THROW.minSpeed + game.power * (THROW.maxSpeed - THROW.minSpeed);
      deliver(game.angle, speed, game.spin);
    }
  }
  if (game.state === 'aim') {
    if (key === 'q') game.spin = game.spin <= -1 ? 0 : game.spin - 1;
    if (key === 'e') game.spin = game.spin >= 1 ? 0 : game.spin + 1;
    if (key === 'arrowup') game.angle = clamp(game.angle - 0.006, -0.17, 0.17);
    if (key === 'arrowdown') game.angle = clamp(game.angle + 0.006, -0.17, 0.17);
    if (key === 'arrowleft') game.power = clamp(game.power - 0.03, 0, 1);
    if (key === 'arrowright') game.power = clamp(game.power + 0.03, 0, 1);
    if (key === ' ' && !event.repeat) { game.state = 'charge'; game.chargeDir = 1; }
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  game.keys.delete(key);
  if (key === ' ' && game.state === 'charge') {
    const speed = THROW.minSpeed + game.power * (THROW.maxSpeed - THROW.minSpeed);
    deliver(game.angle, speed, game.spin);
  }
});

// ---- Screenshot scenes -----------------------------------------------------
// ?shot=cover|aim|takeout|score freezes a real mid-game moment so the maker
// can photograph the game exactly as it renders. Normal play ignores this.

function placeStone(team, x, y, angle = 0.6) {
  const stone = makeStone(team, x, y);
  stone.delivered = true; stone.angle = angle;
  game.stones.push(stone);
  return stone;
}

function setupShot(name) {
  game.frozen = true;
  if (name === 'cover') {
    game.state = 'sliding'; game.end = 3; game.hammer = 'player';
    game.score = { player: 5, rival: 4 };
    game.stonesLeft = { player: 1, rival: 0 };
    placeStone('rival', HOUSE.x - 18, HOUSE.y + 30, 2.1);
    placeStone('player', HOUSE.x + 34, HOUSE.y - 44, 0.4);
    placeStone('rival', HOUSE.x - 74, HOUSE.y - 62, 1.2);
    placeStone('player', HOUSE.x - 118, HOUSE.y + 66, 2.8);
    placeStone('rival', 856, 300, 0.9);
    placeStone('player', 812, 452, 1.7);
    const active = placeStone('player', 742, 336, 0.2);
    active.moving = true; active.vx = 215; active.vy = 16; active.spin = 1;
    game.activeStone = active; game.turnTeam = 'player'; game.sweeping = true;
    for (let i = 0; i < 46; i++) {
      const t = i / 45;
      game.brushTrail.push({ x: 470 + t * 306, y: 392 - Math.sin(t * 2.4) * 34 - t * 22 });
    }
    for (let i = 0; i < 42; i++) {
      game.particles.push({
        x: 742 + (Math.random() - 0.2) * 90, y: 336 + (Math.random() - 0.5) * 64,
        vx: 0, vy: 0, r: 1.6 + Math.random() * 2.8, life: 0.45 + Math.random() * 0.5,
      });
    }
    game.message = 'Sweep! Carry the hammer stone to the button';
    game.hint = 'Hold Space / mouse to sweep: less friction, straighter line, more distance';
  } else if (name === 'aim') {
    game.state = 'aim'; game.end = 2; game.hammer = 'rival';
    game.score = { player: 2, rival: 3 };
    game.stonesLeft = { player: 3, rival: 3 };
    placeStone('rival', HOUSE.x - 26, HOUSE.y - 18, 1.9);
    placeStone('player', HOUSE.x + 52, HOUSE.y + 58, 0.3);
    placeStone('rival', 848, 318, 2.6);
    placeStone('player', 806, 438, 1.1);
    game.activeStone = placeStone('player', SHEET.hackX, SHEET.centerY, 0.5);
    game.turnTeam = 'player'; game.power = 0.33; game.spin = -1; game.angle = 0.038;
    const speed = THROW.minSpeed + game.power * (THROW.maxSpeed - THROW.minSpeed);
    game.preview = previewPath(game.angle, speed, game.spin);
    game.message = 'Your stone: draw around the guard to the button';
    game.hint = 'Hold mouse / Space to charge weight, release to deliver · Q / E set the turn';
  } else if (name === 'takeout') {
    game.state = 'sliding'; game.end = 4; game.hammer = 'rival';
    game.score = { player: 6, rival: 6 };
    game.stonesLeft = { player: 0, rival: 1 };
    placeStone('player', HOUSE.x + 96, HOUSE.y + 88, 2.4);
    placeStone('rival', HOUSE.x - 40, HOUSE.y + 52, 0.8);
    placeStone('player', HOUSE.x - 128, HOUSE.y - 84, 1.5);
    const active = placeStone('rival', 952, 356, 2.9);
    active.moving = true; active.vx = 330; active.vy = 26; active.spin = -1;
    game.activeStone = active; game.turnTeam = 'rival'; game.sweeping = true;
    for (let i = 0; i < 40; i++) {
      const t = i / 39;
      game.brushTrail.push({ x: 640 + t * 346, y: 402 - t * 48 + Math.sin(t * 3) * 12 });
    }
    showBanner('Rival calls the take-out!');
    game.message = 'Final end, all square — the take-out decides it';
    game.hint = 'Take-outs and draws are both worth playing: weight is everything';
  } else if (name === 'score') {
    game.state = 'endSummary'; game.end = 4; game.hammer = 'player';
    game.score = { player: 7, rival: 5 };
    game.stonesLeft = { player: 0, rival: 0 };
    game.lastEndResult = { team: 'player', points: 2 };
    placeStone('player', HOUSE.x - 12, HOUSE.y + 14, 0.7);
    placeStone('player', HOUSE.x + 44, HOUSE.y - 38, 2.2);
    placeStone('rival', HOUSE.x - 66, HOUSE.y - 54, 1.4);
    placeStone('rival', 866, 452, 2.9);
    game.message = 'End 3 scored';
    game.hint = 'Click to start the next end';
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot);
else {
  // Decorative stones behind the title card.
  placeStone('player', HOUSE.x - 20, HOUSE.y + 24, 0.8);
  placeStone('rival', HOUSE.x + 48, HOUSE.y - 40, 2.0);
  placeStone('player', 842, 322, 1.6);
  placeStone('rival', 796, 446, 2.7);
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  drawScene(ctx, game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
