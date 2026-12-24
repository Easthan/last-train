/**
 * The travel system: createTravel(game) runs every ride. The parts:
 *
 *   path.ts     a rail in any direction, with a full frame at every metre
 *   route.ts    spaces chained rigidly, gate to gate, into one line
 *   ride.ts     building ahead, freeing behind, speed, gates, skipping
 *   doorway.ts  drawing the next space live through a gate
 *   gates.ts    what the gates look like;  sound.ts  what they sound like
 *   track.ts    track for the places between worlds
 *   spaces.ts   worlds and places, wrapped so the ride can run either
 */
import { Color, Matrix4 } from 'three';
import type { Light, Object3D, PerspectiveCamera, WebGLRenderer } from 'three';
import { Space } from '../core/space';
import type { Env, Grade } from '../core/env';
import type { AudioScope } from '../core/audio';
import type { WorldSpace } from '../core/space';
import { TRAIN_LENGTH, dockMatrix, placeTrain } from '../core/trainspace';
import type { Game, TrainMotion, TravelSystem, WorldMeta } from '../core/types';
import { Ride } from './ride';
import type { SpaceSource } from './ride';
import { MAX_PACE, lineSeconds, placeSpace, worldSpace } from './spaces';
import type { GameSpace, JourneyPlace } from './spaces';
import { gateCrossing, gateOpening } from './sound';
import { warm } from './stream';
import type { Medium } from '../core/types';

interface PlaceDef {
  id: string;
  title: string;
  create(ctx: PlaceContext): Promise<JourneyPlace>;
}
interface PlaceContext {
  seed: number;
  quality: 'low' | 'high';
  from: WorldMeta;
  to: WorldMeta;
  renderer: WebGLRenderer;
  breathe(): Promise<void>;
  audio: { ctx: AudioContext; out: AudioNode } | null;
}
type JourneyWorld = WorldMeta & { travel: { leaves: Medium; enters: Medium } };
interface Journeys {
  planJourney?(
    from: JourneyWorld,
    to: JourneyWorld,
    seed: number,
    seen: string[],
    /** Seconds the places should take together, at most. */
    budget?: number,
  ): { id: string; title: string; spaces: PlaceDef[] };
}
const journeys = import.meta.glob<Journeys>('../journeys/index.ts');
const places = import.meta.glob<{ default?: LoosePlace }>([
  '../journeys/places/*.ts',
  '!../journeys/places/index.ts',
  '!../journeys/places/_*.ts',
]);

interface LoosePlace {
  id: string;
  title: string;
  from: Medium[];
  to: Medium[];
  build(ctx: PlaceContext, ends: { enter: Medium; exit: Medium }): Promise<JourneyPlace>;
}
/** Used when src/journeys has no planner: one or two places, matched by medium where possible. */
function simplePlanner(all: LoosePlace[]): Journeys {
  return {
    planJourney(from, to, seed, seen) {
      const { leaves } = from.travel;
      const { enters } = to.travel;
      const order = [...all].sort(
        (a, b) => +seen.includes(a.id) - +seen.includes(b.id) || ((a.id.length * seed) % 97) - ((b.id.length * seed) % 97),
      );
      const def = (p: LoosePlace, enter: Medium, exit: Medium): PlaceDef => ({
        id: p.id,
        title: p.title,
        create: (c) => p.build(c, { enter, exit }),
      });
      const single = order.find((p) => p.from.includes(leaves) && p.to.includes(enters));
      if (single && seed % 3 === 0) return { id: single.id, title: single.title, spaces: [def(single, leaves, enters)] };
      for (const a of order.filter((p) => p.from.includes(leaves)))
        for (const b of order.filter((p) => p !== a && p.to.includes(enters))) {
          const mid = a.to.find((m) => b.from.includes(m));
          if (mid) return { id: `${a.id}+${b.id}`, title: a.title, spaces: [def(a, leaves, mid), def(b, mid, enters)] };
        }
      const a = single ?? order[0];
      return { id: a.id, title: a.title, spaces: [def(a, leaves, enters)] };
    },
  };
}

const forJourney = (m: WorldMeta): JourneyWorld => ({
  ...m,
  travel: { leaves: m.departureMedium, enters: m.arrivalMedium },
});

