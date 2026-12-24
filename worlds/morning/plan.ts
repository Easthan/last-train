/** Measurements everybody shares: rails, ground, vault. */
import type { P3 } from './build';
import type { RailNode } from '../../src/core';
import { smooth } from '../../src/core';
export const G = -0.6;
/** How far the lanes have spread by z, and how the whole fan bends and lifts out over the void behind the yard. */
export const spread = (z: number) => 1 + 1.6 * smooth(198, 560, z);
const far = (z: number) => Math.max(0, (z - 660) / 640);
export const mainX = (z: number) => 130 * far(z) ** 2;
export const mainY = (z: number) => 96 * far(z) ** 2;
export const laneX = (i: number, z: number) => mainX(z) + i * 5.1 * spread(z) * (1 + 1.5 * far(z) ** 2);
export const laneY = (i: number, z: number) => mainY(z) * (i === 0 ? 1 : 0.35 + 1.5 * Math.abs(Math.sin(i * 1.7)) + Math.abs(i) * 0.02) ;
/** Lanes that run on into the vault, and which of those have a train asleep at the platform. */
export const INSIDE = [-14, -13, -9, -8, -4, -3, 0, 1, 5, 6, 10, 11, 15, 16];
export const INSIDE_TRAINS = [-14, -9, -4, -3, 1, 6, 11, 15];
export const PLATFORMS: [number, number][] = [[-13.5, -1.75], [-39, -22.2], [-64.5, -47.7], [-90, -73.2], [6.9, 23.7], [32.4, 49.1], [57.9, 74.6], [83.4, 90]];
/** Vault: an ellipse that rises towards the clock. */
export const VX = 112, Z0 = -70, Z1 = 190;
export const H = (z: number) => 86 + (14 * (190 - z)) / 260;
export const arch = (t: number, z: number): P3 => [-VX * Math.cos(Math.PI * t), G + (H(z) - G) * Math.sin(Math.PI * t), z];
/** Half-width of the land. */
export const land = (z: number) => { if (z > -96) return 292; const t = Math.min(1, (-96 - z) / 300); return 15 + 277 * (1 - t) ** 1.7; };
export const EDGE_Z = -396, BACK_Z = 672;
export const arrival: RailNode[] = [
  ...[1330, 1285, 1200, 1100, 1000, 900, 800, 720].map((z, k) => ({ p: [mainX(z), mainY(z), z] as P3, speed: k < 5 ? 34 : 28 })),
  { p: [0, 0, 640], speed: 25 }, { p: [0, 0, 500], speed: 24 }, { p: [0, 0, 330], speed: 23 }, { p: [0, 0, 190], speed: 19 }, { p: [0, 0, 135], speed: 16 }, { p: [0, 0, 60] }, { p: [0, 0, 0], speed: 7 },
];
export const departure: RailNode[] = [
  { p: [0, 0, 0], speed: 6 }, { p: [0, 0, -60], speed: 9 }, { p: [0, 0, -200], speed: 16 }, { p: [0, 0, -330], speed: 22 }, { p: [0, 0.6, -400], speed: 25, rail: 'none' },
  { p: [0, 10, -520], speed: 28 }, { p: [0, 48, -700], speed: 32 }, { p: [0, 104, -880], speed: 36 }, { p: [0, 150, -1020], speed: 38 }, { p: [0, 163, -1060], speed: 38 },
];
/** Ground height, or null past the edge. Swells gently under each rail, so nobody trips. */
export function ground(x: number, z: number): number | null {
  if (z < EDGE_Z || z > BACK_Z || Math.abs(x) > Math.min(291, land(z))) return null;
  if (z > -88 && z < 121 && z > -8) { let d = 9; for (const i of INSIDE) d = Math.min(d, Math.abs(x - i * 5.1)); return G + 0.42 * smooth(2.2, 1.2, d); }
  if (z >= 121) { const u = x / (5.1 * spread(z)), i = Math.round(u); if (Math.abs(i) > 22) return G; return G + 0.42 * smooth(2.2, 1.2, Math.abs(u - i) * 5.1 * spread(z)); }
  return G + 0.42 * smooth(2.2, 1.2, Math.abs(x));
}
