/** Tare: a city hung on scales. See CONCEPT.md. */
import { Group, type InstancedMesh, type Mesh, Vector3 } from 'three';
import { buildTrack, defineWorld, matte, type TourStop } from '../../src/core';
import { Balance, type City, type Part } from './balance';
import { buildEast } from './east';
import { buildFar } from './far';
import { buildFolk } from './folk';
import { buildFulcrum } from './fulcrum';
import { buildMachines } from './machines';
import { makeMusic } from './music';
import { L, makeMats } from './shared';
import { Sky } from './sky';
import { inn, out, track } from './track';
import { buildWest } from './west';

export default defineWorld({
  async create(ctx) {
    const mats = makeMats(ctx), balance = new Balance(ctx, mats), sky = new Sky(ctx);
    const west = new Group(), east = new Group(); west.position.x = -L.panX; east.position.x = L.panX; west.name = 'west pan'; east.name = 'east pan'; ctx.add(west, east);
    const city: City = { ctx, mats, balance, west, east };
    const rail = { rail: '#a7793a', sleeper: '#4b3530', bed: '#8d8a78' } as never;
    ctx.add(buildTrack(inn, rail), buildTrack(out, rail)); void matte; await ctx.breathe();
    const parts: Part[] = [];
    for (const make of [buildFulcrum, buildMachines, buildWest, buildEast, buildFar, buildFolk]) { parts.push(await make(city)); await ctx.breathe(); }
    const tour: TourStop[] = parts.flatMap((p) => p.tour ?? []);
    // Down comes round to up: whoever falls out of the bottom of the city falls in at the top.
    ctx.player.killY = -400;
    // Small things far away are not drawn: on phones from 170 m, on a PC from 420 m.
    const reach = ctx.quality === 'low' ? 150 : 420, small: { m: Mesh; c: Vector3; r: number }[] = []; let turn = 0;
    west.updateMatrixWorld(true); east.updateMatrixWorld(true); ctx.scene.updateMatrixWorld(true);
    ctx.scene.traverse((o) => { const m = o as InstancedMesh; if (!m.isMesh || !m.visible || !m.frustumCulled || /window|far towers|lamp|sky|weather/.test(m.name) || (/stone/.test(m.name) && ctx.quality === 'high')) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const s = (m.isInstancedMesh ? (m.boundingSphere ?? m.geometry.boundingSphere!) : m.geometry.boundingSphere!).clone().applyMatrix4(m.matrixWorld); if (s.radius < 75) small.push({ m, c: s.center, r: Math.min(s.radius, 55) * (/stone/.test(m.name) ? 3.5 : 1) }); });
    if (ctx.quality === 'low') ctx.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.castShadow && Math.abs(m.getWorldPosition(new Vector3()).x) > 300) m.castShadow = false; });
    const cull = () => { const f = ctx.focus; for (let i = turn++ % 8; i < small.length; i += 8) { const s = small[i]; s.m.visible = s.c.distanceTo(f) - s.r < reach; } };
    const place = () => { west.position.y = balance.panY(-1); east.position.y = balance.panY(1); };
    return {
      track, tour, music: makeMusic(city),
      update(dt, time) {
        sky.update(); cull(); balance.update(dt, time); place(); const p = ctx.player;
        if (balance.live && !p.aboard) { p.killY = -400; 
          // The first fall goes the whole way round. After that the cloud takes you sooner.
          const known = ctx.save.get('round', false), quick = known && p.position.y < -62 && p.velocity.y < -6; sky.mist = quick ? Math.min(1, sky.mist + dt * 2.4) : Math.max(0, sky.mist - dt * 1.1);
          if (quick && sky.mist >= 1) { p.position.set(Math.max(-24, Math.min(24, p.position.x * 0.1)), 40, 34); p.velocity.set(0, -12, 0); }
          else if (p.position.y < -240) { p.position.set(Math.max(-24, Math.min(24, p.position.x * 0.1)), 316, 30); p.velocity.x *= 0.1; p.velocity.z *= 0.1; ctx.save.set('round', true); balance.sway(0.03); } }
        for (const q of parts) q.update?.(dt, time);
      },
      onArrive() { balance.live = true; balance.sway(0.035); },
      onDepart() { balance.live = false; if (balance.held) balance.take(); balance.sway(-0.09); },
    };
  },
});
