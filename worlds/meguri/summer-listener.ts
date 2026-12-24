/**
 * The Listener: a stone being fifty metres tall, sculpted as a signed distance field and turned into a mesh here.
 * Local frame ("the hall"): origin on the hall floor at SITES.listener, +Z out from the mountain, +Y up, +X against the sun.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
import { fbm3, noise3, smooth, type V3 } from '../../src/core';
import { limb } from './look';
import type { Age } from './years';

type F3 = (x: number, y: number, z: number) => number;
const { abs, sin, cos, sqrt, max, min, hypot } = Math;
const smin = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const ell = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = sqrt(a * a + b * b + c * c), k1 = hypot(a / rx, b / ry, c / rz); return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; };
const cap = (x: number, y: number, z: number, a: V3, b: V3, r0: number, r1: number) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = min(1, max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return hypot(px - bx * h, py - by * h, pz - bz * h) - (r0 + (r1 - r0) * h); };

// Head: its own frame, tilted towards the ear it listens with.
const HC: V3 = [1.6, 41, -1.2], HM = new Matrix4().makeRotationY(-0.16).multiply(new Matrix4().makeRotationZ(-0.25)).multiply(new Matrix4().makeRotationX(0.13)), hm = HM.elements;
const toHead = (x: number, y: number, z: number, o: V3) => { x -= HC[0]; y -= HC[1]; z -= HC[2]; o[0] = hm[0] * x + hm[1] * y + hm[2] * z; o[1] = hm[4] * x + hm[5] * y + hm[6] * z; o[2] = hm[8] * x + hm[9] * y + hm[10] * z; return o; };
/** From the head's frame to the hall's. */
export const fromHead = (x: number, y: number, z: number): V3 => [hm[0] * x + hm[4] * y + hm[8] * z + HC[0], hm[1] * x + hm[5] * y + hm[9] * z + HC[1], hm[2] * x + hm[6] * y + hm[10] * z + HC[2]];
// Ear: a sheet standing out from the head and turned to face forward.
const EU: V3 = [0.93, 0, -0.367], EN: V3 = [0.367, 0, 0.93], E0: V3 = [7.5, 0.2, 1.4];
const ear = (u: number, v: number, n: number): V3 => [E0[0] + EU[0] * u + EN[0] * n, E0[1] + v, E0[2] + EU[2] * u + EN[2] * n];
const RIM: V3[] = [[0.2, 0.6, 0.7], [-0.1, 4.2, 0.4], [1.3, 6.4, 0.4], [3.6, 6.8, 0.3], [5.4, 5, 0.3], [5.9, 2, 0.3], [5.1, -1.4, 0.35], [3.6, -4.2, 0.4], [2, -6.4, 0.4], [0.7, -7, 0.3], [-0.1, -5, 0.3]].map(([a, b, c]) => ear(a, b, c));
const FOLD: V3[] = [[1.7, 4.3, 0.2], [3.6, 3.9, 0.35], [4.1, 1.7, 0.4], [3.4, -1, 0.4], [2, -3, 0.4], [0.9, -3.3, 0.5]].map(([a, b, c]) => ear(a, b, c));
const HAND = { palm: ear(6.1, -4.6, -2.2), wrist: ear(5.4, -8.2, -2.6), fingers: [0, 1, 2, 3].map((i) => [ear(5.2 + i * 0.95, -2 - i * 1.0, -2.3), ear(6.7 + i * 0.95, 2.6 - i * 1.5, -2.1), ear(7.3 + i * 0.85, 5.9 - i * 1.9, -0.6)] as V3[]), thumb: [ear(4, -6, -2), ear(2.6, -8.7, -0.9), ear(1.5, -9.9, 0.2)] as V3[] };
const WR = fromHead(...HAND.wrist), ELB: V3 = [18.6, 18.6, 2.5];
/** Middle of the bowl made by the hand in its lap; water stands at y. */
export const BOWL = { x: -0.5, y: 13.75, z: 11, rx: 6.2, rz: 4.3 };
export const CAVE = { door: [21, 1.3, -12.6] as V3, turn: [13, 1.4, -12.2] as V3, room: [0.5, 6, -6.6] as V3 };
const LAPEL: V3[] = [[7.4, 32, -3.4], [5, 28.4, 0.6], [1.4, 24, 2.7], [-2.6, 19.6, 4], [-6.4, 15.6, 4.4]], LAPEL2: V3[] = [[-6, 32.2, -3.6], [-3.6, 28.2, 0.8], [-1, 25.2, 2.4]];
const LELB: V3 = [-18, 14.5, 1.5];
// Holes that a hundred years of water have bored: [from, to, radius].
const BORES: [V3, V3, number][] = [[[-13, 9, -20], [-17, 9, 14], 2.5], [[-5, 24, -20], [-4.5, 22, 12], 2.1], [[12, 20, -14], [14, 24, 12], 1.5], [[16.5, 9, -14], [18.5, 25, 8], 1.4], [[8, 6, 2], [19, 4, 18], 1.7], [[2, 32, -14], [6, 30, 10], 1.1]];
/** The way up to its hands: a hem of rock with steps cut in it. */
export const CLIMB: V3[] = [[25.4, 0.05, -9], [25.2, 4.6, 2.4], [23.4, 9, 12], [16.8, 12.4, 17.4], [10, 14.05, 15]];
const hem: F3 = (x, y, z) => { let d = 1e9; for (let i = 0; i < CLIMB.length - 1; i++) { const a = CLIMB[i], b = CLIMB[i + 1], bx = b[0] - a[0], bz = b[2] - a[2], h = min(1, max(0, ((x - a[0]) * bx + (z - a[2]) * bz) / (bx * bx + bz * bz))), Y = a[1] + (b[1] - a[1]) * h; d = smin(d, max(hypot(x - a[0] - bx * h, z - a[2] - bz * h) - 1.25 - 0.17 * max(0, Y - y), (y - Y + 0.55) * 0.8), 1); } return d; };
export interface Figure { sdf: F3; cave: F3 }

