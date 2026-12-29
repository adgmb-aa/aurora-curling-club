// Drawing only: the match state in, pixels out. A top-down sheet with pebbled ice, painted
// house rings, glossy granite stones, a brush trail behind a swept stone, and a scoreboard
// panel that always shows the end, the hammer and the score.

import { FONT, HOUSE, ICE, MATCH, SHEET, STONE, TEAMS, VIEW, clamp } from './config.js';
import { distanceToButton } from './physics.js';

const PANEL = { x: 952, y: 74, w: 292, h: 572 };

// Pebbled ice speckle, fixed at boot so the sheet never shimmers between frames.
const PEBBLES = [];
{
  let seed = 987654321;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({
      x: SHEET.left + next() * (SHEET.right - SHEET.left),
      y: SHEET.top + next() * (SHEET.bottom - SHEET.top),
      r: 0.7 + next() * 1.7,
      a: 0.05 + next() * 0.13,
    });
  }
}

export function layoutButtons(state) {
  if (state.help) return [{ id: 'close-help', x: 490, y: 548, w: 300, h: 52, label: 'Back to the ice' }];
  if (state.paused) {
    return [
      { id: 'resume', x: 490, y: 360, w: 300, h: 54, label: 'Resume match' },
      { id: 'restart', x: 490, y: 428, w: 300, h: 54, label: 'Restart match' },
    ];
  }
  if (state.phase === 'title') {
    return [
      { id: 'play', x: 118, y: 428, w: 300, h: 58, label: 'Play the match' },
      { id: 'difficulty', x: 118, y: 500, w: 300, h: 48, label: `Rival: ${state.difficultyLabel}` },
      { id: 'help', x: 118, y: 560, w: 300, h: 48, label: 'How to play' },
    ];
  }
  if (state.phase === 'endSummary') {
    return [{ id: 'next-end', x: 490, y: 478, w: 300, h: 56, label: `Start end ${state.end + 1}` }];
  }
  if (state.phase === 'matchEnd') {
    return [{ id: 'rematch', x: 490, y: 500, w: 300, h: 58, label: 'Play a rematch' }];
  }
  return [];
}

export function drawScene(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx, state);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  if (state.phase === 'aim' && state.currentTeam === 0) drawAimLine(ctx, state);
  drawStones(ctx, state);
  drawParticles(ctx, state);
  if (state.sweeping) drawBroom(ctx, state);
  drawTopBar(ctx, state);
  drawScorePanel(ctx, state);
  drawBottomBar(ctx, state);
  drawOverlays(ctx, state);
}

