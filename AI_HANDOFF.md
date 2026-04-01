# AI_HANDOFF — CONTINUE_FROM_HERE

## 1. PROJECT DESCRIPTION

**Checkpoint Paint.io** — a multiplayer .io territory-control game.

Inspired by:
- **Paper.io 2** → clean, simple, readable territory painting, smooth movement
- **Dye Hard** → paint combat with weapons, checkpoint bases, player identity

Tech stack: **Node.js + Phaser 3 + Socket.io + Vite**
- Server: `server/` — Express + Socket.io, 20Hz tick loop
- Client: `src/` — Phaser 3 scenes + systems
- Shared: `shared/` — constants + spray cone math (used by both)

Run: `npm run dev` (starts server on 3001 + Vite on 5173)
Build: `npm run build`

---

## 2. REALITY CHECK — READ THIS FIRST

**The current build is NOT fully tested or verified.**

This codebase was created in ONE session. Many systems were written but NEVER run in a browser. Expect:
- Logic bugs in scene transitions
- Visual issues (textures, positioning, scaling)
- Possible runtime errors on startup
- Untested multiplayer flow (join event, weapon selection, etc.)
- Bot AI may behave erratically on the new blob map

**DO NOT assume anything works correctly. Audit everything.**

---

## 3. EXACT WORK DONE IN THIS SESSION

### Starting point
Copied existing working prototype from `temp-repo/ai-test-project/checkpoint-paint/`. That prototype had:
- Rectangular map with cross walls (4 quadrants)
- 4 players (3 bots + 1 human) in corners
- Single weapon type (basic bullets)
- All players same rounded-square shape
- No lobby screen
- Basic win screen (page reload)

### What was changed/added:

#### `shared/constants.js` — REBUILT
- Replaced rectangular map with **7-blob elliptical arena** (ported from Unity reference)
  - 1 center hub (cx=120, cy=120, rx=42, ry=42)
  - 6 arms radiating at 60° intervals
- Added `isInBlob()` and new `isWall()` using ellipse math
- Changed from 4 players to **6 players** (5 bots + 1 human)
- New `SPAWN_POINTS` at blob arm centers (6 positions)
- Added `CHECKPOINT_POSITIONS` = same as spawn points
- Added **`WEAPONS` config** with two weapons:
  - AK: fireRate=6, 1 bullet, 3° spread, 15° spray cone, range 280, speedMult=1.0
  - Shotgun: fireRate=2.5, 5 pellets, 18° spread, 36° spray cone, range 160, speedMult=0.85
- Added `CHARACTER_SHAPES` array (6 shapes)
- Adjusted zone tuning (own=1.3x speed, enemy=0.7x)

#### `server/weapons/` — NEW (3 files)
- `WeaponBase.js` — cooldown timer, fire() returns Bullet array, spread calculation
- `AKWeapon.js` — instantiates WeaponBase with AK config
- `ShotgunWeapon.js` — instantiates WeaponBase with Shotgun config

#### `server/Player.js` — MODIFIED
- Added `weaponType`, `weapon` instance, `weaponConfig` fields
- Added `shapeIndex` (playerIndex % 6)
- Movement speed now multiplied by `weaponConfig.speedMult`
- Ink drain now uses `weaponConfig.inkDrain`
- `serialize()` includes `shapeIndex` and `weaponType`

#### `server/Bot.js` — REBUILT
- Random weapon assignment (AK or Shotgun)
- Added `wantsToShoot` flag — set true when targeting player/checkpoint in range
- Added **wall-probing**: checks 3 tiles ahead, deflects angle if wall detected
- Replaced rectangular edge avoidance with **hub-pull**: bots pulled toward map center when too far
- Bots now target ALL alive players (not just humans)

