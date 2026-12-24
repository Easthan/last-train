/** The shape of a kine: one body function, from which hide, belly, fins, roots, footing and planting all follow. */
import { BufferGeometry, Color, Vector3 } from 'three';
import { clamp, fbm2, noise2, rng, smooth } from '../../src/core';
import { curve, Geo, V, wander } from './geo';

export interface Flat { x: number; z: number; r: number; y: number; f?: number }
export interface Bowl { x: number; z: number; r: number; depth: number }
export interface KineSpec {
  id: string; len: number; wide: number; high: number; deep: number; seed: number; relief: number;
  hide: string; belly: string; moss: string; moss2: string; path: string; song: string;
  flats?: Flat[]; bowls?: Bowl[]; paths?: [number, number][][]; fin?: number; roots?: number; antler?: number; antlerTint?: string; eye?: number; baby?: boolean;
}
const W = curve([[1, 0.02], [0.985, 0.17], [0.94, 0.31], [0.86, 0.43], [0.76, 0.46], [0.66, 0.5], [0.52, 0.72], [0.36, 0.93], [0.16, 1], [-0.08, 0.95], [-0.32, 0.76], [-0.52, 0.5], [-0.7, 0.27], [-0.86, 0.13], [-1, 0.08]]);
const H = curve([[1, 0], [0.98, 0.2], [0.92, 0.42], [0.83, 0.6], [0.74, 0.66], [0.64, 0.68], [0.5, 0.82], [0.3, 0.97], [0.1, 1], [-0.14, 0.93], [-0.38, 0.72], [-0.58, 0.45], [-0.76, 0.24], [-1, 0.1]]);
const B = curve([[1, 0], [0.98, 0.25], [0.92, 0.5], [0.82, 0.72], [0.7, 0.8], [0.5, 0.95], [0.25, 1], [0, 0.86], [-0.3, 0.55], [-0.55, 0.3], [-0.76, 0.15], [-1, 0.07]]);
const WB = curve([[1, 0.02], [0.99, 0.26], [0.95, 0.5], [0.88, 0.68], [0.76, 0.83], [0.6, 0.93], [0.4, 1], [0.15, 0.97], [-0.15, 0.8], [-0.42, 0.52], [-0.66, 0.27], [-0.86, 0.13], [-1, 0.08]]);
const HB = curve([[1, 0], [0.99, 0.3], [0.94, 0.62], [0.84, 0.92], [0.68, 1.1], [0.45, 1.08], [0.15, 1], [-0.2, 0.8], [-0.5, 0.5], [-0.76, 0.24], [-1, 0.1]]);
const T = curve([[1, -0.03], [0.8, 0], [-0.5, 0], [-0.8, 0.03], [-1, 0.09]]);
export const FIN_DROP = 0.13;