const DOOR_SECONDS = 1.8;
/** How a whole ride's three minutes are shared out. */
const LEAVING_SECONDS = 31;
const ARRIVING_SECONDS = 50;
const DOORS_AND_STARTING = 14;

export class Travel implements TravelSystem {
  destination: string | null = null;
  readonly ride: Ride;
  private doors = 0;
  /** The traveller has asked to leave and the doors are closing. */
  private leaving = false;
  private from: string | null = null;
  private places: string[] = [];
  private knownRide = false;
  private planner: Journeys | null = null;
  private motion: TrainMotion;
  private sound: AudioScope | null = null;
  private lastSpeed = 0;
  private strikes = 0;

  constructor(private game: Game) {
    const { train } = game;
    this.ride = new Ride(
      game.renderer,
      {
        length: TRAIN_LENGTH,
        inside: () => game.player.aboard,
        eyeBack: () => (game.player.aboard ? game.player.position.z : TRAIN_LENGTH / 2),
        place: (route, leg, nose) => {
          if (train.root.parent !== leg.scene) leg.scene.add(train.root);
          placeTrain(train.cars, route.sampler(leg), nose);
          train.root.updateMatrixWorld(true);
        },
      },
      () => game.breathe(),
      {
        cross: (a, b, kind) => this.crossed(a as GameSpace, b as GameSpace, kind),
        gateOpens: (kind) => gateOpening(this.fx.ac, this.fx.sfx, kind),
        dock: () => this.docked(),
      },
      () => game.post.target,
    );
    this.ride.withTrain = (space, run) => this.withTrain(space as GameSpace, run);
    this.motion = {
      speed: 0,
      accel: 0,
      pitch: 0,
      roll: 0,
      medium: 'land',
      env: null as never,
      docked: true,
    };
    void (async () => {
      const j = await journeys['../journeys/index.ts']?.();
      if (j?.planJourney) this.planner = j;
      else {
        const all = await Promise.all(Object.values(places).map((f) => f().catch(() => null)));
        const ok = all.map((m) => m?.default).filter((p): p is LoosePlace => !!p?.build);
        if (ok.length) this.planner = simplePlanner(ok);
      }
    })().catch((e) => console.error('[travel] journeys did not load', e));
  }

  private get fx(): AudioScope {
    return (this.sound ??= this.game.audio.scope(0.1));
  }
  get state() {
    return this.leaving ? ('departing' as const) : this.ride.phase;
  }
  private get here(): GameSpace {
    return this.ride.space as GameSpace;
  }
  get space(): Space {
    // Before the first world is in place there is nothing to be in.
    return this.ride.stages.length ? this.here.core : (undefined as never);
  }

  // ---- worlds ------------------------------------------------------------

  dockAt(w: WorldSpace): void {
    this.enterWorld(w, false);
    this.docked();
    this.doors = 1;
    this.setDoors(w);
  }
  arriveAt(w: WorldSpace): void {
    this.enterWorld(w, true);
    this.doors = 0;
    this.setDoors(w);
  }
  private enterWorld(w: WorldSpace, rolling: boolean) {
    this.leaving = false;
    this.destination = null;
    this.ride.begin(worldSpace(this.game, w), rolling);
    const { stage } = this.ride;
    this.game.train.root.removeFromParent();
    w.scene.add(this.game.train.root);
    placeTrain(this.game.train.cars, this.ride.route.sampler(stage.leg), this.ride.nose);
    w.audio.level(1, 3);
    w.startMusic();
  }

