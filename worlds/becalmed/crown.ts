/** The Crown: the splash the star threw up, stopped. A coronet to climb, the Thread to go down by, and the cradle under it. */
import { Color, Mesh, Vector3, type Object3D } from 'three';
import { clamp, fbm2, glow, lerp, noise2, noise3, rng, smooth, type TourStop, type V3 } from '../../src/core';
import { D2R, Model, range, ring, type Col } from './crown-geo';
import { CROWN, floor, PAL, surface } from './layout';
import type { Kit, Part } from './parts';

const CX = CROWN.x, CZ = CROWN.z, TAU = Math.PI * 2;
/** Angles run from +Z (the station side) toward +X. */
export const pol = (a: number, r: number, y: number, o = new Vector3()) => o.set(CX + Math.sin(a) * r, y, CZ + Math.cos(a) * r);
const ad = (a: number, b: number) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const n3 = (a: number, k: number, y: number, s: number) => noise3(Math.sin(a) * k, Math.cos(a) * k, y, s);

// ---------------------------------------------------------------- the shape of the wall
const ARCHES = [{ a: 9 * D2R, w: 10.5, h: 21 }, { a: 95 * D2R, w: 8.5, h: 16 }, { a: 272 * D2R, w: 9, h: 18 }];
const BALC = 330 * D2R, YB = 57, RUN0 = 120 * D2R, RUN1 = 328 * D2R;
export const POCK = 214 * D2R;
interface Finger { a: number; k: number; len: number; curl: number; r: number; drop: number; lean: number }
const FINGERS: Finger[] = (() => { const r = rng('becalmed-crown'), out: Finger[] = []; for (let i = 0; i < 19; i++) { let a = (i + r.range(-0.42, 0.42)) * (TAU / 19); const d = ad(a, BALC); if (Math.abs(d) < 11 * D2R) a = BALC + Math.sign(d || 1) * 11.5 * D2R; const nn = 0.5 - 0.5 * Math.cos(a); out.push({ a, k: r.range(4, 14), len: r.range(18, 36) + nn * 16, curl: r.range(0.35, 1.45), r: r.range(1.9, 3.2), drop: r.range(1.8, 3.2), lean: r.range(-0.22, 0.22) }); } return out; })();
/** Height of the rim. Tall to the north, low toward the station, torn open to the east. */
function rim(a: number) {
  let h = 71 - 12 * Math.cos(a) + 5 * n3(a, 1.6, 0, 3); for (const f of FINGERS) { const d = Math.abs(ad(a, f.a)) * 108; if (d < 40) h += f.k * Math.exp(-(Math.sqrt(d * d + 5) - 2.24) / 5.5); }
  h -= 30 * Math.exp(-((ad(a, 64 * D2R) / 0.15) ** 2)); h -= 13 * Math.exp(-((ad(a, 178 * D2R) / 0.12) ** 2));
  return lerp(YB - 0.6, h, smooth(4.6 * D2R, 9.5 * D2R, Math.abs(ad(a, BALC))));
}
/** Bottom edge of the glass: under the ground, or the head of an arch. */
const footY = new Map<number, number>();
function sill(a: number) { let y = footY.get(a) ?? NaN; if (y !== y) { y = 9; for (const q of [82, 88, 94, 100, 106]) { const p = pol(a, q, 0); y = Math.min(y, surface(p.x, p.z)); } y -= 0.9; footY.set(a, y); } for (const q of ARCHES) { const x = (ad(a, q.a) * 94) / q.w; if (Math.abs(x) < 1) y = Math.max(y, y + q.h * Math.pow(1 - Math.abs(x) ** 2.4, 0.5) * (1 + 0.1 * x)); } return y; }
const yRun = (a: number) => { const t = clamp((a - RUN0) / (324 * D2R - RUN0)), e = t < 0.04 ? (t * t) / 0.08 : t > 0.96 ? 0.96 - (1 - t) ** 2 / 0.08 : t - 0.02; return lerp(Y0, YB, e / 0.96); };
const mid = (a: number, y: number, H: number) => 94 + 24 * Math.pow(Math.max(0, y - 5) / 80, 1.9) + 3.4 * Math.exp(-Math.max(0, H - y) / 8) + 2.6 * n3(a, 2.4, y * 0.02, 11) * smooth(0, 40, y);
const thick = (a: number, y: number, H: number) => 1.5 + 15 * Math.exp(-Math.max(0, y - 2) / 8) + 5.5 * clamp(1 - y / 74) ** 1.4 + 1.5 * Math.exp(-(((H - y - 1) / 2) ** 2)) + 0 * a;
export const inner = (a: number, y: number, H = rim(a)) => mid(a, y, H) - thick(a, y, H) / 2 + 0.35 * n3(a, 16, y * 0.02, 7) * smooth(8, 26, y);
function outer(a: number, y: number, H: number) {
  let r = mid(a, y, H) + thick(a, y, H) / 2 + 0.9 * n3(a, 15, y * 0.012, 5) * smooth(2, 20, y); for (const f of FINGERS) { const d = ad(a, f.a + f.lean * (H - y) * 0.004) * 100; if (Math.abs(d) < 14) r += 2 * Math.exp(-((d / 3.1) ** 2)) * smooth(4, 55, y) * smooth(-1, 5, H - y); }
  const d = ad(a, POCK) * 98; if (Math.abs(d) < 24) r += 10 * Math.exp(-((d / 7.5) ** 2) - (((y - YP - 2.5) / 7.5) ** 2)); return r;
}
const Y0 = surface(pol(RUN0, 84, 0).x, pol(RUN0, 84, 0).z) + 0.05;
export const YP = yRun(POCK);
const RUN = (a: number) => { const r = inner(a, yRun(a)) - 2.15; return lerp(r, mid(BALC, YB, YB), smooth(323.6 * D2R, 327.6 * D2R, a)); };

