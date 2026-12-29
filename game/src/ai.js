// The Northlight skip: reads the house, picks a call (draw, guard, freeze or take-out),
// then solves aim, weight and handle for it with a human-sized error. Difficulty only
// changes how honest that error is.

import { HOUSE, SHEET, clamp } from './config.js';
import { distanceToButton, inHouse, powerForDistance } from './physics.js';

function gaussian(random) {
  let u = 0;
  let v = 0;
  while (u === 0) u = random();
  while (v === 0) v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function liveStones(stones, team) {
  return stones.filter((stone) => !stone.out && stone.delivered && stone.team === team);
}

function shotStone(stones) {
  const inPlay = stones.filter((stone) => !stone.out && stone.delivered && inHouse(stone));
  if (inPlay.length === 0) return null;
  return inPlay.reduce((best, stone) =>
    distanceToButton(stone) < distanceToButton(best) ? stone : best);
}

/**
 * Decide the rival's delivery. Returns { aimY, power, curl, call } where call is the
 * skip's shouted plan, shown on screen while the stone travels.
 */
export function chooseAiShot(state, random) {
  const stones = state.stones;
  const mine = liveStones(stones, 1);
  const theirs = liveStones(stones, 0);
  const shot = shotStone(stones);
  const stonesLeft = state.sequence.length - state.turnIndex;
  const lastStone = stonesLeft === 1;
  const skill = state.difficulty === 'club' ? 0.75 : state.difficulty === 'pro' ? 1.25 : 1;

  let target = { x: HOUSE.x, y: HOUSE.y };
  let extra = 1;
  let call = 'Draw to the button';

  if (shot && shot.team === 0 && (lastStone || random() < 0.78)) {
    // Take-out weight through the shot stone, nose hit with a touch of angle.
    target = { x: shot.x, y: shot.y };
    extra = 1.62;
    call = 'Take-out weight!';
  } else if (shot && shot.team === 1 && !lastStone && random() < 0.55) {
    // Guard the shot stone: stop on the centre line in front of the house.
    target = { x: SHEET.hogX + 86, y: HOUSE.y + (shot.y - HOUSE.y) * 0.45 };
    call = 'Guard the shot stone';
  } else if (shot && shot.team === 1 && lastStone) {
    target = { x: HOUSE.x - 26, y: HOUSE.y + (shot.y >= HOUSE.y ? -34 : 34) };
    call = 'Draw for two';
  } else if (theirs.length > 0 && mine.length === 0 && random() < 0.4) {
    const threat = theirs.reduce((best, stone) =>
      distanceToButton(stone) < distanceToButton(best) ? stone : best);
    target = { x: threat.x, y: threat.y };
    extra = 1.5;
    call = 'Clear the house';
  } else {
    // Open draw, offset from centre so the next stone has a lane.
    const side = random() < 0.5 ? -1 : 1;
    target = { x: HOUSE.x + (random() * 30 - 15), y: HOUSE.y + side * (14 + random() * 26) };
    call = lastStone ? 'Draw for the end' : 'Draw into the house';
  }

  const curl = (random() < 0.5 ? -1 : 1) * (0.45 + random() * 0.5);
  // Aim off for the bend: a curling stone finishes roughly 46px of handle to its curl side.
  const bendAllowance = curl * 46;
  const aimY = target.y - bendAllowance + gaussian(random) * (17 / skill);
  const distance = Math.hypot(target.x - SHEET.hackX, target.y - SHEET.centreY);
  const power = clamp(
    powerForDistance(distance, extra) + gaussian(random) * (0.024 / skill),
    0.04,
    1,
  );
  return { aimY: clamp(aimY, SHEET.top + 30, SHEET.bottom - 30), power, curl, call };
}

/** The rival sweeps its own draws when they look light, and leaves take-outs alone. */
export function aiWantsSweep(state) {
  const stone = state.stones.find((s) => s.id === state.deliveredId);
  if (!stone || !stone.moving) return false;
  if (state.aiCall && state.aiCall.includes('Take-out')) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  const toHouse = HOUSE.x - stone.x;
  return toHouse > 60 && speed < 235;
}
