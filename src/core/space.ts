/** A place with its own scene, sky, solids and sound: a world, or somewhere between worlds. */
import { BufferGeometry, Material, Mesh, Object3D, Scene, Texture, Vector3, type Camera, type PerspectiveCamera } from 'three';
import { AudioScope } from './audio';
import { Env } from './env';
import { Physics } from './physics';
import { Streamer } from './stream';
import { rng, type Rng } from './rng';
import { DEFAULT_TUNING, type Player } from './player';
import type { Game } from './game';
import type { Quality, V3, WorldInstance, WorldMeta } from './types';
import { RailPath } from '../travel/path';
import { userSound } from './registry';

export interface Interactable { at: Vector3 | (() => Vector3); radius: number; label: string | (() => string); use(): void; enabled?: () => boolean; /** Offered even through walls. */ through?: boolean; remove(): void }
export interface Action { label: string | (() => string); use(): void; enabled?: () => boolean }
type Disposable = { dispose(): void };

export class Space {
  readonly scene = new Scene();
  readonly env: Env; readonly physics = new Physics(); readonly audio: AudioScope; readonly stream: Streamer;
  readonly interactables = new Set<Interactable>();
  readonly quality: Quality;
  /** 1 on a PC, about 0.45 on a phone: multiply counts of small things by it. */
  readonly density: number;
  time = 0; disposed = false;
  private tracked = new Set<Disposable | (() => void)>(); private ticks = new Set<(dt: number, t: number) => void>();
  constructor(readonly game: Game, readonly id: string) {
    this.quality = game.quality; this.density = this.quality === 'high' ? 1 : 0.45; this.scene.name = id;
    this.env = new Env(this.scene, this.quality); this.audio = game.audio.scope(); this.stream = new Streamer(this);
    this.track(this.env); this.track(this.audio);
  }
  /** Free this when the space is left. Needed only for things that are not in the scene: spare textures, targets, listeners. */
  track<T extends Disposable | (() => void)>(x: T): T { this.tracked.add(x); return x; }
  add<T extends Object3D>(...o: T[]): T { this.scene.add(...o); return o[0]; }
  /** Add to the scene and make solid, in one go. */
  solid<T extends Object3D>(o: T, opts?: { moving?: boolean; tag?: string; bounce?: number }): T { if (!o.parent) this.scene.add(o); this.physics.add(o, opts); return o; }
  onTick(fn: (dt: number, t: number) => void) { this.ticks.add(fn); return () => this.ticks.delete(fn); }
  /** Something the player can use when near and looking roughly at it. */
  interact(o: { at: Vector3 | V3 | Object3D; radius?: number; label: string | (() => string); use(): void; enabled?: () => boolean; through?: boolean }): Interactable {
    const at = Array.isArray(o.at) ? new Vector3(...o.at) : (o.at as Object3D).isObject3D ? () => (o.at as Object3D).getWorldPosition(new Vector3()) : (o.at as Vector3);
    const i: Interactable = { at, radius: o.radius ?? 2.6, label: o.label, use: o.use, enabled: o.enabled, through: o.through, remove: () => this.interactables.delete(i) }; this.interactables.add(i); return i;
  }
  /** Hand the frame back if this slice has run long. Await it between chunks of building work. */
  breathe(): Promise<void> { return this.game.breathe(); }
  private acts: Action[] = [];
  /** A second button for your mechanic: Q or R, pad Y, or a labelled button on touch. The newest enabled one shows. */
  action(o: Action) { this.acts.push(o); return () => { this.acts = this.acts.filter((a) => a !== o); }; }
  get currentAction(): Action | null { for (let i = this.acts.length - 1; i >= 0; i--) if (this.acts[i].enabled?.() ?? true) return this.acts[i]; return null; }
  update(dt: number, focus: Vector3) {
    this.time += dt; this.physics.step(); this.ticks.forEach((f) => f(dt, this.time)); this.stream.update(focus); this.env.update(dt, focus); this.audio.update();
  }
  dispose() {
    if (this.disposed) return; this.disposed = true; this.stream.dispose();
    this.tracked.forEach((x) => (typeof x === 'function' ? x() : x.dispose())); this.tracked.clear(); freeObject(this.scene); this.scene.clear(); this.ticks.clear(); this.interactables.clear(); this.physics.clear();
  }
}
/** Free the GPU side of an object and everything below it. */
export function freeObject(root: Object3D, keep?: Set<unknown>) {
  root.traverse((o) => {
    const m = o as Mesh & { dispose?: () => void; customDepthMaterial?: Material };
    if (m.geometry && !keep?.has(m.geometry)) (m.geometry as BufferGeometry).dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []; if (m.customDepthMaterial) mats.push(m.customDepthMaterial);
    for (const mat of mats) {
      if (keep?.has(mat)) continue;
      for (const v of Object.values(mat)) if ((v as Texture)?.isTexture && !keep?.has(v)) (v as Texture).dispose();
      const u = (mat as unknown as { uniforms?: Record<string, { value: unknown }> }).uniforms; if (u) for (const x of Object.values(u)) if ((x?.value as Texture)?.isTexture) (x.value as Texture).dispose();
      mat.dispose();
    }
    if ((o as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || (o as unknown as { isLight?: boolean }).isLight || (o as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) m.dispose?.();
  });
}

/** A world while it is loaded. This is the `ctx` a world gets. */
export class WorldSpace extends Space {
  instance!: WorldInstance; arrival!: RailPath; departure!: RailPath; ready = false; musicOn = false;
  readonly rng: Rng; readonly save: { get<T>(k: string, d: T): T; set(k: string, v: unknown): void };
  private musicT = 0;
  constructor(game: Game, readonly meta: WorldMeta) { super(game, meta.id); this.rng = rng(meta.id); this.save = game.save.drawer(meta.id); }
  /** Speed, jump, gravity and so on belong to the world: they take effect when the player steps out here. */
  readonly body = { tuning: { ...DEFAULT_TUNING }, killY: -200, gravityField: null as Player['gravityField'] };
  /** True while the player can walk in this world. */
  get entered() { return this.game.player.physics === this.physics; }
  readonly player: Player = new Proxy(this.game.player, {
    get: (p, k) => { if (k in this.body) return this.body[k as 'tuning']; const v = Reflect.get(p, k, p); return typeof v === 'function' ? (['teleport', 'launch', 'setFlying', 'lookAt'].includes(k as string) && !this.entered ? () => {} : v.bind(p)) : v; },
    set: (p, k, v) => { if (k in this.body) (this.body as Record<string, unknown>)[k as string] = v; if (this.entered) Reflect.set(p, k, v, p); return true; },
  });
  /** Called by the game when the player can step out. */
  enterBody() { Object.assign(this.game.player, this.body); }
  /** Player position in this world, or the train's when the player is aboard. */
  get focus() { return this.game.focus; }
  get camera(): PerspectiveCamera { return this.game.camera; }
  get hud() { return this.game.hud; }
  /** Small carried objects, shared by all worlds (see WORLD.md, Items). */
  get items() { return this.game.save; }
  /** Record a secret. Safe to call again. */
  secret(id: string, title: string) {
    const l = (this.game.save.data.secrets[this.id] ??= []); if (l.includes(id)) return false; l.push(id); this.game.save.touch(); this.game.hud.secret(title, l.length, this.meta.secrets); this.game.chime(); return true;
  }
  hasSecret(id: string) { return !!this.game.save.data.secrets[this.id]?.includes(id); }
  override update(dt: number, focus: Vector3) {
    if (!this.ready) return; super.update(dt, focus); this.instance.update(dt, this.time);
    if (this.musicOn && (this.musicT += dt) > 0.1) { this.instance.music?.update?.(this.musicT, focus); this.musicT = 0; }
  }
  startMusic() { if (this.musicOn) return; const own = userSound(this.id, 'music'); this.musicOn = !own; if (own) void this.audio.file(own); else this.instance.music?.start(); }
  playDeparture() { const own = userSound(this.id, 'departure'); if (own) void this.audio.file(own, false); else this.instance.music?.departure(); }
  override dispose() { if (this.disposed) return; try { this.instance?.dispose?.(); } finally { super.dispose(); } }
}
export type WorldContext = Omit<WorldSpace, 'instance' | 'arrival' | 'departure' | 'ready' | 'dispose' | 'update' | 'startMusic' | 'playDeparture' | 'enterBody' | 'body'>;
export type { Camera };
