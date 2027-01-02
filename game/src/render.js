// All drawing: aurora arena, glossy ice sheet, house, granite stones,
// brooms, broadcast scoreboard, skip's-call bar and celebration overlays.
import { HOUSE, OPPONENTS, SHEET, STONE_RADIUS, STONES_PER_END, TEAMS, TOTAL_ENDS, VIEW, distance } from './config.js';
import { inHouse, liveStones } from './physics.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
const DISPLAY = '"Arial Black", "Segoe UI", system-ui, sans-serif';

// Deterministic speckle so ice texture and granite never flicker.
function seeded(count, seedStart, make) {
  let seed = seedStart;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  return Array.from({ length: count }, () => make(rand));
}
const PEBBLES = seeded(1400, 1234567, (rand) => ({
  x: SHEET.left + rand() * (SHEET.right - SHEET.left),
  y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
  r: 0.6 + rand() * 1.7, a: 0.05 + rand() * 0.16,
}));
const STARS = seeded(150, 987654, (rand) => ({
  x: rand() * VIEW.width, y: rand() * 150, r: 0.7 + rand() * 1.6, a: 0.25 + rand() * 0.7,
}));
const CROWD = seeded(420, 555111, (rand) => ({
  x: rand() * VIEW.width, y: rand(), r: 2 + rand() * 2.6,
  c: ['#7fe3f2', '#f2b234', '#ff8a7a', '#cfe6f7', '#8be9c9'][Math.floor(rand() * 5)],
}));

export function drawScene(ctx, game, now) {
  drawArena(ctx, now);
  drawSheet(ctx, now);
  drawHouse(ctx, now);
  if (game.state === 'replay' && game.replay) {
    drawReplayFrame(ctx, game, now);
  } else {
    drawBrushTrail(ctx, game);
    if (game.state === 'aim' || game.state === 'charge') drawAimPreview(ctx, game, now);
    drawShotRock(ctx, game, now);
    for (const stone of liveStones(game.stones)) drawStone(ctx, stone, game);
    if (game.activeStone && game.activeStone.moving) drawSweepers(ctx, game, now);
  }
  drawScoreboard(ctx, game, now);
  drawBottomBar(ctx, game, now);
  if (game.state === 'replay' && game.replay) drawReplayBar(ctx, game);
  if (game.toast) drawToast(ctx, game.toast);
  if (game.banner) drawBanner(ctx, game.banner);
  if (game.state === 'title') drawTitle(ctx, game, now);
  if (game.state === 'endSummary') drawEndSummary(ctx, game);
  if (game.state === 'matchEnd') drawMatchEnd(ctx, game);
  drawConfetti(ctx, game);
}

