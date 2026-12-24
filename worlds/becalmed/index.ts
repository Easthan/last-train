/** The Becalmed. See CONCEPT.md for what it is and DECISIONS.md for why. */
import { MathUtils } from 'three';
import { buildPlatform, buildTrack, damp, defineWorld, type EnvPreset, type TourStop } from '../../src/core';
import { buildBreaker } from './breaker';
import { buildCrown } from './crown';
import { makeMats } from './glass';
import { ARRIVAL, CROWN, DEPARTURE, inn, out, surface } from './layout';
import { buildLife } from './life';
import { buildMech } from './mech';
import type { Kit, Part } from './parts';
import { buildRaft } from './raft';
import { buildScore } from './score';
import { buildShips } from './ships';
import { buildGrounds } from './skin';
import { newState } from './state';
import { buildWick } from './wick';

/** The stopped sun goes down one step with every ship set free. */
const HOURS: Partial<EnvPreset>[] = [
  { zenith: '#5d93a6', horizon: '#ffd9a4', ground: '#0c3a3b', sunAzimuth: 58, sunElevation: 21, sunColor: '#ffdca0', sunIntensity: 3.6, sunGlow: 0.55, sunSize: 3, ambient: 1.05, skyLight: '#cfe6df', groundLight: '#3f8074', clouds: 0.42, cloudColor: '#fff1d8', cloudShade: '#a9a79c', stars: 0, aurora: 0, exposure: 1, tint: '#fff6ea', shadowTint: '#5c8a8c', bloom: 0.55 },
  { zenith: '#5a7fa0', horizon: '#ffc07c', sunAzimuth: 52, sunElevation: 14, sunColor: '#ffc27a', sunIntensity: 3.6, sunGlow: 0.65, cloudColor: '#ffe2b8', cloudShade: '#a48d8a' },
  { zenith: '#47628f', horizon: '#ff9a5e', sunAzimuth: 46, sunElevation: 7, sunColor: '#ff9a55', sunIntensity: 3.5, sunGlow: 0.8, cloudColor: '#ffc08c', cloudShade: '#8a6a80', stars: 0.05 },
  { zenith: '#2b3a72', horizon: '#e8788a', sunAzimuth: 40, sunElevation: 1.2, sunColor: '#ff6a48', sunIntensity: 2.6, sunGlow: 0.9, ambient: 1.05, skyLight: '#9fa9da', cloudColor: '#ff9a92', cloudShade: '#4e4672', stars: 0.4, tint: '#fff0ea', shadowTint: '#5a6496' },
  { zenith: '#152050', horizon: '#6a5aa0', sunAzimuth: 36, sunElevation: -5, sunColor: '#c85a78', sunIntensity: 1.2, sunGlow: 0.6, ambient: 1.0, skyLight: '#8796d8', groundLight: '#2c5f6a', cloudColor: '#6f62a0', cloudShade: '#2a2c58', clouds: 0.3, stars: 1, aurora: 0.12, auroraColor: '#58e8b8', tint: '#f4f2ff', bloom: 0.75 },
  // The star is up: it is the light now, straight over the Crown.
  { zenith: '#101c48', horizon: '#4f7f98', sunAzimuth: 352, sunElevation: 24, sunColor: '#ffc48a', sunIntensity: 2.7, sunGlow: 0.5, sunSize: 0, ambient: 0.95, skyLight: '#86aee0', groundLight: '#2f7a78', cloudColor: '#6f86b0', cloudShade: '#25305c', clouds: 0.22, stars: 1.2, aurora: 0.85, auroraColor: '#63f0c0', tint: '#ffffff', bloom: 0.8 },
];
const BELOW: Partial<EnvPreset> = { zenith: '#4fae98', horizon: '#1b6660', ground: '#0a2c30', fog: 0.0052, fogFalloff: 0.0001, sunElevation: 74, sunColor: '#c9f5d2', sunIntensity: 1.7, sunGlow: 0.12, sunSize: 0, ambient: 1.25, skyLight: '#7fd0bc', groundLight: '#2d5a50', clouds: 0, stars: 0, aurora: 0, rim: 0.25, tint: '#f0fff6', shadowTint: '#2f7a78', saturation: 0.95 };

export default defineWorld({
  async create(ctx) {
    const st = newState(), mats = await makeMats(ctx), parts: Record<string, Part> = {}, kit: Kit = { ctx, mats, state: st, parts };
    ctx.env.set({ ...HOURS[0], fog: 0.00085, fogFalloff: 0.01, fogBase: 0, windX: 3, windZ: -1.4, saturation: 0.95, contrast: 1.04, vignette: 0.35, cloudScale: 0.8 });
    const deep = ctx.env.zone([0, 0, 0], 1e6, 1, BELOW); deep.strength = 0;
    buildGrounds(ctx, mats, st); await ctx.breathe();
    ctx.add(buildTrack(inn, { rail: '#c8a468', sleeper: '#5b4a3c', bed: null }), buildTrack(out, { rail: '#c8a468', sleeper: '#5b4a3c', bed: null })); await ctx.breathe();
    buildPlatform(ctx as never, inn, 'left', { color: '#8d7860', tag: 'wood' });
    for (const [n, f] of [['ships', buildShips], ['raft', buildRaft], ['breaker', buildBreaker], ['crown', buildCrown], ['wick', buildWick], ['mech', buildMech], ['life', buildLife]] as const) { parts[n] = await f(kit); await ctx.breathe(); }
    ctx.player.killY = -140;
    let hour = -1;
    const music = buildScore(kit), g = (x: number, z: number): [number, number, number] => [x, surface(x, z) + 0.2, z];
    const tour: TourStop[] = [
      { name: 'platform', at: [-5, 1.3, 30], look: [CROWN.x, 60, CROWN.z] }, { name: 'swell', at: g(-34, -60), look: [CROWN.x, 50, CROWN.z] }, { name: 'swell east', at: g(70, -40), look: [250, 50, -110] },
      { name: 'crown edge', at: g(-40, -290), look: [CROWN.x, 50, CROWN.z] }, { name: 'breaker foot', at: g(40, 280), look: [70, 30, 380] }, { name: 'under', at: [-60, -60, -100], look: [-60, -40, -300], via: 'jump' },
      ...Object.values(parts).flatMap((p) => p.tour ?? []),
    ];
    return {
      track: { arrival: ARRIVAL, departure: DEPARTURE, platform: 'left' }, tour, music,
      update(dt, t) {
        const cam = ctx.camera.position, sy = surface(cam.x, cam.z), want = cam.y < sy - 1.2 ? 1 : 0;
        st.under = Math.abs(st.under - want) < 0.01 ? want : damp(st.under, want, 7, dt); deep.strength = st.under;
        const u = mats.u; u.bcUnder.value = want; u.bcLight.value = MathUtils.lerp(1, 0.38, Math.min(1, st.dusk * 1.2)) + st.star * 0.55; u.bcStar.value.set(st.starAt.x, st.starAt.y, st.starAt.z, 0.35 + st.star * 1.6);
        st.pools.forEach((p, i) => u.bcPools.value[i]?.set(p.p.x, p.p.y, p.p.z, p.r));
        const h = st.star > 0.5 ? 5 : st.freed; if (h !== hour) { if (hour < 0) ctx.env.set(HOURS[h]); else ctx.env.to(HOURS[h], 14); hour = h; }
        st.dusk = damp(st.dusk, h >= 5 ? 1 : h / 4, 0.3, dt);
        for (const p of Object.values(parts)) p.update?.(dt, t);
      },
    };
  },
});
