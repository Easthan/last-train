/**
 * Where things are aboard. Car-local axes: z -10 (front) to 10, floor y = 0, inner walls x = ±1.4, side doors at z = 0.
 * Everything that sits, stands or hangs in the train takes its place from here, so furniture, passengers and light agree.
 */
import { CAR, carZ } from '../core/trainspace';
export type P3 = [number, number, number];
export const CARS = ['lantern', 'saloon', 'dining', 'sleeper', 'garden'] as const;
export const IN = { wall: 1.4, spring: 2.28, crown: 2.78, end: 10 } as const;

/** An opening in a side wall. side -1 left, 1 right. The arch rises from `spring` to `head`. */
export interface Win { side: -1 | 1; z: number; w: number; sill: number; spring: number; head: number; tint?: 'fan' | 'port' }
const trio = [2.72, 5.5, 8.28], both = (z: number, w: number, sill = 0.86, spring = 1.96, head = 2.22, tint?: Win['tint']): Win[] => ([-1, 1] as const).map((side) => ({ side, z, w, sill, spring, head, tint }));
export const WINDOWS: Win[][] = [
  [...both(-7.55, 2.2, 0.62, 1.98, 2.25), ...both(-5.0, 2.2, 0.62, 1.98, 2.25), ...both(-2.55, 1.9, 0.62, 1.98, 2.25), ...trio.map((z): Win => ({ side: -1, z, w: 1.9, sill: 0.86, spring: 1.96, head: 2.22 })), ...trio.map((z): Win => ({ side: 1, z, w: 1.0, sill: 1.05, spring: 1.55, head: 2.05, tint: 'port' }))],
  [-8.28, -5.5, -2.72, ...trio].flatMap((z) => both(z, 2.2, 0.8, 1.98, 2.26, 'fan')),
  [-8.28, -5.5, -2.72, ...trio].flatMap((z) => both(z, 2.15, 0.9, 1.96, 2.23)).filter((w) => !(w.side === 1 && w.z > 3 && w.z < 8)),
  [...[-8.28, -5.5, -2.72, ...trio].map((z): Win => ({ side: -1, z, w: 1.9, sill: 0.86, spring: 1.96, head: 2.22 })), ...[-7.6, -3.45, 3.45, 7.6].map((z): Win => ({ side: 1, z, w: 1.5, sill: 0.9, spring: 1.94, head: 2.2 }))],
  [...[-8.6, -6.6, -4.6, -2.6, 2.6, 4.6, 6.6].flatMap((z) => both(z, 1.82, 0.62, 1.98, 2.24)), ...both(8.12, 0.86, 0.62, 1.98, 2.24)],
];

