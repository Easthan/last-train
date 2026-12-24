/** The Movement: the hall of wheels behind the great face. See movement-light (one shader), -shell, -train, -ways, -doors. */
import { Mesh, RingGeometry, Vector3, type Object3D } from 'three';
import { at, glow, merge, paint, smooth, type TourStop } from '../../src/core';
import { HALL } from './layout';
import type { HH } from './kit';
import { Pile } from './movement-build';
import { buildDoors, buildHandWay } from './movement-doors';
import { hallMat, Light, shafts, windowMesh } from './movement-light';
import { buildShell } from './movement-shell';
import { buildTrain, ESC } from './movement-train';
import { buildWays, SPOT, TOP } from './movement-ways';
export interface Part { update?(dt: number, time: number): void; tour?: TourStop[] }

export async function buildMovement(w: HH): Promise<Part> {
  const { ctx, H } = w, L = new Light(), inner: Object3D[] = [], hi = ctx.quality === 'high'; L.update(H, 0);
  await buildShell(w, L, inner); const P = new Pile(w); const train = await buildTrain(w, L, inner, P, new Vector3(ESC.x, ESC.y + 10, ESC.z)); await ctx.breathe(); const ways = buildWays(w, L, inner, P); await ctx.breathe();
  P.flushSolid('metal'); const add = (m: Mesh) => { ctx.add(m); inner.push(m); }; add(new Mesh(merge(P.brass), hallMat(L, 'brass', { side: 2 }))); await ctx.breathe(); add(new Mesh(merge(P.stone), hallMat(L, 'stone', { side: 2 }))); add(new Mesh(merge(P.glow), Object.assign(glow('#ffffff', 1), { vertexColors: true, fog: false }))); add(windowMesh(L)); add(shafts(L, hi ? 14 : 8)); await ctx.breathe();
  const doors = buildDoors(w), hand = buildHandWay(w); await ctx.breathe();
  // The hand's back plate covers the doorway in the hub: open it into a ring.
  for (const o of ctx.scene.children) if (Math.abs(o.position.x + 170) < 0.01 && Math.abs(o.position.y - 92) < 0.01 && Math.abs(o.position.z + 584.6) < 0.01) { const cap = o.children.find((c) => c.userData.noCollide && c.name !== 'way') as Mesh | undefined; if (cap && cap.geometry.getAttribute('color') && o.children.length > 1) { cap.geometry.dispose(); cap.geometry = merge([paint(new RingGeometry(5, 6.6, 48).translate(0, 0, -1.9), '#c8963e'), paint(at(new RingGeometry(5, 6.6, 48), 0, 0, -3.2, Math.PI), '#c8963e')]); } }
  // Indoors the sky's light is shut out and the eye opens a little.
  const zone = ctx.env.zone([-170, 60, -672], 190, 10, { sunIntensity: 0.25, ambient: 0.55, skyLight: '#c98f70', groundLight: '#8a4a3c', exposure: 1.12, bloom: 0.42, saturation: 0.95, contrast: 1.08, tint: '#ffffff', shadowTint: '#4a3a5a', fog: 0.0006, rain: 0, snow: 0, vignette: 0.45 }); zone.strength = 0;
  const hum = ctx.audio.bed({ type: 'lowpass', cutoff: 95, q: 1.2, gain: 0 }); let lit = !ctx.hasSecret('escapement'), stood = 0, cut = 0; ctx.track(() => { if (cut) { ctx.camera.far = cut; ctx.camera.updateProjectionMatrix(); } });
  const update = (dt: number, time: number) => {
    const f = ctx.focus, inside = smooth(-586, -596, f.z) * smooth(HALL.z0 - 130, HALL.z0 - 110, f.z) * (Math.abs(f.x + 170) < 84 ? 1 : 0) * (f.y < 146 ? 1 : 0), here = f.z < -470 && f.z > -900 && Math.abs(f.x + 170) < 200 && f.y < 150;
    zone.strength = inside; for (const o of inner) o.visible = here; hum.gain.setTargetAtTime(inside * (0.16 + Math.min(0.3, Math.abs(H.speed) * 0.12)), ctx.audio.now, 0.3);
    // Deep in the hall the dial hides the whole canyon, but the renderer cannot know that: draw only as far as the forecourt.
    const near = inside > 0.99 && f.z < -622 && !ctx.player.aboard && ctx.focus.distanceTo(ctx.player.position) < 1; if (near) { if (!cut) { cut = ctx.camera.far; } if (ctx.camera.far !== 260) { ctx.camera.far = 260; ctx.camera.updateProjectionMatrix(); } } else if (cut) { ctx.camera.far = cut; cut = 0; ctx.camera.updateProjectionMatrix(); }
    if (here) L.update(H, time); train.update(dt, time, here); ways.update(dt, time, here); doors.update(dt, time); hand.update();
    if (lit) { const p = ctx.player.position; stood = Math.abs(H.h - 14) < 0.4 && Math.hypot(p.x - SPOT.x, p.z - SPOT.z) < 3.4 && Math.abs(p.y - SPOT.y) < 2 ? stood + dt : 0; if (stood > 1.2) { lit = false; ctx.secret('escapement', 'At two, the sun comes in to check the clock'); } }
  };
  const tour: TourStop[] = [
    { name: 'movement', at: [-204, 0.1, -597], look: [-168, 44, -700], path: [[-22, 0.5, -238], [2, 0.5, -285], [22, 0.5, -315], [27, 0.6, -345], [22, 0.6, -410], [0, 0.6, -462], [-40, 0.5, -512], [-100, 0.4, -552], [-150, 0.2, -566], [-204, 0.2, -568]] },
    { name: 'long-bridge', at: [-146, SPOT.y + 0.1, -628], look: [-178, 62, -690], via: 'jump' },
    { name: 'escapement', at: [SPOT.x, SPOT.y + 0.1, SPOT.z], look: [-165, 84, -588], path: [[-118, SPOT.y, -656], [-94, SPOT.y, -671], [-92.5, SPOT.y, SPOT.z]], before: () => H.set(14) },
    { name: 'hub', at: [-160.5, TOP + 0.1, -606], look: [-172, 100, -690], via: 'jump', before: () => H.set(8) },
  ];
  return { update, tour };
}
