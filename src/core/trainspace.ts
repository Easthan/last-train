/**
 * The train's measurements and how it sits on a rail. Shared by train, travel and worlds.
 * Straight train space: nose at z = 0, forward is -Z, floor at y = 0, x across. Car i is centred
 * at z = 10.5 + 21 i. The player always walks in this straight space, whatever the train is doing.
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import type { RailPath } from '../travel/path';
import type { RailSampler } from './types';

export const CAR = { count: 5, length: 20, pitch: 21, width: 3.2, inner: 2.8, height: 3.1, floor: 1.2, bogie: 7, doorZ: 0, doorWidth: 1.6 } as const;
export const TRAIN_LENGTH = CAR.count * CAR.pitch;
/** Platform top above the rail, and its edge from the track centre. */
export const PLATFORM = { height: 1.2, edge: 1.75 } as const;
export const carZ = (i: number) => CAR.pitch * (i + 0.5);

const mA = new Matrix4(), mB = new Matrix4(), a = new Vector3(), b = new Vector3(), ua = new Vector3(), ub = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
/** Matrix of car i when the nose is at s: each bogie rides the rail, the body spans them. */
export function carMatrix(rail: RailSampler, noseS: number, i: number, out = new Matrix4()): Matrix4 {
  const s = noseS - carZ(i); rail.pose(s + CAR.bogie, mA); rail.pose(s - CAR.bogie, mB);
  a.setFromMatrixPosition(mA); b.setFromMatrixPosition(mB); ua.setFromMatrixColumn(mA, 1); ub.setFromMatrixColumn(mB, 1);
  Z.copy(b).sub(a).normalize(); Y.copy(ua).add(ub).normalize(); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
  a.add(b).multiplyScalar(0.5).addScaledVector(Y, CAR.floor); return out.makeBasis(X, Y, Z).setPosition(a);
}
/** Put every car on the rail. The cars' parent must sit at the origin of the space. */
export function placeTrain(cars: Object3D[], rail: RailSampler, noseS: number) {
  cars.forEach((c, i) => { carMatrix(rail, noseS, i, c.matrix); c.matrixAutoUpdate = false; c.matrixWorldNeedsUpdate = true; c.matrix.decompose(c.position, c.quaternion, c.scale); });
}
/** World matrix of straight train space. Only true where the rail is straight (at a platform). */
export const dockMatrix = (rail: RailSampler, noseS: number, out = new Matrix4()) => out.multiplyMatrices(rail.pose(noseS, out), new Matrix4().makeTranslation(0, CAR.floor, 0));

const qa = new Quaternion(), qb = new Quaternion(), l = new Vector3(), w = new Vector3();
/** From straight train space to the space the train is in, bending smoothly across the couplings. */
export function trainToWorld(cars: Object3D[], p: Vector3, q: Quaternion | null, outP: Vector3, outQ?: Quaternion) {
  const f = p.z / CAR.pitch, i = Math.min(CAR.count - 1, Math.max(0, Math.floor(f))), k = f - i, edge = 0.055;
  const at = (n: number, o: Vector3) => o.copy(l.set(p.x, p.y, p.z - carZ(n))).applyMatrix4(cars[n].matrixWorld);
  let j = i, t = 0; if (k < edge && i > 0) { j = i - 1; t = 0.5 - (k / edge) * 0.5; } else if (k > 1 - edge && i < CAR.count - 1) { j = i + 1; t = 0.5 - ((1 - k) / edge) * 0.5; }
  at(i, outP); qa.setFromRotationMatrix(cars[i].matrixWorld); if (t > 0) { outP.lerp(at(j, w), t); qa.slerp(qb.setFromRotationMatrix(cars[j].matrixWorld), t); }
  if (outQ) { outQ.copy(qa); if (q) outQ.multiply(q); }
}
/** A world's whole line as one path: arrival, stop, departure. The stop is at arrival.length. */
export function worldLine(arrival: RailPath, departure: RailPath): RailSampler & { stop: number; length: number; speed(s: number): number } {
  const L = arrival.length; return { stop: L, length: L + departure.length, pose: (s, o) => (s <= L ? arrival.pose(s, o) : departure.pose(s - L, o)), speed: (s) => (s <= L ? arrival.speed(s) : departure.speed(s - L)) };
}
