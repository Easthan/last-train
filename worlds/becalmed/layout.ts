/** Where everything in The Becalmed is, and the two grounds of it: the glass skin of the sea, and the sea bed under it. */
import { Vector3 } from 'three';
import { clamp, fbm2, lerp, noise2, Rail as RailPath, smooth, type RailNode } from '../../src/core';

export type P3 = [number, number, number];
/** Bottle green, sea teal, bone white, peach gold. Vermilion only for what has been woken. */
export const PAL = {
  bottle: '#0f3b3d', teal: '#2f8f86', foam: '#eef2e4', bone: '#e7dcc4', gold: '#ffcf87',
  timber: '#6f5a48', timberDark: '#3d322c', timberPale: '#a3907a', hullA: '#33484f', hullB: '#7c8b86', hullC: '#a89c84', brass: '#c39a55', rope: '#b9a27a', rust: '#7a5140', canvas: '#d9cdb2', rock: '#4b4f4d',
  wake: '#f0492e',
} as const;

/** The train stops at 0,0,0 heading -Z; its cars reach back to z = 105. Platform on the left, at x < -1.75. */
export const CROWN = new Vector3(-60, 0, -430), RAFT = new Vector3(-78, 0, 25), WICK = new Vector3(250, 0, -110), BREAKER = new Vector3(48, 0, 395), HUB = new Vector3(0, 0, -80);
/** Beyond this distance from HUB the sea never froze: it still moves. */
export const ALIVE = 640;
/** Radius of the hole in the middle of the Crown, down which the star fell. */
export const SHAFT = 26;
/** The skin of the sea is about this thick. */
export const SKIN = 5;

export const ARRIVAL: RailNode[] = [
  { p: [340, 1.4, 980], speed: 36, rail: 'water' }, { p: [322, 1.4, 934] }, { p: [304, 1.4, 888], speed: 36 }, { p: [215, 1.2, 735], speed: 34 },
  { p: [118, 0.5, 596], speed: 27, rail: 'rails' }, { p: [74, 0, 500], speed: 22 }, { p: [54, 0, 400], speed: 20 }, { p: [34, 0, 310], speed: 22 }, { p: [9, 0, 225], speed: 20 }, { p: [0, 0, 175], speed: 17 }, { p: [0, 0, 135], speed: 14 }, { p: [0, 0, 60], speed: 11 }, { p: [0, 0, 0], speed: 7 },
];
export const DEPARTURE: RailNode[] = [
  { p: [0, 0, 0], speed: 7 }, { p: [0, 0, -45], speed: 12 }, { p: [0, -1.5, -92], speed: 16 }, { p: [0, -13, -150], speed: 20, rail: 'none' }, { p: [2, -29, -215], speed: 24 }, { p: [10, -41, -300], speed: 24 }, { p: [10, -45, -385], speed: 22 },
  { p: [-8, -46, -462], speed: 21, roll: -0.12 }, { p: [-60, -45, -500], speed: 21, roll: -0.2 }, { p: [-114, -43, -470], speed: 22, roll: -0.2 }, { p: [-134, -42, -410], speed: 24, roll: -0.05 }, { p: [-160, -44, -340], speed: 27 }, { p: [-235, -49, -285], speed: 32 }, { p: [-360, -53, -268], speed: 36 }, { p: [-500, -56, -266], speed: 38 }, { p: [-640, -58, -266], speed: 38 }, { p: [-720, -58, -266], speed: 38 },
];
export const inn = new RailPath(ARRIVAL), out = new RailPath(DEPARTURE);

const line: { x: number; y: number; z: number }[] = [], deep: typeof line = [];
for (let s = 0; s <= inn.length; s += 7) { const p = inn.point(s); line.push({ x: p.x, y: p.y, z: p.z }); }
for (let s = 0; s <= out.length; s += 7) { const p = out.point(s); if (p.y > -7) line.push({ x: p.x, y: Math.max(p.y, -0.6), z: p.z }); if (p.y < -6) deep.push({ x: p.x, y: p.y, z: p.z }); }
const exact = (l: typeof line, x: number, z: number) => { let d = 1e12, y = 0; for (const p of l) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; y = p.y; } } return { d: Math.sqrt(d), y }; };
// A coarse map of the distances, so far places are answered without looking at the whole line.
const G = 24, GN = 100, G0 = -1200, coarse = new Map<typeof line, Float32Array>();
for (const l of [line, deep]) { const a = new Float32Array(GN * GN * 2); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const e = exact(l, G0 + i * G, G0 + j * G); a.set([e.d, e.y], (j * GN + i) * 2); } coarse.set(l, a); }
const near = (l: typeof line, x: number, z: number) => { const i = Math.round((x - G0) / G), j = Math.round((z - G0) / G); if (i >= 0 && j >= 0 && i < GN && j < GN) { const a = coarse.get(l)!, k = (j * GN + i) * 2; if (a[k] > 170) return { d: a[k], y: a[k + 1] }; } return exact(l, x, z); };
/** Distance from the surface track, and from the track under the glass. */
export const trackAt = (x: number, z: number) => near(line, x, z), deepTrackAt = (x: number, z: number) => near(deep, x, z);

