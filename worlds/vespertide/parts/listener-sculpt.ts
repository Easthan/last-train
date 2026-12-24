/** The Listener, as numbers: distance fields for body, cowl, ear and hands, a drawn surface for the face, and the mesher. No three.js here. */
import { fbm3, noise3 } from '../../../src/core/rng';
import { FLOOR, LISTENER } from '../layout';

/** Statue space is world minus this. +X the figure's left, +Y up, +Z the way it faces. */
export const ORIGIN: [number, number, number] = [LISTENER.x, FLOOR, LISTENER.z];
type N = number; export type Sdf = (x: N, y: N, z: N) => N;
export interface Skin { pos: Float32Array; nor: Float32Array; col: Float32Array; idx: Uint32Array }
/** Writes linear rgb for a point: position, normal, cavity (0 deep .. 1 open). */
export type Shade = (x: N, y: N, z: N, nx: N, ny: N, nz: N, open: N, out: Float32Array, o: N) => void;

const abs = Math.abs, min = Math.min, max = Math.max, sqrt = Math.sqrt, exp = Math.exp, PI = Math.PI;
const cl = (x: N) => (x < 0 ? 0 : x > 1 ? 1 : x), sm = (a: N, b: N, x: N) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: N, b: N, t: N) => a + (b - a) * t;
const smin = (a: N, b: N, k: N) => { const h = k - abs(a - b); return h <= 0 ? min(a, b) : min(a, b) - (h * h) / (4 * k); };
const smax = (a: N, b: N, k: N) => -smin(-a, -b, k);
const len3 = (x: N, y: N, z: N) => sqrt(x * x + y * y + z * z);
/** Round cone from a to b. Leaves the fraction along it in capT. */
let capT = 0;
const cap = (x: N, y: N, z: N, ax: N, ay: N, az: N, bx: N, by: N, bz: N, r0: N, r1: N) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = cl((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); capT = t; return len3(px - dx * t, py - dy * t, pz - dz * t) - (r0 + (r1 - r0) * t); };
const box = (x: N, y: N, z: N, hx: N, hy: N, hz: N, r: N) => { const a = abs(x) - hx + r, b = abs(y) - hy + r, c = abs(z) - hz + r; return len3(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r; };
const ell = (x: N, y: N, z: N, a: N, b: N, c: N) => { const k = len3(x / a, y / b, z / c); return (k - 1) * min(a, b, c) * (k < 1 ? 1 : mix(1, 1.25, min(1, k - 1))); };
/** Smooth curve through (x, y…) keys, looked up in a table. */
function curve(keys: N[][], col: N, n = 256) { const x0 = keys[0][0], x1 = keys[keys.length - 1][0], T = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; let k = 0; while (k < keys.length - 2 && x > keys[k + 1][0]) k++; const a = keys[k], b = keys[k + 1], p = keys[k - 1] ?? a, q = keys[k + 2] ?? b, h = b[0] - a[0], t = (x - a[0]) / h; let m0 = (b[col] - p[col]) / (b[0] - p[0]) * h, m1 = (q[col] - a[col]) / (q[0] - a[0]) * h; const s = b[col] - a[col]; if ((a[col] - p[col]) * s <= 0 && k) m0 = 0; if ((q[col] - b[col]) * s <= 0 && k < keys.length - 2) m1 = 0; const t2 = t * t, t3 = t2 * t; T[i] = a[col] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + b[col] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); } return (x: N) => { const f = cl((x - x0) / (x1 - x0)) * n, i = min(n - 1, f | 0); return T[i] + (T[i + 1] - T[i]) * (f - i); }; }

