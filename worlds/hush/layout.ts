/** Where everything is, and the shape of the ground. Pure numbers: no scene here. */
import { Vector3 } from 'three';
import { clamp, fbm2, noise2, Rail, ridge2, smooth, type RailNode } from '../../src/core';

export const LAKE = { x: 172, z: -152, r: 168, y: -2.6 };
export const PIT = { x: -330, z: -250, r: 138, floor: 26, depth: 80, step: 8, rim: 14 };
export const BELL = { x: -20, z: -620, top: 118, flat: 34 };
export const EAR = { x: -236, z: 262, top: 47 };
export const HALL = { x: -152, z: 34 };
export const ORGAN = { x: 318, z: -246 };
/** The frozen shout: nine arches, each half as big again as the last, along the line in. */
export const ARCHES = Array.from({ length: 9 }, (_, k) => ({ z: 206 + 45 * k, r: 19 * Math.pow(132 / 19, k / 8) }));

export const track: { arrival: RailNode[]; departure: RailNode[]; platform: 'left' } = {
  platform: 'left',
  arrival: [
    { p: [262, 262, -1010], speed: 46, rail: 'light' }, { p: [240, 260, -950], speed: 46 }, { p: [178, 246, -770] }, { p: [150, 222, -590], speed: 40 }, { p: [196, 184, -330], speed: 46 },
    { p: [282, 166, -30], speed: 48 }, { p: [330, 164, 260], speed: 48 }, { p: [338, 162, 500] }, { p: [300, 154, 640], roll: 0.24 }, { p: [212, 140, 728], roll: 0.4, speed: 42 }, { p: [108, 120, 740], roll: 0.36 },
    { p: [30, 96, 690], roll: 0.16, speed: 38 }, { p: [0, 71, 600], speed: 36 }, { p: [0, 46, 490] }, { p: [0, 20, 360], speed: 30 }, { p: [0, 4, 254] }, { p: [0, 0, 190], rail: 'rails', speed: 24 }, { p: [0, 0, 135], speed: 18 }, { p: [0, 0, 60] }, { p: [0, 0, 0], speed: 8 },
  ],
  departure: [
    { p: [0, 0, 0], speed: 8, rail: 'rails' }, { p: [0, 0, -62], rail: 'light', speed: 13 }, { p: [14, 5, -150], speed: 20 }, { p: [66, 24, -278], speed: 27 }, { p: [128, 62, -410], speed: 32 }, { p: [146, 108, -545], speed: 34, roll: -0.12 },
    { p: [118, 150, -690], roll: -0.3 }, { p: [18, 186, -778], speed: 36, roll: -0.34 }, { p: [-108, 216, -760], roll: -0.2 }, { p: [-240, 244, -680], speed: 44 }, { p: [-400, 272, -580], speed: 50 }, { p: [-452, 281, -548], speed: 50 },
  ],
};
export const inn = new Rail(track.arrival), out = new Rail(track.departure);
const under: number[] = []; for (const r of [inn, out]) for (let s = 0; s <= r.length; s += 40) { const p = r.point(s); under.push(p.x, p.z); }