/** A wave with a sharp crest and a long round trough, -1..1. */
const crest = (t: number) => 1 - 2 * Math.abs(Math.sin(t / 2));

// ---------------------------------------------------------------- the Breaker
/** The great wave: how high at this z (0..1), its axis x at this z. The train runs along the axis, inside the curl. */
export const breakerK = (z: number) => smooth(545, 452, z) * smooth(262, 338, z);
export const breakerX = (z: number) => { return lerp(34, 74, clamp((z - 310) / 190)); };
export const BREAKER_H = 58;
/** Back of the wave: a long hill you can walk up from the east, ending in the crest at axis + 24. */
function breakerHill(x: number, z: number) {
  const k = breakerK(z); if (k <= 0) return 0; const u = x - (breakerX(z) + 22);
  if (u < -4 || u > 150) return 0; const back = Math.pow(1 - smooth(0, 150, Math.max(0, u)), 1.25);
  return BREAKER_H * k * back * smooth(-4, 2, u);
}

/** Top of the glass before any pool has softened it. Pure. */
export function surface(x: number, z: number): number {
  const T = near(line, x, z), rc = Math.hypot(x - CROWN.x, z - CROWN.z), rw = Math.hypot(x - WICK.x, z - WICK.z), rr = Math.hypot((x - RAFT.x) / 1.0, (z - RAFT.z) / 1.35);
  const w = 26 * noise2(x / 240, z / 240, 3), a = x * 0.82 - z * 0.57 + w, b = x * 0.35 + z * 0.94 - w * 0.7;
  const env = 0.55 + 0.6 * smooth(-0.35, 0.45, noise2(x / 310 + 7, z / 310, 5));
  let h = 6.2 * env * crest(a / 15.5) + 2.1 * crest(b / 6.4 + noise2(x / 60, z / 60, 8) * 1.6) + 1.1 * fbm2(x / 26, z / 26, 3, 9);
  // Rings that ran out from the splash, and froze.
  const ring = smooth(330, 150, rc) * smooth(100, 135, rc); h = lerp(h, h * 0.35 + 6 * crest((rc - 104) / 8.6), ring);
  // Calm among the raft, and at the foot of the lighthouse rock.
  h = lerp(-1.2 + h * 0.16, h, smooth(62, 118, rr)); h = lerp(h * 0.4, h, smooth(40, 90, rw));
  // The Crown's own ground: level ring, then a bowl down to the shaft.
  if (rc < 135) { const bowl = lerp(-3, 5, smooth(SHAFT, 74, rc)) + 0.5 * fbm2(x / 9, z / 9, 2, 4); h = lerp(bowl, h, smooth(104, 132, rc)); }
  h += breakerHill(x, z) * smooth(8, 22, T.d);
  return lerp(T.y - 0.78, h, smooth(4.5, 34, T.d));
}
/** How much the sea still moves here, 0..1. */
export const alive = (x: number, z: number) => smooth(ALIVE - 30, ALIVE + 90, Math.hypot(x - HUB.x, z - HUB.z)) * lerp(0.12, 1, smooth(6, 50, near(line, x, z).d));