export function figure(age: Age, hollow: boolean): Figure {
  const q: V3 = [0, 0, 0], K = age === 1 ? 1.7 : 1, fold = age === 1 ? 0.14 : 0.62, worn = age === 1;
  const cave: F3 = (x, y, z) => {
    let d = ell(x, y, z, CAVE.room[0], CAVE.room[1], CAVE.room[2], 9, 8.6, 6.4); d = smin(d, cap(x, y, z, [0.5, 11, -6.5], [2.5, 21, -6], 4.2, 1.7), 3); d = smin(d, cap(x, y, z, CAVE.turn, [6, 1.6, -8], 1.9, 2.1), 1.2); d = smin(d, cap(x, y, z, [24, 1.3, -12.6], CAVE.turn, 1.95, 1.8), 0.8);
    d = smin(d, cap(x, y, z, [2.5, 21, -6], fromHead(...ear(1.1, -0.6, -1.5)), 1.5, 0.9), 1); d = min(d, cap(x, y, z, fromHead(...ear(1.1, -0.6, -1.5)), fromHead(...ear(1.5, -0.6, 2)), 0.9, 1.15)); return d + 0.2 * sin(y * 2.3 + x * 0.35 + sin(z * 0.5 + x * 0.2) * 1.5) * smooth(0.6, 2.4, y);
  };
  const sdf: F3 = (x, y, z) => {
    // --- body and robe
    let b = cap(x, y, z / 0.88, [0, 9, -6], [0, 27, -6.2], 11.6, 7.8); b = smin(b, cap(x, y, z, [-9.4, 27, -5.4], [9.4, 26.4, -5.4], 5.2, 5.2), 3.5 * K); b = smin(b, ell(x, y, z, 0, 3.2, 0, 18.5, 7.2, 13.5), 4 * K);
    b = smin(b, ell(x, y, z, -12, 4.2, 6.2, 10.4, 6.4, 9.4), 3.4 * K); b = smin(b, ell(x, y, z, 3, 2.6, 9, 11, 5.4, 6.4), 3 * K);
    if (x > 0) { let l = cap(x, y, z, [8, 5.5, -3], [15.6, 13, 4.6], 6.4, 4.9); l = smin(l, cap(x, y, z, [15.6, 13, 4.6], [15.4, 0, 8.6], 4.9, 6.2), 1.4 * K); l = smin(l, ell(x, y, z, 15.2, -0.2, 14.4, 3.1, 2.1, 3.6), 1); b = smin(b, l, 2.4 * K); }
    const front = smooth(-9, -3, z), up = smooth(10, 14, y); { // folds: hanging loops on the chest, rays on the skirt
      const loops = 0.55 * (0.5 + 0.5 * sin((y - 0.62 * x - 0.03 * (x + 6) * (x + 6)) * 0.98)), ang = Math.atan2(x + 1, z + 12), rays = 0.5 + 0.5 * sin(ang * 13 + 0.05 * y * y * 0.4 + 0.8 * sin(y * 0.3)); const g = loops * up + rays * (1 - up) * (0.25 + 0.75 * smooth(11, 5, x)); b += fold * 1.15 * g * g * front; }
    if (!worn && y > 12 && z > -8) { let c = 1e9; for (let i = 0; i < 4; i++) c = smin(c, cap(x, y, z, LAPEL[i], LAPEL[i + 1], 1.05, 1.05), 0.3); for (let i = 0; i < 2; i++) c = smin(c, cap(x, y, z, LAPEL2[i], LAPEL2[i + 1], 1, 1), 0.3); b = smin(b, c, worn ? 1.6 : 0.3); }
    // arm at its side, forearm across the lap
    let a = 1e9; if (x < 1) { a = cap(x, y, z, [-10.5, 26, -5], LELB, 5, 4.6); a = smin(a, cap(x, y, z, LELB, [-8.5, 11.4, 10.8], 4.7, 3), 1.6 * K); a = smin(a, ell(x, y, z, -17.5, 9.5, 3.5, 4.4, 6.6, 5), 2.2 * K); { const w = 0.5 + 0.5 * sin((x * 0.5 + y - z * 0.4) * 1.25); a += fold * 0.85 * w * w; } b = smin(b, a, 1.3 * K); }
    // arm raised to the ear, sleeve hanging from it
    if (x > 1) { a = cap(x, y, z, [10.5, 26, -5], ELB, 5, 4.9); const sl = min(1, max(0, (y - ELB[1]) / (WR[1] - ELB[1]))); a = smin(a, cap(x, y, z, ELB, [WR[0] + 0.6, WR[1] - 2.8, WR[2] + 0.4], 4.8, 3.5), 1.7 * K); a = smin(a, ell(x, y, z, 18.6, 13.5, 1.6, 4.5, 7, 5.2), 2.4 * K); { const w = 0.5 + 0.5 * sin((y * 0.75 - x * 0.7 + z * 0.35) * 1.25); a += fold * 0.85 * w * w * (1 - 0.5 * sl); } b = smin(b, a, 1.3 * K); }
    let d = smin(b, cap(x, y, z, [0.4, 29, -4.6], [1.2, 35, -2.6], 5, 4.6), 2);
    // bowl of the lap hand
    if (age !== -1 && y < 20 && z > 0) { let h = ell(x, y, z, BOWL.x, 11.4, BOWL.z, 8.1, 3.9, 6); for (let i = 0; i < 4; i++) { const zz = 8.2 + i * 2; h = smin(h, cap(x, y, z, [2, 9.6, zz + 0.3], [7.4 - i * 0.5, 11.2, zz], 1.25, 1.2), 0.5 * K); h = smin(h, cap(x, y, z, [7.4 - i * 0.5, 11.2, zz], [7 - i * 0.5, 13.5, zz], 1.2, 0.85), 0.4 * K); } h = smin(h, cap(x, y, z, [-8.4, 11.2, 13.4], [-5.2, 14, 15.4], 1.5, 1), 0.7); d = smin(d, h, 0.9 * K); d = smax(d, -ell(x, y, z, BOWL.x, 15.6, BOWL.z, 6.7, 3, 4.75), 0.7); d = smax(d, -cap(x, y, z, [0.4, 14.9, 12], [0.6, 14.4, 21], 1.7, 2.2), 0.6); }
    // --- head
    if (y > 25) {
      const [hx, hy, hz] = toHead(x, y, z, q), rough = age === -1;
      let f = ell(hx, hy, hz, 0, 0.6, 0, 7, 9, 7.3); f = smin(f, ell(hx, hy, hz, 0, -3.4, 1.5, 6, 5.8, 5.8), 2); f = smin(f, ell(hx, hy, hz, 0, -7.4, 3.6, 2.2, 1.7, 2.1), 2);
      if (!worn && !rough) for (const s of [-1, 1]) { f = smin(f, cap(hx, hy, hz, [s * 5, 2.4, 4.4], [s * 0.9, 2.5, 6.9], 0.7, 0.8), 1.5); f = smin(f, ell(hx, hy, hz, s * 2.95, 0.15, 5.75, 2.15, 1.45, 1.75), 0.4); f = smin(f, ell(hx, hy, hz, s * 3.7, -3.2, 5, 2.1, 1.7, 1.7), 1.6); }
      if (!rough) f = smin(f, cap(hx, hy, hz, [0, 2.2, 6.9], [0, -1.9, 8.1], 0.6, worn ? 1 : 1.35), worn ? 2 : 0.9); if (!worn && !rough) { f = smin(f, cap(hx, hy, hz, [-1.7, -4.3, 6.55], [1.7, -4.3, 6.55], 0.55, 0.55), 0.7); f = smin(f, cap(hx, hy, hz, [-1, -5.3, 6.3], [1, -5.3, 6.3], 0.55, 0.55), 0.5); }
      // hood, falling to the shoulders
      let o = ell(hx, hy, hz, 0, 1.9, -1.2, 9.1, 11, 9.4); if (hx > 0) o += 0.05 * hx * smooth(4, -4, hy); o = smin(o, cap(hx, hy, hz, [0, -1, -4], [-1, -12, -4.4], 7.4, 8.8), 3); o = smin(o, cap(hx, hy, hz, [0, 9, -5], [-1.4, 13.2, -11], 4.6, 1.3), 3.4); { const w = 0.5 + 0.5 * sin((hy * 0.45 - hz) * 1.1); o += fold * 0.6 * w * w * smooth(3.5, -1, hz); } o = smax(o, hz - (4.4 + (hy > 0 ? 0.022 : -0.02) * hy * hy - 0.03 * hx * hx), 1); if (!worn) o = smax(o, -max(ell(hx, hy, hz, 0, 0.2, 2, 6.9, 8.7, 12), 1 - hz), 0.8);  f = smin(f, o, worn ? 1.6 : 0.35);
      // ear
      let e = 1e9; for (let i = 0; i < RIM.length - 1; i++) e = smin(e, cap(hx, hy, hz, RIM[i], RIM[i + 1], 0.85, 0.85), 0.5); const px = hx - E0[0], pz = hz - E0[2], u = px * EU[0] + pz * EU[2], n = px * EN[0] + pz * EN[2], v = hy - E0[1]; e = smin(e, ell(u, v, n, 2.6, 0.6, -0.5, 3.6, 6.6, 0.95), 0.5); e = smin(e, ell(u, v, n, 1.3, -6, 0, 1.6, 2.1, 1.1), 0.6); if (!worn) for (let i = 0; i < FOLD.length - 1; i++) e = smin(e, cap(hx, hy, hz, FOLD[i], FOLD[i + 1], 0.55, 0.55), 0.4); f = smin(f, e, 0.7 * K);
      // hand behind it
      let h = ell(hx, hy, hz, HAND.palm[0], HAND.palm[1], HAND.palm[2], 2.9, 3.5, 1.7); h = smin(h, cap(hx, hy, hz, HAND.wrist, HAND.palm, 2.1, 2), 1); HAND.fingers.forEach((g, i) => { const w = worn && i % 2 ? 0 : 1; h = smin(h, cap(hx, hy, hz, g[0], g[1], 1, 0.92), 0.5); if (w) h = smin(h, cap(hx, hy, hz, g[1], g[2], 0.92, 0.72), 0.25); }); h = smin(h, cap(hx, hy, hz, HAND.thumb[0], HAND.thumb[1], 1.1, 0.95), 0.6); if (!worn) h = smin(h, cap(hx, hy, hz, HAND.thumb[1], HAND.thumb[2], 0.95, 0.75), 0.25); f = smin(f, h, 0.35 * K);
      f = smax(f, -ell(u, v, n, 1.4, -0.7, 0.7, 1.15, 1.35, 1.3), 0.5); d = smin(d, f, 1.2);
    }
    if (abs(d) < 2) d += 0.12 * noise3(x * 0.3, y * 0.3, z * 0.3, 5);
    if (worn && d < 2) { d += 0.55 * noise3(x * 0.16, y * 0.3, z * 0.16, 8) + 0.1 * sin(y * 2.6 + 2 * noise3(x * 0.15, y * 0.1, z * 0.15, 3)); for (const [p, r, w] of BORES) d = smax(d, -(cap(x, y, z, p, r, w, w * 0.8) + 0.5 * noise3(x * 0.4, y * 0.4, z * 0.4, 9)), 1.1); }
    if (age === -1) { // still inside its block: the head and the far side are only roughed out, in flat chisel cuts
      const q0 = (y + 0.12 * x) / 2.9, fr = q0 - Math.floor(q0), n = 0.62 * (fr < 0.86 ? fr / 0.86 : (1 - fr) / 0.14) + 0.2 * noise3(x * 0.24, y * 0.24, z * 0.24, 2), H = max(abs(x - 1.5) - 11.5, abs(y - 40.5) - 9.3, abs(z + 1.2) - 9.4, (abs(x - 1.5) + abs(z + 1.2)) * 0.72 - 12.2, (abs(x - 1.5) + abs(y - 40.5)) * 0.72 - 12.2) + n, L = max(abs(x + 8.2) - 14.2, abs(y - 13) - 17.2, abs(z + 0.4) - 14.6, (abs(x + 8.2) + abs(z + 0.4)) * 0.72 - 18.4) + n; const R = max(abs(x - 14.5) - 4.8, abs(y - 30) - 6, abs(z + 3.6) - 5.4, (abs(x - 14.5) + abs(z + 3.6)) * 0.72 - 6.6) + n; d = min(d, H, L, R); }
    d = min(d, max(ell(x, y, z, 0, -3, -1, 21, 5, 15) + 0.4 * noise3(x * 0.3, y, z * 0.3, 4), y - 0.9)); // plinth
    if (age >= 0 && x > 5) d = smin(d, hem(x, y, z) + 0.35 * noise3(x * 0.5, y * 0.25, z * 0.5, 14) + 0.2 * sin(y * 1.7 + x * 0.3), 1.5);
    if (hollow) d = smax(d, -cave(x, y, z), 0.35); return d;
  };
  return { sdf, cave };
}
const axis = (stops: [number, number][], end: number) => { const o: number[] = []; let x = stops[0][0]; while (x < end) { o.push(x); let st = stops[0][1]; for (const [a, s] of stops) if (x >= a - 1e-6) st = s; x += st; } o.push(x); return o; };
export const normalAt = (f: F3, x: number, y: number, z: number, o: Vector3, e = 0.12) => o.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();

