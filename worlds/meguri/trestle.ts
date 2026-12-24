/** Timber under the line where it leaves the mountain: the way in over the cloud, and the last span at the top. */
import { type BufferGeometry, Mesh } from 'three';
import { merge, type V3, type WorldContext } from '../../src/core';
import { EDGE, ground, inn, out, radius } from './layout';
import { beamBetween, box, C, post, type Mats } from './look';
export async function makeTrestle(ctx: WorldContext, mats: Mats) {
  const span = async (rail: typeof inn, s0: number, s1: number, floor: number) => { for (let a = s0; a < s1; a += 132) { const g: BufferGeometry[] = []; for (let s = a; s < Math.min(s1, a + 132); s += 12) { const p = rail.point(s), t = rail.tangent(s), nx = -t.z, nz = t.x, gy = radius(p.x, p.z) < EDGE + 40 ? Math.max(floor, ground(p.x, p.z)) : floor, top = p.y - 0.75, h = top - gy; if (h < 1.6) continue;
        const at = (k: number, y: number, f = 0): V3 => [p.x + nx * k + t.x * f, y, p.z + nz * k + t.z * f]; g.push(beamBetween(at(-2.6, top), at(2.6, top), 0.42, C.wood)); for (const k of [-1, 1]) { g.push(beamBetween(at(k * 1.7, top), at(k * (1.9 + h * 0.13), gy - 3), 0.4, C.dark)); }
        for (let y = top - 6; y > gy; y -= 7) { const w = 1.8 + (top - y) * 0.13, w2 = 1.8 + (top - y + 7) * 0.13; g.push(beamBetween(at(-w - 0.4, y), at(w + 0.4, y), 0.26, C.wood), beamBetween(at(-w, y), at(w2, y - 7), 0.17, C.wood)); }
        const q = rail.point(Math.min(s1, s + 12)), u = rail.tangent(Math.min(s1, s + 12)); for (const k of [-1.25, 1.25]) g.push(beamBetween([p.x + nx * k, p.y - 0.62, p.z + nz * k], [q.x - u.z * k, q.y - 0.62, q.z + u.x * k], 0.3, C.wood, 0.5)); }
      if (g.length) { const m = new Mesh(merge(g), mats.paint); m.castShadow = true; m.name = 'trestle'; ctx.add(m); } await ctx.breathe(); } };
  await span(inn, 0, inn.length - 175, -34); const end = out.nodeS[17]; await span(out, 60, end + 6, -40); void box; void post;
}
