/** The lie of the land: tracks, ground, sand. Everything here is a pure function of place (and hour, for sand). */
import { Color, Vector3 } from 'three';
import { clamp, fbm2, lerp, noise2, Rail, smooth, type RailNode, type V3 } from '../../src/core';

/** Centre of the pendulum bowl, the pivot above it, and the radius of the sphere the pendulum has cut. */
export const BOWL = { x: -170, z: -360, pivotY: 190, R: 262, ledge: 180, wall: 216 };
/** The great face: centre of the dial, its radius, and the plane it stands in (it looks south, +z). */
export const FACE = { x: -170, y: 92, z: -588, r: 80 };
/** The hall of the Movement, behind the face. Floor at y = 0. */
export const HALL = { x0: -252, x1: -88, z0: -752, z1: -592, floor: 0, roof: 150 };
export const DOOR = { y: 20, w: 12, h: 13 };
export const HELD = 18.83;
export const NAVE = { x: -158, z: 235, r: 13, floor: -46 };
export const GNOMON = { x: -370, z: 190 };

const D = Math.PI / 180;
const ring = (deg: number, y: number, speed: number, r = 203): RailNode => ({ p: [BOWL.x + r * Math.cos(deg * D), y, BOWL.z - r * Math.sin(deg * D)], speed });
export const arrivalNodes: RailNode[] = [
  { p: [-760, 99, 640], speed: 30 }, { p: [-715, 99, 636] }, { p: [-600, 98, 610], speed: 30 }, { p: [-450, 97, 556], speed: 27 }, { p: [-300, 92, 512], speed: 25 }, { p: [-200, 82, 476], speed: 24 }, { p: [-110, 64, 432], speed: 24 },
  { p: [-42, 40, 366], speed: 24 }, { p: [-8, 17, 286], speed: 21 }, { p: [0, 3, 212], speed: 18 }, { p: [0, 0, 160], speed: 16 }, { p: [0, 0, 135], speed: 14 }, { p: [0, 0, 60], speed: 9 }, { p: [0, 0, 0], speed: 5 },
];
export const departureNodes: RailNode[] = [
  { p: [0, 0, 0], speed: 6 }, { p: [0, 0, -40], speed: 14 }, { p: [0, 0.6, -110], speed: 22 }, { p: [4, 3, -200], speed: 30 }, ring(-15, 5, 34), ring(5, 7, 36), ring(30, 10, 36), ring(60, 13, 34), ring(90, 16, 30), ring(120, 19, 34), ring(150, 22, 38), ring(180, 24, 40), ring(203, 26, 38),
  { p: [-296, 28, -207], speed: 32 }, { p: [-240, 28, -178], speed: 28 }, { p: [-190, 28, -200], speed: 28 }, { p: [-171, 27, -250], speed: 32 }, { p: [-170, 26, -300], speed: 38 }, { p: [-170, 23, -420], speed: 38 }, { p: [-170, 20, -540], speed: 30 }, { p: [-170, 20, -640], speed: 24 }, { p: [-170, 20, -760], speed: 30 }, { p: [-170, 20, -830], speed: 34 },
];
export const arrival = new Rail(arrivalNodes), departure = new Rail(departureNodes);
/** Where along the departure the train jumps the gap the pendulum swings through. */
export const GAP_S = (() => { let b = 0, bd = 1e9; const v = new Vector3(); for (let s = departure.length * 0.6; s < departure.length; s += 1) { departure.point(s, v); const d = Math.abs(v.z - BOWL.z) + Math.abs(v.x - BOWL.x); if (d < bd) { bd = d; b = s; } } return b; })();
export const GAP_HALF = 12;

// ------------------------------------------------------------ paths cut into the rock
interface Way { pts: V3[]; half: number; feather: number; mode: 'path' | 'track' }
const ways: Way[] = [
  { half: 3.2, feather: 5, mode: 'path', pts: [[-44, 1.2, 92], [-47, -2, 118], [-51, -12, 150], [-56, -23, 182], [-62, -34, 216], [-72, -44, 252], [-86, -46, 275]] },
  { half: 3.4, feather: 6, mode: 'path', pts: [[-364, 0, -300], [-380, 8, -268], [-392, 20, -226], [-384, 33, -186], [-352, 43, -158], [-318, 46, -120], [-310, 47, -60]] },
  { half: 3.4, feather: 6, mode: 'path', pts: [[-262, 86, 372], [-242, 74, 335], [-232, 54, 290], [-226, 32, 246], [-220, 8, 200], [-212, -18, 156], [-200, -40, 112], [-186, -46, 88]] },
];
const trackWay = (r: Rail, from: number, to: number): Way => { const pts: V3[] = []; for (let s = from; s <= to; s += 5) { const p = r.point(s); pts.push([p.x, p.y, p.z]); } return { pts, half: 4.6, feather: 6, mode: 'track' }; };
ways.push(trackWay(arrival, 0, arrival.length), trackWay(departure, 0, 330));
const CELL = 24, grid = new Map<number, { w: Way; a: V3; b: V3 }[]>(), key = (x: number, z: number) => (x + 512) * 2048 + z + 512;
for (const w of ways) for (let i = 0; i < w.pts.length - 1; i++) {
  const a = w.pts[i], b = w.pts[i + 1], m = w.half + w.feather + 1;
  for (let x = Math.floor((Math.min(a[0], b[0]) - m) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + m) / CELL); x++) for (let z = Math.floor((Math.min(a[2], b[2]) - m) / CELL); z <= Math.floor((Math.max(a[2], b[2]) + m) / CELL); z++) { const k = key(x, z); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push({ w, a, b }); }
}

