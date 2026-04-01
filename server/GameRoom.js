import {
  BOT_COUNT,
  MAX_PLAYERS,
  ROUND_TIME,
  TILE_SIZE,
  TICK_RATE,
  BROADCAST_RATE,
  RESPAWN_DELAY,
  MAP_W,
  MAP_H,
  CHECKPOINT_POSITIONS,
  BULLET_DAMAGE,
  BULLET_PAINT_RADIUS,
  PLAYER_MAX_HP,
  INK_MAX,
} from '../shared/constants.js';
import { Player } from './Player.js';
import { Bot } from './Bot.js';
import { GameMap } from './Map.js';
import { Checkpoint } from './Checkpoint.js';
import { getConeTiles } from './SprayCone.js';

const TICK_MS = 1000 / TICK_RATE;
const BROADCAST_EVERY = TICK_RATE / BROADCAST_RATE;

export class GameRoom {
  constructor(io) {
    this.io = io;
    this.players = new Map();
    this.checkpoints = new Map();
    this.bullets = new Map();
    this.map = new GameMap();
    this.initialTiles = [];

    this.timeLeft = ROUND_TIME;
    this.gameOver = false;
    this._tick = 0;
    this._playerIndex = 0;

    this.countdown = 3 * TICK_RATE;

    this._addBots();
    this._seedInitialMap();
    this._loop = setInterval(() => this._step(), TICK_MS);
  }

  _checkpointTileForIndex(index) {
    if (index < CHECKPOINT_POSITIONS.length) return CHECKPOINT_POSITIONS[index];
    return null;
  }

  _addBots() {
    for (let i = 0; i < BOT_COUNT; i++) {
      const bot = new Bot(`bot_${i}`, this._playerIndex++);
      this.players.set(bot.id, bot);

      const cp = this._checkpointTileForIndex(bot.index);
      this.checkpoints.set(bot.id, new Checkpoint(bot, cp?.x ?? null, cp?.y ?? null));
    }
  }

  _seedInitialMap() {
    const spawnZones = [...this.players.values()].map(p => ({
      tileX: Math.floor(p.spawnX / TILE_SIZE),
      tileY: Math.floor(p.spawnY / TILE_SIZE),
      ownerIndex: p.colorIndex
    }));
    this.map.seedNeutral(spawnZones);
    this.initialTiles = this.map.serializeBinary();
  }

