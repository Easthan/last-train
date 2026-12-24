/** The Breaker: a wave caught as it curls. Its back is a hill of the skin (layout.surface); this is the hollow, the lip and the spray. */
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, Mesh, Quaternion, Vector3 } from 'three';
import { at, clamp, fbm2, lerp, merge, noise2, paint, rng, scatter, smooth, type V3 } from '../../src/core';
import { shipGeometry } from './hull';
import { breakerK, breakerX, PAL, surface } from './layout';
import type { Kit, Part } from './parts';

const Z0 = 268, Z1 = 540;
// Outline of the hollow and of the outside, from the foot, up the face, over the train and down to the lip.
const IN: [number, number][] = [[14.5, -2], [18.5, 6], [21, 16], [21.8, 27], [19, 38], [12, 45.5], [2, 48], [-9, 45], [-18, 37], [-24, 26], [-26.5, 15]];
const OUT: [number, number][] = [[30, 40], [29, 47], [27, 53], [24, 57.5], [17, 60.5], [7, 61], [-5, 57.5], [-17, 49], [-25, 37], [-28, 25], [-27, 14.5]];
const along = (l: [number, number][], t: number): [number, number] => {
  const f = clamp(t) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(f)), k = f - i, p = l[Math.max(0, i - 1)], a = l[i], b = l[i + 1], q = l[Math.min(l.length - 1, i + 2)];
  const c = (n: 0 | 1) => 0.5 * (2 * a[n] + (b[n] - p[n]) * k + (2 * p[n] - 5 * a[n] + 4 * b[n] - q[n]) * k * k + (3 * a[n] - p[n] - 3 * b[n] + q[n]) * k * k * k); return [c(0), c(1)];
};
/** How far the curl has come over at this z: 0 still a slope, 1 a full barrel. Torn into tongues along the lip. */
const reach = (z: number) => { const k = breakerK(z); return lerp(0.34, 1, smooth(0.5, 0.98, k)) * (1 - 0.10 * (0.5 + 0.5 * noise2(z / 11, 3, 5)) - 0.07 * (0.5 + 0.5 * noise2(z / 3.7, 9, 6))); };

