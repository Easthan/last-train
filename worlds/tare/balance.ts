/** The heart of Tare: lending your weight. One weight, many hooks. Whatever holds it sinks, and you float. */
import { Group, Mesh, Object3D, Vector3, type Material } from 'three';
import { DEFAULT_TUNING, merge, midi, paint, type WorldContext } from '../../src/core';
import { C, L, U, type Mats, bevel, cyl, hoop, rod, turned } from './shared';

export interface HookOpts {
  /** -1 sinks the west pan, +1 sinks the east pan. Leave out for something local. */
  side?: -1 | 1;
  /** What the prompt says before lending. Plain words: "Lend your weight to the bridge". */
  label?: string;
  /** Local mechanisms: called every frame while it changes, 0 (free) to 1 (holding your weight). */
  set?(x: number): void;
  /** Seconds to go all the way. */
  seconds?: number;
  onLend?(): void;
}
interface Hook extends HookOpts { id: string; node: Object3D; ring: Object3D; x: number; goal: number }
const _v = new Vector3(), _w = new Vector3();
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export class Balance {
  /** Shown tilt: +1 east pan down, -1 west pan down, 0 level. Includes sway. */
  tilt = 0;
  /** Where the city is heading. */
  goal = 0;
  held: Hook | null = null;
  /** Set by index: true between the doors opening and closing. */
  live = false;
  readonly hooks = new Map<string, Hook>();
  private from = 0; private t = 1; private base = 0; private swayT = 99; private swayA = 0;
  private weight: Group; private fly = 1; private flyFrom = new Vector3(); private listeners: ((lent: boolean, side: number) => void)[] = [];
  private hookGeo; private brassGeo; private first: boolean;
  constructor(readonly ctx: WorldContext, private mats: Mats) {
    this.first = !ctx.save.get('lent', false);
    this.weight = new Group(); const body = new Mesh(merge([paint(turned([[0.02, -0.62], [0.2, -0.3], [0.3, 0.02], [0.27, 0.22], [0.1, 0.36], [0.07, 0.46]], 14, 0, true), C.vermilion)]), mats.stone), band = new Mesh(merge([paint(hoop(0.3, 0.035, 0, 0.06, 0, true, 18), C.brass), paint(hoop(0.09, 0.025, 0, 0.54, 0, false, 12), C.brass)]), mats.brass);
    body.castShadow = true; body.userData.noCollide = band.userData.noCollide = true; this.weight.add(body, band); this.weight.visible = false; ctx.add(this.weight);
    this.hookGeo = ctx.stream.share(merge([paint(hoop(0.24, 0.055, 0, -0.24, 0, false, 18), C.vermilion), paint(rod([0, 0, 0], [0, 0.5, 0], 0.05, 6), C.vermilion)]));
    this.brassGeo = ctx.stream.share(merge([paint(cyl(0.34, 0.24, 0.14, 12, 0, 0.07, 0), C.oldBrass), paint(cyl(0.16, 0.12, 2.5, 10, 0, 1.35, 0), C.brass), paint(hoop(0.17, 0.05, 0, 1.0, 0, true, 14), C.oldBrass), paint(rod([0, 2.55, 0], [0, 2.95, 0.35], 0.08, 7), C.brass), paint(rod([0, 2.95, 0.35], [0, 2.9, 0.8], 0.08, 7), C.brass), paint(bevel(0.2, 0.2, 0.2, 0.05, 0, 2.86, 0.84), C.brass)]));
  }
  onChange(fn: (lent: boolean, side: number) => void) { this.listeners.push(fn); }
  /**
   * A crook-shaped post with a red ring. `parent` is a pan's group for hooks that ride with it, else null.
   * Position is the post's foot; the ring hangs 0.8 m out along +Z turned by ry, at chest height.
   */
  hook(id: string, parent: Object3D | null, p: [number, number, number], ry: number, o: HookOpts): Hook {
    const node = new Group(); node.position.set(...p); node.rotation.y = ry; const post = new Mesh(this.brassGeo, this.mats.brass), ring = new Mesh(this.hookGeo, this.mats.stone); post.castShadow = true; ring.position.set(0, 2.2, 0.84); post.userData.noCollide = ring.userData.noCollide = true; const rope = new Mesh(this.ropeGeo, this.mats.brass); rope.userData.noCollide = true; rope.position.set(0, 2.8, 0.84); node.add(post, ring, rope); (parent ?? this.ctx.scene).add(node); if (!node.parent) this.ctx.add(node);
    const h: Hook = { ...o, id, node, ring, x: 0, goal: 0 }; this.hooks.set(id, h); node.userData.rope = rope;
    this.ctx.interact({ at: ring, radius: 3.2, label: () => (this.held === h ? 'Take your weight back' : this.held ? 'Call your weight to this hook' : (o.label ?? 'Lend your weight')), use: () => (this.held === h ? this.take() : this.lend(h)) });
    return h;
  }
  private get ropeGeo() { return (this._rope ??= this.ctx.stream.share(merge([paint(rod([0, 0, 0], [0, -1, 0], 0.025, 5), C.oldBrass)]))); } private _rope?: ReturnType<typeof merge>;
  lend(h: Hook) {
    const from = this.held ? this.held.ring.getWorldPosition(this.flyFrom) : this.flyFrom.copy(this.ctx.player.position).add(_v.set(0, 1, 0)); void from; if (this.held) this.held.goal = 0;
    this.held = h; h.goal = 1; this.fly = 0; h.onLend?.(); this.tip(h.side ?? 0); this.sound(true, h.side ?? 0); this.listeners.forEach((f) => f(true, h.side ?? 0));
    if (this.first) { this.first = false; this.ctx.save.set('lent', true); this.ctx.hud.note('It holds your weight. You hardly have any left. Jump.'); }
  }
  take() { if (!this.held) return; this.held.goal = 0; this.held = null; this.tip(0); this.sound(false, 0); this.listeners.forEach((f) => f(false, 0)); }
  private tip(side: number) { if (side === this.goal) return; this.from = this.base; this.goal = side; this.t = 0; }
  /** At once, for the check. */
  snap(side: number) { this.goal = this.base = this.from = side; this.t = 1; this.swayA = 0; this.held = null; for (const h of this.hooks.values()) { h.goal = 0; if (side && h.side === side && !this.held) { this.held = h; h.goal = h.x = 1; this.fly = 1; } else h.x = 0; h.set?.(h.x); } this.tilt = side; this.listeners.forEach((f) => f(!!side, side)); }
  /** A nudge that dies away: a train arriving, a bell. */
  sway(a: number) { this.swayA = a; this.swayT = 0; }
  panY(side: -1 | 1) { return -side * L.swing * this.tilt; }
  get moving() { return this.t < 1; }
  /** True while the player has lent their weight. */
  get light() { return !!this.held; }
  private sound(lend: boolean, side: number) {
    const a = this.ctx.audio, t = a.now, up = lend ? -1 : 1; [0, 1, 2, 3].forEach((i) => a.fm(midi(62 + up * i * 5 + (lend ? 12 : 0)), { at: t + i * 0.09, dur: 1.6, gain: 0.09, ratio: 2.01, index: 1.6, reverb: 0.6, to: a.sfx }));
    a.hit({ cutoff: lend ? 160 : 420, dur: 0.5, gain: 0.35, filter: 'lowpass' }); if (side) { a.note(midi(26), { dur: 5, attack: 1.2, release: 5, gain: 0.3, type: 'sine', glide: midi(23), to: a.sfx }); a.fm(midi(38), { at: t + 0.5, dur: 7, gain: 0.16, ratio: 1.41, index: 3, reverb: 0.9, to: a.sfx }); }
  }
  update(dt: number, time: number) {
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / (13 * (0.6 + 0.4 * Math.abs(this.goal - this.from)))); this.base = this.from + (this.goal - this.from) * ease(this.t); if (this.t >= 1 && this.goal !== this.from) { this.sway(0.012); this.ctx.audio.hit({ cutoff: 110, dur: 1.2, gain: 0.5, filter: 'lowpass', reverb: 0.4 }); } }
    this.swayT += dt; this.tilt = this.base + this.swayA * Math.exp(-this.swayT * 0.35) * Math.sin(this.swayT * 1.25); U.uTilt.value = this.tilt;
    for (const h of this.hooks.values()) {
      if (h.x !== h.goal) { const s = dt / (h.seconds ?? 1.4); h.x = h.goal > h.x ? Math.min(h.goal, h.x + s) : Math.max(h.goal, h.x - s); h.set?.(ease(h.x)); }
      const drop = 0.75 * Math.min(1, h.x * 2), wob = Math.sin(time * 1.7 + h.node.position.x) * 0.05; h.ring.position.y = 2.2 - drop; h.ring.rotation.z = wob; (h.node.userData.rope as Object3D).scale.y = 0.1 + drop;
    }
    if (this.held) {
      this.held.ring.getWorldPosition(_v).y -= 1.02; if (this.fly < 1) { this.fly = Math.min(1, this.fly + dt * 1.6); const k = ease(this.fly); _w.copy(this.flyFrom).lerp(_v, k); _w.y += Math.sin(k * Math.PI) * 1.6; } else _w.copy(_v); this.weight.visible = true; this.weight.position.copy(_w); this.weight.rotation.y = time * 0.5;
    } else this.weight.visible = false;
    // Nearly weightless on foot while the weight is out; never aboard the train.
    if (this.live) { const p = this.ctx.player, T = p.tuning, on = this.light && !p.aboard; T.gravity = on ? 4.4 : DEFAULT_TUNING.gravity; T.jump = on ? 8.6 : DEFAULT_TUNING.jump; T.maxFall = on ? (p.position.y < -60 || p.position.y > 170 ? 40 : 7.5) : p.position.y < -60 || p.position.y > 150 ? 70 : DEFAULT_TUNING.maxFall; T.airControl = on ? 0.6 : DEFAULT_TUNING.airControl; }
  }
}
export type { Material };

/** What each builder of a part of the city is handed. */
export interface City { ctx: WorldContext; mats: Mats; balance: Balance; /** Pan groups: origin at the pan's floor centre, y moves with the beam. */ west: Group; east: Group }
/** What each part gives back. */
export interface Part { update?(dt: number, time: number): void; tour?: import('../../src/core').TourStop[] }
/** Solid meshes for something that rides a pan: pass as Kit.finish's second argument. */
export const rides = (city: City) => (o: Mesh, tag: string) => { city.ctx.physics.add(o, { moving: true, tag }); };
/** Solid meshes that never move. The group must already be placed. */
export const still = (city: City) => (o: Mesh, tag: string) => { city.ctx.physics.add(o, { tag }); };
