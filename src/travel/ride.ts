/**
 * Ride: one trip from a docked world to another, with the train as the only
 * thing that is always there.
 *
 * The ride is a Route of legs. Spaces ahead are built in slices and warmed on
 * the GPU while the current one plays; spaces behind are freed once the last
 * carriage is through and the doorway has closed. If something ahead is late the
 * train holds in a repeating stretch, or eases off, and its gate stays shut.
 */
import { Color, Matrix4, Vector3 } from 'three';
import type { Material, Mesh, ShaderMaterial, PerspectiveCamera, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { Doorway } from './doorway';
import { DoorwayRenderer } from './doorway';
import { Gate, TRAIN_CENTER_Y } from './gates';
import type { GateStyle } from './gates';
import type { PathLike } from './path';
import { Route } from './route';
import type { Leg } from './route';
import { warm } from './stream';
import { Track } from './track';
import type { TrackStyle } from './track';

/** A space as the ride sees it. Worlds and in-between places are both wrapped in this. */
export interface RideSpace {
  id: string;
  isWorld: boolean;
  scene: Scene;
  path: PathLike;
  /** Worlds: metres along `path` where the nose stops. */
  stop?: number;
  gate?: GateStyle;
  trackStyle?: TrackStyle | false;
  /** Holding stretch in metres along `path`. */
  loop?: [number, number];
  /** Game time passing. `focus` is where the player is, or the doorway if they are beyond it. */
  /** Multiplies the line's own speeds, to keep the whole ride to a good length. */
  pace?: number;
  tick?(dt: number, focus: Vector3): void;
  /** Just before drawing. nose is in metres along this space's path and may lie outside of it. */
  update?(dt: number, nose: number, speed: number, camera: PerspectiveCamera, seconds: number): void;
  /**
   * Draw into the bound target without clearing. 'world' leaves the train out,
   * 'train' draws only the train; both keep every light.
   */
  draw(camera: PerspectiveCamera, shadows: boolean, part?: 'world' | 'train'): void;
  /** Something of this space may cut through the carriages just now: a water surface, say. */
  pierces?(eye: Vector3): boolean;
  /** Ground beside the line there, in metres above the rail (so negative), if there is any. */
  floorAt?(s: number): number | undefined;
  /** Make ready whatever streams in around a point on the line, before it is seen. */
  settle?(at: Vector3): Promise<void>;
  free(): Promise<void> | void;
}

export interface SpaceSource {
  id: string;
  isWorld: boolean;
  create(breathe: () => Promise<void>): Promise<RideSpace>;
}

export interface TrainLike {
  /** Distance from the nose to the tail. */
  length: number;
  /** Put every carriage into `leg`'s scene, nose at route distance `nose`. */
  place(route: Route, leg: Leg, nose: number): void;
  /** Is the eye inside the carriages? */
  inside(): boolean;
  /** How far behind the nose the eye is, in metres. */
  eyeBack(): number;
}

export type RidePhase = 'docked' | 'departing' | 'between' | 'arriving';

export interface RideEvents {
  phase?(p: RidePhase): void;
  /** The eye went through a doorway. */
  cross?(from: RideSpace, to: RideSpace, kind: GateStyle['kind']): void;
  gateOpens?(kind: GateStyle['kind'], distance: number): void;
  dock?(space: RideSpace): void;
  error?(id: string, e: unknown): void;
}

interface Stage {
  leg: Leg;
  space: RideSpace;
  track: Track | null;
  /** Doorway into this stage from the one before. */
  gate: Gate | null;
  seconds: number;
  closing: boolean;
}

interface Built {
  space: RideSpace;
  track: Track | null;
  gate: Gate;
}

const ACCEL = 2.2;
const BRAKE = 1.7;
const JERK = 0.9;
/** How gently the last metres before a stop are taken, m/s. */
const SOFT = 1.3;

const _eye = new Vector3();
const _p = new Vector3();

export class Ride {
  readonly route = new Route();
  readonly stages: Stage[] = [];
  nose = 0;
  speed = 0;
  accel = 0;
  time = 0;
  phase: RidePhase = 'docked';
  active = 0;
  skipping = false;
  /** Scenes drawn through doorways last frame. */
  readonly doorways = new DoorwayRenderer();
  private queue: SpaceSource[] = [];
  private building: { source: SpaceSource; cancelled: boolean } | null = null;
  private ready: Built | null = null;
  private quick: Built | null = null;
  private stopAt = Infinity;
  private freeing = 0;
  private sideCam: PerspectiveCamera | null = null;

  constructor(
    private renderer: WebGLRenderer,
    private train: TrainLike,
    private breathe: () => Promise<void>,
    private events: RideEvents = {},
    /** Buffer the game draws into, so shaders are compiled for it. */
    private target: () => WebGLRenderTarget | null = () => null,
  ) {}

  /** Put the train in a world at once: at its platform, or `rolling` in from its gate. */
  begin(space: RideSpace, rolling = false): void {
    this.reset();
    depthTestSkies(space.scene);
    this.push(space, null, null, 0);
    this.stopAt = space.stop ?? 0;
    this.nose = rolling ? Math.min(this.train.length + 5, this.stopAt) : this.stopAt;
    this.speed = rolling ? space.path.speed(this.nose) : 0;
    this.active = 0;
    this.phase = rolling ? 'arriving' : 'docked';
  }

  /** Forget everything without freeing the first world, which the owner still holds. */
  private reset() {
    this.abandon();
    for (const s of this.stages.splice(0)) s.gate?.dispose();
    this.route.legs.length = 0;
    this.accel = this.speed = 0;
    this.skipping = false;
  }

  /** Drop every space ahead of the first: the traveller got off before the doors shut. */
  abandon() {
    this.queue = [];
    if (this.building) this.building.cancelled = true;
    for (const b of [this.ready, this.quick]) if (b) this.scrap(b);
    this.ready = this.quick = null;
    if (this.stages.length > 1) {
      const cut = this.stages.splice(1);
      this.route.cutAfter(this.stages[0].leg, this.stages[0].leg.to);
      cut.forEach((s) => this.scrap(s));
    }
    if (this.stages.length) this.stopAt = this.nose;
  }
  private scrap(b: { space: RideSpace; track: Track | null; gate: Gate | null }) {
    b.gate?.dispose();
    b.track?.dispose();
    void b.space.free();
  }

  get stage(): Stage {
    return this.stages[this.active];
  }
  get space(): RideSpace {
    return this.stage.space;
  }
  get docked(): boolean {
    return this.phase === 'docked';
  }
  /** Nose in metres along the active space's path. */
  get localNose(): number {
    return this.route.local(this.stage.leg, this.nose);
  }

  /** Start building a chain of spaces to ride through; the last must be a world. */
  prepare(chain: SpaceSource[]): boolean {
    if (this.phase !== 'docked' || this.stages.length !== 1) return false;
    this.queue = [...chain];
    this.skipping = false;
    this.pump();
    return true;
  }
  /** Pull out. */
  depart(): void {
    if (this.phase !== 'docked') return;
    const last = this.stages[this.stages.length - 1];
    if (!last.space.isWorld || this.stages.length === 1) this.stopAt = Infinity;
    this.setPhase('departing');
  }

  get canSkipNow(): boolean {
    if (this.phase === 'docked' || this.skipping) return false;
    const last = this.stages[this.stages.length - 1];
    return !(last.space.isWorld && this.stages.length > 1 && this.active === this.stages.length - 1);
  }

  /**
   * Cut the ride short. A gate opens on the line just ahead, straight onto the
   * last stretch before the next station. Still no cut: the train drives through.
   */
  skip(): boolean {
    if (!this.canSkipNow) return false;
    this.skipping = true;
    // Lift everything off the line that the engine is not about to enter.
    const at = this.stages.findIndex((s) => s.leg === this.route.legAt(this.nose));
    const keep = this.route.end(this.stages[at].leg) - this.nose < 220 ? at + 1 : at;
    const cut = this.stages.splice(keep + 1);
    if (cut.length) {
      const tail = this.stages[keep].leg;
      this.route.cutAfter(tail, tail.to);
      this.stopAt = Infinity;
      for (const s of cut) {
        if (s.space.isWorld)
          this.quick = { space: s.space, track: s.track, gate: quickGate(s.space) };
        else {
          this.scrap(s);
          continue;
        }
        s.gate?.dispose();
      }
    }
    // Drop in-between places that are not on the line yet.
    this.queue = this.queue.filter((q) => q.isWorld);
    if (this.building && !this.building.source.isWorld) this.building.cancelled = true;
    if (this.ready) {
      if (this.ready.space.isWorld) this.quick = this.ready;
      else this.scrap(this.ready);
      this.ready = null;
    }
    this.pump();
    return true;
  }

  // ---- streaming -------------------------------------------------------

  /** Spaces alive: at most the one we are in, the one behind until it is gone, and one ahead. */
  private pump() {
    if (this.building || this.ready || this.quick || !this.queue.length) return;
    const ahead = this.stages.length - 1 - this.active;
    if (ahead > 1 && !this.skipping) return;
    const next = this.queue[0];
    // Two whole worlds never share memory, unless nothing lies between them.
    if (next.isWorld && !this.skipping && this.stages.length > 1) {
      if (this.freeing > 0 || this.stages.some((s) => s.space.isWorld)) return;
    }
    this.queue.shift();
    const job = { source: next, cancelled: false };
    this.building = job;
    this.build(job)
      .catch((e) => {
        console.error(`[travel] ${next.id} failed to build`, e);
        this.events.error?.(next.id, e);
        // An in-between place can be left out. A world is tried again.
        if (next.isWorld && !job.cancelled) this.queue.unshift(next);
      })
      .finally(() => {
        this.building = null;
        if (next.isWorld && this.queue[0] === next) setTimeout(() => this.pump(), 1500);
        else this.pump();
      });
  }

  private async build(job: { source: SpaceSource; cancelled: boolean }) {
    const breathe = this.breathe;
    await breathe();
    const space = await job.source.create(breathe);
    if (job.cancelled) return void space.free();
    const track = await this.layTrack(space);
    // Whatever streams must stand at the gate, not only at the station.
    await space.settle?.(space.path.point(40));
    // Warm with the train inside, for true light counts, on a frame of its own.
    await this.withTrain(space, async () => {
      this.sideCam ??= this.camera!.clone();
      await warm(
        this.renderer,
        space.scene,
        this.sideCam,
        breathe,
        this.target(),
        () => job.cancelled,
      );
    });
    const quick = this.skipping && space.isWorld;
    const gate = quick ? quickGate(space) : new Gate(space.gate ?? { kind: 'ring' });
    const before = this.stages[this.stages.length - 1].space.scene;
    if (!job.cancelled)
      for (const [side, scene] of [before, space.scene].entries()) {
        this.doorways.warm(this.renderer, scene, this.sideCam!, this.target());
        await warm(this.renderer, scene, this.sideCam!, breathe, this.target(), undefined, gate.sides[side]);
      }
    if (job.cancelled) {
      gate.dispose();
      track?.dispose();
      return void space.free();
    }
    if (this.skipping && space.isWorld) {
      await space.settle?.(space.path.point((space.stop ?? space.path.length) - 420));
      this.quick = { space, track, gate };
    }
    else this.ready = { space, track, gate };
  }

  /** Hook set by the owner: adds stand-ins for the train's lights while warming. */
  withTrain: (space: RideSpace, run: () => Promise<void>) => Promise<void> = (_s, run) => run();

  private async layTrack(space: RideSpace): Promise<Track | null> {
    depthTestSkies(space.scene);
    if (space.trackStyle === false) return null;
    const t = await Track.create(space.path, space.trackStyle ?? {}, this.breathe);
    space.scene.add(t.group);
    return t;
  }

  private push(space: RideSpace, track: Track | null, gate: Gate | null, from: number) {
    const leg = this.route.append(space.scene, space.path, from);
    leg.pace = space.pace;
    const prev = this.stages[this.stages.length - 1];
    if (prev && gate) {
      prev.leg.path.pose(prev.leg.to, gate.sides[0].matrix);
      leg.path.pose(leg.from, gate.sides[1].matrix);
      prev.leg.scene.add(gate.sides[0]);
      leg.scene.add(gate.sides[1]);
      const floor = space.floorAt?.(leg.from);
      if (floor !== undefined) gate.setSill(floor);
      gate.update(this.time, 0);
      for (const s of gate.sides) s.updateMatrixWorld(true);
    }
    this.stages.push({ leg, space, track, gate, seconds: 0, closing: false });
    if (space.isWorld && this.stages.length > 1)
      this.stopAt = leg.start + (space.stop ?? space.path.length) - from;
  }

  // ---- motion ----------------------------------------------------------

  private camera: PerspectiveCamera | null = null;

  /** The gate between the active stage and stage i. */
  private doorAt(i: number): Gate | null {
    return (i > this.active ? this.stages[i] : this.stage).gate;
  }

  /** `focus`: where the player is, in the active space. Rewritten when the eye crosses. */
  update(dt: number, camera: PerspectiveCamera, focus: Vector3): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.camera = camera;
    this.join();
    if (this.phase !== 'docked') this.drive(dt);
    this.runGates(dt);
    this.enter(focus);
    this.retire();
    const st = this.stage;
    st.seconds += dt;
    this.train.place(this.route, st.leg, this.nose);
    this.stages.forEach((s, i) => {
      const seen = i === this.active || (Math.abs(i - this.active) === 1 && (this.doorAt(i)?.open ?? 0) > 0);
      if (!seen || !s.space.tick) return;
      // Beyond a doorway the eye is nowhere sensible in that space: look after the doorway itself.
      if (i === this.active) s.space.tick(dt, focus);
      else s.space.tick(dt, s.leg.path.point(i > this.active ? s.leg.from + 40 : s.leg.to - 40, _p));
    });
    for (const s of this.stages) {
      const n = this.route.local(s.leg, this.nose);
      s.track?.update(this.time, n, n - this.train.length);
    }
  }

  /** Put a finished space on the end of the line. */
  private join() {
    if (this.quick) {
      const last = this.stages[this.stages.length - 1];
      if (last.space.isWorld && this.stages.length > 1) return;
      const end = this.route.end(last.leg);
      const lead = Math.max(150, this.speed * 4.2);
      const mark = Math.max(this.nose, last.leg.start) + lead;
      if (end > mark + 30) {
        last.leg.to = this.route.local(last.leg, mark);
        this.route.cutAfter(last.leg, last.leg.to);
      } else if (end - this.nose < 40) return;
      const { space, track, gate } = this.quick;
      this.quick = null;
      const run = Math.max(420, (this.speed * this.speed) / (2 * BRAKE) + 160);
      const from = Math.max(0, (space.stop ?? space.path.length) - run);
      this.push(space, track, gate, from);
      return;
    }
    if (!this.ready) return;
    const { space, track, gate } = this.ready;
    this.ready = null;
    this.push(space, track, gate, 0);
  }

  private drive(dt: number) {
    const last = this.stages[this.stages.length - 1];
    const near = this.route.legAt(this.nose + this.speed * 1.2);
    let want = this.route.speedAt(this.nose + this.speed * 1.2) * (near.pace ?? 1);
    if (this.phase === 'departing') {
      // Gather pace out of the station whatever the line speed says.
      const gone = this.nose - this.departFrom;
      want = Math.min(want, 5 + gone * 0.42);
    }
    let brakeTo = this.stopAt;
    if (this.stopAt === Infinity) {
      // Nothing joined on beyond the last stage yet.
      const end = this.route.end(last.leg);
      const { loop } = last.space;
      if (loop && this.stages.length === 1 && !this.quick) {
        const a = last.leg.start + loop[0] - last.leg.from;
        const b = last.leg.start + loop[1] - last.leg.from;
        if (this.nose >= b && this.nose - (b - a) - this.train.length > last.leg.start) this.nose -= b - a;
      }
      brakeTo = Math.min(brakeTo, end - 90);
      // Rather than run up to a shut gate and stand there, take the last stretch
      // ever more slowly: most of the wait passes while there is something to see.
      want = Math.min(want, Math.max(1, (brakeTo - this.nose) / 26));
    }
    const gap = Math.max(0, brakeTo - this.nose);
    // Speed that still allows stopping at the mark: firm at first, then easing to nothing.
    const curve = (g: number) => Math.sqrt(2 * BRAKE * Math.max(0, g) + SOFT * SOFT) - SOFT;
    let v = this.speed;
    if (gap < 0.012 && v < 0.2) {
      this.speed = this.accel = 0;
      if (brakeTo === this.stopAt) this.arrive();
      return;
    }
    let goal = Math.max(-BRAKE, Math.min(ACCEL, (want - v) * 0.6));
    let jerk = goal < this.accel ? 2 * JERK : JERK;
    if (v > curve(gap - v * 0.7)) {
      // Follow the curve: its own slope, plus whatever closes the difference.
      const slope = (-BRAKE * v) / (v + SOFT);
      goal = Math.min(goal, slope + (curve(gap) - v) * 1.4);
      jerk = 3.2;
    }
    this.accel += Math.max(-jerk * dt, Math.min(jerk * dt, goal - this.accel));
    v = Math.max(gap > 0.012 ? Math.min(0.02, gap) : 0, v + this.accel * dt);
    this.speed = v;
    this.nose = Math.min(brakeTo, this.nose + v * dt);
  }

  private departFrom = 0;

  private setPhase(p: RidePhase) {
    if (p === this.phase) return;
    this.phase = p;
    if (p === 'departing') this.departFrom = this.nose;
    this.events.phase?.(p);
  }

  private arrive() {
    this.nose = this.stopAt;
    this.speed = 0;
    this.accel = 0;
    const st = this.stages[this.stages.length - 1];
    this.skipping = false;
    this.setPhase('docked');
    this.events.dock?.(st.space);
  }

  // ---- gates -----------------------------------------------------------

  private runGates(dt: number) {
    for (let i = 1; i < this.stages.length; i++) {
      const s = this.stages[i];
      const g = s.gate;
      if (!g) continue;
      const at = s.leg.start;
      const ahead = at - this.nose;
      const eye = at - (this.nose - this.train.eyeBack());
      if (!s.closing) {
        const lead = Math.max(300, this.speed * 11);
        if (ahead < lead && g.open < 1) {
          if (g.open === 0) this.events.gateOpens?.(g.kind, ahead);
          // Always fully open before the nose gets there.
          const left = Math.max(0.2, (ahead - 30) / Math.max(8, this.speed));
          g.open = Math.min(1, g.open + dt * Math.max(0.3, (1 - g.open) / left));
        }
        const clear = Math.min(1, Math.max(0, 1 - (Math.abs(eye) - 60) / 260));
        const want = eye < 0 ? 0 : 1 - Math.max(clear, Math.min(1, g.open * 1.2) * 0.8);
        g.veil += (want - g.veil) * Math.min(1, dt * 2.5);
        const gone = this.nose - this.train.length - at;
        if (gone > 90 && i === 1) s.closing = true;
      } else {
        g.veil += (1.02 - g.veil) * Math.min(1, dt * 2);
        g.open = Math.max(0, g.open - dt * 0.45);
      }
      const inside = ahead < 0 && this.nose - this.train.length < at ? 1 : 0;
      g.update(
        this.time,
        Math.min(1, Math.max(0, 1 - Math.abs(eye) / 90)),
        inside * Math.min(1, Math.max(0, 1 - (Math.abs(eye) - 25) / 30)),
      );
    }
  }

  /** Which space is the eye in? */
  private enter(focus: Vector3) {
    const eye = this.nose - this.train.eyeBack();
    let a = 0;
    while (a < this.stages.length - 1 && eye >= this.route.end(this.stages[a].leg)) a++;
    if (a !== this.active) {
      const from = this.stages[this.active].space;
      focus.applyMatrix4(this.stages[this.active].leg.toRoute).applyMatrix4(this.stages[a].leg.fromRoute);
      const dir = a > this.active;
      const gate = this.stages[dir ? a : a + 1].gate;
      this.active = a;
      this.events.cross?.(from, this.space, gate?.kind ?? 'none');
      if (this.phase !== 'docked') this.setPhase(this.space.isWorld ? (a > 0 ? 'arriving' : 'departing') : 'between');
      this.pump();
    }
  }

  /** Free the space behind once its doorway has shut. */
  private retire() {
    if (this.stages.length < 2 || this.active < 1) return;
    const next = this.stages[1];
    if (!next.closing || (next.gate && next.gate.open > 0)) return;
    const old = this.stages.shift()!;
    this.route.removeFirst();
    this.active--;
    next.gate?.dispose();
    next.gate = null;
    next.closing = false;
    old.track?.dispose();
    this.freeing++;
    Promise.resolve(old.space.free())
      .catch((e) => console.error('[travel] free', e))
      .finally(() => {
        this.freeing--;
        this.pump();
      });
    this.pump();
  }

  // ---- drawing ---------------------------------------------------------

  /** Draw the space the eye is in, and its neighbours through their doorways, into a cleared target. */
  render(camera: PerspectiveCamera): void {
    const here = this.stage;
    const dt = this.time - this.drawnAt;
    this.drawnAt = this.time;
    this.frame++;
    camera.updateMatrixWorld();
    _eye.setFromMatrixPosition(camera.matrixWorld);
    const doors: Doorway[] = [];
    const add = (other: Stage, gate: Gate, side: 0 | 1) => {
      const ap = gate.aperture;
      if (ap < 0.05 || gate.veil > 0.985) return;
      const fr = gate.sides[side].matrix;
      if (_p.setFromMatrixPosition(fr).distanceTo(_eye) > 2500) return;
      doors.push({
        frame: fr,
        centerY: TRAIN_CENTER_Y,
        radius: ap * 0.995,
        sill: Math.max(-1e4, gate.sill),
        scene: other.space.scene,
        toOther: new Matrix4().multiplyMatrices(other.leg.fromRoute, here.leg.toRoute),
        draw: (cam, part) => {
          if (part === 'train') return this.drawTrain(other, here, cam);
          const n = this.route.local(other.leg, this.nose);
          other.space.update?.(dt, n, this.speed, cam, other.seconds);
          this.train.place(this.route, other.leg, this.nose);
          // Sun shadows beyond a doorway keep up at half rate.
          other.space.draw(cam, this.frame % 2 === 0 || this.shadowed !== other, part);
          this.shadowed = other;
          this.train.place(this.route, here.leg, this.nose);
        },
      });
    };
    const next = this.stages[this.active + 1];
    if (next?.gate) add(next, next.gate, 0);
    const prev = this.stages[this.active - 1];
    if (prev && here.gate) add(prev, here.gate, 1);

    here.space.update?.(dt, this.localNose, this.speed, camera, here.seconds);
    // From inside, everything outside is beyond the walls. So where a sheet of water or
    // the cloud around a gate would cut through the carriage, draw the train by itself, last.
    const apart =
      this.apart && this.train.inside() && (this.atGate() || !!here.space.pierces?.(_eye));
    this.doorways.render(
      this.renderer,
      here.space.scene,
      camera,
      doors,
      this.target(),
      (part) => here.space.draw(camera, part !== 'train', part),
      apart,
    );
  }
  /** Allows drawing the train by itself. Off only for looking on from outside. */
  apart = true;
  private atGate(): boolean {
    return this.stages.some((s) => {
      const past = this.nose - s.leg.start;
      return !!s.gate && past > -60 && past < this.train.length + 60;
    });
  }
  private drawTrain(other: Stage, here: Stage, cam: PerspectiveCamera) {
    this.train.place(this.route, other.leg, this.nose);
    other.space.draw(cam, false, 'train');
    this.train.place(this.route, here.leg, this.nose);
  }
  private frame = 0;
  private drawnAt = 0;
  private shadowed: Stage | null = null;

  /** Metres of ride left, and what is known of its whole length. */
  get remaining(): number {
    return Math.max(0, Math.min(this.stopAt, this.route.length) - this.nose);
  }

  stats() {
    return {
      phase: this.phase,
      space: this.space.id,
      nose: +this.localNose.toFixed(1),
      speed: +this.speed.toFixed(1),
      stages: this.stages.map((s) => s.space.id + (s.gate ? `(${s.gate.open.toFixed(2)})` : '')),
      building: this.building?.source.id ?? null,
      queue: this.queue.map((q) => q.id),
      doorways: this.doorways.drawn,
      skipping: this.skipping,
    };
  }
}

