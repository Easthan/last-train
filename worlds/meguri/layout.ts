/** The shape of Meguri: where everything is, as pure functions. Angles run sunwise (clockwise from above); 0 is the New Year line through the station. */
import { Vector3 } from 'three';
import { clamp, fbm2, Rail, ridge2, smooth, type RailNode, type V3 } from '../../src/core';

export const CX = -330, CZ = -52, EDGE = 352, RIM = 42, SUMMIT = 190, SEA = -26, TAU = Math.PI * 2, DEG = Math.PI / 180;
/** Bearing round the mountain, 0..2π, sunwise. */
export const bearing = (x: number, z: number) => { const a = Math.atan2(z - CZ, x - CX); return a < 0 ? a + TAU : a; };
export const radius = (x: number, z: number) => Math.hypot(x - CX, z - CZ);
/** Smallest signed angle. */
export const wrap = (a: number) => a - TAU * Math.round(a / TAU);
/** Bare cone: height at a distance from the axis. */
export const profile = (r: number) => (r > EDGE ? -(r - EDGE) * 1.5 : r > RIM ? SUMMIT * Math.pow((EDGE - r) / (EDGE - RIM), 1.5) : SUMMIT - 13 * smooth(RIM, RIM - 16, r));
/** x,z from bearing in degrees and distance from the axis. */
export const xz = (deg: number, r: number): [number, number] => [CX + r * Math.cos(deg * DEG), CZ + r * Math.sin(deg * DEG)];

const railY = (r: number) => Math.max(0, profile(r) - 3.4);
const spiral = (deg: number, r: number, o: Partial<RailNode> = {}): RailNode => { const [x, z] = xz(deg, r); return { p: [x, railY(r), z], ...o }; };
const arc = (deg: number, y: number, o: Partial<RailNode> = {}): RailNode => ({ p: [-345 + 345 * Math.cos(deg * DEG), y, -140 + 345 * Math.sin(deg * DEG)], ...o });
export const arrival: RailNode[] = [
  { p: [-742, 46, 640], speed: 44 }, { p: [-738, 45, 560] }, { p: [-722, 38, 330], speed: 42 }, { p: [-698, 24, 60] }, arc(180, 14, { speed: 36, roll: 0.03 }), arc(205, 9), arc(230, 6, { roll: 0.05 }), arc(255, 4), arc(280, 2.5, { speed: 32 }), arc(305, 1, { roll: 0.05 }), arc(330, 0.2, { speed: 26 }), arc(348, 0), { p: [0, 0, -152], speed: 17 }, { p: [0, 0, -124] }, { p: [0, 0, -92] }, { p: [0, 0, -46] }, { p: [0, 0, 0], speed: 7 },
];
export const departure: RailNode[] = [
  { p: [0, 0, 0], speed: 7 }, { p: [0, 0, 34], speed: 13 }, spiral(28, 334, { speed: 20 }), spiral(45, 318, { roll: 0.04 }), spiral(66, 299), spiral(90, 278, { speed: 27 }), spiral(112, 262, { roll: 0.06 }), spiral(135, 248), spiral(158, 235, { roll: 0.06 }), spiral(180, 222, { speed: 33 }), spiral(202, 208, { roll: 0.08 }), spiral(225, 195), spiral(247, 182, { roll: 0.1 }), spiral(270, 168, { speed: 40 }), spiral(292, 154, { roll: 0.12 }), spiral(315, 140), spiral(337, 128, { roll: 0.12 }), spiral(357, 120, { speed: 47 }),
  { p: [-213, 142, -8], rail: 'none' }, { p: [-206, 162, 60], roll: 0.08 }, { p: [-186, 196, 170], speed: 56 }, { p: [-150, 236, 300] }, { p: [-122, 262, 392] }, { p: [-108, 275, 440], speed: 60 },
];
export const inn = new Rail(arrival), out = new Rail(departure);