// ---- Arena: night sky, aurora curtains, floodlights, crowd ---------------
function drawArena(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#050d1f'); grad.addColorStop(0.5, '#0a1e3a'); grad.addColorStop(1, '#04101f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const s of STARS) {
    ctx.fillStyle = `rgba(220,240,255,${s.a * (0.7 + 0.3 * Math.sin(now / 700 + s.x))})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  // Aurora curtains: layered translucent ribbons with a soft lower edge.
  const bands = [
    ['rgba(52,255,190,', 8, 0.55], ['rgba(64,200,255,', 30, 0.42],
    ['rgba(150,110,255,', 52, 0.32], ['rgba(52,255,190,', 74, 0.20],
  ];
  bands.forEach(([color, baseY, alpha], band) => {
    ctx.beginPath();
    for (let x = -40; x <= VIEW.width + 40; x += 26) {
      const y = baseY + Math.sin(x / 230 + now / 2600 + band * 1.6) * 15
        + Math.sin(x / 83 - now / 1700 + band) * 5;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = VIEW.width + 40; x >= -40; x -= 26) {
      const y = baseY + 34 + band * 9 + Math.sin(x / 230 + now / 2600 + band * 1.6) * 15;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const fill = ctx.createLinearGradient(0, baseY - 12, 0, baseY + 72);
    fill.addColorStop(0, `${color}${alpha})`); fill.addColorStop(1, `${color}0)`);
    ctx.fillStyle = fill; ctx.fill();
  });
  // Floodlight glows in the corners.
  for (const fx of [70, VIEW.width - 70]) {
    const glow = ctx.createRadialGradient(fx, 24, 4, fx, 24, 240);
    glow.addColorStop(0, 'rgba(200,235,255,0.35)'); glow.addColorStop(1, 'rgba(200,235,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(fx - 240, 0, 480, 260);
  }
  // Crowd dots along the very top and bottom edges.
  for (const p of CROWD) {
    const top = p.y < 0.5;
    ctx.fillStyle = p.c; ctx.globalAlpha = 0.16 + (p.y % 0.5) * 0.5;
    ctx.beginPath();
    ctx.arc(p.x, top ? 6 + (p.y * 2) * 26 : VIEW.height - 6 - ((p.y - 0.5) * 2) * 26, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- Ice sheet -------------------------------------------------------------
function drawSheet(ctx, now) {
  const { left, right, top, bottom, centerY } = SHEET;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 10;
  const board = ctx.createLinearGradient(0, top - 22, 0, bottom + 22);
  board.addColorStop(0, '#155e7a'); board.addColorStop(0.5, '#0d3d5c'); board.addColorStop(1, '#082a44');
  ctx.fillStyle = board;
  roundRect(ctx, left - 22, top - 22, right - left + 44, bottom - top + 44, 24); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(127,227,242,0.65)'; ctx.lineWidth = 2.5;
  roundRect(ctx, left - 22, top - 22, right - left + 44, bottom - top + 44, 24); ctx.stroke();
  // Sponsor strip on the top board.
  ctx.save();
  ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center';
  const ads = ['AURORA CURLING CLUB', '★ NORTHERN LIGHTS CLASSIC ★', 'SWEEP HARD', 'HAMMER TIME'];
  ads.forEach((ad, i) => {
    ctx.fillStyle = ['#bdf3ff', '#f2b234', '#bdf3ff', '#ff9d8a'][i];
    ctx.fillText(ad, 250 + i * 265, top - 5);
  });
  ctx.restore();

  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 14); ctx.clip();
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#d9edfb'); ice.addColorStop(0.35, '#eef7fe');
  ice.addColorStop(0.65, '#cfe7f8'); ice.addColorStop(1, '#e6f3fc');
  ctx.fillStyle = ice; ctx.fillRect(left, top, right - left, bottom - top);
  // Diagonal gloss sheen drifting slowly, like polished arena ice.
  const sheenX = left + ((now / 90) % 1500) - 300;
  const sheen = ctx.createLinearGradient(sheenX, top, sheenX + 340, bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(left, top, right - left, bottom - top);
  // Lengthwise lanes and skate arcs.
  for (let i = 0; i < 13; i++) {
    const y = top + 20 + i * 36;
    ctx.strokeStyle = `rgba(110,165,210,${0.10 + (i % 3) * 0.05})`;
    ctx.lineWidth = 9; ctx.beginPath();
    ctx.moveTo(left, y); ctx.bezierCurveTo(420, y - 12, 820, y + 12, right, y - 5); ctx.stroke();
  }
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(80,125,175,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Centre-ice crest.
  ctx.save();
  ctx.translate(545, centerY);
  ctx.strokeStyle = 'rgba(21,94,122,0.20)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 104, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 88, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(21,94,122,0.20)'; ctx.textAlign = 'center';
  ctx.font = `900 47px ${DISPLAY}`;
  ctx.fillText('AURORA', 0, -4);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText('🔨  CURLING CLUB  🔨', 0, 32);
  ctx.restore();
  ctx.restore();

  // Lines: hog, tee, back, centre.
  line(ctx, SHEET.hogX, top, SHEET.hogX, bottom, '#d63a2f', 6);
  line(ctx, HOUSE.x, top, HOUSE.x, bottom, 'rgba(21,80,120,0.55)', 3);
  line(ctx, SHEET.backX, top, SHEET.backX, bottom, 'rgba(21,80,120,0.7)', 4);
  line(ctx, left, centerY, right, centerY, 'rgba(21,80,120,0.35)', 2);
  ctx.fillStyle = 'rgba(160,30,25,0.9)';
  ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, top + 24);
  ctx.fillStyle = 'rgba(21,80,120,0.85)';
  ctx.fillText('BACK LINE', SHEET.backX - 8, bottom - 14);
  ctx.fillText('TEE LINE', HOUSE.x, bottom - 14);
  // The hack, a proper starting block.
  const hack = ctx.createLinearGradient(SHEET.hackX - 30, 0, SHEET.hackX - 6, 0);
  hack.addColorStop(0, '#0d3d5c'); hack.addColorStop(1, '#1b7fa8');
  ctx.fillStyle = hack;
  roundRect(ctx, SHEET.hackX - 30, centerY - 26, 16, 52, 5); ctx.fill();
  ctx.fillStyle = 'rgba(21,80,120,0.85)';
  ctx.fillText('HACK', SHEET.hackX - 22, centerY + 56);
}

function drawHouse(ctx, now) {
  const glow = ctx.createRadialGradient(HOUSE.x, HOUSE.y, 20, HOUSE.x, HOUSE.y, HOUSE.rings[0] + 46);
  glow.addColorStop(0, 'rgba(90,180,255,0.28)'); glow.addColorStop(1, 'rgba(90,180,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, HOUSE.rings[0] + 46, 0, Math.PI * 2); ctx.fill();
  const rings = [
    ['#1c63c9', '#0d3f8a'], ['#ffffff', '#d9e9f5'],
    ['#e23b3b', '#a81f28'], ['#ffffff', '#e8f2fa'],
  ];
  HOUSE.rings.forEach((radius, i) => {
    const g = ctx.createRadialGradient(
      HOUSE.x - radius * 0.35, HOUSE.y - radius * 0.4, radius * 0.15,
      HOUSE.x, HOUSE.y, radius);
    g.addColorStop(0, rings[i][0]); g.addColorStop(1, rings[i][1]);
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(10,40,80,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  });
  // Button, gently pulsing.
  const pulse = 6 + Math.sin(now / 420) * 1.4;
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, pulse, 0, Math.PI * 2);
  ctx.fillStyle = '#e23b3b'; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(13,61,92,0.95)';
  ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE · 12 FT', HOUSE.x, HOUSE.y - HOUSE.rings[0] - 14);
}

// Gold halo on the stone currently counting most: the shot rock.
function drawShotRock(ctx, game, now) {
  const counted = liveStones(game.stones)
    .filter((s) => inHouse(s) && s !== game.activeStone)
    .sort((a, b) => distance(a.x, a.y, HOUSE.x, HOUSE.y) - distance(b.x, b.y, HOUSE.x, HOUSE.y));
  if (!counted.length) return;
  const best = counted[0];
  const r = STONE_RADIUS + 9 + Math.sin(now / 300) * 2.5;
  ctx.save();
  ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 3.5;
  ctx.setLineDash([8, 6]); ctx.lineDashOffset = -now / 40;
  ctx.beginPath(); ctx.arc(best.x, best.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#f2b234';
  roundRect(ctx, best.x - 44, best.y - STONE_RADIUS - 34, 88, 21, 10); ctx.fill();
  ctx.fillStyle = '#3a2a05'; ctx.font = `900 12px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('★ SHOT ROCK', best.x, best.y - STONE_RADIUS - 19);
  ctx.restore();
}