/** One upright slice of the wall as a closed loop: up the outside, over the lip, down the inside. */
function section(low: number, m: number) {
  const f: [number, number][] = [[0, 0], [0.5, 0], [1.5, 0], [3.2, 0], ...range(m).map((t) => [0, t] as [number, number]), [-3.6, 1], [-2, 1], [-1, 1], [-0.35, 1], [0, 1]], n = f.length; void low;
  const at = (a: number, v: number, o: Vector3) => {
    const H = rim(a), b = sill(a), j = v < n ? v : 2 * n - 1 - v, [k, t] = f[j], lo = b + 5, hi = H - 5.5, y = t === 0 && j < 4 ? b + k : t === 1 && k <= 0 && j > n - 6 ? H + k : lerp(lo, hi, t), e = clamp((y - b) / lerp(0.25, 3.8, smooth(6, 10, b))), g = Math.min(1, (H - y) / 1.7), cap = Math.sqrt(1 - (1 - e) ** 2) * Math.sqrt(1 - (1 - g) ** 2);
    const c = mid(a, y, H), r = v < n ? outer(a, y, H) : inner(a, y, H); pol(a, lerp(c, r, cap), y, o);
  };
  return { vs: range(2 * n - 1, 0, 2 * n - 1), at };
}
function angles(n: number, e: number) { const l = new Set<number>(); for (let i = 0; i < n; i++) l.add((i / n) * TAU); for (const q of ARCHES) for (let i = 0; i <= e; i++) { const x = Math.cos((i / e) * Math.PI) * 1.003; l.add((q.a + (x * q.w) / 94 + TAU) % TAU); } return [...l].sort((a, b) => a - b).filter((a, i, s) => !i || a - s[i - 1] > 0.0009); }
/** Where the inside of the wall is left out, for the mouth of the bubble. */
const mouth = (p: Vector3, _a: number, v: number, n: number) => v >= n && Math.abs(ad(Math.atan2(p.x - CX, p.z - CZ), POCK)) * 90 < 3.6 && Math.abs(p.y - YP - 1.7) < 3.6;

// ---------------------------------------------------------------- the Thread
export const T0 = 28 * D2R, T1 = T0 + 1.98 * TAU, LEV = 0.42 / 1.98;
const lipY = surface(pol(T0, 28, 0).x, pol(T0, 28, 0).z) + 0.06;
export const rThread = (t: number) => lerp(28.5, 20, smooth(0, 46 * D2R, t * (T1 - T0)));
/** The fused sand round the cradle, laid over the ripples of the bed. */
function crust(a: number, t: number, o: Vector3) { const x = lerp(0.5, 50, t); pol(a, x, 0, o); let y = -999; for (const [i, j] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) y = Math.max(y, floor(o.x + i, o.z + j)); const ray = Math.sin(a * RAYS + 1.6 * n3(a, 5, 0, 51)); o.y = y + 0.22 + 0.16 * Math.max(0, ray) * smooth(1, 0.6, t) * smooth(0.1, 0.4, t) - 1.1 * smooth(0.84, 1, t); return ray; }
const RAYS = 23, crustY = (a: number, x: number) => { const q = new Vector3(); crust(a, (x - 0.5) / 49.5, q); return q.y; };
const BEDY = crustY(T1, 20) + 0.03;
export const yThread = (t: number) => { const w = 34 * D2R / (T1 - T0), k = clamp((t - w) / (1 - w)), c = 0.035, e = k < c ? (k * k) / (2 * c) : k > 1 - c ? 1 - c - (1 - k) ** 2 / (2 * c) : k - c / 2; return lerp(lipY, BEDY, e / (1 - c)); };
void LEV;