#### `server/GameRoom.js` — MODIFIED
- Uses `CHECKPOINT_POSITIONS` instead of `CORNER_CHECKPOINTS`
- Creates 5 bots instead of 3
- `handleShoot()` now calls `player.weapon.fire()` which returns bullet array (supports multi-pellet)
- Added **weapon cooldown ticking** each step
- Added **bot shooting logic**: checks `wantsToShoot`, calls `weapon.fire()`
- Spray cone uses **weapon-specific** `sprayRange` and `sprayHalfAngle`
- `_killPlayer()` now accepts optional `killerId` parameter
- `addPlayer()` accepts `name` and `weaponType` parameters
- Added `reset()` method for new matches
- Late-joining players get their spawn zone painted

#### `server/Checkpoint.js` — MODIFIED
- Added **healing mechanic**: allied paint tiles in checkpoint radius HEAL HP
- `checkDestruction()` now counts both damage (enemy paint) and heal (ally paint)
- HP clamped to [0, maxHp]

#### `server/Bullet.js` — MODIFIED
- Constructor accepts optional `speed` parameter (weapon-specific bullet speed)

#### `server/index.js` — MODIFIED
- Added `join` event handler: `socket.on('join', {name, weapon})`
- Added `joined` flag to prevent double-join race condition
- Auto-join fallback after 800ms if client never sends join
- Added `request_reset` event for new matches

#### `src/main.js` — MODIFIED
- Added `LobbyScene` to scene array (starts first)
- Removed manual `game.events.on('ready')` — scenes auto-start

#### `src/scenes/LobbyScene.js` — NEW
- Paper.io 2 inspired start screen
- Animated background paint blobs
- Title: "CHECKPOINT PAINT.io"
- Character shape preview with left/right cycling arrows
- Weapon selector: AK vs SHOTGUN toggle buttons
- Name input via keyboard capture
- Pulsing PLAY button
- Rank display from localStorage
- Leaderboard from localStorage
- On PLAY: stores name + weapon in Phaser registry, starts GameScene + HUDScene

#### `src/scenes/GameScene.js` — HEAVILY MODIFIED
- **Character texture generation REBUILT**: `_ensureCharacterTextures()` now generates 6 unique body shapes × all colors:
  - 0: Circle
  - 1: Rounded square
  - 2: Wide oval
  - 3: Triangle (pointing right)
  - 4: 4-lobe star
  - 5: Tall oval
- Textures keyed as `char_{shapeIndex}_{hexColor}` (was `char_base_{hexColor}`)
- **Two gun textures**: `char_gun_ak` (longer) and `char_gun_shotgun` (shorter/wider)
- `_createPlayerSprite()` uses `p.shapeIndex` and `p.weaponType` to pick correct textures
- **Spray cone indicator** is now weapon-aware: AK shows 15° cone, Shotgun shows 36° cone
- `onGameOver()` passes `selfId` to WinScene for winner detection
- SprayEffect.update() call now passes `p.weaponType`
- Imported `CHARACTER_SHAPES` from constants

#### `src/scenes/WinScene.js` — REBUILT
- Receives `selfId` from GameScene data to correctly detect if player won
- Shows "VICTORY!" for winner, "GAME OVER" for losers
- Winner gets +30 rank points saved to localStorage
- Updates localStorage leaderboard
- "PLAY AGAIN" returns to LobbyScene (not page reload)
- Animated rank points display

#### `src/systems/NetworkManager.js` — MODIFIED
- On construction, immediately emits `join` event with name + weapon from Phaser registry

#### `src/systems/SprayEffect.js` — MODIFIED
- `update()` accepts `weaponType` parameter
- Spray particle spread is weapon-specific: 15° for AK, 36° for Shotgun
- Shotgun emits more particles (6 stream + 3 drips vs 4 + 2)

#### `src/systems/TerritoryMap.js` — UNCHANGED
- Still works — uses `isWall()` from shared constants which now returns blob-based walls

#### `src/scenes/HUDScene.js` — UNCHANGED
- Should still work — listens to GameScene events

---

## 4. TRUST WARNING

**DO NOT trust that any of these changes work correctly.**

