/** Small modelling tools for Vesper and the Organ. Everything is written straight into one bag per draw call. */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, Vector3, type ColorRepresentation, type Material } from 'three';
import { fbm3, noise3 } from '../../../src/core';
export type P3 = [number, number, number];
export type Tone = ColorRepresentation | ((p: Vector3, n: Vector3, c: Color) => void);
const _p = new Vector3(), _n = new Vector3(), _c = new Color();
/** Collects painted geometry; closes into one mesh without the cost of welding. */
export class Bag {
  P: number[] = []; N: number[] = []; C: number[] = []; I: number[] = [];
  get tris() { return this.I.length / 3; }
  add(g: BufferGeometry, tone: Tone, m?: Matrix4, warp?: (p: Vector3, n: Vector3) => void): this {
    if (!g.getAttribute('normal')) g.computeVertexNormals(); const A = g.getAttribute('position'), B = g.getAttribute('normal'), o = this.P.length / 3; if (typeof tone !== 'function') _c.set(tone);
    for (let i = 0; i < A.count; i++) { _p.fromBufferAttribute(A, i); _n.fromBufferAttribute(B, i); if (m) { _p.applyMatrix4(m); _n.transformDirection(m); } if (warp) warp(_p, _n); if (typeof tone === 'function') tone(_p, _n, _c); this.P.push(_p.x, _p.y, _p.z); this.N.push(_n.x, _n.y, _n.z); this.C.push(_c.r, _c.g, _c.b); }
    if (g.index) { const X = g.index; for (let i = 0; i < X.count; i++) this.I.push(X.getX(i) + o); } else for (let i = 0; i < A.count; i++) this.I.push(i + o);
    g.dispose(); return this;
  }
  /** A tapered tube through points. r may vary along (0..1). */
  tube(pts: Vector3[], r: number | ((t: number, a: number) => number), sides: number, tone: Tone, o: { closed?: boolean; cap?: boolean; up?: Vector3; turn?: number } = {}): this {
    const n = pts.length, k = this.P.length / 3, T = new Vector3(), U = (o.up ?? new Vector3(0.13, 1, 0.21)).clone().normalize(), S = new Vector3(), V = new Vector3(), f = typeof r === 'function' ? r : () => r;
    for (let i = 0; i < n; i++) {
      const a = pts[o.closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; T.subVectors(b, a).normalize(); S.crossVectors(T, U); if (S.lengthSq() < 1e-4) S.set(1, 0, 0).cross(T); S.normalize(); V.crossVectors(S, T).normalize(); if (!o.up) U.copy(V);
      for (let j = 0; j < sides; j++) { const w = (j / sides) * Math.PI * 2 + (o.turn ?? 0), c = Math.cos(w), s = Math.sin(w), q = f(i / (n - 1), w); _n.set(0, 0, 0).addScaledVector(S, c).addScaledVector(V, s); _p.copy(pts[i]).addScaledVector(_n, q); this.v(_p, _n, tone); }
    }
    const m = o.closed ? n : n - 1; for (let i = 0; i < m; i++) for (let j = 0; j < sides; j++) { const a = k + i * sides + j, b = k + i * sides + ((j + 1) % sides), c = k + ((i + 1) % n) * sides + j, d = k + ((i + 1) % n) * sides + ((j + 1) % sides); this.I.push(a, d, b, a, c, d); }
    if (o.cap !== false && !o.closed) for (let j = 1; j < sides - 1; j++) { this.I.push(k, k + j, k + j + 1); const e = k + (n - 1) * sides; this.I.push(e, e + j + 1, e + j); } return this;
  }
  v(p: Vector3, n: Vector3, tone: Tone) { if (typeof tone === 'function') tone(p, n, _c); else _c.set(tone); this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.C.push(_c.r, _c.g, _c.b); return this.P.length / 3 - 1; }
  /** Round or square bar between two points. */
  bar(a: P3, b: P3, r0: number, r1: number, sides: number, tone: Tone, turn = 0): this { return this.tube([new Vector3(...a), new Vector3(...b)], (t) => (t < 0.5 ? r0 : r1), sides, tone, { turn }); }
  /** A beam: rectangular, w across and h up, slightly chamfered. */
  beam(a: P3, b: P3, w: number, h: number, tone: Tone, up: P3 = [0, 1, 0]): this {
    const A = new Vector3(...a), B = new Vector3(...b), T = new Vector3().subVectors(B, A).normalize(), S = new Vector3().crossVectors(T, new Vector3(...up)).normalize(), V = new Vector3().crossVectors(S, T), k = this.P.length / 3, ch = Math.min(w, h) * 0.16, L: [number, number][] = [[w / 2, -h / 2 + ch], [w / 2, h / 2 - ch], [w / 2 - ch, h / 2], [-w / 2 + ch, h / 2], [-w / 2, h / 2 - ch], [-w / 2, -h / 2 + ch], [-w / 2 + ch, -h / 2], [w / 2 - ch, -h / 2]];
    for (const e of [A, B]) for (const [x, y] of L) { _n.set(0, 0, 0).addScaledVector(S, x / w).addScaledVector(V, y / h).normalize(); _p.copy(e).addScaledVector(S, x).addScaledVector(V, y); this.v(_p, _n, tone); }
    for (let j = 0; j < 8; j++) { const p = k + j, q = k + ((j + 1) % 8); this.I.push(p, q + 8, q, p, p + 8, q + 8); } for (let j = 1; j < 7; j++) this.I.push(k, k + j, k + j + 1, k + 8, k + 9 + j, k + 8 + j); return this;
  }
  /** Four corners, counter-clockwise from the front. */
  quad(a: P3, b: P3, c: P3, d: P3, tone: Tone): this { const n = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize(), k = this.P.length / 3; for (const q of [a, b, c, d]) this.v(_p.set(...q), _n.copy(n), tone); this.I.push(k, k + 1, k + 2, k, k + 2, k + 3); return this; }
  geometry(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 3)); g.setIndex(this.P.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.I), 1) : new BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); this.P = this.N = this.C = []; return g; }
  mesh(m: Material, name: string): Mesh { const x = new Mesh(this.geometry(), m); x.name = name; x.receiveShadow = true; return x; }
}
/** One basalt (or any) column: rings of n corners from bottom to top, a chamfered crown, optionally hollow. Flat shaded. */
export function column(b: Bag, at: (y: number, out: Vector3) => Vector3, n: number, rings: { y: number; r: number; turn?: number }[], tone: Tone, hollow = 0, ax: Vector3 = X, az: Vector3 = Z) {
  const k = b.P.length / 3, c = new Vector3(), q = new Vector3(), m = new Vector3(); const put = (y: number, r: number, turn: number) => { at(y, c); for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2 + turn; m.set(0, 0, 0).addScaledVector(ax, Math.cos(a)).addScaledVector(az, Math.sin(a)); q.copy(c).addScaledVector(m, r); b.v(q, m, tone); } };
  for (const g of rings) put(g.y, g.r, g.turn ?? 0); const last = rings[rings.length - 1]; let count = rings.length; if (hollow) { put(last.y, last.r * 0.72, last.turn ?? 0); put(last.y - hollow, last.r * 0.6, last.turn ?? 0); count += 2; }
  for (let i = 0; i < count - 1; i++) for (let j = 0; j < n; j++) { const p = k + i * n + j, p2 = k + i * n + ((j + 1) % n); b.I.push(p, p + n, p2 + n, p, p2 + n, p2); } const e = k + (count - 1) * n; for (let j = 1; j < n - 1; j++) b.I.push(e, e + j + 1, e + j);
}
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
/** Hand-mixed colour: base, and a second worked in by noise. */
export const mix = (a: string, b: string, scale: number, amount = 1, seed = 1, hi = 0.35): Tone => { const A = new Color(a), B = new Color(b); return (p, n, c) => { const v = fbm3(p.x * scale, p.y * scale, p.z * scale, 3, seed), t = Math.min(1, Math.max(0, (v + 0.15) / (hi + 0.15))); c.copy(A).lerp(B, t * amount).multiplyScalar(0.92 + 0.16 * noise3(p.x * 3.1, p.y * 3.1, p.z * 3.1, 7)); void n; }; };
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const polar = (a: number, r: number, y: number): P3 => [Math.sin(a) * r, y, Math.cos(a) * r];
