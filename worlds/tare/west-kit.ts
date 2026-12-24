/** Parts both halves of the west share: houses, stairs, ropes, lanterns. */
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { at, merge, paint, type Rng } from '../../src/core';
import { ball, bevel, box, C, cyl, helix, hoop, Kit, rod, turned } from './shared';

export const PLASTER = [C.porcelain, C.bone, C.bone, '#d9b48e', C.clay, C.rose, '#b9c4b2', '#e3cfa6', '#9db3ac'];
export const ROOFS = ['#3c6f74', '#2f5a68', '#8a5a48', '#6d4a44', '#4c7a72', '#a06a4c'];
export const CLOTHS = ['#d9b98a', '#c97f74', '#5f8f8c', '#e6d2a2', '#8a9a62', '#b58a9a'];

/** Three twisted strands, hanging from y1 down to y0. */
export function rope(r: number, y0: number, y1: number, pitch = 9, sides = 12, step = 1.6): BufferGeometry {
  const n = Math.ceil((y1 - y0) / step), P: number[] = [], I: number[] = [];
  for (let i = 0; i <= n; i++) { const y = y0 + ((y1 - y0) * i) / n, tw = (y / pitch) * Math.PI * 2; for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2, q = r * (0.86 + 0.2 * Math.abs(Math.cos(1.5 * (a - tw)))); P.push(Math.cos(a) * q, y, Math.sin(a) * q); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; I.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Steps drawn over a hidden ramp, winding from angle a0 to a1. */
export function stair(k: Kit, r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, color: string, tag = 'stone') {
  k.wall(helix(r0, r1, y0, y1, a0, a1, 0.4), tag); const n = Math.round((y1 - y0) / 0.24), w = r1 - r0, rm = (r0 + r1) / 2, run = (Math.abs(a1 - a0) * rm) / n;
  for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n, y = y0 + ((y1 - y0) * (i + 0.5)) / n; k.add(box(w, 0.5, run * 1.12, Math.cos(a) * rm, y - 0.24, Math.sin(a) * rm, -a), i % 2 ? color : '#c9b691'); }
}
/** Lit paper: hottest low in the middle, ribbed, cooler at the ends. */
export const paperGlow = (p: Vector3, n: Vector3, o: Color) => { const h = Math.max(0, 1 - Math.pow(Math.abs(p.y + 0.08) / 0.42, 1.6)), rib = 0.82 + 0.18 * Math.cos(Math.atan2(n.z, n.x) * 4); o.setRGB(1, 0.3 + 0.24 * h, 0.05 + 0.1 * h).multiplyScalar((0.42 + 0.42 * h) * rib); };
export const lantern = (hi = true) => !hi ? paint(turned([[0.1, -0.42], [0.33, -0.06], [0.1, 0.38]], 6), paperGlow) : merge([paint(turned([[0.1, -0.42], [0.27, -0.3], [0.33, -0.08], [0.33, 0.06], [0.25, 0.28], [0.1, 0.36]], 8), paperGlow), paint(cyl(0.16, 0.1, 0.1, 7, 0, 0.4, 0), '#3a2a20'), paint(cyl(0.13, 0.13, 0.07, 7, 0, -0.44, 0), '#3a2a20')]);
/** A little brass weight on a line: every household keeps itself level. */
export function tare(k: Kit, x: number, y: number, z: number, arm: number, drop: number) { k.add(rod([x, y, z - arm], [x, y + 0.2, z], 0.07, 4), C.darkWood); k.add(rod([x, y + 0.2, z], [x, y - drop, z], 0.02, 3), C.oldBrass); k.add(at(turned([[0.02, -0.5], [0.2, -0.2], [0.24, 0.05], [0.07, 0.22]], 7), x, y - drop, z), C.brass, 'brass'); }

export interface HouseOpts { floors: number; w: number; d: number; r: Rng; hi: boolean; roof?: number; door?: boolean; tint?: string; below?: number }
/** A leaning, overhanging town house. Front faces local +Z, foot at y 0. Returns roof height. */
export function house(k: Kit, o: HouseOpts): number {
  const { r, w, d, hi } = o, tint = o.tint ?? r.pick(PLASTER), trim = r.pick([C.wood, C.darkWood, C.darkWood, '#5d6a58']); let y = 0, W = w, D = d, zc = 0, xc = 0; const F = 3.6;
  if (o.below) k.add(box(w * 0.96, o.below, d * 0.94, 0, -o.below / 2, 0), C.bone);
  for (let i = 0; i < o.floors; i++) {
    const h = F * (i === o.floors - 1 && r() < 0.35 ? 0.82 : 1), c = new Color(i % 2 && r() < 0.6 ? r.pick(PLASTER) : tint).offsetHSL(r.range(-0.012, 0.012), 0, r.range(-0.05, 0.03));
    k.add(box(W, h, D, xc, y + h / 2, zc), c, 'window'); k.wall(box(W, h, D, xc, y + h / 2, zc));
    k.add(hi ? bevel(W + 0.35, 0.3, D + 0.35, 0.08, xc, y + h, zc) : box(W + 0.35, 0.3, D + 0.35, xc, y + h, zc), trim);
    if (hi) { for (const s of [-1, 1]) for (const t of [-1, 1]) k.add(box(0.26, h, 0.26, xc + s * W / 2, y + h / 2, zc + t * D / 2), trim); }
    if (i > 0 && hi) for (let b = 0; b < 3; b++) k.add(rod([xc - W * 0.4 + b * W * 0.4, y - 1.0, zc + D / 2 - 0.55], [xc - W * 0.4 + b * W * 0.4, y - 0.05, zc + D / 2 + 0.02], 0.09, 4), trim);
    if (i > 0 && r() < (hi ? 0.6 : 0.3)) { // a hanging bay with its own light
      const bx = xc + r.range(-0.22, 0.22) * W, bz = zc + D / 2; k.add(at(turned([[0.1, -1.1], [0.75, -0.35], [0.95, 0], [0.95, 0.35]], 8), bx, y + 1.2, bz), C.bone); k.add(cyl(0.86, 0.86, 1.25, 8, bx, y + 2.1, bz), '#ffb458', 'lamp'); if (hi) for (let q = 0; q < 8; q++) { const a = (q / 8) * Math.PI * 2 + 0.39; k.add(box(0.1, 1.3, 0.1, bx + Math.cos(a) * 0.9, y + 2.1, bz + Math.sin(a) * 0.9), trim); } k.add(at(turned([[1.15, 0], [0.7, 0.35], [0.12, 1.1], [0.05, 1.7]], 8), bx, y + 2.7, bz), r.pick(ROOFS));
    } else if (i > 0 && hi && r() < 0.5) { k.add(bevel(W * 0.7, 0.16, 1.2, 0.05, xc, y + 0.25, zc + D / 2 + 0.6), trim); k.add(rod([xc - W * 0.35, y + 1.2, zc + D / 2 + 1.15], [xc + W * 0.35, y + 1.2, zc + D / 2 + 1.15], 0.05, 4), C.brass); for (let q = 0; q <= 5; q++) k.add(rod([xc - W * 0.35 + (q * W * 0.7) / 5, y + 0.3, zc + D / 2 + 1.15], [xc - W * 0.35 + (q * W * 0.7) / 5, y + 1.2, zc + D / 2 + 1.15], 0.035, 3), C.brass); for (let q = 0; q < 3; q++) k.add(ball(r.range(0.25, 0.42), xc + r.range(-0.3, 0.3) * W, y + 0.55, zc + D / 2 + 0.6, 6), r.pick([C.moss, C.leaf, C.rose]), 'leaf'); }
    y += h; if (i < o.floors - 1) { const g = r.range(0.35, 0.9); zc += g / 2 + r.range(-0.1, 0.15); D += g * 0.8; W += r.range(-0.2, 0.7); xc += r.range(-0.25, 0.25); }
  }
  if (o.door !== false) { const dx = r.range(-0.25, 0.25) * w; k.add(bevel(1.7, 2.7, 0.3, 0.1, dx, 1.35, d / 2 + 0.02), trim); k.add(bevel(1.25, 2.35, 0.2, 0.05, dx, 1.2, d / 2 + 0.14), r.pick(['#2f7078', '#7a3f38', '#7a5238', '#46607a'])); k.add(ball(0.07, dx + 0.42, 1.15, d / 2 + 0.28, 5), C.brass); k.add(at(turned([[0.1, -0.25], [0.2, 0], [0.1, 0.25]], 6), dx + 1.25, 2.5, d / 2 + 0.5), C.lamp, 'lamp'); if (hi) { k.add(rod([dx + 1.25, 2.95, d / 2], [dx + 1.25, 2.8, d / 2 + 0.5], 0.04, 4), C.darkWood); if (r() < 0.6) awning(k, dx, 3.15, d / 2 + 0.1, 2.8, 1.6, r.pick(CLOTHS)); } }
  if (hi && r() < 0.55) tare(k, xc + W / 2 - 0.5, y - 0.5, zc + D / 2 + 1.1, 1.4, r.range(1.5, 4));
  const kind = o.roof ?? r.int(0, 3), rc = r.pick(ROOFS);
  if (kind === 0 || kind === 3) { const H = r.range(2.6, 4.6), g = () => at(turned([[0.79, 0], [0.55, 0.16], [0.3, 0.45], [0.1, 0.85], [0.03, 1]], 4), xc, y + 0.1, zc, Math.PI / 4).applyMatrix4(scaleAbout(xc, y + 0.1, zc, W + 0.5, H, D + 0.5)); k.put(g(), rc); if (hi) { k.add(at(turned([[0.05, 0], [0.24, 0.25], [0.08, 0.5], [0.14, 0.7], [0.01, 1.3]], 6), xc, y + H - 0.1, zc), C.brass, 'brass'); if (r() < 0.6) k.add(box(0.7, 2.2, 0.7, xc + W * 0.28, y + 1.2, zc - D * 0.2), C.clay); } y += H; }
  else if (kind === 1) { const n = 7, P: number[] = [], R = D / 2 + 0.25, H = r.range(1.6, 2.6); const v = (s: number, i: number) => { const a = (i / n) * Math.PI; return [xc + s * (W / 2 + 0.25), y + 0.1 + Math.sin(a) * H, zc + Math.cos(a) * R]; }; for (let i = 0; i < n; i++) { const a = v(-1, i), b = v(1, i), c = v(1, i + 1), e = v(-1, i + 1); P.push(...a, ...b, ...c, ...a, ...c, ...e); P.push(...b, xc + W / 2 + 0.25, y + 0.1, zc, ...c); P.push(...a, ...e, xc - W / 2 - 0.25, y + 0.1, zc); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); k.put(g, rc); y += H; }
  else { const t = 0.8; k.wall(box(W, 0.2, D, xc, y + 0.1, zc)); k.add(box(W - 0.2, 0.12, D - 0.2, xc, y + 0.16, zc), '#a99b80'); for (const s of [-1, 1]) { k.add(box(W + 0.1, t, 0.22, xc, y + t / 2, zc + (s * D) / 2), tint); k.add(box(0.22, t, D, xc + (s * W) / 2, y + t / 2, zc), tint); } if (hi) { for (let q = 0; q < 4; q++) { const px = xc + r.range(-0.35, 0.35) * W, pz = zc + r.range(-0.35, 0.35) * D; k.add(cyl(0.35, 0.45, 0.5, 7, px, y + 0.4, pz), C.clay); k.add(ball(r.range(0.45, 0.8), px, y + 1.0, pz, 6), r.pick([C.moss, C.leaf, C.rose]), 'leaf'); } if (r() < 0.5) { const tx = xc - W * 0.22, tz = zc - D * 0.2; k.add(at(turned([[0.1, -0.8], [0.9, 0], [0.95, 1.6], [0.3, 2.2], [0.05, 2.6]], 9), tx, y + 2.4, tz), '#8f7a5a'); for (let q = 0; q < 3; q++) k.add(rod([tx + Math.cos(q * 2.1) * 0.9, y, tz + Math.sin(q * 2.1) * 0.9], [tx + Math.cos(q * 2.1) * 0.7, y + 2.6, tz + Math.sin(q * 2.1) * 0.7], 0.06, 4), C.darkWood); } else awning(k, xc, y + 2.5, zc - D * 0.1, W * 0.7, D * 0.55, r.pick(CLOTHS), true); } }
  return y;
}
import { Matrix4 } from 'three';
function scaleAbout(x: number, y: number, z: number, sx: number, sy: number, sz: number) { return new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeScale(sx, sy, sz)).multiply(new Matrix4().makeTranslation(-x, -y, -z)); }
/** Striped cloth sloping out from a wall. */
export function awning(k: Kit, x: number, y: number, z: number, w: number, d: number, color: string, posts = false) {
  const n = Math.max(3, Math.round(w / 0.55)), P: number[] = [], col: Color[] = [], A = new Color(color), B = new Color('#f1e6cf'); for (let i = 0; i < n; i++) { const a = x - w / 2 + (w * i) / n, b = x - w / 2 + (w * (i + 1)) / n, y1 = y - d * 0.32, sg = y - d * 0.2; P.push(a, y, z, a, sg, z + d * 0.55, b, sg, z + d * 0.55, a, y, z, b, sg, z + d * 0.55, b, y, z, a, sg, z + d * 0.55, a, y1, z + d, b, y1, z + d, a, sg, z + d * 0.55, b, y1, z + d, b, sg, z + d * 0.55, a, y1, z + d, (a + b) / 2, y1 - 0.32, z + d + 0.03, b, y1, z + d); col.push(i % 2 ? A : B); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); let i = 0; k.add(g, (_p, _n, out) => { out.copy(col[Math.floor(i++ / 15)]); }, 'cloth');
  if (posts) for (const s of [-1, 1]) k.add(rod([x + (s * w) / 2, y - d * 0.32, z + d], [x + (s * w) / 2, y - 2.6, z + d], 0.06, 4), C.darkWood);
}
/** Potted tree with a turned pot. */
export function tree(k: Kit, r: Rng, x: number, y: number, z: number, h = 4) { k.add(at(turned([[0.3, 0], [0.7, 0.5], [0.62, 0.9]], 9), x, y, z), C.clay); k.add(rod([x, y + 0.8, z], [x + r.range(-0.4, 0.4), y + h * 0.7, z + r.range(-0.4, 0.4)], 0.13, 5, 0.06), C.wood); for (let i = 0; i < 5; i++) k.add(at(ball(1, 0, 0, 0, 6), x + r.range(-0.9, 0.9), y + h * r.range(0.62, 1.05), z + r.range(-0.9, 0.9), r() * 6, [r.range(0.7, 1.2), r.range(0.45, 0.7), r.range(0.7, 1.2)]), r.pick([C.moss, C.leaf, '#5f8050', '#a8b05e']), 'leaf'); }
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const pol = (r: number, a: number, y = 0): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];
/** Turn that makes a house at angle a look to the middle. */
export const inward = (a: number) => Math.atan2(-Math.cos(a), -Math.sin(a));
export { hoop };
