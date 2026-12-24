/** The Last Train itself: five carriages, their light, weather on the glass, motion and sound. See layout.ts for where things are. */
import { BufferGeometry, Group, Matrix4, Mesh, Vector2, Vector3, Vector4, BoxGeometry, type ShaderMaterial } from 'three';
import { CAR, carZ, clamp, damp, mergeGeometries, Physics, smooth } from '../core';
import type { Game, TrainMotion, TrainSystem } from '../core/types';
import type { Interactable } from '../core/space';
import { CUTS, Geo } from './geo';
import { anchors, type Anchor } from './layout';
import { lightMask } from './openings';
import { buildShell, gangway } from './shell';
import { cabinMaterial, glassMaterial, guestMaterial, hullMaterial, live, lookOut, noiseTexture, type Room } from './material';
import { roomVolume } from './volume';
import { ROOMS } from './cars';
import { TrainSound } from './sound';
import { touchables } from './touch';
import { Spill } from './spill';
import { Comforts } from './seats';

export interface TrainBody extends TrainSystem {
  /** Named places in straight train space for passengers and carried things. */
  anchors: Record<string, Anchor>;
  /** Light a mesh of your own like the room it stands in. Uses vertex colours (paint()). */
  guest(mesh: Mesh, car: number): Mesh;
  /** Seat ids (layout.ts) that a passenger is in: the player cannot sit there. */
  taken: Set<string>;
}
export function createTrain(game: Game): TrainBody {
  const high = game.quality === 'high', root = new Group(); root.name = 'train'; const cars: Group[] = [], physics = new Physics(), rooms: Room[] = [], guests: ShaderMaterial[] = [], detailed: Mesh[][] = [], glasses: Mesh[] = [], sized: { o: Mesh; i: number; cuts: number[] }[] = [], joints: ShaderMaterial[] = [];
  live.uNoise.value = noiseTexture();
  for (let i = 0; i < CAR.count; i++) {
    const car = new Group(), plan = ROOMS[i], k = high ? 1 : 0.55, hull = new Geo(k), room = new Geo(k), glass = new Geo(k), walls: BufferGeometry[] = []; car.name = `car-${i}`; buildShell({ hull, room, glass, walls }, i, plan.trim); if (i < CAR.count - 1) gangway(room); const shellEnd = room.mark(); plan.furnish(room, glass);
    const lamps = Array.from({ length: 8 }, (_, n) => plan.lamps[n] ?? new Vector4()), r: Room = { mask: lightMask(i, high), vol: roomVolume(room, shellEnd), lamps, pal: plan.pal, wall: plan.wall, ceil: plan.ceil, ends: [i === 0 ? -10.2 : -10, i === CAR.count - 1 ? 10.2 : 10], high }; rooms.push(r);
    const put = (g: Geo, m: ShaderMaterial, name: string) => { const o = new Mesh(g.build(), m); o.name = `${name}-${i}`; car.add(o); return o; };
    const h = put(hull, hullMaterial(r), 'hull'), c = put(room, cabinMaterial(r), 'room'), w = put(glass, glassMaterial(r), 'glass'); h.castShadow = h.receiveShadow = c.receiveShadow = true; w.renderOrder = 6; detailed.push([c]); c.onBeforeRender = () => lookOut(c.material as ShaderMaterial, car.matrixWorld);
    for (const o of [h, c]) sized.push({ o, i, cuts: o.geometry.userData.cuts as number[] }); if (i < CAR.count - 1) joints.push(c.material as ShaderMaterial); glasses.push(w);
    for (const s of room.solids) { const b = new BoxGeometry(s.max[0] - s.min[0], s.max[1] - s.min[1], s.max[2] - s.min[2]); b.translate((s.max[0] + s.min[0]) / 2, (s.max[1] + s.min[1]) / 2, (s.max[2] + s.min[2]) / 2); walls.push(b); }
    for (const [x0, z0, x1, z1] of room.guides) { const b = new BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 2, 0.06); b.rotateY(-Math.atan2(z1 - z0, x1 - x0)); b.translate((x0 + x1) / 2, 1, (z0 + z1) / 2); walls.push(b); }
    physics.addGeometry(mergeGeometries(walls)!, new Matrix4().makeTranslation(0, 0, carZ(i)), { tag: 'carpet' }); cars.push(car); root.add(car); guests.push(guestMaterial(r));
  }
  const leaf = new BoxGeometry(0.12, 2.6, 1.66), leaves = ([-1, 1] as const).flatMap((s) => cars.map((_, i) => ({ s, c: physics.addGeometry(leaf, new Matrix4().makeTranslation(s * 1.48, 1.3, carZ(i))) })));
  // The passages between carriages: solid sides and top, overlapping the end walls.
  const side = new BoxGeometry(0.3, 2.9, 1.3), lid = new BoxGeometry(2, 0.3, 1.3); for (let i = 1; i < CAR.count; i++) { for (const s of [-1, 1]) physics.addGeometry(side, new Matrix4().makeTranslation(s * 0.83, 1.35, CAR.pitch * i), { tag: 'metal' }); physics.addGeometry(lid, new Matrix4().makeTranslation(0, 2.42, CAR.pitch * i)); }
  const board: Interactable = { at: new Vector3(0, 1.5, carZ(1) - 9.2), radius: 2.2, label: 'Read the route map', use: () => game.hud.toggleMap(), remove() {} };
  const guest = (mesh: Mesh, car: number) => { mesh.material = guests[car]; mesh.receiveShadow = true; mesh.onBeforeRender = () => lookOut(guests[car], cars[car].matrixWorld); return mesh; }, sound = new TrainSound(game), comforts = new Comforts(game, guest, cars), touch = touchables(game, sound, comforts), spill = new Spill(game, root, cars), interactables = new Set<Interactable>([board, ...touch.list, ...comforts.list]), star = rooms[0].lamps[3], starW = star.w;

  let heat = 0, roll = 0, lampAt = 0.3, swing = new Vector2(), swingV = new Vector2(), lastV = 0, t = 0, wet = 0, frost = 0, sway = 0; const dist = cars.map(() => 0); const flow = live.uFlow.value, glassW = live.uGlass.value, med = live.uMed.value, tmp = new Matrix4(), tmp2 = new Matrix4(), col = new Vector3();
  return {
    root, cars, physics, interactables, anchors: anchors(),
    guest, taken: comforts.taken,
    setDoors(side, open) { const e = smooth(0, 1, open); if (side === 'left') live.uDoor.value.x = e; else live.uDoor.value.y = e; sound.doors(Math.max(live.uDoor.value.x, live.uDoor.value.y)); const s = side === 'left' ? -1 : 1; for (const l of leaves) if (l.s === s) l.c.enabled = open < 0.6; },
    update(dt, m: TrainMotion) {
      // Whatever happens, nobody falls out of a moving train.
      const pl = game.player; if (pl.aboard && !comforts.seated) { const p = pl.position; if (p.y < -0.6 || Math.abs(p.x) > 1.45 || p.z < 0.2 || p.z > CAR.count * CAR.pitch - 0.2) pl.teleport(new Vector3(0, 0.02, clamp(p.z, 2, CAR.count * CAR.pitch - 2))); }
      const v = m.speed, env = m.env; t += dt; live.uT.value = t; live.uSpeed.value = damp(live.uSpeed.value, v, 3, dt); roll = (roll + (v * dt) / 0.46) % (Math.PI * 200); live.uRoll.value = -roll; live.uSlide.value = (live.uSlide.value + v * dt) % 100000; live.uBeat.value = (live.uBeat.value + dt * (0.5 + v * 0.09 + (heat = touch.heart(dt)) * 6)) % (Math.PI * 200);
      // Lamps wake as the world darkens.
      const h = env.horizon, z = env.zenith, day = (h.r + h.g + h.b) * 0.22 + (z.r + z.g + z.b) * 0.12 + env.sun.intensity * (env.sunColor.r + env.sunColor.g + env.sunColor.b) * 0.05 * smooth(-3, 12, env.value('sunElevation')), want = 0.1 + 0.9 * (1 - smooth(0.16, 0.7, day)); lampAt = damp(lampAt, want, 1.1, dt); live.uLamp.value = lampAt * touch.lamps(dt) * (1 + 0.012 * Math.sin(t * 23) + 0.02 * Math.sin(t * 1.7));
      // Things that hang swing with the train.
      const acc = clamp((v - lastV) / Math.max(dt, 1e-3), -6, 6); lastV = v; sway = damp(sway, Math.min(1, v / 22), 2, dt); const gx = Math.sin(t * 1.9) * 0.018 * sway + m.roll * 0.5, gz = acc * 0.045; swingV.x += ((gx - swing.x) * 26 - swingV.x * 1.5) * dt; swingV.y += ((gz - swing.y) * 26 - swingV.y * 1.5) * dt; swing.addScaledVector(swingV, dt); swing.clampLength(0, 0.5); live.uSwing.value.copy(swing);
      // Glass: wet, frozen, misted or dusty, by what is outside.
      const is = (k: string) => (m.medium === k ? 1 : 0); med.x = damp(med.x, is('sea') || is('deep'), 1.6, dt); med.y = damp(med.y, is('deep'), 1.6, dt); med.z = damp(med.z, is('space'), 1.2, dt); med.w = damp(med.w, is('under'), 1.2, dt);
      const rain = clamp(env.value('rain')), snow = clamp(env.value('snow')); wet = damp(wet, rain * (1 - med.x), rain > wet ? 0.8 : 0.3, dt); frost = damp(frost, Math.max(snow * 0.85, med.z * 0.3), 0.35, dt); glassW.set(Math.max(wet, 0), frost, Math.max(wet * 0.3, frost * 0.18, med.x * 0.25), med.w * 0.7);
      flow.x += dt * (0.55 + v * 0.09); flow.y = damp(flow.y, clamp(v * 0.085, 0, 3.2), 2, dt); if (flow.x > 4000) flow.x = 0;
      // The body rides on its springs.
      if (sway > 0.01) cars.forEach((c, i) => { const p = t * 1.55 + i * 1.9, q = t * 6.3 + i * 2.7; tmp.makeRotationZ((Math.sin(p) * 0.0035 + Math.sin(q) * 0.0007) * sway); tmp2.makeTranslation(Math.sin(p * 0.83 + 1) * 0.012 * sway, (Math.sin(q * 1.31) * 0.0025 + Math.sin(p * 1.7) * 0.004) * sway, 0); c.matrix.multiply(tmp).multiply(tmp2); c.matrixWorldNeedsUpdate = true; });
      root.updateMatrixWorld(true); joints.forEach((j, i) => { (j.uniforms.uNext.value as Matrix4).copy(cars[i].matrixWorld).invert().multiply(cars[i + 1].matrixWorld); }); guests.forEach((g, i) => (g.uniforms.uCar.value as Matrix4).copy(cars[i].matrixWorld));
      // Is the camera aboard? Then rooms are clear of the weather. Far away, rooms are not drawn at all.
      const cam = game.camera.position; let best = 1e9, inn = false, mine = -1; cars.forEach((c, i) => { col.copy(cam).applyMatrix4(tmp.copy(c.matrixWorld).invert()); const d = Math.max(0, Math.abs(col.z) - 10.6, Math.abs(col.x) - 1.6, col.y - 3.2, -col.y - 0.2); best = Math.min(best, d); if (Math.abs(col.x) < 1.52 && col.y > -0.1 && col.y < 2.9 && Math.abs(col.z) < 10.8) inn = true; dist[i] = d; if (d < 0.01) mine = i; });
      // Rooms that cannot be seen are not drawn: aboard, only what the doorways show; outside, only what is near.
      const ab = inn || game.player.aboard, line = mine >= 0 && Math.abs(col.copy(cam).applyMatrix4(tmp.copy(cars[Math.max(0, mine)].matrixWorld).invert()).x) < 0.62; cars.forEach((_, i) => { const n = Math.abs(i - mine), blocked = (mine < 3 && i > 3) || (mine > 3 && i < 3), show = ab && mine >= 0 ? n < 2 || (n < 4 && line && !blocked) : dist[i] < (high ? 55 : 30); for (const o of detailed[i]) o.visible = show; glasses[i].visible = show || !ab; }); for (const { o, i, cuts } of sized) { const least = dist[i] * (high ? 0.0035 : 0.009); let k = 0; while (k < CUTS.length - 1 && CUTS[k + 1] <= least) k++; o.geometry.setDrawRange(0, cuts[k]); } comforts.show = detailed[4][0].visible; star.w = starW * (1 + 1.6 * heat); live.uIndoors.value = inn || game.player.aboard ? 1 : 0; sound.update(dt, m, !!live.uIndoors.value); comforts.update(dt); spill.update(live.uLamp.value, clamp(env.value('fog') * 90 + rain + snow + med.x), t);
    },
  };
}
