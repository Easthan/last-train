/**
 * Route: spaces chained into one continuous ride.
 *
 * Each space (a world or an in-between place) keeps its own coordinates. A Leg
 * says which stretch of that space's rail the train uses, and holds the rigid
 * transform from the space to "route space", where the whole ride is one
 * unbroken line. Two legs meet at a gate: the end frame of one is mapped exactly
 * onto the start frame of the next, so ANY exit joins ANY entry.
 */
import { Matrix4, Vector3 } from 'three';
import type { Scene } from 'three';
import type { RailPath } from './path';

export interface Leg {
  scene: Scene;
  path: RailPath;
  /** Stretch of `path` in use, in metres along that path. */
  from: number;
  to: number;
  /** Route distance at `from`. */
  start: number;
  /** Space -> route space, and back. */
  toRoute: Matrix4;
  fromRoute: Matrix4;
}

const _a = new Matrix4();
const _b = new Matrix4();
const _f = new Vector3();
const _r = new Vector3();
const _y = new Vector3();
const _y2 = new Vector3();
const _z = new Vector3();
const _x = new Vector3();

export class Route {
  readonly legs: Leg[] = [];

  /** Add a space at the far end. Returns its leg. */
  append(scene: Scene, path: RailPath, from = 0, to = path.length): Leg {
    const toRoute = new Matrix4();
    let start = 0;
    const prev = this.legs[this.legs.length - 1];
    if (prev) {
      start = prev.start + (prev.to - prev.from);
      prev.path.pose(prev.to, _a).premultiply(prev.toRoute);
      path.pose(from, _b).invert();
      toRoute.multiplyMatrices(_a, _b);
    }
    const leg: Leg = {
      scene,
      path,
      from,
      to,
      start,
      toRoute,
      fromRoute: toRoute.clone().invert(),
    };
    this.legs.push(leg);
    return leg;
  }

  /** Drop every leg after `leg` and end it at `to` metres on its own path. */
  cutAfter(leg: Leg, to: number): Leg[] {
    const i = this.legs.indexOf(leg);
    leg.to = to;
    return this.legs.splice(i + 1);
  }

  removeFirst(): Leg | undefined {
    return this.legs.shift();
  }

  end(leg: Leg): number {
    return leg.start + leg.to - leg.from;
  }

  get length(): number {
    const l = this.legs[this.legs.length - 1];
    return l ? this.end(l) : 0;
  }

  legAt(s: number): Leg {
    for (let i = 0; i < this.legs.length; i++) if (s < this.end(this.legs[i])) return this.legs[i];
    return this.legs[this.legs.length - 1];
  }

  /** Metres along the leg's own path for a route distance. */
  local(leg: Leg, s: number): number {
    return s - leg.start + leg.from;
  }

  speedAt(s: number): number {
    const l = this.legAt(s);
    return l.path.speed(this.local(l, s));
  }

  /** Rail-top point and up in route space, whichever leg s is in. */
  sample(s: number, point: Vector3, up: Vector3): void {
    const l = this.legAt(s);
    const x = this.local(l, s);
    l.path.point(x, point).applyMatrix4(l.toRoute);
    l.path.up(x, up).transformDirection(l.toRoute);
  }

  /**
   * Pose of a carriage whose centre is at route distance s, riding on two
   * bogies `wheelbase` apart, expressed in the coordinates of `leg`'s space.
   * Works across a gate because the chord is taken in route space.
   */
  carPose(s: number, wheelbase: number, leg: Leg, out: Matrix4): Matrix4 {
    this.sample(s + wheelbase / 2, _f, _y);
    this.sample(s - wheelbase / 2, _r, _y2);
    _z.subVectors(_r, _f).normalize();
    _y.add(_y2);
    _x.crossVectors(_y, _z).normalize();
    _y.crossVectors(_z, _x);
    _f.add(_r).multiplyScalar(0.5);
    out.makeBasis(_x, _y, _z).setPosition(_f);
    return out.premultiply(leg.fromRoute);
  }
}
