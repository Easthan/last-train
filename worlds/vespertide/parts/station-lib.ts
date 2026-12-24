/** Shapes the people of Vespertide made everything from: bell curves, battered walls, worn steps. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, Shape, ShapeGeometry, ShapeUtils, SphereGeometry, TorusGeometry, Vector2, Vector3, type Material } from 'three';
import { at, fbm3, paint, sweep, type WorldContext } from '../../../src/core';


export const K = { verm: '#c8452c', ochre: '#d99a3c', cream: '#e8d9b8', green: '#2f6b58', gold: '#e0b050', bone: '#cbbd9e', wood: '#6b3f2a', dark: '#3b302c', iron: '#3f4a48', verdi: '#5c9480', rust: '#8a4a30', amber: '#ffb45a' };
export type Tone = (p: Vector3, n: Vector3, c: Color) => void;
const tmp = new Color();
/** A colour that has stood outdoors for nine generations: mottled, dirty at the foot, pale on top. */
export const tone = (hex: string, v = 0.12, seed = 1, foot = 0): Tone => { const base = new Color(hex); return (p, n, c) => { const k = fbm3(p.x * 0.55, p.y * 0.4, p.z * 0.55, 3, seed); c.copy(base).offsetHSL(k * 0.02, 0, k * v + (n.y > 0.6 ? 0.03 : n.y < -0.5 ? -0.08 : 0)); if (foot && p.y < foot) c.multiplyScalar(0.7 + 0.3 * Math.max(0, p.y / foot)); }; };
/** Two colours mixed by noise: plaster off stone, verdigris over bronze. */
export const mixed = (a: string, b: string, amount = 0.5, scale = 0.6, seed = 1): Tone => { const A = new Color(a), B = new Color(b); return (p, _n, c) => { const k = fbm3(p.x * scale, p.y * scale, p.z * scale, 3, seed) * 1.6 + amount; c.copy(A).lerp(B, Math.max(0, Math.min(1, k))).offsetHSL(0, 0, fbm3(p.x * 3, p.y * 3, p.z * 3, 2, seed + 2) * 0.05); }; };
export const hot = (hex: string, k: number) => tmp.set(hex).multiplyScalar(k).clone();