export class Kine {
  readonly half: number; readonly finLen: number; readonly joint: Vector3;
  constructor(readonly s: KineSpec) {
    this.half = s.len / 2; this.finLen = s.fin ?? s.wide * 0.98; const z = this.half * 0.3, x = s.wide / 2 * 0.76; this.joint = V(x, 0, z); this.joint.y = this.top(x, z, false) - 0.6;
  }
  halfWidth(z: number) { return (this.s.wide / 2) * (this.s.baby ? WB : W)(z / this.half); }
  line(z: number) { return this.s.len * T(z / this.half); }
  /** Height of the back at x, z. NaN beyond the flanks. */
  top(x: number, z: number, detail = true): number {
    const s = this.s, v = z / this.half; if (Math.abs(v) > 1) return NaN; const w = this.halfWidth(z), t = x / w; if (Math.abs(t) > 1) return NaN;
    let y = this.line(z) + s.high * (s.baby ? HB : H)(v) * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)); if (!detail) return y;
    const e = (1 - Math.abs(t) ** 3) * smooth(-0.8, -0.4, v) * (1 - smooth(0.7, 0.86, v)); y += s.relief * e * (fbm2(x / 46, z / 46, 3, s.seed) * 1.25 + 0.3);
    for (const f of s.flats ?? []) { const d = Math.hypot(x - f.x, z - f.z), k = 1 - smooth(f.r, f.r + (f.f ?? 12), d); if (k > 0) y += (f.y - y) * k; }
    for (const b of s.bowls ?? []) { const d = Math.hypot(x - b.x, z - b.z) / b.r; if (d < 1) y -= b.depth * (1 - d * d) ** 0.8; }
    return y;
  }
  under(x: number, z: number): number { const v = z / this.half, w = this.halfWidth(z), t = clamp(Math.abs(x / w)), g = 1 - 0.05 * Math.abs(Math.sin(t * 26)) * smooth(0.1, 0.5, v) * (1 - t); return this.line(z) - this.s.deep * B(v) * Math.sqrt(1 - t ** 2.2) * g; }
  pathD(x: number, z: number) { let d = 1e9; for (const p of this.s.paths ?? []) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return d; }
  /** Is there room to plant here? */
  free(x: number, z: number, gap = 3) { const v = z / this.half; if (v > (gap > 2 ? (Math.abs(x) < 26 ? 0.5 : 0.62) : 0.74) || v < -0.62) return false; if (v > 0.7 && Math.abs(x) < 7) return false; const w = this.halfWidth(z); if (Math.abs(x) > w * 0.86) return false; if (this.pathD(x, z) < gap) return false; for (const f of this.s.flats ?? []) if (Math.hypot(x - f.x, z - f.z) < f.r + gap * 0.4) return false; for (const b of this.s.bowls ?? []) if (Math.hypot(x - b.x, z - b.z) < b.r * 0.99) return false; for (const s of [-1, 1]) if (Math.abs(z - this.joint.z) < 15 && x * s > this.joint.x - 17) return false; return true; }

  private grid(nu: number, nv: number, y: (x: number, z: number) => number, inset = 1): (u: number, v: number, o: Vector3) => void {
    return (u, v, o) => { const q = Math.cos(v * Math.PI), z = this.half * (0.82 * (1 - 2 * v) + 0.18 * q) * 0.999, w = this.halfWidth(z), x = Math.sin((u - 0.5) * Math.PI) * w * inset * 0.9999; o.set(x, y(x, z), z); void nu; void nv; };
  }
  /** Colour of the back. */
  ground() {
    const s = this.s, hide = new Color(s.hide), m1 = new Color(s.moss), m2 = new Color(s.moss2), pa = new Color(s.path), t = new Color();
    return (p: Vector3, n: Vector3, o: Color) => {
      const v = p.z / this.half, e = Math.abs(p.x) / this.halfWidth(p.z), nn = fbm2(p.x / 19, p.z / 19, 3, s.seed + 5); let g = smooth(0.93, 0.78, e + nn * 0.13) * smooth(0.84, 0.7, v + nn * 0.12) * smooth(-0.86, -0.62, v + nn * 0.1); g *= smooth(0.42, 0.66, n.y);
      o.copy(m1).lerp(m2, smooth(-0.35, 0.45, nn + 0.4 * noise2(p.x / 6, p.z / 6, 3))); const d = this.pathD(p.x, p.z); o.lerp(pa, smooth(2.6, 1.1, d + nn * 1.4) * 0.85); for (const f of s.flats ?? []) o.lerp(pa, 0.6 * smooth(f.r * 0.9, f.r * 0.45, Math.hypot(p.x - f.x, p.z - f.z) + nn * 4)); for (const b of s.bowls ?? []) { const q = Math.hypot(p.x - b.x, p.z - b.z) / b.r; if (q < 1.06) o.lerp(t.set('#5b6a58'), smooth(1.06, 0.9, q)); }
      t.copy(hide).offsetHSL(0, 0, 0.05 * nn); o.lerp(t, 1 - g);
    };
  }
  /** Hide, belly, lesser fins, flukes, hanging roots and eyes: everything that moves in the shader. One mesh. */
  body(res: number, low: boolean): BufferGeometry {
    const s = this.s, Q = s.len / 280, g = new Geo(), R = rng(s.id + 'body'), nv = Math.round(s.len / res), nu = Math.round((s.wide * 1.25) / res), hide = new Color(s.hide), bel = new Color(s.belly);
    const tail = (p: Vector3): [number, number] => { const k = Math.max(0, (-p.z / this.half - 0.62) / 0.38); return [Math.sqrt(k * k * k) * 3.2, 0]; }; g.bend = tail;
    g.sheet(nu, nv, this.grid(nu, nv, (x, z) => this.top(x, z)), this.ground());
    const eyeZ = this.half * 0.8; g.sheet(Math.round(nu * 0.8), Math.round(nv * 0.8), this.grid(nu, nv, (x, z) => this.under(x, z)), (p, _n, o) => { const e = Math.abs(p.x) / this.halfWidth(p.z), v = p.z / this.half; o.copy(bel).lerp(hide, smooth(0.55, 0.95, e + 0.12 * fbm2(p.x / 9, p.z / 14, 3, s.seed))); o.multiplyScalar(1 - 0.35 * Math.max(0, Math.sin(p.x * 1.4 + p.z * 0.02)) ** 6 * smooth(0, 0.4, v)); }, true);
    // Flukes: a broad leaf at the end of the tail.
    const tz = -this.half, ty = this.line(tz * 0.999); for (const sd of [-1, 1]) g.sheet(12, 8, (u, v, o) => { const c = (1 - u * 0.55) * (0.5 - v) * s.wide * 0.34 * Math.sqrt(1 - u * u * 0.9), x = u * s.wide * 0.52; o.set(sd * x, ty + s.len * 0.012 * u * u, tz + 8 + c - u * u * s.wide * 0.3 - s.wide * 0.02); }, (p, _n, o) => o.copy(hide).lerp(bel, 0.35 * smooth(0, s.wide * 0.5, Math.abs(p.x))), sd > 0, true);
    // Two lesser pairs of fins, rowing a beat behind.
    for (const [q, L, ph] of [[-0.08, 0.62, -1.1], [-0.38, 0.4, -2.2]]) for (const sd of [-1, 1]) {
      const z0 = q * this.half, x0 = this.halfWidth(z0) * 0.82, y0 = this.line(z0) + s.high * 0.12, F = this.finLen * L; g.bend = (p) => [Math.max(0, (Math.abs(p.x) - x0) / F) * 3.4, ph];
      g.sheet(10, 6, (u, v, o) => { const c = finChord(u) * F * 0.42 * (0.5 - v); o.set(sd * (x0 + u * F), y0 - u * F * 0.16, z0 + c - u * u * F * 0.42); }, (p, _n, o) => o.copy(hide).lerp(bel, 0.5 * smooth(x0, x0 + F, Math.abs(p.x))), sd > 0, true);
    }
    // Roots that came right through and hang in the wind, and the beard.
    const nr = Math.round((s.roots ?? 60) * (low ? 0.5 : 1)); for (let i = 0; i < nr; i++) { const z = this.half * R.range(-0.5, 0.45), w = this.halfWidth(z), x = R.range(-0.8, 0.8) * w, y = this.under(x, z) + 1, L = R.range(8, 44) * Math.min(1.6, Q), ph = R() * 6; g.bend = (p) => [Math.max(0, (y - p.y) / 26) * Math.min(1, Q * 1.5), ph]; g.tube(wander(V(x, y, z), V(R.range(-0.2, 0.2), -1, -0.35), L, low ? 4 : 6, 0.22, R), (k) => ((1 - k) * R.range(0.5, 1.1) + 0.06) * Math.min(1.3, Q * 1.2), (_p, _n, o) => o.set('#5a4a45').lerp(new Color(s.moss), 0.4), 4, false); }
    if (!s.baby) for (let i = 0; i < (low ? 12 : 26); i++) { const a = (i / (low ? 12 : 26) - 0.5) * 2.2, z = this.half * (0.94 - Math.abs(a) * 0.1), x = Math.sin(a) * this.halfWidth(z) * 0.8, y = this.under(x, z) + 0.6; g.bend = (p) => [Math.max(0, (y - p.y) / 18) * Math.min(1, Q * 2), i * 0.4]; const pts = wander(V(x, y, z), V(0, -1, -0.5), R.range(16, 34) * Q, low ? 4 : 7, 0.1, R); g.lit = 0; g.tube(pts, (k) => 0.42 * Q * (1 - k * 0.7), s.belly, 4, false); g.lit = 1.6; g.tube([pts[pts.length - 1], pts[pts.length - 1].clone().add(V(0, -1.4 * Q, 0))], [0.55 * Q, 0.1 * Q], s.song, 5); g.lit = 0; }
    // Eyes under a heavy brow.
    g.bend = tail; if (s.eye !== 0) for (const sd of [-1, 1]) { const w = this.halfWidth(eyeZ), y = this.line(eyeZ) - s.deep * 0.12, r = s.eye ?? 2.1 + s.len / 130, c = V(sd * w * 0.985, y, eyeZ); const ball = (rr: number, k: number, tint: string, lit: number, n = 10) => { g.lit = lit; g.sheet(n, n, (u, v, o) => { const a = u * Math.PI * 2, b = v * Math.PI * 0.5; o.set(sd * Math.cos(b) * rr * 0.55, Math.sin(b) * Math.sin(a) * rr, Math.sin(b) * Math.cos(a) * rr * 1.25).add(c).add(V(sd * k, 0, 0)); }, tint, sd < 0, false); };
      ball(r * 1.32, -0.08 * r, s.hide, 0); ball(r, r * 0.03, '#e8a53c', 0.9, 14); ball(r * 0.52, r * 0.29, '#120d12', 0); g.lit = 3; ball(r * 0.13, r * 0.52, '#fff6df', 2.5, 6); g.lit = 0;
      g.sheet(12, 5, (u, v, o) => { const a = Math.PI * (0.02 + 0.96 * u); o.set(sd * (w * 0.93 + Math.sin(a) * r * (0.42 + 0.5 * v)), y + r * 0.5 + Math.sin(a) * r * (0.75 - v * 0.55), eyeZ + Math.cos(a) * r * 1.8); }, s.hide, sd > 0, true); }
    return g.build();
  }
  /** What feet stand on. */
  footing(res: number): Geo { const g = new Geo(), nv = Math.round(this.s.len / res), nu = Math.round((this.s.wide * 1.2) / res); g.sheet(nu, nv, this.grid(nu, nv, (x, z) => this.top(x, z)), '#fff'); return g; }
  /** A front fin, hinged at the origin, lying flat along +x (side 1) or -x. Its top is level so it can be a gangway. */
  fin(sd: number): BufferGeometry {
    const g = new Geo(), F = this.finLen, s = this.s, hide = new Color(s.hide), bel = new Color(s.belly), moss = new Color(s.moss); g.bend = (p) => [(Math.max(0, Math.abs(p.x)) / F) * 3, 0];
    const f = (up: boolean) => (u: number, v: number, o: Vector3) => { const a = (v - 0.5) * 2, c = finChord(u) * F * 0.24, th = up ? 0.12 * Math.sqrt(Math.max(0, 1 - a * a)) : -(3.4 * (1 - u) ** 1.3 + 0.42) * (F / 62) * Math.sqrt(Math.max(0, 1 - a * a)); o.set(sd * (u * F * 1.2 - F * 0.2), th, -a * c - u * u * F * 0.12); };
    g.sheet(26, 12, f(true), (p, _n, o) => { const u = Math.abs(p.x) / F, mid = Math.abs(p.z + u * u * F * 0.12) / (F * 0.2); o.copy(hide).lerp(bel, 0.45 * smooth(0.3, 1, u)); o.lerp(moss, smooth(0.75, 0.3, mid + 0.4 * noise2(p.x / 4, p.z / 4, 4)) * smooth(0.95, 0.5, u) * 0.8); }, sd > 0);
    g.sheet(18, 8, f(false), (p, _n, o) => o.copy(bel).lerp(hide, smooth(F, 0, Math.abs(p.x)) * 0.6), sd < 0); return g.build();
  }
  /** Antlers: the crown trees. Bone at the root, bark further up. */
  antlers(g: Geo, tint = '#d9c9a8', leaf?: (at: Vector3) => void) {
    const s = this.s, z = this.half * 0.7, H0 = s.antler ?? s.len * 0.16, bone = new Color(tint), bark = new Color('#6d5a4c');
    for (const sd of [-1, 1]) { const x = sd * this.halfWidth(z) * 0.5; antler(g, V(x, this.top(x, z) - 1.5, z), sd, H0, H0 * 0.055, rng(s.id + 'a'), antlerSkin(bone, bark), leaf); }
  }
}
const finChord = (u: number) => 0.35 + 0.95 * Math.sin(Math.min(1, u * 1.15 + 0.22) * Math.PI) ** 0.7 * (1 - u * 0.25) * (u > 0.93 ? Math.sqrt(Math.max(0.05, (1 - u) / 0.07)) : 1);
export const antlerSkin = (bone: Color, bark: Color) => (p: Vector3, _n: Vector3, o: Color) => { o.copy(bone).lerp(bark, 0.5 + 0.5 * fbm2(p.y / 5, p.x / 3 + p.z / 3, 3)); };
/** One antler: a main beam sweeping out and up, with tines. */
export function antler(g: Geo, base: Vector3, sd: number, h: number, r: number, R: ReturnType<typeof rng>, tint: Parameters<Geo['tube']>[2], leaf?: (at: Vector3) => void, sides = 8, tall = false) {
  const at = antlerAt(base, sd, h, tall); const main: Vector3[] = []; for (let i = 0; i <= 16; i++) main.push(at(i / 16)); g.tube(main, (k) => r * (1 - k * 0.86) * (1 + 0.25 * Math.exp(-k * 22)), tint, sides); leaf?.(main[16]);
  for (const [k, L, dz] of (tall ? [[0.56, 0.42, 1], [0.6, 0.4, -0.9], [0.68, 0.36, 0.8], [0.76, 0.32, -0.7], [0.85, 0.24, 0.5]] : [[0.2, 0.34, 1], [0.38, 0.42, -0.5], [0.52, 0.4, 0.9], [0.66, 0.36, -0.7], [0.8, 0.26, 0.5]]) as [number, number, number][]) { const p = at(k), d = V(sd * R.range(0.15, 0.7), R.range(0.75, 1), dz * R.range(0.6, 0.9)).normalize(), pts = [p]; for (let i = 1; i <= 7; i++) { const t = i / 7; pts.push(p.clone().addScaledVector(d, L * h * t).add(V(sd * h * 0.05 * t * t, L * h * 0.34 * t * t, 0))); } g.tube(pts, (t) => r * (1 - k * 0.75) * 0.62 * (1 - t * 0.85), tint, Math.max(5, sides - 2)); leaf?.(pts[7]); if (L > 0.33) { const q = pts[4], e = [q, q.clone().add(V(-sd * h * 0.05, h * 0.08, -dz * h * 0.06)), q.clone().add(V(-sd * h * 0.06, h * 0.17, -dz * h * 0.08))]; g.tube(e, (t) => r * 0.3 * (1 - t * 0.8), tint, 5); leaf?.(e[2]); } }
}
/** Centre line of an antler's main beam. 'tall' rises first and spreads late, to leave room for a stair. */
export const antlerAt = (base: Vector3, sd: number, h: number, tall = false) => (k: number) => tall ? V(base.x + sd * h * (0.16 * k + 0.5 * k ** 3), base.y + h * k, base.z - h * 0.16 * Math.sin(k * 3.4)) : V(base.x + sd * h * (0.62 * Math.sin(k * 1.9) - 0.12 * k * k), base.y + h * (0.98 * k ** 1.15), base.z - h * 0.34 * Math.sin(k * 2.6));
