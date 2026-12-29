// Stone physics: ice drag, the curl a rotating handle bends into the line, granite-on-granite
// collisions, side boards, and the swept path a brush leaves behind. Pure numbers in and out;
// the match state machine in main.js decides what a resting stone means.

import { HOUSE, SHEET, STONE } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    curl: 0,        // handle: -1 bends up-sheet, +1 bends down-sheet
    angle: 0,       // painted mark rotation, so spin reads on screen
    spin: 0,
    moving: false,
    delivered: false,
    touched: false, // has struck another stone (a hogged stone that touched stays live)
    out: false,
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return distanceToButton(stone) <= HOUSE.outer + STONE.radius * 0.55;
}

/** Launch a stone from the hack: aimY is where the line crosses the tee, power 0..1 is weight. */
export function deliver(stone, aimY, power, curl) {
  const speed = STONE.minDelivery + (STONE.maxDelivery - STONE.minDelivery) * power;
  const angle = Math.atan2(aimY - SHEET.centreY, SHEET.teeX - SHEET.hackX);
  stone.x = SHEET.hackX;
  stone.y = SHEET.centreY;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.curl = curl;
  stone.spin = curl * 1.9;
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
  stone.out = false;
  return speed;
}

/** Weight (0..1) whose unswept stone just reaches a target distance from the hack. */
export function powerForDistance(distance, extra = 1) {
  const speed = Math.sqrt(2 * STONE.friction * Math.max(40, distance)) * extra;
  return (speed - STONE.minDelivery) / (STONE.maxDelivery - STONE.minDelivery);
}

/**
 * Advance every stone one fixed step. `sweeping` is true while the delivered stone's team
 * brushes in front of it. Returns collision events [{x, y, strength}] for sound and sparks.
 */
export function stepStones(stones, dt, sweeping, deliveredId) {
  const events = [];
  for (const stone of stones) {
    if (!stone.moving) continue;
    const speed = speedOf(stone);
    if (speed <= STONE.minSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      continue;
    }
    const swept = sweeping && stone.id === deliveredId;
    const drag = STONE.friction * (swept ? STONE.sweptFriction : 1);
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    // The bend grows as the stone slows: late curl is what makes a draw swing around a guard.
    const bendShare = 0.35 + 0.65 * (1 - Math.min(1, speed / 420));
    const bend = stone.curl * STONE.curlAccel * bendShare * (swept ? STONE.sweptCurl : 1);
    stone.vx += (-ux * drag - uy * bend) * dt;
    stone.vy += (-uy * drag + ux * bend) * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt;
    stone.spin *= Math.max(0, 1 - 0.12 * dt);
    bounceOffBoards(stone);
  }
  resolveCollisions(stones, events);
  for (const stone of stones) {
    if (stone.moving && speedOf(stone) <= STONE.minSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    }
  }
  return events;
}

function bounceOffBoards(stone) {
  const r = STONE.radius;
  if (stone.y < SHEET.top + r) {
    stone.y = SHEET.top + r;
    stone.vy = Math.abs(stone.vy) * STONE.boardRestitution;
    stone.vx *= 0.82;
  } else if (stone.y > SHEET.bottom - r) {
    stone.y = SHEET.bottom - r;
    stone.vy = -Math.abs(stone.vy) * STONE.boardRestitution;
    stone.vx *= 0.82;
  }
  if (stone.x - r > SHEET.backX && stone.vx > 0) {
    // Through the back line: the stone leaves play instead of rebounding into the house.
    stone.out = true;
    stone.moving = false;
    stone.vx = 0;
    stone.vy = 0;
  } else if (stone.x < SHEET.left + r) {
    stone.x = SHEET.left + r;
    stone.vx = Math.abs(stone.vx) * STONE.boardRestitution;
    stone.vy *= 0.82;
  }
}

function resolveCollisions(stones, events) {
  const diameter = STONE.radius * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= diameter) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (diameter - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const impulse = (closing * (1 + STONE.restitution)) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = speedOf(a) > STONE.minSpeed;
      b.moving = speedOf(b) > STONE.minSpeed;
      a.touched = true;
      b.touched = true;
      // A struck stone picks up a whisper of the striker's handle.
      b.curl = b.curl * 0.6 + a.curl * 0.25;
      b.spin += a.spin * 0.3;
      events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, closing / 260) });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((stone) => stone.moving);
}

/**
 * The dotted aiming line: the same drag and bend, no collisions, sampled until the stone
 * would rest. What the player sees is what an unswept delivery does.
 */
export function predictPath(aimY, power, curl) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.centreY);
  deliver(ghost, aimY, power, curl);
  const points = [{ x: ghost.x, y: ghost.y }];
  const dt = 1 / 60;
  for (let step = 0; step < 60 * 14 && ghost.moving; step++) {
    stepStones([ghost], dt, false, -1);
    if (step % 7 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points, rest: { x: ghost.x, y: ghost.y } };
}

/** Score an end: the team owning the closest stone counts every stone nearer than the
 *  opponent's best. Returns { team, points } with team -1 for a blank end. */
export function scoreEnd(stones) {
  const live = stones.filter((stone) => !stone.out && inHouse(stone));
  if (live.length === 0) return { team: -1, points: 0, counting: [] };
  const ranked = [...live].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const winner = ranked[0].team;
  const counting = [];
  for (const stone of ranked) {
    if (stone.team !== winner) break;
    counting.push(stone.id);
  }
  return { team: winner, points: counting.length, counting };
}

/** Stones that leave play when everything rests: through the back line, or hogged short. */
export function markOutStones(stones, deliveredId) {
  for (const stone of stones) {
    if (stone.out) continue;
    if (stone.x - STONE.radius > SHEET.backX) stone.out = true;
    if (stone.id === deliveredId && !stone.touched && stone.x + STONE.radius < SHEET.hogX) {
      stone.out = true;
      stone.hogged = true;
    }
  }
}
