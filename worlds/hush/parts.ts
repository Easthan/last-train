/** Small building kit: painted boxes, gables, ribbons to walk on. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, Vector3, type ColorRepresentation } from 'three';
import { at, displace, fbm3, merge, paint } from '../../src/core';
export class Kit {
  solid: BufferGeometry[] = []; loose: BufferGeometry[] = []; lit: BufferGeometry[] = [];
  /** A box with its foot at y. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: ColorRepresentation, o: { ry?: number; rx?: number; rz?: number; loose?: boolean; lit?: boolean } = {}) { const g = paint(at(new BoxGeometry(w, h, d), x, y + h / 2, z, o.ry ?? 0, 1, o.rx ?? 0, o.rz ?? 0), c); (o.lit ? this.lit : o.loose ? this.loose : this.solid).push(g); return this; }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, c: ColorRepresentation, o: { seg?: number; loose?: boolean; lit?: boolean; rx?: number; rz?: number; ry?: number } = {}) { const g = paint(at(new CylinderGeometry(r1, r0, h, o.seg ?? 8), x, y + h / 2, z, o.ry ?? 0, 1, o.rx ?? 0, o.rz ?? 0), c); (o.lit ? this.lit : o.loose ? this.loose : this.solid).push(g); return this; }
  cone(r: number, h: number, x: number, y: number, z: number, c: ColorRepresentation, seg = 6, loose = false) { (loose ? this.loose : this.solid).push(paint(at(new ConeGeometry(r, h, seg), x, y + h / 2, z), c)); return this; }
  add(g: BufferGeometry, loose = false) { (loose ? this.loose : this.solid).push(g); return this; }
  /** Place everything built so far. */
  move(x: number, y: number, z: number, ry = 0) { for (const l of [this.solid, this.loose, this.lit]) l.forEach((g) => at(g, x, y, z, ry)); return this; }
  take(k: Kit) { this.solid.push(...k.solid); this.loose.push(...k.loose); this.lit.push(...k.lit); return this; }
}
const n2 = (g: BufferGeometry) => { g.computeVertexNormals(); return g; };
/** A wall end: triangle over a box, extruded. */
export function gableEnd(w: number, h: number, t: number, c: ColorRepresentation): BufferGeometry { const a = w / 2, z = t / 2, P = [-a, 0, z, a, 0, z, 0, h, z, a, 0, -z, -a, 0, -z, 0, h, -z, -a, 0, -z, -a, 0, z, 0, h, z, -a, 0, -z, 0, h, z, 0, h, -z, a, 0, z, a, 0, -z, 0, h, -z, a, 0, z, 0, h, -z, 0, h, z], g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); return paint(n2(g), c); }
export interface RibbonOpts { width: number | ((u: number) => number); thick: number; color: ColorRepresentation | ((p: Vector3, n: Vector3, o: Color) => void); every?: number; ripple?: number; crown?: number }
/** A road through the air: flat across, following points, `thick` deep. The top is the line itself. */
export function ribbon(points: Vector3[], o: RibbonOpts): BufferGeometry {
  const c = new CatmullRomCurve3(points, false, 'centripetal'), L = c.getLength(), n = Math.ceil(L / (o.every ?? 1.6)), P: number[] = [], I: number[] = [], t = new Vector3(), s = new Vector3(), p = new Vector3();
  for (let i = 0; i <= n; i++) { const u = i / n; c.getPointAt(u, p); c.getTangentAt(u, t); s.set(-t.z, 0, t.x).normalize(); const w = (typeof o.width === 'function' ? o.width(u) : o.width) / 2, k = 1 + (o.ripple ?? 0) * Math.abs(Math.sin(i * 0.9)), e = o.crown ?? 0; for (const [a, b] of [[-1, 0], [1, 0], [1.12 * k, e * k], [1.2 * k, -o.thick * 0.3], [0.55, -o.thick], [-0.55, -o.thick], [-1.2 * k, -o.thick * 0.3], [-1.12 * k, e * k]]) P.push(p.x + s.x * a * w, p.y + b, p.z + s.z * a * w); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = i * 8 + j, b = i * 8 + ((j + 1) % 8); I.push(a, a + 8, b + 8, a, b + 8, b); } for (const e of [0, n * 8]) for (let j = 1; j < 7; j++) e ? I.push(e, e + j + 1, e + j) : I.push(e, e + j, e + j + 1);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals(); return paint(f, o.color);
}
/** A rock: a lump, flattened, with snow where snow would lie. */
export function rock(g: BufferGeometry, amount: number, scale: number, seed: number, dark = '#2a3150', snow = '#b9cfee'): BufferGeometry { const a = new Color(dark), b = new Color(snow); return paint(displace(g, amount, scale, seed), (p, n, o) => { const k = n.y + 0.25 * fbm3(p.x, p.y, p.z, 2, seed); o.copy(a).lerp(b, k > 0.55 ? 1 : k > 0.42 ? 0.45 : 0).offsetHSL(0, 0, 0.03 * fbm3(p.x * 2, p.y * 2, p.z * 2, 2, 5)); }); }
export const mergeAll = (l: BufferGeometry[]) => merge(l);
