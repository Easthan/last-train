/** Solid things. Triangle colliders (static, instanced or moving) plus a fast height function for terrain. */
import { Box3, BufferGeometry, DoubleSide, InstancedMesh, Line3, Matrix4, Mesh, Object3D, Ray, Triangle, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const bvhs = new WeakMap<BufferGeometry, MeshBVH>();
const bvhOf = (g: BufferGeometry) => { let b = bvhs.get(g); if (!b) { b = new MeshBVH(g, { indirect: true }); bvhs.set(g, b); } return b; };

export interface Collider {
  bvh: MeshBVH; matrix: Matrix4; inverse: Matrix4; box: Box3; enabled: boolean;
  /** Set for moving colliders: follows this object, and carries whoever stands on it. */
  object?: Object3D; delta?: Matrix4; /** Which copy, when the moving object is an InstancedMesh. */ instance?: number;
  /** Your own label, e.g. 'wood'. Handed back in hits, used for footstep sound. */
  tag?: string;
  /** Upward kick in m/s for whoever lands on it. */
  bounce?: number;
}
export interface GroundHit { y: number; point: Vector3; normal: Vector3; collider: Collider | null }

export type HeightFn = (x: number, z: number) => number | null;
const CELL = 24;
const key = (x: number, z: number) => (x + 32768) * 65536 + (z + 32768);
const _m = new Matrix4(), _b = new Box3(), _ray = new Ray(), _seg = new Line3(), _tri = new Triangle(), _p1 = new Vector3(), _p2 = new Vector3(), _v = new Vector3(), _n = new Vector3();

export class Physics {
  readonly colliders = new Set<Collider>();
  private grid = new Map<number, Set<Collider>>();
  private loose = new Set<Collider>();
  private cells = new Map<Collider, number[]>();
  private heights: HeightFn[] = [];
  private mounts: { p: Physics; m: Matrix4; inv: Matrix4 }[] = [];
  /** Height of the water surface at a point, or null for dry. Players in it swim. */
  water: ((p: Vector3) => number | null) | null = null;

  /** Terrain as a function: ground height at x,z, or null where there is none. Cheapest collider there is. */
  addHeight(fn: (x: number, z: number) => number | null): () => void { this.heights.push(fn); return () => { const i = this.heights.indexOf(fn); if (i >= 0) this.heights.splice(i, 1); }; }
  height(x: number, z: number): number | null { let h: number | null = null; for (const f of this.heights) { const y = f(x, z); if (y !== null && (h === null || y > h)) h = y; } return h; }

  /** Every terrain surface at a point, lowest first. */
  levels(x: number, z: number): number[] { return this.heights.map((f) => f(x, z)).filter((y) => y !== null).sort((a, b) => a - b); }
  /** The highest terrain a body at this height is on top of. */
  topAt(p: Vector3): HeightFn | null { let best: HeightFn | null = null, by = -Infinity; for (const f of this.heights) { const y = f(p.x, p.z); if (y !== null && y <= p.y + 0.5 && y > by) { by = y; best = f; } } return best; }
  /** Make a mesh solid where it stands now. InstancedMesh gives one collider per instance. Returns a remover. */
  add(object: Object3D, opts: { moving?: boolean; tag?: string; bounce?: number } = {}): (() => void) & { colliders: Collider[] } {
    const made: Collider[] = [];
    object.updateWorldMatrix(true, true);
    object.traverse((o) => {
      const mesh = o as Mesh; if (!mesh.isMesh || mesh.userData.noCollide) return;
      const bvh = bvhOf(mesh.geometry);
      const inst = mesh as InstancedMesh;
      if (inst.isInstancedMesh) for (let i = 0; i < inst.count; i++) { inst.getMatrixAt(i, _m); const c = this.put(bvh, new Matrix4().multiplyMatrices(mesh.matrixWorld, _m), opts, opts.moving ? mesh : undefined); if (opts.moving) c.instance = i; made.push(c); }
      else made.push(this.put(bvh, mesh.matrixWorld.clone(), opts, opts.moving ? mesh : undefined));
    });
    const off = (() => made.forEach((c) => this.remove(c))) as (() => void) & { colliders: Collider[] };
    off.colliders = made; return off;
  }
  /** Solid geometry without a drawn mesh: a simple stand-in for something detailed. */
  addGeometry(g: BufferGeometry, matrix = new Matrix4(), opts: { tag?: string; bounce?: number } = {}): Collider { return this.put(bvhOf(g), matrix.clone(), opts); }
  private put(bvh: MeshBVH, matrix: Matrix4, o: { tag?: string; bounce?: number }, object?: Object3D): Collider {
    const box = bvh.getBoundingBox(new Box3()).applyMatrix4(matrix);
    const c: Collider = { bvh, matrix, inverse: matrix.clone().invert(), box, enabled: true, object, tag: o.tag, bounce: o.bounce, delta: object ? new Matrix4() : undefined };
    this.colliders.add(c);
    const x0 = Math.floor(box.min.x / CELL), x1 = Math.floor(box.max.x / CELL), z0 = Math.floor(box.min.z / CELL), z1 = Math.floor(box.max.z / CELL);
    if (object || !((x1 - x0 + 1) * (z1 - z0 + 1) <= 400)) this.loose.add(c);
    else { const ks: number[] = []; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = key(x, z); let s = this.grid.get(k); if (!s) this.grid.set(k, (s = new Set())); s.add(c); ks.push(k); } this.cells.set(c, ks); }
    return c;
  }
  remove(c: Collider) {
    this.colliders.delete(c); this.loose.delete(c);
    for (const k of this.cells.get(c) ?? []) { const s = this.grid.get(k); s?.delete(c); if (s && !s.size) this.grid.delete(k); }
    this.cells.delete(c);
  }
  /** Let another set of colliders stand inside this one (the train at the platform). */
  mount(p: Physics, m: Matrix4) { this.unmount(p); this.mounts.push({ p, m: m.clone(), inv: m.clone().invert() }); }
  unmount(p: Physics) { this.mounts = this.mounts.filter((x) => x.p !== p); }

  /** Follow moving colliders. Runs once a step, before the player moves. */
  step() {
    for (const c of this.loose) if (c.object) {
      c.object.updateWorldMatrix(true, false);
      const now = c.instance === undefined ? c.object.matrixWorld : ((c.object as InstancedMesh).getMatrixAt(c.instance, _m), _m.premultiply(c.object.matrixWorld));
      c.delta!.copy(c.inverse).premultiply(now);
      c.matrix.copy(now); c.inverse.copy(c.matrix).invert(); c.bvh.getBoundingBox(c.box).applyMatrix4(c.matrix);
    }
  }
  private near(box: Box3, fn: (c: Collider) => void) {
    for (const c of this.loose) if (c.enabled && c.box.intersectsBox(box)) fn(c);
    const x0 = Math.floor(box.min.x / CELL), x1 = Math.floor(box.max.x / CELL), z0 = Math.floor(box.min.z / CELL), z1 = Math.floor(box.max.z / CELL);
    if (x0 === x1 && z0 === z1) { const s = this.grid.get(key(x0, z0)); if (s) for (const c of s) if (c.enabled && c.box.intersectsBox(box)) fn(c); return; }
    const seen = new Set<Collider>();
    if ((x1 - x0) * (z1 - z0) > 4096) { for (const c of this.cells.keys()) if (c.enabled && c.box.intersectsBox(box)) fn(c); return; }
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const s = this.grid.get(key(x, z)); if (s) for (const c of s) if (!seen.has(c)) { seen.add(c); if (c.enabled && c.box.intersectsBox(box)) fn(c); } }
  }
  /** Distance along a ray to terrain given with addHeight, or null. raycast() itself only sees solid meshes. */
  raycastTerrain(origin: Vector3, dir: Vector3, max: number): number | null {
    const under = (t: number) => { const h = this.height(origin.x + dir.x * t, origin.z + dir.z * t); return h !== null && origin.y + dir.y * t < h; }; if (under(0)) return 0;
    for (let a = 0, st = 0.5; a < max; a += st, st = Math.min(8, st * 1.12)) if (under(Math.min(max, a + st))) { let lo = a, hi = Math.min(max, a + st); for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (under(m)) hi = m; else lo = m; } return hi; } return null;
  }
  /** Nearest solid mesh along a ray. */
  raycast(origin: Vector3, dir: Vector3, max: number): { distance: number; normal: Vector3; collider: Collider | null } | null {
    let best = max, normal: Vector3 | null = null, hit: Collider | null = null;
    _b.setFromPoints([origin, _v.copy(dir).multiplyScalar(max).add(origin)]).expandByScalar(0.01);
    this.near(_b.clone(), (c) => {
      _ray.origin.copy(origin); _ray.direction.copy(dir); _ray.applyMatrix4(c.inverse);
      const h = c.bvh.raycastFirst(_ray, DoubleSide); if (!h) return;
      const d = _p1.copy(h.point).applyMatrix4(c.matrix).distanceTo(origin);
      if (d < best) { best = d; hit = c; normal = h.face!.normal.clone().transformDirection(c.matrix); if (normal.dot(dir) > 0) normal.negate(); }
    });
    for (const { p, m, inv } of this.mounts) {
      const h = p.raycast(origin.clone().applyMatrix4(inv), dir.clone().transformDirection(inv), best);
      if (h && h.distance < best) { best = h.distance; hit = h.collider; normal = h.normal.transformDirection(m); }
    }
    return normal ? { distance: best, normal, collider: hit } : null;
  }
  /** What is underfoot: looks from `above` metres over `foot` to `below` metres under it. `over`: the terrain the body was on top of a moment ago; if that rose past it, it is lifted. */
  ground(foot: Vector3, up: Vector3, above: number, below: number, over: HeightFn | null = null): GroundHit | null {
    const o = foot.clone().addScaledVector(up, above);
    const h = this.raycast(o, _v.copy(up).negate().clone(), above + below);
    let res: GroundHit | null = h && { y: 0, point: o.clone().addScaledVector(up, -h.distance), normal: h.normal, collider: h.collider };
    // Each height function is its own floor: a wave can roll over a sea bed, a hill over a cave.
    if (up.y > 0.99) for (const f of this.heights) {
      const y = f(foot.x, foot.z); if (y === null || y > foot.y + (h ? 0.5 : f === over ? 1e4 : 1.5) || y < foot.y - below || (res && y <= res.point.y)) continue;
      const e = 0.4, gx = (f(foot.x + e, foot.z) ?? y) - (f(foot.x - e, foot.z) ?? y), gz = (f(foot.x, foot.z + e) ?? y) - (f(foot.x, foot.z - e) ?? y);
      res = { y, point: new Vector3(foot.x, y, foot.z), normal: new Vector3(-gx, 2 * e, -gz).normalize(), collider: null };
    }
    if (res) res.y = res.point.y;
    return res;
  }
  /** Push a capsule (a → b, radius) out of everything solid. Moves both points; returns the total push. */
  resolve(a: Vector3, b: Vector3, radius: number): Vector3 {
    const total = new Vector3();
    for (let it = 0; it < 3; it++) {
      const box = new Box3().setFromPoints([a, b]).expandByScalar(radius);
      let moved = false;
      this.near(box, (c) => {
        const local = box.clone().applyMatrix4(c.inverse);
        c.bvh.shapecast({
          intersectsBounds: (bb) => bb.intersectsBox(local),
          intersectsTriangle: (t) => {
            _tri.a.copy(t.a).applyMatrix4(c.matrix); _tri.b.copy(t.b).applyMatrix4(c.matrix); _tri.c.copy(t.c).applyMatrix4(c.matrix);
            _seg.start.copy(a); _seg.end.copy(b);
            const d = triSeg(_tri, _seg, _p1, _p2);
            if (d < radius) {
              _n.copy(_p2).sub(_p1); const l = _n.length();
              if (l < 1e-6) _tri.getNormal(_n); else _n.divideScalar(l);
              _n.multiplyScalar(radius - d); a.add(_n); b.add(_n); total.add(_n); moved = true;
            }
            return false;
          },
        });
      });
      for (const { p, m, inv } of this.mounts) {
        const la = a.clone().applyMatrix4(inv), lb = b.clone().applyMatrix4(inv);
        const push = p.resolve(la, lb, radius);
        if (push.lengthSq() > 0) { push.transformDirection(m).multiplyScalar(la.distanceTo(a.clone().applyMatrix4(inv))); a.add(push); b.add(push); total.add(push); moved = true; }
      }
      if (!moved) break;
    }
    return total;
  }
  clear() { this.colliders.clear(); this.grid.clear(); this.loose.clear(); this.cells.clear(); this.heights = []; this.mounts = []; this.water = null; }
}