// ---- Slow-motion replay -----------------------------------------------------
function replayFrame(game) {
  const frames = game.replay.frames;
  return frames[Math.max(0, Math.min(frames.length - 1, Math.floor(game.replay.t)))];
}
function drawReplayFrame(ctx, game, now) {
  const frame = replayFrame(game);
  const ghost = { ...game, brushTrail: frame.trail, particles: [] };
  drawBrushTrail(ctx, ghost);
  for (const s of frame.stones) {
    drawStone(ctx, s, s.active ? { activeStone: s } : null);
  }
  const active = frame.stones.find((s) => s.active);
  if (active && active.moving) {
    drawSweepers(ctx, { activeStone: active, sweeping: frame.sweeping }, now);
  }
  // Letterbox bars sell the broadcast replay.
  ctx.fillStyle = 'rgba(2,8,18,0.88)';
  ctx.fillRect(0, 128, VIEW.width, 16);
  ctx.fillRect(0, 614, VIEW.width, 16);
}
function drawReplayBar(ctx, game) {
  const frames = game.replay.frames;
  const progress = Math.min(1, game.replay.t / Math.max(1, frames.length - 1));
  const x = 340, y = 596, w = 600;
  ctx.save();
  ctx.fillStyle = 'rgba(6,20,40,0.92)';
  roundRect(ctx, x - 18, y - 34, w + 36, 52, 14); ctx.fill();
  ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f2b234'; ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(`🎬 SLOW-MO REPLAY ×0.28${game.replay.call ? ' · ' + game.replay.call : ''}`, x, y - 12);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, x, y, w, 9, 5); ctx.fill();
  ctx.fillStyle = '#f2b234';
  roundRect(ctx, x, y, Math.max(10, w * progress), 9, 5); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x + w * progress, y + 4.5, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Achievement badge toast, sliding in under the scoreboard.
function drawToast(ctx, toast) {
  const slide = Math.min(1, (3.4 - toast.life) * 4, toast.life * 2);
  const x = VIEW.width - 356 + (1 - slide) * 380, y = 140;
  ctx.save();
  ctx.globalAlpha = Math.min(1, slide + 0.2);
  const g = ctx.createLinearGradient(x, y, x + 330, y + 74);
  g.addColorStop(0, 'rgba(58,42,5,0.96)'); g.addColorStop(1, 'rgba(20,32,54,0.96)');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, 330, 74, 16); ctx.fill();
  ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.font = '34px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(toast.icon, x + 42, y + 50);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2b234'; ctx.font = `900 12px ${FONT}`;
  ctx.fillText('★ ACHIEVEMENT UNLOCKED', x + 82, y + 26);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 20px ${FONT}`;
  ctx.fillText(toast.title, x + 82, y + 50);
  ctx.fillStyle = '#cfe6f7'; ctx.font = `600 13px ${FONT}`;
  ctx.fillText(toast.desc, x + 82, y + 68);
  ctx.restore();
}

// The swept path stays visible as a polished, glowing trail.
function drawBrushTrail(ctx, game) {
  const trail = game.brushTrail;
  if (trail.length > 1) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [width, alpha] of [[30, 0.10], [20, 0.22], [11, 0.4]]) {
      for (let i = 1; i < trail.length; i++) {
        const fade = i / trail.length;
        ctx.strokeStyle = `rgba(140,230,255,${alpha * fade})`;
        ctx.lineWidth = width * fade + 3;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
      }
    }
    ctx.restore();
  }
  for (const p of game.particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.9})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawAimPreview(ctx, game, now) {
  const preview = game.preview;
  if (!preview) return;
  ctx.save();
  // Glowing dotted curl line.
  preview.points.forEach((point, i) => {
    if (i % 2) return;
    const t = i / preview.points.length;
    ctx.fillStyle = `rgba(255,140,40,${0.35 + 0.6 * t})`;
    ctx.beginPath(); ctx.arc(point.x, point.y, 3 + t * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.5 * t})`;
    ctx.beginPath(); ctx.arc(point.x, point.y, 1.6, 0, Math.PI * 2); ctx.fill();
  });
  // Ghost stone where it would come to rest, with a target ring.
  ctx.globalAlpha = 0.55;
  drawStoneBody(ctx, preview.restX, preview.restY, TEAMS.player, 0.6);
  ctx.globalAlpha = 1;
  const r = STONE_RADIUS + 10 + Math.sin(now / 280) * 2.5;
  ctx.strokeStyle = '#ff8c28'; ctx.lineWidth = 3.5;
  ctx.setLineDash([9, 6]); ctx.lineDashOffset = -now / 36;
  ctx.beginPath(); ctx.arc(preview.restX, preview.restY, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  const feet = Math.max(0, (distance(preview.restX, preview.restY, HOUSE.x, HOUSE.y) / 20.3)).toFixed(1);
  ctx.fillStyle = '#7a3c05'; ctx.font = `900 14px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(`${feet} FT FROM BUTTON`, preview.restX, preview.restY - STONE_RADIUS - 20);
  ctx.restore();
}

export function drawStone(ctx, stone, game) {
  // Motion streaks behind a sliding stone.
  if (stone.moving) {
    const speed = Math.hypot(stone.vx, stone.vy) || 1;
    const ux = stone.vx / speed, uy = stone.vy / speed;
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 1; i <= 4; i++) {
      ctx.strokeStyle = `rgba(120,190,235,${0.30 - i * 0.06})`;
      ctx.lineWidth = STONE_RADIUS * (1.5 - i * 0.24);
      ctx.beginPath();
      ctx.moveTo(stone.x - ux * i * 15, stone.y - uy * i * 15);
      ctx.lineTo(stone.x - ux * (i * 15 + 13), stone.y - uy * (i * 15 + 13));
      ctx.stroke();
    }
    ctx.restore();
  }
  const isActive = game && stone === game.activeStone && stone.moving;
  drawStoneBody(ctx, stone.x, stone.y, TEAMS[stone.team], stone.angle, stone.id, isActive);
}

function drawStoneBody(ctx, x, y, team, angle, id = 1, highlighted = false) {
  ctx.save();
  ctx.translate(x, y);
  if (highlighted) {
    const halo = ctx.createRadialGradient(0, 0, STONE_RADIUS, 0, 0, STONE_RADIUS + 22);
    halo.addColorStop(0, 'rgba(255,180,60,0.5)'); halo.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS + 22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,30,55,0.38)';
  ctx.beginPath(); ctx.ellipse(4, 8, STONE_RADIUS, STONE_RADIUS * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(-7, -8, 3, 0, 0, STONE_RADIUS + 2);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.5, '#d3dde6'); body.addColorStop(1, '#7d93a7');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(25,45,70,0.6)'; ctx.lineWidth = 1.8; ctx.stroke();
  // Granite speckle, fixed per stone.
  const speck = seeded(26, id * 7919 + 13, (rand) => ({
    a: rand() * Math.PI * 2, d: rand() * (STONE_RADIUS - 3), r: 0.7 + rand() * 1.3,
  }));
  ctx.fillStyle = 'rgba(70,95,120,0.5)';
  for (const s of speck) {
    ctx.beginPath();
    ctx.arc(Math.cos(s.a) * s.d, Math.sin(s.a) * s.d, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Running band.
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS - 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(80,105,132,0.85)'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS - 9.5, 0, Math.PI * 2);
  ctx.strokeStyle = team.color; ctx.lineWidth = 2.6; ctx.stroke();
  // Coloured handle with grip, rotating with the stone's curl.
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(10,25,45,0.35)';
  roundRect(ctx, -12, -3.5, 24, 10, 5); ctx.fill();
  const handle = ctx.createLinearGradient(-12, 0, 12, 0);
  handle.addColorStop(0, team.light); handle.addColorStop(0.5, team.color); handle.addColorStop(1, team.dark);
  ctx.fillStyle = handle;
  roundRect(ctx, -12.5, -5, 25, 10, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-8, -2.6); ctx.lineTo(8, -2.6); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Two brooms working just ahead of the sliding stone, team-coloured heads.
function drawSweepers(ctx, game, now) {
  const stone = game.activeStone;
  const team = TEAMS[stone.team];
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const sweeping = game.sweeping;
  for (const side of [-1, 1]) {
    const ahead = STONE_RADIUS + 20;
    const sway = sweeping ? Math.sin(now / 48 + side * 2.2) * 17 : side * 7;
    const bx = stone.x + ux * ahead - uy * (side * 22 + sway * 0.4);
    const by = stone.y + uy * ahead + ux * (side * 22 + sway * 0.4);
    ctx.save(); ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2 + (sweeping ? Math.sin(now / 48 + side) * 0.38 : 0));
    ctx.fillStyle = 'rgba(10,30,55,0.3)';
    roundRect(ctx, -19, 3, 40, 11, 5); ctx.fill();
    const head = ctx.createLinearGradient(-20, 0, 20, 0);
    head.addColorStop(0, team.light); head.addColorStop(0.5, team.color); head.addColorStop(1, team.dark);
    ctx.fillStyle = sweeping ? head : team.dark;
    roundRect(ctx, -20, -6, 40, 12, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = 1.8;
    for (let i = -17; i <= 17; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i + (sweeping ? 4 : 0), 14); ctx.stroke();
    }
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(side * 19, -50); ctx.stroke();
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(side * 19, -50); ctx.stroke();
    ctx.restore();
  }
  if (sweeping) {
    ctx.save();
    ctx.translate(stone.x, stone.y - 62);
    ctx.rotate(Math.sin(now / 120) * 0.05);
    ctx.fillStyle = '#f2b234';
    roundRect(ctx, -58, -19, 116, 36, 18); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#3a2a05'; ctx.font = `900 22px ${DISPLAY}`; ctx.textAlign = 'center';
    ctx.fillText('SWEEP!', 0, 8);
    ctx.restore();
  }
}

// ---- Broadcast scoreboard ---------------------------------------------------
function panel(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(13,38,68,0.96)'); g.addColorStop(1, 'rgba(6,20,40,0.96)');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(127,227,242,0.55)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 13); ctx.stroke();
}

function drawScoreboard(ctx, game, now) {
  panel(ctx, 40, 40, 1200, 86);
  ctx.textAlign = 'left';
  const title = ctx.createLinearGradient(66, 0, 470, 0);
  title.addColorStop(0, '#7fe3f2'); title.addColorStop(0.55, '#ffffff'); title.addColorStop(1, '#f2b234');
  ctx.fillStyle = title; ctx.font = `900 30px ${DISPLAY}`;
  ctx.fillText('AURORA HAMMER CURLING', 66, 80);
  ctx.fillStyle = '#9fc6e8'; ctx.font = `700 15px ${FONT}`;
  const opp = OPPONENTS[Math.min(game.stage || 0, OPPONENTS.length - 1)];
  const stageLine = game.mode === 'hotseat'
    ? '👥 2P HOTSEAT · red vs teal'
    : game.mode === 'quick'
      ? `⚡ QUICK MATCH vs ${opp.name}`
      : `🏆 ${opp.stage} vs ${opp.name} · ${opp.title}`;
  ctx.fillText(stageLine, 68, 106);
  // Ice report chip: conditions change every end and bend every plan.
  if (game.ice) {
    ctx.fillStyle = 'rgba(127,227,242,0.16)';
    roundRect(ctx, 466, 88, 196, 28, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(127,227,242,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#bdf3ff'; ctx.font = `900 13px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(`❄ ${game.ice.label}`, 564, 107);
    ctx.textAlign = 'left';
  }

  // End pips in the middle.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc6e8'; ctx.font = `900 14px ${FONT}`;
  ctx.fillText('END', 640, 66);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 34px ${DISPLAY}`;
  ctx.fillText(`${Math.min(game.end, TOTAL_ENDS)} / ${TOTAL_ENDS}`, 640, 100);
  for (let i = 0; i < TOTAL_ENDS; i++) {
    ctx.beginPath(); ctx.arc(604 + i * 24, 114, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < game.end - 1 ? '#57c785' : i === game.end - 1 ? '#f2b234' : 'rgba(255,255,255,0.2)';
    ctx.fill();
  }
  drawTeamCard(ctx, game, 'player', 724, now);
  drawTeamCard(ctx, game, 'rival', 982, now);
}

function drawTeamCard(ctx, game, teamId, x, now) {
  const team = TEAMS[teamId];
  const active = game.turnTeam === teamId && game.state !== 'title';
  ctx.save();
  ctx.fillStyle = active ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.05)';
  roundRect(ctx, x, 50, 238, 66, 12); ctx.fill();
  ctx.strokeStyle = active ? team.color : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = active ? 2.6 : 1.4;
  roundRect(ctx, x, 50, 238, 66, 12); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(x + 22, 72, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 20px ${DISPLAY}`;
  const displayName = teamId === 'rival'
    ? (game.mode === 'hotseat' ? 'PLAYER 2' : OPPONENTS[Math.min(game.stage || 0, OPPONENTS.length - 1)].name)
    : (game.mode === 'hotseat' ? 'PLAYER 1' : team.name);
  ctx.fillText(displayName, x + 40, 79);
  if (game.hammer === teamId) {
    const bob = Math.sin(now / 380) * 1.6;
    ctx.fillStyle = '#f2b234';
    roundRect(ctx, x + 118, 58 + bob, 108, 27, 13); ctx.fill();
    ctx.fillStyle = '#3a2a05'; ctx.font = `900 14px ${FONT}`;
    ctx.fillText('🔨 HAMMER', x + 128, 77 + bob);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = `900 40px ${DISPLAY}`;
  ctx.fillText(String(game.score[teamId]), x + 18, 112);
  // Stones remaining as little granite icons.
  const left = game.stonesLeft[teamId];
  for (let i = 0; i < STONES_PER_END; i++) {
    const sx = x + 84 + i * 25, sy = 101;
    ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? '#e8eef4' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = i < left ? team.color : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2.4; ctx.stroke();
    if (i < left) {
      ctx.fillStyle = team.color;
      roundRect(ctx, sx - 6, sy - 2.4, 12, 4.8, 2.4); ctx.fill();
    }
  }
  ctx.restore();
}

