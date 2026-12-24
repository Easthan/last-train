/** Shapes this world is made of: pressed panels, beams, tubes. Everything returns painted geometry for merge(). */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Matrix4, Shape, ExtrudeGeometry, TubeGeometry, CatmullRomCurve3, Vector3, type ColorRepresentation } from 'three';
import { paint, type Rng } from '../../src/core';
import { ENAMEL } from './layout';

/** Set once, before anything is built: phones get the same shapes with fewer sides. */
let fine = true; export const setDetail = (high: boolean) => { fine = high; }; export const isFine = () => fine; const sidesFor = (n: number) => (fine ? n : Math.max(4, Math.round(n * 0.6)));
const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), T = new Vector3();
/** Matrix with its origin at `a` and +Z running to `b`, scaled so that 1 unit of z covers the distance if `stretch`. */
export function bone(a: Vector3, b: Vector3, up: Vector3, out = new Matrix4(), stretch = false) {
  Z.copy(b).sub(a); const l = Z.length() || 1; Z.divideScalar(l); X.crossVectors(up, Z); if (X.lengthSq() < 1e-6) X.crossVectors(T.set(1, 0, 0.01), Z); X.normalize(); Y.crossVectors(Z, X); if (stretch) Z.multiplyScalar(l); return out.makeBasis(X, Y, Z).setPosition(a);
}
/** Elbow of a two-part arm from s to e. `bend` is the way the elbow points. */
export function elbow(s: Vector3, e: Vector3, l1: number, l2: number, bend: Vector3, out = new Vector3()) {
  T.copy(e).sub(s); const d = Math.min(T.length(), (l1 + l2) * 0.999); T.normalize(); const a = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); X.copy(bend).addScaledVector(T, -bend.dot(T)).normalize(); return out.copy(s).addScaledVector(T, a).addScaledVector(X, h);
}
/** Box with cut corners: reads as pressed metal rather than a primitive. Origin at its centre. */
export function rbox(w: number, h: number, d: number, bevel = 0.12, color?: ColorRepresentation): BufferGeometry {
  if (!fine || Math.max(w, h, d) < 0.55) { const g = new BoxGeometry(w, h, d); g.deleteAttribute('uv'); return color ? paint(g, color) : g; }
  const b = Math.min(bevel, w * 0.3, h * 0.3, d * 0.3), x = w / 2 - b, y = h / 2 - b, s = new Shape(); s.moveTo(-x - b, -y); s.lineTo(-x - b, y); s.lineTo(-x, y + b); s.lineTo(x, y + b); s.lineTo(x + b, y); s.lineTo(x + b, -y); s.lineTo(x, -y - b); s.lineTo(-x, -y - b); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.6, bevelOffset: -b * 0.6, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -(d - 2 * b) / 2); g.deleteAttribute('uv'); return color ? paint(g, color) : g;
}
/** Square beam between two points. */
export function beamGeo(a: Vector3 | [number, number, number], b: Vector3 | [number, number, number], w = 0.4, color: ColorRepresentation = '#8f97a6', h = w): BufferGeometry {
  const A = Array.isArray(a) ? new Vector3(...a) : a, B = Array.isArray(b) ? new Vector3(...b) : b, l = A.distanceTo(B), W = w / 2, H = h / 2, m = bone(A, B, Math.abs(B.y - A.y) > l * 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0));
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-W, -H, 0, W, -H, 0, W, H, 0, -W, H, 0, -W, -H, l, W, -H, l, W, H, l, -W, H, l]), 3)); g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]); g.applyMatrix4(m); const n = g.toNonIndexed(); g.dispose(); n.computeVertexNormals(); return paint(n, color);
}
/** Lattice mast or bridge: four chords and zigzag braces. */
export function truss(a: Vector3, b: Vector3, w: number, bays: number, color: ColorRepresentation, t = 0.22): BufferGeometry[] {
  const m = bone(a, b, Math.abs(b.y - a.y) > a.distanceTo(b) * 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)), l = a.distanceTo(b), o: BufferGeometry[] = [], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [x * w / 2, y * w / 2]); const p = (i: number, z: number) => new Vector3(c[i % 4][0], c[i % 4][1], z).applyMatrix4(m);
  for (let i = 0; i < 4; i++) { o.push(beamGeo(p(i, 0), p(i, l), t * 1.4, color)); for (let k = 0; k < bays; k++) o.push(beamGeo(p(i + (k % 2), (k / bays) * l), p(i + 1 - (k % 2), ((k + 1) / bays) * l), t, color)); } return o;
}
export function tube(pts: (Vector3 | [number, number, number])[], r: number, color: ColorRepresentation, sides = 7, steps = pts.length * 4): BufferGeometry { const g = new TubeGeometry(new CatmullRomCurve3(pts.map((p) => (Array.isArray(p) ? new Vector3(...p) : p))), fine ? steps : Math.max(pts.length, Math.round(steps * 0.55)), r, sidesFor(sides), false); g.deleteAttribute('uv'); return paint(g, color); }
/** Turned shape from [radius, height] pairs: pots, lamps, feet, funnels. */
export function lathe(profile: [number, number][], sides: number, color: ColorRepresentation): BufferGeometry {
  sides = sidesFor(sides); const P: number[] = [], I: number[] = []; profile.forEach(([r, y]) => { for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; P.push(Math.cos(a) * r, y, Math.sin(a) * r); } });
  for (let k = 0; k < profile.length - 1; k++) for (let i = 0; i < sides; i++) { const a = k * sides + i, b = k * sides + ((i + 1) % sides); I.push(a, a + sides, b, b, a + sides, b + sides); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return paint(g, color);
}
export const drum = (r: number, h: number, color: ColorRepresentation, sides = 12, r2 = r) => paint(new CylinderGeometry(r2, r, h, sidesFor(sides)), color);

