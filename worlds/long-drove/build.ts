/** Things the drovers made: jetties, huts, lamps, name bells, stairs. All written into shared geometry. */
import { Color, Matrix4, Vector3 } from 'three';
import { fbm2, rng } from '../../src/core';
import { Geo, mat, V, type Tint } from './geo';
export const TIMBER = (p: Vector3, _n: Vector3, o: Color) => { const k = fbm2(p.x * 0.9, p.z * 0.9 + p.y, 2, 4); o.set('#8a6a52').lerp(new Color('#5e4a45'), 0.5 + 0.5 * k); };
export const BONE = (p: Vector3, _n: Vector3, o: Color) => { const k = fbm2(p.x * 0.25 + p.y * 0.2, p.z * 0.25, 3, 7); o.set('#eadfc6').lerp(new Color('#a99a86'), 0.45 + 0.55 * k); };
/** Two sinks: what is seen, and what is solid. */
export interface Two { fix: Geo; wood: Geo; lamps?: Vector3[] }
export function post(g: Two, a: Vector3, b: Vector3, r: number, tint: Tint = TIMBER) { g.fix.limb(a, b, r, r * 0.85, tint, 6); }
export function plank(g: Two, w: number, h: number, d: number, m: Matrix4, tint: Tint = TIMBER, solid = true) { g.fix.box(w, h, d, m, tint); if (solid) g.wood.box(w, h, d, m, '#fff'); }
export function lamp(g: Two, at: Vector3, r = 0.24, tint = '#ffc46b', power = 3.2) { g.lamps?.push(at.clone()); g.fix.lit = power; g.fix.sheet(8, 5, (u, v, o) => { const a = u * 6.2832, b = (v - 0.5) * 3.1416; o.set(at.x + Math.cos(a) * Math.cos(b) * r, at.y + Math.sin(b) * r * 1.25, at.z + Math.sin(a) * Math.cos(b) * r); }, tint, true); g.fix.lit = 0; g.fix.limb([at.x, at.y + r * 1.15, at.z], [at.x, at.y + r * 1.6, at.z], r * 0.7, r * 0.15, '#4b3a36', 6); }
export function lampPost(g: Two, foot: Vector3, h = 3.2, dir = 0) { const top = foot.clone().add(V(0, h, 0)), out = V(Math.cos(dir) * 0.8, h + 0.35, Math.sin(dir) * 0.8).add(foot); g.fix.tube([foot, foot.clone().lerp(top, 0.5).add(V(Math.cos(dir) * -0.12, 0, Math.sin(dir) * -0.12)), top, out], [0.12, 0.09, 0.08, 0.04], BONE, 6); lamp(g, out.add(V(0, -0.55, 0))); }
/** A pier from a to b, level, planked, with bone struts back to the flank. */
export function jetty(g: Two, a: Vector3, b: Vector3, width: number) {
  const d = b.clone().sub(a), L = d.length(), ry = Math.atan2(d.x, d.z), R = rng('j' + a.x), n = Math.round(L / 0.62), m = (x: number, y: number, z: number) => new Matrix4().makeRotationY(ry).setPosition(a).multiply(new Matrix4().makeTranslation(x, y, z));
  for (let i = 0; i < n; i++) g.fix.box(width * R.range(0.95, 1.03), 0.12, 0.54, m(R.range(-0.08, 0.08), -0.06 + R.range(-0.015, 0.015), (i + 0.5) * (L / n)).multiply(new Matrix4().makeRotationY(R.range(-0.02, 0.02))), TIMBER); g.wood.box(width, 0.5, L, m(0, -0.25, L / 2), '#fff');
  for (const s of [-1, 1]) { g.fix.box(0.4, 0.55, L, m(s * width * 0.36, -0.42, L / 2), TIMBER); for (let k = 0.32; k <= 1; k += 0.22) { const p = V(s * width * 0.36, -0.6, L * k).applyMatrix4(m(0, 0, 0)), q = V(s * width * 0.2, -13 - 16 * k, L * k * 0.42).applyMatrix4(m(0, 0, 0)), mid = p.clone().lerp(q, 0.45).add(V(0, -3.5, 0)); g.fix.tube([p, mid, q], [0.34, 0.6, 0.95], BONE, 6, false); } }
  for (const s of [-1, 1]) for (let k = 0.1; k < 0.86; k += 0.25) { const p = V(s * (width / 2 - 0.35), 0, L * k).applyMatrix4(m(0, 0, 0)); lampPost(g, p, 2.7, -ry + (s > 0 ? Math.PI : 0)); }
}
/** A round house. Doorway faces ry (+z of the matrix). Returns nothing solid in the doorway. */
export function hut(g: Two, at: Vector3, ry: number, r: number, h: number, roof: [string, string], wall = '#d9c7a6') {
  const m = new Matrix4().makeRotationY(ry).setPosition(at), gap = 0.85 / r, P = (a: number, y: number, q: number) => V(Math.sin(a) * q, y, Math.cos(a) * q).applyMatrix4(m), wc = new Color(wall), wd = new Color('#8b6f5c'), n = Math.max(14, Math.round(r * 5));
  const side = (q: number, flip: boolean, to: Geo, t: Tint) => to.sheet(n, 3, (u, v, o) => { const a = gap + u * (6.2832 - gap * 2); o.copy(P(a, -1.2 + v * (h + 1.2), q * (1 - 0.05 * v * v))); }, t, flip); side(r, true, g.fix, (p, _n, o) => o.copy(wc).lerp(wd, 0.4 + 0.5 * fbm2(p.x * 1.3 + p.z, p.y * 0.8, 2, 3))); side(r - 0.22, false, g.fix, (p, _n, o) => o.set('#b98f68').lerp(wd, 0.4 + 0.4 * fbm2(p.x + p.z, p.y, 2, 5))); side(r, true, g.wood, '#fff'); side(r - 0.22, false, g.wood, '#fff');
  // Lintel, door posts and a curtain of roots.
  for (const s of [-1, 1]) g.fix.limb(P(s * gap, -0.6, r - 0.1), P(s * gap, h, r - 0.12), 0.2, 0.17, BONE, 6); g.fix.sheet(4, 1, (u, v, o) => { o.copy(P((u - 0.5) * 2 * gap, 2.45 + v * (h - 2.45), r - 0.05)); }, TIMBER, true, true);
  g.fix.sheet(n, 2, (u, v, o) => { o.copy(P(u * 6.2832, 0.02, v * r)); }, TIMBER, true); g.wood.sheet(12, 1, (u, v, o) => { o.copy(P(u * 6.2832, 0.02, v * (r + 0.5))); }, '#fff', true);
  // Within: a round rug, a shelf of jars, herbs drying under the beams.
  const rug = ['#b5534a', '#e0b070', '#3f6d72', '#e0b070', '#8f3f4b']; for (let i = 0; i < 5; i++) g.fix.sheet(24, 1, (u, v, o) => { o.copy(P(u * 6.2832, 0.045 + i * 0.002, (r * 0.62 * (i + v)) / 5)); }, rug[i], true);
  for (const [a, y] of [[3.14, 1.9], [3.14, 1.35], [1.95, 1.7], [4.35, 1.7]]) { const q = P(a, y, r - 0.5); g.fix.box(1.7, 0.06, 0.34, new Matrix4().makeRotationY(ry + a).setPosition(q), TIMBER); for (let i = 0; i < 6; i++) { const e = P(a + ((i - 2.5) * 0.26) / r, y + 0.03, r - 0.5), hh = 0.16 + 0.12 * Math.abs(Math.sin(i * 2.3 + a * 3)); g.fix.tube([e, e.clone().add(V(0, hh * 0.7, 0)), e.clone().add(V(0, hh, 0))], [0.085, 0.09, 0.045], ['#7fa9a5', '#c9805f', '#d9b36a', '#8a6f8f'][(i + Math.round(a * 3)) % 4], 7); } }
  for (let i = 0; i < 6; i++) { const e = P(0.6 + i * 1.02, h - 0.25, r * 0.6), a = P(0.6 + i * 1.02 + 0.5, h - 0.2, r * 0.6); g.fix.limb(e, a, 0.05, 0.05, TIMBER, 4); g.fix.limb(e, e.clone().add(V(0, -0.35, 0)), 0.02, 0.17, i % 2 ? '#c98a8f' : '#8fa56a', 5); g.fix.limb(P(0.6 + i * 1.02, h - 0.3, r - 0.2), P(0.6 + i * 1.02, h + r * 0.6, 0.2), 0.08, 0.06, TIMBER, 5); }
  // Shaggy roof in tiers.
  const tiers = Math.max(3, Math.round(r * 0.8)), H = r * 0.95, c1 = new Color(roof[0]), c2 = new Color(roof[1]); for (let i = 0; i < tiers; i++) { const k0 = i / tiers, k1 = (i + 1.35) / tiers, f = (k: number) => (r + 0.75) * (1 - Math.min(1, k)) ** 0.82, y = (k: number) => h - 0.25 + H * Math.min(1, k) ** 1.15; g.fix.sheet(n * 2, 2, (u, v, o) => { const k = k0 + (k1 - k0) * v, j = v === 0 ? 0.22 * Math.sin(u * n * 6.2832) : 0; o.copy(P(u * 6.2832, y(k) - (v === 0 ? 0.28 + j : 0), f(k) + (v === 0 ? 0.24 : 0) + 0.02)); }, (p, _n, o) => o.copy(c1).lerp(c2, 0.5 + 0.5 * fbm2(p.x * 1.8, p.z * 1.8, 2, i)), true, i === 0); }
  g.wood.sheet(12, 1, (u, v, o) => { o.copy(P(u * 6.2832, h - 0.25 + v * H, (r + 0.6) * (1 - v))); }, '#fff', true); g.fix.limb(P(0, h + H - 0.8, 0), P(0, h + H + 1.3, 0), 0.16, 0.05, BONE, 5);
  for (const a of [1.35, 2.5, 3.8, 4.95]) { g.fix.lit = 2.1; g.fix.sheet(3, 3, (u, v, o) => { o.copy(P(a + (u - 0.5) * 0.75 / r, 1.35 + v * 0.95, r + 0.03)); }, '#ffb861', true); g.fix.lit = 0; for (const s of [-1, 0, 1]) g.fix.limb(P(a + s * 0.38 / r, 1.25, r + 0.06), P(a + s * 0.38 / r, 2.4, r + 0.05), 0.05, 0.05, TIMBER, 4); }
}
/** Four bells on a bone frame, hung to the shape of a name: higher bell, higher note. Local origin on the ground, facing +z. */
export function bells(g: Two, m: Matrix4, notes: number[], tint: string) {
  const T = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(m), lo = Math.min(...notes), hi = Math.max(...notes); for (const s of [-1, 1]) g.fix.tube([T(s * 1.9, -0.5, 0), T(s * 2.05, 1.6, 0), T(s * 1.5, 3.2, 0), T(s * 0.4, 3.75, 0)], [0.2, 0.17, 0.14, 0.09], BONE, 6);
  g.fix.limb(T(-1.6, 3, 0), T(1.6, 3, 0), 0.09, 0.09, TIMBER, 5); notes.forEach((n, i) => { const x = -1.05 + i * 0.7, y = 1.35 + 0.95 * ((n - lo) / Math.max(1, hi - lo)); g.fix.limb(T(x, 3, 0), T(x, y + 0.3, 0), 0.02, 0.02, '#4b3a36', 3); g.fix.lit = 0.7; g.fix.sheet(10, 5, (u, v, o) => { const a = u * 6.2832, q = 0.1 + 0.17 * v ** 0.7 + 0.05 * v ** 6; o.copy(T(x + Math.cos(a) * q, y + 0.3 - v * 0.5, Math.sin(a) * q)); }, tint, false, true); g.fix.lit = 0; });
  g.wood.box(0.4, 3, 0.4, mat(0, 0, 0).premultiply(m).multiply(new Matrix4().makeTranslation(1.95, 1.4, 0)), '#fff'); g.wood.box(0.4, 3, 0.4, mat(0, 0, 0).premultiply(m).multiply(new Matrix4().makeTranslation(-1.95, 1.4, 0)), '#fff');
}
/** A stair wound round a leaning stem. centre(y) gives the stem, radius(y) its walking circle. Returns the walked line. */
export function winding(g: Two, centre: (y: number) => Vector3, radius: (y: number) => number, y0: number, y1: number, pitch: number, a0: number, width: number, dir = 1): Vector3[] {
  const turns = (y1 - y0) / pitch, N = Math.round(turns * 40), line: Vector3[] = [], at = (k: number, off: number) => { const y = y0 + (y1 - y0) * k, a = a0 + dir * turns * 6.2832 * k, c = centre(y), r = radius(y) + off; return V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r); };
  g.wood.sheet(1, N, (u, v, o) => { o.copy(at(v, (u - 0.5) * width)); }, '#fff', dir < 0); g.wood.sheet(1, N, (u, v, o) => { o.copy(at(v, (u - 0.5) * width)); o.y -= 0.3; }, '#fff', dir > 0);
  const n = Math.round(turns * 34); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, p = at(k, 0), a = a0 + dir * turns * 6.2832 * k; g.fix.box(width, 0.14, 1.28 * radius(p.y) / 7, mat(p.x, p.y - 0.08, p.z, -a), TIMBER); const o = at(k, width / 2 - 0.1), q = at(k, -width / 2 - 0.4); if (i % 3 === 0) { g.fix.limb(o, o.clone().add(V(0, 1.05, 0)), 0.06, 0.05, BONE, 4); g.fix.limb(o.clone().add(V(0, -0.2, 0)), q.add(V(0, -1.6, 0)), 0.09, 0.14, BONE, 4); } }
  const rail: Vector3[] = []; for (let i = 0; i <= n; i += 2) rail.push(at(i / n, width / 2 - 0.1).add(V(0, 1.05, 0))); g.fix.tube(rail, () => 0.045, '#c9a27a', 4, false);
  for (let i = 0; i <= Math.round(turns * 9); i++) line.push(at(Math.min(1, i / (turns * 9)), 0)); line.push(at(1, 0)); return line;
}
