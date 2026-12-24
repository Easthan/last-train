/** Vespertide: a drowned trench where every bell you ring opens the sea. See CONCEPT.md. */
import { Vector3 } from 'three';
import { buildPlatform, buildTrack, clamp, defineWorld, fbm2, smooth, type TourStop } from '../../src/core';
import { BELLS, FLOOR, SEA, height, inRail, outRail, track, type BellSite } from './layout';
import { buildShells, buildSnow, buildSurface, inAir, seaMaterials, seaU, wet } from './sea';
import { buildBells } from './bells';
import { buildMusic } from './music';
import { MeshLambertMaterial, type Mesh } from 'three';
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
    ctx.env.set({ zenith: '#2b8a94', horizon: '#0f4a78', ground: '#081532', sunAzimuth: 150, sunElevation: 62, sunColor: '#cfeee0', sunIntensity: 1.7, sunSize: 0, sunGlow: 0.5, ambient: 1.25, skyLight: '#7fc6cf', groundLight: '#2c4a78', fog: 0.0022, fogFalloff: 0.0001, clouds: 0, stars: 0, rim: 0.5, saturation: 1.0, shadowTint: '#5a78b8', tint: '#ffffff', bloom: 0.7, vignette: 0.42, exposure: 1.12, windX: 0, windZ: 0 });
    const FAR = 1e5, above = (y: number, feather: number, p: Parameters<typeof ctx.env.zone>[3]) => ctx.env.zone([200, FAR, 0], FAR - y, feather, p), below = (y: number, feather: number, p: Parameters<typeof ctx.env.zone>[3]) => ctx.env.zone([200, -FAR, 0], FAR + y, feather, p);
    below(-40, 130, { zenith: '#17507c', horizon: '#0f2a55', ground: '#170f33', sunIntensity: 1.0, sunColor: '#9fd0e0', skyLight: '#5b95bf', groundLight: '#5a3a58', ambient: 1.25, exposure: 1.2 });
    above(30, 120, { zenith: '#8fd4b0', horizon: '#237f8c', ground: '#0b3154', sunIntensity: 2.7, sunColor: '#ffe6ac', skyLight: '#8fcfc0', groundLight: '#33584f', ambient: 0.95, exposure: 0.92 });
    above(SEA - 1, 3, { zenith: '#24406e', horizon: '#f0a878', ground: '#1c4a5c', sunAzimuth: 172, sunElevation: 7, sunSize: 3.4, sunGlow: 0.9, sunColor: '#ffb066', sunIntensity: 3, skyLight: '#a3b4d4', groundLight: '#6e6a78', ambient: 1.1, fog: 0.0007, fogFalloff: 0.004, clouds: 0.5, cloudColor: '#ffc79a', cloudShade: '#6a6c92', stars: 0.25, exposure: 1, saturation: 1 });
    ctx.env.shadowRange = ctx.quality === 'high' ? 62 : 40; const bells = buildBells(ctx, M); (ctx as unknown as { vt: unknown }).vt = { ring: (id: string) => bells.ring(bells.get(id)), still: (id: string) => bells.still(bells.get(id)), bells }; await ctx.breathe();

    // ---- ground
    const wall = new MeshLambertMaterial({ vertexColors: true }); wet(wall, { fragment: `
      vec3 wq = normalize(transpose(mat3(viewMatrix)) * normal); float st = 1. - smoothstep(.55, .85, wq.y); float dv = exp(-length(vLtRel) * .006);
      float a1 = vtN(vtP * vec3(.09, .22, .09)), a2 = vtN(vtP * vec3(.35, .8, .35) + 9.), a3 = vtN(vtP * 2.6); float bed = vtP.y * .55 + a1 * 5.; float ledge = smoothstep(.0, .35, fract(bed)) * smoothstep(1., .8, fract(bed));
      float crack = smoothstep(.0, .09, abs(vtN(vtP * vec3(.16, .05, .16) + 31.) - .5)) ; float rock = (.42 + .75 * a1) * (.72 + .42 * a2) * mix(1., .6 + .5 * ledge, .8) * mix(.45, 1., crack);
      float sand = .86 + .22 * a2 * dv + .16 * dv * sin(vtP.x * 1.7 + vtP.z * 2.9 + a1 * 14.) + .1 * (a3 - .5) * dv; gl_FragColor.rgb *= mix(sand, rock * (1. + .35 * (a3 - .5) * dv), st);
      float life = st * smoothstep(.62, .8, vtN(vtP * .07 + 4.)) * smoothstep(-150., 60., vtP.y); gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * mix(vec3(.55, 1.05, .5), vec3(1.5, .7, .75), step(.5, a2)), life * .7);` });
    ctx.stream.terrain({
      height, minX: -420, maxX: 560, minZ: -640, maxZ: 640, tile: 120, cell: ctx.quality === 'high' ? 2.5 : 4, view: ctx.quality === 'high' ? 760 : 620, material: wall,
      color: (x, z, h, slope, c) => {
        const n = fbm2(x / 26, z / 26, 4, 9), band = 0.5 + 0.5 * Math.sin(h * 0.42 + n * 5 + fbm2(x / 90, z / 90, 2, 2) * 6);
        if (slope > 0.2) c.set('#7d8f94').lerp(new (c.constructor as { new(s: string): typeof c })('#c8b394'), band * 0.55).offsetHSL(0, 0, n * 0.1); else c.set(h > 40 ? '#d8cf9e' : h < -150 ? '#8f8a9c' : '#c3b79a').offsetHSL(0, 0, n * 0.09);
        if (h < -165) c.lerp(new (c.constructor as { new(s: string): typeof c })('#5a4560'), 0.45 * smooth(-165, -188, h));
        if (x < -58 && h > 60 && slope < 0.5) c.lerp(new (c.constructor as { new(s: string): typeof c })(n > 0 ? '#6f7d3a' : '#8a8a4a'), 0.72 * smooth(-0.35, 0.15, n + 0.25) * smooth(-58, -84, x));
      },
    });
    await ctx.breathe();
    // ---- rails: bronze on the ledge, a thread of lamplight through open water
    const only = (r: typeof inRail, k: string) => Object.assign(Object.create(r) as typeof inRail, { rail: (s: number) => (r.rail(s) === k ? r.rail(s) : 'none') });
    for (const r of [inRail, outRail]) ctx.add(buildTrack(only(r, 'rails'), { rail: '#8a6a45', sleeper: '#4b3a34', bed: '#8c8478' }), buildTrack(only(r, 'light'), { rail: '#ffb45a', glow: 1.7 }));
    buildPlatform(ctx as never, inRail, 'left', { width: 9, color: '#cdbb9c', edge: '#d8653a' }); await ctx.breathe();
    buildShells(ctx); buildSnow(ctx); buildSurface(ctx);

    const kit: Kit = { ctx, M, bells }, parts: Part[] = []; for (const b of [buildStation, buildCity, buildGarden, buildListener, buildVesper, buildNave, buildLife]) { parts.push(await b(kit)); await ctx.breathe(); }

    // Whole places the water has already swallowed are not drawn.
    const dim: { o: Mesh; at: Vector3; r: number }[] = []; ctx.scene.children.forEach((o) => { const m = o as Mesh; if (!m.isMesh || !/^(village|old nave|shelf|kelp.*)$/.test(m.name)) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const b = ((m as unknown as { boundingSphere?: typeof m.geometry.boundingSphere }).boundingSphere ?? m.geometry.boundingSphere)!; dim.push({ o: m, at: b.center.clone().applyMatrix4(m.matrixWorld), r: b.radius }); });
    const far = ctx.quality === 'high' ? 300 : 215; let look = 0;

    // ---- how a body moves in it
    const P = ctx.player; ctx.physics.water = (p) => (inAir(p) ? (p.y > SEA ? null : null) : p.y > SEA - 1.32 ? SEA : p.y + 1.33);
    Object.assign(P.tuning, { swim: 8.5, walk: 5.2, sprint: 9.6, maxFall: 27 }); P.killY = -230;
    const tour: TourStop[] = [{ name: 'platform', at: [8, 1.3, -52], look: [220, 0, 0] }, ...parts.flatMap((p) => p.tour ?? []),
      { name: 'the long breath', at: [84, -21.8, -30], look: [225, -45, -330], via: 'jump', before: () => bells.ring(bells.get('vesper'), true) }];
    void clamp; void FLOOR; void ({} as BellSite); void BELLS; void Vector3;
    return {
      track, tour, music: buildMusic(ctx, bells),
      update(dt, t) { seaU.vtTime.value = t; seaU.vtMe.value.copy(P.position); bells.update(dt); for (const p of parts) p.update?.(dt, t);
        if ((look -= dt) < 0) { look = 0.25; const c = ctx.camera.position, lim = far * (bells.get('vesper').r > 100 ? 1.5 : 1); for (const d of dim) d.o.visible = d.at.distanceTo(c) - d.r < lim; }
        // Near the floor a swimmer settles towards it, so walking pace over sand feels like walking.
        if (P.mode === 'swim' && !P.aboard && !P.frozen && !ctx.game.input.jump && P.velocity.y > -2 && Math.abs(P.pitch) < 0.3) { const g = P.position.y - height(P.position.x, P.position.z); if (g > 0.05 && g < 7) P.velocity.y -= 9 * dt; } },
    };
  },
});
