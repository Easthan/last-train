/** Plain stand-in carriages with the right measurements. The train team replaces this file's insides. */
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3, DoubleSide } from 'three';
import { CAR, carZ, matte, mergeGeometries, Physics, shiny, glow } from '../core';
import type { Game, TrainMotion, TrainSystem } from '../core/types';
import type { Interactable } from '../core/space';
export function createTrain(game: Game): TrainSystem {
  const root = new Group(); root.name = 'train'; const cars: Group[] = [], physics = new Physics(), W = CAR.width / 2, H = CAR.height, L = CAR.length, paint = shiny('#5b1f2a', { roughness: 0.3, metalness: 0.25 }), wood = matte('#7d5535'), cloth = matte('#2f5a55'), roof = matte('#e7dcc4'), lamp = glow('#ffd9a0', 1.6), glass = new MeshStandardMaterial({ color: '#a9c4cc', transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.2, side: DoubleSide, depthWrite: false });
  const doors: { m: Mesh; side: number; x: number }[] = []; const solid = new Group();
  for (let i = 0; i < CAR.count; i++) {
    const c = new Group(), ph = new Group(); ph.position.z = carZ(i); const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: typeof wood | typeof paint | typeof lamp, hard = true) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; c.add(b); if (hard) { const k = new Mesh(b.geometry); k.position.copy(b.position); ph.add(k); } return b; };
    box(CAR.width, 0.2, CAR.pitch, 0, -0.1, 0, wood); box(CAR.width, 0.12, CAR.pitch, 0, H - 0.4, 0, roof); box(CAR.width - 0.5, 0.25, L, 0, H - 0.2, 0, paint, false); box(2, 0.7, 4, 0, -0.75, 7, paint, false); box(2, 0.7, 4, 0, -0.75, -7, paint, false);
    for (const s of [-1, 1]) { const x = s * (W - 0.08), d = CAR.doorWidth / 2, len = L / 2 - d; for (const e of [-1, 1]) { const z = e * (d + len / 2); box(0.12, 0.95, len, x, 0.475, z, paint); box(0.12, 0.55, len, x, 2.45, z, paint); for (let k = 0; k <= 4; k++) box(0.12, 1.3, 0.22, x, 1.55, e * (d + 0.11 + (k * (len - 0.22)) / 4), paint); const g = new Mesh(new BoxGeometry(0.02, 1.3, len), glass); g.position.set(x, 1.55, z); g.renderOrder = 5; c.add(g); const gp = new Mesh(g.geometry); gp.position.copy(g.position); ph.add(gp); }
      const dm = box(0.1, 2.6, CAR.doorWidth, x, 1.35, 0, shiny('#7a2c38')); doors.push({ m: dm, side: s, x }); for (const z of [-7.5, -5, -2.7, 2.7, 5, 7.5]) { box(0.95, 0.45, 0.6, s * 0.95, 0.25, z, cloth); box(0.95, 0.95, 0.14, s * 0.95, 0.75, z + 0.3, cloth); } }
    for (const e of [-1, 1]) { if ((i === 0 && e < 0) || (i === CAR.count - 1 && e > 0)) box(CAR.width, 2.7, 0.12, 0, 1.35, e * (CAR.pitch / 2 - 0.1), paint); else for (const s of [-1, 1]) box(0.9, 2.7, 0.12, s * 1.1, 1.35, (e * L) / 2 - e * 0.1, paint); }
    for (const z of [-6, -2, 2, 6]) box(0.5, 0.05, 0.9, 0, H - 0.5, z, lamp, false); fuse(c, new Set(doors.map((d) => d.m))); cars.push(c); root.add(c); solid.add(ph);
  }
  solid.updateMatrixWorld(true); physics.add(solid, { tag: 'carpet' });
  const board: Interactable = { at: new Vector3(0, 1.5, carZ(1) - 9.2), radius: 3, label: 'Read the route map', use: () => game.hud.toggleMap(), remove() {} };
  return { root, cars, physics, interactables: [board], setDoors(side, open) { const s = side === 'left' ? -1 : 1; for (const d of doors) if (d.side === s) d.m.position.z = open * 1.5; for (const c of physics.colliders) { const b = c.box; const cx = (b.min.x + b.max.x) / 2; if (Math.sign(cx) === s && b.max.y - b.min.y > 2.5 && b.max.z - b.min.z > 1.5 && b.max.z - b.min.z < 1.7) c.enabled = open < 0.6; } }, update(_dt: number, _m: TrainMotion) {} };
}
/** One mesh per material in each carriage. */
function fuse(car: Group, skip: Set<Mesh>) {
  const by = new Map<unknown, Mesh[]>(); for (const m of car.children as Mesh[]) if (!skip.has(m)) by.set(m.material, [...(by.get(m.material) ?? []), m]);
  for (const list of by.values()) { const gs = list.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); }), one = new Mesh(mergeGeometries(gs)!, list[0].material); one.castShadow = one.receiveShadow = list[0].castShadow; one.renderOrder = list[0].renderOrder; list.forEach((m) => m.removeFromParent()); car.add(one); }
}