/** The sea bed. Between it and the skin is 55 to 80 m of clear green air. Pure. */
export function floor(x: number, z: number): number {
  const rc = Math.hypot(x - CROWN.x, z - CROWN.z), r0 = Math.hypot(x - HUB.x, z - HUB.z);
  let h = -64 + 8 * fbm2(x / 120, z / 120, 4, 21) + 0.7 * crest((x * 0.5 + z * 0.85) / 1.9 + 3 * noise2(x / 40, z / 40, 6)) * smooth(-0.2, 0.3, noise2(x / 90, z / 90, 12));
  h -= 20 * (1 - smooth(18, 62, rc)); h += 5 * Math.exp(-(((rc - 70) / 9) ** 2));
  h += 78 * smooth(520, 690, r0);
  const t = near(deep, x, z); return Math.min(h, lerp(t.y - 9, 40, smooth(16, 130, t.d)));
}
/** The Slip: the strip of sea the railway keeps warm, where the train goes down. A capsule from a to b. */
export const SLIP = { ax: 0, az: -98, bx: 0, bz: -158, r: 8, level: -1.6 } as const;
export const slipDist = (x: number, z: number) => { const t = clamp((SLIP.az - z) / (SLIP.az - SLIP.bz)); return Math.hypot(x, z - lerp(SLIP.az, SLIP.bz, t)); };

/** Ships the player can free. `at` is on the skin (or on the bed for the drowned one); `ry` is the heading of the bow (0 = -Z). */
export const HEROES = {
  tern: { at: [-70, -128] as const, ry: 0.5 },
  halcyon: { at: [232, 300] as const, ry: -1.9 },
  letter: { at: [330, -232] as const, ry: 2.4 },
  drowned: { at: [-190, -180] as const, ry: 0.9 },
} as const;
/** Wrecks locked in the skin: x, z, heading, kind, how far over they lean. */
export const WRECKS: { x: number; z: number; ry: number; kind: 'smack' | 'packet' | 'barque' | 'dredger'; heel: number; pitch: number; sink: number }[] = [
  { x: 62, z: -70, ry: 0.7, kind: 'smack', heel: 0.3, pitch: 0.12, sink: 0.4 }, { x: 95, z: 30, ry: -0.5, kind: 'packet', heel: -0.22, pitch: 0.1, sink: 1 }, { x: 60, z: 150, ry: 2.2, kind: 'smack', heel: 0.5, pitch: -0.2, sink: 0.2 },
  { x: -75, z: 215, ry: 0.4, kind: 'barque', heel: 0.24, pitch: 0.16, sink: 1.5 }, { x: -200, z: 130, ry: -1.1, kind: 'packet', heel: 0.35, pitch: -0.1, sink: 1 }, { x: -245, z: -30, ry: 1.7, kind: 'barque', heel: -0.3, pitch: 0.08, sink: 2 }, { x: -140, z: -240, ry: 0.2, kind: 'smack', heel: -0.45, pitch: 0.2, sink: 0 },
  { x: 95, z: -230, ry: 1.2, kind: 'barque', heel: 0.18, pitch: -0.18, sink: 1.5 }, { x: 170, z: -330, ry: -0.6, kind: 'dredger', heel: 0.2, pitch: 0.05, sink: 1 }, { x: 60, z: -560, ry: 2.6, kind: 'packet', heel: -0.4, pitch: 0.1, sink: 1 }, { x: -230, z: -480, ry: -1.4, kind: 'dredger', heel: -0.25, pitch: -0.1, sink: 1 }, { x: -330, z: -340, ry: 0.8, kind: 'packet', heel: 0.3, pitch: 0.24, sink: 0 },
  { x: -380, z: -120, ry: 2.9, kind: 'smack', heel: 0.6, pitch: 0, sink: 0.4 }, { x: -350, z: 90, ry: -0.3, kind: 'barque', heel: 0.35, pitch: -0.14, sink: 2 }, { x: -260, z: 300, ry: 1.5, kind: 'dredger', heel: 0.12, pitch: 0.15, sink: 1 }, { x: -100, z: 380, ry: 0.9, kind: 'packet', heel: -0.5, pitch: 0.05, sink: 0.6 }, { x: 190, z: 110, ry: -2.2, kind: 'barque', heel: 0.28, pitch: 0.1, sink: 1.5 }, { x: 340, z: 40, ry: 0.4, kind: 'smack', heel: -0.35, pitch: 0.18, sink: 0.2 }, { x: 420, z: -140, ry: 1.9, kind: 'packet', heel: 0.2, pitch: -0.2, sink: 1 }, { x: 390, z: 200, ry: -0.9, kind: 'dredger', heel: 0.3, pitch: 0.1, sink: 1 }, { x: 300, z: -380, ry: 2.2, kind: 'smack', heel: 0.4, pitch: 0.1, sink: 0.3 },
];
