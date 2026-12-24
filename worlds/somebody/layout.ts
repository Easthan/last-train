/** Where everything is. Pure data and pure functions: every other file shapes itself round this one. */
import { Color, Vector3 } from 'three';
import { clamp, fbm2, lerp, noise2, Rail, ridge2, smooth } from '../../src/core';
import type { RailNode } from '../../src/core/types';

export type P3 = [number, number, number];
/** Worn kitchen enamel under an apricot sky. `signal` is the rare one: lamps, labels, things that matter. */
export const PAL = {
  cream: '#f1e2c6', white: '#f6f0e4', mint: '#93c9b2', powder: '#90b2d2', rose: '#e39f92', butter: '#efcf80', brick: '#c4604f', teal: '#3f7f86',
  steel: '#8f97a6', dark: '#434a68', ink: '#2b3050', rust: '#a9694f', signal: '#ffc531', sand: '#e6c0ad', chalk: '#efe6df',
} as const;
export const ENAMEL = [PAL.cream, PAL.cream, PAL.white, PAL.mint, PAL.mint, PAL.powder, PAL.rose, PAL.butter] as const;

export const AT = {
  station: [0, 0, 50] as P3, stacks: [-190, 2, -110] as P3, attempts: [-400, -12, 130] as P3,
  pit: [370, -62, -90] as P3, orchard: [150, 45, 230] as P3, body: [-50, 1, -408] as P3,
};
export const PIT = { x: 370, z: -90, rim: 150, floor: 46, depth: 62, turns: 3 };
export const BOUNDS = { minX: -800, maxX: 860, minZ: -800, maxZ: 760 };

/** The line. In over the pit in the Carriers' hands, round the orchard, to the platform; out up one arm and off the other. */
export const track: { platform: 'left'; arrival: RailNode[]; departure: RailNode[] } = {
  platform: 'left',
  arrival: [
    { p: [560, 80, -480], speed: 34 }, { p: [548, 79, -410], speed: 32 }, { p: [470, 74, -230], speed: 27 }, { p: [374, 68, -60], speed: 25 }, { p: [318, 60, 110], speed: 26 },
    { p: [286, 50, 260], speed: 27 }, { p: [200, 35, 390], speed: 26 }, { p: [90, 18, 430], speed: 24 }, { p: [16, 6, 350], speed: 22 }, { p: [0, 0.6, 240], speed: 18 },
    { p: [0, 0, 180], speed: 16 }, { p: [0, 0, 130], speed: 14 }, { p: [0, 0, 60], speed: 9 }, { p: [0, 0, 0], speed: 6 },
  ],
  departure: [
    { p: [0, 0, 0], speed: 6 }, { p: [0, 0, -70], speed: 13 }, { p: [0, 0, -150], speed: 18 }, { p: [0, 2.5, -212], speed: 19 }, { p: [5, 25, -262], speed: 18 },
    { p: [9, 56, -326], speed: 18 }, { p: [4, 84, -372], speed: 19 }, { p: [-12, 104, -412], speed: 19 }, { p: [-50, 109, -437], speed: 20 }, { p: [-90, 107, -420], speed: 22 },
    { p: [-135, 114, -388], speed: 26 }, { p: [-185, 134, -354], speed: 31 }, { p: [-229, 151, -324], speed: 38, rail: 'none' }, { p: [-300, 178, -276], speed: 46 }, { p: [-410, 206, -200], speed: 54 }, { p: [-490, 220, -145], speed: 58 },
  ],
};
export const inn = new Rail(track.arrival), out = new Rail(track.departure);
/** Samples of the line, every 6 m, with ground-level ones apart. */
export const line: Vector3[] = [], low: Vector3[] = [];
for (const r of [inn, out]) for (let s = 0; s <= r.length; s += 6) { const p = r.point(s); line.push(p); if (p.y < 13) low.push(p); }
export const nearLine = (x: number, z: number, d: number) => low.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d);

