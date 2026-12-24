/** First-person body: walks, climbs steps, jumps, swims, flies, and can stand on any "down". */
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { Physics, GroundHit, HeightFn } from './physics';
import type { Input } from './input';
import { clamp, damp } from './rng';

export interface PlayerTuning { walk: number; sprint: number; jump: number; gravity: number; accel: number; airControl: number; swim: number; fly: number; maxFall: number; fov: number }
export const DEFAULT_TUNING: PlayerTuning = { walk: 4.6, sprint: 8.6, jump: 6.2, gravity: 17, accel: 11, airControl: 0.35, swim: 4.4, fly: 14, maxFall: 45, fov: 70 };
const RADIUS = 0.32, EYE = 1.62, TALL = 1.75, LEG = 0.46;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

export class Player {
  /** Feet, in the coordinates of the current frame: the world, or straightened train space aboard. */
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  yaw = 0; pitch = 0;
  readonly up = new Vector3(0, 1, 0);
  /** Turns world up into the player's up. */
  readonly tilt = new Quaternion();
  grounded = false; mode: 'walk' | 'swim' | 'fly' = 'walk';
  ground: GroundHit | null = null;
  physics!: Physics;
  aboard = false;
  tuning: PlayerTuning = { ...DEFAULT_TUNING };
  /** Which way is up at a point. Set it to walk on spheres, walls or ceilings. */
  gravityField: ((p: Vector3, out: Vector3) => Vector3) | null = null;
  /** Below this height the player is put back on safe ground. */
  killY = -200;
  /** World mechanics may hold the body still (riding, sitting). Looking still works. */
  frozen = false;
  onStep?: (tag: string | undefined, sprint: boolean) => void;
  onLand?: (speed: number) => void;
  onFall?: () => void;
  readonly safe = new Vector3();
  /** On top of the terrain, not in a room under it. */
  private over: HeightFn | null = null;
  private held = false; private wedged = 0;
  private carried = new Vector3(); private wasOn = false;
  private wantFly = false; private bob = 0; private bobAmp = 0; private eyeDrop = 0; private stepDist = 0; private coyote = 0; private jumpBuf = 0; private safeT = 0;
  private eyeY = 0; private kick = 0;

  reset(tuning = true) { if (tuning) this.tuning = { ...DEFAULT_TUNING }; this.gravityField = null; this.mode = 'walk'; this.wantFly = false; this.up.set(0, 1, 0); this.tilt.identity(); this.velocity.set(0, 0, 0); this.killY = -200; this.frozen = false; this.kick = 0; this.carried.set(0, 0, 0); this.wasOn = false; }
  /** Free flight in the look direction (gliding suits, zero gravity). Turn off to fall again. */
  setFlying(on: boolean) { this.wantFly = on; }
  teleport(p: Vector3 | [number, number, number], look?: Vector3 | [number, number, number]) {
    if (Array.isArray(p)) this.position.set(...p); else this.position.copy(p);
    this.velocity.set(0, 0, 0); this.safe.copy(this.position); this.eyeDrop = 0; this.grounded = false; this.ground = null; this.carried.set(0, 0, 0); this.wasOn = false; this.wedged = 0; this.over = this.physics?.topAt(this.position) ?? null;
    if (look) this.lookAt(Array.isArray(look) ? new Vector3(...look) : look);
  }
  lookAt(t: Vector3) {
    const d = t.clone().sub(this.position).addScaledVector(this.up, -EYE).applyQuaternion(this.tilt.clone().invert());
    this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  }
  forward(out = new Vector3()) { return out.set(0, 0, -1).applyAxisAngle(X, this.pitch).applyAxisAngle(Y, this.yaw).applyQuaternion(this.tilt); }
  /** Throw the player: jump pads, geysers, gusts. */
  launch(v: Vector3) { this.velocity.copy(v); this.grounded = false; this.coyote = 0; this.position.addScaledVector(this.up, 0.06); }

