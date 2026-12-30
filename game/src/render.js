// All drawing: arena, ice sheet, house, stones, brooms, scoreboard, overlays.
import { HOUSE, SHEET, STONE_RADIUS, STONES_PER_END, TEAMS, TOTAL_ENDS, VIEW } from './config.js';
import { liveStones } from './physics.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

// Deterministic pebble speckle so the ice texture never flickers.
const PEBBLES = (() => {
  let seed = 1234567;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  return Array.from({ length: 900 }, () => ({
    x: SHEET.left + rand() * (SHEET.right - SHEET.left),
    y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
    r: 0.6 + rand() * 1.5, a: 0.05 + rand() * 0.13,
  }));
})();

export function drawScene(ctx, game, now) {
  drawArena(ctx);
  drawSheet(ctx);
  drawHouse(ctx);
  drawBrushTrail(ctx, game);
  if (game.state === 'aim' || game.state === 'charge') drawAimPreview(ctx, game);
  for (const stone of liveStones(game.stones)) drawStone(ctx, stone);
  if (game.activeStone && game.activeStone.moving) drawSweepers(ctx, game, now);
  drawScoreboard(ctx, game);
  drawBottomBar(ctx, game);
  if (game.banner) drawBanner(ctx, game.banner);
  if (game.state === 'title') drawTitle(ctx);
  if (game.state === 'endSummary') drawEndSummary(ctx, game);
  if (game.state === 'matchEnd') drawMatchEnd(ctx, game);
}

function drawArena(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0a1526'); grad.addColorStop(0.55, '#10233d'); grad.addColorStop(1, '#0a1526');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons over the rink, the club's signature.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 26 + band * 17 + Math.sin(x / 210 + band * 1.7) * 13;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,224,178,0.30)', 'rgba(96,165,250,0.24)', 'rgba(192,132,252,0.18)'][band];
    ctx.lineWidth = 9 - band * 2; ctx.lineCap = 'round'; ctx.stroke();
  }
}

function drawSheet(ctx) {
  const { left, right, top, bottom, centerY } = SHEET;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#eef6fc'); ice.addColorStop(0.5, '#dcecf7'); ice.addColorStop(1, '#e8f3fb');
  ctx.fillStyle = ice;
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 20); ctx.fill();
  ctx.restore();
  // Boards.
  ctx.strokeStyle = '#274b73'; ctx.lineWidth = 5;
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 20); ctx.stroke();
  // Skate streaks and pebble.
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 12); ctx.clip();
  for (let i = 0; i < 26; i++) {
    const y = top + 14 + i * 17;
    ctx.strokeStyle = `rgba(140,180,215,${0.10 + (i % 3) * 0.04})`;
    ctx.lineWidth = 5; ctx.beginPath();
    ctx.moveTo(left, y); ctx.bezierCurveTo(420, y - 9, 820, y + 9, right, y - 4); ctx.stroke();
  }
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(90,130,170,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  // Faint club crest at centre ice.
  ctx.fillStyle = 'rgba(39,75,115,0.10)';
  ctx.font = `800 44px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('AURORA', 560, centerY - 8);
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('C U R L I N G   C L U B', 560, centerY + 24);
  ctx.restore();
  // Lines: hog line, tee line, back line, centre line.
  line(ctx, SHEET.hogX, top, SHEET.hogX, bottom, '#c0392b', 5);
  line(ctx, HOUSE.x, top, HOUSE.x, bottom, 'rgba(39,75,115,0.5)', 3);
  line(ctx, SHEET.backX, top, SHEET.backX, bottom, 'rgba(39,75,115,0.65)', 4);
  line(ctx, left, centerY, right, centerY, 'rgba(39,75,115,0.35)', 2);
  ctx.fillStyle = 'rgba(39,75,115,0.75)';
  ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, top + 22);
  ctx.fillText('BACK LINE', SHEET.backX - 6, bottom - 12);
  // The hack.
  ctx.fillStyle = '#274b73';
  roundRect(ctx, SHEET.hackX - 26, centerY - 20, 12, 40, 4); ctx.fill();
  ctx.fillStyle = 'rgba(39,75,115,0.75)';
  ctx.fillText('HACK', SHEET.hackX - 20, centerY + 48);
}

function drawHouse(ctx) {
  const ringColors = ['#2f6db3', '#f4f9fd', '#d64541', '#f4f9fd'];
  HOUSE.rings.forEach((radius, i) => {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(20,45,75,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#d64541'; ctx.fill();
  ctx.fillStyle = 'rgba(20,45,75,0.8)';
  ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('THE HOUSE', HOUSE.x, HOUSE.y - HOUSE.rings[0] - 12);
}

// The swept path stays visible as a polished trail behind the brooms.
function drawBrushTrail(ctx, game) {
  const trail = game.brushTrail;
  if (trail.length > 1) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < trail.length; i++) {
      const fade = i / trail.length;
      ctx.strokeStyle = `rgba(255,255,255,${0.16 + fade * 0.5})`;
      ctx.lineWidth = 20 * fade + 4;
      ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
    }
    ctx.restore();
  }
  for (const p of game.particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life) * 0.85})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawAimPreview(ctx, game) {
  const preview = game.preview;
  if (!preview) return;
  ctx.save();
  preview.points.forEach((point, i) => {
    if (i % 2) return;
    ctx.fillStyle = `rgba(23,64,110,${0.25 + 0.55 * (i / preview.points.length)})`;
    ctx.beginPath(); ctx.arc(point.x, point.y, 3.4, 0, Math.PI * 2); ctx.fill();
  });
  // Rest marker where the stone would stop untouched.
  ctx.strokeStyle = TEAMS.player.color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(preview.restX, preview.restY, STONE_RADIUS + 5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(preview.restX, preview.restY, 3, 0, Math.PI * 2);
  ctx.fillStyle = TEAMS.player.color; ctx.fill();
  ctx.restore();
}

export function drawStone(ctx, stone) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.fillStyle = 'rgba(15,35,60,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 6, STONE_RADIUS, STONE_RADIUS * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_RADIUS + 2);
  body.addColorStop(0, '#fdfefe'); body.addColorStop(0.55, '#c9d4dd'); body.addColorStop(1, '#7e93a5');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,50,75,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Running band and coloured handle, rotating with the stone's curl.
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS - 4.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(90,115,140,0.8)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  const handle = ctx.createLinearGradient(-11, 0, 11, 0);
  handle.addColorStop(0, team.light); handle.addColorStop(0.5, team.color); handle.addColorStop(1, team.dark);
  ctx.fillStyle = handle;
  roundRect(ctx, -10, -4, 20, 8, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Two brooms working just ahead of the sliding stone.
function drawSweepers(ctx, game, now) {
  const stone = game.activeStone;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const sweeping = game.sweeping;
  for (const side of [-1, 1]) {
    const ahead = STONE_RADIUS + 17;
    const sway = sweeping ? Math.sin(now / 55 + side * 2.2) * 15 : side * 6;
    const bx = stone.x + ux * ahead - uy * (side * 19 + sway * 0.4);
    const by = stone.y + uy * ahead + ux * (side * 19 + sway * 0.4);
    ctx.save(); ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2 + (sweeping ? Math.sin(now / 55 + side) * 0.35 : 0));
    // Brush head with bristles.
    ctx.fillStyle = sweeping ? '#f2b234' : '#c8a24a';
    roundRect(ctx, -17, -5, 34, 10, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(120,85,20,0.8)'; ctx.lineWidth = 1.4;
    for (let i = -14; i <= 14; i += 4) {
      ctx.beginPath(); ctx.moveTo(i, 5); ctx.lineTo(i + (sweeping ? 3 : 0), 11); ctx.stroke();
    }
    // Handle trailing back toward the sweeper.
    ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(side * 16, -42); ctx.stroke();
    ctx.restore();
  }
  if (sweeping) {
    ctx.fillStyle = '#b3540a';
    ctx.font = `900 21px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('SWEEP!', stone.x, stone.y - 52);
  }
}