export async function buildCrown({ ctx, mats }: Kit): Promise<Part> {
  const high = ctx.quality === 'high', br = () => ctx.breathe(), M = () => new Model(br), r = rng('becalmed-crown-2'), v = new Vector3(), spots: Record<string, V3> = {}, dingy = new Vector3();
  const glass = (p: Vector3, o: Color, thin: number, frost: number) => o.setRGB(clamp(frost + 0.22 * fbm2(p.x / 9 + p.y / 13, p.z / 9 - p.y / 11, 2, 41)), clamp(thin + 0.12 * noise3(p.x / 14, p.y / 14, p.z / 14, 42)), 0);
  const put = (m: Model, cast = true) => { const g = new Mesh(m.build(), mats.stand); g.castShadow = cast; g.receiveShadow = true; ctx.add(g); return g; };

  // --- the wall
  const sec = section(0, high ? 15 : 9), n = sec.vs.length / 2, wall = M();
  const wallCol: Col = (p, nn, o, a) => { const H = rim(a), up = clamp((p.y - 4) / (H - 4)); const ridge = smooth(0.1, 0.5, n3(a, 15, p.y * 0.012, 5)); glass(p, o, 0.02 + 0.72 * up ** 1.9 + 0.3 * smooth(7, 0, H - p.y), 0.02 + 0.3 * ridge * smooth(0.1, 0.4, up) * smooth(0.9, 0.5, up) + 0.34 * smooth(0.6, 1, nn.y) + 0.34 * smooth(8.5, 4, p.y)); };
  await wall.grid(angles(high ? 300 : 150, high ? 26 : 14), sec.vs, sec.at, wallCol, { wrapU: true, wrapV: true, skip: (p, a, w) => mouth(p, a, w, n) });

  // --- fingers, torn from the lip, each running out into its drop
  const seg = high ? 13 : 8, len = high ? 36 : 18;
  const jet = async (a: number, y0: number, L: number, R: number, drop: number, curl: number, lean: number, base: number) => {
    const H = rim(a), pts: Vector3[] = [], c = pol(a, mid(a, y0, H), y0), out = new Vector3(Math.sin(a), 0, Math.cos(a)), side = new Vector3(Math.cos(a), 0, -Math.sin(a)), d = new Vector3(), e0 = 1.12;
    // First up inside the sheet, then on in the way the sheet was going.
    let t0 = -1, e1 = e0; for (let i = 0; i <= len; i++) {
      const t = i / len; pts.push(c.clone()); if (c.y < H - 0.7) { const g = mid(a, c.y + 0.5, H) - mid(a, c.y - 0.5, H), k = L / len / Math.hypot(1, g); pol(a, mid(a, c.y + k, H), c.y + k, c); e1 = Math.atan2(1, g); continue; }
      if (t0 < 0) t0 = t; const u = (t - t0) / (1 - t0), e = lerp(e1, e0, smooth(0, 0.3, u)) - curl * 1.35 * u ** 2.1 + 0.12 * Math.sin(u * 7 + a * 9) * smooth(0, 0.2, u); d.copy(out).multiplyScalar(Math.cos(e)); d.y = Math.sin(e); d.addScaledVector(side, (lean * (1 + u) + 0.1 * Math.sin(u * 5 + a * 5)) * smooth(0, 0.25, u)).normalize(); c.addScaledVector(d, L / len); }
    const dt = clamp((drop * 1.15) / L, 0.02, 0.4), q = r() * 6;
    // Where it leaves the lip it is a fold of the sheet, wide and thin; only further out does it round itself.
    const neck = (t: number) => R * lerp(1, 0.3, Math.pow(smooth(0, 0.92, t), 0.8)) * (1 + 0.2 * Math.sin(t * t * 24 + q) * smooth(0.25, 0.7, t)), body = (t: number) => { const x = (t - (1 - dt)) / dt, b = x > -1 ? drop * Math.sqrt(Math.max(0, 1 - x * x)) : 0; return t > 1 - dt ? b : Math.max(neck(t), b); }, flat = (t: number) => lerp(Math.min(0.55, R * 0.5), body(t), smooth(0.1, 0.5, t));
    await wall.tube(pts, flat, seg, (p, nn, o, t) => glass(p, o, 0.62 + 0.3 * smooth(0, 0.6, t), 0.02 + 0.5 * smooth(0.5, 1, nn.y) * smooth(1, 0.7, t)), { side, wide: (t) => (body(t) / Math.max(0.01, flat(t))) * (1 + base * 0.42 * Math.exp(-t * 4.5)) * smooth(-0.02, 0.07, t) });
    return pts[len];
  };
  const tips: { p: Vector3; f: Finger }[] = [];
  for (const f of FINGERS) tips.push({ p: await jet(f.a, rim(f.a) - 6.5, f.len, f.r, f.drop, f.curl, f.lean, 2.2), f });
  // Lesser jets between them, that never made it.
  for (let i = 0; i < FINGERS.length; i++) { const a = FINGERS[i].a, b = a + (((FINGERS[(i + 1) % FINGERS.length].a - a + TAU) % TAU) * r.range(0.35, 0.65)); if (Math.abs(ad(b, BALC)) < 10 * D2R || r() < 0.2) continue; await jet(b, rim(b) - 2.6, r.range(6, 12), r.range(0.6, 1), r.range(0.8, 1.5), r.range(0.2, 1.2), r.range(-0.2, 0.2), 2.6); }
  // Flung off, and never landed: beads going on in the direction of their finger, smaller and smaller, with a string to some.
  const bead = async (p: Vector3, s: number, dir: Vector3, stretch: number, fine: boolean) => { const S = v.set(0, 1, 0).cross(dir).normalize().clone(), Q = dir.clone().cross(S); await wall.grid(range(fine ? 9 : 5), ring(fine ? 10 : 6), (u, a, o) => { const t = u * Math.PI, w = Math.sin(t) * s * (1 - 0.28 * Math.cos(t) * (stretch - 1)), x = -Math.cos(t) * s * stretch; o.copy(p).addScaledVector(dir, x).addScaledVector(S, Math.cos(a) * w).addScaledVector(Q, Math.sin(a) * w); }, (q, nn, o) => glass(q, o, 0.85, 0.02 + 0.35 * smooth(0.6, 1, nn.y)), { wrapV: true }); };
  for (const { p, f } of tips) { const out = new Vector3(Math.sin(f.a), 0, Math.cos(f.a)); let q = p.clone(), e = 0.85 - f.curl * 0.55; const k = high ? r.int(2, 5) : 2; for (let i = 0; i < k; i++) { const d = out.clone().multiplyScalar(Math.cos(e)).setY(Math.sin(e)).normalize(), s = f.drop * r.range(0.25, 0.62) * (1 - i * 0.12), nx = q.clone().addScaledVector(d, r.range(6, 13)); nx.x += r.range(-3, 3); nx.z += r.range(-3, 3); await bead(nx, s, d, r.range(1.05, 1.5), s > 0.9 && high); if (!i && r() < 0.55) { const a = q.clone(), l = range(8).map((t) => a.clone().lerp(nx, t).add(new Vector3(0, -2.2 * Math.sin(t * Math.PI), 0))); await wall.tube(l, (t) => 0.12 + 0.13 * Math.abs(Math.sin(t * 13)), 5, (x, _n, o) => glass(x, o, 0.9, 0)); } q = nx; e -= 0.2; } }
  put(wall);

  // --- a wall to bump into: simpler, and only as high as anyone gets
  { const low = section(0, 5), k = low.vs.length / 2, as = angles(110, 12), step = Math.ceil(as.length / 6); for (let i = 0; i < as.length; i += step) { const part = as.slice(i, i + step + 1); if (i + step >= as.length) part.push(as[0] + TAU); const c = M(); await c.grid(part, low.vs, low.at, () => {}, { wrapV: true, skip: (p, a, w) => p.y > 74 || mouth(p, a, w, k) }); ctx.physics.addGeometry(c.build(), undefined, { tag: 'glass' }); await br(); } }

  // --- a ribbon you can walk: floor, raised lips, a belly of thick water, and drips off the edge
  type Rib = { us: number[]; c: (u: number) => { a: number; r: number; y: number }; half: number; wallSide: boolean; gap?: (u: number) => number; thin: number; endIn?: number };
  const ribbon = async (m: Model, o: Rib) => {
    const h = o.half, S: [number, number][] = [[-h - 0.55, 0.42], [-h - 0.3, 0.8], [-h + 0.02, 0.72], [-h + 0.3, 0.2], [-h + 0.7, 0], [0, -0.02], [h - 0.7, 0], [h - 0.3, 0.2], [h - 0.02, 0.72], [h + 0.3, 0.8], [h + 0.55, 0.42], [h + 0.35, -0.7], [h * 0.45, -1.75], [-h * 0.35, -1.9], [-h - 0.1, -0.9]];
    const U = o.us, lo = U[0], hi = U[U.length - 1], fade = (u: number) => smooth(lo, lo + (hi - lo) * 0.012, u) * smooth(hi, hi - (hi - lo) * (o.wallSide ? 0.012 : 0.03), u);
    await m.grid(U, range(S.length - 1, 0, S.length - 1), (u, j, p) => { const { a, r: rr, y } = o.c(u); let [x, b] = S[j]; const e = fade(u); if (b > 0.05) { b *= 0.15 + 0.85 * e; if (x > 0 && o.gap) b *= 1 - o.gap(u); if (o.wallSide && x > h) x += 0.9; } if (o.gap && x > h) x += 1.3 * o.gap(u); if (b < -0.3) b += 0.75 * noise2(a * 26, j * 2, 5) - 0.5 * Math.max(0, noise2(a * 70, j, 6)); pol(a, rr + x, y + b, p); },
      (p, nn, k, _u, j) => glass(p, k, j > 3 && j < 7 ? o.thin * 0.8 : o.thin, (j > 3 && j < 7 ? 0.42 : j < 3 || (j > 7 && j < 10) ? 0.3 : 0.04) * smooth(-0.2, 0.7, nn.y)), { wrapV: true, flip: true });
    const c = M(), q = h + 0.02; for (let i = 0; i < U.length - 1; i += 40) { const us = U.slice(i, i + 41); await c.grid(us, [0, 1, 2, 3], (u, j, p) => { const { a, r: rr, y } = o.c(u); const g = j === 3 && o.gap ? 1 - o.gap(u) : 1; pol(a, rr + (j < 1.5 ? -q : q), y + (j === 0 || j === 3 ? 1.05 * (fade(u) > 0.5 ? 1 : 0.02) * g : 0), p); }, () => {}, {}); ctx.physics.addGeometry(c.build(), undefined, { tag: 'glass' }); await br(); }
  };
  const climb = M(), aEnd = RUN1; const S1 = high ? 170 : 100;
  await ribbon(climb, { us: range(S1, RUN0, aEnd), c: (a) => ({ a, r: RUN(a), y: yRun(a) }), half: 1.95, wallSide: true, thin: 0.55, gap: (a) => 1 - smooth(1.7, 2.6, Math.abs(ad(a, POCK)) * 90) });
  // Under its edge the water was still running off.
  for (let i = 0, k = high ? 54 : 18; i < k; i++) { const a = lerp(RUN0 + 0.2, RUN1 - 0.1, (i + r() * 0.8) / k), y = yRun(a), l = Math.min(y - 7, r.range(2, 9) * (r() < 0.2 ? 2 : 1)); if (l < 1) continue; const b = pol(a, RUN(a) - r.range(1.2, 2.2), y - 0.9), pts = range(7).map((t) => b.clone().add(v.set(Math.sin(t * 6 + i) * 0.12, -t * l, 0))); await climb.tube(pts, (t) => (t > 0.86 ? 0.28 * Math.sqrt(Math.max(0, 1 - ((t - 0.93) / 0.07) ** 2)) + 0.01 : 0.34 * (1 - t) ** 1.6 + 0.07), 6, (p, _n, o, t) => glass(p, o, 0.6 + t * 0.4, 0)); }

  // --- the balcony: one flat drop of water, lying over the rim
  const bc = pol(BALC, mid(BALC, YB, YB), YB), bo = new Vector3(Math.sin(BALC), 0, Math.cos(BALC)), entry = Math.atan2(-bo.z, bo.x); // back along the ribbon
  { const R: [number, number][] = [[0, 0], [2.4, 0], [4.5, 0], [4.95, 0.2], [5.3, 0.8], [5.65, 1.02], [6.05, 0.85], [6.2, 0.2], [5.8, -1], [4.6, -2.6], [3, -4.6], [1.7, -7.5], [0.9, -11], [0.55, -14], [1, -15.6], [0.75, -16.8], [0, -17.4]], open = (a: number) => smooth(0.95, 0.55, Math.abs(ad(a, entry)));
    const e = Math.atan2(-Math.cos(BALC), Math.sin(BALC)); void e;
    await climb.grid(ring(high ? 40 : 24), range(R.length - 1, 0, R.length - 1), (a, j, p) => { const [x, y] = R[j], b = y > 0 ? y * (1 - open(a)) : y, w = x * (1 + (j > 3 ? 0.05 * Math.sin(a * 5 + 1) : 0)); p.set(bc.x + Math.sin(a) * w, bc.y + b, bc.z + Math.cos(a) * w).addScaledVector(bo, y < 0 ? 2.6 * (1 - Math.exp(y * 0.4)) : 0); }, (p, nn, o, _a, j) => glass(p, o, j < 3 ? 0.45 : 0.8, j < 3 ? 0.42 : 0.35 * smooth(0.2, 0.9, nn.y)), { wrapU: true });
    const c = M(); await c.grid(ring(28), [0, 1, 2], (a, j, p) => { const x = j ? 5.05 : 0; p.set(bc.x + Math.sin(a) * x, bc.y + (j === 2 ? 1.1 * (1 - open(a)) : 0), bc.z + Math.cos(a) * x); }, () => {}, { wrapU: true }); ctx.physics.addGeometry(c.build(), undefined, { tag: 'glass' }); }
  spots.balcony = [bc.x, bc.y + 0.02, bc.z];

  // --- the bubble: a room of air shut in the thickness of the wall
  { const c = pol(POCK, inner(POCK, YP + 1.6), YP), out = new Vector3(Math.sin(POCK), 0, Math.cos(POCK)), side = new Vector3(Math.cos(POCK), 0, -Math.sin(POCK));
    const L: [number, number, number][] = [[-0.12, 5.6, 5.2], [-0.42, 4.6, 4.4], [-0.55, 3.4, 3.4], [-0.3, 2.5, 2.9], [0.4, 2, 2.6], [1.4, 1.9, 2.55], [2.4, 2.4, 2.9], [3.6, 3.5, 3.9], [5.2, 4.2, 4.6], [7, 4, 4.4], [8.6, 3.1, 3.4], [9.6, 1.8, 2], [10, 0, 0]];
    const f = (a: number, j: number, p: Vector3) => { const [x, w, h] = L[j], up = 1.0; let y = up + Math.sin(a) * h * (j > 3 ? 1 : 1); if (j > 2) y = y < 0 ? y * 0.02 : y; const s = Math.cos(a) * w, bend = j < 4 ? inner(POCK + s / 92, YP + clamp(y, -4, 7)) - inner(POCK, YP + 1.6) : 0; p.copy(c).addScaledVector(out, x + bend).addScaledVector(side, s); p.y += j > 2 ? y : Math.max(y, -4.5) * (y < 0 ? 0.5 : 1); if (j <= 2 && y < 0.1) p.addScaledVector(out, 1.4); };
    const vs = range(L.length - 1, 0, L.length - 1); await climb.grid(ring(high ? 28 : 18), vs, f, (p, nn, o, _a, j) => glass(p, o, j < 3 ? 0.55 : 0.72, j > 4 && nn.y > 0.7 ? 0.4 : 0.06), { wrapU: true });
    const k = M(); await k.grid(ring(16), vs.slice(3), f, () => {}, { wrapU: true }); ctx.physics.addGeometry(k.build(), undefined, { tag: 'glass' });
    const at = c.clone().addScaledVector(out, 5.4); spots.pocket = [at.x - side.x * 1.9, YP + 0.05, at.z - side.z * 1.9];
    // Lesser bubbles, stuck in the wall of it.
    for (let i = 0, k = high ? 46 : 14; i < k; i++) { const a = r.range(0.1, 3), q = r.range(0.05, 0.92), x = lerp(2.2, 8.6, q), w = 4.1 * Math.sqrt(1 - ((x - 5.4) / 4.7) ** 2), s = r.range(0.05, 0.3) * r(); f(a, 8, v); const b = c.clone().addScaledVector(out, x).addScaledVector(side, Math.cos(a) * w); b.y += 1 + Math.sin(a) * w * 1.08; await climb.grid(range(5), ring(7), (u, t, o) => { const y = u * Math.PI; o.set(b.x + Math.sin(y) * Math.cos(t) * (s + 0.04), b.y + Math.cos(y) * (s + 0.04), b.z + Math.sin(y) * Math.sin(t) * (s + 0.04)); }, (_p, _n, o) => o.setRGB(0, 1, 0), { wrapV: true }); }
    // The dinghy that was thrown up here, and set down gently.
    dingy.copy(at).addScaledVector(side, 1.3).addScaledVector(out, 0.5); await dinghy(kitOf(ctx, mats), dingy, Math.atan2(out.x, out.z) + 0.35, br); }
  put(climb, false);

  // --- the Thread, down through the hole
  const down = M(), tS = high ? 230 : 130; await ribbon(down, { us: range(tS), c: (t) => ({ a: lerp(T0, T1, t), r: rThread(t), y: yThread(t) }), half: 2.0, wallSide: false, thin: 0.6 });
  for (let k = 0; k < 3; k++) { const pts = range(tS).map((t) => { const w = t * 62 + (k / 3) * TAU, q = 0.55 + 0.45 * smooth(0, 0.05, t) * smooth(1, 0.94, t); return pol(lerp(T0, T1, t), rThread(t) + Math.cos(w) * 1.7 * q, yThread(t) - 2.1 + Math.sin(w) * 1.05 * q); }); await down.tube(pts, (t) => (0.62 + 0.16 * Math.sin(t * 170 + k * 2)) * (0.2 + smooth(0, 0.04, t) * smooth(1, 0.95, t)), high ? 8 : 6, (p, _n, o, t) => glass(p, o, 0.45 + 0.35 * Math.sin(t * 60 + k), 0.1)); }
  // Strands that hold it to the skin.
  for (let i = 0, k = high ? 26 : 12; i < k; i++) { const t = lerp(0.1, 0.93, (i + 0.5) / k), a = lerp(T0, T1, t), o = i % 3 ? 1 : -1, top = pol(a + r.range(-0.08, 0.08), 20 + 3.4 * (o > 0 ? 1.15 : 0.95), -5), e = pol(a, 20 + o * 2.35, yThread(t) + 0.4); if (o < 0) { const x = pol(a, 24.4, -6); top.copy(x); if (yThread(t) > -30) continue; } const L = top.y - e.y, m = Math.max(8, Math.round(L / 4)), pts = range(m).map((s) => top.clone().lerp(e, s).add(v.set(Math.sin(s * 9 + i) * 0.25 * Math.sin(s * Math.PI), 0, Math.cos(s * 7 + i) * 0.25 * Math.sin(s * Math.PI)))), q = r() * 6; await down.tube(pts, (s) => 0.13 + 0.55 * Math.exp(-s * L * 0.3) + 0.3 * Math.exp(-(1 - s) * L * 0.8) + 0.13 * Math.max(0, Math.sin(s * L * 0.55 + q)) ** 6, 6, (p, _n, c) => glass(p, c, 0.85, 0.02)); }
  // The throat: the root of the splash, hanging through.
  { const S: [number, number][] = [[33, -0.35], [29.5, 0.02], [27, 0.12], [25.2, -0.1], [24.1, -1], [23.7, -3.4], [23.8, -6.5], [24.6, -9.5], [26, -11.8], [27.6, -12.4], [29.2, -11.2], [31, -9], [34, -7.2], [39, -5.8]];
    await down.grid(ring(high ? 96 : 48), range(S.length - 1), (a, j, p) => { j = Math.round(j * (S.length - 1)); let [x, y] = S[j]; const dr = Math.max(0, n3(a, 9, 0, 21) + 0.35) ** 2, w = smooth(-4, -11, y); y -= dr * 5 * w; x += 1.1 * n3(a, 4, y * 0.1, 22) * smooth(0, -4, y); pol(a, x, 0, p); p.y = (y > -1.01 ? surface(p.x, p.z) : -3) + y; }, (p, nn, o, _a, t) => glass(p, o, t < 0.28 ? 0.3 : 0.5 + 0.4 * smooth(-6, -15, p.y), t < 0.28 ? 0.5 : 0.05 + 0.2 * smooth(0.4, 1, nn.y)), { wrapU: true });
    for (let i = 0, k = high ? 34 : 14; i < k; i++) { const a = (i + r() * 0.7) / k * TAU, l = r.range(2, 10), b = pol(a, r.range(25.5, 29), -13.5); const pts = range(6).map((t) => b.clone().add(v.set(0, -t * l, 0))); await down.tube(pts, (t) => (t > 0.8 ? 0.34 * Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2)) + 0.01 : 0.7 * (1 - t) ** 2 + 0.08), 6, (p, _n, o, t) => glass(p, o, 0.55 + 0.45 * t, 0)); } }
  // The cradle: a small crown, thrown up by the star when it touched the bed.
  const under: Object3D[] = [put(down, false)];
  { const a = pol(T0, 27.6, 0); spots.lip = [a.x, lipY + 0.05, a.z]; const b = pol(T1 + 3 / 20, 20, 0); spots.bed = [b.x, crustY(T1 + 3 / 20, 20) + 0.05, b.z]; }

  // --- the bed: rays of sand fused black and gold, and the lanterns the crews left in a ring
  const bed = M(), black = new Color('#1d1b20'), gold = new Color('#d59a3c'), sand = new Color('#5e5c50'), cr: number[] = range(high ? 20 : 12);
  await bed.grid(ring(high ? 184 : 92), cr, (a, t, p) => { crust(a, t, p); }, (p, _n, o, a, t) => { const ray = Math.sin(a * RAYS + 1.6 * n3(a, 5, 0, 51)), L = 0.6 + 0.4 * n3(a, 7, 0, 52); o.copy(sand).lerp(black, smooth(1.05, 0.55, t / L)); o.lerp(gold, smooth(0.45, 0.85, ray) * smooth(1, 0.5, t / L) * (0.55 + 0.45 * noise2(p.x / 2, p.z / 2, 53)) * smooth(0.05, 0.16, t)); o.multiplyScalar(0.85 + 0.3 * noise2(p.x * 1.3, p.z * 1.3, 54)); }, { wrapU: true, flip: true });
  await bed.grid(ring(high ? 176 : 88), range(10, 0, 10), (a, j, p) => { const w = a + 0.09 * Math.sin(a * 5), k = Math.pow(0.5 + 0.5 * Math.sin(w * 11), 1.6), H = 1.7 + (1.5 + 1.1 * Math.sin(a * 3 + 1)) * k, S = [[10.6, -0.3], [9.2, 0.12], [8.5, 0.45], [8.55, 0.75], [9.0, 0.93], [9.2, 1], [8.95, 1.03], [8.2, 0.85], [7.5, 0.45], [6.6, 0.1], [4.5, -0.1]][j]; pol(a, S[0] + (S[1] > 0.7 ? k * 0.5 : 0), 0, p); p.y = crustY(a, 9) + S[1] * H; }, (p, nn, o, a, j) => { o.copy(black).lerp(gold, smooth(3.2, 5.2, Math.min(j, 10.6 - j) + 0.9 * noise3(p.x, p.y, p.z, 61)) * 0.95); if (Math.sin(a * 44 + 2 * noise3(p.x * 0.7, p.y, p.z * 0.7, 62)) > 0.75) o.lerp(gold, 0.7); void nn; }, { wrapU: true });
  { const c = M(); await c.grid(ring(92), range(10), (a, t, p) => { crust(a, t, p); }, () => {}, { wrapU: true }); ctx.physics.addGeometry(c.build(), undefined, { tag: 'sand' }); }
  const bedMesh = new Mesh(bed.build(), mats.ship); bedMesh.receiveShadow = true; ctx.add(bedMesh); under.push(bedMesh);
  const br2 = M(), gl = M(), white: Col = (_p, _n, o) => o.setRGB(1, 1, 1);
  for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU + r.range(-0.07, 0.07), x = 28 + r.range(-1.2, 1.2), p = pol(a, x, 0), h = r.range(0, 1) < 0.3 ? 0.9 : 0, y = crustY(a, x); await lantern(br2, gl, p.setY(y + h), white, r() * 6); if (h) await br2.tube([new Vector3(p.x, y - 0.3, p.z), new Vector3(p.x, y + h, p.z)], () => 0.05, 6, white); }
  const brass = new Mesh(br2.build(), mats.brass), lights = new Mesh(gl.build(), glow('#ffb45a', 2.2)); ctx.add(brass); ctx.add(lights); under.push(brass, lights);

  // --- where to walk
  const g = (x: number, z: number): V3 => [x, surface(x, z) + 0.2, z], P = (a: number, rr: number): V3 => { const p = pol(a * D2R, rr, 0); return g(p.x, p.z); };
  const up: V3[] = [], nk = Math.round((44 * (POCK - RUN0)) / (327 * D2R - RUN0)), pk = pol(POCK, inner(POCK, YP + 1.6) + 1.6, YP + 0.1), pock: V3 = [pk.x, pk.y, pk.z]; for (let i = 0; i <= 44; i++) { const a = lerp(RUN0 + 0.015, 327 * D2R, i / 44), p = pol(a, RUN(a), yRun(a) + 0.1); up.push([p.x, p.y, p.z]); }
  const dn: V3[] = []; for (let i = 1; i <= 52; i++) { const t = i / 52, p = pol(lerp(T0, T1, t), rThread(t), yThread(t) + 0.1); dn.push([p.x, p.y, p.z]); }
  const tour: TourStop[] = [
    { name: 'crown foot', at: g(-45, -315), look: [CX, 45, CZ], via: 'jump' },
    { name: 'inside the crown', at: P(24, 62), look: [CX - 40, 50, CZ - 70], path: [P(9, 104), P(9, 92), P(10, 76)] },
    { name: 'glass bubble', at: spots.pocket, look: [dingy.x, YP + 0.6, dingy.z], path: [P(50, 60), P(85, 60), P(108, 72), P(116, 82), ...up.slice(0, nk + 1), pock] },
    { name: 'crown balcony', at: spots.balcony, look: [0, 20, 0], path: [pock, ...up.slice(nk)] },
    { name: 'thread', at: spots.lip, look: [CX, -40, CZ], path: [...up.slice().reverse(), P(116, 80), P(100, 62), P(70, 50), P(40, 40)] },
    { name: 'cradle', at: spots.bed, look: [CX, -74, CZ], path: dn },
  ];
  const cam = ctx.camera.position; let tick = 0;
  return { spots, tour, update() { if (++tick % 7) return; const near = cam.y < -4 ? Math.hypot(cam.x - CX, cam.z - CZ) < 420 : Math.hypot(cam.x - CX, cam.z - CZ) < 130; for (const m of under) m.visible = near; } };
}

