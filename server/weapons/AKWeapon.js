import { WEAPONS } from '../../shared/constants.js';
import { WeaponBase } from './WeaponBase.js';

export class AKWeapon extends WeaponBase {
  constructor() {
    super(WEAPONS.AK);
  }
}