// ---------------------------------------------------------------- frames
type Fr = { o: N[]; x: N[]; y: N[]; z: N[]; s: N };
const unit = (a: N[]) => { const l = len3(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: N[], b: N[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const outOf = (f: Fr, x: N, y: N, z: N): [N, N, N] => [0, 1, 2].map((i) => f.o[i] + f.s * (f.x[i] * x + f.y[i] * y + f.z[i] * z)) as [N, N, N];
const inTo = (f: Fr, g: Sdf): Sdf => { const [ox, oy, oz] = f.o, [a, b, c] = f.x, [d, e, h] = f.y, [i, j, k] = f.z, s = f.s, q = 1 / s; return (x, y, z) => { x = (x - ox) * q; y = (y - oy) * q; z = (z - oz) * q; return g(x * a + y * b + z * c, x * d + y * e + z * h, x * i + y * j + z * k) * s; }; };
/** The head: turned a little to give the sea its left ear, tipped into the hand, looking down at the bell. */
const HEAD: Fr = (() => { const yaw = -0.17, pitch = 0.1, roll = -0.115, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll); const f = (x: N, y: N, z: N) => { let a = x * cr - y * sr, b = x * sr + y * cr; const b2 = b * cp - z * sp, c = b * sp + z * cp; b = b2; const a2 = a * cy + c * sy; return [a2, b, -a * sy + c * cy]; }; return { o: [0.5, 163, 12], x: f(1, 0, 0), y: f(0, 1, 0), z: f(0, 0, 1), s: 0.92 }; })();
export const headToWorld = (x: N, y: N, z: N): [N, N, N] => { const p = outOf(HEAD, x, y, z); return [p[0] + ORIGIN[0], p[1] + ORIGIN[1], p[2] + ORIGIN[2]]; };
/** Hand frames: x across, y out of the palm, z toward the fingers. */
const PALM: Fr = { o: [-39, 84, 89], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], s: 1 };
const CUP: Fr = (() => { const z = unit([-0.3, 0.95, 0.02]), n = unit([-0.55, -0.05, 0.83]), x = unit(cross(n, z)), y = cross(z, x); return { o: [27.5, 153.5, 6], x, y, z, s: 0.92 }; })();
/** Ear frame, inside head space: x toward the cheek, y up, z out of the ear. */
const EAR: Fr = (() => { const z = unit([0.74, 0.03, 0.67]), y0 = unit([-0.08, 1, -0.14]), x = unit(cross(y0, z)); return { o: [17.4, -2.2, 3.4], x: x.map((v) => -v), y: cross(z, x), z, s: 1.0 }; })();

// ---------------------------------------------------------------- interior, in world metres
export const ROOM_R = 9;
export const ROOM = headToWorld(0, 1.5, -4.5);
export const ROOM_FLOOR = ROOM[1] - 5;
/** The ear canal, from outside the shell of the ear to inside the room. */
const earW = (() => { const h = outOf(EAR, 0.4, -2.2, 2.5); return headToWorld(h[0], h[1], h[2]); })();
export const EAR_MOUTH = earW;
export const CANAL_IN: [N, N, N] = (() => { const dx = earW[0] - ROOM[0], dz = earW[2] - ROOM[2], l = Math.hypot(dx, dz); return [ROOM[0] + (dx / l) * 6.5, ROOM_FLOOR + 2.1, ROOM[2] + (dz / l) * 6.5]; })();
export const CANAL_R = 2.05;
const RL = [ROOM[0] - ORIGIN[0], ROOM[1] - ORIGIN[1], ROOM[2] - ORIGIN[2]], C0 = [earW[0] - ORIGIN[0], earW[1] - ORIGIN[1], earW[2] - ORIGIN[2]], C1 = [CANAL_IN[0] - ORIGIN[0], CANAL_IN[1] - ORIGIN[1], CANAL_IN[2] - ORIGIN[2]], C2 = [C0[0] + (C0[0] - C1[0]) * 0.8, C0[1] + (C0[1] - C1[1]) * 0.3, C0[2] + (C0[2] - C1[2]) * 0.8];
const canal: Sdf = (x, y, z) => min(cap(x, y, z, C0[0], C0[1], C0[2], C1[0], C1[1], C1[2], CANAL_R + 0.25, CANAL_R + 0.95), cap(x, y, z, C0[0], C0[1], C0[2], C2[0], C2[1], C2[2], CANAL_R + 0.25, CANAL_R + 2));
const hollow: Sdf = (x, y, z) => min(len3(x - RL[0], y - RL[1], z - RL[2]) - ROOM_R - 0.7, canal(x, y, z));

// ---------------------------------------------------------------- body
/** Rounded ridges with narrow valleys between: folds of heavy cloth. 0..1 */
const pipe = (a: N) => { const s = Math.sin(a); return 0.5 + 1.323 * (sqrt(sqrt(s * s + 0.2)) - 0.6687); };
const SHL = [40, 113, -4], ELL = [70, 80, 20], WRL = [35, 139, 4], ELR = [-68, 78, 16], WRR = [-41, 79.5, 62];
const LM = [mix(ELL[0], WRL[0], 0.56), mix(ELL[1], WRL[1], 0.56), mix(ELL[2], WRL[2], 0.56)];
/** How open the cloth is where body() was last asked: 0 in the bottom of a fold, 1 on its ridge. */
let fold = 1;
export const body: Sdf = (x, y, z) => {
  const ax = abs(x);
  let d = cap(x, y, (z + 6) * 1.28, 0, 56, 0, 0, 110, 0, 37, 32) * 0.88;
  d = smin(d, cap(x, y, z, -37, 114, -5, 37, 114, -5, 15.5, 15.5), 14); d = smin(d, cap(x, y, z, 0, 114, -3, 0, 130, 3, 25, 14), 12);
  d = smin(d, ell(x, y - 106, z - 6, 36, 29, 27), 10);
  // legs under cloth
  let q = cap(ax, y, z, 20, 56, 2, 38, 54, 78, 21, 19.5); q = smin(q, cap(ax, y, z, 38, 54, 78, 37, 2, 80, 19, 17), 9);
  const fl = 1 + 0.12 * (1 - cl(y / 26)) ** 2; q = smin(q, box(x / fl, y - 25, (z - 40) / fl, 45, 32, 45, 14), 15); d = smin(d, q, 13);
  if (y < 24 && z > 60) { const fx = ax - 23; let o = cap(fx, y, z, 0, 9, 72, 1, 4.5, 96, 8.5, 5.6); for (let i = 0; i < 5; i++) o = smin(o, cap(fx, y, z, 6 - i * 3.1, 3, 96, 6.8 - i * 3.3, 2.4, 106 - i * i * 0.45, 2.6, i ? 2.1 : 2.8), 1.1); d = smin(d, o, 1.5); }
  // arms in their sleeves
  let s = cap(x, y, z, SHL[0], SHL[1], SHL[2], ELL[0], ELL[1], ELL[2], 15, 12.5), rib = 0; const wL = s; rib = Math.sin(capT * 17 + y * 0.12) * sm(0.25, 0.75, capT);
  let f = cap(x, y, z, ELL[0], ELL[1], ELL[2], LM[0], LM[1], LM[2], 12.5, 16); if (f < wL) rib = Math.sin(capT * 11 + 1) * (1 - 0.5 * capT); f = smin(f, cap(x, y, z, LM[0] + 2, LM[1] - 3, LM[2] + 2, 66, 70, 32, 13, 10.5), 8);
  f = smax(f, -cap(x, y, z, LM[0] + 2.4, LM[1] - 3, LM[2] + 0.6, WRL[0] - 6, WRL[1] + 11, WRL[2] - 1, 11, 18), 2); s = smin(s, f, 7);
  let r = cap(x, y, z, -SHL[0], SHL[1], SHL[2], ELR[0], ELR[1], ELR[2], 15, 13); const wR = r; if (r < s) rib = Math.sin(capT * 17 + y * 0.1) * sm(0.25, 0.75, capT);
  f = cap(x, y, z, ELR[0], ELR[1], ELR[2], WRR[0], WRR[1], WRR[2], 13, 16); if (f < wR && f < s) rib = Math.sin(capT * 14 + 1.2) * (1 - 0.6 * capT); f = smin(f, cap(x, y, z, WRR[0] - 7, WRR[1] - 5, WRR[2] - 4, -60, 47, 58, 12, 7), 9);
  f = smax(f, -cap(x, y, z, WRR[0] - 0.6, WRR[1], WRR[2] - 1, WRR[0] + 3, WRR[1] + 1, WRR[2] + 32, 12, 17), 2); r = smin(r, f, 7); s = min(s, r);
  const arm = sm(6, -6, s - d); d = smin(d, s, 6);
  fold = 1; if (d > 6 || d < -6.5) return d;
  // cloth
  const wob = noise3(x * 0.035, y * 0.022, z * 0.035, 3);
  const skirt = sm(64, 38, y) * sm(101, 95, z) * (1 - arm * 0.6); let g = 0;
  if (skirt > 0) { const a = Math.atan2(x, z + 14) * 118 + wob * (4 + 5 * cl(1 - y / 40)); const big = 0.78 + 0.22 * Math.sin(a * 0.19 + 1); const v = pipe((a * PI) / 13.5); g += skirt * (v - 0.8) * 11 * big * mix(1, 0.62, sm(0, 45, y)); fold = mix(1, sm(0.52, 0.92, v), skirt); }
  const lap = sm(28, 50, y) * (1 - sm(72, 90, y)) * sm(0, 26, z) * sm(33, 20, ax) * (1 - arm); if (lap > 0) { const v = pipe(((y - 0.02 * x * x + wob * 4) * PI) / 12); g += lap * (v - 0.74) * 4.6; fold = min(fold, mix(1, sm(0.54, 0.86, v), lap)); }
  const thigh = sm(46, 60, y) * (1 - sm(80, 92, y)) * sm(16, 34, z) * sm(94, 80, z) * sm(16, 28, ax) * (1 - arm); if (thigh > 0) { const v = pipe(((z * 0.75 + ax * 0.45 + wob * 6) * PI) / 15); g += thigh * (v - 0.74) * 3.0; fold = min(fold, mix(1, sm(0.54, 0.86, v), thigh)); }
  const chest = sm(66, 84, y) * sm(-10, 4, z) * sm(47, 33, ax) * (1 - arm); if (chest > 0) { const v = pipe(((y - 0.021 * x * x + x * 0.1 + wob * 3) * PI) / 11.5); g += chest * (v - 0.74) * 4.2; fold = min(fold, mix(1, sm(0.54, 0.86, v), chest)); }
  g += arm * (pipe(rib * 1.6 + 0.8) - 0.7) * 2.4 + arm * 0.6 * Math.sin((x - y) * 0.33 + wob * 4);
  return (d - g + 0.7 * fbm3(x * 0.05, y * 0.05, z * 0.05, 2, 7)) * 0.86;
};

// ---------------------------------------------------------------- cowl: a bell, worn
const cowlR = curve([[-38, 33.5], [-34, 30], [-30, 26.8], [-24, 23.4], [-16, 21.2], [-6, 20.1], [4, 19.8], [12, 19], [17, 17.4], [21, 14], [23.6, 9.4], [25.4, 4.6], [27, 2.4]], 1);
/** Half width of the opening round the face; closes above in an ogee point. */
const faceO = curve([[-40, -2.5], [-36, -1.6], [-32, 0.6], [-29, 4.2], [-26, 8], [-22, 10.8], [-14, 12.7], [-6, 13.7], [2, 13.8], [8, 13.1], [12, 11.4], [15, 8.6], [17, 5.8], [19, 2.6], [20.6, 0], [24, -5]], 1);
const cowlH: Sdf = (x, y, z) => {
  const zz = (z - 0.6) * (z > 0.6 ? 1 + 0.42 * sm(-14, -36, y) : 1), rr = sqrt(x * x + zz * zz), a = Math.atan2(x, zz); let d = y > 26.6 ? len3(x, y - 26.6, zz) - 2.4 : (rr - cowlR(y)) * 0.82; d = smin(d, len3(x, y - 29.6, zz) - 2.2, 0.8);
  if (d > 8 || d < -14 || y < -42) return y < -42 ? max(d, -36 - y) : d;
  const cloth = sm(12, -12, y), w = noise3(x * 0.06, y * 0.05, z * 0.06, 5); d -= cloth * (pipe(a * 8 + w * 1.6 + y * 0.012) - 0.7) * 2.1 * (0.7 + 0.3 * Math.sin(a * 3 + 2));
  // bell mouldings
  d -= 0.55 * exp(-(((y - 13.4) / 0.7) ** 2)) + 0.4 * exp(-(((y - 15.3) / 0.45) ** 2)) + 0.45 * exp(-(((y - 22.2) / 0.6) ** 2));
  { const hem = -35 - 0.5 * Math.cos(a * 16); d -= 1.3 * bell1(y - hem - 1.2, 1.3); d = smax(d, hem - y, 1.2); }
  const o = (abs(x) - faceO(y)) * 0.85, back = mix(1, 8, sm(-27, -12, y)), skin = d; if (z > -4) { d = smax(d, -max(o, back - z), 1); if (z > back - 2) d = smin(d, sqrt((o - 0.7) ** 2 + (skin - 0.15) ** 2) - 0.95, 0.5); }
  if (y < -22 && z > 5) { const cr = cowlR(-32) + 0.4; d = smin(d, ell(x, y + 32.2, z - cr / 1.36, 2.6, 3.1, 1.5), 0.6); }
  const ex = x - 19.5, ey = (y + 2.2) * 0.72, ez = z - 4.4; d = smax(d, -(len3(ex, ey, ez) - 7.6), 2.2);
  return d;
};
const cowlF = inTo(HEAD, cowlH);
export const cowl: Sdf = (x, y, z) => { const d = cowlF(x, y, z); return d > 6 ? d : smax(d, -hollow(x, y, z), 0.5); };
// ---------------------------------------------------------------- the ear
const earE: Sdf = (u, v, w) => {
  const b = 9.6, a = 6.3 * (1 + 0.2 * (v / b)), q = sqrt((u / a) ** 2 + (v / b) ** 2), an = Math.atan2(v / b, u / a), back = an < -0.6 ? an + 2 * PI : an; // 0 front, up, 3.14 back, 4.7 lobe
  const w0 = -1.2 + 2.1 * q * q, rim = (q - 1) * 7;
  let d = smax(rim, abs(w - w0) - 1.0, 1.2);
  d = smin(d, cap(u, v, w, -0.5, -0.5, -0.8, 1.5, 0, -8, 3.6, 6.5), 2);
  const hw = sm(-0.3, 0.35, back) * (1 - sm(4.2, 4.9, back)); d = smin(d, sqrt(((q - 0.95) * 7) ** 2 + (w - 1.55 - 0.35 * Math.sin(back)) ** 2) - (0.25 + 1.15 * hw), 0.45);
  const aw = sm(1.7, 2.3, back) * (1 - sm(4.6, 5.3, back)); d = smin(d, sqrt(((q - 0.585) * 7) ** 2 + (w - 0.75) ** 2) - (0.1 + 1.1 * aw), 0.7);
  d = smin(d, cap(u, v, w, 5.5, 2.2, 1.2, 0.2, 0.6, 0, 1.15, 0.7), 0.6);
  d = smin(d, ell(u - 0.3, v + 8.6, w - 0.5, 3.2, 2.9, 1.5), 1.2);
  d = smax(d, -ell(u - 0.2, v + 2.3, w - 1.6, 3.7, 3.9, 3.2), 0.9);
  d = smin(d, ell(u - 5, v + 2.6, w - 0.9, 1.7, 2.2, 1.5), 0.8); d = smin(d, ell(u + 0.2, v + 6.4, w - 0.7, 1.7, 1.2, 1.2), 0.8);
  return d * 0.9;
};
const earF = inTo(HEAD, inTo(EAR, earE));
export const ear: Sdf = (x, y, z) => { const d = earF(x, y, z); return d > 5 ? d : smax(d, -hollow(x, y, z), 0.4); };

// ---------------------------------------------------------------- hands
const FING = [[-9.4, 0.95, 3.0, -0.07], [-3.15, 1.06, 3.15, -0.02], [3.1, 1.0, 3.0, 0.03], [8.9, 0.8, 2.65, 0.1]], PH = [12, 7.6, 5.8];
/** A hand, palm up. side 1: thumb at -x (a right hand); -1: mirrored. curl: angle added at each joint. */
function handOf(side: N, curl: N[], spread: N): Sdf {
  const seg: N[][] = []; FING.forEach(([fx, L, r, fan], i) => { let px = fx, py = -3.1 - (i === 3 ? 0.4 : 0), pz = i === 0 ? 11.5 : i === 3 ? 9.5 : 12.5, a = 0; for (let j = 0; j < 3; j++) { a += curl[j] * (1 + 0.12 * (i - 1.5)); const l = PH[j] * L, qx = px + Math.sin(fan * spread) * l, qy = py + Math.sin(a) * l, qz = pz + Math.cos(a) * l * Math.cos(fan); seg.push([px, py, pz, qx, qy, qz, r * (1 - 0.09 * j), r * (1 - 0.09 * (j + 1) - (j === 2 ? 0.06 : 0))]); px = qx; py = qy; pz = qz; } });
  return (x, y, z) => {
    x *= side; if (y > 40) return y - 25;
    const nar = 1 - 0.2 * sm(-2, -15, z); let d = box(x / nar, y + 3.5, z + 0.5, 12.2, 4.4, 13.8, 4);
    d = smin(d, ell(x + 7.6, y + 1.9, z + 4.5, 6, 4, 9.5), 2.5); d = smin(d, ell(x - 8, y + 2.1, z + 5, 5, 3.6, 9.5), 2.5);
    d = smax(d, -(len3(x, y - 46, z - 1) - 46.15), 2.2);
    d = smin(d, cap(x * 0.86, y * 1.08, z, 0, -4.6, -10, 0, -5.6, -44, 6.9, 7.6), 4);
    let f = 1e3; for (let i = 0; i < 4; i++) { let e = 1e3; for (let j = 0; j < 3; j++) { const s = seg[i * 3 + j]; e = smin(e, cap(x, y, z, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7]), 0.5); } f = smin(f, e, 0.35); } d = smin(d, f, 1.7);
    let t = cap(x, y, z, -8, -4, -7, -15.5, -2.2, 3, 4, 3.3); t = smin(t, cap(x, y, z, -15.5, -2.2, 3, -18.3, 0.2, 10.5, 3.3, 2.9), 0.8); t = smin(t, cap(x, y, z, -18.3, 0.2, 10.5, -18.5, 2.8, 16.6, 2.9, 2.2), 0.6); d = smin(d, t, 2);
    if (d < 1.5 && d > -1.5 && y > -3) { // the lines of the palm, and the joints of the fingers
      const heart = z - 6.6 - 0.035 * (x - 6) * (x - 6) + 0.12 * x, head = z - 1.8 + 0.2 * x + 0.012 * x * x, life = Math.hypot(x + 11, (z + 5) * 0.86) - 8.6; const on = sm(11.8, 9.5, abs(x));
      const c = max(exp(-((heart / 0.8) ** 2)) * sm(-7, -4, x), exp(-((head / 0.75) ** 2)) * sm(8, 4, x), z > -14 && x > -11 ? exp(-((life / 0.8) ** 2)) : 0) * on * sm(14, 11, z); d += 0.5 * c;
      if (z > 11) d += 0.22 * (exp(-(((z - 13.3) / 0.8) ** 2)) + exp(-(((z - 24.4 + abs(x + 1) * 0.12) / 0.8) ** 2)));
    }
    return d;
  };
}
// ---------------------------------------------------------------- throne: stone courses, a stepped back that runs into the wall
const alcove = (u: N, v: N, w: N, h: N) => { const t = cl(v / h), hw = w * (t < 0.55 ? 1 : 1 - Math.pow((t - 0.55) / 0.45, 1.6)); return max(abs(u) - hw, -v, v - h); };
export const throne: Sdf = (x, y, z) => {
  const ax = abs(x), lean = y * 0.03; let d = box(ax - 73, y - 30, z - 2, 16 - lean, 36, 46 - lean, 2.5);
  d = min(d, sqrt((ax - 73) ** 2 + (y - 64) ** 2) > 30 ? 9 : max(sqrt((ax - 73) ** 2 + (y - 63) ** 2) - 13.5, abs(z - 2) - 48.5));
  d = min(d, box(x, y - 60, z + 56, 88 - y * 0.22, 98, 30, 3)); d = min(d, smax((ax - (y < 142 ? 51 : 51 * sqrt(max(0, 1 - ((y - 142) / 60) ** 2)))) * (y < 142 ? 1 : 0.7), max(y - 201, abs(z + 60) - 26), 4));
  d = min(d, box(x, y + 1, z - 34, 66, 8, 88, 2.5)); d = min(d, box(x, y + 4, z - 40, 78, 7, 94, 2.5));
  if (d < 4) { const cz = ((z + 200) % 18) - 9, cy = y - 12; if (abs(z - 2) < 40) d = smax(d, -max(alcove(cz, cy, 5.2, 34), ax < 82 ? 9 : 85.5 - ax), 0.8); const cx = ((x + 220) % 22) - 11; if (y > 78 && ax > 46) d = smax(d, -max(alcove(cx, y - 84, 6, 44), -30 - z), 0.8); if (z > 40) d = smax(d, -max(alcove(ax - 73, y - 8, 8, 40), 46 - z), 0.8); const c = abs(((y + 60) % 9) - 4.5) - 4.15; if (c > 0) d += c * 0.9; }
  return (d + 1.0 * fbm3(x * 0.07, y * 0.07, z * 0.07, 2, 17)) * 0.9;
};
// ---------------------------------------------------------------- the disc: rings of sound spreading from the ear, one great piece gone
export const DISC = { y: 162, z: -22, r: 56, ear: [18, 160] };
const rings = (x: N, y: N) => { const e = Math.hypot(x, y - DISC.y); if (e > DISC.r - 3.8) return 1.5 * sm(DISC.r - 3.8, DISC.r - 3, e); const d = Math.hypot(x - DISC.ear[0], y - DISC.ear[1]); return 1.7 * Math.pow(0.5 + 0.5 * Math.cos((d * PI * 2) / 7.8), 1.5) * sm(8, 16, d); };
export const disc: Sdf = (x, y, z) => {
  const dx = x, dy = y - DISC.y, e = sqrt(dx * dx + dy * dy); let d = max(e - DISC.r, 11 - e); const zz = z - DISC.z; if (abs(zz) > 9 || d > 8) return max(d, abs(zz) - 3.5);
  const n = noise3(x * 0.11, y * 0.11, 2, 41) * 5 + noise3(x * 0.32, y * 0.32, z * 0.25, 42) * 2.2, u = dx * -0.62 + dy * 0.78, v = abs(dx * 0.78 + dy * 0.62 + 3); // u runs out through the piece knocked from its shoulder
  const wedge = min(12 + (u - 24) * 0.4 - v + n, u - 27 + n * 0.7), chip = min(9 - Math.hypot(dx - 44, dy - 34) + n * 0.8, 9); d = max(d, wedge, chip);
  return max(d, zz - rings(x, y) - 0.35 * noise3(x * 0.2, y * 0.2, 0, 4), -4.5 - zz) * 0.8;
};
export const shadeDisc: Shade = (x, y, z, _nx, ny, nz, open, o, i) => { stone(x, y, z, ny, 0.35 + open * 0.7, 0.4, o, i); const rp = rings(x, y), k = Math.round(Math.hypot(x - DISC.ear[0], y - DISC.ear[1]) / 7.8), rim = Math.hypot(x, y - DISC.y) > DISC.r - 3.4; for (let c = 0; c < 3; c++) o[i + c] *= 0.55 + 0.45 * cl(rp); if (nz > 0.45) gild(x * 0.7, y * 0.7, z, rim ? 0.85 : k % 3 === 1 ? 0.95 * sm(0.55, 1.2, rp) : 0, o, i); };
/** The first solid thing below a point of the statue (statue space), or null. */
export const landing = (f: Sdf, x: N, y: N, z: N, to = 0): N | null => { for (let i = 0; i < 90 && y > to; i++) { const d = f(x, y, z); if (d < 0.05) return y; y -= max(0.1, d * 0.8); } return null; };
export const palmHand = inTo(PALM, handOf(1, [0.1, 0.3, 0.32], 1)), cupHand = inTo(CUP, handOf(-1, [0.2, 0.36, 0.36], -0.7));