/** Rings of a chamfered rectangle: [y, half width, half depth]. Everything square grows from this. */
export function loft(rings: [number, number, number][], ch = 0.08, sub = 0, caps = 3): BufferGeometry {
  const out = (hw: number, hd: number) => { const c = Math.min(ch, hw * 0.8, hd * 0.8), q: [number, number][] = [], c4: [number, number][] = [[hw - c, hd], [hw, hd - c], [hw, -hd + c], [hw - c, -hd], [-hw + c, -hd], [-hw, -hd + c], [-hw, hd - c], [-hw + c, hd]]; for (let i = 0; i < 8; i++) { const a = c4[i], b = c4[(i + 1) % 8], n = i % 2 ? Math.max(1, sub) : 1; for (let k = 0; k < n; k++) q.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return q; };
  const R = rings.map((r) => out(r[1], r[2])), m = R[0].length, P: number[] = [], v = (i: number, j: number) => { const q = R[i][j % m]; P.push(q[0], rings[i][0], q[1]); };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { v(i, j); v(i, j + 1); v(i + 1, j + 1); v(i, j); v(i + 1, j + 1); v(i + 1, j); }
  const e = rings.length - 1; if (caps & 1) for (let j = 0; j < m; j++) { P.push(0, rings[e][0], 0); v(e, j); v(e, j + 1); } if (caps & 2) for (let j = 0; j < m; j++) { P.push(0, rings[0][0], 0); v(0, j + 1); v(0, j); }
  // Corners were listed clockwise seen from above, so turn every triangle round.
  for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals();
  // Which way round it came out is settled here, once and for all.
  const n = g.getAttribute('normal'), p = g.getAttribute('position'); let s = 0; for (let i = 0; i < Math.min(p.count, m * 6); i++) s += n.getX(i) * p.getX(i) + n.getZ(i) * p.getZ(i); if (s < 0) { const a = p.array as Float32Array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } g.computeVertexNormals(); }
  return g;
}
/** A bevelled, slightly tapered block standing on y = 0. */
export const block = (w: number, h: number, d: number, taper = 0.96, ch = Math.min(0.06, w * 0.2, h * 0.3, d * 0.2)) => loft([[0, w / 2, d / 2], [h - ch, (w / 2) * taper, (d / 2) * taper], [h, (w / 2) * taper - ch, (d / 2) * taper - ch]], ch);
/** The bell roof on a rectangular plan. */
export const bellRoof = (w: number, d: number, h: number, over = 0.7, rows = 10) => { const r: [number, number, number][] = []; for (let i = 0; i <= rows; i++) { const t = i / rows, k = t < 0.16 ? 1 - t * 1.5 : 0.76 * Math.pow(Math.cos(((t - 0.16) / 0.84) * Math.PI * 0.5), 0.72) + 0.015; const lip = i && i < rows ? 0.05 : 0; r.push([t * h, (w / 2 + over) * k + lip, (d / 2 + over) * k + lip]); if (i && i < rows && rows > 4) r.push([t * h + 0.02, (w / 2 + over) * k - 0.03, (d / 2 + over) * k - 0.03]); } return loft(r, 0.35); };
export const roofTone = (hex: string, h: number, rows: number, seed: number): Tone => { const b = new Color(hex); return (p, n, c) => { const row = Math.floor((p.y / h) * rows + 0.02), k = fbm3(p.x * 1.1 + row * 7, row * 3.1, p.z * 1.1, 2, seed); c.copy(b).offsetHSL(k * 0.03, 0, k * 0.16 + (row % 2 ? 0.025 : -0.02)); if (n.y < -0.3) c.multiplyScalar(0.6); }; };
/** Turned shapes. The profile may run either way; faces always end up outside. */
export const lathe = (prof: [number, number][], seg = 14) => { let a = 0; for (let i = 1; i < prof.length; i++) a += ((prof[i][0] + prof[i - 1][0]) / 2) * (prof[i][1] - prof[i - 1][1]) + 1e-3 * (prof[i - 1][0] - prof[i][0]) * 0; const flatTop = Math.abs(a) < 1e-6; const pts = a < 0 || flatTop ? [...prof].reverse() : prof; return new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg); };
export const rod = (a: Vector3, b: Vector3, r: number, r2 = r, seg = 6) => { const d = b.clone().sub(a), l = d.length(), g = new CylinderGeometry(r2, r, l, seg, 1); g.translate(0, l / 2, 0); const y = d.normalize(), x = Math.abs(y.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0).cross(y).normalize(), z = x.clone().cross(y); return g.applyMatrix4(new Matrix4().makeBasis(x, y, z).setPosition(a)); };
/** Square bar along points. `side` is the direction its width lies in. */
export function bar(pts: Vector3[], w: number, h: number, side = new Vector3(0, 0, 1), cap = true) {
  const f = pts.map((p, i) => { const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), x = side.clone().addScaledVector(t, -side.dot(t)).normalize(), y = t.clone().cross(x); return new Matrix4().makeBasis(x, y, t).setPosition(p); });
  const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => new Vector2(a, b)), g = sweep(q, f, false); if (!cap) return g;
  const A = g.getAttribute('position').array as Float32Array, P = new Float32Array(A.length + 36); P.set(A); let k = A.length; const put = (m: Matrix4, o: number[]) => o.forEach((i) => { const v = new Vector3(q[i].x, q[i].y, 0).applyMatrix4(m); P[k++] = v.x; P[k++] = v.y; P[k++] = v.z; }); put(f[0], [0, 2, 1, 0, 3, 2]); put(f[f.length - 1], [0, 1, 2, 0, 2, 3]);
  const r = new BufferGeometry(); r.setAttribute('position', new BufferAttribute(P, 3)); r.computeVertexNormals(); return r;
}
/** Half of everything: the ogee arch, from left foot over the point to right foot. */
export function ogee(w: number, h: number, n = 6, spring = 0.52): Vector2[] {
  const ys = h * spring, H = h - ys, half: Vector2[] = [new Vector2(-w / 2, 0)]; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, b = (a: number, c: number, d: number, e: number) => u * u * u * a + 3 * u * u * t * c + 3 * u * t * t * d + t * t * t * e; half.push(new Vector2(b(-w / 2, -w / 2, -w * 0.05, 0), b(ys, ys + H * 0.62, ys + H * 0.62, h))); } const r = half.slice(0, -1).reverse().map((p) => new Vector2(-p.x, p.y)); return [...half, ...r];
}
export const flat = (pts: Vector2[], holes: Vector2[][] = []) => { const s = new Shape(pts); for (const h of holes) s.holes.push(new Shape(h)); return new ShapeGeometry(s, 1); };
/** A slab of wall with openings, front face at z = +t/2. */
export function wall(outline: Vector2[], holes: Vector2[][], t: number): BufferGeometry {
  const rev = (a: Vector2[], ccw: boolean) => (ShapeUtils.isClockWise(a) === ccw ? [...a].reverse() : a), o = rev(outline, true), hs = holes.map((h) => rev(h, false)), all = [o, ...hs].flat(), f = ShapeUtils.triangulateShape(o, hs), P: number[] = [], z = t / 2, put = (p: Vector2, k: number) => P.push(p.x, p.y, k);
  for (const [a, b, c] of f) { put(all[a], z); put(all[b], z); put(all[c], z); put(all[a], -z); put(all[c], -z); put(all[b], -z); }
  for (const l of [o, ...hs]) for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; put(a, z); put(a, -z); put(b, -z); put(a, z); put(b, -z); put(b, z); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}
