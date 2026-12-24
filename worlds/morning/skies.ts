/** The sky each lamp pours out when nobody has brought it a better one. One for each lamp, in the order of LAMPS. */
import type { EnvPreset } from '../../src/core';
export const SKIES: Partial<EnvPreset>[] = [
  { zenith: '#2b4f9c', horizon: '#e9a25c' }, // guard: lamplight, late blue hour
  { zenith: '#5a2f63', horizon: '#ee7f78' }, // knitter: wool red, dusk
  { zenith: '#2f79a6', horizon: '#ffd77e' }, // child: paper-kite noon
  { zenith: '#1f5a5c', horizon: '#a9d9b0' }, // cartographer: green ink
  { zenith: '#0f4f8a', horizon: '#6fdcd8' }, // diver: light seen from under water
  { zenith: '#35307e', horizon: '#c79ae0' }, // cellist: violet, first stars
];
/** The colour of each lamp's glass. */
export const LAMP_COLORS = ['#ffa24a', '#ff6a62', '#ffd75e', '#7fe39a', '#4fd6e8', '#b08cff'];