// ---------------------------------------------------------------- the face, drawn as a surface in head space
const FK = [ // t, y, half width, depth, how far the jaw climbs toward the ear
  [0, -37, 13, 9, 0], [0.08, -30, 12, 8, 2], [0.15, -25.6, 10.5, 8.4, 6], [0.2, -24.9, 10.2, 12.4, 8.5], [0.235, -24.2, 11.1, 15.4, 8.5], [0.28, -22, 12, 16.7, 7], [0.36, -17.6, 13.1, 16.6, 3.6], [0.46, -12, 14.1, 16.8, 1], [0.58, -5, 15, 17, 0], [0.7, 1.5, 15.3, 16.8, 0], [0.82, 8, 15.1, 16.8, 0], [0.92, 14, 14.4, 15.5, 0], [1, 20, 12.6, 12.4, 0]];
const kY = curve(FK, 1), kW = curve(FK, 2), kF = curve(FK, 3), kJ = curve(FK, 4);
const nH = curve([[-11.6, 0], [-10.7, 1.2], [-9.9, 3.9], [-9, 5.7], [-8, 5.9], [-6, 5.15], [-3, 3.95], [0, 2.95], [2.4, 2.3], [5, 1.45], [8, 0.5], [11, 0]], 1), nW = curve([[-11.6, 2.6], [-9.5, 2.55], [-8, 2.65], [-6, 2.3], [-3, 1.85], [0, 1.6], [2.4, 1.75], [5, 2.7], [8, 4.4], [11, 6]], 1);
const yBrow = curve([[0, 4.2], [2.2, 4.6], [5, 6.3], [8, 7.1], [11, 6.2], [14, 3.4], [17, 0]], 1);
const G = (a: N, b: N) => exp(-a * a - b * b), bell1 = (v: N, w: N) => { v /= w; return exp(-v * v); };
const MW = 5.2;
export const lidLine = (ax: N) => { const q = (ax - 6.9) / 4.5; return -1.15 - 1.2 * (1 - q * q) + 0.18 * q; };
const mouth = (ax: N) => -14.85 + 0.6 * (ax / MW) ** 2 - 0.14 * bell1(ax, 0.9) + 0.12 * bell1(ax - 1.9, 1.1);
/** 0 stone, >0 how much gold leaf. Set by relief(). */
let gold = 0, groove = 0;
function relief(x: N, y: N): N {
  const ax = abs(x); let z = 0; gold = 0; groove = 0;
  // brow and the hollow under it
  const yb = yBrow(ax), under = sm(yb + 0.7, yb - 2.6, y), sock = sm(1.5, 3.6, ax) * (1 - sm(11, 14.6, ax)) * under * (1 - sm(-2.5, -7, y));
  z += 0.85 * exp(-(((y - yb - 0.5) / 1.7) ** 2)) * (1 - sm(11, 14.5, ax)) - 2.35 * sock - 0.45 * G((ax - 3.4) / 1.4, (y - 1.4) / 2.2);
  // nose, straight from the forehead
  { const h = nH(y), k = ax / nW(y), k2 = k * k; z += h / (1 + k2 * k * 1.15); z += 2.0 * G((ax - 3.05) / 1.25, (y + 9.1) / 1.25) - 0.55 * G((ax - 4.9) / 0.7, (y + 9) / 1.7) - 0.9 * G((ax - 1.75) / 0.8, (y + 10.4) / 0.55); groove = max(groove, 0.95 * G((ax - 1.8) / 0.85, (y + 10.35) / 0.5)); }
  // closed eyes
  { const q = (ax - 6.9) / 4.5, e = 1 - ((ax - 6.9) / 5.1) ** 2 - ((y + 0.35) / 3.7) ** 2; if (e > 0) z += 2.75 * Math.pow(e, 0.9);
    const m = sm(1.1, 0.72, abs(q)); if (m > 0) { const yl = lidLine(ax), yc = 2.05 - 2.35 * q * q + 0.35 * q, lid = sm(yl - 0.3, yl + 0.34, y) * (1 - sm(yc - 0.5, yc + 0.5, y)); z += m * (0.6 * lid + 0.26 * bell1(y - yl - 0.5, 0.42) - 0.55 * bell1(y - yl + 0.34, 0.36) - 0.3 * bell1(y - yc - 0.1, 0.55) + 0.1 * bell1(y - yl + 1.35, 0.6)); gold = max(gold, m * lid * (0.12 + 0.88 * sm(yl + 1.3, yl + 0.5, y))); groove = max(groove, m * (0.95 * bell1(y - yl + 0.3, 0.34) + 0.24 * bell1(y - yc - 0.1, 0.45))); }
    z -= 0.35 * G((ax - 12) / 0.9, (y + 1.1) / 0.7); }
  // cheeks
  z += 1.35 * G((ax - 10.2) / 3.9, (y + 4.7) / 3.3) + 0.95 * G((ax - 7.6) / 4, (y + 8.6) / 4.2) - 1.25 * G((ax - 10.6) / 3.1, (y + 13.6) / 4) - 0.9 * G((ax - 14) / 2, (y - 7) / 5) - 0.4 * G((ax - 5.9 - (-11 - y) * 0.35) / 0.8, (y + 11.4) / 2.2);
  // mouth
  { const ym = mouth(ax), u = ax / MW, w = max(0, 1 - Math.pow(u, 2.1)); z += 1.65 * G(ax / 6.3, (y + 14.6) / 4.7);
    const up = 2.25 * Math.pow(max(0, 1 - Math.pow(u, 1.55)), 0.9) * (1 - 0.2 * bell1(ax, 0.85)), lo = 2.75 * Math.pow(w, 0.75), on = sm(1.02, 0.88, u);
    const a = (y - ym) / max(up, 0.25), b = (ym - y) / max(lo, 0.25); if (a > 0 && a < 1.25) z += on * 0.95 * max(0, Math.sin(PI * min(1, a * 0.72 + 0.16))) * (1 - sm(0.75, 1.25, a)); if (b > 0 && b < 1.2) z += on * 1.32 * Math.pow(max(0, Math.sin(PI * min(1, b * 0.86 + 0.1))), 0.75);
    z -= sm(1.1, 0.95, u) * 0.85 * bell1(y - ym, 0.27) + 0.65 * G((ax - MW - 0.25) / 0.85, (y - ym) / 0.85); if (a < 1.02 && b < 1.02 && u < 1) gold = max(gold, on * 0.36 * sm(0, 0.35, min(1.06 - a, 1.06 - b))); groove = max(groove, sm(1.1, 0.95, u) * bell1(y - ym, 0.28));
    z -= 0.42 * bell1(ax, 0.75) * sm(-13.4, -12.4, y) * (1 - sm(-11.4, -10.6, y)) - 0.22 * bell1(ax - 1.35, 0.45) * sm(-13.4, -12.4, y) * (1 - sm(-11.4, -10.6, y)); }
  z += -1.15 * G(ax / 4.2, (y + 18.9) / 1.15) + 1.55 * G(ax / 3.7, (y + 22) / 2.2);
  // the band across the brow, and its one stone
  { const t = y - 0.035 * ax * ax * -0.35, a = sm(12.1, 12.45, t) * (1 - sm(15.7, 16.05, t)); z += 0.75 * a + 0.3 * (bell1(t - 12.6, 0.3) + bell1(t - 15.5, 0.3)); gold = max(gold, a * 0.95); const st = 1 - (ax / 1.5) ** 2 - ((t - 13.9) / 2) ** 2; if (st > 0) { z += 1.5 * sqrt(st); } groove = max(groove, a * 0.7 * bell1(((ax + 1.35) % 2.7) - 1.35, 0.24) * sm(12.9, 13.1, t) * (1 - sm(15, 15.2, t))); }
  return z;
}
/** Bend the rows of the mesh so they run along the lash line, the crease, and the edges of the lips. */
function follow(ax: N, y: N): N {
  if (y > -8 && y < 6) { const m = sm(0.4, 2.6, ax) * (1 - sm(11.2, 14, ax)); if (m <= 0) return y; const q = max(-1.02, min(1.02, (ax - 6.9) / 4.5)), l = -1.15 - 1.2 * (1 - q * q) + 0.18 * q, c = max(l + 1.3, 2.05 - 2.35 * q * q + 0.35 * q), r = y < -2 ? mix(-8, l, (y + 8) / 6) : y < 1.6 ? mix(l, c, (y + 2) / 3.6) : mix(c, 6, (y - 1.6) / 4.4); return mix(y, r, m); }
  if (y < -10.8 && y > -20) { const m = 1 - sm(5, 8.5, ax), u = min(1, ax / MW), ym = mouth(min(ax, MW)), a = ym + max(1, 2.25 * Math.pow(max(0, 1 - Math.pow(u, 1.55)), 0.9) * (1 - 0.2 * bell1(ax, 0.85))), b = ym - max(1, 2.75 * Math.pow(max(0, 1 - Math.pow(u, 2.1)), 0.75)), r = y > -12.6 ? mix(a, -10.8, (y + 12.6) / 1.8) : y > -14.8 ? mix(ym, a, (y + 14.8) / 2.2) : y > -17.5 ? mix(b, ym, (y + 17.5) / 2.7) : mix(-20, b, (y + 20) / 2.5); return mix(y, r, m); }
  return y;
}
/** Point of the face at angle th (0 = front) and height t (0 neck .. 1 hairline). */
function faceAt(th: N, t: N, o: N[]) { const s = Math.sin(th), c = Math.cos(th), W = kW(t), F = kF(t), n = mix(2.05, 2.45, sm(0.25, 0.55, t)); const r = Math.pow(Math.pow(abs(s) / W, n) + Math.pow(abs(c) / F, n), -1 / n) * (1 - 0.14 * sm(1.0, 1.35, abs(th)) * sm(0.42, 0.24, t)), y = follow(abs(r * s), kY(t)) + kJ(t) * Math.pow(1 - c, 1.15); o[0] = r * s; o[1] = y; o[2] = r * c + (t > 0.17 ? relief(r * s, y) * sm(1.45, 1.1, abs(th)) * sm(0.17, 0.24, t) : ((gold = 0), (groove = 0), 0)); }
/** Rows of the face, packed where the lids and the lips are. */
const rowT = (() => { const n = 400, w = (t: N) => 0.55 + 2.1 * Math.exp(-(((t - 0.655) / 0.075) ** 2)) + 1.7 * Math.exp(-(((t - 0.415) / 0.05) ** 2)) + 0.7 * Math.exp(-(((t - 0.52) / 0.035) ** 2)) + 0.6 * Math.exp(-(((t - 0.91) / 0.05) ** 2)), acc = [0]; for (let i = 0; i < n; i++) acc.push(acc[i] + w((i + 0.5) / n)); return (v: N) => { const q = v * acc[n]; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (acc[m] <= q) a = m; else b = m; } return (a + (q - acc[a]) / (acc[b] - acc[a])) / n; }; })();
export function faceSkin(nx: N, ny: N, shade: (gold: N, groove: N, x: N, y: N, z: N, out: Float32Array, o: N) => void, rows?: { from: N; to: N }, into?: Skin): Skin {
  const n1 = nx + 1, V = n1 * (ny + 1), S = into ?? { pos: new Float32Array(V * 3), nor: new Float32Array(V * 3), col: new Float32Array(V * 3), idx: new Uint32Array(nx * ny * 6) }, p = [0, 0, 0], h = HEAD, TH = 1.42, TR = 1.12, A = S.pos;
  for (let j = rows?.from ?? 0; j <= (rows?.to ?? ny); j++) { const t = rowT(j / ny); for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1, k = j * n1 + i; faceAt((u > 0 ? TR : TH) * u * (0.72 + 0.28 * u * u), t, p); A.set(outOf(h, p[0], p[1], p[2]), k * 3); shade(gold, groove, p[0], p[1], p[2], S.col, k * 3);
    if (i < nx && j < ny) { const q = (j * nx + i) * 6, c = k + 1, d = k + n1, f = d + 1; S.idx[q] = k; S.idx[q + 1] = c; S.idx[q + 2] = f; S.idx[q + 3] = k; S.idx[q + 4] = f; S.idx[q + 5] = d; }
  } }
  if ((rows?.to ?? ny) >= ny) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = (j * n1 + max(0, i - 1)) * 3, b = (j * n1 + min(nx, i + 1)) * 3, c = (max(0, j - 1) * n1 + i) * 3, d = (min(ny, j + 1) * n1 + i) * 3, ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[d] - A[c], vy = A[d + 1] - A[c + 1], vz = A[d + 2] - A[c + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = len3(x, y, z) || 1, k = (j * n1 + i) * 3; S.nor[k] = x / l; S.nor[k + 1] = y / l; S.nor[k + 2] = z / l; }
  return S;
}