/** Surface nets over an uneven grid, finest round the face, the ear and the hands. detail 1 = full, larger = coarser. */
export async function sculpt(fig: Figure, detail: number, fine: boolean, breathe: () => Promise<void>, color: ((p: Vector3, n: Vector3, o: Color) => void) | null): Promise<BufferGeometry> {
  const f = fig.sdf, k = detail, X = axis([[-24, 0.85 * k], [-9, 0.46 * k], [19.5, 0.8 * k]], 31), Y = axis([[-4.6, (fine ? 0.6 : 0.8) * k], [8, 0.62 * k], [30, 0.44 * k]], 55), Z = axis([[-21, 1.0 * k], ...(fine ? [[-15, 0.62 * k]] : []) as [number, number][], [-8, 0.66 * k], [-1, 0.5 * k], [9, 0.66 * k]], 24), nx = X.length, ny = Y.length, nz = Z.length, V = new Float32Array(nx * ny * nz), id = (i: number, j: number, l: number) => (l * ny + j) * nx + i, B = 6; V.fill(1e3); let clock = performance.now(); const rest = async () => { if (performance.now() - clock > 5) { await breathe(); clock = performance.now(); } };
  const live: V3[] = []; for (let l = 0; l < nz - 1; l += B) for (let j = 0; j < ny - 1; j += B) { for (let i = 0; i < nx - 1; i += B) {
    const i1 = min(nx - 1, i + B), j1 = min(ny - 1, j + B), l1 = min(nz - 1, l + B), hx = (X[i1] - X[i]) / 2, hy = (Y[j1] - Y[j]) / 2, hz = (Z[l1] - Z[l]) / 2, d = f(X[i] + hx, Y[j] + hy, Z[l] + hz); if (abs(d) > hypot(hx, hy, hz) * 1.45 + 0.9) continue; live.push([i, j, l]);
    for (let c = l; c <= l1; c++) for (let b = j; b <= j1; b++) for (let a = i; a <= i1; a++) { const n = id(a, b, c); if (V[n] === 1e3) V[n] = f(X[a], Y[b], Z[c]); } await rest(); } }
  const vid = new Map<number, number>(), P: number[] = [], I: number[] = [];
  for (const [i0, j0, l0] of live) { for (let l = l0; l < min(nz - 1, l0 + B); l++) for (let j = j0; j < min(ny - 1, j0 + B); j++) for (let i = i0; i < min(nx - 1, i0 + B); i++) {
    let m = 0, sx = 0, sy = 0, sz = 0, n = 0; const v = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => V[id(i + (c & 1), j + ((c >> 1) & 1), l + (c >> 2))]); for (let c = 0; c < 8; c++) if (v[c] < 0) m |= 1 << c; if (m === 0 || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { if (a & bit) continue; const b = a | bit; if (v[a] < 0 === v[b] < 0) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (bit === 1 ? t : 0); sy += ((a >> 1) & 1) + (bit === 2 ? t : 0); sz += (a >> 2) + (bit === 4 ? t : 0); n++; }
    vid.set(id(i, j, l), P.length / 3); P.push(X[i] + (sx / n) * (X[i + 1] - X[i]), Y[j] + (sy / n) * (Y[j + 1] - Y[j]), Z[l] + (sz / n) * (Z[l + 1] - Z[l])); } await rest(); }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { const q = [a, b, c, d].map((n) => vid.get(n)); if (q.some((n) => n === undefined)) return; const [A, C, D, E] = q as number[]; if (flip) I.push(A, D, C, A, E, D); else I.push(A, C, D, A, D, E); };
  for (const [i0, j0, l0] of live) { for (let l = l0; l < min(nz - 1, l0 + B); l++) for (let j = j0; j < min(ny - 1, j0 + B); j++) for (let i = i0; i < min(nx - 1, i0 + B); i++) { const s = V[id(i, j, l)] < 0;
    if (j && l && V[id(i + 1, j, l)] < 0 !== s) quad(id(i, j - 1, l - 1), id(i, j, l - 1), id(i, j, l), id(i, j - 1, l), !s); if (i && l && V[id(i, j + 1, l)] < 0 !== s) quad(id(i - 1, j, l - 1), id(i - 1, j, l), id(i, j, l), id(i, j, l - 1), !s); if (i && j && V[id(i, j, l + 1)] < 0 !== s) quad(id(i - 1, j - 1, l), id(i, j - 1, l), id(i, j, l), id(i - 1, j, l), !s); } await rest(); }
  const g = new BufferGeometry(), pos = new Float32Array(P); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(I); if (!color) return g;
  const N = new Float32Array(P.length), K = new Float32Array(P.length), p = new Vector3(), n = new Vector3(), c = new Color(); g.computeVertexNormals(); N.set(g.getAttribute('normal').array); for (let i = 0; i < P.length; i += 3) { p.fromArray(pos, i); if (p.y > 31) { normalAt(f, p.x, p.y, p.z, n); n.toArray(N, i); } else n.fromArray(N, i); color(p, n, c); c.toArray(K, i); if (i % 300 === 0) await rest(); } g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('color', new BufferAttribute(K, 3)); return g;
}
/** Stone colours for each century. */
export function stoneColor(fig: Figure, age: Age, hollow: boolean) {
  const base = new Color(age === -1 ? '#c2a271' : age === 0 ? '#b3ab93' : '#9a9c86'), low = new Color(age === -1 ? '#7d6244' : '#4a5a5c'), pale = new Color(age === -1 ? '#e8d3a4' : '#e6dfc4'), moss = new Color(age === 1 ? '#5f8f45' : '#6c9650'), wet = new Color('#2f4a50'), inA = new Color('#1d4a5e'), inB = new Color('#5fb0b0'), h: V3 = [0, 0, 0];
  return (p: Vector3, n: Vector3, o: Color) => {
    if (hollow && fig.cave(p.x, p.y, p.z) < 0.45 && p.x < 19.5) { const r = 0.5 + 0.5 * sin(p.y * 2.3 + p.x * 0.35 + sin(p.z * 0.5 + p.x * 0.2) * 1.5); o.copy(inA).lerp(inB, (1 - r) * 0.55 + 0.45 * smooth(4, 16, p.y)); return; }
    const w = 1.1 * fbm3(p.x * 0.09, p.y * 0.09, p.z * 0.09, 3, 6), st = p.y * 0.22 + w, band = st - Math.floor(st); o.copy(low).lerp(base, 0.35 + 0.65 * smooth(-0.55, 0.35, n.y * 0.5 + 0.25 + 0.4 * smooth(0, 45, p.y))); o.multiplyScalar(0.8 + 0.26 * smooth(0, 0.9, band)); if (band < 0.1) o.multiplyScalar(0.8);
    // hollows read as ink, edges as bare paper
    const occ = (age === -1 ? 0.3 : 1) * (fig.sdf(p.x + n.x * 1.1, p.y + n.y * 1.1, p.z + n.z * 1.1) - 1.1) / 1.1; if (occ < 0) o.lerp(low, min(0.75, -occ * 1.25)).multiplyScalar(1 + max(-0.22, occ * 0.4)); else o.lerp(pale, min(0.6, occ * 2));
    toHead(p.x, p.y, p.z, h); if (age === 0 && h[2] > 3 && p.y > 32 && h[0] < 6.4) o.lerp(pale, 0.5);
    if (age >= 0) { const s = smooth(-0.1, 0.45, fbm3(p.x * 0.55, p.y * 0.045, p.z * 0.55, 3, 12) + (p.x < -9 && p.z > -9 ? 0.25 : -0.12)); o.lerp(wet, s * 0.68 * smooth(0.75, 0.1, n.y)); const m = smooth(0.1, 0.5, n.y * 0.8 - (age ? 0.16 : 0.4) + 0.7 * fbm3(p.x * 0.16, p.y * 0.16, p.z * 0.16, 3, 21) + 0.12 * (1 - smooth(0, 22, p.y))); o.lerp(moss, m * (age === 1 ? 0.62 : 0.6)); }
    else { const q = (p.y + 0.12 * p.x) / 2.9, e = q - Math.floor(q); if (e > 0.8 && fig.sdf(p.x, p.y, p.z - 0.01) < 1 && (p.y > 31 || p.x < 6.5) && n.y < 0.6) o.multiplyScalar(0.6); }
    
    if (p.y < -1.6) o.multiplyScalar(0.55);
  };
}
/** Put a line on the surface, as a brush would: seen from the front of the head. */
export function faceLine(fig: Figure, pts: [number, number][], r: number, color: string): BufferGeometry {
  const out: V3[] = pts.map(([x, y]) => { let z = 12; for (let i = 0; i < 40; i++) { const p = fromHead(x, y, z), d = fig.sdf(...p); if (d < 0.04) break; z -= max(0.05, d * 0.7); } return fromHead(x, y, z + r * 0.1); }); const half = Math.floor(out.length / 2), a = out.slice(0, half + 1).reverse(), b = out.slice(half);
  const A = limb(a, r, r * 0.12, color, 5, 2), C = limb(b, r, r * 0.12, color, 5, 2), g = A; const P = new Float32Array([...(A.getAttribute('position').array as Float32Array), ...(C.getAttribute('position').array as Float32Array)]), K = new Float32Array([...(A.getAttribute('color').array as Float32Array), ...(C.getAttribute('color').array as Float32Array)]), N = new Float32Array([...(A.getAttribute('normal').array as Float32Array), ...(C.getAttribute('normal').array as Float32Array)]); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('color', new BufferAttribute(K, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); C.dispose(); return g;
}
/** Settle a point onto the surface, then lift it. */
export function cling(f: F3, p: V3, lift: number, n: Vector3): V3 { let [x, y, z] = p; for (let i = 0; i < 6; i++) { const d = f(x, y, z); normalAt(f, x, y, z, n); x -= n.x * d * 0.85; y -= n.y * d * 0.85; z -= n.z * d * 0.85; } return [x + n.x * lift, y + n.y * lift, z + n.z * lift]; }
/** An ink line laid over the body through points near its surface: swelling in the middle, thin at both ends. */
export function bodyLine(fig: Figure, pts: V3[], r: number, color: string): BufferGeometry {
  const n = new Vector3(), q = pts.map((p) => cling(fig.sdf, p, r * 0.15, n)), g = limb(q, 1, 1, color, 5, 4), P = g.getAttribute('position'), m = q.length, c = new Vector3(); // slim it by hand: limb() tapers one way only
  const v = new Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); let b = 1e9, k = 0; for (let j = 0; j < m; j++) { const d = (v.x - q[j][0]) ** 2 + (v.y - q[j][1]) ** 2 + (v.z - q[j][2]) ** 2; if (d < b) { b = d; k = j; } } c.set(...q[k]); const w = r * (0.12 + 0.88 * sin((Math.PI * k) / (m - 1))); v.sub(c).multiplyScalar(w).add(c); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g;
}
