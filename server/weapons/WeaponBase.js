import { TICK_RATE } from '../../shared/constants.js';
import { Bullet } from '../Bullet.js';

export class WeaponBase {
  constructor(config) {
    this.config = config;
    this._fireCooldown = 0;
    this._ticksPerShot = Math.ceil(TICK_RATE / config.fireRate);
  }

  tickCooldown() {
    if (this._fireCooldown > 0) this._fireCooldown--;
  }

  canFire() {
    return this._fireCooldown <= 0;
  }

  /**
   * Fire weapon. Returns array of Bullet objects.
   * @param {string} ownerId
   * @param {number} ownerIndex - color index
   * @param {number} x - world x
   * @param {number} y - world y
   * @param {number} aimAngle - radians
   * @returns {Bullet[]}
   */
  fire(ownerId, ownerIndex, x, y, aimAngle) {
    if (!this.canFire()) return [];
    this._fireCooldown = this._ticksPerShot;
    return this._createBullets(ownerId, ownerIndex, x, y, aimAngle);
  }

  _createBullets(ownerId, ownerIndex, x, y, aimAngle) {
    const cfg = this.config;
    const deg2rad = Math.PI / 180;
    const bullets = [];

    for (let i = 0; i < cfg.bulletsPerShot; i++) {
      const spread = (Math.random() - 0.5) * 2 * cfg.spreadDeg * deg2rad;
      const angle = aimAngle + spread;
      bullets.push(new Bullet(ownerId, ownerIndex, x, y, angle, cfg.bulletSpeed));
    }

    return bullets;
  }
}