const kitOf = (ctx: Kit['ctx'], mats: Kit['mats']) => ({ ctx, mats });
/** A brass sea-lantern: foot, four bars, a hat and a ring, and the light in it. */
export async function lantern(m: Model, light: Model, p: Vector3, c: Col, turn: number) {
  const prof = async (t: Model, S: [number, number][], n: number) => t.grid(ring(n), range(S.length - 1, 0, S.length - 1), (a, j, o) => o.set(p.x + Math.sin(a + turn) * S[j][0], p.y + S[j][1], p.z + Math.cos(a + turn) * S[j][0]), c, { wrapU: true, flip: true });
  await prof(m, [[0, 0], [0.2, 0], [0.21, 0.05], [0.15, 0.09], [0.15, 0.13]], 10); await prof(m, [[0.19, 0.44], [0.2, 0.47], [0.12, 0.56], [0.07, 0.6], [0.075, 0.65], [0, 0.67]], 10); await prof(light, [[0.05, 0.12], [0.12, 0.2], [0.13, 0.32], [0.08, 0.43], [0, 0.44]], 8);
  for (let i = 0; i < 4; i++) { const a = turn + i * 1.571, x = p.x + Math.sin(a) * 0.165, z = p.z + Math.cos(a) * 0.165; await m.tube([new Vector3(x, p.y + 0.1, z), new Vector3(x, p.y + 0.46, z)], () => 0.012, 4, c); }
  await m.tube(ring(9).concat(0).map((a) => new Vector3(p.x + Math.sin(a) * 0.09, p.y + 0.74 + Math.cos(a) * 0.09, p.z)), () => 0.01, 4, c);
}
/** A clinker dinghy with its oars shipped, a blanket over the thwart and its lamp still lit. */
async function dinghy({ ctx, mats }: { ctx: Kit['ctx']; mats: Kit['mats'] }, at: Vector3, ry: number, br: () => Promise<void>) {
  const m = new Model(br), L = 1.75, s = Math.sin(ry), c = Math.cos(ry), wood = new Color(PAL.timberPale), dark = new Color(PAL.timberDark), out = (x: number, y: number, z: number, o: Vector3) => { const h = y * Math.cos(0.12) - x * Math.sin(0.12), w = x * Math.cos(0.12) + y * Math.sin(0.12); return o.set(at.x + w * c + z * s, at.y + h + 0.02, at.z - w * s + z * c); };
  const beam = (z: number) => 0.68 * Math.pow(Math.max(0, 1 - Math.max(0, (z + 0.35) / (L + 0.4)) ** 2.3), 0.8) * (z < -0.35 ? 1 - 0.22 * ((-0.35 - z) / 1.4) ** 2 : 1), sheer = (z: number) => 0.52 + 0.16 * (z / L) ** 2 + (z > 0 ? 0.08 * (z / L) : 0), keel = (z: number) => 0.02 + 0.3 * smooth(1.1, L, z) ** 2;
  const paint: Col = (p, n, o, _u, v) => { o.copy(wood).lerp(dark, 0.4 * (Math.abs(v * 5) % 1 < 0.2 ? 1 : 0) + 0.25 * noise3(p.x * 6, p.y * 9, p.z * 6, 3) + (n.y > 0.4 ? 0.12 : 0)); if (Math.abs(v) > 0.86) o.set('#3f6f73').multiplyScalar(0.9 + 0.2 * noise3(p.x * 8, p.y * 8, p.z * 8)); };
  const hull = (inset: number) => (z: number, v: number, o: Vector3): Vector3 => { const w = Math.max(0, beam(z) - inset), a = Math.abs(v), y = lerp(keel(z) + inset, sheer(z), a ** 1.9), lap = 0.018 * ((a * 5) % 1); out(Math.sign(v) * w * Math.pow(Math.sin(a * 1.5708), 0.72) * (1 + (inset ? 0 : lap)), y, z, o); return o; };
  const zs = range(18, -L, L), vs = range(20, -1, 1); await m.grid(zs, vs, hull(0), paint, { flip: true }); await m.grid(zs, vs, hull(0.035), paint, {});
  for (const k of [-1, 1]) await m.tube(zs.map((z) => out(k * (beam(z) - 0.01), sheer(z) + 0.01, z, new Vector3())), () => 0.032, 5, (_p, _n, o) => o.set('#8a5f3c'));
  const slab = async (z0: number, z1: number, y: number, col: string, x = 1) => m.grid(range(4), range(8), (u, t, o) => { const z = lerp(z0, z1, u), w = beam(z) * 0.93 * x, e = Math.min(u, 1 - u) < 0.01 ? -0.05 : 0; out(lerp(-w, w, t), y + e, z, o); }, (p, _n, o) => o.set(col).multiplyScalar(0.8 + 0.35 * noise3(p.x * 9, p.y * 9, p.z * 9)), { flip: true });
  await slab(-0.55, -0.25, 0.36, PAL.timberPale); await slab(0.45, 0.72, 0.38, PAL.timberPale); await slab(-1.72, -1.3, 0.34, PAL.timberPale); await slab(-0.6, -0.2, 0.4, '#a9574a', 0.55);
  for (const k of [-1, 1]) await m.tube([out(k * 0.3, 0.45, -1.5, new Vector3()), out(k * 0.34, 0.52, 0.4, new Vector3()), out(k * 0.22, 0.6, 1.15, new Vector3()), out(k * 0.2, 0.63, 1.65, new Vector3())], (t) => (t < 0.6 ? 0.024 : 0.06), 6, (_p, _n, o) => o.set('#b69a6b'));
  await m.grid(range(8), range(6), (u, v, o) => hull(0.01)(-L + 0.02, lerp(-1, 1, u), o).lerp(out(0, sheer(-L), -L + 0.02, new Vector3()), 0) && void (o.y = lerp(o.y, out(0, sheer(-L), -L, new Vector3()).y, v)), (p, _n, o) => o.set(PAL.timberPale).multiplyScalar(0.75 + 0.3 * noise3(p.x * 9, p.y * 9, p.z * 9)));
  const g = new Mesh(m.build(), mats.cloth); g.castShadow = g.receiveShadow = true; ctx.solid(g, { tag: 'wood' });
  const b = new Model(br), l = new Model(br); await lantern(b, l, out(0, 0.4, 0.58, new Vector3()), (_p, _n, o) => o.setRGB(1, 1, 1), 0.3); const bm = new Mesh(b.build(), mats.brass), lm = new Mesh(l.build(), glow('#ffc070', 2.4)); ctx.add(bm); ctx.add(lm);
}
