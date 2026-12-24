/**
 * RailPath: a smooth, arc-length parameterised rail in 3D.
 *
 * Centripetal Catmull-Rom through the nodes, resampled every STEP metres, with
 * a full orientation frame at each sample. Loops, rolls and vertical drops work.
 */
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three';

export type RailKind = 'rails' | 'none' | 'water' | 'light';

export interface RailNode {
  p: [number, number, number];
  /** Which way is up for the train here. Omit for "as level as possible". */
  up?: [number, number, number];
  /** Extra bank in radians, positive leans right (clockwise seen from behind). */
  roll?: number;
  /** Cruising speed in m/s. */
  speed?: number;
  /** Look of the track from this node on. 'none' means the train is flying. */
  rail?: RailKind;
}

const STEP = 2;
const WORLD_UP = new Vector3(0, 1, 0);

const _t = new Vector3();
const _u = new Vector3();
const _r = new Vector3();
const _q = new Quaternion();
const _p = new Vector3();

/** Anything the train can run along. RailPath is one; joinPaths makes one of two. */
export interface PathLike {
  readonly length: number;
  point(s: number, out?: Vector3): Vector3;
  tangent(s: number, out?: Vector3): Vector3;
  up(s: number, out?: Vector3): Vector3;
  pose(s: number, out?: Matrix4): Matrix4;
  speed(s: number): number;
  rail(s: number): RailKind;
}

/** Two paths end to end: a world's arrival and its departure. */
export function joinPaths(a: PathLike, b: PathLike): PathLike {
  const L = a.length;
  return {
    length: L + b.length,
    point: (s, o) => (s <= L ? a.point(s, o) : b.point(s - L, o)),
    tangent: (s, o) => (s <= L ? a.tangent(s, o) : b.tangent(s - L, o)),
    up: (s, o) => (s <= L ? a.up(s, o) : b.up(s - L, o)),
    pose: (s, o) => (s <= L ? a.pose(s, o) : b.pose(s - L, o)),
    speed: (s) => (s <= L ? a.speed(s) : b.speed(s - L)),
    rail: (s) => (s < L ? a.rail(s) : b.rail(s - L)),
  };
}

export class RailPath implements PathLike {
  readonly length: number;
  readonly nodes: RailNode[];
  /** Arc length at each node. */
  readonly nodeS: number[] = [];
  private n: number;
  private step: number;
  private pos: Float64Array;
  private tan: Float64Array;
  private ups: Float64Array;
  private spd: Float32Array;