function drawBackdrop(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0d2a42');
  grad.addColorStop(1, '#071726');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora ribbons over the rink roof, the club's namesake.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 26 + band * 13 + Math.sin(x / 210 + band * 1.7 + state.time * 0.24) * 11;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1 ? 'rgba(96,165,250,0.20)' : 'rgba(45,212,191,0.22)';
    ctx.lineWidth = 9 - band * 2;
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSheet(ctx, state) {
  const { left, right, top, bottom } = SHEET;
  // Boards and the dark surround the ice sits in.
  ctx.fillStyle = ICE.board;
  roundRect(ctx, left - 14, top - 14, right - left + 28, bottom - top + 28, 18);
  ctx.fill();
  ctx.strokeStyle = ICE.boardEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceef6');
  ice.addColorStop(0.45, ICE.light);
  ice.addColorStop(1, '#c4dfee');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.fill();

  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.clip();
  // Long skating sheen down the sheet.
  const sheen = ctx.createLinearGradient(left, top, left, bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0.30)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(70,130,170,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, right - left, bottom - top);
  for (const pebble of PEBBLES) {
    ctx.fillStyle = `rgba(90,140,175,${pebble.a})`;
    ctx.beginPath();
    ctx.arc(pebble.x, pebble.y, pebble.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawHouse(ctx);
  drawSheetLines(ctx, state);
  ctx.restore();
}

function drawHouse(ctx) {
  const ringColours = ['#1d5fa8', '#f4f9fc', '#c63d45', '#f4f9fc'];
  HOUSE.rings.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,42,61,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(HOUSE.x, HOUSE.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#102a3d';
  ctx.fill();
}

function drawSheetLines(ctx, state) {
  const { left, right, top, bottom, centreY } = SHEET;
  ctx.strokeStyle = ICE.line;
  ctx.lineWidth = 2;
  line(ctx, left, centreY, right, centreY);
  line(ctx, SHEET.teeX, top, SHEET.teeX, bottom);
  line(ctx, SHEET.backX, top, SHEET.backX, bottom);
  // Hog line, the one a stone must cross to stay live.
  ctx.fillStyle = ICE.hog;
  ctx.fillRect(SHEET.hogX - 5, top, 10, bottom - top);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(SHEET.hogX, centreY + 150);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('HOG LINE', 0, 5);
  ctx.restore();
  // Hack: the foothold every delivery starts from.
  ctx.fillStyle = '#274b63';
  roundRect(ctx, SHEET.hackX - 26, centreY - 30, 16, 60, 5);
  ctx.fill();
  ctx.fillStyle = '#d7ecf6';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('HACK', SHEET.hackX - 18, centreY + 52);
  // Painted club mark along the far boards.
  ctx.fillStyle = 'rgba(23,68,102,0.20)';
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('AURORA CURLING CLUB', left + 26, top + 42);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = 'rgba(23,68,102,0.42)';
  ctx.fillText(state.phase === 'title' ? 'EST. UNDER THE NORTHERN LIGHTS' : 'SHEET 1 · CLUB CHAMPIONSHIP', left + 28, top + 66);
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawBrushTrail(ctx, state) {
  const trail = state.brushTrail;
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (let i = 1; i < trail.length; i++) ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  };
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 30;
  path();
  ctx.strokeStyle = 'rgba(56,150,210,0.34)';
  ctx.lineWidth = 13;
  path();
  ctx.restore();
}

function drawAimLine(ctx, state) {
  const prediction = state.prediction;
  if (!prediction) return;
  ctx.save();
  prediction.points.forEach((point, i) => {
    
    const t = i / Math.max(1, prediction.points.length - 1);
    ctx.fillStyle = `rgba(16,42,61,${0.72 - t * 0.4})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.4 - t * 1.2, 0, Math.PI * 2);
    ctx.fill();
  });
  // Resting ghost: where this weight and handle finish, before sweeping.
  ctx.strokeStyle = TEAMS[0].handle;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(prediction.rest.x, prediction.rest.y, STONE.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Skip's broom target on the tee line.
  ctx.strokeStyle = '#102a3d';
  ctx.lineWidth = 3;
  line(ctx, SHEET.teeX - 13, state.aimY, SHEET.teeX + 13, state.aimY);
  line(ctx, SHEET.teeX, state.aimY - 13, SHEET.teeX, state.aimY + 13);
  ctx.restore();
}

function drawStones(ctx, state) {
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    if (stone.out) continue;
    drawStone(ctx, stone, state);
  }
  // The stone about to be delivered waits in the hack.
  if ((state.phase === 'aim' || state.phase === 'aiThink') && state.currentTeam >= 0) {
    drawStone(ctx, {
      x: SHEET.hackX, y: SHEET.centreY, team: state.currentTeam,
      angle: state.time * 0.6, moving: false, id: -1,
    }, state);
  }
}

function drawStone(ctx, stone, state) {
  const r = STONE.radius;
  const team = TEAMS[stone.team];
  ctx.save();
  if (state.countingIds.includes(stone.id)) {
    const pulse = 3 + Math.sin(state.time * 5) * 1.6;
    ctx.strokeStyle = 'rgba(245,181,63,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, r + pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(16,42,61,0.28)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 3, stone.y + 6, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  const granite = ctx.createRadialGradient(
    stone.x - 6, stone.y - 7, 2, stone.x, stone.y, r + 2,
  );
  granite.addColorStop(0, '#fdfefe');
  granite.addColorStop(0.45, '#c9d6de');
  granite.addColorStop(0.82, '#7e97a6');
  granite.addColorStop(1, '#54707f');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,42,61,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Granite speckle turning with the handle.
  ctx.fillStyle = 'rgba(70,95,110,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = stone.angle + i * 2.399;
    const d = 5 + (i % 3) * 3.4;
    ctx.beginPath();
    ctx.arc(stone.x + Math.cos(a) * d, stone.y + Math.sin(a) * d, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  // Coloured handle: a team-colour ring with a grip bar across it, turning with the spin.
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = team.handle;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -r * 0.58, -3.4, r * 1.16, 6.8, 3.4);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -r * 0.58, -2.4, r * 1.16, 4.8, 2.4);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(stone.x - 6, stone.y - 8, 5.5, 3.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBroom(ctx, state) {
  const stone = state.stones.find((s) => s.id === state.deliveredId);
  if (!stone) return;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const bx = stone.x + ux * 34;
  const by = stone.y + uy * 34 + Math.sin(state.time * 26) * 7;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
  ctx.fillStyle = 'rgba(16,42,61,0.25)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b04b';
  roundRect(ctx, -27, -8, 54, 16, 6);
  ctx.fill();
  ctx.fillStyle = '#b97e1e';
  for (let i = -24; i <= 24; i += 6) ctx.fillRect(i, 4, 3, 9);
  ctx.strokeStyle = '#7c4a12';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  line(ctx, 0, -8, 0, -64);
  ctx.restore();
  ctx.save();
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0b4a5e';
  ctx.fillText('SWEEP!', bx, by - 78);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    ctx.fillStyle = particle.colour;
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 25px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('AURORA CURLING CLUB', 36, 38);
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = ICE.muted;
  ctx.fillText(state.message, 38, 58);
  ctx.textAlign = 'right';
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 21px ${FONT}`;
  const hammerTeam = TEAMS[state.hammer];
  ctx.fillText(`END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, 936, 36);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = hammerTeam.handle;
  ctx.fillText(`HAMMER: ${hammerTeam.name}`, 936, 56);
  ctx.restore();
}

function drawScorePanel(ctx, state) {
  const { x, y, w, h } = PANEL;
  ctx.save();
  ctx.fillStyle = ICE.panel;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = ICE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = ICE.muted;
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('CLUB CHAMPIONSHIP', x + w / 2, y + 34);
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`END ${Math.min(state.end, MATCH.ends)} OF ${MATCH.ends}`, x + w / 2, y + 72);

  TEAMS.forEach((team, i) => {
    const rowY = y + 104 + i * 104;
    const active = state.currentTeam === i && ['aim', 'aiThink', 'sliding'].includes(state.phase);
    ctx.fillStyle = active ? 'rgba(125,211,252,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 16, rowY, w - 32, 92, 12);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = team.handle;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.fillStyle = team.handle;
    ctx.beginPath();
    ctx.arc(x + 48, rowY + 34, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + 48, rowY + 34, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = ICE.paper;
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(team.name, x + 74, rowY + 36);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = ICE.muted;
    ctx.fillText(team.club, x + 74, rowY + 58);
    if (state.hammer === i) {
      ctx.fillStyle = '#f5b53f';
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText('⚒ HAMMER', x + 74, rowY + 80);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = ICE.paper;
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText(String(state.scores[i]), x + w - 30, rowY + 62);
    // Stones still to throw this end.
    const remaining = state.sequence.slice(state.turnIndex).filter((t) => t === i).length;
    for (let s = 0; s < MATCH.stonesPerEnd; s++) {
      ctx.fillStyle = s < remaining ? team.handle : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(x + w - 34 - s * 19, rowY + 80, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  drawEndByEnd(ctx, state, x + 16, y + 330, w - 32);
  drawShotReadout(ctx, state, x + 16, y + 452, w - 32);
  ctx.restore();
}

function drawEndByEnd(ctx, state, x, y, w) {
  ctx.fillStyle = ICE.muted;
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('END BY END', x, y);
  const colW = w / (MATCH.ends + 1);
  ctx.textAlign = 'center';
  for (let end = 0; end < MATCH.ends; end++) {
    ctx.fillStyle = end + 1 === state.end ? ICE.paper : ICE.muted;
    ctx.fillText(String(end + 1), x + colW * (end + 0.5), y + 24);
  }
  ctx.fillText('Σ', x + colW * (MATCH.ends + 0.5), y + 24);
  TEAMS.forEach((team, i) => {
    ctx.fillStyle = team.handle;
    ctx.beginPath();
    ctx.arc(x + 8, y + 46 + i * 30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `700 17px ${FONT}`;
    for (let end = 0; end < MATCH.ends; end++) {
      const value = state.endHistory[end] ? state.endHistory[end][i] : '·';
      ctx.fillStyle = ICE.paper;
      ctx.fillText(String(value), x + colW * (end + 0.5), y + 52 + i * 30);
    }
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(String(state.scores[i]), x + colW * (MATCH.ends + 0.5), y + 52 + i * 30);
  });
}

function drawShotReadout(ctx, state, x, y, w) {
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, x, y, w, 104, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = ICE.muted;
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText('SHOT CALL', x + 14, y + 24);
  ctx.fillStyle = ICE.paper;
  ctx.font = `700 19px ${FONT}`;
  wrapText(ctx, state.subMessage || '—', x + 14, y + 52, w - 28, 23, 2);
  const shot = state.stones
    .filter((s) => !s.out && s.delivered)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = ICE.muted;
  if (shot && distanceToButton(shot) <= HOUSE.outer + 9) {
    ctx.fillText(`Shot stone: ${TEAMS[shot.team].name}`, x + 14, y + 92);
  } else {
    ctx.fillText('House is open', x + 14, y + 92);
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let lineText = '';
  let lines = 0;
  for (const word of words) {
    const trial = lineText ? `${lineText} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && lineText) {
      ctx.fillText(lineText, x, y + lines * lineHeight);
      lines++;
      lineText = word;
      if (lines >= maxLines) return;
    } else {
      lineText = trial;
    }
  }
  if (lineText && lines < maxLines) ctx.fillText(lineText, x, y + lines * lineHeight);
}

function weightLabel(power) {
  if (power < 0.16) return 'Guard weight';
  if (power < 0.34) return 'Draw weight';
  if (power < 0.52) return 'Firm draw';
  if (power < 0.72) return 'Hit weight';
  return 'Take-out weight';
}

function drawBottomBar(ctx, state) {
  ctx.save();
  const y = 684;
  if (state.phase === 'aim' && state.currentTeam === 0) {
    ctx.fillStyle = ICE.muted;
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WEIGHT', 36, y + 4);
    const barX = 118;
    const barW = 470;
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, '#2dd4bf');
    grad.addColorStop(0.35, '#7dd3fc');
    grad.addColorStop(0.65, '#f5b53f');
    grad.addColorStop(1, '#e5484d');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, barX, y - 12, barW, 20, 10);
    ctx.fill();
    ctx.fillStyle = grad;
    roundRect(ctx, barX, y - 12, Math.max(20, barW * state.power), 20, 10);
    ctx.fill();
    // Draw-weight tick: the weight that rests on the button unswept.
    const drawX = barX + barW * 0.206;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(drawX - 1.5, y - 17, 3, 30);
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('DRAW', drawX, y + 26);
    ctx.textAlign = 'left';
    ctx.fillStyle = ICE.paper;
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText(weightLabel(state.power), barX + barW + 22, y + 5);
    drawCurlDial(ctx, state, 836, y - 8);
  } else if (state.phase === 'sliding') {
    ctx.fillStyle = ICE.paper;
    ctx.font = `800 19px ${FONT}`;
    ctx.textAlign = 'left';
    const own = state.currentTeam === 0;
    ctx.fillText(
      own ? 'Hold SPACE or mouse to SWEEP — straighter and farther!' : 'Rival stone travelling…',
      36, y + 4,
    );
    ctx.fillStyle = ICE.muted;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText('Sweeping melts the ice film: less drag, less curl. Let go to let it bend.', 36, y + 28);
  } else {
    ctx.fillStyle = ICE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Mouse aims · A/D handle · hold & release for weight · sweep while it slides · P pause · M mute', 36, y + 6);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = ICE.muted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(state.muted ? 'Sound off (M)' : 'Sound on (M)', 1244, y + 6);
  ctx.restore();
}

function drawCurlDial(ctx, state, cx, cy) {
  ctx.save();
  ctx.strokeStyle = 'rgba(159,195,216,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  const angle = Math.PI * 1.5 + state.curl * Math.PI * 0.62;
  ctx.strokeStyle = TEAMS[0].handle;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  line(ctx, cx, cy, cx + Math.cos(angle) * 21, cy + Math.sin(angle) * 21);
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HANDLE', cx, cy + 40);
  ctx.fillStyle = ICE.muted;
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(state.curl < -0.08 ? 'curls up' : state.curl > 0.08 ? 'curls down' : 'straight', cx + 34, cy + 4);
  ctx.restore();
}

function drawButton(ctx, state, button) {
  const hovered = state.mouse.x >= button.x && state.mouse.x <= button.x + button.w
    && state.mouse.y >= button.y && state.mouse.y <= button.y + button.h;
  ctx.save();
  ctx.fillStyle = hovered ? '#155e75' : '#0e3a52';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.strokeStyle = hovered ? '#2dd4bf' : 'rgba(125,211,252,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 ${button.h > 54 ? 21 : 18}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 7);
  ctx.restore();
}

function drawOverlays(ctx, state) {
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'endSummary') drawEndSummary(ctx, state);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.help) drawHelp(ctx, state);
  if (state.paused) drawPause(ctx, state);
  for (const button of layoutButtons(state)) drawButton(ctx, state, button);
}

function veil(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,24,38,0.82)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, state) {
  veil(ctx, 82, 118, 372, 512);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2dd4bf';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText('AURORA vs NORTHLIGHT', 118, 168);
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 47px ${FONT}`;
  ctx.fillText('Aurora', 116, 218);
  ctx.fillText('Curling Club', 116, 268);
  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = ICE.muted;
  wrapText(ctx, 'Four ends. Six stones each. Out-draw, out-hit and out-sweep the rival skip — last stone wins ends.', 118, 306, 300, 24, 4);
  ctx.fillStyle = ICE.paper;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Mouse — aim the line', 118, 398);
  ctx.fillText('Hold & release — weight', 118, 420);
  ctx.restore();
}

function drawEndSummary(ctx, state) {
  veil(ctx, 350, 196, 580, 356);
  const result = state.lastEndResult;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2dd4bf';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText(`END ${state.end} COMPLETE`, 640, 248);
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 42px ${FONT}`;
  const headline = !result || result.team < 0
    ? 'Blank end'
    : result.team === 0
      ? `You score ${result.points}!`
      : `Rival scores ${result.points}`;
  ctx.fillText(headline, 640, 302);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = ICE.muted;
  const note = !result || result.team < 0
    ? 'No stone counted. The hammer stays where it is.'
    : result.team === 0
      ? 'Gold rings mark your counting stones. Rival takes the hammer.'
      : 'Gold rings mark the counting stones. You take the hammer.';
  ctx.textAlign = 'left';
  wrapText(ctx, note, 420, 342, 440, 24, 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(`YOU ${state.scores[0]} — ${state.scores[1]} RIVAL`, 640, 424);
  ctx.restore();
}

function drawMatchEnd(ctx, state) {
  veil(ctx, 330, 168, 620, 420);
  const won = state.scores[0] > state.scores[1];
  const tied = state.scores[0] === state.scores[1];
  ctx.save();
  ctx.textAlign = 'center';
  drawTrophy(ctx, 640, 262, won ? '#f5b53f' : '#9fc3d8');
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(tied ? 'Honours even' : won ? 'Club champions!' : 'Rival takes it', 640, 392);
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(`YOU ${state.scores[0]} — ${state.scores[1]} RIVAL`, 640, 444);
  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = ICE.muted;
  ctx.fillText(
    tied ? 'A blank last end could not split you.' : won ? 'The aurora dances for Aurora tonight.' : 'Shake hands, sweep harder next time.',
    640, 476,
  );
  ctx.restore();
}

function drawTrophy(ctx, cx, cy, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy - 52);
  ctx.lineTo(cx + 42, cy - 52);
  ctx.quadraticCurveTo(cx + 40, cy + 6, cx, cy + 14);
  ctx.quadraticCurveTo(cx - 40, cy + 6, cx - 42, cy - 52);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx - 52, cy - 34, 17, Math.PI * 0.5, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 52, cy - 34, 17, Math.PI * 1.45, Math.PI * 0.5);
  ctx.stroke();
  ctx.fillRect(cx - 8, cy + 12, 16, 24);
  roundRect(ctx, cx - 34, cy + 36, 68, 13, 5);
  ctx.fill();
  ctx.restore();
}