// ---- Bottom bar: message, skip's call, weight meter / live speed ------------
function drawBottomBar(ctx, game, now) {
  panel(ctx, 40, 630, 1200, 76);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = `900 22px ${FONT}`;
  ctx.fillText(game.message, 66, 663);
  ctx.fillStyle = '#9fc6e8'; ctx.font = `600 15px ${FONT}`;
  ctx.fillText(game.hint, 66, 690);
  if (game.state === 'aim' || game.state === 'charge') {
    drawPowerMeter(ctx, game);
  } else if (game.shotCall) {
    drawShotCall(ctx, game, now);
  }
}

// The skip's tactical call for the stone in hand.
function drawShotCall(ctx, game, now) {
  const x = 806, y = 642, w = 408, h = 52;
  ctx.save();
  ctx.fillStyle = 'rgba(242,178,52,0.16)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,178,52,0.8)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.fillStyle = '#f2b234'; ctx.font = `900 13px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('📣 SKIP’S CALL', x + 16, y + 21);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 19px ${FONT}`;
  ctx.fillText(game.shotCall, x + 16, y + 44);
  if (game.activeStone && game.activeStone.moving) {
    const mph = (Math.hypot(game.activeStone.vx, game.activeStone.vy) / 14.7).toFixed(1);
    ctx.textAlign = 'right'; ctx.fillStyle = '#7fe3f2'; ctx.font = `900 17px ${FONT}`;
    ctx.fillText(`${mph} MPH`, x + w - 16, y + 33);
  }
  void now;
  ctx.restore();
}

