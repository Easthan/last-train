/** Things a hand can do aboard: ring, whistle, play, dim, pour, sit by the star. */
import { Vector3 } from 'three';
import { carZ, damp } from '../core';
import type { Game } from '../core/types';
import type { Interactable } from '../core/space';
import type { P3 } from './layout';
import type { TrainSound } from './sound';
export function touchables(game: Game, s: TrainSound) {
  let dim = 1, dimNow = 1, heat = 0, chord = 0; const list: Interactable[] = [], on = (car: number, p: P3, radius: number, label: string | (() => string), use: () => void) => { list.push({ at: new Vector3(p[0], p[1], p[2] + carZ(car)), radius, label, use, remove() {} }); };
  on(0, [0, 2.2, -9.35], 1.5, 'Ring the bell', () => s.bell()); on(0, [0.55, 0.95, -9.55], 1.1, 'Sound the whistle', () => s.whistle(false)); on(0, [-0.55, 0.95, -9.55], 1.1, 'Sound the low whistle', () => s.whistle(true));
  on(0, [0.62, 1.25, 4.1], 1.7, 'Warm your hands at the star', () => { heat = 1; s.hiss(); });
  on(1, [1.0, 0.8, 6.0], 1.5, 'Play the piano', () => s.piano()); on(1, [-1.35, 1.3, -1.25], 1.2, () => (dim > 0.5 ? 'Dim the lamps' : 'Turn up the lamps'), () => { dim = dim > 0.5 ? 0.12 : 1; s.tick(); });
  on(2, [0.6, 1.3, 4.0 - 0.9], 1.3, 'Draw a cup of tea', () => { s.hiss(); game.hud.note(['Smoke, orange peel, and something from the last station.', 'It is exactly as hot as you hoped.', 'The cup hums faintly on its saucer.', 'Mint today. The Garden must be doing well.'][chord++ % 4]); }); on(2, [0.55, 1.1, 6.35], 1.2, 'Ring for service', () => { s.bell(); }); on(2, [1.25, 1.4, 5.3], 1.6, 'Run a finger along the glasses', () => s.glass());
  return { list, lamps(dt: number) { dimNow = damp(dimNow, dim, 2.5, dt); return dimNow; }, heart(dt: number) { heat = damp(heat, 0, 0.5, dt); return heat; } };
}
