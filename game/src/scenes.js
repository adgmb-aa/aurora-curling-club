// Staged scenes for the title backdrop and the maker's screenshots (?shot=cover|aim|end|title).
// Each one arranges a real mid-match position and lets the normal renderer paint it, so the
// frames show the game exactly as it plays: house, both teams, brush trail, end and hammer.

import { MATCH } from './config.js';
import { makeStone } from './physics.js';

export function sequenceFor(hammersTeam) {
  const first = 1 - hammersTeam;
  const sequence = [];
  for (let i = 0; i < MATCH.stonesPerEnd * 2; i++) sequence.push(i % 2 === 0 ? first : hammersTeam);
  return sequence;
}

function placed(state, team, x, y, angle = 0) {
  const stone = makeStone(team, x, y);
  stone.delivered = true;
  stone.angle = angle;
  state.stones.push(stone);
  return stone;
}

function houseBattle(state) {
  placed(state, 1, 790, 344, 0.7);   // rival shot stone, just off the button
  placed(state, 0, 756, 382, 2.1);   // yours, counting second
  placed(state, 0, 824, 398, 4.0);
  placed(state, 1, 716, 318, 1.2);
  placed(state, 0, 664, 356, 5.1);   // centre guard
  placed(state, 1, 690, 424, 2.8);
  placed(state, 0, 858, 316, 0.3);
}

function brushArc(state, fromX, fromY, toX, toY, bend) {
  state.brushTrail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    state.brushTrail.push({
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t + Math.sin(t * Math.PI) * bend,
      a: 0.25 + t * 0.75,
    });
  }
}

export function stageTitle(state) {
  state.phase = 'title';
  state.end = 1;
  state.scores = [0, 0];
  state.endHistory = [];
  state.hammer = 0;
  state.sequence = sequenceFor(0);
  state.turnIndex = 5;
  state.currentTeam = 1;
  state.stones = [];
  houseBattle(state);
  brushArc(state, 470, 404, 742, 386, 26);
  state.message = 'Four ends against the Northlight skip';
  state.subMessage = 'Draw, guard, freeze or take out — the hammer decides ends.';
}

export function stageShot(state, name) {
  state.paused = false;
  state.help = false;
  state.countingIds = [];
  state.particles = [];
  if (name === 'title') {
    stageTitle(state);
    return;
  }
  if (name === 'aim') {
    state.phase = 'aim';
    state.end = 2;
    state.scores = [2, 0];
    state.endHistory = [[2, 0]];
    state.hammer = 1;
    state.sequence = sequenceFor(1);
    state.turnIndex = 6;
    state.currentTeam = 0;
    state.stones = [];
    houseBattle(state);
    brushArc(state, 500, 300, 700, 322, -18);
    state.aimY = 396;
    state.power = 0.21;
    state.curl = -0.58;
    state.message = 'Your stone — draw around the guard';
    state.subMessage = 'Handle curls up-sheet.';
    return;
  }
  if (name === 'end') {
    state.phase = 'endSummary';
    state.end = 3;
    state.scores = [5, 2];
    state.endHistory = [[2, 0], [0, 2], [3, 0]];
    state.hammer = 1;
    state.sequence = sequenceFor(1);
    state.turnIndex = 12;
    state.currentTeam = -1;
    state.stones = [];
    const first = placed(state, 0, 782, 356, 1.1);
    const second = placed(state, 0, 748, 388, 3.4);
    const third = placed(state, 0, 820, 332, 5.6);
    placed(state, 1, 716, 300, 0.4);
    placed(state, 1, 856, 404, 2.2);
    placed(state, 1, 668, 368, 4.4);
    placed(state, 0, 700, 452, 1.9);
    state.countingIds = [first.id, second.id, third.id];
    state.lastEndResult = { team: 0, points: 3 };
    brushArc(state, 520, 330, 766, 360, 20);
    state.message = 'End 3 complete';
    state.subMessage = 'Three counting stones ringed in gold.';
    return;
  }
  // cover: your draw is travelling, sweepers on it, the end in the balance.
  state.phase = 'sliding';
  state.end = 3;
  state.scores = [3, 3];
  state.endHistory = [[3, 0], [0, 3]];
  state.hammer = 0;
  state.sequence = sequenceFor(0);
  state.turnIndex = 9;
  state.currentTeam = 0;
  state.stones = [];
  houseBattle(state);
  const travelling = placed(state, 0, 612, 316, 2.6);
  travelling.moving = true;
  travelling.vx = 196;
  travelling.vy = 26;
  travelling.curl = 0.62;
  state.deliveredId = travelling.id;
  state.sweeping = true;
  brushArc(state, 330, 352, 612, 316, -30);
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      x: 596 + (i % 7) * 9,
      y: 300 + ((i * 37) % 44),
      vx: 0, vy: 0, r: 1.6 + (i % 3), life: 0.85,
      colour: '#ffffff',
    });
  }
  state.message = 'Sweep! Bring it home';
  state.subMessage = 'Draw bending around the guard.';
}