  constructor(nodes: RailNode[], defaultSpeed = 40) {
    if (nodes.length < 2) throw new Error('RailPath needs at least 2 nodes');
    this.nodes = nodes;
    const pts = nodes.map((n) => new Vector3(...n.p));
    const curve = new CatmullRomCurve3(pts, false, 'centripetal');

    // Dense sampling in curve parameter, then resample by true arc length.
    const segs = nodes.length - 1;
    let rough = 0;
    for (let i = 0; i < segs; i++) rough += pts[i].distanceTo(pts[i + 1]);
    const per = Math.max(12, Math.min(400, Math.ceil(rough / segs / 0.75)));
    const dn = segs * per;
    const dp = new Float64Array((dn + 1) * 3);
    const ds = new Float64Array(dn + 1);
    for (let i = 0; i <= dn; i++) {
      curve.getPoint(i / dn, _p);
      dp[i * 3] = _p.x;
      dp[i * 3 + 1] = _p.y;
      dp[i * 3 + 2] = _p.z;
      if (i)
        ds[i] =
          ds[i - 1] +
          Math.hypot(_p.x - dp[i * 3 - 3], _p.y - dp[i * 3 - 2], _p.z - dp[i * 3 - 1]);
    }
    for (let i = 0; i <= segs; i++) this.nodeS.push(ds[i * per]);

    this.length = ds[dn];
    this.n = Math.max(2, Math.round(this.length / STEP));
    this.step = this.length / this.n;
    const N = this.n + 1;
    this.pos = new Float64Array(N * 3);
    this.tan = new Float64Array(N * 3);
    this.ups = new Float64Array(N * 3);
    this.spd = new Float32Array(N);

    let j = 0;
    for (let i = 0; i < N; i++) {
      const s = Math.min(this.length, i * this.step);
      while (j < dn - 1 && ds[j + 1] < s) j++;
      const f = (s - ds[j]) / Math.max(1e-9, ds[j + 1] - ds[j]);
      for (let k = 0; k < 3; k++)
        this.pos[i * 3 + k] = dp[j * 3 + k] + (dp[j * 3 + 3 + k] - dp[j * 3 + k]) * f;
    }
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1) * 3;
      const b = Math.min(N - 1, i + 1) * 3;
      _t.set(
        this.pos[b] - this.pos[a],
        this.pos[b + 1] - this.pos[a + 1],
        this.pos[b + 2] - this.pos[a + 2],
      ).normalize();
      _t.toArray(this.tan, i * 3);
    }
    this.buildUps(defaultSpeed);
    if (!nodes.some((n) => n.up || n.roll)) this.lean();
  }

  private buildUps(defaultSpeed: number) {
    const N = this.n + 1;
    const prevUp = new Vector3();
    const prevT = new Vector3();
    let seg = 0;
    const want = new Vector3();
    const a = new Vector3();
    const b = new Vector3();
    for (let i = 0; i < N; i++) {
      const s = i * this.step;
      while (seg < this.nodes.length - 2 && this.nodeS[seg + 1] <= s) seg++;
      const n0 = this.nodes[seg];
      const n1 = this.nodes[seg + 1];
      let f = (s - this.nodeS[seg]) / Math.max(1e-6, this.nodeS[seg + 1] - this.nodeS[seg]);
      f = Math.min(1, Math.max(0, f));
      const e = f * f * (3 - 2 * f);
      _t.fromArray(this.tan, i * 3);

      // Carry the previous up along the curve.
      if (i === 0) {
        want.copy(n0.up ? _u.fromArray(n0.up) : WORLD_UP);
        if (Math.abs(want.dot(_t)) > 0.98 * want.length()) want.set(0, 0, _t.y > 0 ? 1 : -1);
        want.addScaledVector(_t, -want.dot(_t)).normalize();
        prevUp.copy(want);
      } else {
        _q.setFromUnitVectors(prevT, _t);
        prevUp.applyQuaternion(_q).addScaledVector(_t, -prevUp.dot(_t)).normalize();
      }

      // The up asked for: explicit ups, else world up where the track is not steep.
      let strength: number;
      if (n0.up || n1.up) {
        a.copy(n0.up ? _u.fromArray(n0.up).normalize() : n1.up ? prevUp : WORLD_UP);
        b.copy(n1.up ? _u.fromArray(n1.up).normalize() : prevUp);
        want.copy(a).lerp(b, e);
        if (want.lengthSq() < 0.02) want.copy(prevUp);
        want.addScaledVector(_t, -want.dot(_t));
        strength = want.length() > 0.05 ? 0.25 : 0;
      } else {
        want.copy(WORLD_UP).addScaledVector(_t, -_t.y);
        const level = want.length();
        // Upside down (mid loop) or steep: keep the carried frame.
        strength = prevUp.dot(WORLD_UP) < -0.1 ? 0 : Math.max(0, level - 0.35) * 0.12;
      }
      if (strength > 0 && want.lengthSq() > 1e-6) {
        want.normalize();
        if (want.dot(prevUp) > -0.95) prevUp.lerp(want, strength).normalize();
        prevUp.addScaledVector(_t, -prevUp.dot(_t)).normalize();
      }
      prevT.copy(_t);

      const roll = (n0.roll ?? 0) + ((n1.roll ?? 0) - (n0.roll ?? 0)) * e;
      _u.copy(prevUp);
      if (roll) _u.applyAxisAngle(_t, roll);
      _u.toArray(this.ups, i * 3);

      const v0 = n0.speed ?? defaultSpeed;
      const v1 = n1.speed ?? defaultSpeed;
      this.spd[i] = v0 + (v1 - v0) * e;
    }
  }

  /** Lean a few degrees into curves, wherever the author did not say which way is up. */
  private lean() {
    const N = this.n + 1;
    const w = Math.max(2, Math.round(14 / this.step));
    const raw = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - w) * 3;
      const b = Math.min(N - 1, i + w) * 3;
      // Turn about our own up axis over the window; positive is to the left.
      _t.fromArray(this.tan, a);
      _r.fromArray(this.tan, b);
      _u.fromArray(this.ups, i * 3);
      const turn = _t.cross(_r).dot(_u);
      const edge = Math.min(1, Math.min(i, N - 1 - i) / (40 / this.step));
      raw[i] = Math.max(-0.1, Math.min(0.1, turn * 0.7)) * edge;
    }
    // Two box blurs, so the train never flicks.
    for (let k = 0; k < 2; k++) {
      const src = raw.slice();
      let sum = 0;
      let cnt = 0;
      for (let i = -w; i < N; i++) {
        if (i + w < N) (sum += src[i + w]), cnt++;
        if (i - w - 1 >= 0) (sum -= src[i - w - 1]), cnt--;
        if (i >= 0) raw[i] = sum / cnt;
      }
    }
    for (let i = 0; i < N; i++) {
      _t.fromArray(this.tan, i * 3);
      _u.fromArray(this.ups, i * 3)
        .applyAxisAngle(_t, -raw[i])
        .toArray(this.ups, i * 3);
    }
  }

  private sample(arr: Float64Array, s: number, out: Vector3): Vector3 {
    const x = Math.min(this.n, Math.max(0, s / this.step));
    const i = Math.min(this.n - 1, Math.floor(x));
    const f = x - i;
    const o = i * 3;
    return out.set(
      arr[o] + (arr[o + 3] - arr[o]) * f,
      arr[o + 1] + (arr[o + 4] - arr[o + 1]) * f,
      arr[o + 2] + (arr[o + 5] - arr[o + 2]) * f,
    );
  }

  /** Position at s metres. Past either end the path carries on dead straight. */
  point(s: number, out = new Vector3()): Vector3 {
    this.sample(this.pos, s, out);
    if (s < 0) out.addScaledVector(this.sample(this.tan, 0, _r), s);
    else if (s > this.length)
      out.addScaledVector(this.sample(this.tan, this.length, _r), s - this.length);
    return out;
  }
  tangent(s: number, out = new Vector3()): Vector3 {
    return this.sample(this.tan, s, out).normalize();
  }
  up(s: number, out = new Vector3()): Vector3 {
    return this.sample(this.ups, s, out).normalize();
  }
  speed(s: number): number {
    const x = Math.min(this.n, Math.max(0, s / this.step));
    const i = Math.min(this.n - 1, Math.floor(x));
    return this.spd[i] + (this.spd[i + 1] - this.spd[i]) * (x - i);
  }
  /** Track look at s: the last node at or before s that names one. */
  rail(s: number): RailKind {
    let k: RailKind = 'rails';
    for (let i = 0; i < this.nodes.length && this.nodeS[i] <= s + 1e-6; i++)
      k = this.nodes[i].rail ?? k;
    return k;
  }

  /** Frame at s: -Z along travel, +Y up, origin on the rail top. */
  pose(s: number, out = new Matrix4()): Matrix4 {
    this.point(s, _p);
    this.tangent(s, _t);
    this.up(s, _u);
    return frame(_p, _t, _u, out);
  }
}

const _fx = new Vector3();
const _fy = new Vector3();
const _fz = new Vector3();
/** Rigid frame from a position, a forward direction and an approximate up. */
export function frame(p: Vector3, forward: Vector3, up: Vector3, out = new Matrix4()): Matrix4 {
  _fz.copy(forward).negate().normalize();
  _fx.crossVectors(up, _fz).normalize();
  _fy.crossVectors(_fz, _fx);
  return out.makeBasis(_fx, _fy, _fz).setPosition(p);
}
