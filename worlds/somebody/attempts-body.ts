/** Bodies, as the machines remember them: faces sculpted from a surface function, hands, ears. All painted geometry for merge(). */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Matrix4, Vector3 } from 'three';
import { clamp, smooth, type Rng } from '../../src/core';
import { isFine, plates as rawPlates, tube, type PlateOpts } from './kit';
import { PAL } from './layout';

/** Panels with a paler grout than the machines' own: these are china people. */
export function plates(f: Parameters<typeof rawPlates>[0], o: PlateOpts & { /** Keep every side and the back: for skins seen from inside. */ full?: boolean }, r: Rng): BufferGeometry {
  const g = rawPlates(f, { edge: '#a98791', gap: 0.036, ...o }, r); if (o.full || !isFine()) return g;
  // A panel is 12 triangles: face, four sides, back. One side to each seam is all anybody can see.
  const keep = [0, 1, 2, 3, 6, 7], h = new BufferGeometry(); for (const n of ['position', 'normal', 'color']) { const a = g.getAttribute(n).array as Float32Array, c = a.length / 108, b = new Float32Array(c * 54); for (let i = 0; i < c; i++) keep.forEach((k, j) => b.set(a.subarray(i * 108 + k * 9, i * 108 + k * 9 + 9), i * 54 + j * 9)); h.setAttribute(n, new BufferAttribute(b, 3)); } g.dispose(); return h;
}
/** merge() without the vertex welding: panels share nothing anyway, and this never holds up a frame. */
export function quick(list: BufferGeometry[]): BufferGeometry {
  let n = 0; for (const g of list) n += g.index ? g.index.count : g.getAttribute('position').count; const out = new BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const b = new Float32Array(n * 3); let o = 0; for (const g of list) { if (!g.getAttribute(k)) { if (k === 'normal') g.computeVertexNormals(); else if (k === 'color') { b.fill(1, o, o + (g.index ? g.index.count : g.getAttribute('position').count) * 3); o += (g.index ? g.index.count : g.getAttribute('position').count) * 3; continue; } } const a = g.getAttribute(k).array, ix = g.index?.array; if (ix) for (let i = 0; i < ix.length; i++) { const j = ix[i] * 3; b[o++] = a[j]; b[o++] = a[j + 1]; b[o++] = a[j + 2]; } else { b.set(a as Float32Array, o); o += a.length; } } out.setAttribute(k, new BufferAttribute(b, 3)); } list.forEach((g) => g.dispose()); return out;
}
export type Surf = (u: number, v: number, out: Vector3) => void;
type V = [number, number, number];
export interface Eye { a: number; b: number; s: number }
export interface FaceOpts {
  /** Half sizes: ear to ear, chin to crown, front to back. */
  w: number; h: number; d: number;
  /** Closed eyes, by longitude and latitude in radians (0, 0 is the bridge of the nose side of the middle), and size. */
  eyes: Eye[]; nose?: number; mouth?: { b: number; w: number; smile: number }; brow?: number; jaw?: number;
  /** How far lids bulge from their sockets; 0 leaves the sockets hollow. */
  lid?: number;
}
const g2 = (x: number, y: number) => Math.exp(-(x * x + y * y));
/** A head whose front is +Z and crown +Y. `at(lon, lat)` is any point of its skin, `f` the same for plates(). */
export function face(o: FaceOpts) {
  const nose = o.nose ?? 1, M = o.mouth ?? { b: -0.44, w: 0.34, smile: 0.35 }, lid = o.lid ?? 1, brow = o.brow ?? 1, jaw = o.jaw ?? 1;
  const mouth = (lon: number) => M.b + M.smile * lon * lon * 1.5;
  const at = (lon: number, lat: number, out: Vector3, grow = 0) => {
    const cl = Math.cos(lat), sy = Math.sin(lat), front = smooth(1.75, 1.1, Math.abs(lon)); let k = 1;
    if (front > 0) {
      let e = 0; for (const y of o.eyes) { const dx = (lon - y.a) / (0.24 * y.s), dy = (lat - y.b) / (0.15 * y.s); e += -0.13 * y.s * g2(dx, dy) + 0.115 * y.s * lid * g2(dx * 1.45, (dy + 0.12) * 1.5); }
      const n = smooth(0.3, -0.1, lat) * (1 - smooth(-0.13, -0.25, lat)), nw = 0.075 + 0.05 * n; e += nose * (0.27 * n + 0.03 * smooth(0.5, 0.2, lat) * (1 - smooth(-0.1, -0.2, lat))) * Math.exp(-((lon / nw) ** 2)); e += nose * 0.06 * (g2((lon - 0.12) / 0.06, (lat + 0.15) / 0.05) + g2((lon + 0.12) / 0.06, (lat + 0.15) / 0.05));
      const m = mouth(lon), wx = Math.exp(-((lon / (M.w * 0.85)) ** 4)); e += wx * (0.075 * Math.exp(-(((lat - m - 0.055) / 0.045) ** 2)) + 0.085 * Math.exp(-(((lat - m + 0.065) / 0.055) ** 2)) - 0.035 * Math.exp(-(((lat - m) / 0.022) ** 2)));
      e += 0.09 * g2(lon / 0.3, (lat + 0.85) / 0.17) - 0.03 * g2(lon / 0.4, (lat + 0.66) / 0.07); e += brow * 0.045 * Math.exp(-(((lat - 0.33) / 0.09) ** 2)) * smooth(0.95, 0.5, Math.abs(lon)); e += 0.06 * (g2((lon - 0.62) / 0.24, (lat + 0.13) / 0.2) + g2((lon + 0.62) / 0.24, (lat + 0.13) / 0.2)); k += e * front;
    }
    const low = clamp(-sy), tx = 1 - 0.3 * jaw * Math.pow(low, 1.4), x = Math.sin(lon) * cl, z = Math.cos(lon) * cl; out.set(x * o.w * k * tx, sy * o.h * (1 + (k - 1) * 0.35), z * o.d * k * (z < 0 ? 1.12 : 1 - 0.08 * low)); if (grow) { const l = out.length(); out.multiplyScalar(1 + grow / l); } return out;
  };
  /** Panels are finer at the front, where the likeness is. */
  const lonOf = (u: number) => { const t = u * 2 - 1; return Math.PI * (0.5 * t + 0.5 * t * t * t); }, latOf = (v: number) => { const t = v * 2 - 1; return Math.PI * 0.49 * (0.72 * t + 0.28 * t * t * t); };
  const f: Surf = (u, v, out) => { at(lonOf(u), latOf(v), out); };
  const line = (pts: [number, number][], r: number, color: string, grow = 0.1) => tube(pts.map(([a, b]) => at(a, b, new Vector3(), grow)), r, color, 6, pts.length * 3);
  /** Lashes, brows and the line of the mouth: what makes it read as a face from half a mile away. */
  const lines = (t: number, ink: string, brows: string | null, lashes = true) => {
    const L: BufferGeometry[] = [], K = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1];
    if (lashes) for (const e of o.eyes) { L.push(line(K.map((k) => [e.a + k * 0.2 * e.s, e.b - 0.02 * e.s - 0.075 * e.s * (1 - k * k)]), t, ink, t * 0.4)); for (const k of [-0.85, -0.5, 0.5, 0.85]) L.push(line([[e.a + k * 0.2 * e.s, e.b - 0.02 * e.s - 0.075 * e.s * (1 - k * k)], [e.a + k * 0.235 * e.s, e.b - 0.065 * e.s - 0.08 * e.s * (1 - k * k)]], t * 0.6, ink, t * 0.7)); }
    if (brows) for (const e of o.eyes) L.push(line(K.map((k) => [e.a + k * 0.22 * e.s, e.b + 0.21 * e.s + 0.05 * e.s * (1 - k * k)]), t * 1.7, brows, t));
    L.push(line([-1.05, -0.75, -0.4, 0, 0.4, 0.75, 1.05].map((k) => [k * M.w, mouth(k * M.w) + (Math.abs(k) > 1 ? 0.02 * Math.sign(M.smile) : 0)]), t * 0.8, ink, t * 0.3)); return L;
  };
  /** Lips and eye-paint, cut to shape and laid over the face. `open` leaves a hole for a real eye. */
  const features = (k: number, r: Rng, lips: string, shade: string | null, th: number, open = false): BufferGeometry[] => {
    const o2: BufferGeometry[] = [], N = (n: number) => Math.max(3, Math.round(n * k)), sh = new Color(lips), lo = '#' + sh.clone().offsetHSL(0, 0, 0.05).getHexString(), W = M.w * 1.02;
    const lip = (dir: number, tall: number): Surf => (u, v, out) => { const x = u * 2 - 1, a = x * W, bow = dir > 0 ? 1 - 0.3 * Math.exp(-((x / 0.13) ** 2)) : 1; const q = Math.pow(Math.max(0, 1 - x * x), 0.62) * tall * bow; at(a, mouth(a) + (dir > 0 ? v * q : (v - 1) * q), out, th * (1.7 + 1.8 * Math.sin(Math.PI * v))); };
    o2.push(plates(lip(1, 0.095), { nu: Math.max(8, N(12)), nv: 2, thick: th * 2, lift: th * 0.3, gap: 0.02, wide: 0, colors: [lips] }, r), plates(lip(-1, 0.125), { nu: Math.max(8, N(12)), nv: 2, thick: th * 2, lift: th * 0.3, gap: 0.02, wide: 0, colors: [lo] }, r));
    if (shade) for (const e of o.eyes) { const c = new Color(shade), hi = '#' + c.clone().offsetHSL(0, 0, 0.07).getHexString(); o2.push(plates((u, v, out) => { const t = u * Math.PI * 2, q = open ? 0.62 + 0.5 * v : 1.04 - 0.98 * v; at(e.a + (open ? -1 : -1) * -Math.cos(t) * 0.235 * e.s * q, e.b + (open ? -1 : 1) * Math.sin(t) * (Math.sin(t) * (open ? -1 : 1) > 0 ? 0.165 : 0.1) * e.s * q, out, th * 1.8); }, { nu: Math.max(9, N(12)), nv: open ? 1 : 2, wrap: true, thick: th * 1.4, lift: th * 0.2, gap: 0.02, wide: 0, colors: [shade, hi] }, r)); } return o2;
  };
  /** Enamel make-up: lips, blush, lids over a few base colours. */
  const skin = (base: readonly string[], blush: string) => (u: number, v: number, r: Rng) => {
    const a = lonOf(u), b = latOf(v); if (Math.abs(a) < 1.5) { if (Math.abs(a) < M.w * 0.8 && Math.abs(b - mouth(a)) < 0.05) return '#b5605c'; if (g2((Math.abs(a) - 0.62) / 0.26, (b + 0.17) / 0.17) > 0.35 + r() * 0.3) return blush; }
    return r.pick(base);
  };
  return { at, f, lonOf, latOf, lines, skin, features };
}
/** Tube along points with a squarish section: fingers, palms, hair. radii are [across, thick]. */
export function pad(pts: V[], rad: (number | [number, number])[], side = new Vector3(1, 0, 0), e = 0.62) {
  const radii = rad.map((q) => (Array.isArray(q) ? q : [q, q]));
  const cu = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n = radii.length - 1, p = new Vector3(), d = new Vector3(), x = new Vector3(), y = new Vector3();
  return (u: number, v: number, o: Vector3, grow = 0) => { const w = clamp(v, 0, 1); cu.getPoint(w, p); cu.getTangent(w, d); y.crossVectors(d, side).normalize(); x.crossVectors(y, d).normalize(); const k = Math.min(n - 1e-6, w * n), i = Math.floor(k), q = k - i, f = q * q * (3 - 2 * q), A = radii[i], B = radii[i + 1], a = A[0] + (B[0] - A[0]) * f, b = A[1] + (B[1] - A[1]) * f, t = u * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); o.copy(p).addScaledVector(x, Math.sign(c) * Math.pow(Math.abs(c), e) * (a + grow)).addScaledVector(y, Math.sign(s) * Math.pow(Math.abs(s), e) * (b + grow)); };
}
/** Round limb with panels facing out. */
export const limb = (pts: V[], radii: (number | [number, number])[], side = new Vector3(1, 0, 0)) => pad(pts, radii, side, 1);
/** Unbroken low skin of a surface: stand-in collider, or the dark inside of a limb. */
export function shell(f: Surf, nu: number, nv: number, open?: (p: Vector3) => boolean): BufferGeometry {
  const P: number[] = [], q = [0, 1, 2, 3].map(() => new Vector3()), m = new Vector3(); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { f(i / nu, j / nv, q[0]); f((i + 1) / nu, j / nv, q[1]); f((i + 1) / nu, (j + 1) / nv, q[2]); f(i / nu, (j + 1) / nv, q[3]); if (open) { m.copy(q[0]).add(q[2]).multiplyScalar(0.5); if (open(m)) continue; } for (const k of [0, 1, 2, 0, 2, 3]) P.push(q[k].x, q[k].y, q[k].z); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}
export interface HandOpts { /** Bend of each finger, thumb first, 0 straight to 1 closed. */ curl: [number, number, number, number, number]; spread?: number; thumb?: boolean; mirror?: boolean; plate?: Partial<PlateOpts>; /** 1 near, about 0.4 far. */ k: number; colors: readonly string[]; nail: string }
/** A hand of length L: wrist at -0.32 L, palm round the origin facing +Y, fingers along +Z, thumb on -X. */
export function hand(L: number, o: HandOpts, r: Rng, only?: number): { geos: BufferGeometry[]; surfs: Surf[] } {
  const geos: BufferGeometry[] = [], surfs: Surf[] = [], sx = o.mirror ? -1 : 1, th = L * 0.014 + 0.03, N = (n: number) => Math.max(3, Math.round(n * o.k));
  const add = (s: Surf, nu: number, nv: number, cols = o.colors) => { surfs.push(s); geos.push(plates(s, { nu: Math.max(6, N(nu)), nv: N(nv), wrap: true, thick: th, lift: th * 0.4, colors: cols, gap: 0.045, ...o.plate }, r)); };
  if (only === undefined) add(pad([[0, -0.01 * L, -0.34 * L], [0, 0, -0.2 * L], [0, 0, 0], [0, 0, 0.17 * L], [0, 0, 0.235 * L]], [[0.1 * L, 0.07 * L], [0.15 * L, 0.075 * L], [0.2 * L, 0.07 * L], [0.205 * L, 0.055 * L], [0.17 * L, 0.02 * L]], undefined, 0.45), 18, 11);
  const len = [0.34, 0.4, 0.44, 0.41, 0.32], xs = [-0.19, -0.145, -0.048, 0.05, 0.145];
  for (let i = 0; i < 5; i++) {
    if (only !== undefined ? only !== i : i === 0 && o.thumb === false) continue; const l = len[i] * L, c = o.curl[i], rad = (i ? 0.046 : 0.058) * L, yaw = i ? (i - 2.4) * 0.09 * (o.spread ?? 1) : -0.95 * (o.spread ?? 1), p = new Vector3(xs[i] * L, 0, (i ? 0.21 : -0.08) * L), pts: V[] = [[p.x * sx, p.y, p.z]]; let bend = 0.05; const steps = [0.42, 0.32, 0.26];
    for (const [j, s] of steps.entries()) { bend += c * (j === 0 ? 0.95 : 1.15) * 1.1; const h = Math.cos(bend) * l * s; p.x += Math.sin(yaw) * h; p.z += Math.cos(yaw) * h; p.y += Math.sin(bend) * l * s; pts.push([p.x * sx, p.y, p.z]); }
    const side = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw) * sx), s = pad(pts, [[rad, rad * 0.9], [rad * 1.08, rad], [rad * 0.9, rad * 0.85], [rad * 0.98, rad * 0.85], [rad * 0.45, rad * 0.35]], side, 0.7); add(s, 9, 9);
    // Nail: one long bright plate on the back of the tip.
    const q: Surf = (u, v, out) => { s(0.75 - 0.13 + u * 0.26, 0.76 + v * 0.23, out); }; const a = new Vector3(), b = new Vector3(), mid = new Vector3(); s(0.75, 0.86, a); s(0.25, 0.86, b); mid.copy(a).sub(b).normalize(); const nail: Surf = (u, v, out) => { q(u, v, out); out.addScaledVector(mid, th * 0.7); }; geos.push(plates(nail, { nu: 1, nv: 1, thick: th, lift: th * 0.5, colors: [o.nail], gap: 0.02 }, r));
  } return { geos, surfs };
}
/** An ear, S tall, growing out along +X with its front towards +Z. The hole is at the origin. `gate` leaves the rim open to walk in at the back. */
export function ear(S: number, k: number, r: Rng, cols: readonly string[], gate = false, folds = cols): { geos: BufferGeometry[]; surfs: Surf[] } {
  const geos: BufferGeometry[] = [], surfs: Surf[] = [], th = S * 0.015 + 0.03, N = (n: number) => Math.max(4, Math.round(n * k)), pt = (deg: number, rr: number, x: number): V => { const a = (deg * Math.PI) / 180, up = Math.sin(a), sq = up > 0 ? 1.15 : 1; return [x * S, up * rr * S * sq, Math.cos(a) * rr * S * 0.72]; };
  let inner = false; const add = (s: Surf, nu: number, nv: number) => { surfs.push(s); geos.push(plates(s, { nu: N(nu), nv: N(nv), wrap: true, thick: th, lift: th * 0.4, colors: inner ? folds : cols }, r)); };
  const side = new Vector3(1, 0, 0), arc = (from: number, to: number, rr: (t: number) => number, x: (t: number) => number, n = 9) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return pt(from + (to - from) * t, rr(t), x(t)); });
  const helix = (a: number, b: number) => add(pad(arc(a, b, (t) => 0.5 - 0.06 * t, (t) => 0.02 + 0.2 * Math.sin(Math.PI * Math.min(1, (t * (b - a) + a - 20) / 270))), [[0.05 * S, 0.05 * S], [0.1 * S, 0.055 * S], [0.12 * S, 0.055 * S], [0.1 * S, 0.055 * S], [0.07 * S, 0.06 * S]], side, 0.8), 9, 24);
  if (gate) { helix(20, 155); helix(205, 290); } else helix(20, 290);
  inner = true; add(pad(arc(gate ? 60 : 70, gate ? 150 : 250, () => 0.32, (t) => 0.03 + 0.1 * Math.sin(Math.PI * t), 7), [[0.03 * S, 0.03 * S], [0.06 * S, 0.04 * S], [0.03 * S, 0.03 * S]], side, 0.8), 7, 13); // inner fold
  add(pad(arc(-35, 25, () => 0.3, (t) => 0.03 + 0.07 * Math.sin(Math.PI * t), 4), [[0.03 * S, 0.03 * S], [0.07 * S, 0.05 * S], [0.03 * S, 0.03 * S]], side, 0.8), 7, 6); // the little flap in front
  inner = false; add(pad([[0.02 * S, -0.34 * S, 0.02 * S], [0.06 * S, -0.46 * S, 0.03 * S], [0.05 * S, -0.58 * S, 0.05 * S]], [[0.07 * S, 0.1 * S], [0.08 * S, 0.13 * S], [0.03 * S, 0.05 * S]], side), 9, 6); return { geos, surfs };
}
/** Matrix that puts +Z along `f` (level) at `p`. */
export const facing = (x: number, y: number, z: number, tx: number, tz: number, s = 1) => { const a = Math.atan2(tx - x, tz - z); return new Matrix4().makeRotationY(a).scale(new Vector3(s, s, s)).setPosition(x, y, z); };
export const CREAM = [PAL.cream, PAL.white, PAL.cream, '#f3dfca', '#efe0d0'] as const;
