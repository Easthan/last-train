/** The shape of Somebody, as functions. The arms are laid under the railway, so the train always runs along them. */
import { Vector3 } from 'three';
import { smooth } from '../../src/core';
import { inn, out, type P3 } from './layout';
import { limb } from './kit';
void inn;
export const CX = -50, CZ = -408, HEAD = new Vector3(-50, 126, -402), HR = new Vector3(18, 23.5, 19.5);
export const EYE = { x: 7.4, y: 2.6, z: 11.2, r: 4.3 };
/** Half-width and half-depth of the body at a height. */
const RINGS: [number, number, number][] = [[-2, 31, 23], [10, 33, 25], [24, 28, 20], [38, 24, 16.5], [52, 27, 18.5], [68, 31.5, 21], [80, 32.5, 18.5], [88, 27, 14.5], [94, 16, 12], [99, 11.5, 11], [106, 10.5, 10.5]];
export const Y0 = RINGS[0][0], Y1 = RINGS[RINGS.length - 1][0];
export function girth(y: number): [number, number] { let i = 0; while (i < RINGS.length - 2 && RINGS[i + 1][0] < y) i++; const a = RINGS[i], b = RINGS[i + 1], f = smooth(a[0], b[0], y), l = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), e = (f + l) / 2; return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; }
export const torso = (u: number, v: number, o: Vector3, grow = 0) => { const y = Y0 + (Y1 - Y0) * v, t = u * Math.PI * 2, [a, b] = girth(y); o.set(CX + Math.cos(t) * (a + grow), y, CZ - Math.sin(t) * (b + grow)); };
const G = (a: number, b: number) => Math.exp(-(a * a + b * b));
/** The face. u runs round with the front in the middle and finer there; v from under the chin to the crown. */
export const headF = (u: number, v: number, o: Vector3, grow = 0) => {
  const w = (u - 0.5) * 2, t = Math.PI * (0.52 * w + 0.48 * w * w * w), lat = -1.45 + 2.98 * v, c = Math.cos(lat), s = Math.sin(lat), dx = Math.sin(t) * c, dz = Math.cos(t) * c;
  let x = dx * (HR.x + grow), y = s * (HR.y + grow), z = dz * (HR.z + grow); const low = smooth(0.1, -1, s); x *= 1 - 0.24 * low; z *= 1 - 0.1 * low; const front = smooth(0.05, 0.6, dz), ax = Math.abs(x);
  // Long soft oval, brow, resting sockets, a real nose, a mouth about to smile.
  z -= front * 1.6 * (1 - G(x / 13, y / 20)); const my = y + 12.2 - 0.022 * x * x;
  z += front * (3.6 * G(ax / 2.5, (y + 0.5) / 7) * smooth(10, 2, y) + 5 * G(ax / 3.2, (y + 5.2) / 2.8) + 2.6 * G((ax - 7) / 5.5, (y - 8.2) / 2) - 4.6 * G((ax - EYE.x) / 4.6, (y - EYE.y) / 4) + 1.7 * G((ax - 9.5) / 4.5, (y + 5.5) / 4.6)
    + 1.5 * G(ax / 4.2, (my - 1.2) / 1.1) + 1.8 * G(ax / 3.7, (my + 1.4) / 1.3) - 1.6 * G(ax / 7, my / 0.55) - 0.9 * G(ax / 6, (my + 4.2) / 1.4) + 2 * G(ax / 5.5, (y + 19.5) / 3.2));
  // Ears are separate; leave a seat for them.
  const ca = Math.cos(0.09), sa = Math.sin(0.09); o.set(HEAD.x + x, HEAD.y + y * ca - z * sa, HEAD.z + y * sa + z * ca);
};
export const headPoint = (x: number, y: number, z: number) => { const ca = Math.cos(0.09), sa = Math.sin(0.09); return new Vector3(HEAD.x + x, HEAD.y + y * ca - z * sa, HEAD.z + y * sa + z * ca); };