const flat = (h: number, to: number, x: number, z: number, cx: number, cz: number, r0: number, r1: number) => { const d = Math.hypot(x - cx, z - cz); return d > r1 ? h : lerp(to, h, smooth(r0, r1, d)); };
/** Pit terraces: one broad road winding down, with a wall between each turn. */
function pit(x: number, z: number, h: number) {
  const dx = x - PIT.x, dz = z - PIT.z, r = Math.hypot(dx, dz); if (r > PIT.rim + 26) return h; const lip = lerp(3, h, smooth(PIT.rim, PIT.rim + 26, r)); if (r >= PIT.rim) return lip; if (r < PIT.floor) return -PIT.depth;
  const a = Math.atan2(dz, dx) / (Math.PI * 2) + 0.5, w = (PIT.rim - PIT.floor) / PIT.turns, q = (PIT.rim - r) / w - a, k = Math.floor(q), f = q - k, drop = PIT.depth / PIT.turns;
  const lv = (n: number) => -clamp((n + a) * drop, 0, PIT.depth); return lerp(lv(k) + (k < 0 ? 3 : 0), lv(k + 1), smooth(0.7, 1, f)) + 0.4 * noise2(x / 5, z / 5, 3);
}
/** Ground height. The one truth for terrain, props and paths. */
export function height(x: number, z: number): number {
  const far = Math.max(Math.abs(x - 20) / 620, Math.abs(z + 20) / 600), rim = smooth(0.8, 1.25, far);
  let h = 3 + 6 * fbm2(x / 170, z / 170, 3, 4) + 2.6 * (1 - Math.abs(noise2(x / 46 + z / 130, z / 74, 8))) + rim * (26 + 74 * ridge2(x / 210, z / 210, 4, 21));
  // The orchard's table land: gentle to the west, where the path goes up.
  { const dx = x - 150, dz = z - 230, a = Math.atan2(dz, dx), west = Math.max(0, -Math.cos(a - 0.25)), d = Math.hypot(dx, dz), r0 = 74 + 5 * noise2(a * 2, 1, 5); h = lerp(45 + 1.2 * noise2(x / 22, z / 22, 9), h, smooth(r0, r0 + 42 + west * 34, d)); }
  // The Attempts: a chalk bowl with a raised lip.
  { const dx = (x + 400) / 1.12, dz = z - 130, d = Math.hypot(dx, dz), gate = Math.max(0, Math.cos(Math.atan2(dz, dx) + 0.5)), lip = 20 * (1 - 0.92 * smooth(0.8, 0.97, gate)); if (d < 230) h = lerp(lerp(-12 + 2.4 * fbm2(x / 34, z / 34, 3, 12), lip + 4, smooth(96, 158, d)), h, smooth(168, 225, d)); }
  h = flat(h, 2, x, z, -190, -110, 96, 150); // the Stacks
  h = flat(h, 1, x, z, -50, -385, 112, 170); // under Somebody
  h = pit(x, z, h);
  let d = 1e9, y = 0; for (const p of low) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; y = p.y; } } d = Math.sqrt(d);
  if (d < 70) h = lerp(Math.min(y, 1) - 0.72, h, smooth(12, 70, d));
  // Yard around the platform and hall.
  { const dx = Math.max(0, -46 - x, x - 4), dz = Math.max(0, -26 - z, z - 118), e = Math.hypot(dx, dz); if (e < 36) h = lerp(-0.72, h, smooth(4, 36, e)); }
  return h;
}
export const on = (x: number, z: number, up = 0): P3 => [x, height(x, z) + up, z];

const cA = new Color(), sand = new Color(PAL.sand), rosy = new Color('#d49c93'), lilac = new Color('#a88fa8'), chalk = new Color('#f3ece4'), night = new Color('#6d7a96'), moss = new Color('#8fb0a0'), clay = new Color('#b0604e'), clay2 = new Color('#dd9a72'), dark = new Color('#6b5364');
export function ground(x: number, z: number, h: number, slope: number, c: Color) {
  const n = fbm2(x / 38, z / 38, 3, 31), m = noise2(x / 7, z / 7, 6); c.copy(sand).lerp(rosy, clamp(0.35 + n * 0.8 + slope * 1.1)); c.lerp(lilac, clamp(slope * 1.8 - 0.25));
  const da = Math.hypot((x + 400) / 1.12, z - 130), dorch = Math.hypot(x - 150, z - 230), dp = Math.hypot(x - PIT.x, z - PIT.z);
  c.lerp(chalk, 0.92 * (1 - smooth(120, 190, da + n * 26)));
  if (dorch < 130) { cA.copy(night).lerp(moss, clamp(0.4 + n)); c.lerp(cA, (1 - smooth(76, 118, dorch + n * 14)) * (1 - slope * 0.5)); }
  if (dp < PIT.rim + 20) { cA.copy(clay2).lerp(clay, clamp(0.5 + Math.sin(h * 0.9 + n * 3) * 0.35 + slope * 0.4)).lerp(dark, clamp(-h / 95)); c.lerp(cA, 1 - smooth(PIT.rim - 6, PIT.rim + 20, dp + n * 12)); }
  c.offsetHSL(0, 0, 0.035 * m + 0.03 * n);
}
