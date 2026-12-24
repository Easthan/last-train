import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ColorRepresentation, ConeGeometry, CylinderGeometry, Euler,
  IcosahedronGeometry, LatheGeometry, Matrix4, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export type Paint = ColorRepresentation | ((p: Vector3, n: Vector3) => Color | ColorRepresentation);
export interface Pose { p?: [number, number, number] | Vector3; r?: [number, number, number]; q?: Quaternion; s?: number | [number, number, number] }

const TMP = new Color();
export function paint(g: BufferGeometry, c: Paint): BufferGeometry {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), out = new Float32Array(P.count * 3);
  const p = new Vector3(), n = new Vector3();
  if (typeof c !== 'function') TMP.set(c);
  for (let i = 0; i < P.count; i++) {
    if (typeof c === 'function') TMP.set(c(p.fromBufferAttribute(P, i), N ? n.fromBufferAttribute(N, i) : n) as ColorRepresentation);
    TMP.toArray(out, i * 3);
  }
  g.setAttribute('color', new BufferAttribute(out, 3));
  return g;
}
/** Moves every vertex. Rebuilds normals; `smooth` welds shared corners first. */
export function warp(g: BufferGeometry, f: (p: Vector3) => void, smooth = true): BufferGeometry {
  let out = g;
  if (smooth) { out = g.clone(); out.deleteAttribute('uv'); out.deleteAttribute('normal'); out.deleteAttribute('color'); out = mergeVertices(out, 1e-3); }
  const P = out.getAttribute('position'), v = new Vector3();
  for (let i = 0; i < P.count; i++) { f(v.fromBufferAttribute(P, i)); P.setXYZ(i, v.x, v.y, v.z); }
  out.computeVertexNormals();
  return out;
}
const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), E = new Euler(), V = new Vector3();
export function mat4(o: Pose): Matrix4 {
  if (o.p instanceof Vector3) V.copy(o.p); else V.set(...(o.p ?? [0, 0, 0]));
  if (o.q) Q.copy(o.q); else Q.setFromEuler(E.set(...(o.r ?? [0, 0, 0])));
  if (Array.isArray(o.s)) S.set(...o.s); else S.setScalar(o.s ?? 1);
  return M.compose(V, Q, S).clone();
}

/** Collects painted parts and merges them into one geometry, so a whole landmark is one draw call. */
export class Shape {
  parts: BufferGeometry[] = [];
  add(g: BufferGeometry, pose: Pose | Matrix4 = {}, color: Paint = '#ffffff'): this {
    let h = g.index ? g.toNonIndexed() : g.clone();
    h.applyMatrix4(pose instanceof Matrix4 ? pose : mat4(pose));
    if (!h.getAttribute('normal')) h.computeVertexNormals();
    if (!h.getAttribute('color') || color !== '#ffffff') paint(h, color);
    for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(k)) h.deleteAttribute(k);
    this.parts.push(h);
    return this;
  }
  box(w: number, h: number, d: number, pose: Pose = {}, c: Paint = '#ffffff') { return this.add(new BoxGeometry(w, h, d), pose, c); }
  cyl(r1: number, r2: number, h: number, pose: Pose = {}, c: Paint = '#ffffff', seg = 12) { return this.add(new CylinderGeometry(r1, r2, h, seg), pose, c); }
  cone(r: number, h: number, pose: Pose = {}, c: Paint = '#ffffff', seg = 10) { return this.add(new ConeGeometry(r, h, seg), pose, c); }
  ball(r: number, pose: Pose = {}, c: Paint = '#ffffff', det = 2) { return this.add(new IcosahedronGeometry(r, det), pose, c); }
  sphere(r: number, pose: Pose = {}, c: Paint = '#ffffff', w = 24, h = 16) { return this.add(new SphereGeometry(r, w, h), pose, c); }
  torus(r: number, t: number, pose: Pose = {}, c: Paint = '#ffffff', seg = 40, arc = Math.PI * 2) { return this.add(new TorusGeometry(r, t, 8, seg, arc), pose, c); }
  lathe(pts: [number, number][], pose: Pose = {}, c: Paint = '#ffffff', seg = 24) { return this.add(new LatheGeometry(pts.map((p) => new Vector2(...p)), seg), pose, c); }
  /** A beam of square section between two points. */
  beam(a: Vector3, b: Vector3, w: number, c: Paint = '#ffffff', d = w) {
    const dir = b.clone().sub(a), L = dir.length();
    return this.box(w, L, d, { p: a.clone().add(b).multiplyScalar(0.5), q: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()) }, c);
  }
  tube(pts: Vector3[], radius: (t: number, a: number) => number, o: { seg?: number; ring?: number; color?: Paint; closed?: boolean } = {}) { return this.add(tube(pts, radius, o), {}, o.color ?? '#ffffff'); }
  build(): BufferGeometry { const g = mergeGeometries(this.parts)!; this.parts.forEach((p) => p.dispose()); this.parts = []; return g; }
}

/** An organic tube through points. radius(t along 0..1, angle). Good for roots, tentacles, whales, pipes. */
export function tube(pts: Vector3[], radius: (t: number, a: number) => number, o: { seg?: number; ring?: number; inside?: boolean } = {}): BufferGeometry {
  const seg = o.seg ?? 40, ring = o.ring ?? 10, curve = new CatmullRomCurve3(pts), fr = curve.computeFrenetFrames(seg, false);
  const pos = new Float32Array((seg + 1) * (ring + 1) * 3), idx: number[] = [], c = new Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    for (let j = 0; j <= ring; j++) {
      const a = (j / ring) * Math.PI * 2, r = radius(i / seg, a), k = (i * (ring + 1) + j) * 3, N = fr.normals[i], B = fr.binormals[i];
      pos[k] = c.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r; pos[k + 1] = c.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r; pos[k + 2] = c.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r;
      if (i < seg && j < ring) { const p = i * (ring + 1) + j, q = p + ring + 1; if (o.inside) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q); }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** A grid surface from a function of (u, v), each 0..1. */
export function sheet(nu: number, nv: number, f: (u: number, v: number, out: Vector3) => void): BufferGeometry {
  const g = new PlaneGeometry(1, 1, nu, nv), P = g.getAttribute('position'), v = new Vector3();
  for (let i = 0; i < P.count; i++) { f((i % (nu + 1)) / nu, Math.floor(i / (nu + 1)) / nv, v); P.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
export const col = (a: ColorRepresentation, b: ColorRepresentation, t: number) => new Color(a).lerp(new Color(b), Math.min(1, Math.max(0, t)));
