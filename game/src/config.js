// Aurora Curling Club: every rink measurement, team colour and tuning number in one place.
// The sheet is drawn from above on a fixed 1280x720 logical canvas: the hack sits on the
// left, the house on the right, and the scoreboard panel owns the right-hand strip.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 36,
  right: 936,
  top: 74,
  bottom: 646,
  hackX: 128,
  hogX: 552,
  teeX: 776,
  backX: 900,
  centreY: 360,
};

export const HOUSE = {
  x: SHEET.teeX,
  y: SHEET.centreY,
  outer: 112,
  rings: [112, 76, 40, 13],
};

export const STONE = {
  radius: 16,
  friction: 74,          // px/s^2 of ice drag on an unswept stone
  sweptFriction: 0.52,   // sweeping melts a film of water: drag falls to this share
  curlAccel: 22,         // px/s^2 of sideways bend at full handle, growing as speed falls
  sweptCurl: 0.42,       // sweeping also holds the line straighter
  restitution: 0.93,     // stone-on-stone bounce; granite keeps most of its pace
  boardRestitution: 0.38,
  minSpeed: 4,           // below this a stone is at rest
  drawSpeed: 310,        // hack-to-button weight with no sweeping
  minDelivery: 221,
  maxDelivery: 650,
};

export const MATCH = {
  ends: 4,
  stonesPerEnd: 6,
  aiThinkSeconds: 1.15,
  settleSeconds: 0.85,
};

export const TEAMS = [
  {
    id: 'you',
    name: 'YOU',
    club: 'Aurora',
    handle: '#e5484d',
    handleDark: '#9e2b30',
    glow: 'rgba(229,72,77,0.55)',
  },
  {
    id: 'ai',
    name: 'RIVAL',
    club: 'Northlight',
    handle: '#f5b53f',
    handleDark: '#a86f14',
    glow: 'rgba(245,181,63,0.55)',
  },
];

export const ICE = {
  deep: '#b9d9e8',
  light: '#eef7fb',
  line: 'rgba(23,68,102,0.55)',
  hog: '#c63d45',
  board: '#12344d',
  boardEdge: '#2dd4bf',
  ink: '#102a3d',
  panel: '#0b2236',
  panelEdge: 'rgba(125,211,252,0.35)',
  paper: '#eaf6fc',
  muted: '#9fc3d8',
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