/** Depth of the quarry's terraces: one terrace winds down like the groove of a record. */
export function pit(x: number, z: number): { t: number; d: number; r: number } | null {
  const dx = x - PIT.x, dz = z - PIT.z, r = Math.hypot(dx, dz); if (r > PIT.r + 30) return null;
  const w = 12, a = (Math.atan2(dz, dx) / (Math.PI * 2) + 1) % 1, t = (PIT.r - r) / w, u = t - a, n = Math.floor(u), f = u - n;
  const max = PIT.depth, lvl = (n + a + smooth(0.9, 1, f)) * PIT.step * 1.14; return { t, d: clamp(lvl, 0, max), r };
}
export const HOUSES: [number, number, number, number, number, number, number, number][] = [
  // x, z, facing, w, d, h, roof, open
  [-38, 17, 0, 7, 8, 3.0, 4.6, 1], [-60, 15, 0.08, 6.4, 7, 3.4, 5.4, 0], [-82, 18, -0.06, 8, 8.5, 3.1, 5.6, 1], [-106, 14, 0.1, 6.6, 7.4, 3.6, 5.2, 0], [-47, 53, 3.14, 6.8, 7.4, 3.3, 5.0, 0], [-70, 55, 3.05, 7.6, 8.4, 3.0, 5.8, 1], [-94, 53, 3.2, 6.4, 7, 3.4, 4.8, 0], [-118, 57, 3.0, 7.2, 8, 3.3, 5.4, 0],
  [-44, -14, 0.5, 6.2, 7, 3, 4.8, 0], [-70, -20, 0.2, 7, 7.6, 3.3, 5.6, 0], [-98, -18, -0.2, 6.6, 7.2, 3.1, 5, 0], [-128, -14, 0.7, 7.4, 8, 3.2, 5.8, 1], [-42, 92, 2.7, 6.6, 7.4, 3.2, 5.2, 0], [-68, 96, 3.3, 7.2, 8, 3.1, 5.6, 0], [-98, 92, 3.0, 6.4, 7, 3.5, 4.9, 1], [-126, 98, 2.8, 7, 7.6, 3, 5.4, 0], [-58, 128, 3.0, 6.4, 7, 3.2, 5, 0], [-90, 130, 3.4, 7, 7.8, 3.1, 5.6, 0], [-150, -30, 1.2, 6.4, 7.2, 3.3, 5.2, 0], [-168, 88, 2.2, 6.8, 7.4, 3.2, 5.4, 0], [30, 66, -1.4, 6.6, 7.2, 3.1, 5.0, 1], [38, 96, -1.7, 6.2, 7, 3.2, 4.8, 0],
];
export const STAIR = { a: -0.35 };
/** The ground, with a level yard for every house in the town. */
export function height(x: number, z: number): number {
  let h = land(x, z); if (x > -186 && x < 56 && z > -48 && z < 148) for (let i = 0; i < HOUSES.length; i++) { const p = HOUSES[i], dx = x - p[0], dz = z - p[1], d2 = dx * dx + dz * dz; if (d2 < 169) { yards[i] ??= land(p[0], p[1]); h += (yards[i] - h) * (1 - smooth(6.4, 13, Math.sqrt(d2))); } } return h;
}
const yards: number[] = [];
export const pad = land;
function land(x: number, z: number): number {
  let h = 6 + 9 * fbm2(x / 210, z / 210, 3, 7) + 1.6 * fbm2(x / 34, z / 34, 2, 3) + 0.28 * noise2(x / 5 + z / 14, z / 3.4, 5);
  // Mountains hold the valley, and keep clear of the train's two roads through the air.
  const far = Math.hypot((x + 40) / 1.0, (z + 60) / 1.12), m = smooth(400, 760, far);
  if (m > 0) { let d = 1e9; for (let i = 0; i < under.length; i += 2) d = Math.min(d, (under[i] - x) ** 2 + (under[i + 1] - z) ** 2); const k = smooth(50, 260, Math.sqrt(d)), sun = z > 0 ? smooth(60, 330, Math.abs(x)) : 1; h += m * (26 + (0.25 + 0.75 * k) * sun * 250 * ridge2(x / 330, z / 330, 4, 21) + 30 * k * sun); }
  // The town climbs away from the line.
  const tz = smooth(-105, -40, z) * (1 - smooth(140, 210, z)); h = h * (1 - tz * 0.86) + tz * (0.4 + 27 * smooth(-26, -176, x) + 9 * smooth(16, 120, x));
  const hd = Math.hypot(x - HALL.x, z - HALL.z); h += (24.6 - h) * (1 - smooth(22, 40, hd));
  // The Ear's hill.
  const ed = Math.hypot(x - EAR.x, z - EAR.z); h += (EAR.top - h) * (1 - smooth(20, 128, ed)) ** 1.0;
  // The lake bed.
  const la = Math.atan2(z - LAKE.z, x - LAKE.x), ld = Math.hypot(x - LAKE.x, z - LAKE.z) + 9 * Math.sin(la * 3 + 1) + 5 * Math.sin(la * 7); h += (-8 - h) * (1 - smooth(LAKE.r - 22, LAKE.r + 26, ld));
  const od = Math.hypot(x - ORGAN.x, z - ORGAN.z); h += (1.2 - h) * (1 - smooth(30, 62, od));
  // The Bell's mountain, with its road winding up.
  const bx = x - BELL.x, bz = z - BELL.z, bd = Math.hypot(bx, bz); if (bd < 300) {
    const a = (Math.atan2(bz, bx) / (Math.PI * 2) + 1.25) % 1, k = clamp((bd - BELL.flat) / 210), cone = BELL.top * Math.pow(1 - k, 1.25) + 9 * fbm2(x / 40, z / 40, 3, 13) * k, turns = 1.5, W = 210 / turns, u = (bd - BELL.flat) / W + a, n = Math.floor(u), f = u - n, road = BELL.top * Math.pow(clamp(1 - (((n + 0.5 - a) * W) / 210)), 1.25);
    const on = 1 - smooth(4.5, 15, Math.abs(f - 0.5) * W); let b = cone + (road - cone) * on * smooth(0, 14, bd - BELL.flat); if (bd < BELL.flat + 14) b = Math.max(b, BELL.top * (1 - smooth(BELL.flat, BELL.flat + 14, bd)) + b * smooth(BELL.flat, BELL.flat + 14, bd)); if (bd < BELL.flat) b = BELL.top;
    h = h + (Math.max(h, b) - h) * (1 - smooth(215, 300, bd));
  }
  // The quarry.
  const p = pit(x, z); if (p) { const rim = PIT.rim; h += (rim - h) * (1 - smooth(PIT.r - 4, PIT.r + 30, p.r)); if (p.r < PIT.r) h = p.r < PIT.floor + 8 ? rim - PIT.depth + (p.r > PIT.floor ? 0 : 0) : rim - p.d;
    const s = stair(x, z); if (s !== null && p.r < PIT.r + 6) h = s; }
  // The bed under the rails.
  const lz = clamp(z, -84, 192), td = Math.hypot(x, z - lz); h += (-0.78 - h) * (1 - smooth(7, 30, td));
  // Under the arches the line comes down through the air: keep the ground below it.
  if (z > 185 && z < 330 && x > -26 && x < 26) { const top = lineY(z) - 0.9; if (h > top) h = top + (h - top) * smooth(7, 26, Math.abs(x)); }
  return h;
}
/** Height of the arriving rails at z, on the straight run in. */
let drop: number[] | null = null;
function lineY(z: number): number { if (!drop) { drop = []; for (let s = inn.length - 345; s < inn.length - 150; s += 1) { const p = inn.point(s); drop[Math.round(p.z)] = p.y; } let last = 0; for (let i = 180; i < 340; i++) last = drop[i] ??= last; } return drop[Math.round(z)] ?? 0; }
/** The long stair cut straight down the quarry wall. */
function stair(x: number, z: number): number | null {
  const c = Math.cos(STAIR.a), s = Math.sin(STAIR.a), dx = x - PIT.x, dz = z - PIT.z, al = dx * c + dz * s, ac = Math.abs(-dx * s + dz * c); if (al < PIT.floor || ac > 2.6) return null;
  return PIT.rim - PIT.depth * clamp((PIT.r + 2 - al) / (PIT.r - PIT.floor - 6));
}
export const inPit = (x: number, z: number) => Math.hypot(x - PIT.x, z - PIT.z) < PIT.r;
/** Ground with something to stand on. */
export const g = (x: number, z: number, up = 0.05): [number, number, number] => [x, height(x, z) + up, z];
export const gv = (x: number, z: number, up = 0) => new Vector3(x, height(x, z) + up, z);