/**
 * A sky painted without a depth test would cover the opening of a doorway, and a
 * small dome round the eye would be cut by the tilted near plane. Pin both to "far".
 */
function depthTestSkies(scene: Scene) {
  scene.traverse((o) => {
    const m = (o as Mesh).material as Material | Material[] | undefined;
    if (!m || o.renderOrder >= 0) return;
    for (const x of Array.isArray(m) ? m : [m]) {
      if (x.depthTest) continue;
      x.depthTest = true;
      const v = (x as ShaderMaterial).vertexShader;
      if (!v) continue;
      const end = v.lastIndexOf('}');
      (x as ShaderMaterial).vertexShader =
        v.slice(0, end) + ' gl_Position.z = gl_Position.w * 0.999998; }' + v.slice(end + 1);
      x.needsUpdate = true;
    }
  });
}

function quickGate(space: RideSpace): Gate {
  const kind = space.gate?.kind ?? 'ring';
  return new Gate({
    color: space.gate?.color,
    kind: kind === 'none' || kind === 'tunnel' ? 'ring' : kind,
    radius: 9,
  });
}

export const mediumGate: Record<string, GateStyle> = {
  land: { kind: 'tunnel' },
  sky: { kind: 'cloud' },
  sea: { kind: 'water' },
  deep: { kind: 'water', color: new Color(0x2f7fa8) },
  space: { kind: 'ring', color: new Color(0x9fc4ff) },
  under: { kind: 'tunnel' },
  void: { kind: 'mirror' },
};