/** Bearing (degrees) and radius of the Round Road, once round. */
const ROAD: [number, number][] = [[0, 312], [15, 303], [30, 292], [45, 284], [60, 285], [75, 293], [90, 301], [105, 302], [120, 297], [135, 292], [150, 290], [165, 293], [180, 297], [195, 292], [210, 285], [225, 280], [240, 285], [255, 292], [270, 297], [285, 303], [300, 317], [315, 323], [330, 321], [345, 317], [360, 312]];
/** Smaller ways. Each point: bearing, radius, and a height if it should not follow the slope. */
const TRAILS: [number, number, number?][][] = [
  [[38, 288], [43, 272], [46, 258]], // to the cherry
  [[52, 236], [63, 212], [66, 186], [52, 166], [32, 150], [14, 134], [2, 121]], // cherry to the end of the line
  [[126, 296], [127, 270], [130, 238], [131, 222]], // to the Listener
  [[225, 282], [225, 262]], [[225, 230], [223, 212], [224, 197]], // to the pagoda, and up to the line
  [[322, 322], [320, 312], [318, 304]], [[336, 319], [337, 292]], [[298, 316], [294, 280], [291, 238], [290, 214], [291, 156]], // lake, hut, hot spring, line
  [[353, 124], [352, 98], [352, 70], [352, 46], [352, 30]], // summit stair
];
const G = 2, N = 402, X0 = CX - 402, Z0 = CZ - 402;
const field = new Float32Array(N * N), mask = new Float32Array(N * N);
type P3 = [number, number, number];
const rough = (x: number, z: number, r: number, a: number) => {
  let h = profile(r); const edge = 1 - smooth(300, EDGE + 6, r), top = smooth(RIM - 4, RIM + 40, r);
  h += (9 * fbm2(x / 95, z / 95, 4, 31) + 2.2 * fbm2(x / 21, z / 21, 3, 7)) * top * (0.35 + 0.65 * edge);
  // Four spurs part the seasons. The one at the New Year stops short of the station.
  for (let k = 0; k < 4; k++) { const d = wrap(a - k * TAU / 4 + 0.05 * Math.sin(r / 31 + k)) * r, w = 15 + r * 0.05, reach = k ? 1 - smooth(318, 360, r) * 0.45 : 1 - smooth(210, 285, r); h += (k ? 46 : 38) * Math.exp(-(d * d) / (w * w)) * smooth(52, 130, r) * reach * (0.62 + 0.6 * ridge2(x / 46, z / 46, 3, 40 + k)); }
  if (r > EDGE - 14) h -= 7 * ridge2(x / 26, z / 26, 3, 90) * smooth(EDGE - 14, EDGE + 10, r);
  return h;
};
function splat(line: P3[], flat: number, blend: number, m: number, drop = 0) {
  const best = new Map<number, [number, number]>(), R = Math.ceil(blend / G);
  for (let i = 0; i < line.length - 1; i++) { const A = line[i], B = line[i + 1], n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[2] - A[2]) / 1.5)); for (let j = 0; j < n; j++) { const t = j / n, x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t, z = A[2] + (B[2] - A[2]) * t, ci = Math.round((x - X0) / G), cj = Math.round((z - Z0) / G);
    for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const I = ci + u, J = cj + v; if (I < 0 || J < 0 || I >= N || J >= N) continue; const d = Math.hypot(X0 + I * G - x, Z0 + J * G - z); if (d > blend) continue; const k = J * N + I, b = best.get(k); if (!b || d < b[0]) best.set(k, [d, y]); } } }
  for (const [k, [d, y]] of best) { field[k] = y - drop + (field[k] - y + drop) * smooth(flat, blend, d); mask[k] = Math.max(mask[k], m * (1 - smooth(flat * 0.75, flat * 1.35 + 0.6, d))); }
}
/** Level a round patch. */
function level(deg: number, r: number, R: number, blend: number, y: number) { const [x, z] = xz(deg, r); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = Math.hypot(X0 + i * G - x, Z0 + j * G - z); if (d < R + blend) { const k = j * N + i; field[k] = y + (field[k] - y) * smooth(R, R + blend, d); } } }
const smoothLine = (pts: P3[]): P3[] => { const r: P3[] = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 8; k++) { const t = k / 8, f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); r.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), f(p0[2], p1[2], p2[2], p3[2])]); } } r.push(pts[pts.length - 1]); return r; };
const line = (pts: [number, number, number?][], lift = 0): P3[] => smoothLine(pts.map(([d, r, y]) => { const [x, z] = xz(d, r); return [x, y ?? profile(r) + lift, z]; }));