// ------------------------------------------------------------ ground
export const canyonX = (z: number) => -130 - 26 * smooth(90, 420, z) + 6 * Math.sin(z / 70) * smooth(150, 260, z);
export const canyonW = (z: number) => (z < -130 ? lerp(14, 34, smooth(-140, -250, z)) : lerp(14, 56, smooth(-120, 10, z)) + 24 * smooth(60, 260, z)) * (1 - smooth(480, 580, z));
/** How far outside the canyon floor a point is; below 0 is on the floor. */
export const canyonD = (x: number, z: number) => Math.abs(x - canyonX(z)) - canyonW(z);
const step = (h: number, size: number, sharp: number) => { const k = h / size, f = Math.floor(k), t = k - f; return (f + smooth(0.5 - 0.5 / sharp, 0.5 + 0.5 / sharp, t)) * size; };

const lineZ: [number, number][] = []; { let j = 0; const v = new Vector3(); for (let s = arrival.length; s > 0 && j < 340; s -= 1) { arrival.point(s, v); while (j < 340 && v.z >= 125 + j) { lineZ[j++] = [v.x, v.y]; } } }
const lineAt = (z: number) => lineZ[Math.min(lineZ.length - 1, Math.max(0, Math.round(z - 125)))];
export function ground(x: number, z: number): number {
  const wob = fbm2(x / 90, z / 90, 3, 3), buttress = 13 * fbm2(x / 46, z / 46, 3, 8);
  // Plateaus: high in the east and north, low in the west where the sun must be seen.
  const east = smooth(-40, 60, x), north = smooth(-480, -590, z), south = smooth(230, 440, z);
  let rim = lerp(lerp(46, 97, south), 104, east); rim = lerp(rim, 146, north); rim += 9 * wob * (1 - 0.6 * smooth(-280, -420, x));
  // The bench that carries the town and the station, and the town's terraces.
  let h = rim;
  const zt = smooth(205, 160, z) * smooth(-330, -250, z), xs = x - 5 * buttress * 0.12;
  if (zt > 0) {
    const town = smooth(150, 128, z) * smooth(-118, -96, z);
    const bench = x < 33 ? 1.2 : x < 35 ? lerp(1.2, 9.2, x - 33 > 1 ? 1 : x - 33) : x < 58 ? 9.2 : x < 60 ? lerp(9.2, 18.2, smooth(58, 59, x)) : 18.2;
    const back = lerp(smooth(28, 58, xs), smooth(84, 108, xs), town);
    const b = lerp(lerp(0.4 + 0.5 * wob, bench, town), rim, back); h = lerp(rim, b, zt * (x > -122 ? 1 : 0));
    if (x <= -122) h = rim;
  }
  // The bowl: ledge, wall, then the sphere itself.
  const bx = x - BOWL.x, bz = z - BOWL.z, r = Math.hypot(bx, bz);
  if (r < 290) {
    const niche = Math.exp(-((bz / 30) ** 4)) * smooth(150, 190, Math.abs(bx)), wall = BOWL.wall + buttress * 0.7 * (1 - niche) + 28 * niche, a = Math.atan2(bz, bx); let b = 0.4 * wob;
    if (r > wall) b = lerp(b, rim + 6, smooth(wall, wall + 30, r)); h = Math.min(h, b);
    if (r < BOWL.ledge) { const s = BOWL.pivotY - Math.sqrt(BOWL.R * BOWL.R - r * r); h = Math.min(h, s + rosette(r, a) * 0.5 * smooth(180, 165, r)); }
  }
  // The river of sand's channel, from the upper canyon through the waist into the bowl.
  if (z > -300 && z < 600) {
    const d = canyonD(x, z) + buttress * (0.35 + 0.4 * smooth(40, 200, z)) * smooth(0, 12, canyonD(x, z)), yf = lerp(-47, -58, smooth(-140, -260, z)) + 1.2 * wob;
    if (d < 80) { const c = d <= 0 ? yf : yf + step(d * 2.9, 15.5, 2.1) + d * 0.35; h = Math.min(h, c); }
  }
  // Open the canyon side of the line where it comes down, so the windows look out over the sand and not into rock.
  if (z > 126 && z < 460 && x < 0) { const [tx, ty] = lineAt(z), d = tx - x; if (d > 2) { const lim = ty + lerp(0.3, -2.4, smooth(1, 9, ty)) - 0.28 * Math.max(0, d - 8) * smooth(1, 9, ty); if (h > lim) h = lerp(h, lim, smooth(2, 4, d) * smooth(460, 435, z)); } }
  // The slot in the cliff that the hall is built into, and its forecourt.
  if (z < -560 && x > HALL.x0 - 14 && x < HALL.x1 + 14 && z > HALL.z0 - 10) { const k = smooth(HALL.x0 - 12, HALL.x0 - 7, x) * smooth(HALL.x1 + 12, HALL.x1 + 7, x) * smooth(HALL.z0 - 9, HALL.z0 - 5, z); h = lerp(h, Math.min(h, -0.35), k); }
  // Tracks and footpaths.
  const l = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (l) {
    let bd = 1e9, by = 0, bw: Way | null = null, bq = 1e9;
    for (const s of l) { const ax = s.a[0], az = s.a[2], dx = s.b[0] - ax, dz = s.b[2] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(ax + dx * t - x, az + dz * t - z), q = d - s.w.half; if (q < bq) { bq = q; bd = d; by = s.a[1] + (s.b[1] - s.a[1]) * t; bw = s.w; } }
    if (bw) { const k = 1 - smooth(bw.half, bw.half + bw.feather, bd);
      if (bw.mode === 'path') h = lerp(h, by, k); else { const y = by - 0.74; if (h > y) h = lerp(h, y, k); else if (y - h < 5) h = lerp(h, y, (1 - smooth(3, 7, bd)) * (1 - smooth(3, 5, y - h))); } }
  }
  return h;
}
/** The figure a slowly turning pendulum draws: crossing petals. About -1..1. */
export const rosette = (r: number, a: number) => { const k = 24; let v = -1; for (const s of [1, -1]) { const w = a * k * 0.5 + s * Math.acos(clamp(r / 178)) * k * 0.5; v = Math.max(v, 1 - Math.abs(((w / Math.PI) % 1 + 1) % 1 - 0.5) * 9); } return v; };