export type SeatKind = 'armchair' | 'sofa' | 'chair' | 'stool' | 'bench' | 'bunk';
/** p is the top of the cushion, car-local. yaw 0 faces -z (forward); positive turns left, as three.js does. */
export interface Seat { id: string; car: number; p: P3; yaw: number; kind: SeatKind }
/** A place for a thing: p is the surface (or the wall point), size is [along z, height, depth]. */
export interface Spot { id: string; car: number; p: P3; yaw: number; size: P3; kind: 'table' | 'shelf' | 'floor' | 'wall' | 'stand' }
const H = Math.PI / 2, BACK = Math.PI;
export const TABLES2 = [-7.9, -5.15, -2.75];
export const SEATS: Seat[] = [
  { id: 'lookout-l', car: 0, p: [-1.02, 0.46, -5.4], yaw: -H, kind: 'bench' }, { id: 'lookout-r', car: 0, p: [1.02, 0.46, -4.6], yaw: H, kind: 'bench' },
  { id: 'saloon-a', car: 1, p: [0.98, 0.46, -7.1], yaw: BACK, kind: 'armchair' }, { id: 'saloon-b', car: 1, p: [0.98, 0.46, -4.9], yaw: 0, kind: 'armchair' },
  { id: 'saloon-c', car: 1, p: [-1.0, 0.44, -6.6], yaw: -H, kind: 'sofa' }, { id: 'saloon-d', car: 1, p: [-1.0, 0.44, -5.4], yaw: -H, kind: 'sofa' },
  { id: 'saloon-e', car: 1, p: [-0.98, 0.46, 3.4], yaw: BACK, kind: 'armchair' }, { id: 'saloon-f', car: 1, p: [-0.98, 0.46, 5.6], yaw: 0, kind: 'armchair' },
  ...TABLES2.flatMap((z, i) => ([-1, 1] as const).flatMap((s): Seat[] => [{ id: `dine-${i}${s < 0 ? 'l' : 'r'}-f`, car: 2, p: [s * 1.0, 0.47, z - 0.72], yaw: BACK, kind: 'chair' }, { id: `dine-${i}${s < 0 ? 'l' : 'r'}-b`, car: 2, p: [s * 1.0, 0.47, z + 0.72], yaw: 0, kind: 'chair' }])),
  ...[3.4, 4.6, 5.8, 7.0].map((z, i): Seat => ({ id: `bar-${i}`, car: 2, p: [-0.02, 0.72, z], yaw: -H, kind: 'stool' })),
  { id: 'berth-1', car: 3, p: [0.95, 0.46, -6.2], yaw: 0, kind: 'sofa' }, { id: 'berth-2', car: 3, p: [0.95, 0.46, -2.05], yaw: 0, kind: 'sofa' }, { id: 'berth-3', car: 3, p: [0.95, 0.46, 4.85], yaw: 0, kind: 'sofa' },
  { id: 'garden-l', car: 4, p: [-1.0, 0.45, 5.0], yaw: -H, kind: 'bench' }, { id: 'garden-r', car: 4, p: [1.0, 0.45, 5.0], yaw: H, kind: 'bench' },
  { id: 'tail-l', car: 4, p: [-0.95, 0.45, 8.7], yaw: -H - 0.5, kind: 'bench' }, { id: 'tail-r', car: 4, p: [0.95, 0.45, 8.7], yaw: H + 0.5, kind: 'bench' }, { id: 'tail-c', car: 4, p: [0, 0.45, 9.35], yaw: 0, kind: 'bench' },
];
export const SPOTS: Spot[] = [
  { id: 'cello', car: 1, p: [0.8, 0, 2.4], yaw: H, size: [1.3, 2.1, 1.1], kind: 'floor' },
  { id: 'lost-shelf', car: 3, p: [1.4, 0, 7.6], yaw: H, size: [2.4, 2.1, 0.35], kind: 'wall' },
  { id: 'jar-shelf', car: 4, p: [1.3, 0.74, -7.6], yaw: H, size: [1.9, 0.5, 0.22], kind: 'shelf' },
  { id: 'guard-1', car: 1, p: [-0.95, 0, -1.75], yaw: -H, size: [0.6, 1.9, 0.6], kind: 'stand' }, { id: 'guard-2', car: 2, p: [-1.0, 0, 1.75], yaw: -H, size: [0.6, 1.9, 0.6], kind: 'stand' }, { id: 'guard-3', car: 4, p: [-0.95, 0, 1.75], yaw: -H, size: [0.6, 1.9, 0.6], kind: 'stand' },
  { id: 'saloon-table-a', car: 1, p: [1.08, 0.62, -6.0], yaw: H, size: [0.55, 0.4, 0.55], kind: 'table' }, { id: 'saloon-table-b', car: 1, p: [-1.08, 0.62, 4.5], yaw: -H, size: [0.55, 0.4, 0.55], kind: 'table' },
  ...TABLES2.flatMap((z, i) => ([-1, 1] as const).map((s): Spot => ({ id: `dine-table-${i}${s < 0 ? 'l' : 'r'}`, car: 2, p: [s * 1.0, 0.76, z], yaw: s * H, size: [0.7, 0.5, 0.75], kind: 'table' }))),
  { id: 'bar', car: 2, p: [0.62, 1.06, 5.2], yaw: H, size: [4.5, 0.5, 0.4], kind: 'table' },
  { id: 'sill-lantern', car: 0, p: [0, 0.95, -9.1], yaw: 0, size: [0.8, 0.3, 0.2], kind: 'table' },
];
/** The same places in straight train space (nose z = 0), by name, for whoever puts people and things aboard. */
export interface Anchor { at: P3; yaw: number }
const anchor = (car: number, p: P3, yaw: number): Anchor => ({ at: [p[0], p[1], p[2] + carZ(car)], yaw });
export function anchors(): Record<string, Anchor> {
  const o: Record<string, Anchor> = {}; for (const s of SEATS) o[s.id] = anchor(s.car, s.p, s.yaw); for (const s of SPOTS) o[s.id] = anchor(s.car, s.p, s.yaw);
  ['saloon-a', 'saloon-b', 'dine-0r-f', 'dine-0r-b', 'dine-1l-b', 'garden-l'].forEach((id, i) => { o[`seat-${i + 1}`] = o[id]; }); o.sleeper = o['tail-r']; return o;
}
export const LENGTH = CAR.length;
