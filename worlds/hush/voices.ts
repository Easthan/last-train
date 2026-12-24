/** Sounds that froze where they were made. A call lights them; a close call lets them go. */
import { AdditiveBlending, BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, Points, PointsMaterial, Quaternion, TorusGeometry, Vector2, Vector3, BufferAttribute, DoubleSide, ShaderMaterial } from 'three';
import { at as put, clamp, hash, merge, midi, paint, rng, smooth, type WorldContext } from '../../src/core';
import type { Call, Caller } from './call';
import { iceMat } from './ice';
import { crackle, sing, SOUNDS } from './sound';
import type { Score, VerseId } from './score';

/** A sound's own shape: its loudness over time, turned on a lathe and frozen in spikes. */
export function waveform(seed: number, len = 1.7, amp = 0.42, seg = 9): BufferGeometry {
  const r = rng(seed), n = 15, pts: Vector2[] = [new Vector2(0.001, -len / 2)], bursts = [r.range(0.2, 0.4), r.range(0.6, 0.85)]; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, e = Math.max(...bursts.map((b) => Math.exp(-((x - b) ** 2) / 0.02))) * 0.9 + 0.12, y = (x - 0.5) * len, a = amp * e * r.range(0.55, 1.1); pts.push(new Vector2(0.05, y - len / n * 0.42), new Vector2(a, y - len / n * 0.08), new Vector2(a * 0.86, y + len / n * 0.1)); } pts.push(new Vector2(0.001, len / 2));
  const g = new LatheGeometry(pts, seg); g.rotateZ(Math.PI / 2); return g;
}
export interface Voice { id: string; at: Vector3; sound: string; text: string; color: string; r: number; free: boolean; glow: number; mesh: number; idx: number; q: Quaternion; s: number; gone: number; onFree?: () => void }
const V = 5;
export class Voices {
  list: Voice[] = []; private im: InstancedMesh[] = []; private M = new Matrix4(); private S = new Vector3(); private col = new Color(); private bursts: Burst; verses = new Map<VerseId, Verse>(); private tick = 0;
  constructor(private ctx: WorldContext, private caller: Caller, private score: Score) { this.bursts = new Burst(ctx); caller.onFront.push((c, was) => this.front(c, was)); }
  add(id: string, p: [number, number, number], sound: string, text: string, o: { color?: string; s?: number; ry?: number; onFree?: () => void } = {}): Voice {
    const h = hash(id), v: Voice = { id, at: new Vector3(...p), sound, text, color: o.color ?? ['#7fd8f0', '#9fb8ff', '#ffc98a', '#b9a2ff', '#8ff0d2'][h % 5], r: 13, free: this.ctx.save.get<string[]>('voices', []).includes(id), glow: 0, mesh: h % V, idx: 0, q: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), o.ry ?? h % 7).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), ((h % 13) / 13 - 0.5) * 0.5)), s: o.s ?? 1, gone: 0, onFree: o.onFree }; if (v.free) v.gone = 1;
    this.list.push(v); this.ctx.interact({ at: v.at, radius: 5, label: 'Call to it', enabled: () => !v.free && v.sound !== 'none', use: () => { this.caller.call(v.at); } }); return v;
  }
  build() { const mat = this.ctx.stream.share(iceMat({ inner: 0.5, rim: 1.3, seam: 0.8, flatShading: true })); for (let k = 0; k < V; k++) { const vs = this.list.filter((v) => v.mesh === k); vs.forEach((v, i) => (v.idx = i)); const m = new InstancedMesh(paint(waveform(k * 31 + 5), '#d9f4ff'), mat, Math.max(1, vs.length)); m.frustumCulled = false; vs.forEach((v) => this.place(m, v)); if (!vs.length) m.visible = false; this.ctx.add(m); this.im.push(m); } }
  private place(m: InstancedMesh, v: Voice) { const g = v.gone, k = v.s * (g ? Math.max(0, 1 + 0.5 * Math.sin(Math.min(1, g * 2) * Math.PI) - smooth(0.4, 1, g)) : 1); m.setMatrixAt(v.idx, this.M.compose(v.at, v.q, this.S.set(k * (1 - g * 0.4), k * (1 + g * 0.9), k * (1 + g * 0.9)))); m.setColorAt(v.idx, this.col.set(v.color).multiplyScalar(0.65 + v.glow * 2.6)); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  /** A ring of light has moved from `was` to c.radius: what did it cross? */
  private front(c: Call, was: number) {
    for (const v of this.list) { if (v.free) continue; const d = v.at.distanceTo(c.at); if (d >= was && d < c.radius) { if (d < v.r && !c.far) this.release(v); else { v.glow = 1; const a = this.ctx.audio, to = this.spotAt(v.at, 90); a.fm(1200 + (hash(v.id) % 900), { dur: 1.3, ratio: 2.76, index: 1, gain: 0.12, to, reverb: 0.6 }); } } }
    for (const v of this.verses.values()) { if (v.free) continue; const d = v.at.distanceTo(c.at); if (d >= was && d < c.radius) { v.glow = 1; if (d < 17 && !c.far) v.release(); } }
  }
  spotAt(p: Vector3, max = 60) { const a = this.ctx.audio, g = a.ac.createGain(), d = p.distanceTo(this.ctx.player.position); g.gain.value = clamp(1.1 - d / max) * Math.min(1, 9 / Math.max(6, d)) * 1.2; g.connect(a.sfx); setTimeout(() => g.disconnect(), 7000); return g; }
  release(v: Voice) {
    if (v.free) return; v.free = true; v.glow = 1.6; v.gone = 0.001; const t = this.ctx.audio.now, to = this.spotAt(v.at); crackle(this.ctx.audio, t, to, 9, 0.08); SOUNDS[v.sound]?.(this.ctx.audio, t + 0.35, to); this.bursts.fire(v.at, v.color, v.s);
    this.ctx.hud.note(v.text, 5); const l = [...this.ctx.save.get<string[]>('voices', []), v.id]; this.ctx.save.set('voices', l); v.onFree?.(); if (l.length >= 20) this.ctx.secret('twenty', 'Twenty voices home');
  }
  get count() { return this.list.filter((v) => v.free).length; }
  verse(id: VerseId, at: Vector3, color: string, text: string, onFree: (first: boolean) => void) { const v = new Verse(this.ctx, id, at, color, text, (first) => { this.score.have.add(id); if (first) { const l = this.ctx.save.get<string[]>('verses', []); this.ctx.save.set('verses', [...new Set([...l, id])]); this.bursts.fire(at, color, 4); const a = this.ctx.audio, t = a.now; crackle(a, t, a.sfx, 22, 0.09); this.score.phrase(id, t + 0.7, 0.34, 1.7, a.sfx); sing(a, midi(50), { at: t + 0.5, dur: 5, vowel: 'oo', gain: 0.1, attack: 1.5, release: 2, reverb: 1, to: a.sfx }); } onFree(first); }); this.verses.set(id, v); this.ctx.interact({ at, radius: 9, label: 'Call to the verse', enabled: () => !v.free, use: () => { this.caller.call(at); } }); if (this.ctx.save.get<string[]>('verses', []).includes(id)) v.release(true); return v; }
  update(dt: number, t: number) {
    for (const v of this.list) { if (v.gone >= 1 && v.glow < 0.01) continue; if (v.glow > 0.004 || (v.gone > 0 && v.gone < 1)) { v.glow *= Math.exp(-0.75 * dt); if (v.gone > 0) v.gone = Math.min(1, v.gone + dt / 1.6); this.place(this.im[v.mesh], v); } }
    if (++this.tick % 90 === 0) { let best: Voice | null = null, bd = 34; const p = this.ctx.player.position; for (const v of this.list) if (!v.free && v.sound !== 'none') { const d = v.at.distanceTo(p); if (d < bd) { bd = d; best = v; } } if (best && !this.ctx.game.inTrain) { const to = this.spotAt(best.at, 40), f = this.ctx.audio.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.connect(to); const g = this.ctx.audio.ac.createGain(); g.gain.value = 0.35; g.connect(f); SOUNDS[best.sound]?.(this.ctx.audio, this.ctx.audio.now, g); setTimeout(() => { g.disconnect(); f.disconnect(); }, 7000); best.glow = Math.max(best.glow, 0.35); } }
    for (const v of this.verses.values()) v.update(dt, t); this.bursts.update(dt);
  }
}
const THREAD = (c: string) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { c: { value: new Color(c) }, t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 u; varying float d; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(position,1.); d = -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 u; varying float d; uniform vec3 c; uniform float t,k; void main(){ float e = pow(sin(u.x*3.14159),2.); float a = pow(1.-u.y,2.2) * (.55+.45*sin(u.y*60.-t*2.)) ; gl_FragColor = vec4(c * a * k * .55 * e * smoothstep(3.,14.,d), 1.); }' });
/** One of the five: as big as a house, turning slowly, tied to the sky by a thread of light. */
export class Verse {
  free = false; glow = 0; group = new Group(); private core: Mesh; private halo: Mesh; private thread: Mesh; private mat: ReturnType<typeof iceMat>; private th: ShaderMaterial; private out = 0;
  constructor(private ctx: WorldContext, readonly id: VerseId, readonly at: Vector3, readonly color: string, readonly text: string, private done: (first: boolean) => void) {
    this.mat = iceMat({ inner: 0.5, rim: 1.1, seam: 1, flatShading: true }); this.mat.u.hI.value.w = 1; const parts = [paint(put(waveform(hash(id), 4.4, 1.35, 13), 0, 0, 0), color)]; for (const k of [-1, 1]) parts.push(paint(put(waveform(hash(id) + k, 2.2, 0.5, 8), 0, k * 1.55, 0, 0.6 * k, 1, 0, k * 0.4), '#dff6ff'));
    this.core = new Mesh(merge(parts), this.mat); const ring: BufferGeometry[] = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, h = 0.12 + 0.5 * Math.abs(Math.sin(a * 5) * Math.sin(a * 3 + 1)); ring.push(put(new CylinderGeometry(0.02, 0.055, h * 2, 4), Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1)); } ring.push(put(new TorusGeometry(3.1, 0.03, 4, 60), 0, 0, 0, 0, 1, Math.PI / 2)); this.halo = new Mesh(paint(merge(ring), color), this.mat);
    this.th = THREAD(color); this.thread = new Mesh(new CylinderGeometry(1.6, 0.35, 420, 10, 1, true), this.th); this.thread.position.y = 210; this.thread.frustumCulled = false; this.group.add(this.core, this.halo, this.thread); this.group.position.copy(at); ctx.add(this.group);
  }
  release(quiet = false) { if (this.free) return; this.free = true; if (quiet) { this.group.visible = false; this.out = 9; } else this.ctx.hud.note(this.text, 8); this.done(!quiet); }
  update(dt: number, t: number) { if (this.out > 5) { this.group.visible = false; return; } this.glow *= Math.exp(-0.9 * dt); if (this.free) this.out += dt; const o = this.out; this.group.position.y = this.at.y + Math.sin(t * 0.7) * 0.15 + o * o * 3; this.core.rotation.y = t * 0.22 + o * 3; this.halo.rotation.y = -t * 0.13 - o * 2; this.halo.scale.setScalar(1 + this.glow * 0.25 + o * 0.8); this.core.scale.setScalar(Math.max(0.001, 1 + this.glow * 0.12 - smooth(2, 5, o))); this.mat.u.hI.value.x = 1.15 + 0.3 * Math.sin(t * 1.9) + this.glow * 1.8 + o; this.th.uniforms.t.value = t; this.th.uniforms.k.value = (1 + this.glow * 2) * (1 + o * 2) * (1 - smooth(3, 5, o)); }
}
/** Splinters thrown out when ice lets go. */
class Burst {
  private pts: Points; private vel: Float32Array; private age = 9; private mat: PointsMaterial; private n: number;
  constructor(ctx: WorldContext) { this.n = Math.round(160 * (ctx.density > 0.6 ? 1 : 0.6)); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.n * 3), 3)); this.vel = new Float32Array(this.n * 3); this.mat = new PointsMaterial({ size: 0.11, transparent: true, depthWrite: false, blending: AdditiveBlending }); this.mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', 'vec2 q = abs(gl_PointCoord - .5); if (q.x * 1.7 + q.y > .5) discard;\n#include <clipping_planes_fragment>'); }; this.pts = new Points(g, this.mat); this.pts.frustumCulled = false; this.pts.visible = false; ctx.add(this.pts); }
  fire(p: Vector3, color: string, s: number) { const P = this.pts.geometry.getAttribute('position') as BufferAttribute; for (let i = 0; i < this.n; i++) { const a = Math.random() * 6.28, y = Math.random() * 2 - 1, r = Math.sqrt(1 - y * y), v = (2 + Math.random() * 5) * Math.sqrt(s); P.setXYZ(i, p.x, p.y, p.z); this.vel.set([Math.cos(a) * r * v, y * v + 1.5, Math.sin(a) * r * v], i * 3); } this.mat.color.set(color).multiplyScalar(2); this.mat.size = 0.1 * Math.sqrt(s); this.age = 0; this.pts.visible = true; }
  update(dt: number) { if (this.age > 3.5) { this.pts.visible = false; return; } this.age += dt; const P = this.pts.geometry.getAttribute('position') as BufferAttribute, k = Math.exp(-1.6 * dt); for (let i = 0; i < this.n; i++) { const j = i * 3; this.vel[j] *= k; this.vel[j + 1] = this.vel[j + 1] * k - 0.7 * dt; this.vel[j + 2] *= k; P.setXYZ(i, P.getX(i) + this.vel[j] * dt, P.getY(i) + this.vel[j + 1] * dt, P.getZ(i) + this.vel[j + 2] * dt); } P.needsUpdate = true; this.mat.opacity = 1 - smooth(1, 3.5, this.age); }
}
