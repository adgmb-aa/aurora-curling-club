// Aurora Curling Club: match flow and the one loop. Four ends, six stones a side, hammer to
// the team that did not score. The player aims, charges and sweeps; the Northlight skip in
// ai.js calls its own shots. Physics lives in physics.js, drawing in render.js.

import { MATCH, SHEET, TEAMS, clamp } from './config.js';
import {
  anyMoving, deliver, makeStone, markOutStones, predictPath, scoreEnd, speedOf, stepStones,
} from './physics.js';
import { aiWantsSweep, chooseAiShot } from './ai.js';
import { RinkAudio } from './audio.js';
import { Input } from './input.js';
import { drawScene, layoutButtons } from './render.js';
import { sequenceFor, stageShot, stageTitle } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const input = new Input(canvas);
const audio = new RinkAudio();

const DIFFICULTIES = [
  { id: 'club', label: 'Club skip' },
  { id: 'standard', label: 'Standard' },
  { id: 'pro', label: 'Pro skip' },
];

const state = {
  phase: 'title',
  paused: false,
  help: false,
  time: 0,
  stones: [],
  scores: [0, 0],
  endHistory: [],
  end: 1,
  hammer: 0,
  sequence: sequenceFor(0),
  turnIndex: 0,
  currentTeam: 0,
  aimY: SHEET.centreY,
  power: 0.23,
  curl: 0.45,
  charging: false,
  chargeDirection: 1,
  sweeping: false,
  deliveredId: -1,
  brushTrail: [],
  particles: [],
  countingIds: [],
  lastEndResult: null,
  aiCall: '',
  aiTimer: 0,
  settleTimer: 0,
  trailTimer: 0,
  difficulty: 'standard',
  difficultyLabel: 'Standard',
  muted: false,
  message: '',
  subMessage: '',
  prediction: null,
  mouse: input.mouse,
};

let randomState = (Date.now() % 2147483647) || 1;
function random() {
  randomState = (randomState * 48271) % 2147483647;
  return randomState / 2147483647;
}

function setMessage(message, subMessage) {
  state.message = message;
  if (subMessage !== undefined) state.subMessage = subMessage;
  statusLine.textContent = `${message}. ${state.subMessage}`;
}

function resetMatch() {
  state.scores = [0, 0];
  state.endHistory = [];
  state.end = 1;
  state.hammer = random() < 0.5 ? 0 : 1;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.brushTrail = [];
  state.particles = [];
  state.countingIds = [];
  state.lastEndResult = null;
  state.sequence = sequenceFor(state.hammer);
  state.turnIndex = 0;
  startTurn();
}

function startTurn() {
  state.currentTeam = state.sequence[state.turnIndex];
  state.sweeping = false;
  state.charging = false;
  state.deliveredId = -1;
  const stonesLeft = MATCH.stonesPerEnd
    - state.sequence.slice(0, state.turnIndex).filter((t) => t === state.currentTeam).length;
  if (state.currentTeam === 0) {
    state.phase = 'aim';
    state.aimY = SHEET.centreY;
    state.power = 0.21;
    setMessage(
      `Your stone ${MATCH.stonesPerEnd - stonesLeft + 1} of ${MATCH.stonesPerEnd}`,
      state.hammer === 0 && state.turnIndex === state.sequence.length - 1
        ? 'Last stone — the hammer. Make it count.'
        : 'Aim with the mouse, set the handle, hold and release for weight.',
    );
  } else {
    state.phase = 'aiThink';
    state.aiTimer = MATCH.aiThinkSeconds;
    setMessage('Northlight skip is reading the house…', 'Watch the call, then plan your answer.');
  }
}

function launch(team, aimY, power, curl, call) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  state.stones.push(stone);
  deliver(stone, aimY, power, curl);
  state.deliveredId = stone.id;
  state.phase = 'sliding';
  state.settleTimer = 0;
  state.brushTrail = [];
  audio.ensure();
  audio.release();
  setMessage(call, team === 0
    ? 'Hold SPACE or mouse to sweep it farther and straighter.'
    : 'The rival sweepers are ready…');
}