export const rect = (x0: number, y0: number, x1: number, y1: number) => [new Vector2(x0, y0), new Vector2(x1, y0), new Vector2(x1, y1), new Vector2(x0, y1)];
export const shift = (p: Vector2[], x: number, y: number) => p.map((q) => new Vector2(q.x + x, q.y + y));
/** Cut big triangles until paint and curves have something to hold on to. */
export function fine(g: BufferGeometry, max: number): BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g, a = src.getAttribute('position').array, out: number[] = [], st: number[][] = []; for (let i = 0; i < a.length; i += 9) st.push(Array.from(a.slice(i, i + 9)));
  while (st.length) { const t = st.pop()!, L = [0, 1, 2].map((k) => { const i = k * 3, j = ((k + 1) % 3) * 3; return Math.hypot(t[i] - t[j], t[i + 1] - t[j + 1], t[i + 2] - t[j + 2]); }), k = L[0] >= L[1] && L[0] >= L[2] ? 0 : L[1] >= L[2] ? 1 : 2; if (L[k] <= max) { out.push(...t); continue; } const A = t.slice(k * 3, k * 3 + 3), B = t.slice(((k + 1) % 3) * 3, ((k + 1) % 3) * 3 + 3), D = t.slice(((k + 2) % 3) * 3, ((k + 2) % 3) * 3 + 3), M = A.map((x, i) => (x + B[i]) / 2); st.push([...A, ...M, ...D], [...M, ...B, ...D]); }
  const r = new BufferGeometry(); r.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); r.computeVertexNormals(); return r;
}