  addPlayer(socket, name = null, weaponType = 'AK') {
    if (this.players.size >= MAX_PLAYERS) return;
    const player = new Player(socket.id, this._playerIndex++, weaponType);
    if (name) player.name = name;
    this.players.set(socket.id, player);

    const cp = this._checkpointTileForIndex(player.index);
    this.checkpoints.set(socket.id, new Checkpoint(player, cp?.x ?? null, cp?.y ?? null));

    // Seed this player's spawn zone on the map
    const spawnTX = Math.floor(player.spawnX / TILE_SIZE);
    const spawnTY = Math.floor(player.spawnY / TILE_SIZE);
    const r = 8; // CHECKPOINT_SPAWN_RADIUS
    const rSq = r * r;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > rSq) continue;
        this.map.paint(spawnTX + dx, spawnTY + dy, player.colorIndex);
      }
    }

    socket.emit('init', {
      playerId: socket.id,
      mapW: MAP_W,
      mapH: MAP_H,
      tileSize: TILE_SIZE,
      initialTiles: this.map.serializeBinary(),
      binaryTiles: true,
      players: this._serializePlayers(),
      checkpoints: this._serializeCheckpoints(),
      timeLeft: this.timeLeft,
      countdown: this.countdown > 0 ? Math.ceil(this.countdown / TICK_RATE) : 0
    });
    socket.broadcast.emit('player_joined', player.serialize());
  }

  removePlayer(id) {
    this.players.delete(id);
    this.checkpoints.delete(id);
    this.io.emit('player_left', id);
  }

  handleInput(id, data) {
    const p = this.players.get(id);
    if (p && !p.isBot) p.applyInput(data);
  }

  handleShoot(id, data) {
    const p = this.players.get(id);
    if (!p || !p.alive || p.isBot) return;
    const angle = data.angle ?? p.aimAngle;
    const bullets = p.weapon.fire(id, p.colorIndex, p.x, p.y, angle);
    for (const bullet of bullets) {
      this.bullets.set(bullet.id, bullet);
      this.io.emit('bullet_fired', bullet.serialize());
    }
  }

  _step() {
    if (this.gameOver) return;
    this._tick++;

    if (this.countdown > 0) this.countdown--;
    if (this.countdown > 0) {
      if (this._tick % BROADCAST_EVERY === 0) {
        this.io.emit('delta', {
          players: this._serializePlayers(),
          changedTiles: [],
          timeLeft: this.timeLeft,
          countdown: Math.ceil(this.countdown / TICK_RATE)
        });
      }
      return;
    }

    const allPlayers = [...this.players.values()];
    const changedTiles = [];

    // Tick weapon cooldowns for all players
    for (const p of allPlayers) {
      if (p.alive) p.weapon.tickCooldown();
    }

    // Bots think
    for (const p of allPlayers) {
      if (p.isBot && p.alive) p.think(allPlayers, this.checkpoints);
    }

    // Bot shooting
    for (const p of allPlayers) {
      if (p.isBot && p.alive && p.wantsToShoot) {
        const bullets = p.weapon.fire(p.id, p.colorIndex, p.x, p.y, p.aimAngle);
        for (const bullet of bullets) {
          this.bullets.set(bullet.id, bullet);
          this.io.emit('bullet_fired', bullet.serialize());
        }
      }
    }

    // Move all players
    for (const p of allPlayers) p.move(this.map);

    // Spray paint (weapon-specific cone)
    for (const p of allPlayers) {
      if (!p.alive || !p.spraying || p.ink <= 0) continue;
      const tiles = getConeTiles(
        p.x, p.y, p.aimAngle,
        p.weaponConfig.sprayRange,
        p.weaponConfig.sprayHalfAngle
      );
      for (const t of tiles) this.map.paint(t.x, t.y, p.colorIndex);
    }

    // Update bullets
    const bulletsToRemove = [];
    for (const [bid, bullet] of this.bullets) {
      bullet.update(this.map);

      if (!bullet.alive) {
        const tx = Math.floor(bullet.x / TILE_SIZE);
        const ty = Math.floor(bullet.y / TILE_SIZE);
        const r = BULLET_PAINT_RADIUS;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r) {
              this.map.paint(tx + dx, ty + dy, bullet.ownerIndex);
            }
          }
        }
        bulletsToRemove.push(bid);
        this.io.emit('bullet_removed', { id: bid });
        continue;
      }

      // Player collision
      let hit = false;
      for (const p of allPlayers) {
        if (!p.alive || p.id === bullet.ownerId) continue;
        const dist = Math.hypot(p.x - bullet.x, p.y - bullet.y);
        if (dist < 12) {
          const died = p.takeDamage(BULLET_DAMAGE);
          bullet.alive = false;
          this.io.emit('player_damaged', { playerId: p.id, hp: p.hp });
          if (died) this._killPlayer(p, bullet.ownerId);
          bulletsToRemove.push(bid);
          this.io.emit('bullet_removed', { id: bid });
          hit = true;
          break;
        }
      }
      if (hit) continue;
    }
    for (const bid of bulletsToRemove) this.bullets.delete(bid);

    // Flush dirty tiles
    changedTiles.push(...this.map.flushDirty());

    // Update ink + score
    for (const p of allPlayers) {
      p.updateZone(this.map);
      p.updateInk();
      p.score = this.map.countTiles(p.colorIndex);
    }

    // Spray-on-player death check
    const hitSet = new Set();
    for (const painted of changedTiles) {
      for (const p of allPlayers) {
        if (!p.alive || hitSet.has(p.id)) continue;
        if (
          painted.owner !== p.colorIndex &&
          painted.owner !== 0 &&
          painted.x === p.tileX() &&
          painted.y === p.tileY()
        ) {
          hitSet.add(p.id);
          this._killPlayer(p);
        }
      }
    }

    // Checkpoint damage/healing
    for (const [pid, cp] of this.checkpoints) {
      if (!cp.alive) continue;
      const result = cp.checkDestruction(changedTiles, cp.ownerIndex);
      if (result.damaged && !result.destroyed) {
        this.io.emit('checkpoint_damaged', { playerId: pid, hp: cp.hp, maxHp: cp.maxHp });
      }
      if (result.destroyed) {
        const owner = this.players.get(pid);
        if (owner) owner.checkpointAlive = false;
        this.io.emit('checkpoint_destroyed', { playerId: pid });
      }
    }

    // Timer
    if (this._tick % TICK_RATE === 0) {
      this.timeLeft = Math.max(0, this.timeLeft - 1);
    }

    this._checkWin();

    if (this._tick % BROADCAST_EVERY === 0) {
      this.io.emit('delta', {
        players: this._serializePlayers(),
        changedTiles,
        timeLeft: this.timeLeft,
        countdown: this.countdown > 0 ? Math.ceil(this.countdown / TICK_RATE) : 0,
        bullets: [...this.bullets.values()].map(b => b.serialize())
      });
    }
  }

  _killPlayer(player, killerId = null) {
    player.alive = false;
    this.io.emit('player_hit', { playerId: player.id, killerId });
    if (player.checkpointAlive) {
      setTimeout(() => {
        if (!this.players.has(player.id)) return;
        const cp = this.checkpoints.get(player.id);
        if (cp && cp.alive) {
          player.x = player.spawnX;
          player.y = player.spawnY;
          player.ink = INK_MAX;
          player.hp = PLAYER_MAX_HP;
          player.alive = true;
          this.io.emit('player_respawn', { playerId: player.id });
        } else {
          this.io.emit('player_eliminated', { playerId: player.id });
        }
      }, RESPAWN_DELAY);
    } else {
      this.io.emit('player_eliminated', { playerId: player.id });
    }
  }

  _checkWin() {
    if (this.gameOver) return;

    const aliveCheckpoints = [...this.checkpoints.values()].filter(c => c.alive);
    if (aliveCheckpoints.length === 1) {
      const winner = this.players.get(aliveCheckpoints[0].ownerId);
      this._endGame(winner);
      return;
    }

    if (this.timeLeft <= 0) {
      let best = null;
      let bestScore = -1;
      for (const p of this.players.values()) {
        if (p.score > bestScore) {
          bestScore = p.score;
          best = p;
        }
      }
      this._endGame(best);
    }
  }

  _endGame(winner) {
    this.gameOver = true;
    clearInterval(this._loop);
    this.io.emit('game_over', {
      winnerId: winner?.id,
      winnerColor: winner?.color,
      scores: this._serializePlayers().map(p => ({ id: p.id, score: p.score, color: p.color }))
    });
  }

  _serializePlayers() {
    return [...this.players.values()].map(p => p.serialize());
  }

  _serializeCheckpoints() {
    return [...this.checkpoints.values()].map(c => c.serialize());
  }

  reset() {
    clearInterval(this._loop);
    this.players.clear();
    this.checkpoints.clear();
    this.bullets.clear();
    this.map = new GameMap();
    this.timeLeft = ROUND_TIME;
    this.gameOver = false;
    this._tick = 0;
    this._playerIndex = 0;
    this.countdown = 3 * TICK_RATE;
    this._addBots();
    this._seedInitialMap();
    this._loop = setInterval(() => this._step(), TICK_MS);
  }
}
