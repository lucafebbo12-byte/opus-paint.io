// ─── Map ──────────────────────────────────────────────────────────────
export const MAP_W = 240;
export const MAP_H = 240;
export const TILE_SIZE = 8;          // px per tile -> 1920x1920 world
export const TICK_RATE = 20;         // server Hz
export const BROADCAST_RATE = 10;    // delta Hz

// ─── Movement ─────────────────────────────────────────────────────────
export const PLAYER_SPEED = 6.5;     // px per tick

// ─── Spray / Ink ──────────────────────────────────────────────────────
export const SPRAY_RANGE = 200;
export const SPRAY_HALF_ANGLE = Math.PI / 7.2; // +/-25deg (default)
export const INK_DRAIN = 2.5;        // per tick while spraying (default)
export const INK_REFILL = 5;         // per tick on own territory
export const INK_MAX = 100;

// ─── Match ────────────────────────────────────────────────────────────
export const RESPAWN_DELAY = 2000;   // ms
export const ROUND_TIME = 180;       // seconds
export const MAX_PLAYERS = 10;
export const BOT_COUNT = 5;          // 5 bots + 1 human = 6 players
export const TOTAL_PLAYERS = 6;

// ─── Checkpoints ──────────────────────────────────────────────────────
export const CHECKPOINT_RADIUS = 3;  // tiles (Chebyshev)
export const CHECKPOINT_HP = 25;
export const CHECKPOINT_SPAWN_RADIUS = 8;

// ─── Walls ────────────────────────────────────────────────────────────
export const WALL_OWNER_INDEX = 255;
export const WALL_COLOR = '#1a1a2e';

// ─── Bullets / HP ─────────────────────────────────────────────────────
export const BULLET_SPEED = 14;
export const BULLET_DAMAGE = 1;
export const PLAYER_MAX_HP = 3;
export const BULLET_MAX_TICKS = 120;
export const BULLET_PAINT_RADIUS = 2;

// ─── Player colors (6 vivid, distinct) ────────────────────────────────
export const PLAYER_COLORS = [
  '#F22424', // Red
  '#1A8CFF', // Blue
  '#FF9900', // Orange
  '#1AE633', // Green
  '#A61AE6', // Purple
  '#00E6E6', // Cyan
  '#FF69B4', '#FFE000', '#00CCFF', '#FF3399'
];

// ─── Character shapes ─────────────────────────────────────────────────
export const CHARACTER_SHAPES = [
  'circle', 'roundedSquare', 'wideOval', 'triangle', 'star', 'tallOval'
];

// ─── Zone tuning ──────────────────────────────────────────────────────
export const ZONE_SPEED_OWN = 1.3;
export const ZONE_SPEED_ENEMY = 0.7;
export const ZONE_DRAIN_OWN = 0.6;
export const ZONE_DRAIN_ENEMY = 1.5;
export const ZONE_REFILL_ENEMY = 0;
export const ZONE_REFILL_OWN = 2;

// ─── Blob arena (ink-spot shape) ──────────────────────────────────────
// 7 elliptical blobs: 1 central hub + 6 arms radiating outward
export const MAP_BLOBS = [
  { cx: 120, cy: 120, rx: 42, ry: 42 },  // center hub
  { cx: 188, cy: 120, rx: 28, ry: 22 },  // arm 0   (east)
  { cx: 154, cy: 179, rx: 22, ry: 28 },  // arm 60  (SE)
  { cx:  86, cy: 179, rx: 22, ry: 28 },  // arm 120 (SW)
  { cx:  52, cy: 120, rx: 28, ry: 22 },  // arm 180 (west)
  { cx:  86, cy:  61, rx: 22, ry: 28 },  // arm 240 (NW)
  { cx: 154, cy:  61, rx: 22, ry: 28 },  // arm 300 (NE)
];

/** Returns true if tile (tx, ty) is inside the playable blob area */
export function isInBlob(tx, ty) {
  for (const b of MAP_BLOBS) {
    const dx = (tx - b.cx) / b.rx;
    const dy = (ty - b.cy) / b.ry;
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}

/** Returns true if tile (tx, ty) is a wall (impassable) */
export function isWall(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  return !isInBlob(tx, ty);
}

// ─── Spawn points (tile coords) — one per arm blob ───────────────────
export const SPAWN_POINTS = [
  { x: 188, y: 120 },  // arm 0   (east)
  { x: 154, y: 179 },  // arm 60  (SE)
  { x:  86, y: 179 },  // arm 120 (SW)
  { x:  52, y: 120 },  // arm 180 (west)
  { x:  86, y:  61 },  // arm 240 (NW)
  { x: 154, y:  61 },  // arm 300 (NE)
];

// Checkpoints at arm centers
export const CHECKPOINT_POSITIONS = SPAWN_POINTS;

// Legacy alias
export const CORNER_CHECKPOINTS = SPAWN_POINTS;

// ─── Weapon definitions ───────────────────────────────────────────────
const DEG2RAD = Math.PI / 180;

export const WEAPONS = {
  AK: {
    name: 'AK',
    fireRate: 6,              // shots/sec
    bulletsPerShot: 1,
    spreadDeg: 3,
    sprayHalfAngle: 15 * DEG2RAD,
    sprayRange: 280,
    inkDrain: 2.0,
    speedMult: 1.0,           // neutral speed — precision weapon
    bulletSpeed: 14,
  },
  SHOTGUN: {
    name: 'Shotgun',
    fireRate: 2.5,
    bulletsPerShot: 5,
    spreadDeg: 18,
    sprayHalfAngle: 36 * DEG2RAD,
    sprayRange: 160,
    inkDrain: 4.0,
    speedMult: 0.85,          // slower — brawler, high risk close range
    bulletSpeed: 12,
  }
};