  private docked() {
    const { game } = this;
    const w = this.here.world!;
    const { save } = game;
    const { stage } = this.ride;
    placeTrain(game.train.cars, this.ride.route.sampler(stage.leg), this.ride.nose);
    game.attachDock(w, dockMatrix(stage.leg.path, stage.space.stop!, new Matrix4()));
    w.instance.onArrive?.();
    if (this.from && this.from !== w.id) {
      const k = `${this.from}>${w.id}`;
      save.data.journeys[k] = (save.data.journeys[k] ?? 0) + 1;
    }
    this.from = null;
    this.destination = null;
    save.data.world = w.id;
    save.data.visited[w.id] = (save.data.visited[w.id] ?? 0) + 1;
    save.touch();
    game.hud.caption(w.meta.name, w.meta.tagline);
    // A hidden stop comes onto the map once every other station has been visited.
    if (game.worlds.every((m) => m.hidden || save.data.visited[m.id]))
      for (const m of game.worlds) {
        if (!m.hidden || save.get('reveal:' + m.id, false)) continue;
        save.set('reveal:' + m.id, true);
        game.hud.note('You have been everywhere on the map. There is one more stop on it now.', 9);
      }
  }

  // ---- leaving -----------------------------------------------------------

  depart(id: string): void {
    const { game } = this;
    const w = this.ride.docked && !this.leaving ? this.here.world : undefined;
    const to = game.worlds.find((m) => m.id === id);
    if (!w || !to || id === w.id) return;
    this.leaving = true;
    this.destination = id;
    this.from = w.id;
    this.strikes = 0;
    const { save } = game;
    const seen = save.get<string[]>('places', []);
    const times = save.data.journeys[`${w.id}>${id}`] ?? 0;
    let defs: PlaceDef[] = [];
    try {
      // A new seed each time, so the same pair of worlds is not the same ride twice.
      const seed = Math.floor(Math.random() * 1e9);
      // Under three minutes door to door: the places get what the two worlds leave over.
      const { path, stop } = this.here;
      const away = lineSeconds(path, stop! + 60);
      const pace = Math.min(MAX_PACE, Math.max(1, away / LEAVING_SECONDS));
      this.ride.stage.leg.pace = pace;
      const budget = 165 - DOORS_AND_STARTING - away / pace - ARRIVING_SECONDS;
      const plan = this.planner?.planJourney?.(forJourney(w.meta), forJourney(to), seed, seen, budget);
      defs = plan?.spaces ?? [];
      this.places = defs.map((d) => d.id);
      const chain: SpaceSource[] = defs.map((d) => this.placeSource(d, w.meta, to, seed));
      chain.push(this.worldSource(id));
      this.ride.prepare(chain);
    } catch (e) {
      console.error('[travel] no plan for this journey', e);
      this.places = [];
      this.ride.prepare([this.worldSource(id)]);
    }
    this.knownRide = times > 0 || (defs.length > 0 && defs.every((d) => seen.includes(d.id)));
    w.playDeparture();
  }

  private worldSource(id: string): SpaceSource {
    const { game } = this;
    return {
      id,
      isWorld: true,
      create: async (breathe) => {
        // Going back where we came from: let the old copy go first.
        while (game.loaded.has(id)) {
          await new Promise((r) => setTimeout(r, 50));
          await breathe();
        }
        let w: WorldSpace;
        try {
          w = await game.loadWorld(id);
        } catch (e) {
          if (++this.strikes < 2 || !this.from) throw e;
          console.error(`[travel] ${id} would not open`, e);
          game.hud.note('The line ahead is closed. Turning back.');
          this.destination = this.from;
          return this.worldSource(this.from).create(breathe);
        }
        w.audio.level(0, 0.05);
        return worldSpace(game, w);
      },
    };
  }

  private placeSource(d: PlaceDef, from: WorldMeta, to: WorldMeta, seed: number): SpaceSource {
    const { game } = this;
    return {
      id: d.id,
      isWorld: false,
      create: async (breathe) => {
        const core = new Space(game, d.id);
        core.audio.level(0, 0.05);
        try {
          const place = await d.create({
            seed,
            quality: game.quality,
            from,
            to,
            renderer: game.renderer,
            breathe,
            audio: { ctx: core.audio.ac, out: core.audio.music },
          });
          return placeSpace(game, d.id, place, core);
        } catch (e) {
          core.dispose();
          throw e;
        }
      },
    };
  }

