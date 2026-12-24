/** Vespertide: a drowned trench where every bell you ring opens the sea. See CONCEPT.md. */
import { Vector3 } from 'three';
import { buildPlatform, buildTrack, clamp, defineWorld, fbm2, smooth, type TourStop } from '../../src/core';
import { BELLS, FLOOR, SEA, height, inRail, outRail, track, type BellSite } from './layout';
import { buildShells, buildSnow, buildSurface, inAir, seaMaterials, seaU, wet } from './sea';
import { buildBells } from './bells';
import { MeshLambertMaterial } from 'three';
import type { Kit, Part } from './kit';
import { buildStation } from './parts/station';
import { buildCity } from './parts/city';
import { buildListener } from './parts/listener';
import { buildVesper } from './parts/vesper';
import { buildGarden } from './parts/garden';
import { buildNave } from './parts/nave';
import { buildLife } from './parts/life';

export default defineWorld({
  async create(ctx) {
    const M = seaMaterials(ctx);
    // ---- light, by depth. Zones are half-spaces: spheres too large to show their curve.
    ctx.env.set({ zenith: '#2f8f9c', horizon: '#14588a', ground: '#0a1a3c', sunAzimuth: 150, sunElevation: 62, sunColor: '#cfeee0', sunIntensity: 1.7, sunSize: 0, sunGlow: 0.5, ambient: 1.25, skyLight: '#7fc6cf', groundLight: '#2c4a78', fog: 0.0022, fogFalloff: 0.0001, clouds: 0, stars: 0, rim: 0.5, saturation: 1.0, shadowTint: '#5a78b8', tint: '#ffffff', bloom: 0.7, vignette: 0.42, exposure: 1.12, windX: 0, windZ: 0 });
    const FAR = 1e5, above = (y: number, feather: number, p: Parameters<typeof ctx.env.zone>[3]) => ctx.env.zone([200, FAR, 0], FAR - y, feather, p), below = (y: number, feather: number, p: Parameters<typeof ctx.env.zone>[3]) => ctx.env.zone([200, -FAR, 0], FAR + y, feather, p);
    below(-40, 130, { zenith: '#1b5a86', horizon: '#12325f', ground: '#1a1238', sunIntensity: 1.0, sunColor: '#9fd0e0', skyLight: '#5b95bf', groundLight: '#5a3a58', ambient: 1.25, exposure: 1.2 });
    above(30, 120, { zenith: '#9fe0c0', horizon: '#2f93a0', ground: '#0b3154', sunIntensity: 2.6, sunColor: '#ffeec0', skyLight: '#a5e0d2', groundLight: '#3c6a7a', ambient: 1.3, exposure: 1.02 });
    above(SEA - 1, 3, { zenith: '#24406e', horizon: '#f0a878', ground: '#1c4a5c', sunAzimuth: 172, sunElevation: 7, sunSize: 3.4, sunGlow: 0.9, sunColor: '#ffb066', sunIntensity: 3, skyLight: '#a3b4d4', groundLight: '#6e6a78', ambient: 1.1, fog: 0.0007, fogFalloff: 0.004, clouds: 0.5, cloudColor: '#ffc79a', cloudShade: '#6a6c92', stars: 0.25, exposure: 1, saturation: 1 });
    const bells = buildBells(ctx, M); (ctx as unknown as { vt: unknown }).vt = { ring: (id: string) => bells.ring(bells.get(id)), still: (id: string) => bells.still(bells.get(id)), bells }; await ctx.breathe();

    // ---- ground
    const wall = new MeshLambertMaterial({ vertexColors: true }); wet(wall);
    ctx.stream.terrain({
      height, minX: -420, maxX: 560, minZ: -640, maxZ: 640, tile: 120, cell: ctx.quality === 'high' ? 2.5 : 4, view: ctx.quality === 'high' ? 760 : 620, material: wall,
      color: (x, z, h, slope, c) => {
        const n = fbm2(x / 26, z / 26, 4, 9), band = 0.5 + 0.5 * Math.sin(h * 0.42 + n * 5 + fbm2(x / 90, z / 90, 2, 2) * 6);
        if (slope > 0.2) c.set('#7d8f94').lerp(new (c.constructor as { new(s: string): typeof c })('#c8b394'), band * 0.55).offsetHSL(0, 0, n * 0.1); else c.set(h > 40 ? '#d8cf9e' : h < -150 ? '#8f8a9c' : '#c3b79a').offsetHSL(0, 0, n * 0.09);
        if (h < -165) c.lerp(new (c.constructor as { new(s: string): typeof c })('#5a4560'), 0.45 * smooth(-165, -188, h));
      },
    });
    await ctx.breathe();
    // ---- rails: bronze on the ledge, a thread of lamplight through open water
    const only = (r: typeof inRail, k: string) => Object.assign(Object.create(r) as typeof inRail, { rail: (s: number) => (r.rail(s) === k ? r.rail(s) : 'none') });
    for (const r of [inRail, outRail]) ctx.add(buildTrack(only(r, 'rails'), { rail: '#8a6a45', sleeper: '#4b3a34', bed: '#8c8478' }), buildTrack(only(r, 'light'), { rail: '#ffb45a', glow: 1.7 }));
    buildPlatform(ctx as never, inRail, 'left', { width: 9, color: '#cdbb9c', edge: '#d8653a' }); await ctx.breathe();
    buildShells(ctx); buildSnow(ctx); buildSurface(ctx);

    const kit: Kit = { ctx, M, bells }, parts: Part[] = []; for (const b of [buildStation, buildCity, buildVesper, buildListener, buildGarden, buildNave, buildLife]) { parts.push(await b(kit)); await ctx.breathe(); }

    // ---- how a body moves in it
    const P = ctx.player; ctx.physics.water = (p) => (inAir(p) ? (p.y > SEA ? null : null) : p.y > SEA - 1.32 ? SEA : p.y + 1.33);
    let tuned = false;
    const tour: TourStop[] = [
      { name: 'platform', at: [8, 1.3, -52], look: [220, -40, 0] },
      { name: 'ledge', at: [38, height(38, 10) + 0.1, 10], look: [220, -40, 0] },
      { name: 'terrace', at: [66, -21.8, 20], look: [215, -60, -400], via: 'jump', before: () => bells.ring(bells.get('wick'), true) },
      { name: 'crucible', at: [108, -49.8, -110], look: [112, -30, -140], via: 'jump', before: () => bells.ring(bells.get('crucible'), true) },
      { name: 'garden', at: [214, height(214, 230) + 0.2, 230], look: [214, -170, 200], via: 'jump', before: () => bells.ring(bells.get('cinder'), true) },
      { name: 'nave', at: [-150, height(-150, -60) + 0.2, -60], look: [-176, 124, -70], via: 'jump', before: () => bells.ring(bells.get('nave'), true) },
      { name: 'breath', at: [66, -21.8, 30], look: [215, 0, -430], via: 'jump', before: () => bells.ring(bells.get('vesper'), true) },
    ];
    void clamp; void FLOOR; void ({} as BellSite); void BELLS; void Vector3;
    return {
      track, tour,
      update(dt, t) { seaU.vtTime.value = t; seaU.vtMe.value.copy(P.position); bells.update(dt); for (const p of parts) p.update?.(dt, t); if (!P.aboard && !tuned) { tuned = true; Object.assign(P.tuning, { swim: 8.5, walk: 5.2, sprint: 9.6, maxFall: 27 }); P.killY = -230; } if (P.aboard) tuned = false; },
    };
  },
});
