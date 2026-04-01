import { WEAPONS } from '../../shared/constants.js';
import { WeaponBase } from './WeaponBase.js';

export class ShotgunWeapon extends WeaponBase {
  constructor() {
    super(WEAPONS.SHOTGUN);
  }
}
