/** Measurements of the Waiting Room, shared by the hall and by those who wait in it. */
import type { P3 } from './layout';
export const FLOOR = 1.2, HALL = { x0: -40, x1: -12, z0: 14, z1: 70 } as const;
export const ROWS = [32, 37.5, 43, 48.5, 54] as const, WINGS = [[-37, -29], [-23, -15]] as const;
export const SEAT = 0.52, OLD: P3 = [-33.2, FLOOR + SEAT, 25.6];
/** Every place to sit; they all face the great window (−Z), and Somebody beyond it. */
export const SEATS: P3[] = ROWS.flatMap((z) => WINGS.flatMap(([a, b]) => [0, 1, 2, 3].map((i) => [a + 1 + (i * (b - a)) / 4, FLOOR + SEAT, z] as P3)));
export const indoors = (x: number, z: number, pad = 0) => x > HALL.x0 - pad && x < HALL.x1 + pad && z > HALL.z0 - pad && z < HALL.z1 + pad;
export const onPlatform = (x: number, z: number) => x > -12 && x < -1.6 && z > -6 && z < 111;
