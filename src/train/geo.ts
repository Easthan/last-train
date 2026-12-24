/**
 * The train's workshop: everything aboard is written into one buffer per carriage, each vertex carrying its own
 * colour, material and motion, so a whole furnished room is a single draw call.
 */
import { BufferAttribute, BufferGeometry, Color, Euler, LatheGeometry, Matrix4, Quaternion, ShapeUtils, SphereGeometry, TorusGeometry, TubeGeometry, CylinderGeometry, CatmullRomCurve3, Vector2, Vector3 } from 'three';
import type { P3 } from './layout';

/** Surface patterns, drawn in the shader from car-local position (see material.ts). */
export const PAT = { none: 0, woodZ: 1, woodY: 2, woodX: 3, velvet: 4, carpet: 5, leather: 6, brass: 7, lacquer: 8, paper: 9, tile: 10, leaf: 11, cloth: 12, marble: 13, books: 14, sky: 15, tin: 16, iron: 17, soil: 18, water: 19, dial: 20 } as const;
export type Pat = keyof typeof PAT;
/** How a vertex moves: see the `moved()` function in material.ts. */
export const ANIM = { none: 0, wheel: 1, rod: 2, hang: 3, drape: 4, spinZ: 5, door: 6, leaf: 7, spinY: 8, needle: 9, spinX: 10, joint: 11, piston: 12 } as const;
export type Anim = keyof typeof ANIM;
export interface Style { c: string; r?: number; m?: number; p?: Pat; g?: number }
export const st = (c: string, r = 0.8, m = 0, p: Pat = 'none', g = 0): Style => ({ c, r, m, p, g });

const _v = new Vector3(), _n = new Vector3(), _c = new Color();
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | P3 = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s));

