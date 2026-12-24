/** Where everything is. Metres; -Z is north, the sun and the Gullet are west (-X). Pure numbers and functions, no scene. */
import { Vector3 } from 'three';
import { clamp, fbm2, noise2, Rail, ridge2, smooth, type RailNode, type V3 } from '../../src/core';

export const C = { x: -380, z: -60 };                     // caldera centre, and the Spindle
export const BASIN = 300;                                  // seabed radius
export const MOON_R = 62;
export const PIT = { x: -660, z: -60, r: 80, floor: 28, top: -14, bottom: -112 };
export type MooringId = 'halt' | 'pourhouse' | 'ashbed' | 'gullet' | 'spindle';
/** winch: where the player works the windlass (feet). moon: where the moon's centre hangs when moored there. */
export const MOORINGS: Record<MooringId, { name: string; winch: V3; moon: V3 }> = {
  halt: { name: 'the Halt', winch: [-32, 0.4, -34], moon: [-190, 135, -60] },
  pourhouse: { name: 'the Pourhouse', winch: [-330, 14, -372], moon: [-380, 135, -250] },
  ashbed: { name: 'the Ashbed', winch: [-420, 10, 268], moon: [-380, 135, 130] },
  gullet: { name: 'the Gullet', winch: [-640, 24, 86], moon: [-570, 135, -60] },
  spindle: { name: 'the Spindle', winch: [-380, 118, -52], moon: [-380, 184, -60] },
};

// ---------------------------------------------------------------- the line
export const ARRIVAL: RailNode[] = [
  { p: [-860, 262, -590], speed: 34, rail: 'none' }, { p: [-812, 252, -530], speed: 32 }, { p: [-640, 214, -330], speed: 28 }, { p: [-500, 178, -160], speed: 24, roll: -0.12 },
  { p: [-430, 146, -10], speed: 26 }, { p: [-350, 98, 130], speed: 30 }, { p: [-230, 50, 245], speed: 30, roll: -0.12 }, { p: [-100, 18, 296], speed: 28, rail: 'rails', roll: -0.1 },
  { p: [-22, 5, 262], speed: 24, roll: -0.08 }, { p: [0, 0.6, 196], speed: 20 }, { p: [0, 0, 150], speed: 16 }, { p: [0, 0, 80], speed: 13 }, { p: [0, 0, 0], speed: 8 },
];
/** The pit is one long terrace winding down: radius and height at t turns from the start (due west). */
export const TURNS = 2, spiralR = (t: number) => PIT.r - (PIT.r - 30) * (t / TURNS), spiralY = (t: number) => PIT.top + (-106 - PIT.top) * (t / TURNS);
const spiral = (t: number): V3 => { const a = Math.PI - t * Math.PI * 2, r = spiralR(t); return [PIT.x + Math.cos(a) * r, spiralY(t), PIT.z + Math.sin(a) * r]; };
const DEP: RailNode[] = [
  { p: [0, 0, 0], speed: 8 }, { p: [0, 0, -60], speed: 14 }, { p: [-12, 3, -170], speed: 22 }, { p: [-80, 12, -300], speed: 28 }, { p: [-220, 24, -408], speed: 30 }, { p: [-380, 30, -446], speed: 30 },
  { p: [-540, 22, -414], speed: 32 }, { p: [-668, 8, -316], speed: 34 }, { p: [-734, -6, -190], speed: 34 },
];
for (let t = 0; t <= TURNS + 1e-6; t += 0.125) DEP.push({ p: spiral(t), speed: 32, roll: -0.2 });
{ const e = spiral(TURNS); DEP.push({ p: [e[0] + 3, e[1] - 3, e[2] + 22], speed: 34 }, { p: [e[0] + 14, e[1] - 6, e[2] + 52], speed: 36 }, { p: [e[0] + 40, e[1] - 9, e[2] + 104], speed: 40 }, { p: [e[0] + 68, e[1] - 12, e[2] + 160], speed: 40 }); }
export const DEPARTURE = DEP;
export const railIn = new Rail(ARRIVAL), railOut = new Rail(DEPARTURE);
/** Distance along the departure where the bore under the pit begins. */
export const BORE_AT = railOut.nodeS[DEP.length - 4];

