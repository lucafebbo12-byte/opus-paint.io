import { MAP_W, MAP_H, TILE_SIZE, SPRAY_RANGE, isWall } from '../shared/constants.js';
import { Player } from './Player.js';

const BOT_NAMES = ['InkBot', 'SplatBot', 'PaintBot', 'DripBot', 'SprayBot', 'BlastBot', 'GushBot', 'FloodBot'];

export class Bot extends Player {
  constructor(id, index) {
    // Randomly assign weapon
    const weaponType = Math.random() < 0.5 ? 'AK' : 'SHOTGUN';
    super(id, index, weaponType);
    this.isBot = true;
    this.name = BOT_NAMES[index % BOT_NAMES.length];
    this.id = this.name;

    this._changeDirIn = 0;
    this._roamAngle = Math.random() * Math.PI * 2;
    this._orbitDir = Math.random() < 0.5 ? -1 : 1;
    this._retargetIn = 0;
    this._targetId = null;
    this._targetCheckpoint = null;
    this.wantsToShoot = false; // GameRoom checks this to fire bullets

    this._dx = Math.cos(this._roamAngle);
    this._dy = Math.sin(this._roamAngle);
    this.aimAngle = this._roamAngle;
    this.spraying = true;
    this.ink = 100;
  }

  think(players, checkpoints) {
    this._retargetIn--;
    if (this._retargetIn <= 0) {
      this._retargetIn = 20 + Math.floor(Math.random() * 20);
      if (Math.random() < 0.15) this._orbitDir *= -1;

      // 25% chance to rush nearest enemy checkpoint
      if (checkpoints && Math.random() < 0.25) {
        let bestCp = null;
        let bestDist = Infinity;
        for (const [ownerId, cp] of checkpoints) {
          if (!cp.alive || ownerId === this.id) continue;
          const wx = cp.tileX * TILE_SIZE;
          const wy = cp.tileY * TILE_SIZE;
          const d = Math.hypot(wx - this.x, wy - this.y);
          if (d < bestDist) { bestDist = d; bestCp = cp; }
        }
        this._targetCheckpoint = bestCp ? { x: bestCp.tileX * TILE_SIZE, y: bestCp.tileY * TILE_SIZE } : null;
        this._targetId = null;
      } else {
        this._targetCheckpoint = null;
        // Target nearest player (prefer human, but also fight bots)
        let best = null;
        let bestDist = Infinity;
        for (const p of players) {
          if (p.id === this.id || !p.alive) continue;
          const d = Math.hypot(p.x - this.x, p.y - this.y);
          if (d < bestDist) { bestDist = d; best = p; }
        }
        this._targetId = best?.id ?? null;
      }
    }

    // Wall-probing: check 3 tiles ahead for blob boundary collision
    const probeAngle = Math.atan2(this._dy, this._dx);
    for (let step = 1; step <= 3; step++) {
      const probeTx = Math.floor((this.x + Math.cos(probeAngle) * step * TILE_SIZE) / TILE_SIZE);
      const probeTy = Math.floor((this.y + Math.sin(probeAngle) * step * TILE_SIZE) / TILE_SIZE);
      if (isWall(probeTx, probeTy)) {
        // Deflect roam angle away from wall
        this._roamAngle += (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2 + Math.random() * 0.5);
        this._changeDirIn = 0;
        break;
      }
    }

    // Resolve target
    const cpTarget = this._targetCheckpoint;
    const target = cpTarget
      ? null
      : (this._targetId ? players.find(p => p.id === this._targetId && p.alive) : null);

    let moveX = 0;
    let moveY = 0;
    this.wantsToShoot = false;

    if (cpTarget && !target) {
      // Rush checkpoint
      const vx = cpTarget.x - this.x;
      const vy = cpTarget.y - this.y;
      const dist = Math.max(1, Math.hypot(vx, vy));
      this.aimAngle = Math.atan2(vy, vx);
      moveX = vx / dist;
      moveY = vy / dist;
      this.wantsToShoot = dist < SPRAY_RANGE * 1.5;
    } else if (target) {
      const vx = target.x - this.x;
      const vy = target.y - this.y;
      const dist = Math.max(1, Math.hypot(vx, vy));
      const nx = vx / dist;
      const ny = vy / dist;
      this.aimAngle = Math.atan2(vy, vx);

      // Orbit behavior
      const preferred = Math.max(60, SPRAY_RANGE * 0.55);
      const tooClose = dist < preferred * 0.8;
      const tooFar = dist > preferred * 1.6;

      const tangentX = -ny * this._orbitDir;
      const tangentY = nx * this._orbitDir;

      const approach = tooFar ? 1.0 : 0.15;
      const retreat = tooClose ? 1.0 : 0.0;
      const orbit = Math.max(0, Math.min(1, 1 - dist / (preferred * 2.2))) * 1.35 + 0.25;

      moveX = nx * approach - nx * retreat + tangentX * orbit;
      moveY = ny * approach - ny * retreat + tangentY * orbit;

      if (tooClose) {
        moveX = moveX * 0.6 + tangentX * 0.8;
        moveY = moveY * 0.6 + tangentY * 0.8;
      }

      // Shoot when in range
      this.wantsToShoot = dist < SPRAY_RANGE * 1.2;
    } else {
      // Roam
      this._changeDirIn--;
      if (this._changeDirIn <= 0) {
        this._changeDirIn = 40 + Math.floor(Math.random() * 50);
        this._roamAngle += (Math.random() - 0.5) * 1.6;
      } else {
        this._roamAngle += (Math.random() - 0.5) * 0.05;
      }
      moveX = Math.cos(this._roamAngle);
      moveY = Math.sin(this._roamAngle);
      this.aimAngle = this._roamAngle;
    }

    // Push toward center of map (blob hub) instead of rectangular edge avoidance
    const hubX = 120 * TILE_SIZE;
    const hubY = 120 * TILE_SIZE;
    const distToHub = Math.hypot(this.x - hubX, this.y - hubY);
    const maxSafe = 80 * TILE_SIZE; // beyond this, pull back toward center
    if (distToHub > maxSafe) {
      const pull = ((distToHub - maxSafe) / (40 * TILE_SIZE)) * 1.5;
      moveX += ((hubX - this.x) / distToHub) * pull;
      moveY += ((hubY - this.y) / distToHub) * pull;
    }

    const len = Math.hypot(moveX, moveY);
    if (len > 0.0001) {
      this._dx = moveX / len;
      this._dy = moveY / len;
    }

    // Bots have infinite ink
    this.ink = 100;
    this.spraying = true;
  }
}