  /** While a space is readied, it holds copies of the train's lamps, so its shaders are the final ones. */
  private async withTrain(space: GameSpace, run: () => Promise<void>): Promise<void> {
    const { game } = this;
    const { scene } = space;
    const lamps: Object3D[] = [];
    game.train.root.traverse((o) => {
      if ((o as Light).isLight && o.visible) lamps.push(o.clone(false));
    });
    if (lamps.length) scene.add(...lamps);
    try {
      await run();
      await warm(
        game.renderer,
        scene,
        game.camera,
        () => game.breathe(),
        game.post.target,
        () => space.core.disposed,
        game.train.root,
      );
    } finally {
      scene.remove(...lamps);
    }
  }

  /**
   * The look of the final picture (exposure, contrast, tint). It belongs to the space the
   * eye is in, and eases over after a doorway instead of jumping.
   */
  get grade(): Grade {
    const { env } = this.space;
    const from = this.gradeFrom;
    if (!from || this.gradeMix >= 1) return env;
    const k = this.gradeMix * this.gradeMix * (3 - 2 * this.gradeMix);
    return {
      sunDir: env.sunDir,
      value: (n) => from.value(n) + (env.value(n) - from.value(n)) * k,
      color: (n, out = new Color()) => from.color(n, out).lerp(env.color(n), k),
    };
  }
  private gradeFrom: Env | null = null;
  private gradeMix = 1;

  // ---- on the way --------------------------------------------------------

  private crossed(a: GameSpace, b: GameSpace, kind: Parameters<typeof gateCrossing>[2]) {
    const { save } = this.game;
    this.gradeFrom = a.core.env;
    this.gradeMix = 0;
    a.core.audio.level(0, 1.6);
    b.core.audio.level(1, 1.6);
    b.world?.startMusic();
    gateCrossing(this.fx.ac, this.fx.sfx, kind, this.ride.speed);
    if (!a.isWorld) {
      const seen = save.get<string[]>('places', []);
      if (!seen.includes(a.id)) save.set('places', [...seen, a.id]);
    }
  }

  get canSkip(): boolean {
    if (this.leaving || !this.knownRide || !this.ride.canSkipNow) return false;
    return !(this.destination === this.from);
  }
  skip(): void {
    if (this.canSkip && this.ride.skip()) this.game.hud.note('A gate is opening on the line ahead.');
  }

  private setDoors(w: WorldSpace) {
    this.game.train.setDoors(w.instance.track.platform, this.doors);
  }

  update(dt: number): void {
    const { game, ride } = this;
    if (!ride.stages.length) return;
    const w = this.here.world;
    if (w && ride.docked) {
      if (!this.leaving) {
        if (this.doors < 1) {
          this.doors = Math.min(1, this.doors + dt / 1.6);
          this.setDoors(w);
        }
      } else {
        this.doors = Math.max(0, this.doors - dt / DOOR_SECONDS);
        this.setDoors(w);
        if (this.doors === 0) {
          this.leaving = false;
          if (game.insideDocked) {
            game.detachDock(w);
            w.instance.onDepart?.();
            ride.depart();
          } else {
            // They stepped off at the last moment.
            ride.abandon();
            this.destination = this.from = null;
          }
        }
      }
    }
    this.gradeMix = Math.min(1, this.gradeMix + dt / 1.8);
    if (this.gradeMix === 1) this.gradeFrom = null;
    ride.update(dt, game.camera, game.focus);
    game.save.data.km += (ride.speed * dt) / 1000;
    this.moveTrain(dt);
  }

  private moveTrain(dt: number) {
    const { ride, motion } = this;
    const here = this.here;
    const mid = this.game.train.cars[2] ?? this.game.train.cars[0];
    const e = mid.matrix.elements;
    motion.speed = ride.speed;
    motion.accel = dt > 0 ? (ride.speed - this.lastSpeed) / dt : 0;
    this.lastSpeed = ride.speed;
    motion.pitch = Math.asin(Math.max(-1, Math.min(1, -e[9])));
    motion.roll = Math.atan2(e[1], e[5]);
    motion.medium = here.medium(ride.localNose);
    motion.env = here.core.env;
    motion.docked = ride.docked && !this.leaving;
    this.game.train.update(dt, motion);
  }

  render(_renderer: WebGLRenderer, camera: PerspectiveCamera): void {
    this.ride.render(camera);
  }
}

export function createTravel(game: Game): Travel {
  return new Travel(game);
}