export async function buildBreaker({ ctx, mats }: Kit): Promise<Part> {
  const high = ctx.quality === 'high', nz = high ? 150 : 76, nt = high ? 52 : 28;
  const sheet = (inside: boolean, z0: number, z1: number, n: number) => {
    const P = new Float32Array((n + 1) * (nt + 1) * 3), C = new Float32Array(P.length), I: number[] = [];
    for (let j = 0; j <= n; j++) {
      const z = lerp(z0, z1, j / n), k = Math.max(0.02, breakerK(z)), ax = breakerX(z), r = reach(z);
      for (let i = 0; i <= nt; i++) {
        const t = (i / nt) * r, q = along(inside ? IN : OUT, t), rib = fbm2(z / 5.5, t * 1.3, 3, 41) * 0.9 + noise2(z / 1.7, t * 2, 44) * 0.22, bulge = fbm2(z / 26, t * 2.2, 2, 47) * 1.6;
        const e = smooth(0.0, 0.12, t) * (inside ? -1 : 1) * (rib + (inside ? Math.min(0, bulge) : bulge)), tip = smooth(r - 0.14, r, t), o = (j * (nt + 1) + i) * 3, u = q[0] + e * 0.75, y = q[1] * k + e * 0.6 * k;
        P[o] = ax + u + 0.4 * tip * noise2(z / 2, 1, 3); P[o + 1] = y; P[o + 2] = z + 1.2 * noise2(t * 5, z / 9, 8);
        const streak = smooth(0.15, 0.75, noise2(z / 2.3, t * 1.1, 52) * 0.6 + fbm2(z / 9, t * 3, 2, 53));
        C[o] = clamp(0.95 * smooth(r - 0.10, r - 0.01, t) + 0.45 * streak * smooth(0.25, 0.8, t) + (inside ? 0 : 0.35 * smooth(0.12, 0.35, t) * (1 - smooth(0.5, 0.7, t)))); C[o + 1] = clamp(0.22 + 0.72 * smooth(0.12, 0.85, t) + 0.22 * rib); C[o + 2] = 0;
        if (i < nt && j < n) { const a = j * (nt + 1) + i, b = a + 1, c = a + nt + 1, d = c + 1; if (inside) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); }
      }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const mid = (Z0 + Z1) / 2;
  for (const [a, b] of [[Z0, mid], [mid, Z1]]) {
    const g = merge([sheet(true, a, b, nz >> 1), sheet(false, a, b, nz >> 1)]); await ctx.breathe(); const m = new Mesh(g, mats.stand); m.castShadow = false; m.receiveShadow = false; m.name = 'breaker'; ctx.add(m); await ctx.breathe();
  }
  // Solid stand-in: the hollow's wall and the top of the curl.
  { const g = sheet(true, Z0, Z1, 40), h = sheet(false, Z0, Z1, 40); ctx.physics.addGeometry(g, undefined, { tag: 'glass' }); ctx.physics.addGeometry(h, undefined, { tag: 'glass' }); await ctx.breathe(); }
  // Spray that had already left the wave: beads, strings and torn sheets, hanging in front of the lip.
  const r = rng('breaker'), bead = paint(new IcosahedronGeometry(1, 1), (p, n, c) => c.setRGB(0.12 + 0.3 * clamp(n.y), 0.85, 0)), beads: { p: V3; s: V3; q: Quaternion }[] = [], q = new Quaternion(), dir = new Vector3(), up = new Vector3(0, 1, 0);
  for (let i = 0; i < (high ? 620 : 240); i++) {
    const z = r.range(330, 470), k = breakerK(z), a = along(OUT, reach(z)), f = Math.pow(r(), 1.7), x = breakerX(z) + a[0] - f * 20 + r.gauss() * 1.5, y = a[1] * k + r.gauss() * 5 * (0.4 + f) + 5 * Math.sin(f * 3) - f * 10; if (y < surface(x, z) + 0.6) continue;
    const s = 0.09 + 0.42 * Math.pow(r(), 5) + 0.1 * r(); dir.set(-1, r.range(-0.9, 0.4), r.range(-0.4, 0.4)).normalize(); beads.push({ p: [x, y, z], s: [s, s * r.range(1, 3.4), s], q: q.setFromUnitVectors(up, dir).clone() });
  }
  { const m = scatter(bead, mats.stand as never, beads, false); m.userData.noCollide = true; ctx.add(m); } await ctx.breathe();
  // Strings of falling water under the lip.
  const strings: BufferGeometry[] = []; for (let i = 0; i < (high ? 46 : 20); i++) { const z = r.range(352, 455), k = breakerK(z), a = along(IN, reach(z)), L = r.range(1.5, 7.5), w = r.range(0.1, 0.34); strings.push(at(paint(drip(L, w), (p, _n, c) => c.setRGB(0.1, 0.9, 0)), breakerX(z) + a[0] + r.range(-1, 0.6), a[1] * k + 0.4, z, r() * 6)); }
  { const m = new Mesh(merge(strings), mats.stand); m.userData.noCollide = true; ctx.add(m); }
  await ctx.breathe();
  // The Second Opinion: a smack the wave was carrying, left at the very top. Her crew built a stand for a lens beside her.
  const sz = 366, sx = breakerX(sz) + 34, sy = surface(sx, sz), ship = await shipGeometry(ctx, 'smack'), boat = new Mesh(high ? ship.near : ship.far, mats.ship); boat.position.set(sx, sy + 0.5, sz); boat.rotation.set(0.16, -1.35, 0.2, 'YXZ'); boat.castShadow = true; ctx.add(boat); boat.updateMatrixWorld(); ctx.physics.addGeometry(ship.solid, boat.matrixWorld, { tag: 'wood' });
  if (ship.cloth) { const c = new Mesh(ship.cloth, mats.cloth); c.position.copy(boat.position); c.quaternion.copy(boat.quaternion); ctx.add(c); }
  const lz = 408, lx = breakerX(lz) + 33, ly = surface(lx, lz) + 1.0, wood: BufferGeometry[] = []; const plank = (x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) => wood.push(at(paint(drumBoard(w, h, d), (p, _n, c) => { c.set(PAL.timberPale).lerp(_t.set(PAL.timberDark), 0.35 + 0.4 * noise2(p.x * 3 + x * 7, p.z * 0.7 + z, 4)); }), x, y, z, ry, 1, rx, rz));
  for (let i = -9; i <= 9; i++) { const half = Math.sqrt(Math.max(0, 1 - (i / 9.6) ** 2)) * 4.4; plank(lx + i * 0.46, ly - 0.07, lz, 0.43, 0.13, half * 2 + r.range(-0.3, 0.3)); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, px = lx + Math.cos(a) * 3.8, pz = lz + Math.sin(a) * 3.8, g = surface(px, pz); plank(px, (ly + g) / 2 - 0.4, pz, 0.26, ly - g + 1, 0.26, a, r.range(-0.08, 0.08)); if (Math.abs(a) > 0.7 && a < 5.6) { plank(lx + Math.cos(a) * 4.1, ly + 0.5, lz + Math.sin(a) * 4.1, 0.1, 1.1, 0.1, a); } }
  for (let i = 1; i < 8; i++) { const a = ((i + 0.5) / 9) * Math.PI * 2; if (a < 5.6) plank(lx + Math.cos(a) * 3.95, ly + 0.95, lz + Math.sin(a) * 3.95, 0.09, 0.07, 2.9, -a); }
  plank(lx + 6.4, (ly + surface(lx + 8.6, lz)) / 2 - 0.02, lz, 5.2, 0.12, 2.2, 0, 0, -Math.atan2(ly - surface(lx + 8.6, lz), 4.6));
  const stand = new Mesh(merge(wood), mats.ship); stand.castShadow = stand.receiveShadow = true; ctx.solid(stand, { tag: 'wood' });
  const g = (x: number, z: number, up2 = 0.2): V3 => [x, surface(x, z) + up2, z];
  return {
    spots: { lens: [lx, ly + 0.02, lz], crest: g(sx + 5, sz + 9) },
    tour: [
      { name: 'barrel', at: g(47, 372), look: [30, 26, 430], path: [g(-6, -26), g(12, 150), g(26, 262)] },
      { name: 'breaker back', at: g(182, 372), look: [70, 40, 400], path: [g(44, 262), g(120, 262)] },
      { name: 'breaker crest', at: g(sx + 12, sz + 16), look: [-60, 60, -430] },
      { name: 'breaker lens', at: [lx, ly + 0.1, lz], look: [0, 10, 0], path: [g(lx + 13, lz)] },
    ],
  };
}
const _t = new Color();
/** A hanging string of water: thin, beaded, with a drop at the end. Top at the origin. */
function drip(L: number, w: number) { const g = new CylinderGeometry(1, 1, 1, 6, 12), P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const t = 0.5 - P.getY(i), s = w * (0.55 * (1 - t) ** 2 + 0.16 + 0.1 * Math.sin(t * 19) + 0.9 * Math.exp(-(((t - 0.93) / 0.07) ** 2))) * (t > 0.985 ? 0.2 : 1); P.setXYZ(i, P.getX(i) * s, -t * L, P.getZ(i) * s); } g.computeVertexNormals(); return g; }
/** A board with its edges worn off. */
function drumBoard(w: number, h: number, d: number) { const g = new CylinderGeometry(0.7071, 0.7071, 1, 8, 1); g.rotateY(Math.PI / 8); const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), cx = clamp(x * 1.55, -0.5, 0.5), cz = clamp(z * 1.55, -0.5, 0.5); P.setXYZ(i, cx * w, P.getY(i) * h, cz * d); } g.computeVertexNormals(); return g; }