function playerLaunch() {
  const call = state.power > 0.62 ? 'Take-out weight!' : state.power < 0.16 ? 'Guard is on its way' : 'Draw is away';
  launch(0, state.aimY, state.power, state.curl, call);
}

function aiLaunch() {
  const shot = chooseAiShot(state, random);
  state.aiCall = shot.call;
  launch(1, shot.aimY, shot.power, shot.curl, `Rival: ${shot.call}`);
}

function finishStone() {
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  markOutStones(state.stones, state.deliveredId);
  const hogged = delivered && delivered.hogged;
  const through = delivered && delivered.out && !hogged;
  state.stones = state.stones.filter((stone) => !stone.out);
  state.sweeping = false;
  audio.hush();
  state.turnIndex++;
  if (state.turnIndex >= state.sequence.length) {
    finishEnd();
    return;
  }
  startTurn();
  if (hogged) setMessage('Hogged! Short of the hog line', 'That stone leaves play. Cross the red line next time.');
  else if (through) setMessage('Through the house', 'Too much weight — it sails out the back.');
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  state.countingIds = result.counting;
  const line = [0, 0];
  if (result.team >= 0) {
    state.scores[result.team] += result.points;
    line[result.team] = result.points;
    state.hammer = 1 - result.team;
    audio.chime(result.points);
  }
  state.endHistory.push(line);
  state.currentTeam = -1;
  if (state.end >= MATCH.ends) {
    state.phase = 'matchEnd';
    setMessage('Match complete', 'Hands shaken at the hack.');
    audio.fanfare(state.scores[0] >= state.scores[1]);
  } else {
    state.phase = 'endSummary';
    setMessage(`End ${state.end} complete`, 'Counting stones are ringed in gold.');
  }
}

function nextEnd() {
  state.end++;
  startEnd();
}

function pressButton(id) {
  audio.ensure();
  audio.click();
  if (id === 'play') resetMatch();
  else if (id === 'rematch' || id === 'restart') {
    state.paused = false;
    resetMatch();
  } else if (id === 'next-end') nextEnd();
  else if (id === 'resume') state.paused = false;
  else if (id === 'help') state.help = true;
  else if (id === 'close-help') state.help = false;
  else if (id === 'difficulty') {
    const index = DIFFICULTIES.findIndex((d) => d.id === state.difficulty);
    const next = DIFFICULTIES[(index + 1) % DIFFICULTIES.length];
    state.difficulty = next.id;
    state.difficultyLabel = next.label;
  }
}

function handlePresses() {
  for (const press of input.takePresses()) {
    if (press === 'pointer') {
      audio.ensure();
      const button = layoutButtons(state).find((b) =>
        input.mouse.x >= b.x && input.mouse.x <= b.x + b.w
        && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h);
      if (button) pressButton(button.id);
      else if (state.phase === 'aim' && !state.paused && !state.help) {
        state.charging = true;
        state.power = 0.05;
        state.chargeDirection = 1;
      }
    } else if (press === 'release') {
      if (state.phase === 'aim' && state.charging && !state.paused && !state.help) {
        state.charging = false;
        playerLaunch();
      }
    } else if (press === 'Space') {
      audio.ensure();
      if (state.phase === 'aim' && !state.paused && !state.help && !state.charging) {
        state.charging = true;
        state.power = 0.05;
        state.chargeDirection = 1;
      } else if (state.phase === 'title') pressButton('play');
      else if (state.phase === 'endSummary') pressButton('next-end');
      else if (state.phase === 'matchEnd') pressButton('rematch');
    } else if (press === 'Enter') {
      if (state.phase === 'title') pressButton('play');
      else if (state.phase === 'endSummary') pressButton('next-end');
      else if (state.phase === 'matchEnd') pressButton('rematch');
    } else if (press === 'KeyP' || press === 'Escape') {
      if (state.help) state.help = false;
      else if (state.phase !== 'title') state.paused = !state.paused;
    } else if (press === 'KeyM') {
      state.muted = audio.toggleMute();
    } else if (press === 'KeyH') {
      state.help = !state.help;
    } else if (press === 'KeyR' && state.phase !== 'title') {
      state.paused = false;
      resetMatch();
    }
  }
}

