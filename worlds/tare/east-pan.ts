/** The Garden Pan: an inverted chandelier of tree bowls, each weighed against its own water. */
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, OctahedronGeometry, Quaternion, Vector3 } from 'three';
import { fbm2, merge, noise2, rng, smooth, type TourStop, type V3 } from '../../src/core';
import { type City, type Part, rides } from './balance';
import { arc, balustrade, ball, bevel, box, C, copies, cyl, facet, helix, hoop, Kit, L, mat4, ringPts, rod, turned } from './shared';
import { cloudTree, cushion, fallGeo, fallMat, parasolTree, poolMat, tufts, weepTree } from './east-flora';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z), polar = (a: number, r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r);
const G = V(16, 0, -28), GD = V(-0.496, 0, 0.868), GR = 14; // glasshouse centre, its door, its radius
const T = [{ a: 0.22, r: 38, y: 13 }, { a: 2.78, r: 33, y: 26 }, { a: 0.75, r: 28, y: 40 }].map((t) => polar(t.a, t.r, t.y));
const RIB: [number, number][] = [[49.5, -1], [54, 9], [55, 20], [52, 32], [44, 43], [32, 52], [18, 58.5], [3.4, 62]];
const NEST = V(-8, 52.5, 12), NTREE = V(-19, 52.5, 5);

/** Shallow porcelain dish with something growing in it. The top is at y. */
function bowl(k: Kit, p: Vector3, r: number, solid = true, moss = true) {
  k.add(turned([[0.05, -r * 0.62], [r * 0.09, -r * 0.55], [r * 0.12, -r * 0.45], [r * 0.5, -r * 0.34], [r * 0.86, -r * 0.13], [r * 1.02, 0.2], [r * 0.95, 0.24], [r * 0.92, 0.02]], r > 5 ? 24 : 14, 0, true).translate(p.x, p.y, p.z), (q, n, o) => o.set(n.y > 0.4 ? C.brass : C.porcelain).multiplyScalar(0.86 + 0.14 * smooth(-r * 0.5, 0, q.y - p.y)));
  k.add(ball(r * 0.07, p.x, p.y - r * 0.64, p.z, 8), C.brass, 'brass');
  if (moss) k.add(cushion(r * 0.84, Math.min(0.42, r * 0.09), r * 0.84, r > 5 ? 4 : 2, r * 10).translate(p.x, p.y - 0.16, p.z), (q, _n, o) => o.set('#6f8f4f').lerp(new Color('#a9b766'), 0.5 + 0.5 * noise2(q.x * 0.7, q.z * 0.7)), 'stone');
  if (solid) k.wall(cyl(r * 0.96, r * 0.96, 0.4, 16, p.x, p.y - 0.18, p.z), 'earth');
}

