/** Winding time. Keeps count of how far round the mountain the player has walked, and shows each face at the age that belongs to it. */
import { Group, Vector3, type Object3D } from 'three';
import { clamp, freeObject, rng, smooth, type Rng, type WorldContext } from '../../src/core';
import { bearing, DEG, ground, P, radius, TAU, wrap } from './layout';
import { U, type Mats } from './look';
export type Age = -1 | 0 | 1;
export type Deed = 'bough' | 'sluice' | 'ticket' | 'carp';
/** What a face builds into. Everything put in goes away by itself when the years turn. */
export interface Stage {
  group: Group; age: Age; ctx: WorldContext; mats: Mats; rnd: Rng;
  add(...o: Object3D[]): void;
  solid<T extends Object3D>(o: T, opts?: { moving?: boolean; tag?: string; bounce?: number }): T;
  interact(o: { at: Vector3 | [number, number, number]; radius?: number; label: string | (() => string); use(): void; enabled?: () => boolean }): void;
  onTick(fn: (dt: number, t: number) => void): void; onFree(fn: () => void): void;
  deed(d: Deed): boolean; doDeed(d: Deed, words: string): void;
  /** Free this geometry or material with the stage even if it is not in the scene. */
  P: typeof P; ground: typeof ground; breathe(): Promise<void>;
}
/** One season's face. build() is called afresh for each age. */
export interface Face { build(s: Stage): Promise<void> | void }
const CENTRES = [45, 135, 225, 315].map((d) => d * DEG);
interface Slot { face: Face; lap: number; age: Age; state: 'empty' | 'building' | 'live'; group: Group | null; offs: (() => void)[]; ticks: Set<(dt: number, t: number) => void>; grow: number; goal: number; token: number; want: Age }
export class Years {
  /** How far round, in radians, since the first platform. One lap is a hundred years. */
  phi = 0.06; shift = 0; private last = new Vector3(1e9, 0, 0); readonly slots: Slot[]; onTurn?: (lap: number) => void; private lapWas = 0; keepAll = new Set<unknown>();
  constructor(private ctx: WorldContext, private mats: Mats, faces: Face[]) { this.slots = faces.map((face) => ({ face, lap: 0, age: 0 as Age, state: 'empty' as const, group: null, offs: [], ticks: new Set(), grow: 1, goal: 1, token: 0, want: 0 as Age })); for (const g of Object.values(mats)) if (g && typeof g === 'object') { this.keepAll.add(g); if (!('isMaterial' in g)) for (const m of Object.values(g)) { this.keepAll.add(m); const t = (m as { map?: unknown }).map; if (t) this.keepAll.add(t); } } }
  /** 0 = now, -1 = a hundred years back, 1 = a hundred on. By where the player stands. */
  get lap() { return Math.floor(this.phi / TAU + 1e-6); }
  get deeds(): Record<string, boolean> { return this.ctx.save.get('deeds', {}); }
  deed(d: Deed) { return !!this.deeds[d]; }
  setDeed(d: Deed) { this.ctx.save.set('deeds', { ...this.deeds, [d]: true }); }
  /** Age shown on a face, from the player's winding. */
  private track(focus: Vector3) {
    const a = bearing(focus.x, focus.z), r = radius(focus.x, focus.z), jump = this.last.distanceTo(focus) > 90; this.last.copy(focus);
    if (jump && r > 338) this.phi = a > 1.6 ? a - TAU : a; else if (jump && focus.y > 128 && r > 60 && a < 1.7) this.phi = a + TAU; else if (r > 5) this.phi += wrap(a - this.phi);
    // More laps than there are ages look the same, so the count can fold back unseen.
    if (this.phi > 5 * Math.PI) this.phi -= TAU; if (this.phi < -3 * Math.PI) this.phi += TAU;
  }
  setPhi(p: number) { this.phi = p; this.last.copy(this.ctx.focus); }
  lapOf(q: number) { return Math.round((this.phi - CENTRES[q]) / TAU); }
  update(dt: number, focus: Vector3, t: number) {
    this.track(focus); const lap = this.lap; if (lap !== this.lapWas) { this.lapWas = lap; this.onTurn?.(clamp(lap, -1, 1)); }
    const r = radius(focus.x, focus.z), high = focus.y > 140 || r > 700; let busy = this.slots.some((s) => s.state === 'building');
    this.slots.forEach((s, q) => {
      const x = (this.phi - CENTRES[q]) / TAU, n = Math.round(x); if (n !== s.lap && Math.abs(x - s.lap) > 0.52) s.lap = n; s.want = clamp(s.lap, -1, 1) as Age;
      if (s.state === 'empty' && !busy) { busy = true; void this.raise(q); } else if (s.state === 'live' && s.age !== s.want) s.goal = 0;
      if (s.state === 'building') { U.uGrow.value.setComponent(q, 0.001); return; }
      s.grow = s.goal > s.grow ? Math.min(1, s.grow + dt * 0.9) : Math.max(0, s.grow - dt * 1.8); if (s.state === 'live' && s.goal === 0 && s.grow === 0) this.drop(q);
      const g = s.grow, e = g < 1 ? 1 - Math.pow(1 - g, 3) * Math.cos(g * 5) : 1; U.uGrow.value.setComponent(q, Math.max(0.001, e)); if (s.group) { s.group.position.y = -(1 - smooth(0, 1, g)) * 34; const away = Math.abs(wrap(this.phi - CENTRES[q])); s.group.visible = s.state === 'live' && (high || away < 2.35 || r < 80); }
      if (s.state === 'live' && s.group!.visible) s.ticks.forEach((f) => f(dt, t));
    });
  }
  private async raise(q: number) {
    const s = this.slots[q], token = ++s.token, group = new Group(); s.state = 'building'; s.age = s.want; s.group = group; s.goal = 1; group.name = `face${q}/${s.age}`; group.visible = false; U.uAge.value.setComponent(q, s.age); const ctx = this.ctx, pend: { o: Object3D; opts?: object }[] = [];
    const st: Stage = { group, age: s.age, ctx, mats: this.mats, rnd: rng(`f${q}a${s.age}`), P, ground, breathe: () => ctx.breathe(), add: (...o) => { group.add(...o); }, solid: (o, opts) => { if (!o.parent) group.add(o); pend.push({ o, opts }); return o; }, interact: (o) => { const i = ctx.interact(o); s.offs.push(() => i.remove()); }, onTick: (f) => { s.ticks.add(f); }, onFree: (f) => { s.offs.push(f); }, deed: (d) => this.deed(d), doDeed: (d, words) => { if (this.deed(d)) return; this.setDeed(d); ctx.hud.note(words); this.onDeed?.(d); } };
    try { await s.face.build(st); } catch (e) { console.error('face failed', q, e); } if (ctx.disposed || token !== s.token) { freeObject(group, this.keepAll); return; }
    group.updateMatrixWorld(true); for (const { o, opts } of pend) s.offs.push(ctx.physics.add(o, opts)); ctx.add(group); s.state = 'live'; s.grow = 0;
  }
  onDeed?: (d: Deed) => void;
  private drop(q: number) { const s = this.slots[q]; s.offs.forEach((f) => f()); s.offs = []; s.ticks.clear(); if (s.group) { s.group.removeFromParent(); freeObject(s.group, this.keepAll); } s.group = null; s.state = 'empty'; }
  /** Build whatever is missing now, for the loader and the check. */
  async settle() { for (let i = 0; i < 400; i++) { this.update(0.05, this.ctx.focus, this.ctx.time); await new Promise((r) => setTimeout(r, 0)); if (this.slots.every((s) => s.state === 'live' && s.age === s.want && s.grow === 1)) return; } }
  dispose() { for (let q = 0; q < 4; q++) { this.slots[q].token++; if (this.slots[q].state === 'live') this.drop(q); } }
}