function updateAim(dt) {
  if (input.mouse.inside && input.mouse.x < SHEET.right) {
    state.aimY = clamp(input.mouse.y, SHEET.top + 34, SHEET.bottom - 34);
  }
  if (input.held('ArrowUp')) state.aimY = clamp(state.aimY - 130 * dt, SHEET.top + 34, SHEET.bottom - 34);
  if (input.held('ArrowDown')) state.aimY = clamp(state.aimY + 130 * dt, SHEET.top + 34, SHEET.bottom - 34);
  if (input.held('KeyA') || input.held('KeyQ') || input.held('ArrowLeft')) {
    state.curl = clamp(state.curl - 1.5 * dt, -1, 1);
  }
  if (input.held('KeyD') || input.held('KeyE') || input.held('ArrowRight')) {
    state.curl = clamp(state.curl + 1.5 * dt, -1, 1);
  }
  const wheel = input.takeWheel();
  if (wheel !== 0 && !state.charging) {
    state.power = clamp(state.power - wheel * 0.02, 0.03, 1);
  }
  if (state.charging) {
    state.power += state.chargeDirection * dt / 1.45;
    if (state.power >= 1) {
      state.power = 1;
      state.chargeDirection = -1;
    } else if (state.power <= 0.03) {
      state.power = 0.03;
      state.chargeDirection = 1;
    }
  }
  state.prediction = predictPath(state.aimY, state.power, state.curl);
}

function spawnSparks(x, y, strength) {
  for (let i = 0; i < 10 + strength * 14; i++) {
    const angle = random() * Math.PI * 2;
    const speed = 30 + random() * 130 * (0.4 + strength);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 1.4 + random() * 2.2,
      life: 0.9,
      colour: '#ffffff',
    });
  }
}

function updateSliding(dt) {
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  state.sweeping = Boolean(delivered && delivered.moving)
    && (state.currentTeam === 0 ? input.charging() : aiWantsSweep(state));
  const subSteps = 3;
  for (let i = 0; i < subSteps; i++) {
    const events = stepStones(state.stones, dt / subSteps, state.sweeping, state.deliveredId);
    for (const event of events) {
      audio.clack(event.strength);
      spawnSparks(event.x, event.y, event.strength);
    }
  }
  if (delivered) audio.setSlide(speedOf(delivered), state.sweeping);
  if (state.sweeping && delivered) {
    state.trailTimer -= dt;
    if (state.trailTimer <= 0) {
      state.trailTimer = 0.028;
      const speed = speedOf(delivered) || 1;
      state.brushTrail.push({
        x: delivered.x + (delivered.vx / speed) * 30,
        y: delivered.y + (delivered.vy / speed) * 30,
        a: 1,
      });
      if (state.brushTrail.length > 90) state.brushTrail.shift();
      spawnSparks(delivered.x + 24, delivered.y, 0.12);
    }
  }
  if (!anyMoving(state.stones)) {
    state.settleTimer += dt;
    if (state.settleTimer >= MATCH.settleSeconds) finishStone();
  } else {
    state.settleTimer = 0;
  }
}

function update(dt) {
  state.time += dt;
  handlePresses();
  for (const point of state.brushTrail) point.a = Math.max(0, point.a - dt * 0.16);
  state.brushTrail = state.brushTrail.filter((point) => point.a > 0.02);
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.92;
    particle.vy *= 0.92;
    particle.life -= dt * 1.5;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
  if (state.paused || state.help) return;
  if (state.phase === 'aim') updateAim(dt);
  else if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiLaunch();
  } else if (state.phase === 'sliding') updateSliding(dt);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(state, shot);
  state.time = 2.4;
  if (state.phase === 'aim') {
    state.prediction = predictPath(state.aimY, state.power, state.curl);
  }
  drawScene(ctx, state);
  requestAnimationFrame(() => {
    drawScene(ctx, state);
    window.__shotReady = true;
  });
} else {
  stageTitle(state);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    drawScene(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

window.__auroraState = state;
