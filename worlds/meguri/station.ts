/** The New Year station: a long timber platform, half in snow and half in blossom. */
import { Mesh, type BufferGeometry } from 'three';
import { buildPlatform, merge, type WorldContext } from '../../src/core';
import { inn } from './layout';
import { box, C, lampShape, post, roof, type Mats } from './look';
export function makeStation(ctx: WorldContext, mats: Mats) {
  buildPlatform(ctx as never, inn, 'right', { color: '#a08a72', edge: '#d8cfae', tag: 'wood' });
  const g: BufferGeometry[] = [], L: BufferGeometry[] = [], solid: BufferGeometry[] = [];
  // Canopy over the middle of the platform (z -95 … -10), leaving the ends open to the sky.
  for (let i = 0; i < 8; i++) { const z = -96 + i * 12.2; for (const x of [-4.2, -7.9]) { solid.push(post(x, 1.2, 4.9, z, 0.15, C.dark, 8)); g.push(box(x, 1.3, z, 0.5, 0.26, 0.5, C.stoneDark)); } g.push(box(-6, 4.85, z, 6.2, 0.24, 0.24, C.wood), box(-6, 4.45, z, 4.4, 0.14, 0.16, C.dark)); L.push(lampShape(-6.05, 3.95, z + 6.1, 0.24)); g.push(box(-6.05, 4.6, z + 6.1, 0.03, 0.7, 0.03, C.dark)); }
  const r1 = roof(90, 7.6, 1.7, '#4d5a72', { hip: 0.06, lift: 0.35, thick: 0.22 }); r1.rotateY(Math.PI / 2); r1.translate(-6, 5, -53); g.push(r1); for (const x of [-4.2, -7.9]) g.push(box(x, 4.78, -53, 0.2, 0.22, 88, C.wood));
  // Benches, and the board that says where the year is.
  for (const z of [-84, -60, -36, -14]) solid.push(box(-7.7, 1.62, z, 0.55, 0.12, 2.6, C.pale), box(-7.7, 1.4, z - 1, 0.45, 0.4, 0.12, C.dark), box(-7.7, 1.4, z + 1, 0.45, 0.4, 0.12, C.dark));
  const m = new Mesh(merge(g), mats.paint), s = new Mesh(merge(solid), mats.paint), l = new Mesh(merge(L), mats.lamp); m.castShadow = s.castShadow = m.receiveShadow = true; ctx.add<Mesh>(m, l); ctx.solid(s, { tag: 'wood' });
}