export async function buildPan(city: City): Promise<Part> {
  const { ctx, mats, balance, east } = city, low = ctx.quality === 'low', r = rng('tare-garden'), P = new Group(); east.add(P); const ride = rides(city);
  const k = new Kit(mats);
  // ---- dish and belly
  k.wall(cyl(50, 50, 1, 48, 0, -0.5, 0), 'stone'); // the whole floor; mounds and pool stand on it as thin extras
  k.add(turned([[0.05, -47], [1.5, -44], [2.2, -40], [6, -36], [8.5, -29], [17, -22], [30, -14], [43, -6.5], [50.6, -1.6], [51.6, 0.1], [50.2, 0.42], [49.5, 0.02]], low ? 32 : 64, 0.012, true), (p, n, o) => { o.set(p.y > -0.2 ? C.brass : C.porcelain); const rib = 0.5 + 0.5 * Math.cos(Math.atan2(p.z, p.x) * 32); o.multiplyScalar(0.72 + 0.2 * rib + 0.1 * smooth(-40, 0, p.y)); if (p.y < -0.2) o.lerp(new Color('#6f8c52'), 0.5 * smooth(0.1, 0.6, noise2(p.x * 0.15, p.z * 0.15 + p.y * 0.1))); void n; });
  for (const [R, y] of [[44.5, -7.2], [31, -14.6], [17.6, -22.4]]) k.add(hoop(R, 0.35, 0, y, 0, true, 48), C.brass, 'brass');
  for (let i = 0; i < (low ? 40 : 110); i++) { const a = r() * 6.283, R = r.range(12, 50.5), y0 = -1.6 - (50.6 - R) * 0.6, len = r.range(4, 22) * (0.5 + 0.5 * noise2(a * 2, 3) + 0.4), q = polar(a, R, y0), g = rod(q, q.clone().add(V(r.range(-1, 1), -len, r.range(-1, 1))), 0.18, 3, 0.02); k.add(g, r() < 0.2 ? '#c97f74' : r() < 0.5 ? '#55784a' : '#7f9a55', 'leaf'); }
  await ctx.breathe();
  // ---- the garden floor: moss mounds round a cross of paths, sunk for the pool
  const path = (x: number, z: number) => { const R = Math.hypot(x, z); let d = Math.abs(z) - 4.6; d = Math.min(d, Math.abs(R - 15) - 1.7); const gx = x - G.x, gz = z - G.z; d = Math.min(d, Math.hypot(gx, gz) - GR - 2.2); const a = Math.atan2(z, x); d = Math.min(d, Math.max(Math.abs(R - 29) - 1.4, z < 0 && a > -1.7 ? 9 : -9)); return d; };
  const mound = (x: number, z: number) => 0.02 + smooth(0.2, 3.5, path(x, z)) * (0.25 + 1.3 * Math.max(0, fbm2(x / 9, z / 9, 3, 7) + 0.35)) * smooth(49.5, 45, Math.hypot(x, z)) ;
  { const nr = low ? 26 : 44, na = low ? 64 : 120, Q: number[] = [], pt = (i: number, j: number) => { const R = 12 + (37.6 * i) / nr, a = (j / na) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R; return [x, mound(x, z), z]; };
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1); Q.push(...a, ...c, ...b, ...a, ...d, ...c); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(Q), 3)); g.computeVertexNormals(); k.wall(g.clone(), 'earth');
    const moss = new Color('#5f8148'), gold = new Color('#a7b25e'), pave = new Color('#d9cbab'), rose = new Color('#b8716c');
    k.add(g, (p, _n, o) => { const d = path(p.x, p.z); if (d < 0.35) o.copy(pave).multiplyScalar(0.88 + 0.16 * noise2(p.x * 1.1, p.z * 1.1)); else { o.copy(moss).lerp(gold, 0.5 + 0.5 * noise2(p.x * 0.16, p.z * 0.16)); if (noise2(p.x * 0.3 + 9, p.z * 0.3) > 0.42) o.lerp(rose, 0.45); } }); }
  await ctx.breathe();
  // kerbs, causeway, weighing stage
  k.add(arc(11.6, 12.5, 0.16, 0.5, 0, Math.PI * 2, 48), C.bone); k.add(arc(3.6, 12, -0.3, 0.1, 0, Math.PI * 2, 40), '#1d4a48');
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = s * (6.1 + i * 1.42); k.add(turned([[2.2, -0.3], [2.5, 0.05], [2.35, 0.12], [0.02, 0.13]], 6, 0).scale(0.31, 1, 1).translate(x, 0.02, 0), i % 2 ? C.porcelain : C.bone); }
  k.wall(cyl(5.2, 5.2, 0.3, 24, 0, 0.15, 0), 'stone'); k.add(turned([[5.6, -0.4], [5.4, 0.1], [5.2, 0.3], [4.4, 0.3], [4.3, 0.26], [0.02, 0.26]], 32), (p, _n, o) => o.set(Math.hypot(p.x, p.z) > 4.35 ? C.brass : C.porcelain)); for (let i = 0; i < 24; i++) k.add(rod(polar(i * 0.2618, 3.2, 0.3), polar(i * 0.2618, i % 6 ? 3.8 : 2.5, 0.3), 0.05, 4), C.brass);
  // arch over the stage carrying the city's needle
  { const n = 14; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const f = (t: number) => V(s * 0.35, 0.3 + Math.sin(t * Math.PI) * 7.2, -4.9 * Math.cos(t * Math.PI)); k.add(rod(f(i / n), f((i + 1) / n), 0.16, 6), C.brass, 'brass'); } k.add(facet(arc(2.1, 2.45, 0.12, 0.24, 0, Math.PI * 2, 32)).rotateZ(0).rotateX(Math.PI / 2).translate(0, 7.5, 0), C.brass, 'brass'); for (let i = -6; i <= 6; i++) { const a = -Math.PI / 2 + i * 0.16; k.add(rod(V(Math.cos(a) * 1.7, 7.5 + Math.sin(a) * 1.7, 0), V(Math.cos(a) * 2.1, 7.5 + Math.sin(a) * 2.1, 0), i ? 0.03 : 0.07, 4), C.brass, 'brass'); } }
  await ctx.breathe();
  // ---- petal ribs, yoke, cable
  const ribAt = (a: number, t: number) => { const x = t * (RIB.length - 1), i = Math.min(RIB.length - 2, Math.floor(x)), f = x - i, c = (n: number, q: 0 | 1) => RIB[Math.max(0, Math.min(RIB.length - 1, n))][q], cr = (q: 0 | 1) => { const p0 = c(i - 1, q), p1 = c(i, q), p2 = c(i + 1, q), p3 = c(i + 2, q); return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); }; return polar(a, cr(0), cr(1)); };
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4, n = low ? 14 : 26, t = V(-Math.sin(a), 0, Math.cos(a)), Q: number[] = []; let prev: Vector3[] | null = null;
    for (let j = 0; j <= n; j++) { const f = j / n, p = ribAt(a, f), q = ribAt(a, Math.min(1, f + 0.01)).sub(ribAt(a, Math.max(0, f - 0.01))).normalize(), o = q.clone().cross(t).normalize(), w = 2.1 * Math.pow(Math.sin(Math.PI * (0.12 + 0.8 * f)), 0.8) + 0.35, d = 0.9 + 0.5 * (1 - f), ring = [p.clone().addScaledVector(t, w), p.clone().addScaledVector(o, -d), p.clone().addScaledVector(t, -w), p.clone().addScaledVector(o, d * 0.35)]; if (prev) for (let m = 0; m < 4; m++) { const A = prev[m], B = prev[(m + 1) % 4], E = ring[(m + 1) % 4], F = ring[m]; for (const v of [A, E, B, A, F, E]) Q.push(v.x, v.y, v.z); } prev = ring; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(Q), 3)); g.computeVertexNormals(); k.add(g, (p, _n, o) => { o.set(C.porcelain).lerp(new Color('#c98f82'), 0.55 * smooth(30, 62, p.y)).multiplyScalar(0.92); });
    if (!low) for (let j = 0; j < n; j++) { const p = ribAt(a, j / n), q = ribAt(a, (j + 1) / n); k.add(rod(p, q, 0.42, 5), C.brass); }
    for (let j = 0; j < (low ? 4 : 10); j++) { const p = ribAt(a, 0.12 + r() * 0.75); k.add(rod(p, p.clone().add(V(r.range(-0.7, 0.7), -r.range(3, 11), r.range(-0.7, 0.7))), 0.16, 3, 0.02), r() < 0.35 ? '#d98f86' : '#73934f', 'leaf'); }
  }
  k.add(turned([[0.3, 57], [2.6, 58.6], [4.4, 60.6], [4.6, 62], [3.4, 63.4], [1.6, 65], [1.1, 68], [1.6, 69], [0.9, 70], [0.75, 88.6]], 16, 0, true), C.brass, 'brass'); k.add(hoop(4.7, 0.3, 0, 61.4, 0, true, 24), C.vermilion);
  await ctx.breathe();
  // ---- three great terraces and the ramps between them
  const stairs = (r0: number, r1: number, y0: number, y1: number, a0: number, a1: number) => {
    k.put(helix(r0, r1, y0, y1, a0, a1, 0.45), (p, n, o) => o.set(n.y > 0.5 ? '#d8c9a8' : C.porcelain).multiplyScalar(n.y > 0.5 ? 0.9 + 0.14 * noise2(p.x, p.z) : 0.85)); const n = low ? 14 : 30, pts = (R: number) => Array.from({ length: n + 1 }, (_, i) => polar(a0 + ((a1 - a0) * i) / n, R, y0 + ((y1 - y0) * i) / n)); const trim = low ? 1 : 2; balustrade(k, pts(r1 - 0.15).slice(trim, -trim), 1.0, C.brass, low ? 6 : 2.2); balustrade(k, pts(r0 + 0.15).slice(trim, -trim), 1.0, C.brass, low ? 6 : 2.2);
    for (let i = 1; i < 6; i++) { const f = i / 6, a = a0 + (a1 - a0) * f, p = polar(a, r1, y0 + (y1 - y0) * f), q = polar(a, Math.max(6, r1 - 6), 58 - r1 * 0.12); k.add(rod(p, q, 0.06, 4), C.brass); }
  };
  stairs(40, 44, 0, 13, 2.82, 0.36); await ctx.breathe(); stairs(33, 37, 13, 26, 0.36, 2.6); await ctx.breathe(); stairs(26.8, 30.4, 26, 40, 2.6, 0.93); await ctx.breathe();
  T.forEach((t, i) => { bowl(k, t, 8.4); for (let j = 0; j < 14; j++) { const a = j * 0.449 + i, q = t.clone().add(polar(a, 3.4, 0.36)); k.add(turned([[0.7, -0.4], [0.8, 0], [0.72, 0.08], [0.02, 0.09]], 6).scale(1, 1, 0.8).translate(q.x, q.y, q.z), j % 2 ? C.porcelain : C.bone); } for (let j = 0; j < 16; j++) { const a = j * 0.3927 + 0.2 + i, q = polar(a, 7, 0).add(t); if (Math.min(...[[0.36, 42, 13], [0.36, 35, 13], [2.6, 35, 26], [2.6, 28.6, 26], [0.93, 28.6, 40], [1.1, 26, 40]].map(([b, R, y]) => q.distanceTo(polar(b, R, y)))) < 3.4) continue; const c = r() < 0.3 ? '#d28a80' : r() < 0.5 ? '#8aa65a' : '#5f8a54', sx = 0.75 + r() * 0.4, sy = 0.32 + r() * 0.22; k.add(cushion(sx, sy, sx, low ? 1 : 2, j + i * 20).translate(q.x, q.y + 0.2, q.z), c, 'leaf'); k.add(tufts(r, low ? 16 : 150, sx, sy, sx, 0.09).translate(q.x, q.y + 0.2, q.z), new Color(c).lerp(new Color('#ffe9b0'), 0.12), 'leaf'); } for (let j = 0; j < 4; j++) { const a = j * 1.57 + 0.6 + i; k.add(rod(t.clone().add(polar(a, 7.9, 0.2)), V(t.x * 0.55 + Math.cos(a) * 2, 55 - i * 0.5, t.z * 0.55 + Math.sin(a) * 2), 0.09, 5), C.brass); } });
  // fixed bowls: some to look at, three that climb to the nest
  const steps = [V(9, 44.5, 24), V(0, 48.6, 18.5)]; for (const s of steps) { bowl(k, s, 2.9); k.add(rod(s.clone().add(V(0, 0, 2.6)), ribAt(Math.PI * 0.375, 0.8), 0.08, 5), C.brass); k.add(rod(s.clone().add(V(0, 0, -2.6)), V(1, 60, 2), 0.08, 5), C.brass); }
  const hung: [number, number, number, number][] = [[-1.9, 38, 21, 5], [-2.55, 34, 32, 4.4], [-0.35, 40, 24, 5.4], [-1.2, 38, 38, 4.6], [-0.75, 22, 45, 4], [-2.9, 24, 14, 4.4], [2.0, 14, 33, 3.6]]; const hb = hung.map(([a, R, y, s]) => ({ p: polar(a, R, y), s }));
  for (const { p, s } of hb) { bowl(k, p, s, true); for (let j = 0; j < 3; j++) { const a = j * 2.09 + p.x; k.add(rod(p.clone().add(polar(a, s * 0.96, 0.2)), p.clone().multiplyScalar(0.72).setY(Math.min(58, p.y + 16 + s)), 0.07, 4), C.brass); } }
  await ctx.breathe();
  // ---- the nest: a tree held up by almost nothing
  { const piv = NEST.clone().lerp(NTREE, 0.5).setY(56); k.add(rod(NEST.clone().setY(55.6), NTREE.clone().setY(55.6), 0.16, 6), C.brass); k.add(rod(piv, V(-3, 61, 1), 0.12, 5), C.brass); k.add(hoop(0.5, 0.1, piv.x, 55.9, piv.z, false, 14), C.vermilion);
    for (const [e, R] of [[NEST, 1.7], [NTREE, 4]] as const) for (let j = 0; j < 3; j++) k.add(rod(e.clone().add(polar(j * 2.09, R, 0.1)), e.clone().setY(55.6), 0.04, 4), C.oldBrass);
    bowl(k, NTREE, 4.1); k.wall(cyl(2.2, 2.2, 0.4, 12, NEST.x, NEST.y - 0.2, NEST.z), 'wood'); for (let i = 0; i < (low ? 50 : 130); i++) { const a = r() * 6.28, b = a + r.range(0.5, 1.3), R = r.range(1.3, 2.3), y = NEST.y + (R - 1.75) * 0.75 + r.range(-0.12, 0.12); k.add(rod(polar(a, R, y).add(V(NEST.x, 0, NEST.z)), polar(b, R + r.range(-0.3, 0.3), y + r.range(-0.15, 0.2)).add(V(NEST.x, 0, NEST.z)), 0.045, 3, 0.02), ['#8a6a48', '#6f5138', '#b89968', '#9a5a44'][r.int(0, 3)]); } for (const [x, z, c] of [[-0.3, 0.2, '#cfe6e2'], [0.35, 0.1, '#e2efe6'], [0, -0.35, '#bfdcd8']] as const) k.add(ball(0.3, 0, 0, 0, 10).scale(1, 1.3, 1).translate(NEST.x + x, NEST.y + 0.3, NEST.z + z), c); }
  // ---- the glasshouse
  const D: [number, number][] = [[14, 0.1], [14.3, 5], [13, 10], [9.7, 14.6], [5.2, 17.8], [1.4, 19.6], [0.5, 22.5]], gd = Math.atan2(GD.z, GD.x), sides = 20; k.push(G.x, 0, G.z);
  k.add(turned(D.slice(1), sides), '#ffffff', 'glass'); k.add(arc(14, 14.05, 5, 4.9, gd + 0.19, gd + Math.PI * 2 - 0.19, 30), '#ffffff', 'glass'); k.wall(arc(13.8, 14.4, 5, 5, gd + 0.17, gd + Math.PI * 2 - 0.17, 30), 'glass'); k.add(arc(13.7, 14.5, 0.75, 0.75, gd + 0.17, gd + Math.PI * 2 - 0.17, 40), C.bone);
  for (let i = 0; i < sides; i++) { const a = gd + Math.PI / sides + (i / sides) * Math.PI * 2; for (let j = 0; j < D.length - 1; j++) k.add(rod(polar(a, D[j][0], D[j][1]), polar(a, D[j + 1][0], D[j + 1][1]), 0.13, 4), C.porcelain); } for (const [R, y] of D.slice(1, 5)) k.add(hoop(R, 0.16, 0, y, 0, true, sides * 2), C.brass); k.add(ball(0.9, 0, 21.6, 0, 10), C.brass, 'brass');
  for (const s of [-1, 1]) k.add(rod(polar(gd + s * 0.19, 14.3, 0), polar(gd + s * 0.16, 14.8, 5.4), 0.3, 7), C.brass, 'brass'); k.add(rod(polar(gd - 0.16, 14.8, 5.4), polar(gd + 0.16, 14.8, 5.4), 0.3, 7), C.brass, 'brass');
  k.add(arc(5.4, 13.8, 0.1, 0.1, 0, Math.PI * 2, 40), (p, _n, o) => o.set(Math.floor(Math.hypot(p.x, p.z) / 1.4 + Math.atan2(p.z, p.x) * 3) % 2 ? '#dccfb0' : '#a9b69a'));
  // the old tree on its spring scale
  k.put(turned([[3.6, 0], [3.4, 0.5], [2.2, 0.8], [2, 1.2], [4.6, 1.5], [5, 1.9], [4.8, 1.95], [4.6, 1.7], [0.02, 1.7]], 24, 0, true), C.brass, 'brass', 'metal'); k.add(cushion(4.6, 0.7, 4.6, 2, 5).translate(0, 1.65, 0), '#6d8c4c'); { const R = rng('old'), L2 = (a: number, r0: number, h: number, q: number) => polar(a + q * 1.9, r0 * (1 - q * 0.55) + Math.sin(q * 5) * 0.3, 1.7 + h * q); for (let s = 0; s < 5; s++) { const a = s * 1.257, n = 8; for (let j = 0; j < n; j++) { const x = (t: number) => 0.78 * (1 - t) + 0.2; k.add(rod(L2(a, 1.5, 9, j / n), L2(a, 1.5, 9, (j + 1.12) / n), x(j / n), 7, x((j + 1.12) / n)), s % 2 ? '#6a4d3e' : '#7d5e49'); } k.add(rod(polar(a, 1.4, 2), polar(a + 0.5, 4.2, 1.6), 0.4, 5, 0.08), '#6a4d3e'); }
    const NP = low ? 14 : 26; for (let i = 0; i < NP; i++) { const a = i * 2.4, q = i / NP, Rr = 8.4 * (1 - q * 0.72) * (0.8 + 0.2 * (i % 3) / 2), y = 7 + q * 8.6 + (i % 3) * 0.5, e = polar(a, Rr, y), sz = (low ? 2.7 : 2.15) - q * 0.6, c = i % 5 === 3 ? '#f3b9a8' : '#b4c56e', u = i % 5 === 3 ? '#c77a78' : '#6f9a5c', elbow = polar(a * 0.9, Rr * 0.5, 6.4 + q * 5.6); k.add(rod(polar(a * 0.8, 0.7, 5.4 + q * 4.6), elbow, 0.24, 5, 0.16), '#74553f'); k.add(rod(elbow, e, 0.16, 5, 0.06), '#74553f');
      const tint = (_p: Vector3, n: Vector3, o: Color) => o.set(u).lerp(new Color(c), smooth(-0.5, 0.9, n.y)); k.add(cushion(sz, sz * 0.52, sz * 0.92, low ? 1 : 3, i).translate(e.x, e.y, e.z), tint, 'leaf'); if (!low) { k.add(tufts(R, 60, sz, sz * 0.5, sz * 0.9, 0.22).translate(e.x, e.y, e.z), tint, 'leaf'); for (let j = 0; j < 4; j++) { const g = e.clone().add(polar(j * 1.6 + i, sz * 0.7, -0.1)); k.add(rod(g, g.clone().add(V(0, -R.range(0.6, 2.4), 0)), 0.03, 3, 0.005), '#9db565', 'leaf'); } } }
    for (let i = 0; i < 9; i++) { const p = polar(i * 0.698 + 0.3, 9.5 + (i % 2) * 1.6, 5.5 + (i % 3) * 1.6); k.add(ball(0.32, p.x, p.y, p.z, 8), '#ffd38a', 'lamp'); k.add(rod(p, V(p.x * 0.96, 13.2 - Math.hypot(p.x, p.z) * 0.12, p.z * 0.96), 0.02, 3), C.oldBrass); } }
  // planted benches round the wall
  for (let i = 0; i < 11; i++) { const a = gd + 0.55 + i * 0.52, p = polar(a, 11.9, 0); k.add(cushion(1.5, 1 + r() * 0.9, 1.2, low ? 1 : 2, i).translate(p.x, 0.3, p.z), r() < 0.35 ? '#c97f74' : '#5b7f4c', 'leaf'); if (!low) for (let j = 0; j < 7; j++) { const q = p.clone().add(polar(r() * 6, 0.7, 0.5)); k.add(rod(q, q.clone().add(V(r.range(-0.8, 0.8), r.range(1.2, 2.8), r.range(-0.8, 0.8))), 0.12, 3, 0.01), r() < 0.4 ? '#e3b08a' : '#9db565', 'leaf'); } } k.pop();
  await ctx.breathe();
  // ---- rim rail with a gate at each end, lamps along the avenue
  for (const [a, b] of [[0.075, Math.PI - 0.135], [Math.PI + 0.135, Math.PI * 2 - 0.075]]) balustrade(k, ringPts(49.2, 0, a, b, low ? 20 : 40), 1.05, C.brass, low ? 8 : 2.6);
  for (const x of [-42, -31, -20, 20, 31, 42]) for (const z of [-6.6, 6.6]) { k.add(turned([[0.35, 0], [0.12, 0.5], [0.07, 2.4], [0.1, 3.1]], 7, 0, true).translate(x, 0, z), C.brass, 'brass'); k.add(turned([[0.05, 3], [0.36, 3.35], [0.42, 3.7], [0.2, 4.05], [0.02, 4.15]], 8, 0, true).translate(x, 0, z), '#ffd291', 'lamp'); }
  // gate: two leaning petals at the bridge end
  for (const s of [-1, 1]) for (let j = 0; j < 8; j++) { const f = (t: number) => V(-49.5 - Math.sin(t * 3.14) * 1.5, t * 11, s * (7.6 - 6.4 * t * t)); k.add(rod(f(j / 8), f((j + 1) / 8), 0.7 - j * 0.07, 6, 0.63 - j * 0.07), C.porcelain); } k.add(ball(0.7, -49.5, 11.4, 0, 10), C.brass, 'brass');
  const runnels: BufferGeometry[] = [];
  for (const s of [-1, 1]) for (const [a, b] of [[-49, -13], [13, 49]]) { for (let x = a; x < b - 1; x += 1.8) k.add(bevel(1.66, 0.3, 0.42, 0.07, x + 0.9, 0.06, s * 4.75), Math.round(x / 1.8) % 2 ? C.porcelain : C.bone); runnels.push(box(b - a, 0.02, 0.8, (a + b) / 2, 0.06, s * 3.7)); }
  for (let i = 0; i < 38; i++) for (const s of [-1, 1]) if (r() < 0.8) k.add(turned([[0.95, -0.1], [0.98, 0.05], [0.9, 0.075], [0.02, 0.08]], 6).scale(r.range(0.8, 1), 1, r.range(0.7, 0.95)).translate((i < 19 ? -48 : 14) + (i % 19) * 1.85, 0, s * r.range(0.8, 2)), r() < 0.5 ? '#e2d6bb' : '#cdbd9c');
  k.finish(P, ride); await ctx.breathe();

  // ---- trees, one drawing per kind
  const spots: { s: number; p: Vector3; ry: number; z: number }[] = []; const put = (s: number, p: Vector3, z: number) => spots.push({ s, p, z, ry: r() * 6.28 });
  for (let i = 0, n = 0; i < 900 && n < (low ? 22 : 40); i++) { const a = r() * 6.283, R = r.range(17, 46), x = Math.cos(a) * R, z = Math.sin(a) * R; if (path(x, z) < 1.6 || Math.abs(z) < 9 || (z > 0 && R > 37 && a > 1.9) || (z > 0 && x < -26) || spots.some((q) => Math.hypot(q.p.x - x, q.p.z - z) < 5.4) || Math.abs((x - G.x * 0.5) * GD.z - (z - G.z * 0.5) * GD.x) < 5 && z > -20 && z < 0) continue; const tall = z > 0 && R > 25 ? 0.55 : 1; put(n % 5 === 0 ? 2 : n % 2 ? 1 : 0, V(x, mound(x, z) - 0.15, z), r.range(0.75, 1.15) * tall); n++; }
  put(2, T[0].clone().add(V(4, 0.2, -3)), 0.8); put(0, T[1].clone().add(V(-3, 0.2, 3.5)), 0.75); put(1, T[2].clone().add(V(4.2, 0.2, 3.2)), 0.8); put(0, T[2].clone().add(V(4.6, 0.2, -3.6)), 0.5); hb.forEach(({ p, s }, i) => put(i % 3, p.clone().add(V(0, 0.15, 0)), s * 0.19)); put(3, NTREE.clone().add(V(0, 0.15, 0)), 0.95);
  const trees = new Group(); P.add(trees); const kinds = [(q: Kit) => cloudTree(q, rng('c'), low), (q: Kit) => parasolTree(q, rng('p'), low), (q: Kit) => weepTree(q, rng('w'), low), (q: Kit) => parasolTree(q, rng('n'), low, 9, true)];
  for (let s = 0; s < 4; s++) { const g = new Group(), q = new Kit(mats); kinds[s](q); q.finish(g); const list = spots.filter((t) => t.s === s).map((t) => mat4(t.p.x, t.p.y, t.p.z, t.ry, t.z)); for (const m of [...g.children] as Mesh[]) { const im = copies(m.geometry, m.material as never, list); im.castShadow = m.name === 'tare-leaf'; trees.add(im); } await ctx.breathe(); }
  { const q = new Kit(mats); for (const t of spots) if (t.p.y < 45) q.wall(cyl(0.4 * t.z, 0.3 * t.z, 4, 6, t.p.x, t.p.y + 2, t.p.z), 'wood'); q.finish(P, ride); }

  // ---- the small scales: a tree on one end, water on the other
  const arms = [[-2.2, 42, 24, 6.5], [-1.55, 27, 30, 6], [-0.95, 43, 30, 6], [-2.85, 40, 26, 6], [-0.2, 27, 27, 5.5], [-1.95, 20, 44, 5.5], [-2.7, 16, 26, 5], [2.35, 14, 17, 5], [1.3, 13, 24, 5], [-1.1, 12, 34, 5], [0.45, 44, 30, 5]].map(([a, R, y, l], i) => ({ p: polar(a, R, y), l, a: a + 1.3 + i * 0.4, w: 0.35 + (i % 4) * 0.07, ph: i * 1.9 }));
  const mk = async (f: (q: Kit) => void) => { const g = new Group(), q = new Kit(mats); f(q); q.finish(g); await ctx.breathe(); return ([...g.children] as Mesh[]).map((m) => { const im = new InstancedMesh(m.geometry, m.material as never, arms.length); im.castShadow = m.name === 'tare-leaf'; im.userData.noCollide = true; im.frustumCulled = false; P.add(im); return im; }); };
  const iArm = await mk((q) => { q.add(rod([-1, 0, 0], [1, 0, 0], 0.012, 6), C.brass); q.add(hoop(0.07, 0.018, 0, 0.05, 0, false, 12), C.vermilion); });
  const iTree = await mk((q) => { bowl(q, V(0, -5, 0), 2.6, false); q.push(0, -5, 0, 0, 0.5); parasolTree(q, rng('sm'), true, 8, false); q.pop(); for (let j = 0; j < 3; j++) q.add(rod(polar(j * 2.09, 2.5, -4.8), V(0, 0, 0), 0.05, 3), C.oldBrass); });
  const iWater = await mk((q) => { q.add(turned([[0.05, -4.6], [0.7, -4.2], [1.15, -3.2], [1.05, -2.2], [0.45, -1.4], [0.5, -1.1]], 10, 0, true), '#ffffff', 'glass'); q.add(turned([[0.05, -4.45], [0.62, -4.1], [1.04, -3.2], [1.0, -2.5], [0.02, -2.48]], 10, 0, true), '#58b7ae'); q.add(rod([0, -1.1, 0], [0, 0, 0], 0.05, 4), C.brass); q.add(hoop(0.5, 0.07, 0, -1.15, 0, true, 10), C.brass); });
  const M = new Matrix4(), Q = new Quaternion(), Y = V(0, 1, 0), S = V(1, 1, 1), e = V(0, 0, 0), Zq = new Quaternion(), Z = V(0, 0, 1);
  const rock = (t: number, dt: number) => { void dt; arms.forEach((o, i) => { const th = 0.13 * Math.sin(t * o.w + o.ph) + balance.tilt * 0.16; Q.setFromAxisAngle(Y, o.a); Zq.setFromAxisAngle(Z, th); Q.multiply(Zq); M.compose(o.p, Q, S.set(o.l, 5, 5)); for (const m of iArm) m.setMatrixAt(i, M); for (const [list, s] of [[iTree, 1], [iWater, -1]] as const) { e.set(s * o.l, 0, 0).applyQuaternion(Q).add(o.p); Zq.setFromAxisAngle(Y, i * 1.7); M.compose(e, Zq, S.set(1, 1, 1)); for (const m of list) m.setMatrixAt(i, M); } }); for (const m of [...iArm, ...iTree, ...iWater]) m.instanceMatrix.needsUpdate = true; }; rock(0, 0);
  { const q = new Kit(mats); for (const o of arms) q.add(rod(o.p, o.p.clone().multiplyScalar(0.8).setY(Math.min(60, o.p.y + 14 + (50 - Math.hypot(o.p.x, o.p.z)) * 0.3)), 0.06, 4), C.brass); q.finish(P); }

  // ---- water
  const falls: Parameters<typeof fallGeo>[0] = []; const spill = (p: Vector3, a: number, R: number, w: number, to: number, th = 1.6) => falls.push({ p: p.clone().add(polar(a, R, 0.15)), dir: [Math.cos(a), Math.sin(a)], w, drop: p.y - to, throw: th });
  spill(T[2], 3.6, 8.1, 3, 13.5 - 13, 2.5); spill(T[1], 5.6, 8.1, 2.6, 0, 6); spill(hb[0].p, 1.4, 4.9, 1.6, 0, 3); spill(hb[1].p, 0.2, 4.3, 1.4, 0, 2); spill(hb[2].p, 2.6, 5.2, 1.8, 0, 2); spill(hb[3].p, 4.2, 4.5, 1.6, 0.2, 3); spill(hb[6].p, 4.9, 3.5, 1.5, -0.2, 2); spill(hb[5].p, 5.8, 4.2, 1.4, -0.2, 3);
  for (const a of [0.62, 1.2, 2.2, -0.42, -1.96, -2.6]) falls.push({ p: polar(a, 51.3, 0.1), dir: [Math.cos(a), Math.sin(a)], w: 5, drop: 95, throw: 9 });
  const water = new Mesh(fallGeo(falls, low ? 8 : 16), fallMat()); water.renderOrder = 7; P.add(water); const pool = new Mesh(merge([arc(5, 11.8, 0.02, 0.02, 0, Math.PI * 2, 48), ...runnels]), poolMat()); P.add(pool);
  // ---- needle and hooks
  const needle = new Group(), nk = new Kit(mats); nk.add(rod([0, 0.7, 0], [0, -1.75, 0], 0.1, 6, 0.02), C.vermilion); nk.add(ball(0.24, 0, 0, 0, 10), C.brass); nk.finish(needle); needle.position.set(0, 7.5, 0); P.add(needle);
  balance.hook('east-sink', east, [-1.6, 0.28, 3.9], Math.PI, { side: 1, label: 'Lend your weight to this side' }); balance.hook('east-rise', east, [-1.6, 0.28, -3.9], 0, { side: -1, label: 'Send your weight across' });

  // ---- flowers and grass, only near
  const flower = ctx.stream.share((() => { const kk = new Kit(mats), g = new Group(); for (let i = 0; i < 5; i++) { const a = i * 1.26, h = 0.35 + (i % 3) * 0.12, x = Math.cos(a), z = Math.sin(a), b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array([-z * 0.035, 0, x * 0.035, z * 0.035, 0, -x * 0.035, x * 0.2, h, z * 0.2]), 3)); b.computeVertexNormals(); kk.add(b, i % 2 ? '#86a052' : '#a3b862', 'leaf'); } kk.add(new OctahedronGeometry(0.06, 0).translate(0.13, 0.46, 0.04), '#f7c3ae', 'leaf'); kk.add(new OctahedronGeometry(0.045, 0).translate(-0.1, 0.52, 0.1), '#fbe3c8', 'leaf'); kk.finish(g); return (g.children[0] as Mesh).geometry; })());
  const near: Group[] = [], mid = V(L.panX, 0, 0); ctx.stream.region(mid, 130, async (c) => { const list: Matrix4[] = [], R = rng('fl'); for (let i = 0; i < 5200 * ctx.density; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 47, x = Math.cos(a) * q, z = Math.sin(a) * q; if (q < 13 || path(x, z) < 0.6 || noise2(x * 0.2, z * 0.2, 4) < -0.25) continue; list.push(mat4(x, mound(x, z) - 0.03, z, R() * 6, R.range(0.6, 1.4))); if (i % 400 === 399) await ctx.breathe(); } const g = copies(flower, mats.leaf, list, false); c.group.add(g); c.group.position.set(L.panX, balance.panY(1), 0); near.push(c.group); c.onFree(() => { near.splice(near.indexOf(c.group), 1); }); }, { ignoreHeight: true });

  // ---- sound of the place
  { const s = ctx.audio.spot(() => V(L.panX, east.position.y + 4, 0), { ref: 14, max: 110, gain: 0.5, to: ctx.audio.ambience }); ctx.audio.bed({ type: 'bandpass', cutoff: 1500, q: 0.4, gain: 0.35, to: s }); ctx.audio.bed({ cutoff: 420, gain: 0.35, to: s }); }
  const tmp = V(0, 0, 0), X = L.panX, w = (x: number, y: number, z: number): V3 => [X + x, y, z], onHelix = (a0: number, a1: number, y0: number, y1: number, R: number, n: number) => Array.from({ length: n }, (_, i) => { const f = (i + 1) / n, p = polar(a0 + (a1 - a0) * f, R, y0 + (y1 - y0) * f + 0.1); return w(p.x, p.y, p.z); });
  const door = (d: number) => w(G.x + GD.x * d, 0.1, G.z + GD.z * d);
  const tour: TourStop[] = [
    { name: 'garden gate', at: w(-46, 0.1, 0), look: w(0, 20, 0), via: 'jump' },
    { name: 'weighing stage', at: w(-4.6, 0.4, 0.6), look: w(14, 11, -24) },
    { name: 'glasshouse', at: door(9), look: w(G.x, 8, G.z), path: [w(3, 0.1, -8), door(17)] },
    { name: 'first terrace', at: w(T[0].x - 3, 13.2, T[0].z + 3.5), look: w(-10, 22, -8), path: [door(17), w(-6, 0.1, -13), w(-16, 0.1, 0), w(-41.5, 0.1, 4), w(-40.6, 0.1, 10.5), ...onHelix(2.8, 0.36, 0, 13, 42, 10)] },
    { name: 'high terrace', at: w(T[2].x + 0.5, 40.2, T[2].z + 0.5), look: w(-14, 36, -10), path: [w(33.4, 13.1, 10.2), ...onHelix(0.36, 2.6, 13, 26, 35, 9), w(-26, 26.2, 13), ...onHelix(2.6, 0.93, 26, 40, 28.6, 7)] },
  ];
  return { tour, update(dt, t) {
    rock(t, dt); needle.rotation.z = balance.tilt * 0.95 + Math.sin(t * 2.1) * 0.012; for (const g of near) g.position.y = balance.panY(1);
    if (balance.live && !ctx.hasSecret('nest')) { tmp.copy(ctx.player.position); tmp.x -= X; tmp.y -= east.position.y; if (tmp.distanceTo(NEST) < 2.6) ctx.secret('nest', 'The nest that holds up a tree'); }
  } };
}
