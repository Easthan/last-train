import { Color, Vector3 } from 'three';
import { buildPlatform, buildTrack, clamp, defineWorld, fbm2, noise2, painted, smooth, type TourStop } from '../../src/core';
import { ARRIVAL, BORE_AT, C, DEPARTURE, g, height, MOON_R, MOORINGS, PIT, quarter, railAt, railIn, railOut, roadAt, type MooringId } from './layout';
import { Tide } from './tide';
import { buildSea } from './sea';
import { Chains } from './chains';
import { buildMoon } from './moon';
import { materials, PAL, type Kit } from './kit';
import { buildHalt } from './regions/halt';
import { buildGlasswood } from './regions/glasswood';
import { buildSpindle } from './regions/spindle';
import { buildPourhouse } from './regions/pourhouse';
import { buildAshbed } from './regions/ashbed';
import { buildGullet } from './regions/gullet';
import { buildFolk } from './folk';

export default defineWorld({
  async create(ctx) {
    const tide = new Tide(), ticks: ((dt: number, t: number) => void)[] = []; let dark = 0;
    const k: Kit = { ctx, tide, mat: materials(ctx, tide), tick: (f) => { ticks.push(f); }, dark: () => dark };
    ctx.track(() => { tide.onHaul.length = tide.onMoored.length = tide.onSlack.length = 0; });

    // ---- ground
    const col = (h: string) => new Color(h), cAsh = col(PAL.ash), cBone = col(PAL.bone), cPlum = col(PAL.plum), cRock = col(PAL.rock), cGlass = col(PAL.glassRock), cVerd = col('#5f7f76'), cSea = col('#3b3444'), cRoad = col('#9c8d86'), tmp = new Color();
    const v = new Vector3(), bore = (x: number, z: number) => { if (x > -676 && x < -590 && z > -58 && z < 120) return false; return false; }; void bore;
    ctx.stream.terrain({
      height, minX: -1000, maxX: 200, minZ: -740, maxZ: 420, view: 1100, cell: ctx.quality === 'high' ? 2.2 : 3.4,
      material: tide.lit(painted(), '', 'ground'),
      color(x, z, h, slope, out) {
        const n = fbm2(x / 38, z / 38, 3, 5), m = noise2(x / 6, z / 6, 9), q = quarter(x, z);
        out.copy(cPlum).lerp(cAsh, clamp(0.35 + 0.5 * n + 0.55 * q.s + 0.25 * q.e)); if (q.s > 0) out.lerp(cBone, q.s * 0.7); if (q.n > 0) out.lerp(cVerd, q.n * 0.3);
        // below the highest tide: scoured black glass, ringed by old tide lines
        const wet = 1 - smooth(-13, -6, h + 2 * n); if (wet > 0) { tmp.copy(cGlass).lerp(cSea, clamp(0.5 + n + 0.4 * m)); const ring = Math.abs(((h * 0.36 + n * 0.8) % 1 + 1) % 1 - 0.5) * 2; tmp.lerp(cAsh, 0.34 * smooth(0.78, 1, ring) * smooth(0.03, 0.2, slope)); out.lerp(tmp, wet); }
        out.lerp(cRock, smooth(0.2, 0.46, slope) * (1 - wet * 0.6)); const r = roadAt(x, z); if (r.d < 3) out.lerp(cRoad, (1 - smooth(0, 3, r.d)) * (0.62 + 0.2 * m) * (wet > 0.5 ? 0.6 : 1)); out.offsetHSL(0, 0, 0.035 * m);
      },
    });
    await ctx.breathe();

    buildSea(ctx, tide); const chains = new Chains(k); await ctx.breathe();
    ctx.add(buildTrack(railIn, { rail: '#8a7f86', sleeper: '#2f2830', bed: '#5a4f56' }), buildTrack(railOut, { rail: '#8a7f86', sleeper: '#2f2830', bed: '#5a4f56' })); await ctx.breathe();
    buildPlatform(ctx as never, railIn, 'left', { color: '#8d8288', edge: '#6fb3a0' });

    // ---- sky
    ctx.env.set({
      zenith: '#3a3a62', horizon: '#e2a48a', ground: '#4a3b48', sunAzimuth: 277, sunElevation: 14.4, sunColor: '#ffd0a0', sunIntensity: 3.1, sunSize: 3.4, sunGlow: 0.5, ambient: 1.05, skyLight: '#a79cd0', groundLight: '#6d4a4a',
      fog: 0.00115, fogFalloff: 0.012, fogBase: -40, clouds: 0.42, cloudColor: '#f0b9a0', cloudShade: '#6a5478', cloudScale: 0.8, cloudSpeed: 0.7, windX: 3, windZ: -1, rim: 0.5, exposure: 1.02, contrast: 1.06, saturation: 0.94, tint: '#fff4ec', shadowTint: '#5f5a90', bloom: 0.55, vignette: 0.38,
    });

    // ---- windlasses (every region dresses its own; the handle is here so the mechanic is one thing)
    for (const id of Object.keys(MOORINGS) as MooringId[]) ctx.interact({ at: [MOORINGS[id].winch[0], MOORINGS[id].winch[1] + 1.2, MOORINGS[id].winch[2]], radius: 3.4, label: 'Haul the moon here', enabled: () => tide.at !== id && !tide.moving && !tide.slackGoal, use: () => tide.haul(id) });

    const parts: Record<string, TourStop[]> = {}; for (const [n, f] of Object.entries({ halt: buildHalt, glasswood: buildGlasswood, spindle: buildSpindle, moon: buildMoon, pourhouse: buildPourhouse, ashbed: buildAshbed, gullet: buildGullet, folk: buildFolk })) { parts[n] = (await f(k)).tour ?? []; await ctx.breathe(); }

    const tour: TourStop[] = [
      { name: 'halt', at: [-8, 1.3, 40], look: [-190, 60, -60] }, { name: 'windlass', at: g(-28, -30), look: [-380, 100, -200] },
      { name: 'glasswood', at: g(-150, -62), look: [-380, 40, -60], path: [g(-30, -52), g(-46, -40), g(-58, -8), g(-64, 26), g(-76, 40), g(-86, 14), g(-92, -22), g(-104, -52)] },
      { name: 'spindle foot', at: g(-346, -60), look: [-380, 120, -60], path: [g(-210, -50), g(-270, -66), g(-318, -62)] },
      ...parts.glasswood, ...parts.spindle, ...parts.moon, ...parts.pourhouse, ...parts.ashbed, ...parts.gullet,
      { name: 'pourhouse', at: g(-326, -360), look: [-380, 60, -440], via: 'jump' }, { name: 'ashbed', at: g(-412, 268), look: [-380, 60, 0], via: 'jump' }, { name: 'gullet', at: g(-640, 90), look: [PIT.x, -60, PIT.z], via: 'jump' },
    ];
    return {
      track: { arrival: ARRIVAL, departure: DEPARTURE, platform: 'left' as const }, tour, dev: { tide, k },
      update(dt, t) {
        tide.update(dt, t); chains.update(); for (const f of ticks) f(dt, t);
        // the moon in front of the sun
        v.copy(tide.moon).sub(ctx.focus); const d = v.length(), sun = ctx.env.sunDir, a = Math.acos(clamp(v.dot(sun) / d, -1, 1)), R = Math.asin(Math.min(1, MOON_R / d)); tide.eclipse = 1 - smooth(R - 0.035, R + 0.03, a); dark = Math.max(tide.eclipse, tide.slack);
        void BORE_AT; void C; void railAt;
      },
    };
  },
});