// ---------------------------------------------------------------- roads: polylines pressed into the ground
export interface Road { name: string; w: number; pts: V3[] }
export const ROADS: Road[] = [
  { name: 'terrace', w: 13, pts: [[-10, 0.35, 118], [-14, 0.35, 60], [-16, 0.35, 0], [-20, 0.35, -40], [-24, 0.4, -74]] },
  // Halt to seabed: a long switchback under the terrace wall
  { name: 'tide stair', w: 4.5, pts: [[-30, 0.4, -52], [-46, -3, -40], [-58, -12, -8], [-64, -22, 26], [-76, -29, 40], [-86, -34, 14], [-92, -42, -22], [-104, -47, -52]] },
  { name: 'causeway', w: 4.5, pts: [[-104, -47, -52], [-150, -41, -62], [-210, -40.5, -50], [-270, -40, -66], [-318, -34, -62], [-340, -22, -58], [-350, -8, -60]] },
  { name: 'north flats', w: 3.5, pts: [[-210, -40.5, -50], [-236, -43, -130], [-280, -43, -210], [-306, -36, -270], [-318, -22, -312], [-324, -8, -340], [-330, 2, -356]] },
  { name: 'south flats', w: 3.5, pts: [[-270, -40, -66], [-290, -43, 20], [-330, -43, 100], [-352, -36, 170], [-372, -22, 216], [-396, -6, 246], [-412, 6, 262]] },
  { name: 'west flats', w: 3.5, pts: [[-420, -8, -60], [-440, -24, -58], [-470, -38, -40], [-520, -41, 0], [-560, -36, 40], [-596, -20, 66], [-616, -2, 84], [-634, 18, 92], [-640, 24, 90]] },
  { name: 'pit road', w: 4, pts: [[-640, 24, 90], [-690, 22, 74], [-738, 14, 36], [-752, 2, -10], [-748, -10, -50], [-741, -14, -62]] },
  // High road round the rim, always dry
  { name: 'rim north', w: 4.5, pts: [[-24, 0.4, -74], [-34, 3, -140], [-66, 8, -220], [-130, 12, -296], [-210, 13, -352], [-280, 13, -372], [-330, 14, -372]] },
  { name: 'rim south', w: 4.5, pts: [[-14, 0.35, 60], [-30, 2, 112], [-60, 5, 170], [-120, 9, 224], [-200, 12, 262], [-290, 13, 284], [-370, 11, 284], [-420, 10, 268]] },
  { name: 'rim southwest', w: 4, pts: [[-420, 10, 268], [-490, 14, 244], [-550, 20, 200], [-600, 25, 140], [-640, 24, 90]] },
];

// ---------------------------------------------------------------- pressed grid
const G = { x0: -1000, z0: -760, n: 420, m: 400, c: 3 };
const dist = new Float32Array(G.n * G.m).fill(99), lvl = new Float32Array(G.n * G.m), wide = new Float32Array(G.n * G.m), railD = new Float32Array(G.n * G.m).fill(99), railY = new Float32Array(G.n * G.m);
function stamp(x: number, y: number, z: number, w: number, reach: number, D: Float32Array, Y: Float32Array, Wd?: Float32Array) {
  const i0 = Math.max(0, Math.floor((x - reach - G.x0) / G.c)), i1 = Math.min(G.n - 1, Math.ceil((x + reach - G.x0) / G.c)), j0 = Math.max(0, Math.floor((z - reach - G.z0) / G.c)), j1 = Math.min(G.m - 1, Math.ceil((z + reach - G.z0) / G.c));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.max(0, Math.hypot(G.x0 + i * G.c - x, G.z0 + j * G.c - z) - w), k = j * G.n + i; if (d < D[k] || (d === 0 && D[k] === 0 && Math.random() < 0)) { D[k] = d; Y[k] = y; if (Wd) Wd[k] = w; } }
}
/** Smooth curve through a road's points, one sample a metre. */
export function roadPoints(r: Road, step = 1): Vector3[] {
  const out: Vector3[] = []; for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[Math.max(0, i - 1)], b = r.pts[i], c = r.pts[i + 1], d = r.pts[Math.min(r.pts.length - 1, i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[2] - b[2]) / step)); for (let k = 0; k < n; k++) { const t = k / n, f = (q: number) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); out.push(new Vector3(f(0), b[1] + (c[1] - b[1]) * t, f(2))); } } out.push(new Vector3(...r.pts[r.pts.length - 1])); return out;
}
// Nearest centreline wins, so a stamp's own height is taken from the closest sample.
{ const near = new Float32Array(G.n * G.m).fill(1e9);
  for (const r of ROADS) for (const p of roadPoints(r, 1.5)) { const R = r.w + 26, i0 = Math.max(0, Math.floor((p.x - R - G.x0) / G.c)), i1 = Math.min(G.n - 1, Math.ceil((p.x + R - G.x0) / G.c)), j0 = Math.max(0, Math.floor((p.z - R - G.z0) / G.c)), j1 = Math.min(G.m - 1, Math.ceil((p.z + R - G.z0) / G.c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = Math.hypot(G.x0 + i * G.c - p.x, G.z0 + j * G.c - p.z), d = q - r.w, k = j * G.n + i; if (d < near[k]) { near[k] = d; dist[k] = Math.max(0, d); lvl[k] = p.y; wide[k] = r.w; } } } }
{ const v = new Vector3(); for (const [path, s0, s1] of [[railIn, railIn.length - 520, railIn.length], [railOut, 0, railOut.nodeS[8]]] as const) for (let s = s0; s <= s1; s += 2) { path.point(s, v); stamp(v.x, v.y, v.z, 2.6, 26, railD, railY); } }
const bil = (A: Float32Array, u: number, v: number) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * G.n + i; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + G.n] * (1 - a) + A[k + G.n + 1] * a) * b; };
/** Metres from the edge of the nearest road (0 on it), and that road's height. 99 when none is near. */
export function roadAt(x: number, z: number): { d: number; y: number } { const u = (x - G.x0) / G.c, v = (z - G.z0) / G.c; if (u < 1 || v < 1 || u >= G.n - 2 || v >= G.m - 2) return { d: 99, y: 0 }; return { d: bil(dist, u, v), y: bil(lvl, u, v) }; }
export function railAt(x: number, z: number): { d: number; y: number } { const u = (x - G.x0) / G.c, v = (z - G.z0) / G.c; if (u < 1 || v < 1 || u >= G.n - 2 || v >= G.m - 2) return { d: 99, y: 0 }; const i = Math.round(u), j = Math.round(v), k = j * G.n + i; return { d: bil(railD, u, v), y: railY[k] }; }

