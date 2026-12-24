/** Tools for the Kelp Nave: a small mesh builder whose surfaces know what they are made of, and the materials that read it. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, Matrix4, MeshLambertMaterial, Quaternion, Vector3, type ColorRepresentation, type Material } from 'three';
import { clamp, noise3, type V3 } from '../../../src/core';
import { height } from '../layout';
import { wet, type WetOpts } from '../sea';

/** What a surface is made of. Drawn in the shader, so stones and planks cost no triangles. */
export const K = { plain: 0, masonry: 1, wood: 2, scale: 3, thatch: 4, paving: 5, plaster: 6, cloth: 7 } as const;
export type Tint = ColorRepresentation | ((p: Vector3, n: Vector3, c: Color) => void);
const A = new Vector3(), Bv = new Vector3(), Cv = new Vector3(), Nn = new Vector3(), Pp = new Vector3(), col = new Color();

/** Collects triangles with position, normal, colour, and `tk` (surface metres u, v, and kind). */
export class Build {
  P: number[] = []; N: number[] = []; C: number[] = []; T: number[] = []; I: number[] = []; m = new Matrix4(); private st: Matrix4[] = [];
  push(x = 0, y = 0, z = 0, ry = 0, s: number | V3 = 1, rx = 0, rz = 0) { this.st.push(this.m.clone()); const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), rx)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rz)); this.m.multiply(new Matrix4().compose(new Vector3(x, y, z), q, Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s))); return this; }
  pop() { this.m = this.st.pop()!; return this; }
  get tris() { return this.I.length / 3; }
  vert(p: Vector3, n: Vector3, c: Tint, u: number, v: number, k: number) {
    Pp.copy(p).applyMatrix4(this.m); Nn.copy(n).transformDirection(this.m); this.P.push(Pp.x, Pp.y, Pp.z); this.N.push(Nn.x, Nn.y, Nn.z);
    if (typeof c === 'function') c(Pp, Nn, col); else col.set(c); this.C.push(col.r, col.g, col.b); this.T.push(u, v, k); return this.P.length / 3 - 1;
  }
  /** Four corners in order round the edge. `out` is a hint for which way it faces. */
  quad(a: V3, b: V3, c: V3, d: V3, tint: Tint, kind: number = 0, out?: V3, uv?: [number, number, number, number]) {
    A.set(...a); Bv.set(...b).sub(A); Cv.set(...d).sub(A); let n = new Vector3().crossVectors(Bv, Cv); if (n.lengthSq() < 1e-12) { Bv.set(...c).sub(A); n.crossVectors(Bv, Cv); } n.normalize(); let flip = false; if (out && n.x * out[0] + n.y * out[1] + n.z * out[2] < 0) { n.negate(); flip = true; }
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), [u0, v0, u1, v1] = uv ?? [0, 0, w, h], v = new Vector3();
    const i = this.vert(v.set(...a), n, tint, u0, v0, kind), j = this.vert(v.set(...b), n, tint, u1, v0, kind), k = this.vert(v.set(...c), n, tint, u1, v1, kind), l = this.vert(v.set(...d), n, tint, u0, v1, kind); if (flip) this.I.push(i, k, j, i, l, k); else this.I.push(i, j, k, i, k, l);
  }
  /** A hewn block: tapers to the top by `tp`, corners nudged by `rough`. Grain runs along its longest side. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, tint: Tint, kind: number = 0, o: { ry?: number; rx?: number; rz?: number; tp?: number; rough?: number; open?: boolean } = {}) {
    this.push(x, y, z, o.ry ?? 0, 1, o.rx ?? 0, o.rz ?? 0); const t = o.tp ?? 1, r = o.rough ?? 0, j = (a: number, b: number, c: number, s: number) => r * noise3(a * 3.1 + x * 1.7 + 9, b * 2.3 + y * 1.3, c * 3.7 + z * 1.9, s), p = (sx: number, sy: number, sz: number): V3 => { const k = sy > 0 ? t : 1; return [sx * w * 0.5 * k + j(sx, sy, sz, 1), sy * h * 0.5 + j(sx, sy, sz, 2), sz * d * 0.5 * k + j(sx, sy, sz, 3)]; };
    const f = (a: V3, b: V3, c: V3, e: V3, n: V3, W: number, H: number) => { const s = (x + y + z) * 0.37; this.quad(a, b, c, e, tint, kind, n); if (W < H && (kind === K.wood)) for (let i = this.T.length - 12; i < this.T.length; i += 3) { const u = this.T[i]; this.T[i] = this.T[i + 1]; this.T[i + 1] = u; } for (let i = this.T.length - 12; i < this.T.length; i += 3) { this.T[i] += s; if (kind !== K.masonry) this.T[i + 1] += s * 3; } };
    f(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), [0, 0, 1], w, h); f(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), [0, 0, -1], w, h); f(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), [1, 0, 0], d, h); f(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), [-1, 0, 0], d, h); f(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), [0, 1, 0], w, d); if (!o.open) f(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), [0, -1, 0], w, d); this.pop();
  }
  /** A sheet of points. Normals are worked out; `out` (a point the sheet should face away from, or a direction) settles which side is front. */
  grid(nu: number, nv: number, f: (u: number, v: number) => V3, tint: Tint, kind: number = 0, o: { su?: number; sv?: number; from?: V3; dir?: V3; skip?: (i: number, j: number) => boolean; uv0?: [number, number] } = {}) {
    const W = nu + 1, pts: Vector3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(new Vector3(...f(i / nu, j / nv)));
    const ns = pts.map(() => new Vector3()), e1 = new Vector3(), e2 = new Vector3(); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, q = [a, a + 1, a + W + 1, a + W]; e1.subVectors(pts[q[2]], pts[q[0]]); e2.subVectors(pts[q[3]], pts[q[1]]); const n = new Vector3().crossVectors(e1, e2); for (const k of q) ns[k].add(n); }
    // Close the seam of anything that wraps round.
    for (let j = 0; j <= nv; j++) { const a = j * W, b = a + nu; if (pts[a].distanceToSquared(pts[b]) < 1e-6) { ns[a].add(ns[b]); ns[b].copy(ns[a]); } }
    let s = 0; if (o.from || o.dir) for (let k = 0; k < pts.length; k += Math.max(1, Math.floor(pts.length / 23))) s += o.dir ? ns[k].dot(e1.set(...o.dir)) : ns[k].dot(e1.copy(pts[k]).sub(e2.set(...o.from!))); const sg = s < 0 ? -1 : 1, base = this.P.length / 3, len = (a: number, b: number) => pts[a].distanceTo(pts[b]);
    const lu = o.su ?? Math.max(0.01, Array.from({ length: nu }, (_, i) => len(Math.floor(nv / 2) * W + i, Math.floor(nv / 2) * W + i + 1)).reduce((a, b) => a + b, 0)), lv = o.sv ?? Math.max(0.01, Array.from({ length: nv }, (_, j) => len(j * W, (j + 1) * W)).reduce((a, b) => a + b, 0)), [u0, v0] = o.uv0 ?? [0, 0];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i; this.vert(pts[k], ns[k].normalize().multiplyScalar(sg), tint, u0 + (i / nu) * lu, v0 + (j / nv) * lv, kind); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (o.skip?.(i, j)) continue; const a = base + j * W + i, b = a + 1, c = a + W + 1, d = a + W; if (sg > 0) this.I.push(a, b, c, a, c, d); else this.I.push(a, c, b, a, d, c); }
  }
  /** A round limb along points, radius from r(t). */
  tube(path: V3[], r: (t: number) => number, sides: number, tint: Tint, kind: number = 0, cap = false) {
    const V = path.map((p) => new Vector3(...p)), n = V.length - 1, fr: [Vector3, Vector3][] = []; let ref = new Vector3(0.13, 0.2, 1).normalize(); for (let i = 0; i <= n; i++) { const t = V[Math.min(n, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize(); if (Math.abs(t.dot(ref)) > 0.96) ref = Math.abs(t.x) < 0.8 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1); const a = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(); ref = a; fr.push([a, new Vector3().crossVectors(t, a)]); }
    let len = 0; for (let i = 0; i < n; i++) len += V[i].distanceTo(V[i + 1]); const R0 = r(0.5), base = this.P.length / 3, p = new Vector3(), nn = new Vector3();
    for (let i = 0; i <= n; i++) for (let k = 0; k <= sides; k++) { const a = (k / sides) * Math.PI * 2, q = r(i / n); nn.copy(fr[i][0]).multiplyScalar(Math.cos(a)).addScaledVector(fr[i][1], Math.sin(a)); this.vert(p.copy(V[i]).addScaledVector(nn, q), nn, tint, (i / n) * len, (k / sides) * R0 * 6.28, kind); }
    for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b = a + 1, c = a + sides + 2, d = a + sides + 1; this.I.push(a, b, c, a, c, d); }
    if (cap) for (const e of [0, n]) { const t = V[e].clone().sub(V[e ? n - 1 : 1]).normalize(), c = this.vert(V[e], t, tint, 0, 0, kind); const s0 = this.P.length / 3; for (let k = 0; k <= sides; k++) { const a = (k / sides) * Math.PI * 2; nn.copy(fr[e][0]).multiplyScalar(Math.cos(a)).addScaledVector(fr[e][1], Math.sin(a)); this.vert(p.copy(V[e]).addScaledVector(nn, r(e / n)), t, tint, Math.cos(a) * r(e / n), Math.sin(a) * r(e / n), kind); } for (let k = 0; k < sides; k++) if (e) this.I.push(c, s0 + k, s0 + k + 1); else this.I.push(c, s0 + k + 1, s0 + k); }
  }
  /** Turned on a lathe: [radius, height] from the bottom up. */
  lathe(x: number, y: number, z: number, prof: [number, number][], sides: number, tint: Tint, kind: number = 0) { const n = prof.length - 1; let mid = 0; prof.forEach((p) => (mid += p[1] / (n + 1))); const inner = prof[n][0] < 0.02 || prof[0][1] <= prof[n][1]; void inner; this.grid(sides, n, (u, v) => { const a = u * Math.PI * 2, p = prof[Math.round(v * n)]; return [x + Math.sin(a) * p[0], y + p[1], z + Math.cos(a) * p[0]]; }, tint, kind, { from: [x, y + mid, z] }); }
  /** Take in any other geometry. */
  add(g: BufferGeometry, kind = 0, tint?: Tint) { const b = this.P.length / 3, P = g.getAttribute('position'), N = g.getAttribute('normal'), Q = g.getAttribute('color'), p = new Vector3(), n = new Vector3(), c = new Color(); for (let i = 0; i < P.count; i++) { if (!tint && Q) c.fromBufferAttribute(Q as BufferAttribute, i); this.vert(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i), tint ?? (Q ? c.getHex() : '#ffffff'), p.x + p.z, p.y, kind); if (!tint && Q) { const k = this.C.length - 3; this.C[k] = c.r; this.C[k + 1] = c.g; this.C[k + 2] = c.b; } } if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.I.push(b + i); g.dispose(); }
  geo(tk = true): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 3)); if (tk) g.setAttribute('tk', new BufferAttribute(new Float32Array(this.T), 3)); g.setIndex(this.P.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.I), 1) : new BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); return g; }
}