/** Sizes, in metres, at which small pieces drop out with distance. */
export const CUTS = [0, 0.03, 0.06, 0.1, 0.16, 0.25, 0.4];
export class Geo {
  private P: number[] = []; private N: number[] = []; private C: number[] = []; private S: number[] = []; private A: number[] = []; private I: number[] = [];
  private stack: Matrix4[] = [new Matrix4()]; private an: [number, number, number, number] = [0, 0, 0, 0];
  /** Boxes for walking into, in car-local space: [min, max]. */
  readonly solids: { min: P3; max: P3 }[] = [];
  /** Slanted boards at foot level that turn a walker aside instead of stopping them: [x0, z0, x1, z1]. */
  readonly guides: [number, number, number, number][] = [];
  /** 1 on a PC, lower on a phone: scales how finely round things are cut. */
  constructor(readonly detail: number) {}
  get triangles() { return this.I.length / 3; }
  seg(n: number, min = 4) { return Math.max(min, Math.round(n * this.detail)); }
  /** Do something in a moved frame. */
  in(m: Matrix4, fn: () => void) { this.stack.push(new Matrix4().multiplyMatrices(this.top, m)); fn(); this.stack.pop(); }
  get top() { return this.stack[this.stack.length - 1]; }
  /** Everything made inside fn moves this way, about a pivot given in the current frame. */
  moving(a: Anim, pivot: P3, fn: () => void) { const old = this.an, p = new Vector3(...pivot); if (a !== 'door' && a !== 'joint') p.applyMatrix4(this.top); this.an = [p.x, p.y, p.z, ANIM[a]]; fn(); this.an = old; }
  vert(p: Vector3, n: Vector3, s: Style, raw = false) {
    const m = this.top; if (!raw) { p = _v.copy(p).applyMatrix4(m); n = _n.copy(n).transformDirection(m); }
    this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); _c.set(s.c).convertLinearToSRGB(); this.C.push(_c.r, _c.g, _c.b); this.S.push(s.r ?? 0.8, s.m ?? 0, PAT[s.p ?? 'none'] / 255, Math.min(1, (s.g ?? 0) / 4)); if (this.an[3] === ANIM.joint) this.A.push(Math.max(0, Math.min(1, p.z - 10)), 0, 0, ANIM.joint); else this.A.push(...this.an); return this.P.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { this.I.push(a, b, c); }
  /** Add any three.js geometry. */
  add(g: BufferGeometry, m: Matrix4 | null, s: Style) {
    const run = () => { const P = g.getAttribute('position'), N = g.getAttribute('normal'), a = new Vector3(), b = new Vector3(), base = this.P.length / 3, flip = this.top.determinant() < 0; for (let i = 0; i < P.count; i++) this.vert(a.fromBufferAttribute(P, i), b.fromBufferAttribute(N, i), s); const ix = g.index, n = ix ? ix.count : P.count; for (let i = 0; i < n; i += 3) { const q = [0, 1, 2].map((k) => base + (ix ? ix.getX(i + k) : i + k)); if (flip) this.I.push(q[0], q[2], q[1]); else this.I.push(q[0], q[1], q[2]); } };
    if (m) this.in(m, run); else run(); g.dispose();
  }
  /** A box with softly rounded edges: 24 corners whose shading bends round the bevel. Centre at x,y,z. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, s: Style, bevel = 0.012, ry = 0, rx = 0, rz = 0) {
    const run = () => {
      const H = [w / 2, h / 2, d / 2], mid = w + h + d - Math.max(w, h, d) - Math.min(w, h, d), plain = this.detail < 0.8 && (mid < 0.09 || Math.max(w, h, d) < 0.24), b = plain ? 0 : Math.min(bevel, H[0] * 0.95, H[1] * 0.95, H[2] * 0.95), id: number[][] = []; const p = new Vector3(), n = new Vector3(), flip = this.top.determinant() < 0; const T = (a: number, q: number, c: number) => { if (flip) this.I.push(a, c, q); else this.I.push(a, q, c); };
      for (let k = 0; k < 8; k++) { const sg = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]; id.push([0, 1, 2].map((ax) => { const q = [0, 1, 2].map((j) => sg[j] * (j === ax ? H[j] : H[j] - b)); p.set(q[0], q[1], q[2]); n.set(ax === 0 ? sg[0] : 0, ax === 1 ? sg[1] : 0, ax === 2 ? sg[2] : 0); return this.vert(p, n, s); })); }
      const quad = (a: number, q: number, c: number, e: number, out: boolean) => { if (out) { T(a, q, c); T(a, c, e); } else { T(a, c, q); T(a, e, c); } };
      for (let ax = 0; ax < 3; ax++) { const u = 1 << ((ax + 1) % 3), v = 1 << ((ax + 2) % 3), w1 = 1 << ax; for (const sd of [0, 1]) { const o = sd * w1; quad(id[o][ax], id[o + u][ax], id[o + u + v][ax], id[o + v][ax], sd === 1); } } if (plain) return;
      for (let ax = 0; ax < 3; ax++) { const w1 = 1 << ax, a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; for (const i of [0, 1]) for (const j of [0, 1]) { const o = i * (1 << a1) + j * (1 << a2); quad(id[o][a1], id[o][a2], id[o + w1][a2], id[o + w1][a1], (i ^ j) === 1 ? true : false); } }
      for (let k = 0; k < 8; k++) { const odd = ((k & 1) + ((k >> 1) & 1) + ((k >> 2) & 1)) % 2; if (odd) T(id[k][0], id[k][1], id[k][2]); else T(id[k][0], id[k][2], id[k][1]); }
    };
    if (x || y || z || ry || rx || rz) this.in(M(x, y, z, rx, ry, rz), run); else run();
  }
  /** A box you also bump into. */
  hard(w: number, h: number, d: number, x: number, y: number, z: number, s: Style, bevel = 0.012) { this.box(w, h, d, x, y, z, s, bevel); this.solid(w, h, d, x, y, z); }
  solid(w: number, h: number, d: number, x: number, y: number, z: number) { const a = new Vector3(), lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9); for (let k = 0; k < 8; k++) { a.set(x + (k & 1 ? w : -w) / 2, y + (k & 2 ? h : -h) / 2, z + (k & 4 ? d : -d) / 2).applyMatrix4(this.top); lo.min(a); hi.max(a); } this.solids.push({ min: lo.toArray(), max: hi.toArray() }); }
  /** A plump cushion. */
  cushion(w: number, h: number, d: number, x: number, y: number, z: number, s: Style, o: { sq?: number; rx?: number; ry?: number; rz?: number } = {}) { const a = this.seg(14, 8), b = this.seg(9, 6), g = new SphereGeometry(1, a, b), P = g.getAttribute('position'), N = g.getAttribute('normal'), e = o.sq ?? 0.42, f = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k; for (let i = 0; i < P.count; i++) { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i); P.setXYZ(i, f(X, e) * w / 2, f(Y, 0.62) * h / 2, f(Z, e) * d / 2); _n.set(f(X, 1.3) / w, f(Y, 0.9) / h * 0.7, f(Z, 1.3) / d).normalize(); N.setXYZ(i, _n.x, _n.y, _n.z); } this.add(g, M(x, y, z, o.rx, o.ry, o.rz), s); }
  /** Turned on a lathe: pairs of [radius, height]. */
  lathe(pts: [number, number][], x: number, y: number, z: number, s: Style, seg = 14, rx = 0, rz = 0, ry = 0) { this.add(new LatheGeometry(pts.map(([r, h]) => new Vector2(Math.max(1e-4, r), h)), this.seg(seg, 5)), M(x, y, z, rx, ry, rz), s); }
  cyl(r1: number, r2: number, h: number, x: number, y: number, z: number, s: Style, seg = 12, rx = 0, rz = 0) { this.add(new CylinderGeometry(r1, r2, h, this.seg(seg, 5)), M(x, y, z, rx, 0, rz), s); }
  ball(r: number, x: number, y: number, z: number, s: Style, sc: number | P3 = 1, seg = 12) { this.add(new SphereGeometry(r, this.seg(seg, 6), this.seg(seg * 0.7, 4)), M(x, y, z, 0, 0, 0, sc), s); }
  ring(R: number, r: number, x: number, y: number, z: number, s: Style, rx = 0, ry = 0, seg = 28, arc = Math.PI * 2) { this.add(new TorusGeometry(R, r, this.seg(7, 4), this.seg(seg, 8), arc), M(x, y, z, rx, ry), s); }
  /** A round bar bent through points. */
  tube(pts: P3[], r: number, s: Style, seg = 0, round = 6) { if (this.detail < 0.8) { if (r < 0.011) round = 3; seg = Math.round((seg || pts.length * 4) * 0.8); } if (pts.length === 2) { const a = new Vector3(...pts[0]), b = new Vector3(...pts[1]), l = a.distanceTo(b), g = new CylinderGeometry(r, r, l, this.seg(round, r < 0.011 ? 3 : 4), 1), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()); this.add(g, new Matrix4().compose(a.add(b).multiplyScalar(0.5), q, new Vector3(1, 1, 1)), s); return; } this.add(new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'centripetal'), this.seg(seg || pts.length * 4, this.detail < 0.8 ? pts.length : pts.length * 2), r, this.seg(round, r < 0.011 ? 3 : 4)), null, s); }
  /** A flat patch with holes, laid out in 2D and mapped into place. */
  flat(contour: [number, number][], holes: [number, number][][], map: (u: number, v: number) => P3, n: P3, s: Style) {
    const c = contour.map((p) => new Vector2(...p)), hs = holes.map((h) => h.map((p) => new Vector2(...p))); if (!ShapeUtils.isClockWise(c)) { /* fine */ } else c.reverse(); for (const h of hs) if (!ShapeUtils.isClockWise(h)) h.reverse();
    const f = ShapeUtils.triangulateShape(c, hs), all = [...c, ...hs.flat()], N = new Vector3(...n), q = new Vector3(), ids = all.map((p) => this.vert(q.set(...map(p.x, p.y)), N, s)); const e = [0, 1, 2].map((k) => new Vector3(...map(all[f[0][k]].x, all[f[0][k]].y))), good = e[1].sub(e[0]).cross(e[2].sub(e[0])).dot(N) > 0; for (const [a, b, d] of f) if (good) this.I.push(ids[a], ids[b], ids[d]); else this.I.push(ids[a], ids[d], ids[b]);
  }
  /** Moulding round a loop. profile: [out from the loop, up from the surface]. map(u, v, up) places it. */
  mould(loop: [number, number][], profile: [number, number][], map: (u: number, v: number, up: number) => P3, s: Style, closed = true) {
    if (this.detail < 0.8 && loop.length > 8) { let turn = 0; const L = loop; loop = L.filter((p, i) => { if (!closed && (i === 0 || i === L.length - 1)) return true; const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length], x1 = p[0] - a[0], y1 = p[1] - a[1], x2 = b[0] - p[0], y2 = b[1] - p[1]; const t = Math.abs(Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2)); turn += t; if (turn < 0.24 && Math.hypot(x2, y2) < 0.3 && Math.hypot(x1, y1) < 0.3) return false; turn = 0; return true; }); }
    const n = loop.length, nor: [number, number][] = loop.map((_, i) => { const a = loop[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = loop[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], p = loop[i]; let x1 = p[0] - a[0], y1 = p[1] - a[1], x2 = b[0] - p[0], y2 = b[1] - p[1]; const l1 = Math.hypot(x1, y1) || 1, l2 = Math.hypot(x2, y2) || 1; x1 /= l1; y1 /= l1; x2 /= l2; y2 /= l2; if (!closed && i === 0) { x1 = x2; y1 = y2; } if (!closed && i === n - 1) { x2 = x1; y2 = y1; } const nx = y1 + y2, ny = -(x1 + x2), d = Math.max(0.5, (nx * nx + ny * ny) / 2); return [nx / d, ny / d]; });
    const area = loop.reduce((t, p, i) => { const q = loop[(i + 1) % n]; return t + p[0] * q[1] - q[0] * p[1]; }, 0), dir = area > 0 || !closed ? 1 : -1; const grid: Vector3[][] = loop.map((p, i) => profile.map(([o, u]) => new Vector3(...map(p[0] + nor[i][0] * o * dir, p[1] + nor[i][1] * o * dir, u))));
    this.grid(grid, s, closed, false);
  }
  /** A surface through rows of points; flat-shaded across rows of the profile unless smooth. */
  grid(g: Vector3[][], s: Style, wrap = false, smooth = true, flip = false) {
    const R = g.length, C = g[0].length, last = wrap ? R : R - 1, a = new Vector3(), b = new Vector3(), n = new Vector3();
    if (smooth) { const ids = g.map((row, i) => row.map((p, j) => { a.copy(g[wrap ? (i + 1) % R : Math.min(R - 1, i + 1)][j]).sub(g[wrap ? (i + R - 1) % R : Math.max(0, i - 1)][j]); b.copy(row[Math.min(C - 1, j + 1)]).sub(row[Math.max(0, j - 1)]); n.crossVectors(a, b).normalize(); if (flip) n.negate(); return this.vert(p, n, s); })); for (let i = 0; i < last; i++) for (let j = 0; j < C - 1; j++) this.quad(ids[i][j], ids[(i + 1) % R][j], ids[(i + 1) % R][j + 1], ids[i][j + 1], flip); return; }
    for (let j = 0; j < C - 1; j++) { const ids: [number, number][] = []; for (let i = 0; i < R; i++) { const p = g[i][j], q = g[i][j + 1]; a.copy(g[wrap ? (i + 1) % R : Math.min(R - 1, i + 1)][j]).sub(g[wrap ? (i + R - 1) % R : Math.max(0, i - 1)][j]); b.copy(q).sub(p); n.crossVectors(a, b).normalize(); if (flip) n.negate(); ids.push([this.vert(p, n, s), this.vert(q, n, s)]); } for (let i = 0; i < last; i++) { const k = (i + 1) % R; this.quad(ids[i][0], ids[k][0], ids[k][1], ids[i][1], flip); } }
  }
  private quad(a: number, b: number, c: number, d: number, flip = false) { if (flip) this.I.push(a, c, b, a, d, c); else this.I.push(a, b, c, a, c, d); }
  /** Sweep a profile [x, y] along z from z0 to z1 (wall mouldings, rails, gutters). */
  run(profile: [number, number][], z0: number, z1: number, s: Style, smooth = false, flip = false) { const rows = [z0, z1].map((z) => profile.map(([x, y]) => new Vector3(x, y, z))); this.grid(rows, s, false, smooth, flip); }
  /** Order separate pieces from largest to smallest, so a far carriage can leave out what is too small to see: see `trim`. */
  private bySize(): number[] {
    const up = Int32Array.from({ length: this.P.length / 3 }, (_, i) => i), find = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, I = this.I, P = this.P;
    for (let i = 0; i < I.length; i += 3) { const a = find(I[i]); up[find(I[i + 1])] = a; up[find(I[i + 2])] = a; }
    const lo = new Float32Array(P.length).fill(1e9), hi = new Float32Array(P.length).fill(-1e9); for (let v = 0; v < up.length; v++) { const r = find(v) * 3; for (let k = 0; k < 3; k++) { const x = P[v * 3 + k]; if (x < lo[r + k]) lo[r + k] = x; if (x > hi[r + k]) hi[r + k] = x; } }
    const size = (r: number) => Math.hypot(hi[r * 3] - lo[r * 3], hi[r * 3 + 1] - lo[r * 3 + 1], hi[r * 3 + 2] - lo[r * 3 + 2]), T = Array.from({ length: I.length / 3 }, (_, t) => ({ t, s: size(find(I[t * 3])) })).sort((a, b) => b.s - a.s || a.t - b.t), out: number[] = []; this.cuts = CUTS.map(() => 0); for (const { t, s } of T) { out.push(I[t * 3], I[t * 3 + 1], I[t * 3 + 2]); for (let k = 0; k < CUTS.length; k++) if (s >= CUTS[k]) this.cuts[k] = out.length; } return out;
  }
  /** How many indices belong to pieces at least CUTS[k] metres across. */ cuts: number[] = [];
  build(): BufferGeometry {
    this.I = this.bySize();
    const g = new BufferGeometry(), u8 = (a: number[]) => Uint8Array.from(a, (v) => Math.max(0, Math.min(255, Math.round(v * 255)))); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.N, (v) => Math.round(v * 127)), 3, true)); g.setAttribute('color', new BufferAttribute(u8(this.C), 3, true)); g.setAttribute('aMat', new BufferAttribute(u8(this.S), 4, true)); g.setAttribute('aAnim', new BufferAttribute(new Float32Array(this.A), 4)); g.setIndex(new BufferAttribute(this.P.length / 3 > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.userData.cuts = this.cuts; return g;
  }
  /** Raw triangles, for the light volume. */
  each(fn: (a: Vector3, b: Vector3, c: Vector3, rgb: [number, number, number], pat: number, anim: number) => void, from = 0) { const a = new Vector3(), b = new Vector3(), c = new Vector3(), P = this.P; for (let i = from; i < this.I.length; i += 3) { const [x, y, z] = [this.I[i], this.I[i + 1], this.I[i + 2]]; a.set(P[x * 3], P[x * 3 + 1], P[x * 3 + 2]); b.set(P[y * 3], P[y * 3 + 1], P[y * 3 + 2]); c.set(P[z * 3], P[z * 3 + 1], P[z * 3 + 2]); fn(a, b, c, [this.C[x * 3], this.C[x * 3 + 1], this.C[x * 3 + 2]], Math.round(this.S[x * 4 + 2] * 255), this.A[x * 4 + 3]); } }
  mark() { return this.I.length; }
}