// ------------------------------------------------------------ sand: the canyon is an hourglass
/** Hour → how far the sand has run, 0 (all above) … 1 (all below). It turns over at midnight. */
export const run = (h: number) => (h < 1 ? lerp(0.5, 0, smooth(-1, 1, h) * 2 - 1) : h > 23 ? lerp(1, 0.5, smooth(23, 25, h) * 2) : (h - 1) / 22);
export const sandU = (h: number) => -7 - 37 * run(h);
export const sandL = (h: number) => -69 + 36 * run(h);
const dune = (x: number, z: number) => 1.7 * Math.abs(noise2(x / 38 + 0.35 * noise2(x / 50, z / 50, 7), z / 17, 21)) + 1.4 * noise2(x / 60, z / 60, 5);
export const inUpper = (x: number, z: number) => z > -128 && z < 590 && canyonD(x, z) < 34;
export const inLower = (x: number, z: number) => Math.hypot(x - BOWL.x, z - BOWL.z) < 172;
/** The slip of sand in the waist, sloping from the upper level to the lower one. */
export function sandAt(x: number, z: number, h: number): number | null {
  if (inUpper(x, z)) { const lip = 1 - smooth(-128, -70, z); const n = Math.hypot(x - NAVE.x, z - NAVE.z); return sandU(h) - 1.5 + dune(x, z) * smooth(NAVE.r, NAVE.r + 10, n) - lip * lip * Math.max(0, sandU(h) + 44) * 0.9; }
  if (inLower(x, z)) { const r = Math.hypot(x - BOWL.x, z - BOWL.z), cone = 9 * run(h) * Math.max(0, 1 - Math.hypot(x + 132, z + 262) / 70); return sandL(h) + dune(x, z) * 0.7 * smooth(172, 130, r) + cone - 42 * (1 - smooth(5, 60, Math.abs(z - BOWL.z))); } // the pendulum keeps its own cut clear
  return null;
}

// ------------------------------------------------------------ colour
const C = (s: string) => new Color(s);
const rock = [C('#8e3f33'), C('#c96a4b'), C('#e39a72'), C('#b4533f'), C('#efc49c'), C('#9a5a55')], flat = C('#c98a62'), pale = C('#e7bb8c'), bowl = C('#c77a5c'), cut = C('#f0c79a'), moss = C('#6f8a78');
export function groundColor(x: number, z: number, h: number, slope: number, out: Color) {
  const warp = h + 5 * noise2(x / 80, z / 80, 2) + 1.5 * noise2(x / 14, z / 14, 6), k = ((warp / 7.5) % 6 + 6) % 6, i = Math.floor(k), f = smooth(0.72, 1, k - i);
  out.copy(rock[i]).lerp(rock[(i + 1) % 6], f);
  const r = Math.hypot(x - BOWL.x, z - BOWL.z), top = smooth(0.32, 0.12, slope);
  if (r < BOWL.ledge) { out.lerp(bowl, 0.72); out.lerp(cut, clamp(rosette(r, Math.atan2(z - BOWL.z, x - BOWL.x))) * 0.2); }
  else out.lerp(h > 40 ? pale : flat, top * 0.8);
  if (top > 0.3 && h > -20) out.lerp(moss, 0.55 * smooth(0.1, 0.5, fbm2(x / 42, z / 42, 3, 31)) * top);
  out.multiplyScalar(0.93 + 0.1 * noise2(x / 6, z / 6, 12));
}
