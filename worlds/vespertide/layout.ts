/** Where everything is. One place, so every part of Vespertide agrees. Metres; Y up; the train stops at 0,0,0 heading +Z. */
import { Vector3 } from 'three';
import { clamp, fbm2, lerp, noise2, Rail, ridge2, smooth, type RailNode, type V3 } from '../../src/core';

/** Height of the sea's surface. */
export const SEA = 330;
export const FLOOR = -190;
/** Terraces of the city, west wall: [from x, to x, height]. Walls between them are about 4 m thick. */
export const LEDGE = { x0: -34, x1: 44, y: -0.9 }, T1 = { x0: 48, x1: 86, y: -22 }, T2 = { x0: 90, x1: 130, y: -50 }, T3 = { x0: 134, x1: 168, y: -80 };
export const CITY = { z0: -215, z1: 215 };
/** Vesper, the sixth bell, hangs here. y is the mouth. */
export const VESPER = { x: 220, z: 0, mouth: -88, crown: -26, r: 27 };
/** The Listener sits against the north end, facing +Z (south). */
export const LISTENER = { x: 215, z: -455, base: FLOOR, height: 205, face: new Vector3(215, -28, -428) };

export interface BellSite { id: string; name: string; /** centre of the bell's mouth */ at: V3; /** mouth radius */ size: number; dome: { at: V3; r: number }; midi: number }
/** The five that can be rung from the start, then Vesper. dome = the sphere of air each one opens. */
export const BELLS: BellSite[] = [
  { id: 'wick', name: 'Wick', at: [66, -18.4, 6], size: 1.7, dome: { at: [66, -20, 6], r: 46 }, midi: 62 },
  { id: 'nave', name: 'Old Nave', at: [-176, 124, -70], size: 2.1, dome: { at: [-176, 112, -70], r: 56 }, midi: 65 },
  { id: 'crucible', name: 'Crucible', at: [110, -40, -128], size: 2.6, dome: { at: [112, -46, -128], r: 58 }, midi: 69 },
  { id: 'cinder', name: 'Cinder', at: [214, -180, 214], size: 2.4, dome: { at: [214, -186, 214], r: 60 }, midi: 67 },
  { id: 'palm', name: 'Palm', at: [176, -99, -366], size: 2.8, dome: { at: [176, -100, -366], r: 54 }, midi: 74 },
  { id: 'vesper', name: 'Vesper', at: [VESPER.x, VESPER.mouth, VESPER.z], size: VESPER.r, dome: { at: [205, -70, -90], r: 352 }, midi: 38 },
];
/** The air round Lanternhead station never closes. */
export const STATION_DOME = { at: [12, 2, -50] as V3, r: 78 };

const T = (p: V3, o: Partial<RailNode> = {}): RailNode => ({ p, ...o });
export const track = {
  platform: 'left' as const,
  arrival: [
    T([215, 352, 800], { speed: 30, rail: 'water' }), T([215, 352, 730]), T([215, 346, 660], { speed: 36, rail: 'light' }), T([215, 300, 585], { speed: 44 }), T([214, 160, 440], { speed: 52 }), T([214, 10, 290], { speed: 52 }), T([216, -92, 150], { speed: 44 }),
    T([220, -122, 20], { speed: 40 }), T([228, -96, -130], { speed: 40, roll: 0.05 }), T([232, -58, -260], { speed: 34, roll: -0.2 }), T([204, -38, -345], { speed: 30, roll: -0.35 }), T([134, -24, -374], { speed: 30, roll: -0.35 }), T([60, -11, -330], { speed: 30, roll: -0.25 }), T([12, -2, -250], { speed: 28, roll: -0.08 }),
    T([0, 0, -190], { speed: 24, rail: 'rails' }), T([0, 0, -160]), T([0, 0, -131], { speed: 16 }), T([0, 0, -60]), T([0, 0, 0], { speed: 7 }),
  ],
  departure: [
    T([0, 0, 0], { speed: 7, rail: 'rails' }), T([0, 0, 60], { speed: 16 }), T([0, 0, 130], { speed: 24 }), T([14, 3, 190], { rail: 'light', speed: 28 }), T([70, 14, 262], { roll: 0.2 }), T([160, 32, 270], { speed: 32, roll: 0.35 }), T([262, 58, 190], { roll: 0.35 }), T([306, 92, 50], { speed: 36, roll: 0.35 }), T([262, 126, -80], { roll: 0.35 }),
    T([150, 160, -100], { roll: 0.35 }), T([104, 196, 10], { roll: 0.35 }), T([170, 238, 110], { speed: 40, roll: 0.25 }), T([290, 296, 130], { speed: 46, roll: 0.1 }), T([400, 352, 90], { speed: 46, rail: 'none' }), T([500, 392, 46], { speed: 42 }), T([590, 412, 8], { speed: 40 }), T([680, 420, -30], { speed: 40 }), T([740, 422, -55], { speed: 40 }),
  ],
};
export const inRail = new Rail(track.arrival), outRail = new Rail(track.departure);