/** Places other files build on. y is the ground there. */
export const SITES = {
  cherry: { deg: 48, r: 246, y: profile(246) }, listener: { deg: 135, r: 186, y: 62 }, pool: { deg: 135, r: 210, y: 59.5 }, pagoda: { deg: 225, r: 246, y: profile(246) + 1 },
  lake: { deg: 312, r: 262, y: 21, radius: 42 }, spring: { deg: 290, r: 205, y: profile(205) - 1 }, hut: { deg: 337, r: 284, y: profile(284) },
  foundry: { deg: 204, r: 262, y: profile(262) }, village: { deg: 27, r: 268, y: profile(268) }, summit: { deg: 0, r: 0, y: SUMMIT - 13 },
} as const;
export const roadLine = line(ROAD), trailLines = TRAILS.map((t) => line(t));
let built = false;
export async function buildField(breathe: () => Promise<void>) {
  if (built) return; built = false; mask.fill(0);
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const x = X0 + i * G, z = Z0 + j * G, r = radius(x, z); field[j * N + i] = r > 420 ? profile(r) : rough(x, z, r, bearing(x, z)); } if (j % 6 === 5) await breathe(); }
  // Spring terraces: steps with gentle risers.
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const x = X0 + i * G, z = Z0 + j * G, r = radius(x, z), a = bearing(x, z) / DEG, k = smooth(15, 22, a) * (1 - smooth(70, 80, a)) * smooth(172, 186, r) * (1 - smooth(328, 340, r)); if (k > 0) { const c = j * N + i, st = 2.4, q = field[c] / st, f = q - Math.floor(q); field[c] += ((Math.floor(q) + smooth(0.52, 1, f)) * st - field[c]) * k; } } if (j % 20 === 19) await breathe(); }
  for (const t of trailLines) splat(t, 1.7, 9, 0.75); await breathe();
  const L = SITES.lake; level(L.deg, L.r, L.radius + 3, 20, L.y + 0.9); { const [x, z] = xz(L.deg, L.r); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = Math.hypot(X0 + i * G - x, Z0 + j * G - z); if (d < L.radius + 4) field[j * N + i] = L.y + 0.9 - 7 * (1 - smooth(L.radius - 14, L.radius + 4, d)); } }
  level(SITES.cherry.deg, SITES.cherry.r, 10, 12, SITES.cherry.y); level(SITES.pagoda.deg, SITES.pagoda.r, 14, 11, SITES.pagoda.y); level(SITES.foundry.deg, SITES.foundry.r, 12, 9, SITES.foundry.y); level(SITES.village.deg, SITES.village.r, 13, 9, SITES.village.y); level(SITES.spring.deg, SITES.spring.r, 9, 8, SITES.spring.y); level(SITES.hut.deg, SITES.hut.r, 8, 9, SITES.hut.y); await breathe();
  // The Listener sits in an alcove cut into the mountain, its pool at its knees, its river running out to the edge.
  { const [lx, lz] = xz(135, 1), ux = lx - CX, uz = lz - CZ; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i * G - CX, z = Z0 + j * G - CZ, along = x * ux + z * uz, across = -x * uz + z * ux; if (along < 150 || along > 400 || Math.abs(across) > 70) continue; const k = j * N + i; const hall = smooth(163, 170, along) * (1 - smooth(216, 236, along)) * (1 - smooth(27, 36, Math.abs(across))); field[k] += (SITES.listener.y - field[k]) * hall; } }
  await breathe();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i * G, z = Z0 + j * G; if (x > -46 && x < 40 && z > -190 && z < 60) { const y = x > -5 ? -0.75 : 1.17, k = j * N + i, w = smooth(-46, -30, x) * (1 - smooth(9, 26, x)) * smooth(-190, -150, z) * (1 - smooth(14, 50, z)); field[k] += (y - field[k]) * w; } }
  splat(roadLine.map(([x, y, z]) => (z > -190 && z < 55 && x > -46 ? [x, 1.17 + (y - 1.17) * Math.max(smooth(-30, -46, x), smooth(14, 50, z), smooth(-150, -190, z)), z] : [x, y, z]) as P3), 2.3, 12, 1); await breathe();
  const rl: P3[] = []; for (let s = 36; s < out.nodeS[17] + 48; s += 3) { const p = out.point(s); rl.push([p.x, p.y, p.z]); } splat(rl, 3.4, 17, 0.5, 0.34); await breathe();
  // River: from the pool to the edge, under both bridges.
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i * G, z = Z0 + j * G, w = river(x, z); if (w) { const k = j * N + i; const bed = w[1] - 1.6; field[k] = Math.min(field[k], bed + (field[k] - bed) * smooth(w[2] - 1.2, w[2] + 3.4, w[0])); mask[k] *= smooth(w[2], w[2] + 3, w[0]); } }
  built = true;
}
/** Distance from the river's middle, water surface height, half width there; or null when far from it. */
export function river(x: number, z: number): [number, number, number] | null {
  const dx = x - CX, dz = z - CZ, c = Math.cos(135 * DEG), s = Math.sin(135 * DEG), along = dx * c + dz * s; if (along < 188 || along > EDGE + 20) return null;
  const across = -dx * s + dz * c, bend = 7 * Math.sin((along - 200) / 26) * smooth(222, 250, along), d = Math.abs(across - bend); if (d > 30) return null;
  const pool = 1 - smooth(214, 232, along); return [d, riverY(along), 4.6 + 11 * pool * smooth(186, 196, along)];
}
export const riverY = (along: number) => (along < 226 ? SITES.pool.y : Math.min(SITES.pool.y, profile(along) - 1.6 - 0.8 * smooth(226, 250, along)));
export const riverPoint = (along: number): Vector3 => { const c = Math.cos(135 * DEG), s = Math.sin(135 * DEG), b = 7 * Math.sin((along - 200) / 26) * smooth(222, 250, along); return new Vector3(CX + along * c - b * s, riverY(along), CZ + along * s + b * c); };

