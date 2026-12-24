/** The Lantern Pan: a market town in a brass dish. Terraces step up on both sides of one street; a tower on four legs stands over the square. */
import { Color, Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { at, merge, midi, paint, rng } from '../../src/core';
import { rides, type City, type Part } from './balance';
import { arc, balustrade, ball, bevel, box, C, copies, cyl, hoop, Kit, L, mat4, ringPts, rod, sagRope, turned } from './shared';
import { awning, CLOTHS, house, inward, lantern, paperGlow, pol, stair, tare, tree, V } from './west-kit';

const PI = Math.PI, HALF = [0, PI];
/** Tier: front radius, back radius, height, half-angle left open for the street. */
const T = [{ r0: 15, r1: 26, y: 4, gap: 0.4 }, { r0: 26, r1: 37, y: 9, gap: 0.22 }, { r0: 37, r1: 50, y: 14, gap: 0.17 }];
/** Stairs up to each tier, as angles within a half turn. */
const STAIR = [[0.5, 1.02], [2.62, 2.2], [0.6, 0.9]];
/** Rooms under the first terrace: [half, from, to]. */
const ROOMS = { tea: [0, 1.2, 1.95], lamp: [0, 2.1, 2.62], weigh: [1, 1.95, 2.65], store: [1, 1.18, 1.78] } as const;

export async function buildPan(city: City): Promise<Part> {
  const { ctx, mats, balance, west } = city, hi = ctx.quality === 'high', r = rng('lantern pan'), k = new Kit(mats), solid = rides(city);
  // ---- the dish
  k.put(arc(0, 50, 0, 0.6, 0, PI * 2, 48), (p, _n, o) => { const q = Math.hypot(p.x, p.z); o.set(q < 13 ? '#d3b083' : '#c09a78'); });
  for (const [a, b, c] of [[4.6, 5, '#7f6a48'], [9.6, 10, '#7f6a48'], [12.6, 13.2, C.brass]] as const) k.add(arc(a, b, 0.03, 0.03, 0, PI * 2, 40), c);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.add(box(4.6, 0.04, 0.16, ...pol(7.3, a, 0.02), -a), '#8f7a55'); }
  k.add(turned([[3, -21], [9, -19.5], [18, -16.5], [30, -12], [41, -6.6], [48, -2.4], [51, -1.2], [51.6, 0.2], [50, 0.4]], 48, 0, true), (p, _n, o) => { const q = Math.hypot(p.x, p.z); o.set(q > 47 ? C.brass : C.porcelain); if (Math.floor(q / 6) % 2) o.multiplyScalar(0.86); });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 + 0.196, pr = [[50, -1.9], [41, -7.1], [30, -12.6], [18, -17.2], [6, -20.8]]; for (let j = 0; j < 4; j++) k.add(rod(pol(pr[j][0], a, pr[j][1]), pol(pr[j + 1][0], a, pr[j + 1][1]), 0.55, 6), C.oldBrass, 'brass'); }
  for (const [q, y] of [[41, -7.2], [30, -12.7], [18, -17.3]]) k.add(hoop(q, 0.45, 0, y, 0, true, hi ? 48 : 30), C.oldBrass);
  for (let i = 0; i < 34; i++) for (const s of [-1, 1]) { const x = s * (14.5 + i * 1.02); k.add(box(0.9, 0.04, 3.1 + (i % 2) * 0.7, x, 0.02, (i % 2 ? 0.2 : -0.2)), ['#d9c19a', '#b98f6e', '#cbb08a', '#a98466'][(i * 7) % 4]); }
  await ctx.breathe();
  // Houses that hang under the dish like bats.
  const hang = (q: number, a: number, top: number, s: number, len: number) => { const [x, , z] = pol(q, a); k.add(at(turned([[0.05, -len - 3], [0.5, -len], [s * 0.55, -len * 0.82], [s, -len * 0.55], [s * 1.12, -len * 0.5], [s * 0.86, -len * 0.45], [s * 0.94, -len * 0.12], [s * 0.6, 0], [s * 0.3, 3]], 8, 0.05), x, top, z, a), r.pick([C.porcelain, C.bone, C.clay, '#b9c4b2']), 'window'); k.add(at(turned([[s * 1.3, 0], [s * 1.02, 0.7]], 8), x, top - len * 0.52, z, a), r.pick(['#3c6f74', '#8a5a48'])); k.add(ball(0.55, x, top - len - 3.4, z, 7), C.lamp, 'lamp'); };
  hang(0, 0, -19, 7.5, 30); for (let i = 0; i < 9; i++) hang(18 + (i % 3) * 1.5, (i / 9) * PI * 2, -15.5, r.range(3, 4.4), r.range(12, 21)); for (let i = 0; i < 14; i++) hang(34 + (i % 2) * 4, (i / 14) * PI * 2 + 0.2, -9 + (i % 2) * 2, r.range(2.2, 3.4), r.range(8, 15)); await ctx.breathe();

  // ---- terraces
  for (const h of HALF) for (let i = 0; i < 3; i++) {
    const t = T[i], a0 = h + t.gap, a1 = h + PI - t.gap, tb = i ? T[i - 1].y : 0;
    k.put(arc(t.r0 - 0.15, i === 2 ? 50 : t.r1 + 0.3, t.y, 0.4, a0, a1), (p, _n, o) => { o.set(Math.hypot(p.x, p.z) < t.r0 + 0.5 ? '#d8c49a' : i % 2 ? '#b8a88c' : '#c2ae8c'); });
    // Front wall. The first has the shops cut into it.
    const wall = (b0: number, b1: number, top: number, bottom: number) => { if (b1 - b0 < 0.02) return; const n = Math.max(1, Math.round(((b1 - b0) * t.r0) / 5.4)); k.put(arc(t.r0, t.r0 + 0.45, top, top - bottom, b0, b1, n), i === 1 ? '#c7a888' : i ? '#b9c0ae' : C.bone, 'window'); };
    if (i) wall(a0, a1, t.y - 0.3, 0); else { let c = a0; const rooms = Object.values(ROOMS).filter((q) => HALF[q[0]] === h).sort((p, q) => p[1] - q[1]); for (const q of rooms) { const m0 = h + (q[1] + q[2]) / 2 - 0.13, m1 = m0 + 0.26; wall(c, m0, t.y - 0.3, 0); k.put(arc(t.r0, t.r0 + 0.45, t.y - 0.3, 0.75, m0, m1, 3), C.bone); for (const m of [m0, m1]) k.add(cyl(0.28, 0.24, 3.1, 8, ...pol(t.r0 - 0.1, m, 1.55)), C.darkWood); k.add(arc(t.r0 - 0.5, t.r0, 3.2, 0.35, m0 - 0.03, m1 + 0.03, 4), C.wood); c = m1; } wall(c, a1, t.y - 0.3, 0); }
    // Ends that make the street.
    for (const a of [a0, a1]) { const rm = (t.r0 + t.r1) / 2, len = (i === 2 ? 50 : t.r1) - t.r0; k.put(at(box(len, t.y - 0.2, 0.5), Math.cos(a) * rm, (t.y - 0.2) / 2, Math.sin(a) * rm, -a), i === 1 ? '#c7a888' : i ? '#b9c0ae' : C.bone, 'window'); balustrade(k, [V(...pol(t.r0, a, t.y)), V(...pol(t.r1, a, t.y))], 1.05, C.brass, hi ? 1.6 : 4); }
    // Balustrade with a gap where the stair comes up.
    const s = STAIR[i], top = h + s[1], d = Math.sign(s[1] - s[0]), g0 = Math.min(top, top + d * (2.6 / t.r0)), g1 = Math.max(top, top + d * (2.6 / t.r0)); for (const [b0, b1] of [[a0, g0], [g1, a1]]) balustrade(k, ringPts(t.r0, t.y, b0, b1, Math.max(1, Math.round((b1 - b0) * t.r0 / 3))), 1.05, C.brass, hi ? 1.5 : 3);
    stair(k, t.r0 - 2.1, t.r0 - 0.05, tb, t.y, h + s[0], top, '#d8c7a6'); k.put(arc(t.r0 - 2.1, t.r0 + 0.1, t.y, 0.35, Math.min(top, top + d * (2.4 / t.r0)), Math.max(top, top + d * (2.4 / t.r0)), 3), '#d8c7a6');
    await ctx.breathe();
    // Rows of houses.
    const depth = [6, 6.2, 7][i], mid = [21.9, 32.6, 44.6][i], ns = STAIR[i + 1]; let a = a0 + 0.02;
    while (true) {
      const w = r.range(...([[5.4, 7.6], [5, 7.4], [5.4, 8.4]][i] as [number, number])), da = w / mid, m = a + da / 2; if (a + da > a1) break; const lo = ns && h + Math.min(...ns) - 0.12, hiA = ns && h + Math.max(...ns) + 0.12;
      if (ns && m + da / 2 > lo && m - da / 2 < hiA) { a = hiA + 0.005; continue; }
      const jr = r.range(-0.3, 0.3); k.push(...pol(mid + jr, m, t.y), inward(m) + r.range(-0.05, 0.05)); const f = i === 0 ? r.int(1, 2) : i === 1 ? r.int(1, 3) : r.int(2, 4); house(k, { floors: f, w, d: depth, r, hi }); k.pop(); a += da + (r() < 0.22 ? 1.9 : 0.15) / mid; await ctx.breathe();
    }
  }
  balustrade(k, ringPts(49.4, 14, T[2].gap, PI - T[2].gap, 22), 1.2, C.brass, hi ? 2 : 6); balustrade(k, ringPts(49.4, 14, PI + T[2].gap, PI * 2 - T[2].gap, 22), 1.2, C.brass, hi ? 2 : 6);
  for (const h of HALF) k.put(arc(49.5, 50.1, 13.7, 13.7, h + T[2].gap, h + PI - T[2].gap, 24), C.porcelain, 'window'); await ctx.breathe();
  // Outside of the rim: buttresses, and turrets that hang on where there was no room left inside.
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * PI * 2; if (Math.abs(Math.sin(a)) < 0.2) continue; k.add(at(turned([[0.15, -1], [0.9, 1], [0.6, 3], [0.55, 12], [1, 13.4], [1, 14], [0.5, 15.2], [0.1, 17]], 6), ...pol(50.2, a)), i % 2 ? C.bone : C.porcelain); }
  for (let i = 0; i < 22; i++) { const a = ((i + 0.2) / 22) * PI * 2 + r.range(-0.05, 0.05); if (Math.abs(Math.sin(a)) < 0.24 || Math.sin(a) > 0.93) continue; const s = r.range(1.5, 2.3), y = r.range(4, 9), h = r.range(4, 8); const p = pol(50.4, a, y); k.add(at(turned([[0.05, -s * 2.6], [0.25, -s * 1.8], [s * 0.8, -s * 0.7], [s, 0], [s, h], [s * 1.2, h + 0.2]], 8), ...p, a), r.pick([C.rose, C.clay, C.porcelain, '#b9c4b2']), 'window'); k.add(at(turned([[s * 1.35, 0], [s * 0.8, s * 0.7], [s * 0.25, s * 2], [0.05, s * 3]], 8), p[0], y + h, p[2], a), r.pick(['#3c6f74', '#2f5a68', '#8a5a48'])); }
  for (let i = 0; i < 7; i++) { const a = [0.42, 1.2, 2.45, 3.6, 4.35, 5.3, 5.95][i], h = r.range(15, 23), s = r.range(2.3, 3.1), [x, , z] = pol(46.8, a); k.put(at(turned([[s * 1.1, 14], [s, 17], [s * 0.92, 14 + h * 0.7], [s * 1.35, 14 + h * 0.76], [s * 1.35, 14 + h]], 8, 0.04), x, 0, z, a), r.pick([C.porcelain, C.bone, '#d9b48e']), 'window'); k.put(at(turned([[s * 1.65, 0], [s * 1.1, 1], [s * 0.45, 3.4], [s * 0.2, 7], [0.35, 7.4], [0.03, 9.5]], 8), x, 14 + h, z, a), r.pick(['#3c6f74', '#8a5a48', '#2f5a68'])); k.add(hoop(s * 1.4, 0.16, x, 14 + h * 0.76, z, true, 14), C.brass); }
  await ctx.breathe();
  // Houses that bridge the street, and what clings to its walls.
  for (const x of [-31.5]) { k.put(box(5.6, 7, 15, x, 12.8, 0), x > 0 ? C.rose : '#d9b48e', 'window'); k.put(box(6.4, 0.5, 16, x, 9.2, 0), C.darkWood); k.add(box(6.2, 0.4, 15.4, x, 16.4, 0), C.darkWood); for (const e of [-1, 1]) { for (let i = 0; i < 8; i++) { const p = (q: number) => V(x + e * 2.7, 8.9 - 2.6 * Math.pow(Math.abs(q / 4 - 1), 2.2), -7 + (14 * q) / 8); k.add(rod(p(i), p(i + 1), 0.24, 5), C.wood); } k.add(cyl(1, 1, 1.2, 9, x + e * 2.9, 13.4, 0).rotateY(0), '#ffb458', 'lamp'); k.add(at(turned([[1.3, 0], [0.7, 0.5], [0.1, 1.5]], 9), x + e * 2.9, 14, 0), C.teal); k.add(at(turned([[0.1, -1.4], [0.7, -0.7], [1.1, 0]], 9), x + e * 2.9, 12.8, 0), C.bone); }
    const P: number[][] = [[-3.4, 16.6], [-2.4, 18.6], [0, 20.4], [2.4, 18.6], [3.4, 16.6]]; for (let i = 0; i < 4; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); k.put(at(box(l + 0.1, 0.3, 16), x + (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 0, 1, 0, Math.atan2(b[1] - a[1], b[0] - a[0])), '#3c6f74'); } for (const e of [-1, 1]) k.add(box(5.4, 3, 0.4, x, 17.8, e * 7.6), C.bone, 'window'); }
  for (const h of HALF) for (const [i, t] of T.entries()) for (const [a, sgn] of [[h + t.gap, 1], [h + PI - t.gap, -1]] as const) {
    const len = (i === 2 ? 49 : t.r1) - t.r0, face = Math.atan2(sgn * Math.sin(a), -sgn * Math.cos(a)); // turns +Z out into the street
    for (let j = 0; j * 3.7 + 2.4 < len; j++) { const rad = t.r0 + 2 + j * 3.7; k.push(...pol(rad, a), face); const z0 = 0.27; if (j % 2 === 0) { k.add(bevel(1.7, 2.75, 0.3, 0.1, 0, 1.37, z0), C.darkWood); k.add(bevel(1.25, 2.4, 0.2, 0.05, 0, 1.2, z0 + 0.12), r.pick(['#2f7078', '#7a3f38', '#7a5238', '#46607a'])); if (hi) awning(k, 0, 3.5, z0, 3, 1.7, r.pick(CLOTHS)); } else { k.add(rod([0, 3.4, 0.2], [0, 3.6, 1.5], 0.05, 4), C.darkWood); k.add(at(turned([[0.02, -1], [0.36, -0.4], [0.42, 0], [0.1, 0.4]], 8), 0, 3.0, 1.4), r.pick([C.brass, C.brass, C.teal]), 'brass'); }
      if (i > 0) for (let f = 1; f < (i === 1 ? 2 : 3); f++) { const y = f * 3.6 + 1.2, q = r(); if (q < 0.4) { k.add(at(turned([[0.1, -1.1], [0.75, -0.3], [0.95, 0]], 8), 0, y, 0.1), C.porcelain); k.add(cyl(0.86, 0.86, 1.3, 8, 0, y + 0.7, 0.1), '#ffb458', 'lamp'); k.add(at(turned([[1.15, 0], [0.7, 0.35], [0.1, 1.3]], 8), 0, y + 1.35, 0.1), r.pick(['#3c6f74', '#8a5a48', '#6d4a44'])); } else if (q < 0.8 && hi) { k.add(bevel(2.8, 0.16, 1, 0.05, 0, y - 0.6, 0.7), C.darkWood); k.add(rod([-1.4, y + 0.3, 1.15], [1.4, y + 0.3, 1.15], 0.05, 4), C.brass); for (let b = 0; b < 5; b++) k.add(rod([-1.4 + b * 0.7, y - 0.5, 1.15], [-1.4 + b * 0.7, y + 0.3, 1.15], 0.03, 3), C.brass); for (let b = 0; b < 3; b++) k.add(ball(r.range(0.25, 0.42), -1 + b, y - 0.3, 0.7, 6), r.pick([C.moss, C.leaf, C.rose]), 'leaf'); } else if (hi) { const col = r.pick(CLOTHS); k.add(at(box(1.1, 3.2, 0.04), 0, y - 0.2, 0.35), col, 'cloth'); k.add(rod([-0.7, y + 1.45, 0.35], [0.7, y + 1.45, 0.35], 0.05, 4), C.brass); } } k.pop(); }
  }
  await ctx.breathe();
  // Gates at both ends of the street.
  for (const [x, w] of [[48.6, 6.6], [-48.6, 3.2]] as const) { for (const s of [-1, 1]) { k.add(at(turned([[1.3, 0], [1.5, 0.6], [0.9, 1.4], [0.75, 8], [1.15, 9], [0.5, 10.4], [0.12, 12.6]], 8), x, 0, s * (w + 0.9)), C.porcelain); k.wall(cyl(0.9, 0.9, 10, 6, x, 5, s * (w + 0.9))); if (w < 5) { k.put(box(0.5, 1.4, 3.4, x, 0.7, s * (w + 3.2)), C.bone); } }
    for (let i = 0; i < 10; i++) { const p = (q: number) => V(x, 8.6 + Math.sin((q / 10) * PI) * 3.4, -w - 0.9 + ((w + 0.9) * 2 * q) / 10); k.add(rod(p(i), p(i + 1), 0.3, 6), C.brass, 'brass'); } k.add(at(turned([[0.05, -2.2], [0.8, -1], [0.95, 0], [0.3, 0.8]], 9), x, 10.6, 0), C.brass, 'brass'); }
  await ctx.breathe();

  // ---- the lantern tower, on four legs over the square
  for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; let q = V(...pol(11.4, a, 0)); for (let j = 1; j <= 7; j++) { const u = j / 7, n = V(...pol(11.4 - 6.6 * Math.pow(u, 1.7), a, u * 17.4)); k.add(rod(q, n, 1.15 - u * 0.45, 8, 1.1 - u * 0.45), C.porcelain); if (j < 4) k.wall(rod(q, n, 1.0, 6)); q = n; } k.add(at(turned([[1.9, 0], [2, 0.5], [1.3, 1.2]], 8), ...pol(11.3, a)), C.oldBrass, 'brass'); for (let j = 0; j < 6; j++) { const n0 = V(...pol(8.2 - j * 0.3, a, 9 + j * 0.9)), b = a + PI / 2; const f = (u: number) => V(...pol(6.4, a, 13 + 3.4 * Math.sin(u * PI))).lerp(V(...pol(6.4, b, 13 + 3.4 * Math.sin(u * PI))), u); k.add(rod(f(j / 6), f((j + 1) / 6), 0.22, 5), C.brass, 'brass'); void n0; } }
  k.put(arc(0, 9.2, 18, 0.7, 0, PI * 2, 16), '#cdb78e'); k.add(at(turned([[2, -2.6], [7, -1.2], [9.4, -0.3], [9.4, 0.05]], 16), 0, 17.6, 0), C.brass, 'brass');
  const body: [number, number][] = [[5.2, 18], [5, 25.2], [6.6, 26.2], [6.6, 26.8], [4.3, 27], [4.1, 34.2], [5.6, 35], [5.6, 35.5]]; k.put(turned(body, 8), C.porcelain, 'window'); k.add(hoop(5.3, 0.22, 0, 25.4, 0, true, 16), C.brass); k.put(arc(0, 6.6, 26.8, 0.3, 0, PI * 2, 8), C.bone); k.put(arc(0, 5.6, 35.6, 0.4, 0, PI * 2, 8), C.brass, 'brass', 'metal');
  k.add(turned([[2.6, 35.6], [3, 37], [2.9, 40.5], [2.2, 41.6]], 10, 0, true), '#ffb54e', 'lamp'); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; k.add(rod(pol(3.6, a, 35.5), pol(3.3, a, 41.6), 0.13, 5), C.oldBrass, 'brass'); k.add(rod(pol(3.5, a, 38.6), pol(3.5, a + PI / 5, 38.6), 0.07, 4), C.oldBrass, 'brass'); } k.wall(cyl(3.6, 3.4, 6, 8, 0, 38.6, 0));
  k.put(turned([[5.2, 41.4], [3.6, 42.5], [1.5, 44.2], [0.6, 47], [0.9, 47.7], [0.1, 50.5]], 10), '#2f5a68'); balustrade(k, ringPts(6.4, 26.8, 0, PI * 2, 12), 1, C.brass, 1.7);
  // Two rope bridges from the upper terraces to the tower's gallery.
  for (const h of HALF) { const a = h + PI / 2 + 0.12, A = V(...pol(37.2, a, 14)), B = V(...pol(9, a, 18)), n = 14, p = (i: number) => A.clone().lerp(B, i / n).add(V(0, -1.5 * 4 * (i / n) * (1 - i / n), 0)); for (let i = 0; i < n; i++) { const u = p(i), v = p(i + 1), m = u.clone().add(v).multiplyScalar(0.5), d = v.clone().sub(u), ry = Math.atan2(d.x, d.z), rx = -Math.asin(d.y / d.length()); const g = at(box(2, 0.14, d.length() + 0.05), m.x, m.y - 0.07, m.z, ry, 1, rx); k.wall(g.clone(), 'wood'); k.add(g, i % 2 ? C.wood : '#8a6246'); }
    const side = V(-Math.sin(a), 0, Math.cos(a)); for (const s of [-1, 1]) { const o = side.clone().multiplyScalar(s * 1.02), pts = Array.from({ length: n + 1 }, (_, i) => p(i).add(o)); balustrade(k, pts, 1.1, C.oldBrass, 2.1); } }
  { const gaps = [PI / 2 + 0.12, PI * 1.5 + 0.12]; for (let i = 0; i < 2; i++) balustrade(k, ringPts(9, 18, gaps[i] + 0.14, gaps[(i + 1) % 2] - 0.14 + (i ? PI * 2 : 0), 12), 1.05, C.brass, 1.6); } await ctx.breathe();

  // ---- the weighing stage and its dial
  k.put(arc(0, 4.4, 0.36, 0.36, 0, PI * 2, 16), C.porcelain); k.add(arc(4.05, 4.42, 0.4, 0.06, 0, PI * 2, 16), C.brass, 'brass'); k.put(at(turned([[0.9, 0], [1, 0.4], [0.35, 1], [0.3, 2.6], [0.5, 3]], 10), 0, 0.3, 0), C.porcelain);
  const face = cyl(2.05, 2.05, 0.3, 24).rotateX(PI / 2).rotateY(PI / 2).translate(0, 4.9, 0); k.add(face, C.porcelain); k.add(hoop(2.1, 0.17, 0, 0, 0, false, 28).rotateY(PI / 2).translate(0, 4.9, 0), C.brass);
  for (let i = -6; i <= 6; i++) { const a = PI / 2 + i * 0.2; for (const s of [-1, 1]) k.add(at(box(0.06, i % 6 ? 0.22 : 0.48, 0.07), s * 0.17, 0, 0).translate(0, 1.72, 0).rotateX(a - PI / 2).translate(0, 4.9, 0), i === 0 || Math.abs(i) === 6 ? C.vermilion : C.darkWood); }
  const needle = new Mesh(merge([paint(rod([0.24, -0.5, 0], [0.24, 1.6, 0], 0.075, 5, 0.02), C.darkWood), paint(rod([-0.24, -0.5, 0], [-0.24, 1.6, 0], 0.075, 5, 0.02), C.darkWood), paint(cyl(0.16, 0.16, 0.6, 9).rotateZ(PI / 2), C.brass)]), mats.stone); needle.position.set(0, 4.9, 0); needle.userData.noCollide = true; west.add(needle);
  balance.hook('west-sink', west, [2.2, 0.36, 2.5], PI / 2, { side: -1, label: 'Lend your weight to this side' }); balance.hook('west-rise', west, [2.2, 0.36, -2.5], PI / 2, { side: 1, label: 'Send your weight across' });

  // ---- rooms under the first terrace: walls here, furniture when near
  for (const q of Object.values(ROOMS)) { const h = HALF[q[0]]; for (const a of [h + q[1], h + q[2]]) k.put(at(box(10.6, 3.6, 0.35), Math.cos(a) * 20.6, 1.8, Math.sin(a) * 20.6, -a), '#c9a27c'); k.add(arc(25.55, 25.9, 3.6, 3.6, h + q[1], h + q[2], 4), '#b98a66'); for (let i = 0; i < 9; i++) k.add(arc(15.4 + i * 1.13, 16.48 + i * 1.13, 0.05, 0.05, h + q[1], h + q[2], 5), i % 2 ? '#b98a62' : '#a87850'); for (let i = 1; i < 4; i++) k.add(arc(15.6 + i * 2.5, 15.9 + i * 2.5, 3.6, 0.32, h + q[1], h + q[2], 5), C.darkWood); }
  await ctx.breathe();

  // ---- chains, yoke, cable
  const link = merge([paint(at(hoop(0.8, 0.27, 0, 0, 0, false, hi ? 12 : 8), 0, 0, 0, 0, hi ? [1, 1.75, 1] : [1.3, 3, 1.3]), C.oldBrass)]), links: Matrix4[] = [];
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * PI) / 4, A = V(...pol(49.6, a, 13)), B = V(...pol(6.6, a, 62)), n = hi ? 30 : 17, d = B.clone().sub(A).normalize(), q = new Quaternion().setFromUnitVectors(V(0, 1, 0), d); for (let j = 0; j <= n; j++) links.push(new Matrix4().compose(A.clone().lerp(B, j / n), q.clone().multiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), (j % 2) * PI / 2)), V(1, 1, 1))); k.add(at(turned([[1.7, -3.4], [2, 0], [1.2, 1.6], [0.5, 2]], 8), A.x, A.y + 0.4, A.z), C.brass, 'brass'); }
  west.add(copies(link, mats.stone, links)); k.add(hoop(6.6, 0.8, 0, 62, 0, true, 32), C.brass); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * PI) / 4; k.add(rod(pol(6.6, a, 62), [0, 69, 0], 0.4, 6), C.oldBrass, 'brass'); } k.add(at(turned([[0.4, -4], [2.2, -1.5], [2.6, 1], [1.5, 3], [1.9, 4], [1, 5.5]], 12), 0, 69, 0), C.vermilion); k.add(cyl(1, 1, 16, 10, 0, 80, 0), C.oldBrass); for (let i = 0; i < 7; i++) k.add(hoop(1.05, 0.2, 0, 74 + i * 2.2, 0, true, 12), C.brass);
  await ctx.breathe();

  // ---- lanterns by the hundred
  const lamps: Matrix4[] = [], line = (a: Vector3, b: Vector3, sag: number, n: number) => { k.add(sagRope(a, b, sag, 0.03, hi ? 8 : 3), C.darkWood); for (let i = 1; i < n; i++) { const t = i / n, p = a.clone().lerp(b, t); lamps.push(mat4(p.x, p.y - sag * 4 * t * (1 - t) - 0.45, p.z, r() * 6, r.range(0.75, 1.35))); } };
  for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2 + 0.1; if (Math.min(Math.abs(Math.sin(a)), 1) < 0.2) continue; line(V(...pol(5.4, a, 25.6)), V(...pol(T[1].r0 + 3.2, a + 0.12, 15.5)), 4, hi ? 11 : 6); }
  for (let i = 0; i < 9; i++) { const x = 17 + i * 3.7; for (const s of [1, -1]) line(V(s * x, 7 + (i % 3) * 2, -7.4), V(s * x + 1.5, 8 + ((i + 1) % 3) * 1.6, 7.4), 1.8, hi ? 6 : 4); }
  for (const h of HALF) for (let i = 0; i < 8; i++) { const a = h + 0.5 + i * 0.27; line(V(...pol(T[2].r0 + 3.4, a, 19)), V(...pol(T[1].r0 + 2.4, a + 0.2, 13.5)), 1.4, 6); }
  const lg = copies(lantern(hi), mats.lamp, lamps, false); west.add(lg); await ctx.breathe();
  for (let i = 0; i < 12; i++) { const a = HALF[i % 2] + r.range(0.5, 2.6), t = T[i % 3]; tree(k, r, ...pol(t.r0 + 1.1, a, t.y), r.range(2.8, 4.2)); } for (const [x, z] of [[8, 9.5], [-8, 9.7], [8.5, -9.3], [-8.2, -9.6]]) void x, void z;
  const g = new Group(); west.add(g); k.finish(g, solid); await ctx.breathe();

  // ---- near-only: stalls, furniture, the weigher's scales
  const inside = new Set<Group>(); const scales: { beam: Group; k: number }[] = []; let settled = ctx.hasSecret('coin') ? 1 : 0, setting = settled > 0;
  const room = (q: readonly [number, number, number], rad: number, u: number): [number, number, number] => pol(rad, HALF[q[0]] + q[1] + (q[2] - q[1]) * u, 0.05);
  const at3 = new Vector3(-L.panX, 0, 0), wPos = V(0, 0, 0); { const p = room(ROOMS.weigh, 21.5, 0.5); wPos.set(p[0], 1.1, p[2]); }
  ctx.stream.region(at3, 150, async (c) => {
    const n = new Kit(mats), q = rng('stalls'), G = new Group(); G.position.x = -L.panX; c.group.add(G);
    const shelf = (R: readonly [number, number, number], u: number, rad: number, len: number, fill: () => void) => { const p = room(R, rad, u), a = HALF[R[0]] + R[1] + (R[2] - R[1]) * u; n.push(...p, inward(a)); n.put(box(len, 0.1, 0.7, 0, 0.9, 0), C.wood, 'stone', 'wood'); n.put(box(len, 0.1, 0.45, 0, 1.75, -0.1), C.wood, 'stone', 'wood'); n.add(box(len, 0.1, 0.45, 0, 2.55, -0.1), C.wood); n.add(box(len, 2.8, 0.1, 0, 1.4, -0.35), C.darkWood); for (const s of [-1, 1]) n.add(box(0.1, 2.8, 0.7, (s * len) / 2, 1.4, 0), C.darkWood); fill(); n.pop(); };
    const scale = (x: number, y: number, z: number, s: number, tip: number) => { n.push(x, y, z, 0, s); n.add(turned([[0.35, 0], [0.38, 0.08], [0.06, 0.2], [0.05, 1.1], [0.1, 1.2], [0.01, 1.4]], 8), C.brass, 'brass'); const dy = Math.sin(tip) * 0.7; n.add(rod([-0.7, 1.15 + dy, 0], [0.7, 1.15 - dy, 0], 0.03, 5), C.brass, 'brass'); for (const t of [-1, 1]) { const by = 1.15 - t * dy; for (const e of [-0.2, 0.2]) n.add(rod([t * 0.7, by, 0], [t * 0.7 + e, by - 0.7, 0], 0.01, 3), C.oldBrass); n.add(at(turned([[0.02, -0.08], [0.26, 0]], 9), t * 0.7, by - 0.7, 0), C.oldBrass, 'brass'); if (q() < 0.7) n.add(ball(q.range(0.07, 0.15), t * 0.7, by - 0.62, 0, 6), q.pick([C.vermilion, C.brass, '#5f8f8c', C.porcelain])); } n.pop(); };
    // The weigher: walls of scales, no two agreeing.
    for (const u of [0.22, 0.5, 0.78]) shelf(ROOMS.weigh, u, 24.9, 3.4, () => { for (let i = 0; i < 9; i++) scale(-1.2 + (i % 3) * 1.2, [0.95, 1.8, 2.6][Math.floor(i / 3)], 0, 0.5, q.range(-0.35, 0.35)); });
    { const p = room(ROOMS.weigh, 21.5, 0.5); n.push(...p, inward(HALF[1] + 2.3)); n.put(bevel(3.4, 0.98, 1.1, 0.1, 0, 0.49, 0), C.wood, 'stone', 'wood'); n.add(bevel(3.6, 0.1, 1.3, 0.04, 0, 1, 0), C.darkWood); n.add(turned([[0.5, 1.05], [0.55, 1.12], [0.09, 1.3], [0.07, 2.5], [0.16, 2.62], [0.02, 2.9]], 10), C.brass, 'brass'); for (let i = 0; i < 6; i++) n.add(at(turned([[0.02, 0], [0.1, 0.04], [0.09, 0.2], [0.03, 0.27]], 7), 1.1 + (i % 3) * 0.22, 1.05, -0.3 + Math.floor(i / 3) * 0.3, 0, 1 - i * 0.1), i === 5 ? C.vermilion : C.brass, 'brass'); n.pop(); }
    for (const u of [0.12, 0.88]) { const p = room(ROOMS.weigh, 19, u); n.add(at(turned([[0.5, 0], [0.62, 0.3], [0.3, 0.8], [0.7, 1.3], [0.8, 1.35]], 9), ...p), C.porcelain); n.add(ball(0.5, p[0], 1.8, p[2], 9), C.vermilion); }
    await ctx.breathe();
    // The lantern maker: frames, half-made lanterns, a glowing bench.
    for (const u of [0.25, 0.72]) shelf(ROOMS.lamp, u, 24.9, 3.2, () => { for (let i = 0; i < 9; i++) n.add(at(lantern2(), -1.1 + (i % 3) * 1.1, [1.35, 2.2, 3.0][Math.floor(i / 3)], 0.05, 0, q.range(0.6, 1)), q.pick([C.lamp, C.cool, '#ff9a62', C.lamp]), 'lamp'); });
    { const p = room(ROOMS.lamp, 20.6, 0.5); n.push(...p, inward(2.36)); n.put(bevel(2.8, 0.9, 1.2, 0.08, 0, 0.45, 0), C.wood, 'stone', 'wood'); for (let i = 0; i < 4; i++) { n.add(hoop(0.3, 0.02, -1 + i * 0.6, 1.2, 0, i % 2 > 0, 10), C.brass); n.add(hoop(0.3, 0.02, -1 + i * 0.6, 1.2, 0, i % 2 === 0, 10), C.brass); } n.add(ball(0.28, 1, 1.25, 0, 8), '#ffd27a', 'lamp'); n.pop(); }
    for (let i = 0; i < 9; i++) { const p = room(ROOMS.lamp, 17 + (i % 3) * 2.6, 0.2 + 0.3 * Math.floor(i / 3)); n.add(rod([p[0], 3.5, p[2]], [p[0], 2.9, p[2]], 0.02, 3), C.darkWood); n.add(at(lantern2(), p[0], 2.75, p[2], 0, 1.05), i % 4 ? warm(2.75, 1.05) : C.cool, 'lamp'); }
    // The tea room: low tables, cushions, a hanging kettle.
    for (let i = 0; i < 6; i++) { const p = room(ROOMS.tea, 18.4 + (i % 2) * 3.8, 0.17 + 0.33 * Math.floor(i / 2)); n.push(...p, i); n.put(at(turned([[0.35, 0], [0.12, 0.25], [0.7, 0.55], [0.75, 0.62], [0.01, 0.63]], 10), 0, 0, 0), C.wood, 'stone', 'wood'); for (let j = 0; j < 3; j++) { const a = j * 2.1 + 0.4; n.add(at(ball(0.36, 0, 0, 0, 7), Math.cos(a) * 1.15, 0.14, Math.sin(a) * 1.15, 0, [1, 0.42, 1]), q.pick(CLOTHS)); n.add(at(turned([[0.04, 0], [0.09, 0.05], [0.1, 0.13]], 7), Math.cos(a) * 0.42, 0.63, Math.sin(a) * 0.42), C.porcelain); } n.add(at(turned([[0.08, 0], [0.17, 0.09], [0.12, 0.2], [0.03, 0.26]], 8), 0, 0.63, 0), C.brass, 'brass'); n.pop(); const y = room(ROOMS.tea, 20.3, 0.17 + 0.33 * (i % 3)); n.add(at(lantern2(), y[0], 2.8, y[2], 0, 1.3), warm(2.8, 1.3), 'lamp'); }
    { const p = room(ROOMS.tea, 24.6, 0.5); n.push(...p, inward(1.57)); n.put(bevel(5.5, 1.05, 0.8, 0.08, 0, 0.52, 0.2), C.teal, 'stone', 'wood'); for (let i = 0; i < 10; i++) n.add(at(turned([[0.1, 0], [0.2, 0.12], [0.16, 0.3], [0.05, 0.36]], 8), -2.4 + i * 0.53, 1.05, 0.2, 0, q.range(0.7, 1.2)), q.pick([C.brass, C.porcelain, C.rose, C.teal])); n.pop(); }
    await ctx.breathe();
    // Rugs, wall hangings and lamps, so no room is bare.
    for (const [R, cs] of [[ROOMS.weigh, ['#7a3f38', C.brass]], [ROOMS.lamp, ['#2f5a68', '#e6d2a2']], [ROOMS.tea, ['#8a5a62', '#d9b98a']]] as const) { const h = HALF[R[0]], w = R[2] - R[1]; for (let i = 0; i < 3; i++) n.add(arc(17.4 + i * 0.35, 23 - i * 0.35, 0.07 + i * 0.012, 0.02, h + R[1] + w * (0.14 + i * 0.02), h + R[2] - w * (0.14 + i * 0.02), 6), cs[i % 2]);
      for (const e of [0, 1]) for (let i = 0; i < 3; i++) { const a = h + (e ? R[2] - 0.012 : R[1] + 0.012), rad = 17.6 + i * 2.7; n.add(at(box(1.5, 2, 0.05), Math.cos(a) * rad, 2.1, Math.sin(a) * rad, -a), q.pick(CLOTHS)); n.add(at(box(1.1, 0.5, 0.07), Math.cos(a) * rad, 2.3 - i * 0.3, Math.sin(a) * rad, -a), cs[1]); n.add(at(box(1.7, 0.09, 0.1), Math.cos(a) * rad, 3.12, Math.sin(a) * rad, -a), C.brass); } }
    // Market stalls down both sides of the street and round the square.
    const goods = [C.rose, C.leaf, '#d99a3e', '#8a6fa0', C.porcelain, '#5f8f8c'], stall = (x: number, z: number, ry: number) => { n.push(x, 0, z, ry); n.put(bevel(2.6, 0.85, 1.1, 0.06, 0, 0.42, 0), q.pick([C.wood, C.darkWood, '#5d6a58']), 'stone', 'wood'); for (const s of [-1, 1]) n.add(rod([s * 1.3, 0, -0.5], [s * 1.3, 2.7, -0.5], 0.05, 4), C.darkWood); awning(n, 0, 2.7, -0.55, 2.9, 1.9, q.pick(CLOTHS)); const c1 = q.pick(goods), kind = q.int(0, 2); for (let i = 0; i < 12; i++) { const px = -1.05 + (i % 6) * 0.42, pz = -0.22 + Math.floor(i / 6) * 0.45; n.add(kind === 0 ? ball(0.17, px, 1, pz, 5) : kind === 1 ? at(turned([[0.12, 0], [0.18, 0.15], [0.08, 0.35]], 6), px, 0.86, pz) : bevel(0.32, 0.18, 0.3, 0.04, px, 0.95, pz), i % 5 ? c1 : q.pick(goods)); } n.add(at(lantern2(), 0.9, 2.0, 0.5, 0, 0.8), warm(2, 0.8), 'lamp'); n.pop(); };
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = 21 + i * 3.9; if (i !== 3) { stall(x, s * 6.6, s > 0 ? PI : 0); if (i % 2 === 0) stall(-x, s * 6.3, s > 0 ? PI : 0); } }
    for (let i = 0; i < 10; i++) { const a = [0.62, 0.85, 1.1, 2.03, 2.72, 3.75, 4.05, 4.3, 5.02, 5.9][i], p = pol(12.4 - (i % 2) * 0.5, a); if (i < 3 || i === 5) continue; for (let j = 0; j < 3; j++) { n.add(bevel(0.8, 0.6, 0.8, 0.05, p[0] + (j % 2) * 0.9, 0.3 + (j > 1 ? 0.6 : 0), p[2], j * 0.3), j % 2 ? C.wood : '#9a7a52'); } }
    n.finish(G, (m, tag) => c.onFree(ctx.physics.add(m, { moving: true, tag }))); await ctx.breathe();
    // The feather scale: a live beam.
    const beam = new Group(), bg = new Mesh(merge([paint(rod([-0.95, 0, 0], [0.95, 0, 0], 0.045, 6), C.brass), paint(ball(0.1, 0, 0, 0, 7), C.brass)]), mats.brass); beam.add(bg); beam.position.set(wPos.x, 2.62 + 0.05, wPos.z); beam.rotation.y = inward(HALF[1] + 2.3); const pans: Group[] = []; for (const s of [-1, 1]) { const p = new Group(), pm = new Mesh(merge([paint(rod([0, 0, 0], [0.25, -0.95, 0], 0.012, 3), C.oldBrass), paint(rod([0, 0, 0], [-0.25, -0.95, 0], 0.012, 3), C.oldBrass), paint(at(turned([[0.02, -0.1], [0.34, 0]], 12), 0, -0.95, 0), C.brass), s < 0 ? paint(at(cyl(0.12, 0.12, 0.03, 12), 0, -0.98, 0), C.vermilion) : paint(at(ball(0.2, 0, 0, 0, 7), 0, -0.98, 0, 0.6, [1.2, 0.12, 0.35]), '#f6f1e4')]), mats.stone); p.add(pm); p.position.x = s * 0.95; beam.add(p); pans.push(p); } for (const m of [bg, ...pans.map((p) => p.children[0])]) m.userData.noCollide = true; G.add(beam);
    const s = { beam, k: 0, pans }; scales.push(s); inside.add(G); c.onFree(() => { inside.delete(G); scales.splice(scales.indexOf(s), 1); });
  });
  const spot = new Group(); spot.position.copy(wPos); west.add(spot);
  ctx.interact({ at: spot, radius: 3, label: () => 'Set the feather against the coin', enabled: () => !setting, use() { setting = true; [74, 81, 86, 93].forEach((m, i) => ctx.audio.fm(midi(m), { at: ctx.audio.now + 1.2 + i * 0.22, dur: 2.4, gain: 0.07, ratio: 3.01, index: 1.2, reverb: 0.7, to: ctx.audio.sfx })); } });

  // Lamplight inside the rooms, whatever the hour outside. The zones ride with the pan.
  const glowZones = [ROOMS.weigh, ROOMS.lamp, ROOMS.tea].map((q) => { const p = room(q, 21, 0.5); return ctx.env.zone([p[0] - L.panX, 1.6, p[2]], 6.6, 2.6, { contrast: 0.98, saturation: 0.8, ambient: 2.9, skyLight: '#fff0de', groundLight: '#b08f74', sunIntensity: 0.6, tint: '#fffaf2', shadowTint: '#8a7466', horizon: '#c9a47c', fog: 0.0005 }); });
  let told = settled > 0;
  return {
    update(dt, t) {
      const y = west.position.y; for (const z of glowZones) z.at.y = y + 1.6; for (const q of inside) q.position.y = y; needle.rotation.x = -balance.tilt * 1.2 + Math.sin(t * 2.2) * 0.012;
      if (setting && settled < 1) { settled = Math.min(1, settled + dt / 3.2); if (settled >= 1 && !told) { told = true; ctx.secret('coin', 'Weighed to a hair'); balance.sway(0.02); } }
      for (const s of scales as { beam: Group; k: number; pans?: Group[] }[]) { const e = 1 - settled, z = 0.34 * e * e + Math.sin(t * 5) * 0.12 * e * (setting ? 1 : 0) + Math.sin(t * 0.9) * 0.008; s.beam.rotation.z = z; s.pans?.forEach((p) => { p.rotation.z = -z; }); }
    },
    tour: [
      { name: 'lantern street', at: [-L.panX + 30, 0.1, 0.5], look: [-L.panX, 12, 0] },
      { name: 'weighing stage', at: [-L.panX + 9, 0.1, 2], look: [-L.panX, 6, 0] },
      { name: 'the weigher', at: [-L.panX + pol(19.4, HALF[1] + 2.3)[0], 0.1, pol(19.4, HALF[1] + 2.3)[2]], look: [-L.panX + wPos.x, 1.9, wPos.z], path: [[-L.panX + 6, 0.1, -7], [-L.panX + pol(12, HALF[1] + 2.3)[0], 0.1, pol(12, HALF[1] + 2.3)[2]]] },
    ],
  };
}
const lantern2 = () => turned([[0.08, -0.36], [0.24, -0.24], [0.29, -0.06], [0.29, 0.06], [0.22, 0.24], [0.08, 0.32]], 8);
const warm = (y0: number, s = 1) => { const q = new Vector3(); return (p: Vector3, n: Vector3, o: Color) => paperGlow(q.set(p.x, (p.y - y0) / s, p.z), n, o); };
void tare;
