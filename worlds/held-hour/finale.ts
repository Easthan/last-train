/** The stay on the beam, the room in the bob, and what happens when all three stays are loose. */
import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { at, damp, glow, merge, paint, painted, smooth, type TourStop } from '../../src/core';
import { arrival, BOWL, departure, GAP_HALF, GAP_S, ground, HALL } from './layout';
import { LIFT, type Landmarks } from './landmarks';
import { blueMat, BRASS, DARKBRASS, IVORY, stairs } from './parts';
import type { HH } from './kit';

export function buildFinale(w: HH, marks: Landmarks) {
  const { ctx, H } = w, brass = painted({ flatShading: true }), y = LIFT.top;
  // ------------------------------------------------ the beam: a clamp of blued steel over the pivot
  const clampG = new Group(); clampG.position.set(BOWL.x, y, BOWL.z); const jaws = [-1, 1].map((s) => { const g = new Group(), m = new Mesh(merge([at(new TorusGeometry(2.3, 0.3, 8, 20, Math.PI * 0.8), 0, 0, 0, Math.PI / 2, 1, 0, s > 0 ? 0 : Math.PI), at(new BoxGeometry(0.5, 0.5, 2.4), 0, 0, 0)]), blueMat()); m.castShadow = true; m.userData.noCollide = true; g.add(m); g.position.set(s * 1.1, 1.3, 0); clampG.add(g); return g; });
  const base = new Mesh(merge([paint(at(new CylinderGeometry(2.1, 2.5, 0.35, 24), 0, 0.17, 0), IVORY), paint(at(new CylinderGeometry(1, 1.4, 1, 16), 0, 0.7, 0), BRASS)]), brass); clampG.add(base); ctx.add(clampG); ctx.physics.add(base, { tag: 'metal' });
  const lever = new Group(); lever.position.set(BOWL.x + 3.4, y, BOWL.z + 0.9); const lm = new Mesh(merge([at(new CylinderGeometry(0.07, 0.1, 1.7, 8), 0, 0.85, 0), at(new SphereGeometry(0.17, 10, 8), 0, 1.75, 0)]), blueMat()); lm.userData.noCollide = true; lever.add(lm); ctx.add(lever); let pull = w.loosened('beam') ? 1 : 0;
  ctx.interact({ at: new Vector3(BOWL.x + 3.4, y + 1.4, BOWL.z + 0.9), radius: 3.2, label: 'Loosen the stay', enabled: () => !w.loosened('beam'), use: () => { w.loosen('beam'); ctx.audio.hit({ cutoff: 220, filter: 'lowpass', dur: 0.8, gain: 0.6, reverb: 0.8 }); ctx.audio.fm(82, { dur: 5, ratio: 1.41, index: 3, gain: 0.2, reverb: 0.8 }); } });
  // ------------------------------------------------ the jetty to the bob
  const bx = BOWL.x + Math.sin(0.75) * 244, by = BOWL.pivotY - Math.cos(0.75) * 244, fl = by - 2.93, foot = new Vector3(14, 0, -322); foot.y = ground(foot.x, foot.z);
  const st = stairs(foot, new Vector3(bx + 1.6, fl, -340.5), 5, IVORY, 0.36), land: BufferGeometry[] = [paint(at(new BoxGeometry(5, 0.5, 15.6), bx, fl - 0.25, -347.7 + 0.4), '#d99a75'), paint(at(new BoxGeometry(4.8, 0.3, 0.3), bx, fl - 0.1, -355), BRASS)];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) land.push(paint(at(new CylinderGeometry(0.07, 0.1, 1.1, 6), bx + s * 2.1, fl + 0.55, -342.5 - i * 4), DARKBRASS)); for (const z of [-343, -352]) land.push(paint(at(new CylinderGeometry(0.7, 1.3, 26, 8), bx, fl - 13.3, z), '#c96a4b'));
  const jetty = new Mesh(merge([st, ...land]), brass); jetty.castShadow = jetty.receiveShadow = true; ctx.solid(jetty, { tag: 'stone' });
  // The latch that holds the bob up there.
  const latch = new Mesh(merge([at(new TorusGeometry(3.4, 0.55, 8, 28, Math.PI * 1.25), 0, 0, 0, 0, 1, 0, -2.2), at(new BoxGeometry(9, 1, 1.1), 6.8, -1.2, 0, 0, 1, 0, -0.5)]), blueMat()); latch.position.set(bx + 14.6, by - 6.6, BOWL.z); latch.castShadow = true; latch.userData.noCollide = true; ctx.add(latch); let open = w.released() ? 1 : 0;
  // ------------------------------------------------ lamps along the viaduct, for the nights
  const places: Matrix4[] = []; for (const [r, d] of [[arrival, 0], [departure, 1]] as const) for (let s = 10; s < r.length; s += 20) { const p = r.point(s); if (p.y - ground(p.x, p.z) < 3.5 || p.z < HALL.z1 || (d && Math.abs(s - GAP_S) < GAP_HALF + 5)) continue; const m = r.pose(s, new Matrix4()); for (const k of [-2.55, 2.55]) places.push(m.clone().multiply(new Matrix4().makeTranslation(k, 1.05, 0))); }
  const lampM = glow('#ffc070', 2.4), full = lampM.color.clone(), lamps = new InstancedMesh(new SphereGeometry(0.24, 8, 6), lampM as MeshBasicMaterial, places.length), posts = new InstancedMesh(new CylinderGeometry(0.04, 0.07, 1, 5).translate(0, -0.6, 0), painted({ vertexColors: false, color: DARKBRASS }), places.length); places.forEach((m, i) => { lamps.setMatrixAt(i, m); posts.setMatrixAt(i, m); }); lamps.computeBoundingSphere(); posts.computeBoundingSphere(); ctx.add(lamps); ctx.add(posts);
  let ride = 0, starred = ctx.hasSecret('stars'); const b = new Vector3();
  const tour: TourStop[] = [
    { name: 'pendulum room', at: [bx, fl + 0.1, -358.5], look: [bx - 100, fl + 26, -480], path: [[24, foot.y, -310], [15, foot.y, -320.5], [bx + 1.6, fl, -341.5], [bx, fl, -350]] },
    { name: 'lift', at: [LIFT.x - 4, y + 0.2, LIFT.z], look: [-170, 60, -588], via: 'jump', before: () => H.set(12) }, { name: 'beam', at: [BOWL.x + 12, y + 0.1, BOWL.z], look: [-60, 20, 60], via: 'jump', before: () => H.set(18.83) },
  ];
  return { tour, update(dt: number) {
    const h = H.h; if (w.loosened('beam')) pull = damp(pull, 1, 2.2, dt); lever.rotation.z = -pull * 1.1; jaws.forEach((j, i) => { j.rotation.z = (i ? -1 : 1) * pull * 1.25; j.position.x = (i ? 1 : -1) * (1.1 + pull * 1.2); }); if (w.released()) open = damp(open, 1, 1.4, dt); latch.rotation.z = -open * 1.3;
    lampM.color.copy(full).multiplyScalar(0.12 + 0.88 * Math.max(smooth(17.5, 19, h), 1 - smooth(5, 7, h)));
    if (w.released() && !ctx.hasSecret('bob')) { w.bob(b); const p = ctx.player.position; ride = !ctx.player.aboard && p.distanceTo(b) < 7 ? ride + dt : 0; if (ride > 7) ctx.secret('bob', 'You rode the pendulum'); }
    if (!starred && w.released() && h > 21.2 && h < 23) { starred = true; ctx.secret('stars', 'Their first night'); }
  } };
}