// ---------------------------------------------------------------- walls
/** A line on the ground plan, measured in metres. n is the outward side. */
export interface Plan { L: number; closed: boolean; at(s: number): { x: number; z: number; nx: number; nz: number } }
/** Rectangle with round corners. s = 0 in the middle of the +Z face, running towards +X. */
export function rrect(a: number, b: number, r: number): Plan & { face: { front: number; right: number; back: number; left: number } } {
  const q = (Math.PI / 2) * r, A2 = a - r, B2 = b - r, L = 4 * A2 + 4 * B2 + 4 * q, seg: [number, (t: number) => [number, number, number, number]][] = [[A2, (t) => [t, b, 0, 1]], [q, (t) => { const k = t / r; return [A2 + Math.sin(k) * r, B2 + Math.cos(k) * r, Math.sin(k), Math.cos(k)]; }], [2 * B2, (t) => [a, B2 - t, 1, 0]], [q, (t) => { const k = t / r; return [A2 + Math.cos(k) * r, -B2 - Math.sin(k) * r, Math.cos(k), -Math.sin(k)]; }], [2 * A2, (t) => [A2 - t, -b, 0, -1]], [q, (t) => { const k = t / r; return [-A2 - Math.sin(k) * r, -B2 - Math.cos(k) * r, -Math.sin(k), -Math.cos(k)]; }], [2 * B2, (t) => [-a, -B2 + t, -1, 0]], [q, (t) => { const k = t / r; return [-A2 - Math.cos(k) * r, B2 + Math.sin(k) * r, -Math.cos(k), Math.sin(k)]; }], [A2, (t) => [-A2 + t, b, 0, 1]]];
  return { L, closed: true, face: { front: 0, right: A2 + q + B2, back: L / 2, left: L - A2 - q - B2 }, at(s) { s = ((s % L) + L) % L; for (const [l, f] of seg) { if (s <= l + 1e-6) { const [x, z, nx, nz] = f(s); return { x, z, nx, nz }; } s -= l; } return { x: 0, z: b, nx: 0, nz: 1 }; } };
}
/** Straight from p to q; the left side when walking is the outside. */
export const line = (x0: number, z0: number, x1: number, z1: number): Plan => { const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L; return { L, closed: false, at: (s) => ({ x: x0 + dx * s, z: z0 + dz * s, nx: dz, nz: -dx }) }; };
export interface Hole { s: number; w: number; y0: number; y1: number; rise?: number; frame?: number; frameTint?: Tint; glass?: 'lit' | 'none' }
/** The bell curve of every arch in Vespertide. k runs -1..1 across the opening. */
export const bellArch = (k: number) => { const s = Math.min(1, Math.abs(k)); return 0.5 * Math.sqrt(Math.max(0, 1 - s * s * s)) + 0.5 * (0.5 + 0.5 * Math.cos(Math.PI * s)); };
export const holeTop = (h: Hole, s: number) => h.y1 + (h.rise ?? 0) * bellArch((s - h.s) / (h.w / 2));
export interface WallOpts { plan: Plan; from?: number; to?: number; base: number | ((s: number) => number); top: number | ((s: number) => number); t: number; holes?: Hole[]; kind?: number; tint: Tint; inTint?: Tint; inKind?: number; step?: number; rows?: number; arch?: number; /** outward swell at height y above base */ swell?: (y: number, s: number) => number; noFrames?: boolean; /** where the mouldings go, if not with the wall */ trim?: Build; cap?: boolean }
export function wall(b: Build, o: WallOpts) {
  flips.length = 0; const from = o.from ?? 0, to = o.to ?? o.plan.L, holes = o.holes ?? [], num = (f: number | ((s: number) => number), s: number) => (typeof f === 'number' ? f : f(s)), kind = o.kind ?? K.masonry, S: number[] = [], n = Math.max(1, Math.ceil((to - from) / (o.step ?? 1.6))), arch = o.arch ?? 8, L = o.plan.L;
  for (let i = 0; i <= n; i++) S.push(from + ((to - from) * i) / n); const hs: Hole[] = []; for (const h of holes) for (const k of o.plan.closed ? [-L, 0, L] : [0]) { const g = { ...h, s: h.s + k }; if (g.s + g.w / 2 > from && g.s - g.w / 2 < to) { hs.push(g); for (let i = 0; i <= arch; i++) { const s = g.s - g.w / 2 + (g.w * i) / arch; if (s > from && s < to) S.push(s); } } }
  S.sort((a, c) => a - c); const U = S.filter((s, i) => !i || s - S[i - 1] > 1e-3), sw = o.swell ?? (() => 0), pt = (s: number, y: number, inner: boolean): V3 => { const p = o.plan.at(s), k = inner ? -o.t : sw(y - num(o.base, s), s); return [p.x + p.nx * k, y, p.z + p.nz * k]; }, rows = o.rows ?? 1;
  const face = (s0: number, s1: number, a0: number, a1: number, c0: number, c1: number, inner: boolean) => { const p = o.plan.at((s0 + s1) / 2), g = inner ? -1 : 1, R = inner ? 1 : rows; for (let r = 0; r < R; r++) { const f = r / R, e = (r + 1) / R, y00 = a0 + (c0 - a0) * f, y10 = a1 + (c1 - a1) * f, y01 = a0 + (c0 - a0) * e, y11 = a1 + (c1 - a1) * e, i0 = b.P.length / 3, N0 = o.plan.at(s0), N1 = o.plan.at(s1), v = new Vector3(), nn = new Vector3(), tint = inner ? o.inTint ?? o.tint : o.tint, kd = inner ? o.inKind ?? kind : kind; void p; b.vert(v.set(...pt(s0, y00, inner)), nn.set(N0.nx * g, 0, N0.nz * g), tint, s0, y00, kd); b.vert(v.set(...pt(s1, y10, inner)), nn.set(N1.nx * g, 0, N1.nz * g), tint, s1, y10, kd); b.vert(v.set(...pt(s1, y11, inner)), nn.set(N1.nx * g, 0, N1.nz * g), tint, s1, y11, kd); b.vert(v.set(...pt(s0, y01, inner)), nn.set(N0.nx * g, 0, N0.nz * g), tint, s0, y01, kd); if (inner) b.I.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2); else b.I.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); } };
  // Winding: for a plan whose outside is on the left, s runs so that (s, up) faces outward. Settle it once.
  const q0 = o.plan.at((from + to) / 2 - 0.01), q1 = o.plan.at((from + to) / 2 + 0.01), flip = (q1.x - q0.x) * -q0.nz + (q1.z - q0.z) * q0.nx > 0, i00 = b.I.length;
  for (let i = 0; i < U.length - 1; i++) {
    const s0 = U[i], s1 = U[i + 1], mid = (s0 + s1) / 2, cut = hs.filter((h) => Math.abs(mid - h.s) < h.w / 2).sort((a, c) => a.y0 - c.y0); let a0 = num(o.base, s0), a1 = num(o.base, s1); const t0 = num(o.top, s0), t1 = num(o.top, s1);
    const solid = (c0: number, c1: number) => { if (c0 - a0 < 0.01 && c1 - a1 < 0.01) return; for (const inn of [false, true]) face(s0, s1, a0, a1, Math.max(a0, c0), Math.max(a1, c1), inn); };
    for (const h of cut) { if (h.y0 > a0 + 0.01) { solid(h.y0, h.y0); quadFix(b, pt(s0, h.y0, false), pt(s1, h.y0, false), pt(s1, h.y0, true), pt(s0, h.y0, true), o.tint, kind, [0, 1, 0]); } a0 = Math.min(t0, holeTop(h, s0)); a1 = Math.min(t1, holeTop(h, s1)); if (a0 < t0 || a1 < t1) quadFix(b, pt(s0, a0, false), pt(s1, a1, false), pt(s1, a1, true), pt(s0, a0, true), o.tint, kind, [0, -1, 0]); }
    solid(t0, t1); if (o.cap !== false) quadFix(b, pt(s0, t0, false), pt(s1, t1, false), pt(s1, t1, true), pt(s0, t0, true), o.tint, kind, [0, 1, 0]);
  }
  if (flip) reFlip(b, i00);
  const jamb = (s: number, y0: number, y1: number, dir: number) => { const p = o.plan.at(s - 0.02), q = o.plan.at(s + 0.02); quadFix(b, pt(s, y0, false), pt(s, y0, true), pt(s, y1, true), pt(s, y1, false), o.tint, kind, [(q.x - p.x) * dir, 0, (q.z - p.z) * dir]); };
  for (const h of hs) { const l = h.s - h.w / 2, r = h.s + h.w / 2, y0 = Math.max(h.y0, num(o.base, h.s)); if (l > from) jamb(l, y0, h.y1, 1); if (r < to) jamb(r, y0, h.y1, -1); if (!o.noFrames && h.frame) frame(o.trim ?? b, o.plan, h, h.frame, h.frameTint ?? o.tint, sw, num(o.base, h.s)); }
  if (!o.plan.closed || to - from < L - 0.01) for (const [s, d] of [[from, -1], [to, 1]]) jamb(s, num(o.base, s), num(o.top, s), d);
}
const flips: [Build, number, number][] = [];
function quadFix(b: Build, a: V3, c: V3, d: V3, e: V3, t: Tint, k: number, out: V3) { const i = b.I.length; b.quad(a, c, d, e, t, k, out); flips.push([b, i, b.I.length]); }
function reFlip(b: Build, from: number) { const keep = new Set<number>(); for (const [x, i, j] of flips) if (x === b && i >= from) for (let k = i; k < j; k++) keep.add(k); for (let i = from; i < b.I.length; i += 3) if (!keep.has(i)) { const t = b.I[i + 1]; b.I[i + 1] = b.I[i + 2]; b.I[i + 2] = t; } flips.length = 0; }
/** A raised stone moulding round an opening, wide `w`, with a sill. */
function frame(b: Build, plan: Plan, h: Hole, w: number, tint: Tint, sw: (y: number, s: number) => number, base: number) {
  const l = h.s - h.w / 2, r = h.s + h.w / 2, pts: [number, number, number, number][] = [[l, Math.max(h.y0, base), -1, 0], [l, h.y1, -1, 0.1]], n = h.rise ? 10 : 1; for (let i = 0; i <= n; i++) { const s = l + (h.w * i) / n, e = 0.02, y = holeTop(h, s), dy = (holeTop(h, Math.min(r, s + e)) - holeTop(h, Math.max(l, s - e))) / (2 * e), q = Math.hypot(1, dy); if (h.rise) pts.push([s, y, -dy / q, 1 / q]); else pts.push([s, y, i ? 0.7 : -0.7, 0.7]); } pts.push([r, h.y1, 1, 0.1], [r, Math.max(h.y0, base), 1, 0]);
  const P = (s: number, y: number, k: number): V3 => { const p = plan.at(s), q = k + sw(y - base, s); return [p.x + p.nx * q, y, p.z + p.nz * q]; }, d = w * 0.5; for (let i = 0; i < pts.length - 1; i++) { const [s0, y0, a0, c0] = pts[i], [s1, y1, a1, c1] = pts[i + 1]; if (Math.hypot(s1 - s0, y1 - y0) < 0.01) continue; const N = plan.at((s0 + s1) / 2), I0 = P(s0, y0, d), I1 = P(s1, y1, d), O0 = P(s0 + a0 * w, y0 + c0 * w, d * 0.7), O1 = P(s1 + a1 * w, y1 + c1 * w, d * 0.7), B0 = P(s0 + a0 * w, y0 + c0 * w, -0.02), B1 = P(s1 + a1 * w, y1 + c1 * w, -0.02), C0 = P(s0, y0, -0.1), C1 = P(s1, y1, -0.1), o: V3 = [N.nx, 0, N.nz]; b.quad(I0, I1, O1, O0, tint, 0, o); const t = plan.at(h.s + 0.1), z = plan.at(h.s - 0.1), sx = (t.x - z.x) * 5, sz = (t.z - z.z) * 5, a = (a0 + a1) / 2, c = (c0 + c1) / 2; b.quad(O0, O1, B1, B0, tint, 0, [sx * a, c, sz * a]); b.quad(I0, I1, C1, C0, tint, 0, [-sx * a, -c, -sz * a]); }
  if (h.y0 > base + 0.2) { const p = plan.at(h.s), k = sw(h.y0 - base, h.s) + d * 0.4; b.box(p.x + p.nx * k, h.y0 - w * 0.35, p.z + p.nz * k, h.w + w * 2.4, w * 0.8, d * 2.6, tint, 0, { ry: Math.atan2(p.nx, p.nz), tp: 0.96 }); }
}

