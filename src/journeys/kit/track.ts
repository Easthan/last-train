import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp } from './rand';

const STEP = 4;
export interface Frame { p: Vector3; fwd: Vector3; up: Vector3; right: Vector3; quat: Quaternion }

/**
 * Lays a path by steering, like a pen: each go() eases in and out of its curve, so
 * joints are always smooth. Yaw is about the world's vertical unless `local` is set.
 */
export class Track {
  points: Vector3[] = [new Vector3()];
  ups: Vector3[] = [new Vector3(0, 1, 0)];
  length = 0;
  private q = new Quaternion();
  private bank = 0;
  private grid = new Map<string, number[]>();

  /**
   * Angles in degrees over `len` metres. yaw > 0 turns left, pitch > 0 climbs,
   * roll > 0 leans left (the left windows look down) and stays until undone.
   * bank leans during this stretch only.
   */
  go(len: number, o: { yaw?: number; pitch?: number; roll?: number; bank?: number; local?: boolean } = {}): this {
    const n = Math.max(2, Math.round(len / STEP)), ds = len / n, R = Math.PI / 180;
    const roll0 = this.bank;
    const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
    // A flat-topped rate: eased ends, constant middle, so long curves stay gentle.
    const I = (t: number) => { const k = 0.25; const g = (x: number) => (x < k ? ease(x / k) : x > 1 - k ? ease((1 - x) / k) : 1); void g; const c = 1 / (1 - k); if (t < k) return c * k * intEase(t / k); if (t <= 1 - k) return c * (k * 0.5 + (t - k)); return 1 - c * k * intEase((1 - t) / k); };
    const Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), dq = new Quaternion(), f = new Vector3();
    for (let i = 1; i <= n; i++) {
      const w = I(i / n) - I((i - 1) / n);
      if (o.yaw) { dq.setFromAxisAngle(Y, o.yaw * R * w); if (o.local) this.q.multiply(dq); else this.q.premultiply(dq); }
      if (o.pitch) { dq.setFromAxisAngle(X, o.pitch * R * w); this.q.multiply(dq); }
      this.q.normalize();
      f.set(0, 0, -1).applyQuaternion(this.q);
      this.points.push(this.points[this.points.length - 1].clone().addScaledVector(f, ds));
      const t = i / n, b = roll0 + (o.roll ?? 0) * ease(t) + (o.bank ?? 0) * Math.sin(Math.PI * t) ** 2;
      this.ups.push(new Vector3(0, 1, 0).applyQuaternion(this.q).applyAxisAngle(f, -b * R));
    }
    this.bank = roll0 + (o.roll ?? 0);
    this.length = 0;
    for (let i = 1; i < this.points.length; i++) this.length += this.points[i].distanceTo(this.points[i - 1]);
    this.grid.clear();
    return this;
  }

  get end(): Vector3 { return this.points[this.points.length - 1]; }

  at(s: number): Frame {
    const n = this.points.length - 1, x = clamp(s / this.length) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
    const P = this.points, p = P[i].clone().lerp(P[i + 1], t);
    const a = P[i + 1].clone().sub(P[Math.max(0, i - 1)]).normalize();
    const b = P[Math.min(n, i + 2)].clone().sub(P[i]).normalize();
    const fwd = a.lerp(b, t).normalize();
    const up = this.ups[i].clone().lerp(this.ups[i + 1], t);
    const right = new Vector3().crossVectors(fwd, up).normalize();
    up.crossVectors(right, fwd).normalize();
    const quat = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, fwd.clone().negate()));
    return { p, fwd, up, right, quat };
  }
  /** A point x metres right of, y above and z behind the track at s, in the train's own (banked) frame. */
  off(s: number, x: number, y: number, z = 0): Vector3 {
    const f = this.at(s);
    return f.p.addScaledVector(f.right, x).addScaledVector(f.up, y).addScaledVector(f.fwd, -z);
  }
  /** The same with y along the world's vertical and x level, ignoring bank. */
  offFlat(s: number, x: number, y: number): Vector3 {
    const f = this.at(s), r = new Vector3(-f.fwd.z, 0, f.fwd.x).normalize();
    return f.p.addScaledVector(r, x).add(new Vector3(0, y, 0));
  }

  /** Nearest track sample in plan view (x,z): horizontal distance, track height and s. Infinity beyond 200 m or so. */
  near(x: number, z: number): { d: number; y: number; s: number } {
    const C = 100;
    if (!this.grid.size) this.points.forEach((p, i) => { const k = `${Math.floor(p.x / C)},${Math.floor(p.z / C)}`; const g = this.grid.get(k); if (g) g.push(i); else this.grid.set(k, [i]); });
    let best = Infinity, bi = -1;
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const i of this.grid.get(`${cx + a},${cz + b}`) ?? []) {
      const p = this.points[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; bi = i; }
    }
    if (bi < 0) return { d: Infinity, y: 0, s: 0 };
    return { d: Math.sqrt(best), y: this.points[bi].y, s: (bi / (this.points.length - 1)) * this.length };
  }
  /** Distance in 3D from p to the track. */
  dist(p: Vector3): number {
    let b = Infinity;
    for (let i = 0; i < this.points.length; i += 2) b = Math.min(b, this.points[i].distanceToSquared(p));
    return Math.sqrt(b);
  }
}
// Integral of the quintic ease from 0 to x.
function intEase(x: number) { return x ** 6 - 3 * x ** 5 + 2.5 * x ** 4; }
