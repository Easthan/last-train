/** The mountain's own forest, the straw rings, and road lamps: things that stand in every century. */
import { CylinderGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry } from 'three';
import { at, fbm2, merge, rng, scatter, type V3, type WorldContext } from '../../src/core';
import { CX, CZ, DEG, EDGE, free, ground, out, P, roadLine, steep, TAU, xz } from './layout';
import { rock, stoneLantern, strawRing, tree, type Mats } from './look';

type Place = { p: V3; ry: number; s: number };
/** Trees per face: kind and share. */
const MIX: ['cherry' | 'maple' | 'pine' | 'cedar' | 'broad', number][][] = [[['cherry', 0.62], ['broad', 0.38]], [['broad', 0.5], ['cedar', 0.5]], [['maple', 0.74], ['pine', 0.26]], [['cedar', 0.55], ['maple', 0.2], ['pine', 0.25]]];
export async function makeWoods(ctx: WorldContext, mats: Mats) {
  const S = ctx.stream, high = ctx.quality === 'high', det = high ? 1 : 0.55, kinds = ['cherry', 'maple', 'pine', 'cedar', 'broad'] as const, T = {} as Record<string, ReturnType<typeof tree>>; for (const k of kinds) { T[k] = tree(k, 3, det); S.share(T[k].trunk); S.share(T[k].leaves); await ctx.breathe(); }
  const trunk = S.share(new CylinderGeometry(0.34, 0.42, 5, 6)); trunk.translate(0, 2.5, 0); const boulder = S.share(rock(1, 4)), step = high ? 8.4 : 11.5, sectors = high ? 16 : 8;
  for (let q = 0; q < sectors; q++) {
    const a0 = (q / sectors) * 360, face = Math.floor((a0 / 360) * 4 + 1e-6), R = rng('wood' + q), sets: Record<string, Place[]> = {}, rocks: Place[] = [];
    for (let r = 62; r < EDGE - 5; r += step) for (let a = a0; a < a0 + 360 / sectors; a += (step / r) / DEG) { const d = a + (R() - 0.5) * (step / r) / DEG, rr = r + (R() - 0.5) * step, [x, z] = xz(d, rr), n = fbm2(x / 48, z / 48, 3, 12), st = steep(x, z), roll = R(), spur = 1 - Math.min(1, Math.abs(((d + 45) % 90) - 45) * DEG * rr / 24);
      if (st > 0.95 || !free(x, z, 1.5)) { if (st > 0.8 && roll < 0.14 && free(x, z, 1)) rocks.push({ p: [x, ground(x, z) - 0.6, z], ry: R() * 6, s: 0.8 + R() * 2.6 }); continue; }
      const dens = 0.24 + n * 0.75 + spur * 0.4 - (rr < 120 ? 0.18 : 0) - (face === 0 && rr < 335 && rr > 175 && spur < 0.2 ? 0.17 : 0); if (roll > dens) { if (roll > 0.965) rocks.push({ p: [x, ground(x, z) - 0.4, z], ry: R() * 6, s: 0.5 + R() * 1.2 }); continue; }
      let t = R(), k: string = MIX[face][0][0]; for (const [kind, share] of MIX[face]) { if ((t -= share) <= 0) { k = kind; break; } } (sets[k] ??= []).push({ p: [x, ground(x, z) - 0.15, z], ry: R() * TAU, s: 0.72 + R() * 0.62 }); }
    for (const [k, list] of Object.entries(sets)) { const a = scatter(T[k].trunk, mats.flat, list), b = scatter(T[k].leaves, mats.leaf[T[k].leaf], list); a.name = b.name = 'woods'; ctx.add(a, b); const c = new InstancedMesh(trunk, mats.flat, list.length); const M = new Matrix4(), Q = new Quaternion(), V = new Vector3(), W = new Vector3(); list.forEach((o, i) => c.setMatrixAt(i, M.compose(V.set(...o.p), Q, W.setScalar(o.s)))); ctx.physics.add(c, { tag: 'wood' }); c.dispose(); }
    if (rocks.length) ctx.solid(scatter(boulder, mats.flat, rocks), { tag: 'stone' }); await ctx.breathe();
  }
}
/** Four rings the train goes through on its way up, and one at the New Year for walkers. */
export function makeRings(ctx: WorldContext, mats: Mats) {
  const g = ctx.stream.share(strawRing(7.2)), list: { s: number }[] = []; for (const d of [0, 90, 180, 270, 357]) { let best = 0, bd = 1e9; for (let s = 0; s < out.length; s += 2) { const p = out.point(s), a = Math.atan2(p.z - CZ, p.x - CX) / DEG, k = Math.abs(((a - d + 540) % 360) - 180); if (d === 0 ? s < 30 && Math.abs(s - 16) < bd : s > 60 && s < 1500 && k < bd) { bd = d === 0 ? Math.abs(s - 16) : k; best = s; } } list.push({ s: best }); }
  for (const { s } of list) { const m = new Mesh(g, mats.paint), p = out.point(s), t = out.tangent(s); m.position.copy(p); m.position.y -= 1.5; m.lookAt(p.x + t.x, p.y - 1.5 + t.y * 0, p.z + t.z); m.castShadow = true; m.userData.noCollide = true; m.name = 'ring'; ctx.add(m); }
  // Walkers' rings, over the Round Road at each turn of season.
  const small = ctx.stream.share(strawRing(3.1)); for (const d of [0, 90, 180, 270]) { const i = roadLine.reduce((b, p, j) => { const a = Math.abs(((Math.atan2(p[2] - CZ, p[0] - CX) / DEG - d + 540) % 360) - 180); return a < b[1] ? [j, a] : b; }, [0, 1e9])[0], p = roadLine[i], n = roadLine[(i + 1) % roadLine.length], m = new Mesh(small, mats.paint); m.position.set(p[0], ground(p[0], p[2]) - 0.55, p[2]); m.lookAt(n[0], m.position.y, n[2]); m.castShadow = true; m.userData.noCollide = true; ctx.add(m); }
}
export function makeLamps(ctx: WorldContext, mats: Mats) {
  const L = stoneLantern(), pl: Place[] = []; let run = 0; for (let i = 1; i < roadLine.length; i++) { const a = roadLine[i - 1], b = roadLine[i], d = Math.hypot(b[0] - a[0], b[2] - a[2]); run += d; if (run < 27) continue; run = 0; const nx = -(b[2] - a[2]) / d, nz = (b[0] - a[0]) / d, s = i % 2 ? 1 : -1, x = b[0] + nx * 3.1 * s, z = b[2] + nz * 3.1 * s; pl.push({ p: [x, ground(x, z), z], ry: i, s: 1 }); }
  ctx.solid(scatter(ctx.stream.share(L.body), mats.flat, pl), { tag: 'stone' }); const f = scatter(ctx.stream.share(L.lamps), mats.lamp, pl, false); ctx.add(f); return f;
}
void at; void merge; void P; export type { BufferGeometry };