/** Line of an arm: the railway, sunk by the arm's own thickness. */
const under = (s: number, r: number): P3 => { const p = out.point(s).addScaledVector(out.up(s), -(r + 1.05)); return [p.x, p.y, p.z]; };
const sAt = (test: (p: Vector3) => boolean) => { let s = 0; while (s < out.length && !test(out.point(s))) s += 1; return s; };
export const S = { tip: sAt((p) => p.z < -150), palm: sAt((p) => p.z < -196), wrist: sAt((p) => p.z < -222), elbow: sAt((p) => p.z < -322), sh1: sAt((p) => p.z < -404), sh2: sAt((p) => p.x < -78), elbow2: sAt((p) => p.x < -138), wrist2: sAt((p) => p.x < -184), knuckle2: sAt((p) => p.x < -204), end: sAt((p) => p.x < -227) };
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const along = (a: number, b: number, n: number, r: number[]) => Array.from({ length: n }, (_, i) => under(mix(a, b, i / (n - 1)), r[i]));
const rA = [5.6, 7.2, 8.6, 9.2, 10.2, 11.8, 13], rB = [13, 11.8, 10.2, 9, 8.2, 6.6, 5.4];
export const armA = limb([...along(S.wrist, S.elbow, 4, rA.slice(0, 4)), ...along(mix(S.elbow, S.sh1, 0.33), S.sh1, 3, rA.slice(4))], rA);
export const armB = limb([...along(S.sh2, S.elbow2, 4, rB.slice(0, 4)), ...along(mix(S.elbow2, S.wrist2, 0.33), S.wrist2, 3, rB.slice(4))], rB, new Vector3(0, 0, 1));
/** Flat open hand at the foot of the first arm. */
export const palmA = limb([under(S.wrist + 2, 5.4), under(mix(S.wrist, S.palm, 0.5), 3.6), under(S.palm, 3), under(S.palm - 14, 2.6)], [[6.4, 5.4], [11, 3.6], [13.5, 3], [12.5, 2.6]]);
export const palmB = limb([under(S.wrist2 - 2, 5.2), under(mix(S.wrist2, S.knuckle2, 0.5), 3.6), under(S.knuckle2, 3)], [[5.4, 5.2], [3.6, 8], [3, 8.2]], new Vector3(0, 1, 0));
const lowY = -2.75;
export const fingersA: { f: ReturnType<typeof limb>; n: number }[] = [[-10.4, 25, 2.1, 5], [-5.9, 31, 2.25, 4.5], [5.9, 31, 2.2, 4], [10.4, 24, 1.9, 6]].map(([x, l, r, curl]) => ({ n: 7, f: limb([[x * 0.95, lowY, -186], [x, lowY + 0.5, -186 + l * 0.4], [x * 1.03, lowY + 1.4 + curl * 0.3, -186 + l * 0.75], [x * 1.05, lowY + curl + 1.5, -186 + l], [x * 1.05, lowY + curl + 3, -186 + l + 1.5]], [r * 1.12, r, r * 1.04, r * 0.86, 0.5]) }));
fingersA.push({ n: 8, f: limb([[0, -3.1, -184], [0, -3.1, -170], [0, -3.05, -158], [0, -3.1, -148], [0, -3.3, -146]], [2.35, 2.2, 2.2, 1.9, 0.5]) }); // the one the rails run up
fingersA.push({ n: 6, f: limb([[11, -2, -204], [17, 1.2, -196], [20.5, 5, -186], [21, 7.6, -180], [21, 8.4, -178]], [3.6, 2.9, 2.6, 2.1, 0.5]) });
export const fingersB: { f: ReturnType<typeof limb>; n: number }[] = [{ n: 9, f: limb([under(S.knuckle2 - 3, 2.6), under(S.knuckle2 + 8, 2.3), under(S.knuckle2 + 18, 2.1), under(S.end - 2, 1.8), under(S.end + 1, 1.6)], [2.7, 2.3, 2.1, 1.7, 0.5], new Vector3(0, 1, 0)) }];
{ const k = out.point(S.knuckle2), d = out.tangent(S.knuckle2), dn = new Vector3(0, -1, 0); for (let i = 0; i < 3; i++) { const b = k.clone().addScaledVector(dn, 6.5 + i * 4.3).addScaledVector(d, -3 - i * 1.6), a: P3[] = [[0, 0], [9 - i, -1.2], [12 - i, -6], [7 - i, -9.5], [5, -9.8]].map(([f, y]) => { const p = b.clone().addScaledVector(d, f).add(new Vector3(0, y * 0.55, y * -0.5)); return [p.x, p.y, p.z]; }); fingersB.push({ n: 8, f: limb(a, [2.4, 2.2, 2, 1.7, 0.5], new Vector3(0, 1, 0)) }); } }
/** Crossed legs. The shins cross on props, high enough to walk under. */
export const legs = [
  limb([[-36, 12, -400], [-12, 14, -386], [10, 17, -366], [22, 17, -352]], [16, 15.5, 13.5, 11.5]), limb([[-64, 12, -400], [-88, 14, -386], [-110, 17, -366], [-122, 17, -352]], [16, 15.5, 13.5, 11.5]),
  limb([[22, 17, -352], [0, 21, -341], [-36, 25.5, -338], [-72, 20, -341]], [11.5, 10, 8, 6]), limb([[-122, 17, -352], [-100, 18, -346], [-64, 13, -356], [-30, 9.5, -360]], [11.5, 9.5, 7, 5.5]),
];
/** Way up inside: height at each turn, and the two walls it keeps between. */
export const RISE = 20.3, TURN0 = 270 + 35, TOP = 148.8;
export function ramp(y: number, side: number): Vector3 { // side 0 inner … 1 outer
  const a = ((TURN0 + ((y - 1.6) / RISE) * 360) * Math.PI) / 180, [gx, gz] = girth(Math.min(y, 100)), w = 3.4, k = smooth(86, 97, y), R = (g: number) => (g - 2.6) * (1 - k) + 7.6 * k - (1 - side) * w; return new Vector3(CX + Math.cos(a) * R(gx), y, CZ - Math.sin(a) * R(gz) + 6 * smooth(100, 114, y));
}