// Weight meter: guard, draw and take-out zones with a live needle.
function drawPowerMeter(ctx, game) {
  const x = 760, y = 652, w = 454, h = 22;
  ctx.fillStyle = '#f2b234'; ctx.font = `900 13px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(game.shotCall ? `📣 ${game.shotCall}` : 'WEIGHT', x, y - 8);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57c785'); grad.addColorStop(0.55, '#f2b234'); grad.addColorStop(1, '#e23b3b');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.save();
  roundRect(ctx, x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, Math.max(14, w * game.power), h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, Math.max(14, w * game.power), 7);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  for (const t of [0.34, 0.72]) line(ctx, x + w * t, y, x + w * t, y + h, 'rgba(6,20,40,0.7)', 2.5);
  // Needle.
  const nx = x + w * game.power;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx - 7, y - 4); ctx.lineTo(nx + 7, y - 4); ctx.lineTo(nx, y + 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#dbeeff'; ctx.font = `900 13px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('GUARD', x + w * 0.17, y + 40);
  ctx.fillText('DRAW', x + w * 0.53, y + 40);
  ctx.fillText('TAKE-OUT', x + w * 0.86, y + 40);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = `900 15px ${FONT}`;
  const spinLabel = game.spin < 0 ? '↺ in-turn' : game.spin > 0 ? '↻ out-turn' : 'no turn';
  ctx.fillText(spinLabel, x + w, y - 8);
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, banner.life);
  ctx.font = `900 28px ${DISPLAY}`;
  const w = Math.max(520, ctx.measureText(banner.text).width + 90);
  const g = ctx.createLinearGradient(640 - w / 2, 0, 640 + w / 2, 0);
  g.addColorStop(0, 'rgba(13,61,92,0.94)'); g.addColorStop(0.5, 'rgba(21,94,122,0.94)');
  g.addColorStop(1, 'rgba(13,61,92,0.94)');
  ctx.fillStyle = g;
  roundRect(ctx, 640 - w / 2, 168, w, 58, 18); ctx.fill();
  ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText(banner.text, 640, 207);
  ctx.restore();
}

