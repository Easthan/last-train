/** The loop, and everything that outlives a world. */
import { BoxGeometry, Matrix4, NoToneMapping, PCFShadowMap, PerspectiveCamera, Plane, Quaternion, Scene, Vector3, WebGLRenderer, WebGLRenderTarget, LinearSRGBColorSpace, type Mesh, type Object3D, type Texture } from 'three';
import './style';
import { AudioEngine } from './audio';
import { Env } from './env';
import { Hud } from './hud';
import { Input } from './input';
import { Player } from './player';
import { Post } from './post';
import { Save } from './save';
import { Space, WorldSpace, type Interactable } from './space';
import { worldList, worldMeta, worldModule } from './registry';
import { CAR, TRAIN_LENGTH, trainToWorld } from './trainspace';
import { RailPath } from '../travel/path';
import { damp } from './rng';
import type { Quality, TrainSystem, TravelSystem } from './types';

export class Game {
  readonly params = new URLSearchParams(location.search);
  readonly checking = this.params.has('check');
  readonly renderer: WebGLRenderer; readonly camera = new PerspectiveCamera(70, 1, 0.08, 12000);
  readonly input: Input; readonly player = new Player(); readonly save: Save; readonly audio: AudioEngine; readonly hud: Hud; readonly post: Post;
  readonly quality: Quality; train!: TrainSystem; travel!: TravelSystem;
  /** Worlds held in memory now. Travel keeps two alive during a journey. */
  readonly loaded = new Map<string, WorldSpace>();
  time = 0; paused = false; stats = { calls: 0, triangles: 0 };
  /** Where the player is, in the coordinates of the space being shown. */
  readonly focus = new Vector3();
  /** Is the player inside the carriages (docked or moving)? */
  inTrain = false;
  private slice = performance.now(); private scale = 1; private slow = 0; private roofT = 0; private near: Interactable | null = null;
  private dock: Matrix4 | null = null; private dockInv = new Matrix4();