/** Joins painted parts without searching for shared corners: quick enough to do mid-journey. */
function join(list: BufferGeometry[]): BufferGeometry {
  let nv = 0, ni = 0; for (const g of list) { const c = g.getAttribute('position').count; nv += c; ni += g.index ? g.index.count : c; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
  for (const g of list) { const c = g.getAttribute('position').count; P.set(g.getAttribute('position').array as Float32Array, v * 3); N.set(g.getAttribute('normal').array as Float32Array, v * 3); C.set(g.getAttribute('color').array as Float32Array, v * 3); if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) I[i++] = a[k] + v; } else for (let k = 0; k < c; k++) I[i++] = v + k; v += c; g.dispose(); }
  // A sliver with no normal would turn into a burning white dot.
  for (let k = 0; k < N.length; k += 3) if (!(Math.abs(N[k]) + Math.abs(N[k + 1]) + Math.abs(N[k + 2]) > 1e-3)) { N[k] = 0; N[k + 1] = 1; N[k + 2] = 0; }
  const r = new BufferGeometry(); r.setAttribute('position', new BufferAttribute(P, 3)); r.setAttribute('normal', new BufferAttribute(N, 3)); r.setAttribute('color', new BufferAttribute(C, 3)); r.setIndex(new BufferAttribute(I, 1)); r.computeBoundingSphere(); return r;
}
export type Kind = 'stone' | 'leaf' | 'flame' | 'bronze' | 'tile' | 'glow' | 'cloth' | 'glass';
/** Collects painted parts by material, then makes one mesh of each. `hull` is what the body bumps into. */
export class Bag {
  parts: Partial<Record<Kind, BufferGeometry[]>> = {}; hulls: BufferGeometry[] = []; casts: BufferGeometry[] = [];
  /** Detail: 2 beside you on a PC, 1 further off or on a phone, 0 far off on a phone. */
  constructor(readonly lv = 2) {}
  add(k: Kind, g: BufferGeometry, c?: string | Color | Tone) { if (c !== undefined || !g.getAttribute('color')) paint(g, c ?? '#ffffff'); if (!g.getAttribute('normal')) g.computeVertexNormals(); (this.parts[k] ??= []).push(g); return this; }
  hull(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { this.hulls.push(at(new BoxGeometry(w, h, d), x, y, z, ry, 1, rx, rz)); return this; }
  solid(g: BufferGeometry) { this.hulls.push(g.clone()); return g; }
  /** Put another bag inside this one, moved. */
  take(b: Bag, x: number, y: number, z: number, ry = 0) { for (const k of Object.keys(b.parts) as Kind[]) for (const g of b.parts[k]!) (this.parts[k] ??= []).push(at(g, x, y, z, ry)); for (const h of b.hulls) this.hulls.push(at(h, x, y, z, ry)); for (const h of b.casts) this.casts.push(at(h, x, y, z, ry)); return this; }
  /** Fewer materials for what is far: everything solid becomes stone. */
  plain() { const p = this.parts; for (const k of ['bronze', 'leaf', 'tile', 'cloth'] as Kind[]) if (p[k]) { (p.stone ??= []).push(...p[k]!); delete p[k]; } return this; }
  async build(ctx: WorldContext, M: Record<Kind | 'cast', Material>, into: { group: Group; onFree?(fn: () => void): void }, o: { shadow?: Kind[]; tag?: string; name?: string; /** cut into pieces along z, so the far ones are not drawn */ bins?: number } = {}) {
    for (const k of Object.keys(this.parts) as Kind[]) {
      const sets = new Map<number, BufferGeometry[]>(); for (const g of this.parts[k]!) { const i = o.bins ? Math.floor(g.getAttribute('position').getZ(0) / o.bins) : 0; (sets.get(i) ?? sets.set(i, []).get(i)!).push(g); }
      for (const l of sets.values()) { const m = new Mesh(join(l), M[k]); m.castShadow = !!o.shadow?.includes(k); m.receiveShadow = k !== 'flame' && k !== 'glow'; m.name = `station:${o.name ?? ''}:${k}`; m.userData.noCollide = true; m.matrixAutoUpdate = false; if (k === 'glass') m.renderOrder = 5; into.group.add(m); await ctx.breathe(); }
    }
    if (this.casts.length) { for (const h of this.casts) paint(h, '#fff'); const m = new Mesh(join(this.casts), M.cast); m.castShadow = true; m.userData.noCollide = true; m.name = `station:${o.name ?? ''}:cast`; into.group.add(m); }
    if (this.hulls.length) { for (const h of this.hulls) if (!h.getAttribute('color')) paint(h, '#fff'); const g = join(this.hulls); const c = ctx.physics.addGeometry(g, undefined, { tag: o.tag ?? 'stone' }); into.onFree?.(() => { ctx.physics.remove(c); g.dispose(); }); await ctx.breathe(); }
    this.parts = {}; this.hulls = []; this.casts = [];
  }
}
// ---- small things made once and used everywhere (each returns its own bag, standing at its own origin)
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** A window facing +z: glowing pane, ogee frame, sill, leaded cross. */
export function windowAt(b: Bag, x: number, y: number, z: number, w: number, h: number, o: { lit?: number; frame?: string; ry?: number; shut?: string } = {}) {
  const n = b.lv > 1 ? 3 : b.lv, pts = n ? ogee(w, h, n) : [new Vector2(-w / 2, 0), new Vector2(-w / 2, h * 0.56), new Vector2(0, h), new Vector2(w / 2, h * 0.56), new Vector2(w / 2, 0)], l = new Bag(b.lv), lit = o.lit ?? 1, fr = o.frame ?? K.bone; const pane = flat(pts); pane.translate(0, 0, 0.02);
  if (lit > 0) l.add('flame', pane, (p, _n, c) => { c.set('#ff9c3e').lerp(tmp.set('#ffdf9a'), Math.max(0, 1 - Math.hypot(p.x / w * 1.6, p.y / h - 0.35) * 1.5)).multiplyScalar(lit * (0.75 + 0.7 * Math.max(0, 1 - p.y / h))); }); else l.add('stone', pane, '#1a2422');
  // Frame: a face and an inner reveal, no more than the eye can find.
  { const P: number[] = [], q = (a: number[], b2: number[], c: number[], d: number[]) => P.push(...a, ...b2, ...c, ...a, ...c, ...d), O = (p: Vector2, k: number) => [p.x * (1 + (0.2 * k) / w * 2), p.y * (1 + (0.18 * k) / h) , 0.17], I = (p: Vector2, z: number) => [p.x, p.y, z]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1]; q(I(a, 0.17), O(a, 1), O(c, 1), I(c, 0.17)); if (b.lv > 0) q(I(a, 0.02), I(a, 0.17), I(c, 0.17), I(c, 0.02)); if (b.lv > 1) q(O(a, 1), [O(a, 1)[0], O(a, 1)[1], 0], [O(c, 1)[0], O(c, 1)[1], 0], O(c, 1)); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); l.add('stone', g, fr); }
  if (b.lv > 0) l.add('stone', at(new BoxGeometry(w + 0.5, 0.15, 0.4), 0, -0.08, 0.13), fr); if (b.lv > 1) for (const [a, c, d, e] of [[0.045, h * 0.95, 0, h * 0.47], [w, 0.045, 0, h * 0.42]]) { const g = new BoxGeometry(a, c, 0.04); l.add('stone', at(g, d, e, 0.05), K.dark); }
  if (o.shut && b.lv > 0) for (const s of [-1, 1]) l.add('stone', at(new BoxGeometry(w * 0.5, h * 0.62, 0.06), s * (w * 0.88), h * 0.33, 0.12, s * 0.25), o.shut);
  b.take(l, x, y, z, o.ry ?? 0);
}
/** Bell-shaped lamp, hanging: hood at the origin, light below it. */
export function lamp(b: Bag, x: number, y: number, z: number, s = 1, cord = 0, strength = 2.4) {
  b.add('bronze', at(lathe([[0.02, 0.62], [0.09, 0.6], [0.14, 0.45], [0.2, 0.2], [0.34, 0.03], [0.36, 0], [0.3, 0.03], [0.1, 0.4]].filter((_, i) => b.lv > 1 || (i !== 2 && i !== 4 && i < 6)) as [number, number][], b.lv > 1 ? 9 : 5), x, y, z, 0, s), mixed('#a8742f', K.verdi, 0.35, 2, 3));
  b.add('flame', at(lathe([[0.001, -0.26], [0.12, -0.2], [0.17, -0.05], [0.12, 0.12], [0.001, 0.16]].filter((_, i) => b.lv > 1 || i !== 1) as [number, number][], b.lv > 1 ? 8 : 4), x, y, z, 0, s), hot('#ffc063', strength)); if (cord) b.add('stone', at(new CylinderGeometry(0.018, 0.018, cord, 4), x, y + 0.6 * s + cord / 2, z), K.iron);
}
export function smallBell(b: Bag, x: number, y: number, z: number, r: number, c: string | Tone = '#c8953f', seg = r < 0.25 ? 8 : 12) { if (b.lv < 2) { b.add('bronze', at(lathe([[0.3, 1.6], [0.55, 1.05], [1, 0], [0.4, 1]], 6), x, y, z, 0, r), c); return; } b.add('bronze', at(lathe([[0.02, 1.62], [0.3, 1.6], [0.46, 1.45], [0.55, 1.05], [0.64, 0.6], [0.82, 0.22], [1, 0], [0.88, 0.06], [0.6, 0.5], [0.4, 1.3]], seg), x, y, z, 0, r), c); b.add('bronze', at(new TorusGeometry(0.2, 0.06, 3, 7), x, y + 1.75 * r, z, 0, r), c); b.add('bronze', at(new SphereGeometry(0.2, 5, 4), x, y + 0.02 * r, z, 0, r), '#5a4a38'); }
export const chain = (b: Bag, a: Vector3, c: Vector3, sag: number, size = 0.13, col: string = K.iron) => { if (b.lv < 2) { const m = a.clone().lerp(c, 0.5); m.y -= sag; b.add('stone', bar([a, m, c], size * 0.6, size * 0.6, V(0.3, 0, 1), false), col); return; } const n = Math.max(3, Math.round(a.distanceTo(c) / (size * 1.75))), g: Vector3[] = []; for (let i = 0; i <= n; i++) { const t = i / n; g.push(a.clone().lerp(c, t).setY(a.y + (c.y - a.y) * t - sag * 4 * t * (1 - t))); } for (let i = 0; i < n; i++) { const d = g[i + 1].clone().sub(g[i]).normalize(), m = g[i].clone().add(g[i + 1]).multiplyScalar(0.5), x = new Vector3(0, 1, 0).cross(d); if (x.lengthSq() < 0.01) x.set(1, 0, 0); x.normalize(); const y = d.clone().cross(x); const t = new TorusGeometry(size * 0.62, size * 0.2, 3, 5); t.scale(1, 0.72, 1); if (i % 2) t.rotateX(Math.PI / 2); b.add('stone', t.applyMatrix4(new Matrix4().makeBasis(d, y, x).setPosition(m)), col); } };
export const pot = (b: Bag, x: number, y: number, z: number, s: number, c: string, plant = true, seed = 1) => { b.add('stone', at(lathe([[0.001, 0], [0.24, 0], [0.4, 0.3], [0.42, 0.5], [0.3, 0.68], [0.36, 0.76], [0.3, 0.78], [0.25, 0.66], [0.001, 0.6]].filter((_, i) => b.lv > 1 || i % 2 === 0) as [number, number][], b.lv > 1 ? 11 : 6), x, y, z, 0, s), tone(c, 0.14, seed)); if (plant) for (let i = 0; i < (b.lv > 1 ? 7 : b.lv ? 4 : 0); i++) { const a = i * 0.9 + seed, l = 0.7 + 0.35 * Math.sin(seed * 3 + i * 2.2); b.add('leaf', bar([V(0, 0, 0), V(Math.cos(a) * 0.14, l * 0.6, Math.sin(a) * 0.14), V(Math.cos(a) * 0.42, l, Math.sin(a) * 0.42), V(Math.cos(a) * 0.7, l * 0.85, Math.sin(a) * 0.7)].map((p) => p.multiplyScalar(s).add(V(x, y + 0.6 * s, z))), 0.09 * s, 0.012, V(-Math.sin(a), 0, Math.cos(a)), false), i % 3 ? '#5f8a4a' : '#89a052'); } };
/** Long bench: slatted seat between carved bell-curved ends. Runs along z, seat faces +x. */
export function bench(b: Bag, x: number, y: number, z: number, l = 3, ry = 0) { const q = new Bag(b.lv); if (b.lv < 2) { q.add('stone', at(new BoxGeometry(0.56, 0.08, l), 0, 0.46, 0), '#9a5a34'); q.add('stone', at(new BoxGeometry(0.08, 0.5, l), -0.3, 0.74, 0, 0, 1, 0, 0.3), '#9a5a34'); q.hull(0.6, 0.5, l, 0, 0.25, 0); b.take(q, x, y, z, ry); return; } for (const s of [-1, 1]) q.add('stone', at(wall([[-0.32, 0], [0.34, 0], [0.26, 0.3], [0.3, 0.46], [-0.12, 0.44], [-0.2, 0.78], [-0.36, 1.04], [-0.46, 1.0], [-0.34, 0.6], [-0.26, 0.28]].map(([a, c]) => new Vector2(a, c)), [], 0.12), 0, 0, (s * l) / 2), mixed(K.iron, K.verdi, 0.5, 2)); for (let i = 0; i < 4; i++) q.add('stone', at(new BoxGeometry(0.12, 0.05, l - 0.1), 0.22 - i * 0.13, 0.48, 0), tone('#9a5a34', 0.1, i)); for (let i = 0; i < 3; i++) q.add('stone', at(new BoxGeometry(0.04, 0.11, l - 0.1), -0.24 - i * 0.06, 0.64 + i * 0.16, 0, 0, 1, 0, 0.35), tone('#9a5a34', 0.1, i + 4)); q.hull(0.6, 0.5, l, 0, 0.25, 0); b.take(q, x, y, z, ry); }
/** Balustrade of little bells between piers, from a to c. */
export function balustrade(b: Bag, a: Vector3, c: Vector3, o: { h?: number; piers?: boolean; every?: number; col?: string } = {}) {
  const h = o.h ?? 1.02, L = a.distanceTo(c), d = c.clone().sub(a).normalize(), side = new Vector3(0, 1, 0).cross(d).normalize(), n = b.lv ? Math.max(1, Math.round(L / (b.lv > 1 ? o.every ?? 0.6 : 1.1))) : 0, col = o.col ?? K.bone, up = V(0, h, 0), ry = Math.atan2(-d.z, d.x);
  b.add('stone', bar([a.clone().add(up), c.clone().add(up)], 0.34, 0.14, side), tone(col, 0.12, 5)); b.add('stone', bar([a.clone().add(V(0, 0.08, 0)), c.clone().add(V(0, 0.08, 0))], 0.36, 0.16, side), tone(col, 0.12, 6));
  for (let i = 0; i < n; i++) { const p = a.clone().lerp(c, (i + 0.5) / n); b.add('stone', at(lathe(b.lv > 1 ? [[0.13, 0.15], [0.12, 0.28], [0.055, 0.52], [0.085, 0.72], [0.06, h - 0.05]] : [[0.13, 0.15], [0.06, h - 0.05]], b.lv > 1 ? 6 : 4), p.x, p.y, p.z), tone(i % 5 === 2 ? '#bfa982' : col, 0.1, i)); }
  if (o.piers !== false) for (const p of [a, c]) pier(b, p.x, p.y, p.z, h + 0.18, ry, col);
  const m = a.clone().add(c).multiplyScalar(0.5); b.hulls.push(new BoxGeometry(L, h + 0.6, 0.35).applyMatrix4(new Matrix4().makeBasis(d, side.clone().cross(d), side).setPosition(m.x, m.y + h / 2, m.z)));
}
export function pier(b: Bag, x: number, y: number, z: number, h: number, ry = 0, col: string = K.bone, ball = true) { if (b.lv < 2) { b.add('stone', at(loft([[-0.1, 0.3, 0.3], [h - 0.05, 0.24, 0.24], [h, 0.34, 0.34], [h + 0.16, 0.3, 0.3]], 0.02, 0, 1), x, y, z, ry), col); if (ball && b.lv) b.add('stone', at(lathe([[0.25, 0], [0.13, 0.3], [0.001, 0.5]], 5), x, y + h + 0.16, z), '#8a8358'); return; } b.add('stone', at(loft([[-0.1, 0.34, 0.34], [0.2, 0.34, 0.34], [0.28, 0.26, 0.26], [h - 0.1, 0.24, 0.24], [h, 0.34, 0.34], [h + 0.1, 0.34, 0.34], [h + 0.18, 0.2, 0.2]], 0.05), x, y, z, ry), tone(col, 0.14, x + z)); if (ball) b.add('stone', at(lathe([[0.12, 0], [0.25, 0.02], [0.2, 0.09], [0.15, 0.24], [0.12, 0.34], [0.04, 0.39], [0.075, 0.45], [0.001, 0.52]], 9), x, y + h + 0.16, z), mixed('#a8793a', K.verdi, 0.45, 1.5, 3)); }