// ---- Overlays ---------------------------------------------------------------
function overlay(ctx) {
  ctx.fillStyle = 'rgba(4,14,28,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 320, 158, 640, 404);
  ctx.textAlign = 'center';
}

function drawTitle(ctx, game, now) {
  overlay(ctx);
  ctx.fillStyle = '#7fe3f2'; ctx.font = `900 19px ${FONT}`;
  ctx.fillText('★  A U R O R A   C U R L I N G   C L U B  ★', 640, 214);
  const title = ctx.createLinearGradient(400, 0, 880, 0);
  title.addColorStop(0, '#7fe3f2'); title.addColorStop(0.5, '#ffffff'); title.addColorStop(1, '#f2b234');
  ctx.fillStyle = title; ctx.font = `900 54px ${DISPLAY}`;
  ctx.fillText('HAMMER & HOUSE', 640, 272);
  ctx.fillStyle = '#cfe6f7'; ctx.font = `600 19px ${FONT}`;
  ctx.fillText('Climb the Northern Lights Classic: three skips, changing ice,', 640, 306);
  ctx.fillText('slow-mo replays and badges for the shots that matter.', 640, 332);
  // Tournament ladder: beaten skips dim, the next one glows.
  OPPONENTS.forEach((opp, i) => {
    const x = 408 + i * 168, y = 352;
    const beaten = i < (game.stage || 0) || game.champion;
    const next = i === (game.stage || 0) && !game.champion;
    ctx.save();
    ctx.globalAlpha = beaten ? 0.45 : 1;
    ctx.fillStyle = next ? 'rgba(242,178,52,0.22)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, x, y, 152, 76, 14); ctx.fill();
    ctx.strokeStyle = next ? '#f2b234' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = next ? 2.8 : 1.6; ctx.stroke();
    ctx.fillStyle = opp.color;
    ctx.beginPath(); ctx.arc(x + 76, y + 26, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = `900 17px ${DISPLAY}`;
    ctx.fillText(beaten ? `${opp.name} ✓` : opp.name, x + 76, y + 58);
    ctx.fillStyle = '#9fc6e8'; ctx.font = `800 11px ${FONT}`;
    ctx.fillText(opp.stage, x + 76, y + 72);
    ctx.restore();
    if (i < OPPONENTS.length - 1) {
      ctx.fillStyle = '#7fe3f2'; ctx.font = `900 22px ${FONT}`;
      ctx.fillText('›', x + 160, y + 46);
    }
  });
  // Three mode buttons.
  const bob = Math.sin(now / 360) * 2;
  const buttons = [
    ['🏆 TOURNAMENT', 356, '#f2b234', '#3a2a05'],
    ['⚡ QUICK MATCH', 556, 'rgba(255,255,255,0.14)', '#ffffff'],
    ['👥 2P HOTSEAT', 776, 'rgba(255,255,255,0.14)', '#ffffff'],
  ];
  for (const [label, x, fill, ink] of buttons) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, 452 + (label.includes('TOURNAMENT') ? bob : 0), 188, 52, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = ink; ctx.font = `900 18px ${DISPLAY}`;
    ctx.fillText(label, x + 94, 485 + (label.includes('TOURNAMENT') ? bob : 0));
  }
  ctx.fillStyle = '#9fc6e8'; ctx.font = `600 15px ${FONT}`;
  ctx.fillText('Mouse aims · hold & release sets weight · Q / E turn · hold Space to sweep · V slow-mo replay', 640, 540);
}