function drawHelp(ctx, state) {
  veil(ctx, 300, 104, 680, 512);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText('How to play', 348, 164);
  const rows = [
    ['Aim', 'Move the mouse: the dotted line is your stone\'s unswept path, the dashed ring where it rests.'],
    ['Handle', 'A/D or Q/E turn the handle. Curl bends the stone late, around guards.'],
    ['Weight', 'Hold Space or mouse to charge, release to deliver. The white tick is draw weight.'],
    ['Sweep', 'Hold while your stone slides: sweeping makes it run farther and straighter.'],
    ['Scoring', 'Closest stone to the button scores; every stone nearer than the rival\'s best counts.'],
    ['Hammer', 'Last stone of the end. Score and you hand it over; blank and it stays.'],
    ['Rules', 'A stone stopping short of the hog line or through the back line leaves play.'],
  ];
  rows.forEach(([head, body], i) => {
    const y = 208 + i * 48;
    ctx.fillStyle = '#2dd4bf';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(head, 348, y);
    ctx.fillStyle = ICE.paper;
    ctx.font = `600 15.5px ${FONT}`;
    wrapText(ctx, body, 448, y, 484, 20, 2);
  });
  ctx.restore();
}

function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(4,16,26,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  veil(ctx, 440, 218, 400, 300);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = ICE.paper;
  ctx.font = `800 38px ${FONT}`;
  ctx.fillText('Paused', 640, 292);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = ICE.muted;
  ctx.fillText('The ice waits. P or Esc resumes.', 640, 326);
  ctx.restore();
}