Known risks:
- Character texture generation uses Phaser graphics API — shapes may not render as expected
- LobbyScene keyboard input may conflict with GameScene input capture
- NetworkManager join timing may race with server auto-join
- Bot wall-probing deflection may be too aggressive (erratic bouncing)
- Weapon balance is theoretical — never playtested
- WinScene → LobbyScene transition may not properly clean up socket/state
- SprayEffect.predictLocalPaint() still uses default cone params (not weapon-specific)

---

## 5. CORE RULE

**Audit first. Keep only what is truly good. Rebuild anything that is weak.**

If a system feels bad, looks bad, or is hard to extend → REBUILD IT.
Do NOT patch bad systems. Do NOT preserve code just because it exists.

---

## 6. CURRENT SYSTEM STATE

### Likely working (server logic):
- Blob map geometry (verified mathematically — all spawns inside blobs, blobs connected)
- Map seeding with blob walls
- Weapon fire mechanics (WeaponBase cooldown + bullet creation)
- Checkpoint healing logic
- Game loop structure

### Likely broken or uncertain (MUST TEST):
- **Full game startup flow**: LobbyScene → join → GameScene → play → WinScene → back to lobby
- **Character shape rendering**: textures generated procedurally, never visually verified
- **Bot behavior on blob map**: wall probing + hub pull never tested in runtime
- **Spray visual feedback**: weapon-specific spread in SprayEffect never tested
- **Scene cleanup on Play Again**: socket may not reconnect properly
- **Name input in LobbyScene**: keyboard capture may conflict
- **HUD updates**: may need adjustment for new player data fields

### NOT implemented:
- Territory map does NOT pre-render blob wall boundary on client (walls come from server initial tiles, which skips wall tiles in serializeBinary)
- No visual distinction between wall void and neutral floor on client
- No respawn invulnerability visual
- No death paint splatter on ground
- No minimap

---

## 7. NEXT STEPS (Priority Order)

1. **GET IT RUNNING** — `npm run dev`, open browser, fix any startup crashes
2. **Fix scene flow** — Lobby → Game → Win → Lobby must work end-to-end
3. **Verify blob map renders** — walls should create ink-spot shape, not rectangle
4. **Verify character shapes** — each of 6 players should look different
5. **Test weapons** — AK single shot, Shotgun 5-pellet spread, different spray cones
6. **Test bot AI** — bots should navigate blob map without getting stuck
7. **Test combat** — bullets hit players, spray paints territory, checkpoints take damage/heal
8. **Polish movement feel** — responsive WASD, no sticking on blob curves
9. **Polish visuals** — clear wall boundaries, readable territory, clean UI
10. **Balance weapons** — playtest and tune fire rates, spread, ink drain, speed

---

## 8. TARGET GAME

The final game should feel like:

**Paper.io 2**: clean visuals, smooth movement, clear territory ownership, easy readability, simple satisfying loop

**+ Dye Hard**: combat with AK + Shotgun, checkpoint bases that can be attacked/defended, paint-based territory control, distinct player characters

**Top-down view. Blob-shaped arena (ink-spot). 6 players. Territory painting + shooting + checkpoint pressure.**

---

## 9. NON-GOAL

- Do NOT waste time preserving bad code just because it exists
- Do NOT assume the existing implementation is correct
- Do NOT patch broken systems — rebuild them
- Do NOT add features before core gameplay works and feels good

---

## 10. REFERENCE FILES

The Unity reference implementation is in `temp-repo/paint-game/Assets/_Project/Scripts/` (NOT in this repo).
Key files that were used as reference:
- `GameConstants.cs` — blob definitions, spawn tiles, weapon configs
- `PlayerVisuals.cs` — 6 character shape formulas
- `CheckpointController.cs` — healing mechanic
- `BotController.cs` — wall probing
- `WeaponBase.cs` / `AKWeapon.cs` / `ShotgunWeapon.cs` — weapon system

These are NOT in this repo. They were in the parent `io-app` GitHub repo under `paint-game/`.

---

## KEYWORDS: AI_HANDOFF CONTINUE_FROM_HERE RESUME_STATE
