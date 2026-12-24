/** A fast heap of painted triangles. Everything the shipwrights make goes into one of these and comes out as one geometry. */
import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Vector3 } from 'three';
import { noise3 } from '../../src/core';
import type { P3 } from './layout';

const cache = new Map<string, P3>(), _c = new Color();
/** A colour in the numbers the shaders use. */
export const ink = (c: string): P3 => { let r = cache.get(c); if (!r) { _c.set(c); cache.set(c, (r = [_c.r, _c.g, _c.b])); } return r; };
export const mix = (a: P3, b: P3, k: number): P3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const dim = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
export const add = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
export const lp = mix;
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: P3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: P3): P3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export type Ink = P3 | string | ((p: P3) => P3);

export class Bag {
  p: number[] = []; n: number[] = []; c: number[] = [];
  /** How strongly age mottles the paint. */
  age = 0.22;
  private mx: Matrix4 | null = null; private v = new Vector3(); private stack: (Matrix4 | null)[] = [];
  get tris() { return this.p.length / 9; }
  push(m: Matrix4) { this.stack.push(this.mx); this.mx = this.mx ? this.mx.clone().multiply(m) : m.clone(); return this; }
  pop() { this.mx = this.stack.pop() ?? null; return this; }
  /** Run something with a local frame moved and turned. */
  in(x: number, y: number, z: number, ry: number, fn: () => void, rx = 0, rz = 0) { this.push(new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); fn(); this.pop(); }
  private put(p: P3, n: P3, c: P3) {
    const k = 1 + (this.age ? this.age * noise3(p[0] * 1.3, p[1] * 2.1, p[2] * 0.7, 5) : 0), m = this.mx, v = this.v;
    if (m) { v.set(p[0], p[1], p[2]).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.set(n[0], n[1], n[2]).transformDirection(m); this.n.push(v.x, v.y, v.z); } else { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); }
    this.c.push(c[0] * k, c[1] * k, c[2] * k);
  }
  private ink(c: Ink, p: P3): P3 { return typeof c === 'string' ? ink(c) : typeof c === 'function' ? c(p) : c; }
  tri(a: P3, b: P3, c: P3, col: Ink) { const n = unit(cross(sub(b, a), sub(c, a))); for (const q of [a, b, c]) this.put(q, n, this.ink(col, q)); }
  quad(a: P3, b: P3, c: P3, d: P3, col: Ink) { const n = unit(cross(sub(c, a), sub(d, b))); const A = this.ink(col, a), B = this.ink(col, b), C = this.ink(col, c), D = this.ink(col, d); this.put(a, n, A); this.put(b, n, B); this.put(c, n, C); this.put(a, n, A); this.put(c, n, C); this.put(d, n, D); }
  /** Smooth patch: f(i,j) for i 0..nu, j 0..nv. Faces cross(di, dj); flip turns it over; keep(i,j) false leaves a hole. */
  grid(nu: number, nv: number, f: (i: number, j: number) => P3, col: Ink, flip = false, keep?: (i: number, j: number) => boolean) {
    const W = nu + 1, P: P3[] = [], N: P3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(f(i, j)); N.push([0, 0, 0]); }
    const s = flip ? -1 : 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, n = cross(sub(P[a + W + 1], P[a]), sub(P[a + W], P[a + 1])); for (const k of [a, a + 1, a + W, a + W + 1]) { N[k][0] += n[0] * s; N[k][1] += n[1] * s; N[k][2] += n[2] * s; } }
    const C = P.map((q) => this.ink(col, q)); N.forEach((n, i) => (N[i] = unit(n)));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (keep && !keep(i, j)) continue; const a = j * W + i, b = a + 1, c = b + W, d = a + W, o = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]; for (const k of o) this.put(P[k], N[k], C[k]); }
  }
  /** A box with its edges taken off. top scales the upper face. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, col: Ink, o: { ry?: number; rx?: number; rz?: number; bev?: number; top?: number } = {}) {
    const go = () => {
      const X = sx / 2, Y = sy / 2, Z = sz / 2, b = o.bev ?? 0, t = o.top ?? 1, k = (y: number) => (y > 0 ? t : 1);
      const V = (a: number, c: number, d: number, ax: number): P3 => { const q: P3 = [a * (X - (ax === 0 ? 0 : b)), c * (Y - (ax === 1 ? 0 : b)), d * (Z - (ax === 2 ? 0 : b))]; q[0] *= k(q[1]); q[2] *= k(q[1]); return q; };
      for (const s of [-1, 1]) {
        const q = (ax: number, l: P3[]) => { void ax; if (s < 0) l.reverse(); this.quad(l[0], l[1], l[2], l[3], col); };
        q(0, [V(s, -1, -1, 0), V(s, 1, -1, 0), V(s, 1, 1, 0), V(s, -1, 1, 0)]); q(1, [V(-1, s, -1, 1), V(-1, s, 1, 1), V(1, s, 1, 1), V(1, s, -1, 1)]); q(2, [V(-1, -1, s, 2), V(1, -1, s, 2), V(1, 1, s, 2), V(-1, 1, s, 2)]);
      }
      if (b > 0) for (const s of [-1, 1]) for (const r of [-1, 1]) {
        const f = s * r > 0, Q = (a: P3, b2: P3, c: P3, d: P3) => (f ? this.quad(a, b2, c, d, col) : this.quad(d, c, b2, a, col));
        Q(V(s, r, -1, 1), V(s, r, 1, 1), V(s, r, 1, 0), V(s, r, -1, 0)); Q(V(-1, s, r, 2), V(1, s, r, 2), V(1, s, r, 1), V(-1, s, r, 1)); Q(V(r, -1, s, 0), V(r, 1, s, 0), V(r, 1, s, 2), V(r, -1, s, 2));
      }
    };
    this.in(x, y, z, o.ry ?? 0, go, o.rx ?? 0, o.rz ?? 0); return this;
  }
  /** A round thing along a line of points, thick as r says. */
  tube(pts: P3[], r: number | ((k: number) => number), sides: number, col: Ink, cap = false) {
    const n = pts.length - 1, R = typeof r === 'number' ? () => r : r; let side: P3 | null = null; const rings: { c: P3; r: number; u: P3; v: P3 }[] = [];
    for (let i = 0; i <= n; i++) { const d = unit(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])); let a: P3 = side ? sub(side, mul(d, side[0] * d[0] + side[1] * d[1] + side[2] * d[2])) : Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0]); a = unit(a); side = a; rings.push({ c: pts[i], r: R(i / n), u: a, v: cross(d, a) }); }
    const at = (i: number, j: number): [P3, P3] => { const g = rings[i], t = (j / sides) * 6.28318, c = Math.cos(t), s = Math.sin(t), m: P3 = [g.u[0] * c + g.v[0] * s, g.u[1] * c + g.v[1] * s, g.u[2] * c + g.v[2] * s]; return [add(g.c, mul(m, g.r)), m]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); for (const q of [a, b, c, a, c, d]) this.put(q[0], q[1], this.ink(col, q[0])); }
    if (cap) for (const e of [0, n]) for (let j = 1; j < sides - 1; j++) { const a = at(e, 0)[0], b = at(e, j)[0], c = at(e, j + 1)[0]; if (e) this.tri(a, b, c, col); else this.tri(a, c, b, col); }
    return this;
  }
  /** A rope that hangs. */
  rope(a: P3, b: P3, sag: number, r: number, col: Ink, seg = 5, sides = 3) { const l: P3[] = []; for (let i = 0; i <= seg; i++) { const k = i / seg, q = lp(a, b, k); q[1] -= sag * 4 * k * (1 - k); l.push(q); } return this.tube(l, r, sides, col); }
  /** Turned on a lathe round Y: list of [radius, height]. */
  lathe(x: number, y: number, z: number, prof: [number, number][], sides: number, col: Ink) { this.grid(sides, prof.length - 1, (i, j) => { const t = (i / sides) * 6.28318; return [x + Math.cos(t) * prof[j][0], y + prof[j][1], z + Math.sin(t) * prof[j][0]]; }, col, true); return this; }
  /** A lamp in a cage; returns where the flame is. */
  lantern(p: P3, s: number, metal: Ink, glass: Ink): P3 { const [x, y, z] = p; this.lathe(x, y - 0.42 * s, z, [[0.02, 0], [0.17 * s, 0.02 * s], [0.17 * s, 0.07 * s], [0.11 * s, 0.1 * s]], 6, metal); this.lathe(x, y - 0.32 * s, z, [[0.1 * s, 0], [0.14 * s, 0.1 * s], [0.09 * s, 0.24 * s]], 6, glass); this.lathe(x, y - 0.08 * s, z, [[0.17 * s, 0], [0.1 * s, 0.08 * s], [0.03 * s, 0.12 * s], [0.03 * s, 0.2 * s]], 6, metal); return [x, y - 0.2 * s, z]; }
  geometry(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.computeBoundingSphere(); g.computeBoundingBox(); this.p = []; this.n = []; this.c = []; return g; }
}

/** Work that can be put down and picked up: yields often, and the frame is handed back whenever it has run long. */
export type Steps<T = void> = Generator<void, T, void>;
export async function drive<T>(ctx: { breathe(): Promise<void> }, g: Steps<T>): Promise<T> { for (;;) { const r = g.next(); if (r.done) return r.value; await ctx.breathe(); } }
export function flush<T>(g: Steps<T>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
