/** The plan of the Stacks: lanes, the hand-laid way up, and every tower. Pure data, so near and far pieces agree. */
import { rng, smooth } from '../../src/core';
import { off } from './stacks-light';
import type { P3 } from './layout';

export const Y0 = 2, SQUARE: P3 = [-196, Y0, -108], HALL = { x: -222, z: -146, half: 12, top: 46, y1: 24 }, KITCHEN = { x: -174, z: -112, w: 12, d: 13, h: 4.6 };
export const LANES: [number, number][][] = [
  [[-150, -60], [-172, -78], [-190, -102], [-214, -95], [-240, -74], [-278, -50]],
  [[-196, -108], [-186, -130], [-164, -160], [-144, -188], [-130, -215]],
  [[-196, -108], [-222, -121], [-250, -132], [-280, -128]],
];
const KEEP: [number, number][][] = [[[-150, -60], [-100, -250]], [[-150, -60], [-26, -8]]]; // sky the Handlers need
/** Rooftops on the way: B from the hall's high door, C below it, then down to the plaza. */
export const ROOF_B = { x: -166, z: -138, w: 14, d: 14, top: 22 }, ROOF_C = { x: -159, z: -106, w: 12, d: 12, top: 14 };
export interface Tower { x: number; z: number; s: number; top: number; kind: 'cube' | 'box'; ry: number; seed: number }
export const TOWERS: Tower[] = (() => {
  const r = rng('stacks'), o: Tower[] = [];
  for (let gx = -290; gx <= -112; gx += 13.4) for (let gz = -212; gz <= -14; gz += 13.4) {
    const x = gx + r.range(-1.5, 1.5) + (Math.round(gz / 13.4) % 2) * 3, z = gz + r.range(-1.5, 1.5), s = r.range(8.2, 10.6), h = s * 0.6, d = Math.hypot(x + 190, z + 110), seed = r.int(0, 1e6), kind = r() < 0.34 ? 'box' : 'cube' as const, k = r();
    if (d > 97 || LANES.some((l) => off(l, x, z) < 2.7 + h) || KEEP.some((l) => off(l, x, z) < 13 + h) || Math.hypot(x + 150, z + 60) < 19 + h || Math.hypot(x - SQUARE[0], z - SQUARE[2]) < 13.5 + h) continue;
    if (Math.abs(x - HALL.x) < 14.5 + h && Math.abs(z - HALL.z) < 14.5 + h) continue; if (Math.abs(x - KITCHEN.x) < 8 + h && Math.abs(z - KITCHEN.z) < 8.5 + h) continue;
    if (Math.abs(x - ROOF_B.x) < 8.5 + h && Math.abs(z - ROOF_B.z) < 8.5 + h) continue; if (Math.abs(x - ROOF_C.x) < 7.5 + h && Math.abs(z - ROOF_C.z) < 7.5 + h) continue; if (off([[-160, -131], [-160, -72]], x, z) < 3 + h || off([[-210, -136.3], [-173, -136.3]], x, z) < 2.5 + h) continue;
    const view = x > -215 && z < -150 ? 30 : 99, west = smooth(-150, -250, x), edge = 1 - 0.55 * smooth(66, 97, d); o.push({ x, z, s, kind, ry: r.range(-0.1, 0.1), seed, top: Math.min(view, Math.max(13, (16 + 28 * west + 26 * k * k) * edge)) });
  } return o;
})();