  constructor(readonly el: HTMLElement) {
    this.save = new Save(this.checking);
    const s = this.save.data.settings, want = this.params.get('quality') ?? s.quality;
    const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3;
    this.quality = want === 'low' || want === 'high' ? want : phone ? 'low' : 'high';
    this.renderer = new WebGLRenderer({ antialias: false, stencil: true, powerPreference: 'high-performance' });
    const r = this.renderer; r.outputColorSpace = LinearSRGBColorSpace; r.toneMapping = NoToneMapping; r.info.autoReset = false; r.localClippingEnabled = true;
    r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; el.appendChild(r.domElement); r.domElement.id = 'view';
    this.input = new Input(r.domElement); this.input.sensitivity = s.sensitivity; this.input.invertY = s.invertY;
    this.audio = new AudioEngine(); this.audio.setVolume('master', s.volume); this.audio.setVolume('music', s.music);
    this.hud = new Hud(this); this.post = new Post(r, this.quality); this.resize(); addEventListener('resize', () => this.resize());
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.save.flush(); this.hud.note('The view was lost. Reloading…'); setTimeout(() => location.reload(), 1200); });
    this.player.onStep = (tag, run) => this.footstep(tag, run);
    this.player.onLand = (v) => this.steps?.hit({ cutoff: 160, filter: 'lowpass', dur: 0.2, gain: Math.min(0.5, v * 0.03) });
  }
  private steps: ReturnType<AudioEngine['scope']> | null = null;
  private footstep(tag: string | undefined, run: boolean) {
    this.steps ??= this.audio.scope(0.1); const g = run ? 0.16 : 0.09, j = 0.85 + Math.random() * 0.3;
    const k = this.inTrain ? 'carpet' : tag ?? 'earth';
    const [f, q, d] = ({ carpet: [240, 0.5, 0.09], wood: [420, 2.5, 0.07], metal: [1900, 5, 0.12], stone: [1100, 0.8, 0.05], water: [700, 0.5, 0.22], glass: [3200, 6, 0.09], snow: [2600, 0.4, 0.13], sand: [1500, 0.3, 0.14], earth: [520, 0.5, 0.1] } as Record<string, number[]>)[k] ?? [520, 0.5, 0.1];
    this.steps.hit({ cutoff: f * j, q, dur: d, gain: g }); this.steps.hit({ cutoff: 95 * j, filter: 'lowpass', dur: 0.08, gain: g * 1.5 });
  }
  chime() { this.steps ??= this.audio.scope(0.1); [76, 83, 88, 95].forEach((n, i) => this.steps!.fm(440 * 2 ** ((n - 69) / 12), { at: this.steps!.now + i * 0.11, dur: 2.2, gain: 0.07, ratio: 3, index: 1.2, reverb: 0.7, to: this.audio.buses.sfx })); }

  resize() { const w = innerWidth, h = innerHeight, max = this.quality === 'high' ? 2 : 1.5, pr = this.checking ? Number(this.params.get('dpr') ?? 1) : Math.min(devicePixelRatio, max) * this.scale; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h); this.post.resize(Math.max(2, Math.round(w * pr)), Math.max(2, Math.round(h * pr))); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** Longest stretch of building without a breath, in ms (check only). */
  longest = 0; mark = 0;
  /** Resolves at once while this frame has time left, else on the next frame. */
  breathe(): Promise<void> { const now = performance.now(); if (this.checking) { this.longest = Math.max(this.longest, now - this.mark); this.mark = now; } if (performance.now() - this.slice < 5) return Promise.resolve(); return new Promise((ok) => { const f = () => { this.slice = Math.max(this.slice, performance.now() - 2); ok(); }; if (this.checking || document.hidden) { setTimeout(() => { this.slice = this.mark = performance.now(); ok(); }, 0); } else requestAnimationFrame(f); }); }

  // ------------------------------------------------------------ worlds
  get worlds() { return worldList(); }
  buildSlice = 0;
  private loading = new Map<string, Promise<WorldSpace>>();
  /** Build a world off screen, a slice at a time. Several can be alive at once; call dispose on each. */
  loadWorld(id: string): Promise<WorldSpace> {
    const have = this.loaded.get(id); if (have) return Promise.resolve(have); const busy = this.loading.get(id); if (busy) return busy;
    const p = this.buildWorld(id).finally(() => this.loading.delete(id)); this.loading.set(id, p); return p;
  }
  private async buildWorld(id: string): Promise<WorldSpace> {
    const meta = worldMeta(id); if (!meta) throw new Error(`Unknown world "${id}"`); const mod = await worldModule(id); await this.breathe(); const w = new WorldSpace(this, meta);
    try {
      w.audio.level(0, 0.1); this.mark = performance.now(); this.longest = 0; w.instance = await mod.create(w); await this.breathe(); this.buildSlice = this.longest; const t = w.instance.track; w.arrival = new RailPath(t.arrival); await this.breathe(); w.departure = new RailPath(t.departure); await this.breathe();
      const stop = w.arrival.point(w.arrival.length); await w.stream.settle(stop); w.env.update(0, stop); w.ready = true; await this.warm(w);
    } catch (e) { w.dispose(); throw e; }
    this.loaded.set(id, w); return w;
  }
  unloadWorld(w: WorldSpace) { this.loaded.delete(w.id); w.dispose(); this.renderer.renderLists.dispose(); }
  private warmTarget: WebGLRenderTarget | null = null;
  /** Send a space to the graphics card in small pieces, so its first frame does not stutter. */
  async warm(space: Space) {
    const r = this.renderer, cam = new PerspectiveCamera(60, 1, 0.1, 10); space.env.apply(cam); space.env.updateReflections(r, true);
    if (!this.checking) { try { await r.compileAsync(space.scene, cam); } catch { /* compiled on first use instead */ } }
    const L = 30, meshes: Object3D[] = [], tex = new Set<Texture>(); cam.layers.set(L);
    space.scene.traverse((o) => { if ((o as { isLight?: boolean }).isLight) o.layers.enable(L); else if ((o as Mesh).geometry && o.visible) { meshes.push(o); for (const m of [(o as Mesh).material].flat()) for (const v of Object.values(m ?? {})) if ((v as Texture)?.isTexture && !(v as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) tex.add(v as Texture); } });
    for (const t of tex) { r.initTexture(t); await this.breathe(); if (space.disposed) return; }
    this.warmTarget ??= new WebGLRenderTarget(4, 4, { depthBuffer: true, stencilBuffer: true });
    for (let i = 0; i < meshes.length; i += 12) {
      const batch = meshes.slice(i, i + 12), cull = batch.map((m) => m.frustumCulled); batch.forEach((m) => { m.layers.enable(L); m.frustumCulled = false; });
      const old = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; space.env.apply(cam); r.setRenderTarget(this.warmTarget); r.render(space.scene, cam); r.setRenderTarget(old); r.shadowMap.autoUpdate = auto;
      batch.forEach((m, k) => { m.layers.disable(L); m.frustumCulled = cull[k]; }); await this.breathe(); if (space.disposed) return;
    }
  }
  /**
   * Draw one space with one camera into whatever target is bound. Does not touch stencil or clear anything
   * unless asked, so portals can mask first. `clip` cuts everything on the far side of the planes.
   */
  renderSpace(space: Space, camera: PerspectiveCamera, o: { clear?: boolean; clip?: Plane[]; shadows?: boolean } = {}) {
    const r = this.renderer, auto = r.autoClear, sh = r.shadowMap.autoUpdate, clip = r.clippingPlanes; space.env.apply(camera); r.autoClear = false; if (o.clear) r.clear(true, true, true);
    if (o.clip) r.clippingPlanes = o.clip; if (o.shadows === false) r.shadowMap.autoUpdate = false; r.render(space.scene, camera); r.autoClear = auto; r.shadowMap.autoUpdate = sh; r.clippingPlanes = clip;
  }

  // ------------------------------------------------------------ boarding
  /** The train has stopped here: let the player walk out. m is dockMatrix() at the stop. */
  attachDock(space: Space, m: Matrix4) {
    this.dock = m.clone(); this.dockInv.copy(m).invert(); space.physics.mount(this.train.physics, m); const p = this.player;
    if (p.aboard) { this.reframe(m); p.aboard = false; } p.physics = space.physics; if (space instanceof WorldSpace) space.enterBody();
    this.skirt?.(); const c = space.physics.addGeometry(this.under, m, { tag: 'train' }); this.skirt = () => space.physics.remove(c);
  }
  /** Keeps people from walking underneath the carriages. */
  private under = new BoxGeometry(2.7, 1.05, TRAIN_LENGTH).translate(0, -0.72, TRAIN_LENGTH / 2); private skirt: (() => void) | null = null;
  /** Is the player's body inside the carriages at the platform? */
  get insideDocked() { if (!this.dock) return false; const l = this.player.position.clone().applyMatrix4(this.dockInv); return Math.abs(l.x) < 1.5 && l.y > -0.4 && l.y < 2.6 && l.z > 0 && l.z < TRAIN_LENGTH; }
  /** The doors are shut: from now on the player lives in straight train space. */
  detachDock(space: Space) { if (!this.dock) return; space.physics.unmount(this.train.physics); this.skirt?.(); this.skirt = null; this.reframe(this.dockInv); this.dock = null; this.boardTrain(); }
  /** Put the player in train space without a platform (new game). */
  boardTrain(at?: Vector3) { const p = this.player; p.reset(); p.aboard = true; p.physics = this.train.physics; if (at) { p.teleport(at); p.yaw = 0; p.pitch = 0; } }
  private reframe(m: Matrix4) { const p = this.player, f = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), p.yaw).transformDirection(m); p.position.applyMatrix4(m); p.velocity.transformDirection(m).multiplyScalar(0); p.yaw = Math.atan2(-f.x, -f.z); p.safe.copy(p.position); }

  // ------------------------------------------------------------ frame
  update(dt: number) {
    this.time += dt; this.save.data.seconds += dt; this.input.poll(dt);
    if (this.input.pressed.map) this.hud.toggleMap(); if (this.input.pressed.back) this.hud.back();
    this.travel.update(dt); const p = this.player; if (p.physics) { const n = Math.max(1, Math.ceil(dt * 61)); for (let i = 0; i < n; i++) { p.update(dt / n, this.input, i === 0, dt); this.input.look.x = this.input.look.y = 0; this.input.pressed.jump = false; } } this.inTrain = p.aboard || this.insideDocked;
    // Nobody is ever lost off a moving train.
    if (p.aboard) { const q = p.position; if (q.y < -3 || q.y > 9 || Math.abs(q.x) > 2.6 || q.z < -4 || q.z > TRAIN_LENGTH + 4) { const i = Math.min(CAR.count - 1, Math.max(1, Math.floor(q.z / CAR.pitch))); p.teleport(new Vector3(0, 0.05, CAR.pitch * (i + 0.5))); } }
    this.placeCamera(dt); this.findNear(); if (this.input.pressed.use) this.near?.use(); if (this.input.pressed.alt && !p.aboard) this.travel.space.currentAction?.use(); this.hud.update(dt);
    this.roofT -= dt; if (this.roofT < 0) { this.roofT = 0.3; Env.sheltered = this.inTrain || (!p.aboard && !!p.physics?.raycast(p.position.clone().addScaledVector(p.up, 1.8), p.up, 14)); }
  }
  private eyeP = new Vector3(); private eyeQ = new Quaternion();
  placeCamera(dt: number) {
    const c = this.camera, p = this.player; p.eye(this.eyeP, this.eyeQ, dt);
    if (p.aboard) { this.train.root.updateMatrixWorld(true); trainToWorld(this.train.cars, this.eyeP, this.eyeQ, c.position, c.quaternion); trainToWorld(this.train.cars, p.position, null, this.focus); }
    else { c.position.copy(this.eyeP); c.quaternion.copy(this.eyeQ); this.focus.copy(p.position); }
    p.fov(c, dt); c.updateMatrixWorld(); this.audio.listener.copy(c.position); this.audio.right.setFromMatrixColumn(c.matrixWorld, 0);
  }
  private findNear() {
    let best: Interactable | null = null, score = -1; const c = this.camera, f = new Vector3(0, 0, -1).applyQuaternion(c.quaternion), v = new Vector3(), w = new Vector3();
    // Nothing is offered through a wall; a hit close to the thing itself is the thing.
    const P = this.player.physics, clear = (d: number) => { if (d < 1 || !P || this.player.aboard) return true; const h = P.raycast(c.position, v.clone().normalize(), d); return !h || h.distance > d - 1 || !!h.collider?.object; };
    const test = (i: Interactable, train: boolean) => {
      if (i.enabled && !i.enabled()) return; v.copy(typeof i.at === 'function' ? i.at() : i.at); if (train) { if (this.player.aboard) { trainToWorld(this.train.cars, v, null, w); v.copy(w); } else if (this.dock) v.applyMatrix4(this.dock); else return; }
      const d = v.sub(c.position).length(); if (d > i.radius + 0.6) return; const s = d < 0.5 ? 1 : v.dot(f) / d; if (s < 0.45) return; const k = s - (d / i.radius) * 0.25; if (k > score && (i.through || clear(d))) { score = k; best = i; }
    };
    if (!this.player.frozen || true) { if (!this.player.aboard) for (const i of this.travel.space.interactables) test(i, false); for (const i of this.train.interactables ?? []) test(i, true); }
    this.near = best; this.hud.prompt(best ? (typeof (best as Interactable).label === 'function' ? ((best as Interactable).label as () => string)() : ((best as Interactable).label as string)) : null);
  }
  get nearest() { return this.near; }
  render() {
    const r = this.renderer; r.info.reset(); const env = this.travel.space.env; env.updateReflections(r); r.setRenderTarget(this.post.target); r.setClearColor(0x000000, 1); r.clear(true, true, true);
    this.travel.render(r, this.camera); this.stats = { calls: r.info.render.calls, triangles: r.info.render.triangles }; this.post.finish(this.travel.grade ?? env, this.time, this.camera);
  }
  start() {
    let last = performance.now(); const loop = (now: number) => {
      requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; this.slice = performance.now(); if (this.paused) { this.render(); return; }
      this.adapt(raw); this.update(Math.min(0.05, raw)); this.render();
    }; requestAnimationFrame(loop);
  }
  /** Drop resolution gently when frames run long; win it back when they do not. */
  private adapt(dt: number) { if (dt > 2) return; dt = Math.min(dt, 0.25); this.slow = damp(this.slow || dt, dt, 0.8, dt); this.adaptT += dt; if (this.adaptT < 2.5) return; const goal = 1 / 50; if (this.tried) { // Did the last drop help? If not (a capped or busy display), give the sharpness back and stop trying for a while.
      const t = this.tried; this.tried = null; if (this.slow > t.slow * 0.93) { this.scale = t.scale; this.adaptT = -45; this.resize(); return; } }
    if (this.slow > goal * 1.18 && this.scale > 0.56) { this.tried = { slow: this.slow, scale: this.scale }; this.scale = Math.max(0.55, this.scale * 0.8); this.adaptT = 0; this.resize(); } else if (this.slow < 1 / 57 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.08); this.adaptT = -6; this.resize(); } }
  private adaptT = 0; private tried: { slow: number; scale: number } | null = null;
}
export { CAR, Scene };
