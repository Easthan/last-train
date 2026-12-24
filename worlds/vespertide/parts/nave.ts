/** The Kelp Nave: the bright shelf above the city. Kelp in two rows like a church, the first drowned village, and the oldest bell. */
import type { Object3D } from 'three';
import { smooth } from '../../../src/core';
import type { Kit, Part } from '../kit';
import { height } from '../layout';
import { buildChapel } from './nave-chapel';
import { buildKelp } from './nave-kelp';
import { surfaceMaterial } from './nave-kit';
import { buildMeadow, buildShelf, nearWaterway, room } from './nave-shelf';
import { buildVillage } from './nave-village';
export async function buildNave(k: Kit): Promise<Part> {
  const { ctx, bells } = k, stone = ctx.stream.share(surfaceMaterial(ctx.quality === 'high'));
  /** 1 where giant kelp may grow, 0 where it must not. */
  const clear = (x: number, z: number) => { if (Math.hypot(x + 176, z + 70) < 60 || (Math.abs(x + 176) < 34 && z < -100) || (x > -272 && x < -126 && z > 10 && z < 170) || (x > -135 && z > -62 && z < 30) || nearWaterway(x, z) < 12) return 0; return smooth(3, 5, room(x, z)); };
  const ch = await buildChapel(k, stone); await ctx.breathe(); const v = await buildVillage(k, stone); const shelf = await buildShelf(k, stone); await buildKelp(k, clear); const m = await buildMeadow(k, stone, v.table, v.lit, v.floors), g = (x: number, z: number): [number, number, number] => [x, height(x, z) + 0.15, z];
  /** Swimmers keep their depth, so these points are in open water, not on the ground. */
  const swim = (...p: [number, number][]): [number, number, number][] => p.map(([x, z]) => [x, 110, z]);
  // Small things are drawn only when someone is near enough to care.
  const cam = ctx.camera.position, near: [Object3D, number][] = [...v.near, ...m.small].map((o) => [o, ctx.quality === 'high' ? 175 : 95]);
  // A shadow nobody can see still costs its triangles.
  const cast = ctx.quality === 'high' ? 1 : 0.6, shade = (o: Object3D, d: number, r: number) => { o.castShadow = d < r * cast; };
  return {
    update: (dt) => { m.update(dt); for (const [o, r] of near) o.visible = Math.hypot(cam.x + 185, cam.z - 80) < r; shade(ch.body, Math.hypot(cam.x + 176, cam.z + 80), 75); shade(v.body, Math.hypot(cam.x + 195, cam.z - 85), 95); shade(shelf, Math.min(nearWaterway(cam.x, cam.z), Math.abs(cam.x + 74) + Math.max(0, Math.abs(cam.z) - 140)), 45); },
    tour: [
      { name: 'kelp nave', at: g(-176, -232), look: [-176, 128, -70], via: 'jump' },
      { name: 'drowned village', at: [-190, Math.max(height(-190, 62) + 0.15, 109.3), 62], look: [-205, 110, 100], path: swim([-168, -150], [-116, -128], [-110, -70], [-112, -14], [-150, 14], [-180, 42]) },
      { name: 'old nave', at: ch.stair[3], look: [-176, 126, -70], path: [...swim([-173, 8]), g(-174, -30), ch.south, [-176, ch.stair[0][1], -63], [-172, ch.stair[0][1], -74], ch.stair[0], [-168.9, ch.stair[0][1] + 1.6, -71.4], ...ch.stair.slice(1, 3)], before: () => bells.ring(bells.get('nave'), true) },
    ],
  };
}
