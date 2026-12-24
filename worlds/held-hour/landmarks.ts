/** The four things you can see from anywhere: the pendulum, the beam it hangs from, the great face, and its hand. */
import { BoxGeometry, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, Path, RingGeometry, Shape, ShapeGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { at, clamp, drawTexture, glow, lerp, matte, merge, mottle, paint, painted, rng, smooth } from '../../src/core';
import { BOWL, DOOR, FACE, ground, HALL } from './layout';
import type { HH } from './kit';
import { BRASS, blueMat, brassMat, column, DARKBRASS, gear, handGeo, IVORY, ROSE, stairs, wheels } from './parts';

export const ROD = 244, HELD_ANGLE = 0.75, BOB_R = 17;
export const LIFT = { x: BOWL.x + 222, z: BOWL.z, r: 6.4, top: 203 };
const LIFT_Y0 = ground(LIFT.x, LIFT.z) + 0.28;
/** Height of the noon lift by the hour: on the ledge until six, at the beam by noon, down again by six. */
export const liftY = (h: number) => lerp(LIFT_Y0, LIFT.top, smooth(6.2, 11.6, h) * (1 - smooth(12.6, 17.8, h)));
export interface Landmarks { pendulum: Group; bobRoom: Group; hand: Group; doors: (open: number) => void; update(): void; lift: Group }

export async function buildLandmarks(w: HH): Promise<Landmarks> {
  const { ctx, H } = w, brass = painted(), stone = painted({ flatShading: true });
  // ------------------------------------------------ pendulum
  const pend = new Group(); pend.position.set(BOWL.x, BOWL.pivotY, BOWL.z); ctx.add(pend);
  const rod: BufferGeometry[] = []; for (const [x, z] of [[-1.5, 0], [1.5, 0], [0, 1.3], [0, -1.3]]) rod.push(paint(at(new CylinderGeometry(0.34, 0.34, ROD - BOB_R + 1, 8), x, -(ROD - BOB_R) / 2, z), x ? BRASS : '#8f96a8')); for (let i = 0; i < 12; i++) rod.push(paint(at(new BoxGeometry(4.6, 0.8, 3.6), 0, -8 - i * 18.5, 0), DARKBRASS)); rod.push(paint(at(new CylinderGeometry(2.4, 2.4, 9, 20), 0, 0, 0, 0, 1, Math.PI / 2), DARKBRASS));
  const rodM = new Mesh(merge(rod), brass); rodM.castShadow = true; pend.add(rodM);
  // The bob: a great brass lens, engraved, with a round hatch in its south side and a level room inside.
  const bob = new Group(); bob.position.y = -ROD; pend.add(bob);
  const prof = [[7.2, 4.4], [11, 4.1], [14, 3.2], [16, 1.9], [17, 0.6], [17, -0.6], [16, -1.9], [14, -3.2], [11, -4.1], [7.2, -4.4]].map(([a, b]) => new Vector2(a, b));
  const engraved = (p: Vector3, _n: Vector3, c: { set(s: string): { multiplyScalar(k: number): unknown } }) => { const r = Math.hypot(p.x, p.y), a = Math.atan2(p.y, p.x); c.set(r > 15.4 ? DARKBRASS : BRASS).multiplyScalar(0.86 + 0.16 * Math.sin(a * 24 + r * 1.5) * Math.sin(a * 24 - r * 1.5)); };
  const lens = paint(new LatheGeometry(prof, 72).rotateX(Math.PI / 2), engraved as never), ringG = paint(new TorusGeometry(7.2, 0.55, 8, 48).translate(0, 0, 4.3), IVORY), ring2 = paint(new TorusGeometry(7.2, 0.55, 8, 48).translate(0, 0, -4.3), IVORY);
  const bobM = new Mesh(lens, new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.46, side: 2 })); bobM.castShadow = true; bob.add(bobM);
  await ctx.breathe();
  const room = new Group(); bob.add(room);
  const shell = new Mesh(merge([paint(new CylinderGeometry(7, 7, 8.4, 36, 1, true).rotateX(Math.PI / 2), '#b0705a'), paint(at(new BoxGeometry(12.6, 0.3, 8.4), 0, -3.1, 0), '#a8744e')]), painted({ side: 2, emissive: '#3a1c14' })); room.add(shell);
  const panes = new Mesh(new CircleGeometry(7, 40).translate(0, 0, -4.2), new MeshStandardMaterial({ color: '#e8d8b0', transparent: true, opacity: 0.22, roughness: 0.08, metalness: 0.2, side: 2, depthWrite: false })); room.add(panes);
  const fit: BufferGeometry[] = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI; fit.push(paint(at(new BoxGeometry(14, 0.16, 0.16), 0, 0, -4.15, 0, 1, 0, a), BRASS)); } fit.push(ringG, ring2, ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + 0.26; return paint(at(new BoxGeometry(0.14, 0.5, 8.2), Math.cos(a) * 6.8, Math.sin(a) * 6.8, 0, 0, 1, 0, a), BRASS); }), paint(at(new CylinderGeometry(2.6, 2.6, 0.05, 40), 0.4, -2.92, 0.6), '#5f9a8a'), paint(at(new CylinderGeometry(2.2, 2.2, 0.06, 40), 0.4, -2.91, 0.6), '#efe4cc'), paint(at(new CylinderGeometry(0.5, 0.5, 0.08, 24), 0.4, -2.9, 0.6), '#c96a4b'), paint(at(new BoxGeometry(3.4, 0.25, 1.1), -3.8, -2.1, -2.2), '#a9713c'), paint(at(new BoxGeometry(0.2, 0.9, 0.9), -5.2, -2.6, -2.2), '#a9713c'), paint(at(new BoxGeometry(0.2, 0.9, 0.9), -2.4, -2.6, -2.2), '#a9713c'), paint(at(new CylinderGeometry(0.5, 0.6, 0.35, 16), 3.2, -2.8, -1.5), '#b4533f'), paint(at(new CylinderGeometry(0.5, 0.5, 0.35, 16), 4.6, -2.8, -0.4), '#b4533f'), paint(at(new TorusGeometry(6.6, 0.3, 8, 40), 0, 0, 3.6), BRASS));
  const fitM = new Mesh(merge(fit), brass); room.add(fitM); const lampB = new Mesh(new SphereGeometry(0.35, 12, 8), glow('#ffcf80', 2)); lampB.position.set(0, 4.6, 0); lampB.userData.noCollide = true; room.add(lampB);
  // The room swings at up to 30 m/s, so it carries its passenger itself, in the same frame it moves.
  const cage = ctx.physics.add(room, { moving: true, tag: 'wood' }).colliders, still = new Matrix4(); still.copy = () => still; still.premultiply = () => still; for (const c of cage) c.delta = still;
  const was = new Vector3(), now = new Vector3(), carry = () => { room.updateWorldMatrix(true, true); now.setFromMatrixPosition(room.matrixWorld); const p = ctx.player.position, x = p.x - was.x, y = p.y - was.y, z = p.z - was.z; if (!ctx.player.aboard && now.distanceToSquared(was) > 1e-9 && x * x + y * y < 49 && y > -3.6 && Math.abs(z) < 4.5) p.add(now).sub(was); was.copy(now); for (const c of cage) { c.matrix.copy(c.object!.matrixWorld); c.inverse.copy(c.matrix).invert(); c.bvh.getBoundingBox(c.box).applyMatrix4(c.matrix); } };
  await ctx.breathe();
  // ------------------------------------------------ gantry
  const beamParts: BufferGeometry[] = [], y0 = BOWL.pivotY + 6, x0 = BOWL.x - 236, x1 = BOWL.x + 236;
  for (const z of [-4, 4]) for (const y of [0, 11]) beamParts.push(paint(at(new BoxGeometry(x1 - x0, 1.1, 1.1), BOWL.x, y0 + y - 5, BOWL.z + z), y ? BRASS : DARKBRASS));
  for (let i = 0; i < 29; i++) { const x = x0 + 8 + i * 16.3; for (const z of [-4, 4]) { beamParts.push(paint(at(new BoxGeometry(0.6, 11, 0.6), x, y0 + 0.5, BOWL.z + z), DARKBRASS), paint(at(new BoxGeometry(0.5, 18.6, 0.5), x + 8, y0 + 0.5, BOWL.z + z, 0, 1, 0, (i % 2 ? 1 : -1) * 0.95), BRASS)); } beamParts.push(paint(at(new BoxGeometry(0.5, 0.5, 8), x, y0 + 6, BOWL.z), DARKBRASS)); }
  const beamM = new Mesh(merge(beamParts), brass); beamM.castShadow = true; ctx.add(beamM);
  const deck = new Mesh(merge([paint(at(new BoxGeometry(x1 - x0 - 13, 0.4, 5.2), BOWL.x - 6.5, LIFT.top - 0.2, BOWL.z), '#a4785a')]), stone); deck.receiveShadow = true; ctx.solid(deck, { tag: 'wood' });
  const rails: BufferGeometry[] = []; for (const z of [-2.5, 2.5]) { rails.push(paint(at(new BoxGeometry(x1 - x0 - 13, 0.1, 0.1), BOWL.x - 6.5, LIFT.top + 1.05, BOWL.z + z), BRASS)); for (let x = x0 + 2; x < x1 - 14; x += 6) rails.push(paint(at(new CylinderGeometry(0.06, 0.09, 1.1, 6), x, LIFT.top + 0.55, BOWL.z + z), BRASS)); }
  const railM = new Mesh(merge(rails), brass); railM.userData.noCollide = true; ctx.add(railM); for (const z of [-2.5, 2.5]) { const g = new Mesh(new BoxGeometry(x1 - x0 - 13, 1.2, 0.12)); g.position.set(BOWL.x - 6.5, LIFT.top + 0.6, BOWL.z + z); g.updateMatrixWorld(); ctx.physics.addGeometry(g.geometry, g.matrixWorld); ctx.track(g.geometry); (g.material as MeshLambertMaterial).dispose(); }
  await ctx.breathe();
  const legs: BufferGeometry[] = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) { const f = (i + 0.5) / 9, y = -4 + f * 200, z = BOWL.z + sz * lerp(24, 5, f), x = BOWL.x + sx * lerp(238, 233, f), wd = lerp(5.4, 2.8, f); legs.push(paint(at(new CylinderGeometry(wd * 0.62, wd * 0.72, 21.4, 6), x, y, z, 0, 1, (-sz * 19) / 200), i % 2 ? '#d98f6c' : ROSE), paint(at(new CylinderGeometry(wd * 0.86, wd * 0.86, 1.3, 6), x, y + 11, z), IVORY)); if (sz > 0 && i % 2 === 1) legs.push(paint(at(new BoxGeometry(2, 2.2, 2 * lerp(24, 5, f)), x, y + 11, BOWL.z), IVORY)); }
  const legM = new Mesh(merge(legs), stone); legM.castShadow = legM.receiveShadow = true; ctx.add(legM); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = new CylinderGeometry(3, 3.6, 40, 8); g.translate(BOWL.x + sx * 238, 14, BOWL.z + sz * 23); ctx.track(g); ctx.physics.addGeometry(g); }
  // Great wheels on the beam: they turn as the hour does.
  await ctx.breathe();
  const wheelG = gear(13, 48, 1.6, { spokes: 6, style: 'crescent' }), smallG = gear(6, 24, 1.4, { spokes: 5 });
  const by = LIFT.top - 6; ctx.add(wheels(H, wheelG, [{ at: [BOWL.x, by, BOWL.z + 6.4], rate: 6 }, { at: [BOWL.x, by, BOWL.z - 6.4], rate: -6 }, { at: [x0 + 14, by + 4, BOWL.z + 6.4], rate: 5 }, { at: [x1 - 14, by - 2, BOWL.z + 6.4], rate: -5 }], brassMat()), wheels(H, smallG, [{ at: [BOWL.x + 18.2, by + 4, BOWL.z + 6.4], rate: -13 }, { at: [BOWL.x - 18.2, by + 4, BOWL.z + 6.4], rate: -13 }, { at: [x0 + 32, by, BOWL.z + 6.4], rate: -11 }, { at: [x1 - 32, by, BOWL.z + 6.4], rate: 11 }], brassMat())); await ctx.breathe();
  // The noon lift, with a bar on it: walk the hour to noon and it climbs to the beam.
  const lift = new Group(); lift.position.set(LIFT.x, liftY(H.h), LIFT.z); ctx.add(lift);
  const pan = new Mesh(merge([paint(at(new CylinderGeometry(LIFT.r, LIFT.r - 0.5, 0.7, 40), 0, -0.35, 0), '#a9713c'), paint(at(new TorusGeometry(LIFT.r - 0.1, 0.16, 6, 48), 0, 0.02, 0, 0, 1, Math.PI / 2), BRASS), paint(at(new CylinderGeometry(3.4, 0.5, 3.2, 20), 0, -2.2, 0), DARKBRASS)]), brass); pan.castShadow = pan.receiveShadow = true; lift.add(pan); ctx.physics.add(pan, { moving: true, tag: 'metal' }); w.bars.add([0, 0.12, 0], { r: 4.1, parent: lift, heavy: true });
  const chain = new Mesh(merge([-1, 1].flatMap((s) => [paint(at(new CylinderGeometry(0.16, 0.16, 208, 6), LIFT.x + 7, 104, LIFT.z + s * 3), BRASS), paint(at(new CylinderGeometry(0.1, 0.1, 208, 6), LIFT.x + 7, 104, LIFT.z + s * 2.2), DARKBRASS)])), brass); ctx.add(chain);
  // ------------------------------------------------ the great face
  await ctx.breathe();
  const X = FACE.x, Y = FACE.y, Z = FACE.z, Rr = FACE.r, dw = DOOR.w / 2 + 0.6, tex = ctx.track(drawTexture(1024, 1024, faceTexture));
  await ctx.breathe();
  const s = new Shape(); s.absarc(0, 0, Rr, 0, Math.PI * 2, false); const hole = new Path(); const dy = DOOR.y - 1.4 - Y; hole.moveTo(-dw, dy); hole.lineTo(-dw, dy + DOOR.h - 4); hole.quadraticCurveTo(-dw, dy + DOOR.h, 0, dy + DOOR.h + 2.5); hole.quadraticCurveTo(dw, dy + DOOR.h, dw, dy + DOOR.h - 4); hole.lineTo(dw, dy); hole.closePath(); s.holes.push(hole); const hub = new Path(); hub.absarc(0, 0, 5, 0, Math.PI * 2, true); s.holes.push(hub);
  const dg = new ShapeGeometry(s, 90), uv = dg.getAttribute('uv'), ps = dg.getAttribute('position'); for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / (Rr * 2) + 0.5, ps.getY(i) / (Rr * 2) + 0.5);
  const dialMat = new MeshLambertMaterial({ map: tex, side: 2, emissive: '#ffd9a0', emissiveMap: tex, emissiveIntensity: 0 }), dial = new Mesh(dg, dialMat); dial.position.set(X, Y, Z); dial.receiveShadow = true; ctx.solid(dial, { tag: 'stone' });
  await ctx.breathe();
  // Frame: stepped rings and a masonry front, with two arches below for people.
  const fr: BufferGeometry[] = [paint(at(new TorusGeometry(Rr + 1.5, 2.4, 10, 120), 0, 0, 1), BRASS), paint(at(new TorusGeometry(Rr + 6, 1.4, 8, 120), 0, 0, 2.2), DARKBRASS)]; const frM = new Mesh(merge(fr), brass); frM.position.set(X, Y, Z); frM.castShadow = true; ctx.add(frM);
  const F = new Shape(), W = 108, top = 92; F.moveTo(-W, -Y - 4); F.lineTo(-W, 40); F.quadraticCurveTo(-W + 6, top, 0, top + 12); F.quadraticCurveTo(W - 6, top, W, 40); F.lineTo(W, -Y - 4); F.closePath(); const ro = new Path(); ro.absarc(0, 0, Rr + 0.5, 0, Math.PI * 2, true); F.holes.push(ro); for (const ax of [-34, 34]) { const a = new Path(); a.moveTo(ax - 4, -Y - 3.9); a.lineTo(ax - 4, -Y + 6); a.quadraticCurveTo(ax - 4, -Y + 10, ax, -Y + 11); a.quadraticCurveTo(ax + 4, -Y + 10, ax + 4, -Y + 6); a.lineTo(ax + 4, -Y - 3.9); a.closePath(); F.holes.push(a); }
  await ctx.breathe();
  const wallG = new ExtrudeGeometry(F, { depth: 10, bevelEnabled: false, curveSegments: 40 }); paint(wallG, (p, n, c) => { const course = Math.floor((p.y + 200) / 9); c.set(Math.abs(n.z) > 0.5 ? (course % 2 ? '#d08a68' : '#c67c5c') : '#e8c39c'); });
  await ctx.breathe();
  const orn: BufferGeometry[] = [], r = rng(9); for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) orn.push(paint(at(new BoxGeometry(6.5, 1.6, 3.4), sx * (W - 3), -Y + 14 + i * 13, 11), i % 2 ? IVORY : '#e0a07c')); for (const sx of [-1, 1]) { orn.push(at(column(3.4, 124, '#cf8060', 12), sx * (W - 3), -Y - 2, 13)); orn.push(paint(at(new LatheGeometry([[0, 26], [0.6, 20], [1.4, 18], [4, 9], [5.4, 3], [5, 0]].map(([a, b]) => new Vector2(a, b)), 12), sx * (W - 3), -Y + 122, 13), '#5f9a8a')); } orn.push(paint(at(new LatheGeometry([[0, 40], [0.7, 30], [2, 26], [3, 14], [8, 6], [9, 0]].map(([a, b]) => new Vector2(a, b)), 14), 0, top + 6, 5), '#5f9a8a')); for (const ax of [-34, 34]) for (const sx of [-1, 1]) orn.push(at(column(0.9, 11, IVORY, 8), ax + sx * 5.4, -Y - 0.5, 11.4)); void r;
  const wallM = new Mesh(merge([wallG, ...orn]), stone); wallM.position.set(X, Y, Z - 4); wallM.castShadow = wallM.receiveShadow = true; ctx.solid(wallM, { tag: 'stone' }); await ctx.breathe();
  // The midnight doors.
  const leaf = (k: number) => { const g = new Group(), m = new Mesh(merge([paint(at(new BoxGeometry(dw, DOOR.h + 1.2, 0.5), (-k * dw) / 2, 0, 0), '#26305f'), ...[0, 1, 2, 3].map((i) => paint(at(new BoxGeometry(dw * 0.86, 0.35, 0.7), (-k * dw) / 2, -5.5 + i * 3.6, 0), BRASS)), paint(at(new SphereGeometry(0.5, 10, 8), -k * (dw - 0.8), -1.5, 0.5), IVORY)]), brass); g.add(m); g.position.set(X + k * dw, DOOR.y - 1.4 + DOOR.h / 2 + 0.4, Z - 0.6); ctx.add(g); return g; }; const L = leaf(-1), Rl = leaf(1);
  const doors = (o: number) => { L.rotation.y = o * 1.75; Rl.rotation.y = -o * 1.75; }; doors(0);
  // ------------------------------------------------ the hand: a bridge when it lies level
  const hand = new Group(); hand.position.set(X, Y, Z + 3.4); ctx.add(hand); const hm = blueMat(), hg = new Mesh(handGeo(Rr - 5, 3.4, 3.6), hm); hg.castShadow = true; hand.add(hg); ctx.physics.add(hg, { moving: true, tag: 'metal' });
  const cap = new Mesh(merge([paint(at(new TorusGeometry(5.8, 0.8, 8, 48), 0, 0, -2.6), BRASS), paint(at(new CylinderGeometry(3.2, 3.6, 1.2, 28), 0, 0, 2.6, 0, 1, Math.PI / 2), BRASS)]), brass); cap.userData.noCollide = true; hand.add(cap);
  const dialGlow = dialMat, bp = new Vector3();
  const update = () => {
    const h = H.h; pend.rotation.z = w.swing(); room.rotation.z = -pend.rotation.z; carry(); hand.rotation.z = -((h - 12) / 24) * Math.PI * 2; lift.position.y = liftY(h);
    dialGlow.emissiveIntensity = 0.62 * Math.max(smooth(19, 20.6, h), 1 - smooth(4.5, 6, h)); w.bob(bp);
  }; update(); was.copy(now);
  void HALL; void clamp; void matte; void RingGeometry; void stairs;
  return { pendulum: pend, bobRoom: room, hand, doors, update, lift };
}
/** Enamel, twenty-four numerals drawn as strokes, minute track, and a guilloché heart. Noon at the top. */
function faceTexture(c: CanvasRenderingContext2D) {
  c.fillStyle = '#efe5d0'; c.fillRect(0, 0, 1024, 1024); c.save(); c.translate(512, 512);
  for (let i = 0; i < 72; i++) { c.save(); c.rotate((i / 72) * Math.PI * 2); c.strokeStyle = i % 2 ? 'rgba(200,120,84,.55)' : 'rgba(47,91,208,.28)'; c.lineWidth = 1.6; c.beginPath(); c.arc(150, 0, 148, 0, 7); c.stroke(); c.restore(); }
  c.fillStyle = '#efe5d0'; c.beginPath(); c.arc(0, 0, 508, 0, 7); c.arc(0, 0, 306, 0, 7, true); c.fill();
  c.strokeStyle = '#2d2338'; for (const [r, wd] of [[504, 6], [470, 2], [322, 2], [306, 5]]) { c.lineWidth = wd; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
  for (let i = 0; i < 288; i++) { c.save(); c.rotate((i / 288) * Math.PI * 2); c.fillStyle = '#2d2338'; const big = i % 12 === 0; c.fillRect(big ? -4 : -1.4, -503, big ? 8 : 2.8, big ? 34 : 18); c.restore(); }
  const R = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  for (let h = 1; h <= 24; h++) { if (h === 24) continue; const t = h > 12 ? h - 12 : h, word = R[t], w1: Record<string, number> = { I: 13, V: 32, X: 32 }; let W = 0; for (const k of word) W += w1[k] + 4; c.save(); c.rotate(((h - 12) / 24) * Math.PI * 2); c.translate(-W / 2 + 2, -430); c.strokeStyle = h > 5.5 && h < 19 ? '#2d2338' : '#2f4fb8';
    let x = 0; const line = (a: number, b: number, d: number, e: number, wd: number) => { c.lineWidth = wd; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }; for (const k of word) { const q = w1[k]; if (k === 'I') line(x + q / 2, 0, x + q / 2, 74, 9); else if (k === 'V') { line(x + 2, 0, x + q / 2, 74, 9); line(x + q - 2, 0, x + q / 2, 74, 4); } else { line(x + 2, 0, x + q - 2, 74, 9); line(x + q - 2, 0, x + 2, 74, 4); } line(x - 1, 0, x + q + 1, 0, 4); line(x - 1, 74, x + q + 1, 74, 4); x += q + 4; } c.restore(); }
  c.restore(); mottle(c, 0.05, 6, 4);
}