function drawScoreboard(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,20,38,0.88)';
  roundRect(ctx, 56, 58, 1168, 72, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,242,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf6ff'; ctx.font = `900 27px ${FONT}`;
  ctx.fillText('AURORA HAMMER CURLING', 82, 92);
  ctx.fillStyle = '#9fc6e8'; ctx.font = `700 15px ${FONT}`;
  ctx.fillText(`${STONES_PER_END} stones each · ${TOTAL_ENDS} ends · closest to the button scores`, 82, 116);

  // End indicator.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc6e8'; ctx.font = `800 14px ${FONT}`;
  ctx.fillText('END', 640, 82);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 34px ${FONT}`;
  ctx.fillText(`${Math.min(game.end, TOTAL_ENDS)} / ${TOTAL_ENDS}`, 640, 118);

  drawTeamScore(ctx, game, 'player', 760);
  drawTeamScore(ctx, game, 'rival', 1010);
  ctx.restore();
}

function drawTeamScore(ctx, game, teamId, x) {
  const team = TEAMS[teamId];
  ctx.textAlign = 'left';
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(x, 84, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 19px ${FONT}`;
  ctx.fillText(team.name, x + 16, 91);
  if (game.hammer === teamId) {
    // Hammer badge: last-stone advantage.
    ctx.fillStyle = '#f2b234';
    roundRect(ctx, x + 88, 70, 112, 26, 13); ctx.fill();
    ctx.fillStyle = '#3a2a05'; ctx.font = `900 14px ${FONT}`;
    ctx.fillText('🔨 HAMMER', x + 97, 88);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = `900 36px ${FONT}`;
  ctx.fillText(String(game.score[teamId]), x + 16, 122);
  // Stones remaining this end.
  const left = game.stonesLeft[teamId];
  for (let i = 0; i < STONES_PER_END; i++) {
    ctx.beginPath(); ctx.arc(x + 76 + i * 21, 112, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? team.color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  }
}

function drawBottomBar(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,20,38,0.88)';
  roundRect(ctx, 56, 632, 1168, 66, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,242,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf6ff'; ctx.font = `800 20px ${FONT}`;
  ctx.fillText(game.message, 82, 662);
  ctx.fillStyle = '#9fc6e8'; ctx.font = `600 15px ${FONT}`;
  ctx.fillText(game.hint, 82, 686);
  if (game.state === 'aim' || game.state === 'charge') drawPowerMeter(ctx, game);
  ctx.restore();
}

// Weight meter: guard, draw and take-out zones marked like a skip's call.
function drawPowerMeter(ctx, game) {
  const x = 760, y = 658, w = 420, h = 20;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57c785'); grad.addColorStop(0.55, '#f2b234'); grad.addColorStop(1, '#e23b3b');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, Math.max(12, w * game.power), h, 9); ctx.fill();
  ctx.fillStyle = '#dbeeff'; ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('GUARD', x + w * 0.16, y + 36);
  ctx.fillText('DRAW', x + w * 0.52, y + 36);
  ctx.fillText('TAKE-OUT', x + w * 0.87, y + 36);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = `900 16px ${FONT}`;
  const spinLabel = game.spin < 0 ? '↺ in-turn' : game.spin > 0 ? '↻ out-turn' : 'no turn';
  ctx.fillText(spinLabel, x + w, y - 6);
}

function drawBanner(ctx, banner) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, banner.life);
  ctx.fillStyle = 'rgba(8,20,38,0.82)';
  const w = ctx.measureText(banner.text).width;
  roundRect(ctx, VIEW.width / 2 - 300, 176, 600, 54, 16); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 27px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(banner.text, VIEW.width / 2, 212);
  void w;
  ctx.restore();
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(6,16,30,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(10,26,46,0.94)';
  roundRect(ctx, 340, 170, 600, 380, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,242,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
}

function drawTitle(ctx) {
  overlay(ctx);
  ctx.fillStyle = '#7fe3f2'; ctx.font = `800 19px ${FONT}`;
  ctx.fillText('A U R O R A   C U R L I N G   C L U B', 640, 232);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 54px ${FONT}`;
  ctx.fillText('HAMMER & HOUSE', 640, 292);
  ctx.fillStyle = '#cfe6f7'; ctx.font = `600 20px ${FONT}`;
  ctx.fillText('Four ends against the rival skip. Draw, guard, take out —', 640, 338);
  ctx.fillText('and sweep your stone home with the hammer.', 640, 368);
  ctx.fillStyle = '#f2b234'; ctx.font = `900 25px ${FONT}`;
  ctx.fillText('Click or press Enter to play', 640, 438);
  ctx.fillStyle = '#9fc6e8'; ctx.font = `600 16px ${FONT}`;
  ctx.fillText('Mouse aims · hold & release sets weight · Q / E turn · hold Space to sweep', 640, 486);
}

function drawEndSummary(ctx, game) {
  overlay(ctx);
  const result = game.lastEndResult;
  ctx.fillStyle = '#7fe3f2'; ctx.font = `800 19px ${FONT}`;
  ctx.fillText(`END ${game.end - 1} COMPLETE`, 640, 240);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 44px ${FONT}`;
  const headline = !result || !result.team ? 'Blank end — no score'
    : result.team === 'player' ? `You score ${result.points}!` : `Rival scores ${result.points}`;
  ctx.fillText(headline, 640, 302);
  ctx.font = `800 30px ${FONT}`;
  ctx.fillStyle = TEAMS.player.color;
  ctx.fillText(`YOU  ${game.score.player}`, 520, 372);
  ctx.fillStyle = TEAMS.rival.color;
  ctx.fillText(`RIVAL  ${game.score.rival}`, 760, 372);
  ctx.fillStyle = '#cfe6f7'; ctx.font = `600 19px ${FONT}`;
  const hammerText = game.hammer === 'player' ? 'You hold the hammer 🔨' : 'Rival holds the hammer 🔨';
  ctx.fillText(hammerText, 640, 424);
  ctx.fillStyle = '#f2b234'; ctx.font = `900 23px ${FONT}`;
  ctx.fillText(`Click for end ${game.end}`, 640, 486);
}

function drawMatchEnd(ctx, game) {
  overlay(ctx);
  const won = game.score.player > game.score.rival;
  const tied = game.score.player === game.score.rival;
  ctx.fillStyle = '#7fe3f2'; ctx.font = `800 19px ${FONT}`;
  ctx.fillText('MATCH COMPLETE', 640, 240);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 52px ${FONT}`;
  ctx.fillText(tied ? 'Honours even!' : won ? '🏆 You win the match!' : 'Rival takes the match', 640, 308);
  ctx.font = `900 40px ${FONT}`;
  ctx.fillStyle = TEAMS.player.color;
  ctx.fillText(`YOU  ${game.score.player}`, 510, 388);
  ctx.fillStyle = TEAMS.rival.color;
  ctx.fillText(`RIVAL  ${game.score.rival}`, 770, 388);
  ctx.fillStyle = '#f2b234'; ctx.font = `900 23px ${FONT}`;
  ctx.fillText('Click or press R for a rematch', 640, 486);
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
