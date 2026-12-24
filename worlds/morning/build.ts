/** A small mesh builder: flat painted faces with a "kind" that the sleeping material reads. Everything in Morning is made with it. */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3, type ColorRepresentation } from 'three';
export type P3 = [number, number, number];
/** What a face is, to the material. */
export const K = { plain: 0, window: 1, eye: 2, rail: 3, glow: 4, body: 5, dial: 6 } as const;
const v = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), nn = new Vector3(), cc = new Color();
export class Builder {
  P: number[] = []; N: number[] = []; C: number[] = []; KS: number[] = []; I: number[] = [];
  m: Matrix4 | null = null; kind = 0; seed = 0; private r = 1; private g = 1; private b = 1; private stack: (Matrix4 | null)[] = [];
  col(c: ColorRepresentation, k = 1) { cc.set(c); this.r = cc.r * k; this.g = cc.g * k; this.b = cc.b * k; return this; }
  k(kind: number, seed = 0) { this.kind = kind; this.seed = seed; return this; }
  push(m: Matrix4) { this.stack.push(this.m); this.m = this.m ? this.m.clone().multiply(m) : m.clone(); return this; }
  pop() { this.m = this.stack.pop() ?? null; return this; }
  move(x: number, y: number, z: number, ry = 0) { const m = new Matrix4().makeRotationY(ry); m.setPosition(x, y, z); return this.push(m); }
  get tris() { return this.I.length / 3; }
  private vert(p: ArrayLike<number>, n: Vector3, shade = 1) { v.set(p[0], p[1], p[2]); if (this.m) v.applyMatrix4(this.m); this.P.push(v.x, v.y, v.z); this.N.push(n.x, n.y, n.z); this.C.push(this.r * shade, this.g * shade, this.b * shade); this.KS.push(this.kind, this.seed); return this.P.length / 3 - 1; }
  /** a b c d anticlockwise seen from outside. low: how much darker the first two corners are. */
  quad(a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>, d: ArrayLike<number>, low = 1) {
    e1.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); e2.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]); nn.crossVectors(e1, e2); if (nn.lengthSq() < 1e-12) return this; nn.normalize(); if (this.m) nn.transformDirection(this.m);
    const i = this.vert(a, nn, low); this.vert(b, nn, low); this.vert(c, nn); this.vert(d, nn); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  tri(a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>) { e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e2.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); nn.crossVectors(e1, e2); if (nn.lengthSq() < 1e-12) return this; nn.normalize(); if (this.m) nn.transformDirection(this.m); const i = this.vert(a, nn); this.vert(b, nn); this.vert(c, nn); this.I.push(i, i + 1, i + 2); return this; }
  /** Box by centre-bottom and size, with bevelled top edges and optional taper. Sides darken towards the foot. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, bevel = 0, taper = 1, under = false) {
    const a = sx / 2, b = sz / 2, T = taper, B = Math.min(bevel, sy * 0.45, a * 0.8 * T, b * 0.8 * T), y1 = y + sy - B, y2 = y + sy, at = a * T, bt = b * T, q = (px: number, py: number, pz: number): P3 => [x + px, py, z + pz];
    const lo = [q(-a, y, b), q(a, y, b), q(a, y, -b), q(-a, y, -b)], hi = [q(-at, y1, bt), q(at, y1, bt), q(at, y1, -bt), q(-at, y1, -bt)], s = 0.82;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(lo[i], lo[j], hi[j], hi[i], s); }
    let top = hi; if (B > 0) { const c = at - B, d = bt - B; top = [q(-c, y2, d), q(c, y2, d), q(c, y2, -d), q(-c, y2, -d)]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(hi[i], hi[j], top[j], top[i]); } }
    this.quad(top[0], top[1], top[2], top[3]); if (under) this.quad(lo[3], lo[2], lo[1], lo[0]); return this;
  }
  /** Square bar from a to b, w across and h along `up`. */
  bar(a: ArrayLike<number>, b: ArrayLike<number>, w: number, h: number, up: P3 = [0, 1, 0], caps = true) {
    const t = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (t.lengthSq() < 1e-9) return this; t.normalize(); const u = new Vector3(...up); if (Math.abs(u.dot(t)) > 0.98) u.set(1, 0, 0.01); const s = new Vector3().crossVectors(t, u).normalize(); u.crossVectors(s, t).normalize(); s.multiplyScalar(w / 2); u.multiplyScalar(h / 2);
    const c = (p: ArrayLike<number>, i: number, j: number): P3 => [p[0] + s.x * i + u.x * j, p[1] + s.y * i + u.y * j, p[2] + s.z * i + u.z * j], A = [c(a, -1, -1), c(a, 1, -1), c(a, 1, 1), c(a, -1, 1)], D = [c(b, -1, -1), c(b, 1, -1), c(b, 1, 1), c(b, -1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], D[j], D[i]); } if (caps) { this.quad(A[3], A[2], A[1], A[0]); this.quad(D[0], D[1], D[2], D[3]); } return this;
  }
  /** Ribbon of cross-section (across, up) along frames given as matrices. Closed outline, listed anticlockwise seen from ahead. */
  sweep(outline: [number, number][], frames: Matrix4[], closed = true) {
    const rows = frames.map((f) => outline.map(([x, y]) => { v.set(x, y, 0).applyMatrix4(f); return [v.x, v.y, v.z] as P3; })), n = outline.length;
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < (closed ? n : n - 1); j++) { const k = (j + 1) % n; this.quad(rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]); } return this;
  }
  /** Turned on a wheel: [radius, height] from the bottom up, smooth round, about the Y axis at x y z. */
  lathe(prof: [number, number][], x: number, y: number, z: number, seg = 16, a0 = 0, a1 = Math.PI * 2) {
    for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], ny = r0 - r1, nr = y1 - y0, l = Math.hypot(ny, nr) || 1, base = this.P.length / 3;
      for (let s = 0; s <= seg; s++) { const a = a0 + ((a1 - a0) * s) / seg, c = Math.cos(a), d = Math.sin(a); nn.set((c * nr) / l, ny / l, (d * nr) / l); if (this.m) nn.transformDirection(this.m); this.vert([x + c * r0, y + y0, z + d * r0], nn); this.vert([x + c * r1, y + y1, z + d * r1], nn); }
      for (let s = 0; s < seg; s++) { const p = base + s * 2; this.I.push(p, p + 1, p + 3, p, p + 3, p + 2); } } return this;
  }
  /** Round pipe through points. */
  pipe(pts: ArrayLike<number>[], r: number, seg = 6) {
    let prev: number | null = null; const u = new Vector3(0, 1, 0), t = new Vector3(), s = new Vector3();
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); if (Math.abs(t.dot(u)) > 0.95) u.set(t.y, t.z, t.x); s.crossVectors(t, u).normalize(); u.crossVectors(s, t).normalize();
      const base = this.P.length / 3; for (let k = 0; k <= seg; k++) { const q = (k / seg) * Math.PI * 2, c = Math.cos(q), d = Math.sin(q), n = new Vector3(s.x * c + u.x * d, s.y * c + u.y * d, s.z * c + u.z * d), o: P3 = [p[0] + n.x * r, p[1] + n.y * r, p[2] + n.z * r]; if (this.m) n.transformDirection(this.m); this.vert(o, n); }
      if (prev !== null) for (let k = 0; k < seg; k++) { const A = prev + k, B = base + k; this.I.push(A, A + 1, B + 1, A, B + 1, B); } prev = base; }); return this;
  }
  /** Flat disc facing +Z (or its matrix's), smooth edge. */
  disc(x: number, y: number, z: number, r: number, seg = 16, back = false) { const c: P3 = [x, y, z]; for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28318, b = ((i + 1) / seg) * 6.28318, p: P3 = [x + Math.cos(a) * r, y + Math.sin(a) * r, z], q: P3 = [x + Math.cos(b) * r, y + Math.sin(b) * r, z]; if (back) this.tri(c, q, p); else this.tri(c, p, q); } return this; }
  /** Straight flight of steps from a (foot) to b (head), `w` wide, with stringers. Give the collider builder a ramp for it. */
  stairs(a: P3, b: P3, w: number, solid?: Builder, rise = 0.19) {
    const n = Math.max(2, Math.round((b[1] - a[1]) / rise)), dx = (b[0] - a[0]) / n, dz = (b[2] - a[2]) / n, h = (b[1] - a[1]) / n, l = Math.hypot(dx, dz), sx = (-dz / l) * w * 0.5, sz = (dx / l) * w * 0.5;
    for (let i = 0; i < n; i++) { const x = a[0] + dx * i, z = a[2] + dz * i, y = a[1] + h * i, y2 = y + h, x2 = x + dx, z2 = z + dz; this.quad([x - sx, y, z - sz], [x + sx, y, z + sz], [x + sx, y2, z + sz], [x - sx, y2, z - sz], 0.6); this.quad([x - sx, y2, z - sz], [x + sx, y2, z + sz], [x2 + sx, y2, z2 + sz], [x2 - sx, y2, z2 - sz]); }
    for (const k of [-1, 1]) { this.bar([a[0] + sx * k, a[1] - 0.1, a[2] + sz * k], [b[0] + sx * k, b[1] - 0.1, b[2] + sz * k], 0.14, 0.5); this.bar([a[0] + sx * k, a[1] + 1.05, a[2] + sz * k], [b[0] + sx * k, b[1] + 1.05, b[2] + sz * k], 0.07, 0.07); for (let i = 0; i <= n; i += 5) { const p: P3 = [a[0] + dx * i + sx * k, a[1] + h * i, a[2] + dz * i + sz * k]; this.bar(p, [p[0], p[1] + 1.05, p[2]], 0.05, 0.05, [0, 0, 1], false); } }
    this.quad([a[0] + sx, a[1] - 0.3, a[2] + sz], [a[0] - sx, a[1] - 0.3, a[2] - sz], [b[0] - sx, b[1] - 0.3, b[2] - sz], [b[0] + sx, b[1] - 0.3, b[2] + sz]); solid?.ramp(a, b, w); return this;
  }
  /** A sloping solid slab, top surface from a to b. */
  ramp(a: P3, b: P3, w: number, thick = 0.25) { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), sx = (-(b[2] - a[2]) / l) * w * 0.5, sz = ((b[0] - a[0]) / l) * w * 0.5, q = (p: P3, k: number, d: number): P3 => [p[0] + sx * k, p[1] - d, p[2] + sz * k]; this.quad(q(a, -1, 0), q(a, 1, 0), q(b, 1, 0), q(b, -1, 0)); this.quad(q(a, 1, thick), q(a, -1, thick), q(b, -1, thick), q(b, 1, thick)); this.quad(q(a, 1, thick), q(b, 1, thick), q(b, 1, 0), q(a, 1, 0)); this.quad(q(b, -1, thick), q(a, -1, thick), q(a, -1, 0), q(b, -1, 0)); return this; }
  /** Handrail with posts along points. */
  rail(pts: P3[], h = 1.05, every = 2.4, t = 0.06) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / every)); this.bar([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], t * 1.5, t); this.bar([a[0], a[1] + h * 0.55, a[2]], [b[0], b[1] + h * 0.55, b[2]], t * 0.6, t * 0.6, [0, 1, 0], false); for (let k = 0; k <= n; k++) { const f = k / n, p: P3 = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; this.bar(p, [p[0], p[1] + h, p[2]], t, t, [0, 0, 1], false); } } return this; }
  /** Thin solid fence for the collider builder. */
  fence(a: P3, b: P3, h = 1.1) { return this.bar([a[0], a[1] + h / 2, a[2]], [b[0], b[1] + h / 2, b[2]], 0.12, h); }
  geo(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 3)); g.setAttribute('kind', new BufferAttribute(new Float32Array(this.KS), 2)); g.setIndex(this.P.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.I), 1) : new BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); this.P = []; this.N = []; this.C = []; this.KS = []; this.I = []; return g; }
}
