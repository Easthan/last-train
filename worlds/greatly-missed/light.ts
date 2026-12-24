/** Every room keeps the hour it was last left in. */
import type { EnvPreset } from '../../src/core';
import type { House } from './kit';

/** The parlour: late winter sun, four in the afternoon, low through one tall window. */
export const PARLOUR_LIGHT: Partial<EnvPreset> = {
  zenith: '#6f7f6c', horizon: '#e3c08c', ground: '#5b3f28', sunAzimuth: 198, sunElevation: 29, sunColor: '#ffcf8a', sunIntensity: 3.6, sunSize: 0, sunGlow: 0.22,
  ambient: 1.15, skyLight: '#cdd0bd', groundLight: '#7d5836', fog: 0.0011, fogFalloff: 0.002, fogBase: 0, fogMax: 0.86, clouds: 0, stars: 0, rain: 0, snow: 0, windX: 0.6, windZ: 0.2, rim: 0.42,
  exposure: 1, contrast: 1.06, saturation: 0.84, tint: '#fff6e8', shadowTint: '#6f8588', bloom: 0.6, vignette: 0.42,
};
const KITCHEN: Partial<EnvPreset> = { zenith: '#7fa3a4', horizon: '#cfe0d2', ground: '#56665f', sunAzimuth: 168, sunElevation: 24, sunColor: '#d9f0ea', sunIntensity: 2.6, ambient: 1.35, skyLight: '#bcd8d6', groundLight: '#6e7f70', fog: 0.0013, tint: '#eefaf4', shadowTint: '#4a6a78', saturation: 0.9, bloom: 0.45 };
const HALL: Partial<EnvPreset> = { zenith: '#5f6088', horizon: '#b3a4bd', ground: '#3a2f3c', sunAzimuth: 182, sunElevation: 38, sunColor: '#d3b6e8', sunIntensity: 1.7, ambient: 1.25, skyLight: '#a79bd0', groundLight: '#5a4650', fog: 0.0021, tint: '#f3ecff', shadowTint: '#74749a', saturation: 0.72, rain: 0.45, windX: 0.3, windZ: 0, bloom: 0.7 };
const UNDER: Partial<EnvPreset> = { zenith: '#1c2440', horizon: '#33405e', ground: '#171310', sunElevation: 62, sunAzimuth: 160, sunColor: '#ffd08a', sunIntensity: 0.5, ambient: 0.85, skyLight: '#6b7cab', groundLight: '#5a3c24', fog: 0.0055, fogMax: 0.95, tint: '#f4f0ff', shadowTint: '#2c3a66', bloom: 0.95, vignette: 0.5, exposure: 1.05 };
const DUSK: Partial<EnvPreset> = { zenith: '#1b2a52', horizon: '#8a86b0', ground: '#6b7796', sunAzimuth: 250, sunElevation: 5, sunColor: '#ffb59a', sunIntensity: 1.3, sunSize: 2.2, sunGlow: 0.5, ambient: 1.2, skyLight: '#8fa3d8', groundLight: '#7d86a8', fog: 0.0013, fogMax: 1, fogFalloff: 0.004, clouds: 0.35, cloudColor: '#c9a6b4', cloudShade: '#5a628c', stars: 0.8, snow: 0.55, windX: 1.5, windZ: 0.8, tint: '#eef2ff', shadowTint: '#3c4a86', bloom: 0.75 };

export function buildLight(H: House) {
  const { env } = H.ctx; env.set(PARLOUR_LIGHT); env.shadowRange = H.low ? 70 : 120;
  env.zone([560, 60, 170], 265, 60, KITCHEN);
  env.zone([-420, 60, 300], 215, 50, HALL); env.zone([-450, 60, 60], 175, 55, HALL); env.zone([-450, 60, -190], 175, 60, HALL);
  env.zone([-300, -190, 110], 268, 26, UNDER);
  env.zone([-300, 160, 1160], 720, 60, DUSK); env.zone([0, 900, -500], 660, 120, DUSK);
}