// ---------------------------------------------------------------- materials
const TK_FRAG = /* glsl */ `
varying vec3 vTk;
float kh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + vec2(1, 1)), f.x), f.y); }
float vtBump;
vec3 kSurf(vec3 c, vec3 tk, out float H){
  vec2 q = tk.xy; float k = floor(tk.z + .5); vec2 w = fwidth(q); float fade = clamp(1.4 - 3.5 * max(w.x, w.y), 0., 1.); float g = kn(q * 1.7) * .6 + kn(q * 6.3) * .4; H = g * .02; vec3 r = c * (.8 + .4 * g);
  if (k == 1.) { float row = floor(q.y / .46); float len = .75 + .5 * kh(vec2(row, 3.)); vec2 b = vec2(q.x / len + kh(vec2(row, 7.)) * 3., q.y / .46); vec2 f = fract(b); float id = kh(floor(b)); vec2 e = min(f, 1. - f) * vec2(len, .46); float m = smoothstep(.0, .05, min(e.x, e.y) + (g - .5) * .03); H = m * .035 + g * .02; r = mix(r * .5, r * (.8 + .36 * id) * mix(vec3(1.), vec3(1.06, .98, .86), kh(floor(b) + 9.)), mix(.85, m, fade)); }
  else if (k == 2.) { float b = q.y / .24; float id = kh(vec2(floor(b), 2.)); float e = min(fract(b), 1. - fract(b)) * .24; float gr = kn(vec2(q.x * .9 + id * 20., q.y * 26.)); float m = smoothstep(0., .02, e); H = m * .02 + gr * .006; r = c * mix(.92, (.68 + .3 * id + .35 * gr) * mix(.45, 1., m), max(fade, .15)); }
  else if (k == 3.) { float row = floor(q.y / .4); vec2 b = vec2(q.x / .42 + .5 * mod(row, 2.), q.y / .4); vec2 f = fract(b); float id = kh(floor(b)); float lip = f.y - .32 * (1. - pow(abs(f.x * 2. - 1.), 2.2)) ; float s = step(0., lip + .0); vec2 f2 = f; if (lip < 0.) { id = kh(floor(b) + vec2(0., -1.)); } float edge = smoothstep(0., .14, abs(lip)); H = (s > .5 ? .05 * (1. - f.y) + .02 : .02 - .05 * f.y) ; float gap = smoothstep(.0, .07, min(f.x, 1. - f.x) + step(lip, 0.)); r = r * mix(.95, (.68 + .5 * id) * (.45 + .55 * edge) * (.7 + .3 * gap), max(fade, .1)); r = mix(r, r * vec3(1.15, 1.02, .8), step(.86, id)); }
  else if (k == 4.) { float c2 = fract(q.y / 1.05 + .12 * kn(q * vec2(1.5, .3))); float st = kn(vec2(q.x * 22., q.y * 1.7)) * .6 + kn(vec2(q.x * 47., q.y * 3.1)) * .4; H = c2 * .06 + st * .05; r = c * (.55 + .4 * st + .3 * g) * mix(.62, 1.08, smoothstep(0., .4, c2)); }
  else if (k == 5.) { vec2 p = q / .62, ip = floor(p), fp = fract(p); float d1 = 9., d2 = 9.; float id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 h = vec2(kh(ip + o), kh(ip + o + 17.)) * .8 + .1; float d = length(o + h - fp); if (d < d1) { d2 = d1; d1 = d; id = kh(ip + o + 5.); } else d2 = min(d2, d); } float m = smoothstep(.02, .16, d2 - d1); H = m * .05 + g * .01; r = r * mix(.95, (.7 + .5 * id) * mix(.45, 1., m), max(fade, .1)); }
  else if (k == 6.) { float a = kn(q * .55 + 3.), b = kn(q * vec2(2.4, .5) + 9.); H = g * .025; r = c * (.86 + .24 * g) * mix(1., .72, smoothstep(.55, .8, b) * .6); r = mix(r, vec3(.42, .36, .28) * (.8 + .5 * g), smoothstep(.78, .92, a + .12 * g) * .45); }
  else if (k == 7.) { float a = sin(q.x * 9. + kn(q * 1.3) * 5.); H = a * .02; r = c * (.86 + .14 * a); }
  vtBump = fade; return r;
}`;
/** wet(), plus the `tk` attribute carried to the shader. */
export function wetK<M extends Material>(m: M, o: WetOpts, surf: boolean, bump: boolean, key: string, uni?: { decl: string; uniforms: Record<string, { value: unknown }>; /** light both sides by the normal as given */ noFlip?: boolean }): M {
  wet(m, o); const inner = (m as unknown as { _ltFn: (s: { vertexShader: string; fragmentShader: string; uniforms: object }, r: unknown) => void })._ltFn;
  m.onBeforeCompile = function (s, r) {
    inner.call(m, s as never, r); if (uni) Object.assign(s.uniforms, uni.uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 tk; varying vec3 vTk; ${uni?.decl ?? ''}`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvTk = tk;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${TK_FRAG}`);
    if (uni?.noFlip) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif');
    if (surf) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat kH; diffuseColor.rgb = kSurf(diffuseColor.rgb, vTk, kH);');
    if (surf && bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 dH = vec2(dFdx(kH), dFdy(kH)) * vtBump; vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection; vec3 gr = sign(det) * (dH.x * R1 + dH.y * R2); vec3 nn = abs(det) * normal - gr; if (dot(nn, nn) > 1e-14) normal = normalize(mix(normal, normalize(nn), .85)); }`);
  };
  m.customProgramCacheKey = () => `vtk|${key}|${surf}|${bump}`; return m;
}
export const surfaceMaterial = (high: boolean, both = true) => wetK(new MeshLambertMaterial({ vertexColors: true, side: both ? DoubleSide : FrontSide }), {}, true, high, 'surf');

// ---------------------------------------------------------------- ground as it is drawn, not as it is defined
/** Height of the terrain mesh (its cells are straight between samples), so thin things can lie on it. */
export const groundY = (cell: number) => { const memo = new Map<number, number>(), H = (i: number, j: number) => { const k = (i + 4000) * 10000 + j + 4000; let v = memo.get(k); if (v === undefined) memo.set(k, (v = height(i * cell, j * cell))); return v; }; return (x: number, z: number) => { const a = x / cell, b = z / cell, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j; const p = H(i, j), q = H(i + 1, j), r = H(i, j + 1), s = H(i + 1, j + 1); return p * (1 - f) * (1 - g) + q * f * (1 - g) + r * (1 - f) * g + s * f * g; }; };
export const v3 = (x: number, y: number, z: number): V3 => [x, y, z];
export { clamp };