export interface PlateOpts {
  /** Panels along u and v (u wraps if `wrap`). */
  nu: number; nv: number; wrap?: boolean;
  /** Gap between panels as a share of a panel; how far out and how thick, metres. */
  gap?: number; thick?: number; lift?: number;
  /** Chance that a panel is not there yet; or decide it yourself: return true to leave (u, v) open. */
  missing?: number; open?: (u: number, v: number) => boolean;
  colors?: readonly ColorRepresentation[]; color?: (u: number, v: number, r: Rng) => ColorRepresentation | null;
  /** Chance that a panel spans two cells. */
  /** False leaves out the inner face: for double-sided skins. */
  back?: boolean;
  wide?: number; edge?: ColorRepresentation;
  /** Build only the panels that would have been missing: the same surface, finished. */
  invert?: boolean;
}
/**
 * Cover any surface f(u, v), u and v in 0..1, with separate enamel panels: the skin of Somebody and of everything like it.
 * u should run anticlockwise seen from outside when v runs up (so that cross(du, dv) points out).
 */
export function plates(f: (u: number, v: number, out: Vector3) => void, o: PlateOpts, r: Rng): BufferGeometry {
  const P: number[] = [], C: number[] = [], gap = o.gap ?? 0.05, th = o.thick ?? 0.35, lift = o.lift ?? 0.15, cols = o.colors ?? ENAMEL, edge = new Color(o.edge ?? '#7d5a5c'), c = new Color(), t = new Color(), used = new Uint8Array(o.nu * o.nv), n = new Vector3(), a = new Vector3(), b = new Vector3();
  const q = [0, 1, 2, 3].map(() => new Vector3()), top = [0, 1, 2, 3].map(() => new Vector3()), low = [0, 1, 2, 3].map(() => new Vector3());
  const tri = (x: Vector3, y: Vector3, z: Vector3, cx: Color, cy = cx, cz = cx) => { P.push(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z); for (const k of [cx, cy, cz]) C.push(k.r, k.g, k.b); };
  for (let j = 0; j < o.nv; j++) for (let i = 0; i < o.nu; i++) {
    if (used[j * o.nu + i]) continue; let w = 1, h = 1; if (r() < (o.wide ?? 0.25)) { if (r() < 0.5) { if (i + 1 < o.nu && !used[j * o.nu + i + 1]) w = 2; } else if (j + 1 < o.nv && !used[(j + 1) * o.nu + i]) h = 2; }
    const u0 = (i + gap) / o.nu, u1 = (i + w - gap) / o.nu, v0 = (j + gap) / o.nv, v1 = (j + h - gap) / o.nv, um = (u0 + u1) / 2, vm = (v0 + v1) / 2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) used[(j + y) * o.nu + i + x] = 1;
    const col = o.color?.(um, vm, r) ?? r.pick(cols); const skip = r() < (o.missing ?? 0), k1 = r(), k2 = r(), k3 = r(), k4 = r(); if (skip !== !!o.invert || o.open?.(um, vm)) continue;
    f(u0, v0, q[0]); f(u1, v0, q[1]); f(u1, v1, q[2]); f(u0, v1, q[3]); n.crossVectors(a.copy(q[2]).sub(q[0]), b.copy(q[3]).sub(q[1])); if (n.lengthSq() < 1e-8) continue; n.normalize();
    const up = lift + k1 * lift * 0.9; for (let k = 0; k < 4; k++) { top[k].copy(q[k]).addScaledVector(n, up); low[k].copy(q[k]).addScaledVector(n, up - th); }
    c.set(col).offsetHSL(-0.012 + k2 * 0.024, 0, -0.05 + k3 * 0.085); t.copy(c).lerp(edge, 0.08 + k4 * 0.22); // grime gathers at the lower edge
    tri(top[0], top[1], top[2], t, t, c); tri(top[0], top[2], top[3], t, c, c); if (fine || th > 0.3) for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; tri(top[k], low[k], low[m], edge); tri(top[k], low[m], top[m], edge); }
    t.copy(edge).lerp(c, 0.3); if (!fine || o.back === false) continue; tri(low[0], low[2], low[1], t); tri(low[0], low[3], low[2], t);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals(); return g;
}
/** Surface of a limb: rings along a centre line. Returns f(u, v) for plates(): u round, v along. */
export function limb(pts: [number, number, number][], radii: (number | [number, number])[], side = new Vector3(1, 0, 0)) {
  const cu = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n = pts.length - 1, p = new Vector3(), d = new Vector3(), x = new Vector3(), y = new Vector3();
  const at = (v: number) => { const k = Math.min(n - 1e-6, Math.max(0, v * n)), i = Math.floor(k), f = k - i, e = f * f * (3 - 2 * f), g = (q: number | [number, number]) => (Array.isArray(q) ? q : [q, q]), A = g(radii[i]), B = g(radii[i + 1]); return [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e]; };
  const f = (u: number, v: number, o: Vector3, grow = 0) => { cu.getPoint(v, p); cu.getTangent(v, d); y.crossVectors(d, side).normalize(); x.crossVectors(y, d).normalize(); const [a, b] = at(v), t = u * Math.PI * 2; o.copy(p).addScaledVector(x, Math.cos(t) * (a + grow)).addScaledVector(y, Math.sin(t) * (b + grow)); }; return f;
}
/** Hoops inside a limb surface, so that gaps in the panels show a skeleton. */
export function hoops(f: (u: number, v: number, o: Vector3, grow?: number) => void, count: number, inset: number, w: number, color: ColorRepresentation, sides = 10, from = 0, to = 1): BufferGeometry[] {
  const o: BufferGeometry[] = [], a = new Vector3(), b = new Vector3(); for (let k = 0; k < count; k++) { const v = from + ((to - from) * (k + 0.5)) / count; for (let i = 0; i < sides; i++) { f(i / sides, v, a, -inset); f((i + 1) / sides, v, b, -inset); o.push(beamGeo(a, b, w, color)); } } return o;
}
