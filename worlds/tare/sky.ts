/** Light that belongs to height: morning at the crowns, gold at the station, dusk below, night in the depths. */
import { type EnvPreset, type EnvZone, smooth, type WorldContext } from '../../src/core';
export const GOLD: Partial<EnvPreset> = {
  zenith: '#2f8794', horizon: '#efd3a0', ground: '#6f9a9a', sunAzimuth: 305, sunElevation: 17, sunColor: '#ffcf8c', sunIntensity: 4.1, sunSize: 2.6, sunGlow: 0.5,
  ambient: 1.3, skyLight: '#b4d4e2', groundLight: '#a8876a', fog: 0.00105, fogFalloff: 0.0018, fogBase: 0, fogMax: 0.97, clouds: 0.42, cloudColor: '#fff3da', cloudShade: '#8fb3b1', cloudScale: 1.3, cloudSpeed: 1.4,
  stars: 0, aurora: 0, rain: 0, snow: 0, windX: 3, windZ: 1, rim: 0.55, exposure: 1.02, contrast: 1.06, saturation: 0.9, tint: '#fffaf0', shadowTint: '#6f8f98', bloom: 0.6, vignette: 0.38,
};
const MORNING: Partial<EnvPreset> = { zenith: '#3f86c0', horizon: '#f7d9bd', ground: '#e9d8c6', sunElevation: 27, sunColor: '#fff0cf', sunIntensity: 3.6, ambient: 1.5, skyLight: '#cfe6f5', groundLight: '#d8c0a6', fog: 0.00065, clouds: 0.36, tint: '#fffdf8', shadowTint: '#8a93b4' };
const DUSK: Partial<EnvPreset> = { zenith: '#23406f', horizon: '#c98572', ground: '#4a4668', sunElevation: 4, sunColor: '#ff9a62', sunIntensity: 2.0, sunGlow: 0.6, ambient: 1.05, skyLight: '#93a2d0', groundLight: '#7a5a64', fog: 0.0024, cloudColor: '#f2a688', cloudShade: '#4c5580', stars: 0.35, tint: '#fff2ec', shadowTint: '#5f6796', bloom: 0.8 };
const NIGHT: Partial<EnvPreset> = { zenith: '#10194a', horizon: '#3a4f8a', ground: '#152449', sunElevation: -3, sunColor: '#7f8fd8', sunIntensity: 0.7, sunGlow: 0.15, ambient: 0.95, skyLight: '#7088cc', groundLight: '#4a4f8a', fog: 0.0019, clouds: 0.15, stars: 1, tint: '#eef2ff', shadowTint: '#46508c', bloom: 1.0 };
const WHITE: Partial<EnvPreset> = { zenith: '#8fa9b4', horizon: '#8fa9b4', ground: '#8fa9b4', fog: 0.35, fogFalloff: 0.00001, fogMax: 1, clouds: 0, stars: 0, sunSize: 0, sunGlow: 0 };
export class Sky {
  private z: EnvZone[];
  constructor(private ctx: WorldContext) { ctx.env.set(GOLD); this.z = [MORNING, DUSK, NIGHT, WHITE].map((p) => { const z = ctx.env.zone([0, 0, 0], 1e7, 1, p); z.strength = 0; return z; }); }
  /** 0..1: cloud closing round a falling player. */
  mist = 0;
  update() {
    const y = this.ctx.focus.y, P = this.ctx.player, foot = !P.aboard && Math.abs(P.position.y - y) < 4; this.z[0].strength = smooth(12, 105, y); this.z[1].strength = smooth(-4, -46, y) ; this.z[2].strength = smooth(-58, -125, y); this.z[3].strength = foot ? Math.max(smooth(-178, -228, y), smooth(262, 312, y), this.mist) : 0;
  }
}
