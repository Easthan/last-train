import { Vector4 } from 'three';
import { st } from '../geo';
import type { RoomPlan } from './index';
const V = (x: number, y: number, z: number, w: number) => new Vector4(x, y, z, w);
export const lantern: RoomPlan = {
  trim: { panel: st('#5a3520', 0.4, 0, 'woodZ'), frame: st('#6b4024', 0.32, 0, 'woodZ'), upper: st('#24504c', 0.7, 0, 'paper'), ceil: st('#e8dcc0', 0.8), rib: st('#5a3520', 0.35, 0, 'woodY'), floor: st('#5a3822', 0.4, 0, 'carpet'), metal: st('#c8954a', 0.27, 1, 'brass'), drape: st('#7a2434', 0.9, 0, 'velvet') },
  pal: ['#4a1626', '#1f4f4c', '#c79a55', '#8fae8a'], wall: '#3c4a40', ceil: '#e8dcc0', lamps: [V(0, 2.4, -7, 0.5), V(0, 2.4, -3, 0.5), V(0, 2.4, 3, 0.5), V(0, 2.4, 7, 0.5)],
  furnish() {},
};