// ---------------------------------------------------------------- ground
const wgt = (a: number, c: number, w: number) => { let d = Math.abs(a - c); if (d > Math.PI) d = Math.PI * 2 - d; return 1 - smooth(w * 0.55, w, d); };
/** How much a point belongs to each quarter of the rim, 0..1. */
export function quarter(x: number, z: number) { const a = Math.atan2(z - C.z, x - C.x); return { e: wgt(a, 0, 0.85), n: wgt(a, -Math.PI / 2, 0.85), s: wgt(a, Math.PI / 2, 0.85), w: wgt(a, Math.PI, 0.85) }; }
export type Shape = (x: number, z: number, h: number) => number;
/** Region files push their own terraces, mounds and hollows here. Reject far points first: this runs for every vertex. */
export const shapes: Shape[] = [];

export function pitHeight(x: number, z: number): number | null {
  const dx = x - PIT.x, dz = z - PIT.z, r = Math.hypot(dx, dz); if (r > PIT.r + 12) return null; if (r < PIT.floor - 4) return PIT.bottom;
  let t = (Math.PI - Math.atan2(dz, dx)) / (Math.PI * 2); const per = (PIT.r - 30) / TURNS; // radius lost per turn
  // whole turns so that this angle's ledge is the one nearest at or outside r
  const k = (PIT.r - r) / per - t, n = Math.round(k), off = (k - n) * per; // metres inward from the ledge centre
  t += n; const y = spiralY(Math.min(TURNS, Math.max(0, t))), half = 5.2; let h = y - 1.0; const drop = (spiralY(0) - spiralY(1));
  if (t < -0.02) { h = PIT.top + 6; return h; } if (Math.abs(off) > half) { const q = smooth(half, per / 2 + 0.01, Math.abs(off)) * 0.5; h += off > 0 ? -drop * q : drop * q; }
  if (t > TURNS) h = Math.max(PIT.bottom, h); return Math.max(PIT.bottom, r < PIT.floor + 6 ? PIT.bottom + (h - PIT.bottom) * smooth(PIT.floor - 4, PIT.floor + 1, r) : h);
}
export function height(x: number, z: number): number {
  const dx = x - C.x, dz = z - C.z, R = Math.hypot(dx, dz), r = R + 16 * noise2(x / 74, z / 74, 3) + 5 * noise2(x / 21, z / 21, 4), q = quarter(x, z);
  // seabed: low swells, cut by channels that never run dry
  let h = -50 + 5.5 * fbm2(x / 64, z / 64, 4, 7); if (R < BASIN + 60) { const ch = 1 - Math.abs(noise2(x / 120 + 3.1, z / 120, 21)); h -= 17 * smooth(0.86, 0.985, ch) * smooth(46, 80, R); }
  // shore and shelf
  const shelf = q.e * -1 + q.n * 12 + q.s * 10 + q.w * 23 + (1 - Math.min(1, q.e + q.n + q.s + q.w)) * 11 + 3 * fbm2(x / 40, z / 40, 3, 12), up = smooth(BASIN - 22, BASIN + 36, r);
  h += (shelf - h) * up;
  // rim mountains
  const mt = smooth(400, 640, r + 24 * q.n); if (mt > 0) h += mt * (54 + 150 * ridge2(x / 230, z / 230, 5, 5)); if (R > 330) h += smooth(395, 440, r) * 14 * Math.max(0, fbm2(x / 60, z / 60, 3, 31) + 0.2);
  // Spindle island
  if (R < 90) h = Math.max(h, -9 - 46 * smooth(36, 78, R + 4 * noise2(x / 9, z / 9, 8)));
  for (const f of shapes) h = f(x, z, h);
  const p = pitHeight(x, z); if (p !== null) { const d = Math.hypot(x - PIT.x, z - PIT.z); h = d < PIT.r + 5 ? p : p + (h - p) * smooth(PIT.r + 5, PIT.r + 12, d); }
  // roads, then rails
  const rd = roadAt(x, z); if (rd.d < 24) h = rd.y + (h - rd.y) * smooth(0, 14 + Math.min(10, Math.abs(h - rd.y) * 0.35), rd.d);
  const rl = railAt(x, z); if (rl.d < 24 && p === null) { const y = rl.y - 0.75; if (h > y || y - h < 7) h = y + (h - y) * smooth(0.4, 22, rl.d); }
  return h;
}
export const g = (x: number, z: number, up = 0.1): V3 => [x, height(x, z) + up, z];
export { clamp };
