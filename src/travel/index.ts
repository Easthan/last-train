/** First working ride between two worlds. The travel team replaces this with the real journeys. */
import { Matrix4, type PerspectiveCamera, type WebGLRenderer } from 'three';
import type { Game, TravelSystem } from '../core/types';
import type { WorldSpace } from '../core/space';
import { dockMatrix, placeTrain, worldLine } from '../core/trainspace';
import { clamp } from '../core/rng';
export function createTravel(game: Game): TravelSystem {
  let state: TravelSystem['state'] = 'docked', here!: WorldSpace, line!: ReturnType<typeof worldLine>, s = 0, v = 0, dest: string | null = null, next: WorldSpace | null = null, door = 0, shut = 0;
  const enter = (w: WorldSpace) => { here = w; line = worldLine(w.arrival, w.departure); w.scene.add(game.train.root); w.audio.level(1, 3); w.startMusic(); };
  const dock = () => { state = 'docked'; v = 0; s = line.stop; placeTrain(game.train.cars, line, s); game.attachDock(here, dockMatrix(line, s, new Matrix4())); here.instance.onArrive?.(); game.save.data.world = here.id; game.save.data.visited[here.id] = (game.save.data.visited[here.id] ?? 0) + 1; game.save.touch(); game.hud.caption(here.meta.name, here.meta.tagline); };
  return {
    get state() { return state; }, get space() { return here; }, get destination() { return dest; },
    dockAt(w) { enter(w); dock(); door = 1; game.train.setDoors(w.instance.track.platform, 1); }, arriveAt(w) { enter(w); state = 'arriving'; s = 0; v = line.speed(0); door = 0; },
    depart(id) { if (state !== 'docked') return; state = 'departing'; dest = id; next = null; shut = 1; here.playDeparture(); game.loadWorld(id).then((w) => { next = w; }, (e) => { console.error(e); game.hud.note('The line ahead is closed. Turning back.'); void game.loadWorld(here.id).then((w) => { next = w; }); }); },
    get canSkip() { return state !== 'docked' && shut <= 0 && !!(state === 'arriving' || next) && !!game.save.data.visited[dest ?? here.id]; },
    skip() { if (state === 'arriving') s = Math.max(s, line.stop - 60); else if (next) s = line.length; },
    update(dt) {
      const side = here.instance.track.platform; if (state === 'docked') { door = Math.min(1, door + dt / 1.6); game.train.setDoors(side, door); }
      else if (shut > 0) { shut -= dt / 1.8; door = Math.max(0, shut); game.train.setDoors(side, door); if (shut <= 0) { if (!game.insideDocked) { shut = 0; state = 'docked'; dest = null; } else { game.detachDock(here); here.instance.onDepart?.(); } } }
      else { const left = line.stop - s, want = state === 'arriving' ? Math.min(line.speed(s), Math.sqrt(Math.max(0.02, 2 * 1.5 * left))) : line.speed(Math.min(s, line.length)); v += clamp(want - v, -4 * dt, 2.2 * dt); s += v * dt; game.save.data.km += (v * dt) / 1000; if (state === 'arriving' && left < 0.06) dock(); else if (state === 'departing' && s >= line.length && next) { const old = here; const n = next; enter(n); if (old !== n) game.unloadWorld(old); next = null; dest = null; state = 'arriving'; s = 0; } }
      placeTrain(game.train.cars, line, s); game.train.update(dt, { speed: v, accel: 0, pitch: 0, roll: 0, medium: here.meta.arrivalMedium, env: here.env, docked: state === 'docked' }); for (const w of game.loaded.values()) if (w === here) w.update(dt, game.focus);
    },
    render(_r: WebGLRenderer, camera: PerspectiveCamera) { game.renderSpace(here, camera); },
  };
}
