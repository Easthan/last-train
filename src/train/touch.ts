/** Things a hand can do aboard: ring, whistle, play, dim, pour, sit by the star. */
import { Vector3 } from 'three';
import { carZ, damp } from '../core';
import type { Game } from '../core/types';
import type { Interactable } from '../core/space';
import type { P3 } from './layout';
import type { TrainSound } from './sound';
import type { Comforts } from './seats';
export function touchables(game: Game, s: TrainSound, c: Comforts) {
  let dim = 1, dimNow = 1, heat = 0, chord = 0; const list: Interactable[] = [], on = (car: number, p: P3, radius: number, label: string | (() => string), use: () => void) => { list.push({ at: new Vector3(p[0], p[1], p[2] + carZ(car)), radius, label, use, remove() {} }); };
  on(0, [0, 2.2, -9.35], 1.5, 'Ring the bell', () => s.bell()); on(0, [0.55, 0.95, -9.55], 1.1, 'Sound the whistle', () => s.whistle(false)); on(0, [-0.55, 0.95, -9.55], 1.1, 'Sound the low whistle', () => s.whistle(true));
  on(0, [0.62, 1.25, 4.1], 1.7, 'Warm your hands at the star', () => { heat = 1; s.hiss(); });
  on(1, [1.0, 0.8, 6.0], 1.5, 'Play the piano', () => s.piano()); on(1, [-1.35, 1.3, -1.25], 1.2, () => (dim > 0.5 ? 'Dim the lamps' : 'Turn up the lamps'), () => { dim = dim > 0.5 ? 0.12 : 1; s.tick(); });
  on(2, [0.6, 1.3, 4.0 - 0.9], 1.3, 'Draw a cup of tea', () => { s.hiss(); c.pour(); game.hud.note(['Smoke, orange peel, and something from the last station.', 'It is exactly as hot as you hoped.', 'The cup hums faintly on its saucer.', 'Mint today. The Garden must be doing well.'][chord++ % 4]); }); on(2, [0.55, 1.1, 6.35], 1.2, 'Ring for service', () => { s.bell(); }); on(2, [1.25, 1.4, 5.3], 1.6, 'Run a finger along the glasses', () => s.glass());
  // The Sleeper: three rooms, three sleepers who are elsewhere.
  let k1 = 0, k2 = 0, k3 = 0, w = 0;
  on(3, [0.0, 1.5, -5.9], 1.3, 'Study the map on the wall', () => game.hud.note(['Three red pins, and a line that joins them the long way round.', 'Someone has pencilled: the track moves. Measure again.', 'One pin has been taken out. The hole is very small and very neat.'][k1++ % 3], 6));
  on(3, [0.05, 0.8, -2.3], 1.3, 'Open a book', () => { s.tick(700, 0.12); game.hud.note(['“...and the stations were not places the train went to, but things it remembered.”', '“A window is a door for people who are staying in.”', '“Chapter nine: how to fold a map so that two seas touch.”', 'Only the margins are written in. The page is about bread.'][k2++ % 4], 7); });
  on(3, [1.1, 0.75, 1.86], 1.4, 'Straighten the bear', () => { s.tick(300, 0.08); game.hud.note(['He was facing the wall. Now he can see out.', 'He has a ticket in his paw. It says: child, one way.', 'He seems to have been waiting for you to do that.'][k3++ % 3], 6); });
  on(4, [1.2, 0.55, -7.9], 1.5, 'Look at the flowers', () => game.hud.note(c.names.length ? `One for each stop, in its own colours: ${c.names.join(', ')}.` : 'Six empty pots, and a note: one for each place you stand.', 7));
  on(4, [-1.1, 0.3, 1.78], 1.3, 'Water the garden', () => { s.pour(); game.hud.note(['The fern unrolls a little, as if it had been listening.', 'The oranges smell of a country nobody aboard can name.', 'The can never seems to empty.'][w++ % 3]); });
  on(4, [0.98, 0.8, 3.6], 1.3, 'Trail your fingers in the water', () => s.pour());
  return { list, lamps(dt: number) { dimNow = damp(dimNow, dim, 2.5, dt); return dimNow; }, heart(dt: number) { heat = damp(heat, 0, 0.5, dt); return heat; } };
}