  /** first and frame: a long frame is walked in several short steps, but platforms move once a frame. */
  update(dt: number, input: Input, first = true, frame = dt) {
    this.yaw -= input.look.x; this.pitch = clamp(this.pitch - input.look.y, -1.5, 1.5);
    const before = this.position.clone();
    if (this.gravityField) {
      const u = this.gravityField(this.position, new Vector3()).normalize();
      const turn = new Quaternion().setFromUnitVectors(this.up, u); const part = new Quaternion().slerp(turn, 1 - Math.exp(-9 * dt));
      this.tilt.premultiply(part).normalize(); this.up.copy(Y).applyQuaternion(this.tilt);
    } else if (this.up.y < 0.99999) {
      // The field is gone: ease back upright, keeping the view where it was.
      const turn = this.up.y < -0.999 ? new Quaternion().setFromAxisAngle(X, 0.05) : new Quaternion().slerp(new Quaternion().setFromUnitVectors(this.up, Y), 1 - Math.exp(-6 * dt));
      this.tilt.premultiply(turn).normalize(); this.up.copy(Y).applyQuaternion(this.tilt); if (this.up.y > 0.9999) { const f = new Vector3(0, 0, -1).applyAxisAngle(Y, this.yaw).applyQuaternion(this.tilt); this.yaw = Math.atan2(-f.x, -f.z); this.up.copy(Y); this.tilt.identity(); }
    }
    const t = this.tuning, up = this.up, P = this.physics;
    // Ride whatever is underfoot.
    const c = this.ground?.collider; if (this.grounded) {
      if (c?.delta && first) {
        const p0 = this.position.clone(); this.position.applyMatrix4(c.delta); this.carried.copy(this.position).sub(p0).divideScalar(Math.max(frame, 1e-4)); if (this.carried.lengthSq() > 3600) this.carried.set(0, 0, 0);
        const e = c.delta.elements, f = new Vector3(e[0], e[1], e[2]).applyQuaternion(this.tilt.clone().invert()); this.yaw += Math.atan2(-f.z, f.x); before.copy(this.position);
      } else if (!c?.delta) this.carried.set(0, 0, 0);
    }
    if (this.frozen) { this.velocity.set(0, 0, 0); return; }

    const surf = P.water?.(this.position) ?? null, depth = surf === null ? -1 : surf - this.position.y;
    const mode = this.wantFly ? 'fly' : depth > 1.15 || (this.mode === 'swim' && depth > 0.95) ? 'swim' : 'walk';
    if (mode !== this.mode) this.mode = mode;
    const run = input.sprint ? t.sprint : t.walk;
    const f = new Vector3(0, 0, -1).applyAxisAngle(Y, this.yaw).applyQuaternion(this.tilt), r = new Vector3(1, 0, 0).applyAxisAngle(Y, this.yaw).applyQuaternion(this.tilt);
    if (this.mode !== 'walk') {
      const look = this.forward(), sp = (this.mode === 'fly' ? t.fly : t.swim) * (input.sprint ? 1.7 : 1);
      const want = look.multiplyScalar(input.move.y).addScaledVector(r, input.move.x).multiplyScalar(sp);
      want.addScaledVector(up, ((input.jump ? 1 : 0) - (input.down ? 1 : 0)) * sp * 0.8);
      if (this.mode === 'swim' && want.lengthSq() < 0.01) want.y = clamp((depth - 1.35) * 1.2, -1, 1);
      this.velocity.lerp(want, 1 - Math.exp(-3.2 * dt));
      if (this.mode === 'swim' && depth < 1.4 && input.jump) this.velocity.y = Math.max(this.velocity.y, 4.6);
      this.grounded = false;
    } else {
      const want = f.multiplyScalar(input.move.y).addScaledVector(r, input.move.x).multiplyScalar(run * (depth > 0.5 ? 0.6 : 1));
      // Leaving a moving platform keeps its speed; in the air you steer relative to it.
      if (!this.grounded) { if (this.wasOn) this.velocity.add(this.carried); want.add(this.carried).addScaledVector(up, -this.carried.dot(up)); } this.wasOn = false;
      const vUp = this.velocity.dot(up), flat = this.velocity.clone().addScaledVector(up, -vUp);
      const k = this.grounded ? t.accel : t.accel * t.airControl * (want.lengthSq() > 0.01 ? 1 : 0.15);
      flat.lerp(want, 1 - Math.exp(-k * dt));
      this.coyote = this.grounded ? 0.12 : this.coyote - dt; this.jumpBuf = input.pressed.jump ? 0.14 : this.jumpBuf - dt;
      let v = vUp;
      if (this.jumpBuf > 0 && this.coyote > 0) { v = t.jump + Math.max(0, this.grounded ? this.carried.dot(up) : 0); if (this.grounded) flat.add(this.carried).addScaledVector(up, -this.carried.dot(up)); this.grounded = false; this.coyote = 0; this.jumpBuf = 0; }
      else if (!this.grounded) v = Math.max(-t.maxFall, v - t.gravity * (v > 0 && !input.jump ? 1.6 : 1) * dt); else v = Math.min(0, v);
      this.velocity.copy(flat).addScaledVector(up, v);
    }
    // Move in small steps so nothing thin is jumped through.
    const dist = this.velocity.length() * dt, n = Math.max(1, Math.ceil(dist / 0.22)), h = dt / n, was = this.grounded, fall = -this.velocity.dot(up);
    for (let i = 0; i < n; i++) this.move(h, was);
    this.wasOn = was && !this.grounded && this.velocity.dot(up) < t.jump * 0.8 && this.carried.lengthSq() > 0;
    const moved = this.position.distanceTo(before);
    if (this.grounded && !was && this.mode === 'walk') { if (fall > 3) { this.eyeDrop = Math.min(0.35, fall * 0.022); this.onLand?.(fall); } const b = this.ground?.collider?.bounce; if (b) this.launch(this.velocity.clone().addScaledVector(up, b)); }
    // Wedged and pushing for over a second: back to the last good ground.
    this.wedged = this.held && !this.ground && input.move.x ** 2 + input.move.y ** 2 > 0.05 && moved < 0.006 ? this.wedged + dt : 0; if (this.wedged > 1.1 && !this.aboard) { const s = this.safe.clone(); this.teleport(s); }
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.grounded && moved > 0.001) { this.stepDist += moved; const stride = input.sprint ? 2.5 : 1.75; if (this.stepDist > stride) { this.stepDist = 0; this.onStep?.(this.ground?.collider?.tag, input.sprint); } this.bob += moved * (Math.PI / stride) * 1; }
    this.bobAmp = damp(this.bobAmp, this.grounded ? clamp(speed / t.sprint) : 0, 8, dt); this.eyeDrop = damp(this.eyeDrop, 0, 9, dt); this.kick = damp(this.kick, input.sprint && speed > t.walk * 1.1 ? 1 : 0, 4, dt);
    this.safeT += dt; if (this.grounded && this.safeT > 1 && (this.ground?.normal.dot(up) ?? 0) > 0.85 && !c?.delta) { this.safeT = 0; this.safe.copy(this.position); }
    if (this.position.y < this.killY && !this.aboard) { this.position.copy(this.safe); this.velocity.set(0, 0, 0); this.onFall?.(); }
  }
  private move(h: number, was: boolean) {
    const up = this.up, P = this.physics, old = this.position.clone();
    this.position.addScaledVector(this.velocity, h);
    const a = this.position.clone().addScaledVector(up, LEG + RADIUS), b = this.position.clone().addScaledVector(up, TALL - RADIUS);
    const push = P.resolve(a, b, RADIUS);
    if (push.lengthSq() > 0) { this.position.add(push); const nn = push.clone().normalize(), into = this.velocity.dot(nn); if (into < 0) this.velocity.addScaledVector(nn, -into); }
    // Resting on edges (a narrow gap, a steep V): held up by the body, not the feet.
    this.held = push.lengthSq() > 1e-9 && push.dot(up) > push.length() * 0.6;
    const rising = this.velocity.dot(up) > 0.5;
    const g = P.ground(this.position, up, LEG + RADIUS, this.mode === 'walk' && was && !rising ? 0.42 : 0.03, this.over);
    this.grounded = false;
    if (!g && this.held && !rising && this.mode === 'walk') { this.grounded = true; this.ground = null; return; }
    if (!g) { this.ground = null; this.over = up.y > 0.99 ? P.topAt(this.position) : null; return; }
    const slope = g.normal.dot(up), gap = this.position.clone().sub(g.point).dot(up);
    if (gap <= 0.03 || (was && !rising && this.mode === 'walk')) {
      if (slope < 0.62) {
        // Too steep to stand on: no climbing, slide off.
        const out = g.normal.clone().addScaledVector(up, -slope); if (out.lengthSq() > 1e-6) out.normalize();
        if (gap < 0) { const rise = -gap; if (rise > 0.02) { this.position.copy(old); const into = this.velocity.dot(out); if (into < 0) this.velocity.addScaledVector(out, -into); this.position.addScaledVector(this.velocity, h * 0.5); const g2 = P.ground(this.position, up, LEG + RADIUS, 0.1); if (g2) { const k = g2.point.clone().sub(this.position).dot(up); if (k > 0) this.position.addScaledVector(up, k); } } else this.position.addScaledVector(up, rise); }
        this.velocity.addScaledVector(out, 9 * h); this.ground = g; this.over = P.topAt(this.position); return;
      }
      if (rising && gap > -0.02) { this.ground = null; return; }
      this.position.addScaledVector(up, -gap); this.eyeY += gap;
      this.grounded = this.mode === 'walk'; this.ground = g;
      const v = this.velocity.dot(up); if (v < 0) this.velocity.addScaledVector(up, -v);
    } else this.ground = null;
    this.over = up.y > 0.99 ? P.topAt(this.position) : null;
  }
  /** Eye in the current frame, with step smoothing and a slight sway. */
  eye(outP: Vector3, outQ: Quaternion, dt: number) {
    this.eyeY = damp(clamp(this.eyeY, -0.6, 0.6), 0, 13, dt);
    const s = Math.sin(this.bob), k = this.bobAmp * 0.032;
    outP.copy(this.position).addScaledVector(this.up, EYE + this.eyeY - this.eyeDrop + Math.abs(s) * k * 1.2 - k * 0.6);
    outQ.copy(this.tilt).multiply(new Quaternion().setFromAxisAngle(Y, this.yaw)).multiply(new Quaternion().setFromAxisAngle(X, this.pitch));
    outP.add(new Vector3(Math.cos(this.bob) * k * 0.5, 0, 0).applyQuaternion(outQ));
  }
  fov(cam: PerspectiveCamera, dt: number) { const portrait = cam.aspect < 1 ? 10 : 0; const want = this.tuning.fov + portrait + this.kick * 5; if (Math.abs(cam.fov - want) > 0.05) { cam.fov = damp(cam.fov, want, 6, dt); cam.updateProjectionMatrix(); } }
}