function drawScoreTable(ctx, game, cy) {
  const ends = game.endScores || [];
  const x = 640 - (TOTAL_ENDS * 64 + 120) / 2;
  ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc6e8';
  ctx.fillText('END', x + 30, cy);
  for (let i = 0; i < TOTAL_ENDS; i++) ctx.fillText(String(i + 1), x + 120 + i * 64, cy);
  ctx.fillText('TOTAL', x + 120 + TOTAL_ENDS * 64, cy);
  for (const [row, teamId] of [[0, 'player'], [1, 'rival']]) {
    const y = cy + 30 + row * 30;
    ctx.fillStyle = TEAMS[teamId].color; ctx.font = `900 16px ${FONT}`;
    const rowName = teamId === 'rival'
      ? (game.mode === 'hotseat' ? 'P2' : OPPONENTS[Math.min(game.stage || 0, OPPONENTS.length - 1)].name)
      : (game.mode === 'hotseat' ? 'P1' : 'YOU');
    ctx.fillText(rowName, x + 30, y);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < TOTAL_ENDS; i++) {
      const entry = ends[i];
      const value = entry && entry.team === teamId ? entry.points : entry ? 0 : '·';
      ctx.fillText(String(value), x + 120 + i * 64, y);
    }
    ctx.font = `900 20px ${DISPLAY}`;
    ctx.fillText(String(game.score[teamId]), x + 120 + TOTAL_ENDS * 64, y);
  }
}

