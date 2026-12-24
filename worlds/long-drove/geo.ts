/** A small geometry writer: everything in this world is built from tubes, cards and shells written into one buffer. */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3, type ColorRepresentation } from 'three';
import { rng, type Rng } from '../../src/core';

/** Atlas cells of the leaf texture (see mats.ts). 'solid' is a plain opaque patch for bark, timber, bone and cloth. */
export type Cell = 'leaf' | 'needle' | 'blossom' | 'strand';
const CELL: Record<Cell, [number, number]> = { leaf: [0, 0.5], needle: [0.5, 0.5], blossom: [0, 0], strand: [0.5, 0] };
export const SOLID: [number, number] = [0.5, 0.5];

export type Tint = ColorRepresentation | ((p: Vector3, n: Vector3, out: Color) => void);
const _c = new Color(), _a = new Vector3(), _b = new Vector3(), _n = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3();

export class Geo {
  P: number[] = []; N: number[] = []; U: number[] = []; C: number[] = []; L: number[] = []; B: number[] = []; I: number[] = [];
  lit = 0;
  /** x: how much it bends (0 fixed), y: phase. */
  bend: (p: Vector3) => [number, number] = () => [0, 0];
  get count() { return this.P.length / 3; }
  v(p: Vector3, n: Vector3, u: number, w: number, c: Color) {
    this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(u, w); this.C.push(c.r, c.g, c.b); this.L.push(this.lit); const b = this.bend(p); this.B.push(b[0], b[1]); return this.count - 1;
  }
  private tint(t: Tint, p: Vector3, n: Vector3) { if (typeof t === 'function') t(p, n, _c); else _c.set(t); return _c; }
  /** A round limb through points. */
  tube(pts: Vector3[], radii: number[] | ((k: number) => number), tint: Tint, sides = 6, cap = true) {
    const n = pts.length, rad = (i: number) => (typeof radii === 'function' ? radii(i / (n - 1)) : radii[i]), base = this.count, up = new Vector3(0.13, 0.4, 0.9), p = new Vector3(), q = new Vector3();
    for (let i = 0; i < n; i++) {
      Z.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); X.crossVectors(up, Z); if (X.lengthSq() < 1e-3) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); up.copy(Y);
      for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2; q.copy(X).multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); p.copy(pts[i]).addScaledVector(q, rad(i)); this.v(p, q, SOLID[0], SOLID[1], this.tint(tint, p, q)); }
      if (i) for (let j = 0; j < sides; j++) { const a = base + (i - 1) * (sides + 1) + j, b = a + sides + 1; this.I.push(a, a + 1, b + 1, a, b + 1, b); }
    }
    if (cap) for (const e of [0, n - 1]) { const s = e ? 1 : -1; Z.copy(pts[e]).sub(pts[e ? n - 2 : 1]).normalize(); const k = this.v(pts[e], Z, SOLID[0], SOLID[1], this.tint(tint, pts[e], Z)); for (let j = 0; j < sides; j++) { const a = base + e * (sides + 1) + j; if (s > 0) this.I.push(k, a, a + 1); else this.I.push(k, a + 1, a); } }
    return this;
  }
  limb(a: Vector3 | number[], b: Vector3 | number[], ra: number, rb: number, tint: Tint, sides = 6) { return this.tube([vec(a), vec(b)], [ra, rb], tint, sides); }
  /** A slab with soft (outward tilted) edges: planks, beams, steps. */
  box(w: number, h: number, d: number, m: Matrix4, tint: Tint) {
    for (let f = 0; f < 6; f++) {
      const ax = f >> 1, s = f & 1 ? 1 : -1, u = (ax + 1) % 3, v = (ax + 2) % 3, S = [w / 2, h / 2, d / 2], ids: number[] = [];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = [0, 0, 0]; e[ax] = s * S[ax]; e[u] = i * S[u]; e[v] = j * S[v]; _a.set(e[0], e[1], e[2]).applyMatrix4(m); const nn = [0, 0, 0]; nn[ax] = s; nn[u] = i * 0.18; nn[v] = j * 0.18; _n.set(nn[0], nn[1], nn[2]).transformDirection(m); ids.push(this.v(_a, _n, SOLID[0], SOLID[1], this.tint(tint, _a, _n))); }
      if (s > 0) this.I.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]); else this.I.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]);
    } return this;
  }
  /** A grid surface f(u,v) with u,v in 0..1; normals from neighbours. */
  sheet(nu: number, nv: number, f: (u: number, v: number, out: Vector3) => void, tint: Tint, flip = false, two = false) {
    const base = this.count, g: Vector3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = new Vector3(); f(i / nu, j / nv, p); g.push(p); }
    const W = nu + 1, G = (i: number, j: number) => g[Math.min(nv, Math.max(0, j)) * W + Math.min(nu, Math.max(0, i))];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { _a.copy(G(i + 1, j)).sub(G(i - 1, j)); _b.copy(G(i, j + 1)).sub(G(i, j - 1)); const n = new Vector3().crossVectors(_a, _b); if (n.lengthSq() < 1e-12) n.set(0, 1, 0); n.normalize(); if (flip) n.negate(); const p = g[j * W + i]; this.v(p, n, SOLID[0], SOLID[1], this.tint(tint, p, n)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * W + i, b = a + 1, c = a + W, d = c + 1; if (flip) this.I.push(a, c, b, b, c, d); else this.I.push(a, b, c, b, d, c); if (two) { if (flip) this.I.push(a, b, c, b, d, c); else this.I.push(a, c, b, b, c, d); } }
    return this;
  }
  /** One leaf card. n is the light normal, not the card's own. */
  card(p: Vector3, x: Vector3, y: Vector3, n: Vector3, cell: Cell, c: Color, c2 = c) {
    const [u, v] = CELL[cell], e = 0.004, s = 0.5 - e * 2, k = this.count, q = new Vector3();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.copy(p).addScaledVector(x, i).addScaledVector(y, j); this.v(q, n, u + e + ((i + 1) / 2) * s, v + e + ((j + 1) / 2) * s, j < 0 ? c2 : c); } this.I.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  /** A cloud of leaf cards round a centre: lit as one soft ball. */
  puff(at: Vector3, r: Vector3, n: number, size: number, cell: Cell, top: string, low: string, R: Rng) {
    const d = new Vector3(), p = new Vector3(), x = new Vector3(), y = new Vector3(), nn = new Vector3(), a = new Color(top), b = new Color(low), c = new Color(), c2 = new Color();
    for (let i = 0; i < n; i++) {
      const t = 1 - (2 * (i + 0.5)) / n, f = i * 2.39996 + R() * 0.8, q = Math.sqrt(1 - t * t); d.set(Math.cos(f) * q, t, Math.sin(f) * q); p.copy(d).multiply(r).multiplyScalar(R.range(0.62, 0.98)).add(at);
      x.set(R.gauss(), R.gauss() * 0.4, R.gauss()).cross(d).normalize(); y.crossVectors(d, x).normalize(); if (y.y < 0) y.negate(); y.addScaledVector(d, R.range(-0.5, 0.5)).normalize(); const s = size * R.range(0.75, 1.25);
      nn.copy(d); nn.y += 0.25; nn.normalize(); const k = Math.min(1, Math.max(0, t * 0.5 + 0.5 + R.range(-0.18, 0.18))); c.copy(b).lerp(a, k); c2.copy(b).lerp(a, k * 0.6); this.card(p, x.multiplyScalar(s), y.multiplyScalar(s), nn, cell, c, c2);
    } return this;
  }
  add(g: Geo, m: Matrix4) {
    const base = this.count, p = new Vector3(), n = new Vector3(); for (let i = 0; i < g.count; i++) { p.fromArray(g.P, i * 3).applyMatrix4(m); n.fromArray(g.N, i * 3).transformDirection(m); this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); }
    for (const v of g.U) this.U.push(v); for (const v of g.C) this.C.push(v); for (const v of g.L) this.L.push(v); for (const v of g.B) this.B.push(v); for (const v of g.I) this.I.push(v + base); return this;
  }
  build(): BufferGeometry {
    const g = new BufferGeometry(), A = (n: string, a: number[], s: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(a), s)); A('position', this.P, 3); A('normal', this.N, 3); A('uv', this.U, 2); A('color', this.C, 3); A('aLit', this.L, 1); A('aBend', this.B, 2);
    g.setIndex(this.count > 65535 ? new BufferAttribute(new Uint32Array(this.I), 1) : new BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
export const vec = (a: Vector3 | number[]) => (Array.isArray(a) ? new Vector3(a[0], a[1], a[2]) : a);
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const mat = (x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) => { const m = new Matrix4().makeRotationY(ry); if (rx) m.multiply(new Matrix4().makeRotationX(rx)); if (rz) m.multiply(new Matrix4().makeRotationZ(rz)); m.scale(new Vector3(s, s, s)); return m.setPosition(x, y, z); };
/** Points along a wandering branch. */
export function wander(from: Vector3, dir: Vector3, len: number, n: number, curl: number, R: Rng, lift = 0): Vector3[] {
  const p = from.clone(), d = dir.clone().normalize(), out = [p.clone()]; for (let i = 0; i < n; i++) { d.x += R.range(-curl, curl); d.y += R.range(-curl, curl) + lift; d.z += R.range(-curl, curl); d.normalize(); p.addScaledVector(d, len / n); out.push(p.clone()); } return out;
}
/** Smooth curve through a few numbers: keys [x, y] with x falling or rising. */
export function curve(keys: [number, number][]) {
  const k = [...keys].sort((a, b) => a[0] - b[0]), n = k.length, m = k.map((_, i) => (i === 0 ? (k[1][1] - k[0][1]) / (k[1][0] - k[0][0]) : i === n - 1 ? (k[n - 1][1] - k[n - 2][1]) / (k[n - 1][0] - k[n - 2][0]) : (k[i + 1][1] - k[i - 1][1]) / (k[i + 1][0] - k[i - 1][0])));
  return (x: number) => { if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1]; let i = 0; while (k[i + 1][0] < x) i++; const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * k[i + 1][1] + (t3 - t2) * h * m[i + 1]; };
}
export { rng };