// ---------------------------------------------------------------- surface nets, in slices
/** Mesh a distance field over a box. Yields often, so the caller can hand frames back. */
export function* mesher(f: Sdf, lo: N[], hi: N[], h: N, shade: Shade, reach = 5): Generator<void, Skin> {
  const B = 4, bx = Math.ceil((hi[0] - lo[0]) / h / B), by = Math.ceil((hi[1] - lo[1]) / h / B), bz = Math.ceil((hi[2] - lo[2]) / h / B), nx = bx * B, ny = by * B, nz = bz * B, D = new Float32Array(nx * ny * nz), live = new Uint8Array(bx * by * bz), R = B * h * 0.5 * 1.7321 * 1.12 + h; const [x0, y0, z0] = lo; let work = 0;
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
    const cx = x0 + (i * B + 1.5) * h, cy = y0 + (j * B + 1.5) * h, cz = z0 + (k * B + 1.5) * h, d = f(cx, cy, cz), on = abs(d) < R; live[(k * by + j) * bx + i] = on ? 1 : 0;
    for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) { let q = ((k * B + c) * ny + j * B + b) * nx + i * B; const y = y0 + (j * B + b) * h, z = z0 + (k * B + c) * h; if (on) for (let a = 0; a < B; a++) D[q++] = f(x0 + (i * B + a) * h, y, z); else D.fill(d, q, q + B); }
    if ((work += on ? 64 : 2) > 900) { work = 0; yield; }
  }
  const pos: N[] = [], idx: N[] = [], at = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny;
  const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7], O = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (c & 1) * sx + ((c >> 1) & 1) * sy + ((c >> 2) & 1) * sz);
  const L = (i: N, j: N, k: N) => i < bx && j < by && k < bz && live[(k * by + j) * bx + i];
  for (let kb = 0; kb < bz; kb++) for (let jb = 0; jb < by; jb++) for (let ib = 0; ib < bx; ib++) {
    if (!(L(ib, jb, kb) || L(ib + 1, jb, kb) || L(ib, jb + 1, kb) || L(ib, jb, kb + 1) || L(ib + 1, jb + 1, kb) || L(ib + 1, jb, kb + 1) || L(ib, jb + 1, kb + 1) || L(ib + 1, jb + 1, kb + 1))) continue; work += 64;
    for (let k = kb * B; k < min(kb * B + B, nz - 1); k++) for (let j = jb * B; j < min(jb * B + B, ny - 1); j++) for (let i = ib * B; i < min(ib * B + B, nx - 1); i++) {
      const c = (k * ny + j) * nx + i; let m = 0; for (let e = 0; e < 8; e++) if (D[c + O[e]] < 0) m |= 1 << e; if (m === 0 || m === 255) continue;
      let X = 0, Y = 0, Z = 0, n = 0; for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1]; if (((m >> a) & 1) === ((m >> b) & 1)) continue; const da = D[c + O[a]], t = da / (da - D[c + O[b]]); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; Z += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++; }
      at[c] = pos.length / 3; pos.push(x0 + (i + X / n) * h, y0 + (j + Y / n) * h, z0 + (k + Z / n) * h);
    }
    if (work > 9000) { work = 0; yield; }
  }
  const V = pos.length / 3, P = new Float32Array(pos), Nn = new Float32Array(V * 3), C = new Float32Array(V * 3), e = h * (h > 1.5 ? 0.95 : 0.6); yield;
  for (let i = 0; i < V; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], d = f(x, y, z), gx = f(x + e, y, z) - d, gy = f(x, y + e, z) - d, gz = f(x, y, z + e) - d, l = len3(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const k = max(-h * 0.5, min(h * 0.5, (d * e) / l)); x -= gx * k; y -= gy * k; z -= gz * k; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; Nn[i * 3] = gx; Nn[i * 3 + 1] = gy; Nn[i * 3 + 2] = gz;
    const open = cl(f(x + gx * reach * 0.35, y + gy * reach * 0.35, z + gz * reach * 0.35) / (reach * 0.35)) * 0.55 + cl(f(x + gx * reach, y + gy * reach, z + gz * reach) / reach) * 0.45; shade(x, y, z, gx, gy, gz, open, C, i * 3); if (i % 150 === 149) yield;
  }
  const quad = (a: N, b: N, c: N, d: N, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (!flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let kb = 0; kb < bz; kb++) for (let jb = 0; jb < by; jb++) for (let ib = 0; ib < bx; ib++) {
    let any = false; for (let c = 0; c < 8 && !any; c++) any = !!L(ib + (c & 1), jb + ((c >> 1) & 1), kb + (c >> 2)); if (!any) continue; work += 64;
    for (let k = max(1, kb * B); k < min(kb * B + B, nz - 1); k++) for (let j = max(1, jb * B); j < min(jb * B + B, ny - 1); j++) for (let i = max(1, ib * B); i < min(ib * B + B, nx - 1); i++) {
      const c = (k * ny + j) * nx + i; if (at[c] < 0) continue; const s = D[c] < 0; if (s !== D[c + sx] < 0) quad(at[c], at[c - sy], at[c - sy - sz], at[c - sz], s); if (s !== D[c + sy] < 0) quad(at[c], at[c - sz], at[c - sz - sx], at[c - sx], s); if (s !== D[c + sz] < 0) quad(at[c], at[c - sx], at[c - sx - sy], at[c - sy], s);
    } if (work > 20000) { work = 0; yield; }
  }
  return { pos: P, nor: Nn, col: C, idx: new Uint32Array(idx) };
}
export const run = (g: Generator<void, Skin>) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