// Space kept clear round the train, as a coarse grid of "ground may not be higher than this".
const G0X = -420, G0Z = -640, GS = 8, GW = 130, GH = 160, lim = new Float32Array(GW * GH).fill(1e4);
for (const r of [inRail, outRail]) for (let s = 0; s <= r.length; s += 7) {
  const p = r.point(s); if (p.y > 190) continue; const flat = Math.abs(p.x) < 0.5 && Math.abs(p.y) < 0.2; const R = 7, ci = Math.round((p.x - G0X) / GS), cj = Math.round((p.z - G0Z) / GS);
  for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i >= GW || j >= GH) continue; const d = Math.hypot(G0X + i * GS - p.x, G0Z + j * GS - p.z), v = flat ? p.y - 0.9 + Math.max(0, d - 20) * 2.2 : p.y - 6 + Math.max(0, d - 13) * 1.7, k = j * GW + i; if (v < lim[k]) lim[k] = v; }
}
const limit = (x: number, z: number) => {
  const a = (x - G0X) / GS, b = (z - G0Z) / GS, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= GW - 1 || j >= GH - 1) return 1e4; const f = a - i, g = b - j, k = j * GW + i;
  return lerp(lerp(lim[k], lim[k + 1], f), lerp(lim[k + GW], lim[k + GW + 1], f), g);
};
/** The trench wanders a little away from the city. */
export const meander = (z: number) => 24 * Math.sin(z / 150) * smooth(230, 420, Math.abs(z));
const stepUp = (a: number, b: number, x: number, y0: number, y1: number) => lerp(y0, y1, clamp((x - a) / (b - a)));

/** Ground height. Pure. Single valued: overhangs and rooms are meshes on top. */
export function height(x: number, z: number): number {
  const u = x - meander(z), n = fbm2(x / 70, z / 70, 4, 21), fine = fbm2(x / 13, z / 13, 3, 5);
  const shelf = 101 + 13 * fbm2(x / 120, z / 120, 4, 3) + 2.2 * fine + smooth(-120, -380, x) * 34;
  // West wall in the city: cut terraces.
  const cut = u < -34 ? stepUp(-34, -78, u, LEDGE.y, 1) : 0;
  let city: number;
  if (u < -34) city = lerp(LEDGE.y, shelf, smooth(0, 1, clamp((-34 - u) / 46)) + 0.05 * n * (cut ? 1 : 0));
  else if (u < 46) city = stepUp(44, 47, u, LEDGE.y, T1.y); else if (u < 88) city = stepUp(86, 89, u, T1.y, T2.y); else if (u < 132) city = stepUp(130, 133, u, T2.y, T3.y);
  else { const long = z > 100 && z < 332 ? lerp(T3.y, FLOOR + 1, smooth(0, 1, (z - 104) / 224) * 0.35 + clamp((z - 104) / 224) * 0.65) : 1e4; city = u < 168 ? T3.y : u < 184 ? Math.min(stepUp(168, 184, u, T3.y, FLOOR), 1e4) : FLOOR; if (long < 1e3 && u > 150 && u < 200) { const bench = u < 176 ? long : stepUp(176, 186, u, long, FLOOR); city = u < 166 ? lerp(T3.y, bench, smooth(158, 166, u) * smooth(100, 110, z)) : bench; } }
  // West wall in the wild: strata, broken by noise.
  const w = clamp((u + 62 + 22 * n) / 236), ws = Math.floor(w * 6 + n * 1.2) / 6, wt = lerp(w, ws + smooth(0.55, 1, (w * 6 + n * 1.2) - Math.floor(w * 6 + n * 1.2)) / 6, 0.6);
  const wild = lerp(shelf, FLOOR, clamp(wt)) + fine * 3;
  const inCity = smooth(CITY.z0 - 40, CITY.z0, z) * (1 - smooth(CITY.z1, CITY.z1 + 40, z)); let h = inCity >= 1 ? city : inCity <= 0 ? wild : lerp(wild, city, inCity); if (u > 150 && z > 180 && z < 340) h = u < 200 ? lerp(h, city, smooth(150, 160, u)) : h;
  // Floor: silt dunes, wider at the garden (south) and at the Listener (north).
  const wide = 66 * smooth(110, 200, z) * (1 - smooth(400, 500, z)) + 60 * smooth(-250, -340, z), e0 = 264 + wide * 0.9;
  if (u > 186) h = Math.min(h, FLOOR + 2 * fine + 5 * Math.max(0, n) + 3); if (z < -290 && u > 120 - 0) h = Math.min(h, lerp(h, FLOOR + 2 * fine, smooth(120, 160, u) * smooth(-290, -330, z)));
  // East wall: steep, fluted.
  if (u > e0 - 14) { const k = clamp((u - e0 - 10 * n) / 92), flute = 1 - Math.abs(noise2(z / 9, u / 60, 8)); h = Math.max(h, lerp(FLOOR + 2 * fine, 118 + 16 * n + smooth(360, 520, u) * 26, Math.pow(k, 0.72)) + flute * 10 * smooth(0, 0.15, k) * (1 - smooth(0.85, 1, k)) + 3 * fine); }
  // Both ends close.
  const north = smooth(-468, -540, z - 14 * n), south = smooth(440, 560, z + 16 * n), top = shelf + 10 * ridge2(x / 90, z / 90, 3, 4); h = lerp(h, Math.max(h, top), Math.max(north, south));
  return Math.min(h, limit(x, z));
}
/** Flat enough and clear of track, for things that stand on the ground. */
export const slopeAt = (x: number, z: number) => Math.hypot(height(x + 1, z) - height(x - 1, z), height(x, z + 1) - height(x, z - 1)) / 2;
export const onGround = (x: number, z: number, up = 0): V3 => [x, height(x, z) + up, z];
/** Is a point within `d` metres of the train's way? */
export function nearTrack(p: Vector3 | V3, d: number): boolean { const [x, y, z] = Array.isArray(p) ? p : [p.x, p.y, p.z], q = new Vector3(); for (const r of [inRail, outRail]) for (let s = 0; s < r.length; s += 9) { r.point(s, q); if (Math.hypot(q.x - x, q.y - y, q.z - z) < d) return true; } return false; }