const sample = (f: Float32Array, x: number, z: number) => { const u = clamp((x - X0) / G, 0, N - 1.001), v = clamp((z - Z0) / G, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b; };
/** Ground height. */
export const ground = (x: number, z: number) => sample(field, x, z);
/** 1 on a path, 0 off it. */
export const pathMask = (x: number, z: number) => sample(mask, x, z);
export const steep = (x: number, z: number) => { const e = 1.5; return Math.hypot(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e); };
/** A point on the ground by bearing (degrees) and distance from the axis. */
export const P = (deg: number, r: number, up = 0): V3 => { const [x, z] = xz(deg, r); return [x, ground(x, z) + up, z]; };
/** Turn (ry) that makes a model's +Z face out from the mountain at this bearing; its -Z faces the summit. */
export const outward = (deg: number) => Math.PI / 2 - deg * DEG;
/** True where scattered things may stand: off paths, rails, water, the station and the big sites. */
export function free(x: number, z: number, pad = 0): boolean {
  if (pathMask(x, z) > 0.04) return false; const r = radius(x, z); if (r > EDGE - 4) return false; const w = river(x, z); if (w && w[0] < w[2] + 1.5 + pad) return false; if (x > -34 && z > -150 && z < 34) return false;
  for (const [n, s] of Object.entries(SITES)) { const [sx, sz] = xz(s.deg, s.r), k = n === 'lake' ? 45 : n === 'listener' ? 30 : n === 'pool' ? 20 : n === 'summit' ? 50 : 13; if (Math.hypot(x - sx, z - sz) < k + pad) return false; } return true;
}
