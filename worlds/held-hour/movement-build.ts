/** Small builders for the Movement: decks with curved edges and rails, swept bars, engraved bridge arms. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Matrix4, Mesh, Path, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3, type ColorRepresentation, type Object3D } from 'three';
import { at, merge, paint, rng, sweep, type V3 } from '../../src/core';
import type { HH } from './kit';
import { BRASS, DARKBRASS, IVORY } from './parts';

export const PLUM = '#5a4058', DEEP = '#3a2a3c', CREAM = IVORY;
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: ColorRepresentation, ry = 0, rx = 0, rz = 0) => paint(at(new BoxGeometry(w, h, d), x, y, z, ry, 1, rx, rz), c);
/** Everything drawn goes into a few buckets; everything solid goes into one simple collider. */
export class Pile { stone: BufferGeometry[] = []; brass: BufferGeometry[] = []; glow: BufferGeometry[] = []; solid: BufferGeometry[] = [];
  constructor(readonly w: HH) {}
  flushSolid(tag: string) { const list = this.solid.map((g) => { const h = g.index ? g.toNonIndexed() : g; if (h !== g) g.dispose(); for (const k of Object.keys(h.attributes)) if (k !== 'position') h.deleteAttribute(k); return h; }); this.solid = []; let n = 0; for (const g of list) n += g.getAttribute('position').count; const a = new Float32Array(n * 3); let o = 0; for (const g of list) { a.set(g.getAttribute('position').array as Float32Array, o); o += g.getAttribute('position').count * 3; g.dispose(); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); this.w.ctx.track(g); return this.w.ctx.physics.addGeometry(g, new Matrix4(), { tag }); }
}
export const curve = (p: V3[], n: number) => new CatmullRomCurve3(p.map((q) => new Vector3(...q)), false, 'centripetal').getSpacedPoints(n);
/** A rectangle w × h swept along points, its width kept level against `side`. */
export function bar(pts: Vector3[], w: number, h: number, c: ColorRepresentation, side = new Vector3(0, 0, 1)): BufferGeometry {
  const f: Matrix4[] = pts.map((p, i) => { const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), x = side.clone().addScaledVector(t, -side.dot(t)).normalize(), y = t.clone().cross(x); return new Matrix4().makeBasis(x, y, t).setPosition(p); });
  return paint(sweep([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => new Vector2(a, b)), f), c);
}
const X = new Vector3(), UP = new Vector3(0, 1, 0);
export interface WalkOpts { width: number | ((t: number) => number); thick?: number; /** Gaps in the rail: side (-1 left, 1 right of travel) and centre and half-length in metres along. */ gaps?: [number, number, number][]; left?: boolean; right?: boolean; top?: ColorRepresentation; ends?: [boolean, boolean] }
/** A deck along points: engraved plate, polished edge, brass rail; and its colliders. */
export function walk(P: Pile, pts: Vector3[], o: WalkOpts) {
  const n = pts.length - 1, th = o.thick ?? 0.7, W = (t: number) => (typeof o.width === 'number' ? o.width : o.width(t)), L: Vector3[] = [], R: Vector3[] = [], len = [0];
  pts.forEach((p, i) => { const t = pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]); t.y = 0; X.crossVectors(t.normalize(), UP).normalize(); const w = W(i / n) / 2; L.push(p.clone().addScaledVector(X, -w)); R.push(p.clone().addScaledVector(X, w)); if (i) len.push(len[i - 1] + p.distanceTo(pts[i - 1])); });
  const strip = (a: Vector3[], b: Vector3[]) => { const q: number[] = []; for (let i = 0; i < n; i++) for (const v of [a[i], b[i], b[i + 1], a[i], b[i + 1], a[i + 1]]) q.push(v.x, v.y, v.z); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(q), 3)); g.computeVertexNormals(); return g; };
  const dn = (l: Vector3[], d: number) => l.map((v) => v.clone().setY(v.y - d)), inn = (l: Vector3[], m: Vector3[], k: number) => l.map((v, i) => v.clone().lerp(m[i], k / Math.max(1, v.distanceTo(m[i]))));
  const Li = inn(L, R, 0.3), Ri = inn(R, L, 0.3), Ld = dn(L, th), Rd = dn(R, th), keel = pts.map((p) => p.clone().setY(p.y - th - 0.5));
  P.brass.push(paint(strip(Li, Ri), o.top ?? '#b08048'), paint(strip(L, Li), '#f0c878'), paint(strip(Ri, R), '#f0c878'), paint(strip(Ld, L), BRASS), paint(strip(R, Rd), BRASS), paint(strip(keel, Ld), DARKBRASS), paint(strip(Rd, keel), DARKBRASS)); P.solid.push(strip(L, R), strip(Rd, Ld), strip(Ld, L), strip(R, Rd));
  for (const [s, line, other] of [[-1, L, R], [1, R, L]] as const) { if ((s < 0 ? o.left : o.right) === false) continue; const rail = inn([...line], [...other], 0.14);
    const open = (d: number) => o.gaps?.some(([k, c, h]) => k === s && Math.abs(d - c) < h) ?? false; const N = Math.max(1, Math.round(len[n] / 1.5)), q = (d: number) => { let i = 0; while (i < n - 1 && len[i + 1] < d) i++; return rail[i].clone().lerp(rail[i + 1], (d - len[i]) / Math.max(1e-6, len[i + 1] - len[i])); };
    railing(P, Array.from({ length: N + 1 }, (_, i) => (open((i / N) * len[n]) ? null : q((i / N) * len[n])))); }
  for (const [k, e] of [[0, 0], [n, 1]] as const) if (o.ends?.[e]) { const a = L[k], b = R[k], m = Math.max(2, Math.round(a.distanceTo(b) / 1.4)); railing(P, Array.from({ length: m + 1 }, (_, i) => a.clone().lerp(b, i / m))); }
}
/** Posts and a rail through points; null leaves a gap. */
export function railing(P: Pile, pts: (Vector3 | null)[]) {
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[i + 1]; if (!a) continue; P.brass.push(paint(at(new CylinderGeometry(0.035, 0.06, 1.05, 5, 1), a.x, a.y + 0.52, a.z), DARKBRASS)); if (i % 4 === 0) P.brass.push(paint(at(new SphereGeometry(0.12, 6, 5), a.x, a.y + 1.14, a.z), '#f0c878')); if (!b) continue;
    const seg = (y: number, r: number, c: string) => { const m = a.clone().add(b).multiplyScalar(0.5), d = b.clone().sub(a), l = d.length(); P.brass.push(paint(at(new BoxGeometry(r, r, l + r), m.x, m.y + y, m.z, Math.atan2(d.x, d.z), 1, -Math.asin(d.y / l)), c)); }; seg(1.05, 0.09, '#f0c878'); seg(0.5, 0.05, BRASS);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y + 1.15, b.z, a.x, a.y, a.z, b.x, b.y + 1.15, b.z, a.x, a.y + 1.15, a.z]), 3)); P.solid.push(g); }
}
export const flat = (P: Pile, x0: number, x1: number, z0: number, z1: number, y: number, th = 0.7, c: ColorRepresentation = '#b08048') => { P.brass.push(box(x1 - x0 - 0.5, th, z1 - z0 - 0.5, (x0 + x1) / 2, y - th / 2, (z0 + z1) / 2, c), box(x1 - x0, th * 0.7, z1 - z0, (x0 + x1) / 2, y - th / 2 - 0.02 - th * 0.13, (z0 + z1) / 2, BRASS)); P.solid.push(at(new BoxGeometry(x1 - x0, th, z1 - z0), (x0 + x1) / 2, y - th / 2, (z0 + z1) / 2)); };
/** A watch bridge in the plane of the wheels: a plate with curved edges through several pivots, swelling round each. */
export function plate(pts: [number, number, number][], thick: number, c: ColorRepresentation, z: number): BufferGeometry {
  const cv = new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0)), false, 'centripetal'), N = 90, up: Vector2[] = [], dn: Vector2[] = [];
  for (let i = 0; i <= N; i++) { const t = i / N, p = cv.getPoint(t), d = cv.getTangent(t); let w = 1.5; for (const [x, y, r] of pts) { const e = Math.hypot(p.x - x, p.y - y); if (e < r * 2.2) w = Math.max(w, e < r ? Math.sqrt(Math.max(0, r * r - e * e)) : 0, 1.5 + (r * 0.75 - 1.5) * Math.exp(-((e / (r * 1.1)) ** 2))); } up.push(new Vector2(p.x - d.y * w, p.y + d.x * w)); dn.push(new Vector2(p.x + d.y * w, p.y - d.x * w)); }
  const s = new Shape([...up, ...dn.reverse()]); const list: BufferGeometry[] = [paint(new ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.22, bevelSegments: 1 }).translate(0, 0, z - thick / 2), (_p, n, o) => { o.set(Math.abs(n.z) > 0.8 ? c : '#f6d088'); })];
  for (const [x, y, r] of pts) if (r > 2) list.push(paint(new CylinderGeometry(r, r, thick * 1.05, 28).rotateX(Math.PI / 2).translate(x, y, z), c)); return merge(list);
}
/** A ruby in its gold setting, facing both ways along z (or up and down). */
export function jewel(P: Pile, x: number, y: number, z: number, r: number, vertical = false) { const rot = vertical ? Math.PI / 2 : 0; P.brass.push(paint(at(new TorusGeometry(r * 1.45, r * 0.34, 8, 28), x, y, z, 0, 1, rot), '#f6d088')); for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283 + 0.5, dx = Math.cos(a) * r * 1.9, dy = Math.sin(a) * r * 1.9; P.brass.push(paint(at(new CylinderGeometry(r * 0.24, r * 0.24, r * 0.8, 8), x + dx, vertical ? y : y + dy, vertical ? z + dy : z, 0, 1, vertical ? 0 : Math.PI / 2), '#8c93a8')); } P.glow.push(paint(at(new SphereGeometry(r, 14, 10), x, y, z, 0, vertical ? [1, 0.75, 1] : [1, 1, 0.75]), (p, _n, o) => { o.set('#ff2a3c').multiplyScalar(1.5 + 0.9 * Math.sin(p.x * 9 + p.y * 7 + p.z * 8)); })); }
export function lamp(P: Pile, x: number, y: number, z: number, s = 1) { P.glow.push(paint(at(new SphereGeometry(0.34 * s, 8, 6), x, y, z, 0, [1, 1.5, 1]), (_p, _n, o) => { o.set('#ffb25a').multiplyScalar(2.6); })); P.brass.push(paint(at(new CylinderGeometry(0.1 * s, 0.42 * s, 0.4 * s, 8), x, y + 0.66 * s, z), BRASS), paint(at(new CylinderGeometry(0.36 * s, 0.1 * s, 0.3 * s, 8), x, y - 0.62 * s, z), BRASS)); }
export const hide = (o: Object3D) => { o.userData.noCollide = true; return o; };
export { Path, Mesh, rng };
