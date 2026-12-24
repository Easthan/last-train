/** The mechanic: your voice freezes into a road, and its ring of light finds other voices. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, midi, smooth, type Collider, type WorldContext } from '../../src/core';
import { iceMat, PULSES, pulseU } from './ice';
import { callSound, crackle } from './sound';

const RIBS = 36, GAP = 0.78, LIFE = 19, WIDTH = 2.5;
interface Road { mesh: InstancedMesh; on: boolean; age: number; len: number; from: Vector3; dir: Vector3; q: Quaternion; c: Collider | null; note: number; lit: Float32Array; last: number; hold: number; hue: number }
export interface Call { at: Vector3; dir: Vector3; radius: number; max: number; id: number; far: boolean }
const PENTA = [0, 2, 3, 5, 7, 10];

/** A rib is one swing of a sound wave: a bow of ice, broad where you tread and drawn out to a blade at each tip. */
function rib(): BufferGeometry {
  const n = 16, P: number[] = [], C: number[] = [], I: number[] = [], c = new Color(), a = new Color('#5aa4dc'), b = new Color('#f4fdff');
  for (let i = 0; i <= n; i++) { const x = (i / n) * 2 - 1, k = Math.abs(x), out = Math.max(0, k - 0.5) / 0.5, X = x * (1.9 + 0.25 * out), y = 0.95 * Math.pow(out, 1.7), d = 0.34 * (1 - Math.pow(out, 1.25) * 0.88), t = 0.1 * (1 - out * 0.75), lean = 0.32 * out * out; for (const [dy, dz] of [[0, -d], [0, d], [-t, d * 0.8], [-t - 0.1 * (1 - out), 0], [-t, -d * 0.8]]) { P.push(X, y + dy, dz - lean); c.copy(a).lerp(b, 0.25 + 0.75 * out); if (dy < 0) c.multiplyScalar(0.7); C.push(c.r, c.g, c.b); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const p = i * 5 + j, q = i * 5 + ((j + 1) % 5); I.push(p, q, q + 5, p, q + 5, p + 5); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals(); return f;
}
export class Caller {
  roads: Road[] = []; private live: Call[] = []; private slot = 0; private cool = 0; private n = 0; calls = 0; onCall: ((c: Call) => void)[] = []; onFront: ((c: Call, from: number) => void)[] = [];
  /** Lets a place answer a call in its own way instead of laying a road. Return true to stop the road. */
  claims: ((p: Vector3, dir: Vector3) => boolean)[] = [];
  private box = new BoxGeometry(1, 1, 1); private M = new Matrix4(); private P = new Vector3(); private S = new Vector3(); private Q = new Quaternion(); private col = new Color(); private btn: HTMLElement | null = null; lastNote = 62;
  constructor(private ctx: WorldContext, private root = 62) {
    const geo = ctx.stream.share(rib()), mat = ctx.stream.share(iceMat({ inner: 0.7, rim: 1.0, seam: 0.3, flatShading: true })); ctx.track(this.box);
    for (let i = 0; i < 6; i++) { const mesh = new InstancedMesh(geo, mat, RIBS); mesh.frustumCulled = false; mesh.visible = false; mesh.castShadow = false; for (let k = 0; k < RIBS; k++) mesh.setColorAt(k, this.col.set('#fff')); ctx.add(mesh); this.roads.push({ mesh, on: false, age: 0, len: 0, from: new Vector3(), dir: new Vector3(), q: new Quaternion(), c: null, note: 0, lit: new Float32Array(RIBS), last: -1, hold: 0, hue: 0 }); }
    const b = document.createElement('button'); b.className = 'round'; b.setAttribute('aria-label', 'Call out'); b.style.cssText = 'position:absolute;right:calc(108px + env(safe-area-inset-right));bottom:calc(30px + env(safe-area-inset-bottom));width:70px;height:70px;pointer-events:auto;display:none';
    b.innerHTML = '<svg viewBox="0 0 24 24" style="width:36px;height:36px"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.5v3"/></svg>'; b.onpointerdown = (e) => { e.preventDefault(); ctx.game.input.press('alt'); }; ctx.hud.root.appendChild(b); ctx.track(() => b.remove()); this.btn = b;
  }
  get canCall() { const g = this.ctx.game; return !g.player.aboard && !g.inTrain && g.travel.space === (this.ctx as unknown); }
  /** Send light and sound out from a point, without a road. */
  pulse(at: Vector3, strength = 1, max = 150, far = false): Call { const c: Call = { at: at.clone(), dir: new Vector3(), radius: 0, max, id: this.slot, far }; this.live = this.live.filter((x) => x.id !== this.slot); pulseU.hP.value[this.slot].set(at.x, at.y, at.z, 0); pulseU.hS.value[this.slot] = strength; this.slot = (this.slot + 1) % PULSES; this.live.push(c); return c; }
  call(toward?: Vector3): boolean {
    if (this.cool > 0 || !this.canCall) return false; this.cool = 0.75; this.calls++; const p = this.ctx.player, look = p.forward(), eye = p.position.clone().setY(p.position.y + 1.5); if (toward) look.copy(toward).sub(eye).normalize();
    const pitch = Math.asin(clamp(look.y, -1, 1)), deg = PENTA[((this.n = Math.round(clamp((pitch + 0.6) / 1.2) * 11)) % 6)] + 12 * Math.floor(this.n / 6); this.lastNote = this.root - 5 + deg; callSound(this.ctx.audio, this.lastNote);
    const c = this.pulse(eye, 1); c.dir.copy(look); this.onCall.forEach((f) => f(c)); if (!toward && !this.claims.some((f) => f(eye, look))) this.lay(look, pitch); return true;
  }
  private lay(look: Vector3, pitch: number) {
    const p = this.ctx.player, r = this.roads.find((x) => !x.on) ?? this.roads.reduce((a, b) => (a.age > b.age ? a : b)); this.drop(r); let a = Math.abs(pitch) < 0.13 ? 0 : clamp(pitch - Math.sign(pitch) * 0.05, -0.62, 0.6);
    const flat = new Vector3(look.x, 0, look.z); if (flat.lengthSq() < 1e-4) flat.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); flat.normalize(); if (p.grounded && a < 0 && this.ctx.physics.ground(p.position.clone().addScaledVector(flat, 1.6), p.up, 0.5, 0.7)) a = 0;
    r.dir.copy(flat).multiplyScalar(Math.cos(a)).setY(Math.sin(a)); r.from.copy(p.position).addScaledVector(flat, -0.7); r.from.y += p.grounded ? 0.02 : -0.12; const right = new Vector3().crossVectors(flat, new Vector3(0, 1, 0)), up = new Vector3().crossVectors(right, r.dir); r.q.setFromRotationMatrix(this.M.makeBasis(right, up, r.dir.clone().negate()));
    let len = RIBS * GAP; const h = this.ctx.physics.raycast(p.position.clone().setY(p.position.y + 1.1), r.dir, len); if (h) len = Math.max(2.4, h.distance + 0.3);
    r.len = len; r.on = true; r.age = 0; r.hold = 0; r.hue = clamp((pitch + 0.5) / 1.1) * 0.5; r.note = this.lastNote; r.last = -1; r.lit.fill(1); r.mesh.visible = true;
    const mid = r.from.clone().addScaledVector(r.dir, len / 2).addScaledVector(up, -0.16); r.c = this.ctx.physics.addGeometry(this.box, new Matrix4().compose(mid, r.q, new Vector3(WIDTH, 0.3, len)), { tag: 'glass' }); this.pose(r);
  }
  private drop(r: Road) { if (r.c) { this.ctx.physics.remove(r.c); r.c = null; } r.on = false; r.mesh.visible = false; }
  private pose(r: Road) {
    const n = Math.min(RIBS, Math.ceil(r.len / GAP)); for (let k = 0; k < RIBS; k++) {
      const f = (k + 0.5) * GAP, grow = k < n ? smooth(0, 0.22, r.age - k * 0.016) : 0, over = 1 + 0.5 * Math.sin(Math.min(1, Math.max(0, (r.age - k * 0.016) / 0.5)) * Math.PI), fall = Math.max(0, r.age - (LIFE - 2.2) - k * 0.055), wave = Math.abs(Math.sin(k * 0.42 + r.note)), g = grow * (1 - smooth(0.5, 1.5, fall));
      this.P.copy(r.from).addScaledVector(r.dir, f); this.P.y -= 4.5 * fall * fall; this.S.set(1 + wave * 0.32, g * over * (0.55 + wave * 0.75), g); if (g <= 0) this.S.setScalar(0); r.mesh.setMatrixAt(k, this.M.compose(this.P, r.q, this.S)); const L = r.lit[k]; r.mesh.setColorAt(k, this.col.setHSL(0.56 - r.hue * 0.62 + (r.hue > 0.7 ? 1 : 0), 0.8, 0.66).multiplyScalar(1.25 + L * 1.9));
    } r.mesh.instanceMatrix.needsUpdate = true; r.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number) {
    const { ctx } = this, p = ctx.player; this.cool -= dt; if (this.btn) this.btn.style.display = this.canCall && ctx.game.input.device === 'touch' ? 'grid' : 'none'; if (ctx.game.input.pressed.alt && this.canCall) this.call();
    for (const c of this.live) { const was = c.radius; c.radius += dt * (c.far ? 190 : 46 + c.radius * 0.35); const k = clamp(1 - c.radius / c.max); pulseU.hP.value[c.id].w = c.radius; pulseU.hS.value[c.id] = Math.sqrt(k) * (c.far ? 1.5 : 1.15); this.onFront.forEach((f) => f(c, was)); } this.live = this.live.filter((c) => { if (c.radius < c.max) return true; pulseU.hS.value[c.id] = 0; return false; });
    for (const r of this.roads) { if (!r.on) continue; r.age += dt;
      if (r.c && p.grounded && p.ground?.collider === r.c) { const k = clamp(Math.floor(this.P.copy(p.position).sub(r.from).dot(r.dir) / GAP), 0, RIBS - 1), step = Math.floor(k / 2); if (step !== r.last) { r.last = step; r.lit[k] = 1.6; r.lit[Math.min(RIBS - 1, k + 1)] = 1.2; ctx.audio.fm(midi(r.note + 12 + PENTA[step % 6] + 12 * (Math.floor(step / 6) % 2)), { dur: 1.6, gain: 0.07, ratio: 3, index: 0.8, to: ctx.audio.sfx, reverb: 0.7 }); } /* It holds a little longer for whoever is still on it. */ if (r.age > LIFE - 2.4 && r.hold < 7) { r.hold += dt; r.age = LIFE - 2.4; } }
      if (r.c && r.age > LIFE - 0.5) { ctx.physics.remove(r.c); r.c = null; crackle(ctx.audio, ctx.audio.now, ctx.audio.sfx, 8, 0.03); }
      for (let k = 0; k < RIBS; k++) r.lit[k] *= Math.exp(-3 * dt); if (r.age > LIFE + 2.6) this.drop(r); else if (r.age < 2 || r.age > LIFE - 2.4 || (p.position.distanceToSquared(r.from) < 1600)) this.pose(r); }
  }
}
