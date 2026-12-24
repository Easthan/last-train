/** Ways across: planks, gangways, rope bridges, fallen masts. Drawn into one bag, made solid from another. And the lookout for how much of a ship to draw. */
import { Group, Matrix4, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import type { Kit } from './parts';
import { PAL, type P3 } from './layout';
import { add, Bag, cross, dim, ink, lp, mix, mul, sub, unit } from './ship-bag';
import { clamp, noise2 } from '../../src/core';

export interface WayOpts { w?: number; sag?: number; rail?: number; style?: 'planks' | 'rope' | 'mast'; /** posts and rail only on these sides */ sides?: number[]; cleats?: boolean }
/** A way to walk from a to b (feet height). */
export function way(b: Bag, solid: Bag, a: P3, e: P3, o: WayOpts = {}) {
  const w = o.w ?? 1.7, sag = o.sag ?? 0, d = sub(e, a), L = Math.hypot(d[0], d[2]), n = Math.max(1, Math.round(L / 1.5)), side = unit(cross([0, 1, 0], [d[0], 0, d[2]])), rail = o.rail ?? 0.95, sides = o.sides ?? [-1, 1], style = o.style ?? 'planks';
  const at = (k: number, x: number, y = 0): P3 => { const p = lp(a, e, k); p[1] += y - sag * 4 * k * (1 - k); return add(p, mul(side, x)); };
  // Boards. side points to the left of travel; faces look up.
  if (style === 'rope') { const m = Math.round(L / 0.34); for (let i = 0; i < m; i++) { const j = 0.03 * noise2(i * 1.7, a[0], 3), c = mix(ink(PAL.timberPale), ink(PAL.timber), clamp(0.5 + noise2(i * 2.1, 3, 5))); const A = at(i / m, w / 2, j), B = at((i + 0.82) / m, w / 2, j), C = at((i + 0.82) / m, -w / 2, -j), D = at(i / m, -w / 2, -j), dn: P3 = [0, -0.06, 0]; b.quad(D, C, B, A, c); b.quad(add(A, dn), add(B, dn), add(C, dn), add(D, dn), PAL.timberDark); b.quad(add(A, dn), add(D, dn), D, A, PAL.timberDark); b.quad(add(C, dn), add(B, dn), B, C, PAL.timberDark); } for (const s of [-1, 1]) b.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n, s * w * 0.44, -0.08)), 0.05, 4, PAL.rope); }
  else {
    const bn = 4; for (let k = 0; k < bn; k++) { const x0 = (k / bn - 0.5) * w + 0.015, x1 = ((k + 1) / bn - 0.5) * w - 0.015, c = dim(ink(k % 2 ? PAL.timberPale : PAL.timber), 0.9 + 0.12 * (k % 3)), j = 0.012 * (k % 2); b.grid(n, 1, (i, q) => at(i / n, q ? x0 : x1, j), (p) => mix(c, ink(PAL.foam), 0.3 * clamp(noise2(p[0], p[2], 4))), true); b.grid(n, 1, (i, q) => at(i / n, q ? x0 : x1, -0.07), dim(ink(PAL.timberPale), 1.1)); if (k === 0) b.grid(n, 1, (i, q) => at(i / n, x0, q ? j : -0.07), PAL.timberDark); if (k === bn - 1) b.grid(n, 1, (i, q) => at(i / n, x1, q ? j : -0.07), PAL.timberDark, true); }
    if (o.cleats ?? Math.abs(d[1]) / L > 0.2) { const m = Math.floor(Math.hypot(L, d[1]) / 0.55); for (let i = 1; i < m; i++) { const p = at(i / m, 0, 0.03); b.box(p[0], p[1], p[2], w * 0.86, 0.05, 0.09, PAL.timberDark, { ry: Math.atan2(d[0], d[2]) }); } }
    if (style === 'mast') { const l: P3[] = []; for (let i = -1; i <= n + 1; i++) l.push(at(i / n, 0, -0.42)); b.tube(l, (k) => 0.42 - 0.16 * k, 9, PAL.timber, true); for (let i = 1; i < n; i += 3) { const r: P3[] = []; for (let q = 0; q <= 8; q++) r.push(at(i / n, Math.cos(q * 0.785) * 0.5, -0.4 + Math.sin(q * 0.785) * 0.46)); b.tube(r, 0.06, 3, PAL.rope); } }
    else for (const s of [-1, 1]) b.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n, s * w * 0.4, -0.15)), 0.09, 4, PAL.timberDark);
  }
  if (rail > 0) for (const s of sides) { const m = Math.max(1, Math.round(L / 2.4)); for (let i = 0; i <= m; i++) b.tube([at(i / m, s * w * 0.5, -0.12), at(i / m, s * w * 0.52, rail + 0.06)], 0.04, 4, PAL.timberDark); for (const h of [1, 0.52]) { const l: P3[] = []; for (let i = 0; i <= m * 3; i++) l.push(at(i / (m * 3), s * w * 0.52, rail * h - (i % 3 ? 0.07 : 0))); b.tube(l, 0.026, 3, PAL.rope); } solid.grid(n, 1, (i, j) => at(i / n, s * w * 0.53, j ? rail + 0.1 : 0), PAL.timber); }
  solid.grid(n, 1, (i, j) => at(i / n, (j ? -1 : 1) * w * 0.53), PAL.timber);
}
/** A way over a ship's rail: up to the top of it, then down inside. */
export const solidGeometry = (s: Bag): BufferGeometry => { const g = s.geometry(); g.deleteAttribute('color'); g.deleteAttribute('normal'); return g; };

export interface LodShip { near: Mesh; far?: Mesh; cloth?: Mesh | null; at: Vector3; /** distance at which the drawing changes, or a room inside stops being drawn */ d: number; inside?: boolean }
/** Swaps each ship between its two drawings as you come and go. */
export class Fleet {
  readonly ships: LodShip[] = []; private n = 0; private d: number;
  constructor(private k: Kit) { this.d = k.ctx.quality === 'high' ? 130 : 60; }
  add(o: { near: BufferGeometry; far?: BufferGeometry | null; cloth?: BufferGeometry | null; m?: Matrix4; mat?: Material; parent?: Group; shadow?: boolean; /** own switching distance */ d?: number; /** only drawn within d */ inside?: boolean }): LodShip {
    const { ctx, mats } = this.k, M = (g: BufferGeometry, mat: Material) => { const q = new Mesh(g, mat); if (o.m) { q.applyMatrix4(o.m); } q.castShadow = q.receiveShadow = o.shadow ?? true; if (o.parent) o.parent.add(q); else ctx.add(q); return q; };
    const s: LodShip = { near: M(o.near, o.mat ?? mats.ship), far: o.far ? M(o.far, o.mat ?? mats.ship) : undefined, cloth: o.cloth ? M(o.cloth, mats.cloth) : null, at: new Vector3(), d: Math.min(this.d, o.d ?? 1e9), inside: o.inside }; if (s.far) { s.far.castShadow = false; s.far.visible = false; } this.ships.push(s); return s;
  }
  update(force = false) {
    if (this.n++ % 12 && !force) return; const c = this.k.ctx.camera.position, near = this.k.ctx.quality === 'high' ? 90 : 30;
    for (const s of this.ships) { s.near.getWorldPosition(s.at); if (s.inside) { s.near.visible = s.at.distanceTo(c) < s.d; continue; } const d = s.at.distanceTo(c), far = d > s.d; if (s.far) { s.near.visible = !far; s.far.visible = far; } s.near.castShadow = d < near; if (s.cloth) s.cloth.castShadow = d < near; }
  }
}