function drawEndSummary(ctx, game) {
  overlay(ctx);
  const result = game.lastEndResult;
  ctx.fillStyle = '#7fe3f2'; ctx.font = `900 19px ${FONT}`;
  ctx.fillText(`END ${game.end - 1} COMPLETE`, 640, 226);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 46px ${DISPLAY}`;
  const headline = !result || !result.team ? 'Blank end — no score'
    : result.team === 'player' ? `🎉 You score ${result.points}!` : `Rival scores ${result.points}`;
  ctx.fillText(headline, 640, 284);
  drawScoreTable(ctx, game, 336);
  ctx.fillStyle = '#cfe6f7'; ctx.font = `700 19px ${FONT}`;
  ctx.fillText(game.hammer === 'player' ? 'You hold the hammer 🔨' : 'Rival holds the hammer 🔨', 640, 468);
  ctx.fillStyle = '#f2b234'; ctx.font = `900 24px ${DISPLAY}`;
  ctx.fillText(`▶ Click for end ${game.end}`, 640, 520);
}

function drawMatchEnd(ctx, game) {
  overlay(ctx);
  const won = game.score.player > game.score.rival;
  const tied = game.score.player === game.score.rival;
  const opp = OPPONENTS[Math.min(game.stage || 0, OPPONENTS.length - 1)];
  ctx.fillStyle = '#7fe3f2'; ctx.font = `900 19px ${FONT}`;
  ctx.fillText(game.mode === 'tournament'
    ? `🏆  NORTHERN LIGHTS CLASSIC · ${game.champion && won ? 'GRAND FINAL' : opp.stage}  🏆`
    : '🏆  MATCH COMPLETE  🏆', 640, 216);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 46px ${DISPLAY}`;
  const headline = game.mode === 'hotseat'
    ? (tied ? 'Honours even!' : won ? 'Player 1 wins!' : 'Player 2 wins!')
    : tied ? 'Honours even!'
      : won ? (game.champion ? '👑 NORTHERN CHAMPION!' : `You beat ${game.advanced ? OPPONENTS[game.stage - 1].name : opp.name}!`)
        : `${opp.name} takes the match`;
  ctx.fillText(headline, 640, 272);
  drawScoreTable(ctx, game, 318);
  // Match report: the numbers behind the result, plus badges earned.
  const s = game.stats || { playerShots: 0, playerInHouse: 0, takeouts: 0, steals: 0, bestEnd: 0 };
  const pct = s.playerShots ? Math.round(100 * s.playerInHouse / s.playerShots) : 0;
  ctx.fillStyle = '#cfe6f7'; ctx.font = `700 17px ${FONT}`;
  if (game.mode !== 'hotseat') {
    ctx.fillText(`📊 In the house ${pct}% · take-outs ${s.takeouts} · steals ${s.steals} · best end ${s.bestEnd}`, 640, 446);
  }
  const badges = [...(game.achievements || [])];
  if (badges.length) {
    ctx.fillStyle = '#f2b234'; ctx.font = `900 15px ${FONT}`;
    ctx.fillText(`★ BADGES (${badges.length})`, 640, 478);
    ctx.font = '26px sans-serif';
    ctx.fillText(badges.map((b) => ({ button: '🎯', takeout: '💥', double: '💥💥', steal: '🥷', bigend: '🔥', hammerhero: '🔨', champion: '🏆' }[b] || '★')).join('  '), 640, 508);
  }
  ctx.fillStyle = '#f2b234'; ctx.font = `900 23px ${DISPLAY}`;
  ctx.fillText(game.mode === 'tournament' && game.advanced
    ? `▶ Click to face ${opp.name} in the ${opp.stage}`
    : '▶ Click or press R for a rematch · V replay', 640, 544);
}

function drawConfetti(ctx, game) {
  for (const p of game.confetti || []) {
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function line(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