/** Closest points between a triangle and a segment. p1 on the triangle, p2 on the segment. */
const _q1 = new Vector3(), _q2 = new Vector3(), _e = new Line3(), _pl = new Vector3(), _hit = new Vector3();
function triSeg(t: Triangle, s: Line3, p1: Vector3, p2: Vector3): number {
  // Crossing the face?
  t.getNormal(_pl);
  const da = _q1.copy(s.start).sub(t.a).dot(_pl), db = _q1.copy(s.end).sub(t.a).dot(_pl);
  if (da * db < 0) { _hit.copy(s.start).lerp(s.end, da / (da - db)); if (t.containsPoint(_hit)) { p1.copy(_hit); p2.copy(_hit).addScaledVector(_pl, da > 0 ? 1e-7 : -1e-7); return 0; } }
  let best = Infinity;
  for (const e of [s.start, s.end]) { t.closestPointToPoint(e, _q1); const d = _q1.distanceTo(e); if (d < best) { best = d; p1.copy(_q1); p2.copy(e); } }
  for (let i = 0; i < 3; i++) {
    _e.start.copy(i === 0 ? t.a : i === 1 ? t.b : t.c); _e.end.copy(i === 0 ? t.b : i === 1 ? t.c : t.a);
    segSeg(_e, s, _q1, _q2); const d = _q1.distanceTo(_q2); if (d < best) { best = d; p1.copy(_q1); p2.copy(_q2); }
  }
  return best;
}
const _d1 = new Vector3(), _d2 = new Vector3(), _r = new Vector3();
function segSeg(l1: Line3, l2: Line3, o1: Vector3, o2: Vector3) {
  _d1.copy(l1.end).sub(l1.start); _d2.copy(l2.end).sub(l2.start); _r.copy(l1.start).sub(l2.start);
  const a = _d1.dot(_d1), e = _d2.dot(_d2), f = _d2.dot(_r); let s = 0, t = 0;
  if (a <= 1e-9 && e <= 1e-9) { o1.copy(l1.start); o2.copy(l2.start); return; }
  if (a <= 1e-9) t = Math.min(1, Math.max(0, f / e));
  else {
    const c = _d1.dot(_r);
    if (e <= 1e-9) s = Math.min(1, Math.max(0, -c / a));
    else {
      const b = _d1.dot(_d2), den = a * e - b * b;
      s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  o1.copy(l1.start).addScaledVector(_d1, s); o2.copy(l2.start).addScaledVector(_d2, t);
}