// ---------------------------------------------------------------- colour (linear)
const hex = (s: string) => [1, 3, 5].map((i) => Math.pow(parseInt(s.slice(i, i + 2), 16) / 255, 2.2)), BONE = hex('#e2d3b0'), DARK = hex('#8a7a62'), RUST = hex('#b98a5a'), VERD = hex('#3f8a74'), CRUST = hex('#d08a78'), CRUST2 = hex('#e8dccb'), GOLD = hex('#e3ad3e').map((v) => v * 1.12);
const put = (o: Float32Array, i: N, c: N[], t: N) => { o[i] += (c[0] - o[i]) * t; o[i + 1] += (c[1] - o[i + 1]) * t; o[i + 2] += (c[2] - o[i + 2]) * t; };
/** Limestone in beds, stained in the folds, worn pale on what sticks out, crusted where things can settle. */
export function stone(x: N, y: N, z: N, ny: N, open: N, crust: N, o: Float32Array, i: N) {
  const n = fbm3(x * 0.045, y * 0.045, z * 0.045, 2, 11), bed = y * 0.33 + n * 2.2 + x * 0.012, s = 0.5 + 0.5 * Math.sin(bed) * Math.sin(bed * 0.37 + 1); o[i] = BONE[0]; o[i + 1] = BONE[1]; o[i + 2] = BONE[2];
  put(o, i, RUST, 0.36 * sm(0.55, 1, s)); put(o, i, DARK, 0.4 * sm(0.4, 0, s)); const cav = 1 - open; put(o, i, VERD, 0.75 * sm(0.3, 0.75, cav + n * 0.35)); const k = 0.24 + 0.76 * sm(0.05, 0.8, open); o[i] *= k; o[i + 1] *= k; o[i + 2] *= k;
  if (crust > 0 && ny > 0.35) { const c = noise3(x * 0.3, y * 0.3, z * 0.3, 9); put(o, i, c > 0.3 ? CRUST : CRUST2, crust * 0.8 * sm(0.4, 0.8, ny) * sm(0.2, 0.42, c + n * 0.9)); }
}
export const gild = (x: N, y: N, z: N, a: N, o: Float32Array, i: N) => { const w = fbm3(x * 0.35, y * 0.22, z * 0.35, 2, 31); put(o, i, GOLD, a * sm(-0.42, 0.02, w + 0.12)); };
export const shadeBody: Shade = (x, y, z, _nx, ny, _nz, open, o, i) => { body(x, y, z); stone(x, y, z, ny, min(1, 0.3 + open * 0.8) * (0.2 + 0.8 * fold), 0.85 * sm(20, 60, y), o, i); };
export const shadeThrone: Shade = (x, y, z, _nx, ny, _nz, open, o, i) => { stone(x, y, z, ny, open, 0.55, o, i); for (let k = 0; k < 3; k++) o[i + k] *= 0.8; };
export const headToStatue = (x: N, y: N, z: N) => outOf(HEAD, x, y, z);
export const shadeCowl: Shade = (x, y, z, _nx, ny, _nz, open, o, i) => { stone(x, y, z, ny, open, 0.25, o, i); const h = HEAD, q = 1 / h.s, a = (x - h.o[0]) * q, b = (y - h.o[1]) * q, c = (z - h.o[2]) * q, X = a * h.x[0] + b * h.x[1] + c * h.x[2], Y = a * h.y[0] + b * h.y[1] + c * h.y[2], Z = a * h.z[0] + b * h.z[1] + c * h.z[2]; const e = (abs(X) - faceO(Y)) * 0.85; const rim = Z > 0 ? sm(2.7, 0.8, abs(e - 0.7)) : 0, band = max(bell1(Y - 13.4, 0.9), bell1(Y - 15.3, 0.6), bell1(Y - 22.2, 0.8), sm(27, 28, Y)); gild(x, y, z, min(1, max(sm(1.35, 1, len3(X / 2.8, (Y + 32.2) / 3.3, (Z - 21) / 6)), rim * (Z > 6 || Y < -20 ? 1 : 0.4), band, bell1(Y + 33.6, 1.5))), o, i); };
export const shadeEar: Shade = (x, y, z, _nx, ny, _nz, open, o, i) => stone(x, y, z, ny, 0.25 + open * 0.85, 0, o, i);
const tips = (f: Fr, from: N): Shade => (x, y, z, _nx, ny, _nz, open, o, i) => { stone(x, y, z, ny, 0.3 + open * 0.85, 0.12, o, i); const t = ((x - f.o[0]) * f.z[0] + (y - f.o[1]) * f.z[1] + (z - f.o[2]) * f.z[2]) / f.s; gild(x, y, z, 0.95 * sm(from, from + 3.5, t), o, i); };
export const shadePalm = tips(PALM, 25), shadeCup = tips(CUP, 24);
export const shadeFace = (g: N, gr: N, x: N, y: N, z: N, o: Float32Array, i: N) => {
  const n = fbm3(x * 0.09, y * 0.09, z * 0.09, 2, 11), bed = 0.5 + 0.5 * Math.sin(y * 0.55 + n * 2.6 + x * 0.05); o[i] = BONE[0]; o[i + 1] = BONE[1]; o[i + 2] = BONE[2]; put(o, i, RUST, 0.2 * sm(0.6, 1, bed)); put(o, i, DARK, 0.14 * sm(0.35, 0, bed));
  const run = fbm3(x * 0.55, y * 0.035, 3, 2, 77); put(o, i, VERD, 0.34 * sm(0.12, 0.5, run) * sm(-24, -2, y)); // long tears of verdigris from the crown
  const side = sm(9.5, 14.5, abs(x)) + 1.6 * sm(-23, -27, y); put(o, i, DARK, 0.45 * min(1.7, side)); gild(x * 1.4, y * 1.4, z * 1.4, g, o, i); const k = 1 - 0.62 * cl(gr); o[i] *= k; o[i + 1] *= k; o[i + 2] *= k;
};
