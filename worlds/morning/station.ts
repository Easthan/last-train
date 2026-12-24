/** The terminus itself: platforms, the footbridge, galleries, the crane, the vault made of railway lines, and the clock at the end of it. */
import { DoubleSide, Group, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type CanvasTexture } from 'three';
import { drawTexture, rng, type WorldContext, SKY_GLSL } from '../../src/core';
import { Builder, K, type P3 } from './build';
import type { U } from './look';
import { arch, G, H, INSIDE, laneX, PLATFORMS, VX, Z0, Z1 } from './plan';

export const C = { stone: '#b7a7ae', stoneLight: '#d8c9c6', iron: '#565b7d', ironLight: '#8288ab', brass: '#d29a5c', wood: '#8a6048', dark: '#2b2d47', brick: '#93707c', plum: '#6d4f70' };
const steel = '#c9cbe0';

/** Steps wound round a post. Angles in radians, 0 is +x, a quarter turn is +z. */
export function spiral(b: Builder, s: Builder, cx: number, cz: number, r0: number, r1: number, y0: number, y1: number, a0: number, a1: number) {
  const turns = Math.abs(a1 - a0) / 6.28318, n = Math.round(turns * 24), pt = (r: number, a: number, y: number): P3 => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  b.col(C.iron); b.lathe([[r0 * 0.72, y0 - 0.2], [r0 * 0.5, y0 + 0.6], [r0 * 0.5, y1 + 1.4], [r0 * 0.75, y1 + 1.7], [0, y1 + 2]], cx, 0, cz, 10);
  const railP: P3[] = [], edge: P3[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, c = a0 + ((a1 - a0) * (i + 1)) / n, y = y0 + ((y1 - y0) * (i + 1)) / n, yb = y0 + ((y1 - y0) * i) / n;
    b.col(i % 2 ? C.wood : '#7c5743'); b.quad(pt(r1, a, y), pt(r0 * 0.5, a, y), pt(r0 * 0.5, c, y), pt(r1, c, y)); b.col(C.iron); b.quad(pt(r0 * 0.5, a, yb), pt(r1, a, yb), pt(r1, a, y), pt(r0 * 0.5, a, y)); b.quad(pt(r1, a, y - 0.35), pt(r1, c, y - 0.35), pt(r1, c, y + 0.05), pt(r1, a, y + 0.05));
    s.quad(pt(r1, a, yb), pt(r0 * 0.5, a, yb), pt(r0 * 0.5, c, y), pt(r1, c, y)); s.quad(pt(r1, a, yb + (i < 5 || i > n - 7 ? 0 : 1.1)), pt(r1, c, y + (i < 5 || i > n - 7 ? 0 : 1.1)), pt(r1, c, y - 0.3), pt(r1, a, yb - 0.3));
    railP.push(pt(r1, a, yb + 1.05)); edge.push(pt(r1, a, yb)); if (i % 3 === 0) b.bar(pt(r1, a, yb), pt(r1, a, yb + 1.05), 0.05, 0.05, [1, 0, 0], false);
  }
  b.col(C.brass).pipe(railP, 0.05, 5);
}
/** Track rails and sleepers for one lane between two z, laid on ballast. */
export function lane(b: Builder, x: (z: number) => number, y: (z: number) => number, z0: number, z1: number, step: number, o: { ties?: number; bed?: boolean; w?: number } = {}) {
  const w = o.w ?? 0.09, n = Math.max(1, Math.round((z1 - z0) / step));
  for (let i = 0; i < n; i++) { const a = z0 + ((z1 - z0) * i) / n, c = z0 + ((z1 - z0) * (i + 1)) / n, xa = x(a), xc = x(c), ya = y(a), yc = y(c);
    if (o.bed !== false) { b.k(K.plain).col('#544e63'); b.quad([xa - 1.35, ya - 0.2, a], [xc - 1.35, yc - 0.2, c], [xc + 1.35, yc - 0.2, c], [xa + 1.35, ya - 0.2, a]); b.quad([xa - 2.2, ya - 0.66, a], [xc - 2.2, yc - 0.66, c], [xc - 1.35, yc - 0.2, c], [xa - 1.35, ya - 0.2, a], 0.7); b.quad([xc + 2.2, yc - 0.66, c], [xa + 2.2, ya - 0.66, a], [xa + 1.35, ya - 0.2, a], [xc + 1.35, yc - 0.2, c]); }
    b.k(K.rail, 1).col(steel, 0.8); for (const k of [-0.76, 0.76]) { b.quad([xa + k - w / 2, ya, a], [xc + k - w / 2, yc, c], [xc + k + w / 2, yc, c], [xa + k + w / 2, ya, a]); b.quad([xa + k - w / 2, ya - 0.16, a], [xc + k - w / 2, yc - 0.16, c], [xc + k - w / 2, yc, c], [xa + k - w / 2, ya, a]); b.quad([xc + k + w / 2, yc - 0.16, c], [xa + k + w / 2, ya - 0.16, a], [xa + k + w / 2, ya, a], [xc + k + w / 2, yc, c]); } }
  if (o.ties) { b.k(K.plain); for (let z = z0 + o.ties / 2; z < z1; z += o.ties) { b.col('#5d4746', 0.85 + 0.3 * Math.abs(Math.sin(z * 7.3))); const yy = y(z); b.box(x(z), yy - 0.22, z, 2.6, 0.1, 0.27); } } b.k(K.plain);
}
/** A dead lamp standard; it wakes with the region. */
export function post(b: Builder, x: number, y: number, z: number, h = 4.6, seed = 0.3, arms = 2, ry = 0) {
  b.move(x, y, z, ry); b.k(0).col(C.iron); b.lathe([[0.34, 0], [0.34, 0.25], [0.2, 0.45], [0.12, 0.7], [0.085, h * 0.55], [0.13, h * 0.57], [0.08, h * 0.6], [0.06, h], [0.14, h + 0.05], [0, h + 0.4]], 0, 0, 0, 8);
  for (let k = 0; k < arms; k++) { const s = k ? -1 : 1; b.col(C.iron); b.pipe([[0, h * 0.86, 0], [0.45 * s, h * 0.98, 0], [0.95 * s, h * 0.97, 0], [1.1 * s, h * 0.86, 0]], 0.035, 5); b.lathe([[0.04, h * 0.86], [0.26, h * 0.8], [0.3, h * 0.77]], 1.1 * s, 0, 0, 8); b.k(K.window, seed).col('#ffd9a0', 1.2); b.lathe([[0, h * 0.68], [0.13, h * 0.7], [0.17, h * 0.75], [0.12, h * 0.8]], 1.1 * s, 0, 0, 8); b.k(0); } b.pop();
}
export function bench(b: Builder, x: number, y: number, z: number, ry: number) { b.move(x, y, z, ry).k(0); for (let i = 0; i < 3; i++) b.col(C.wood, 1 - i * 0.06).box(0, 0.42 - i * 0.012, -0.16 + i * 0.16, 2.1, 0.05, 0.13, 0.015); for (let i = 0; i < 2; i++) b.col(C.wood, 0.95).box(0, 0.62 + i * 0.2, -0.27 - i * 0.05, 2.1, 0.13, 0.04, 0.01); b.col(C.iron); for (const k of [-0.9, 0, 0.9]) { b.bar([k, 0, 0.18], [k, 0.42, 0.12], 0.05, 0.05); b.bar([k, 0, -0.32], [k, 0.95, -0.36], 0.05, 0.05); b.bar([k, 0.4, -0.3], [k, 0.4, 0.2], 0.05, 0.05); } b.pop(); }

export interface Station { board(text: string, progress?: number): void; hands: { hour: Group; minute: Group; set(h: number, m: number): void; solid(on: boolean): void }; gears: Group[]; pendulum: Group; dial: Mesh }

export async function buildStation(ctx: WorldContext, u: U, mat: import('three').Material): Promise<Station> {
  const hi = ctx.quality === 'high', b = new Builder(), s = new Builder(), r = rng('station');
  const flush = (name: string, shadow = true) => { const m = new Mesh(b.geo(), mat); m.name = name; m.castShadow = shadow && hi; m.receiveShadow = true; ctx.add(m); return m; };
  const wall = (tag = 'stone') => { if (s.tris) ctx.physics.addGeometry(s.geo(), new Matrix4(), { tag }); };

  // ---- platforms and concourse
  for (const [x0, x1] of PLATFORMS) {
    const w = x1 - x0, cx = (x0 + x1) / 2, z0 = -8, z1 = 118, main = x0 === -13.5; s.box(cx, G - 0.4, (z0 + z1) / 2, w, 1.2 - G + 0.4, z1 - z0);
    b.col(C.brick, 0.75).box(cx, G, 55, w - 0.5, 1.45, 126); // the wall under the edge
    b.col(C.stone).box(cx, 0.86, 55, w, 0.34, 126.4, 0.05); for (const e of [x0 + 0.45, x1 - 0.45]) { b.col(C.stoneLight, 1.15).box(e, 1.2, 55, 0.28, 0.012, 126); }
    if (hi || main) for (let z = z0 + 3; z < z1; z += 3) b.col(C.stone, 0.8 + 0.25 * r()).box(cx + (r() - 0.5) * (w - 4), 1.2, z, 1.5 + r() * 2.4, 0.006, 1.4);
    for (let z = 6; z < 116; z += main ? 15 : 27) post(b, w < 8 ? cx : main ? x0 + 1.6 : cx, 1.2, z, 4.6, 0.1 + r() * 0.8);
    if (main || hi) for (let z = 13; z < 112; z += main ? 15 : 30) { bench(b, main ? x0 + 2 : cx + 1, 1.2, z, main ? Math.PI / 2 : 0); }
    s.ramp([cx, 1.2, 118], [cx, G, 123.5], w); b.col(C.stone, 0.9); b.quad([x0, 1.2, 118.2], [x0, G, 123.6], [x1, G, 123.6], [x1, 1.2, 118.2]); b.col(C.brick, 0.6); b.tri([x0, G, 118.2], [x0, G, 123.6], [x0, 1.2, 118.2]); b.tri([x1, G, 118.2], [x1, 1.2, 118.2], [x1, G, 123.6]);
    await ctx.breathe();
  }
  for (const k of [-1, 1]) { const x0 = 1.75, x1 = 90; s.box(k * (x0 + x1) / 2, G - 0.4, -37, x1 - x0, 1.2 - G + 0.4, 58); b.col(C.brick, 0.7).box(k * 45.9, G, -37, 88, 1.45, 57.6); b.col(C.stone).box(k * 45.875, 0.86, -37, 88.25, 0.34, 58.2, 0.05); b.col(C.stoneLight, 1.15).box(k * 2.2, 1.2, -37, 0.28, 0.012, 58);
    // a compass of pale stone let into the floor, each ray pointing down a line
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI - Math.PI / 2, L = i % 2 ? 11 : 17, c: P3 = [k * 46, 1.207, -36], p = (q: number, l: number): P3 => [c[0] + Math.sin(q) * l, 1.207, c[2] + Math.cos(q) * l]; b.col(i % 3 ? C.stoneLight : C.brass, 1).quad(p(a - 0.05, 3), p(a - 0.012, L), p(a + 0.012, L), p(a + 0.05, 3)); }
    for (const z of [-20, -44, -60]) for (const x of [16, 34, 58, 78]) post(b, k * x, 1.2, z, 5.4, 0.15 + r() * 0.8, 2, z * 0.02);
    for (const x of [30, 70]) { s.ramp([k * x, 1.2, -66], [k * x, G, -72], 11); b.col(C.stone, 0.9).quad([k * x - 5.5, 1.2, -66], [k * x + 5.5, 1.2, -66], [k * x + 5.5, G + 0.02, -72], [k * x - 5.5, G + 0.02, -72]); }
  }
  // buffer stops: the end of every other line
  for (const i of INSIDE) if (i) { const x = i * 5.1; b.col('#a4484c').box(x, 0.75, -4.6, 2.9, 0.55, 0.5, 0.08); b.col(C.iron); for (const k of [-0.8, 0.8]) { b.bar([x + k, 0, -1.5], [x + k, 1.1, -4.6], 0.16, 0.16); b.bar([x + k, G, -4.7], [x + k, 0.9, -4.7], 0.2, 0.2, [0, 0, 1]); b.col(C.ironLight); b.push(new Matrix4().makeRotationX(Math.PI / 2).setPosition(x + k, 1.02, -4.2)); b.lathe([[0.1, 0], [0.1, 0.5], [0.24, 0.52], [0.2, 0.6], [0, 0.62]], 0, 0, 0, 8); b.pop(); b.col(C.iron); } b.k(K.window, 0.2 + r() * 0.6).col('#ff6a58', 1.4).box(x, 1.32, -4.6, 0.24, 0.24, 0.2, 0.05).k(0); s.box(x, G, -4.6, 3, 2, 0.6); }
  flush('platforms'); wall(); await ctx.breathe();

  // ---- the footbridge over the main line, where the cellist waits
  for (const k of [-1, 1]) { b.k(0).col(C.iron); b.stairs([k * 25.5, 1.2, -28], [k * 14, 8, -28], 4.2, s); for (const z of [-31.2, -24.8]) for (const x of [14, 6.2]) { b.col(C.stone).box(k * x, 1.2, z, 1.3, 1, 1.3, 0.1); b.col(C.iron).box(k * x, 2.2, z, 0.62, 5.3, 0.62, 0.05, 0.8); for (const d of [-1, 1]) b.pipe([[k * x, 5.4, z], [k * x + d * 1, 6.7, z], [k * x + d * 2.6, 7.4, z]], 0.1, 5); s.box(k * x, 1.2, z, 0.9, 6, 0.9); } }
  s.box(0, 7.6, -28, 28.2, 0.4, 6.4); b.col(C.wood); for (let x = -14; x < 14; x += 0.5) b.col(C.wood, 0.85 + 0.25 * r()).box(x + 0.25, 7.86, -28, 0.46, 0.14, 6.4); b.col(C.iron); for (const z of [-31.2, -24.8]) { b.box(0, 7.1, z, 28.4, 0.78, 0.3, 0.05, 1, true); for (let x = -13; x < 14; x += 2) b.bar([x, 7.15, z], [x + 1, 7.8, z], 0.36, 0.08); }
  const gapN: [number, number] = [-1.4, 6], gapS: [number, number] = [-2.6, 4.4]; for (const [z, g] of [[-31.1, gapN], [-24.9, gapS]] as [number, [number, number]][]) for (const [a, c] of [[-14, g[0]], [g[1], 14]]) { b.col(C.ironLight).rail([[a, 8, z], [c, 8, z]], 1.1, 1.4); s.fence([a, 8, z], [c, 8, z]); }
  for (const x of [-9, 9]) post(b, x, 8, -30.4, 3.4, 0.4, 2, Math.PI / 2);
  flush('footbridge'); wall('wood'); await ctx.breathe();

  // ---- galleries along both walls
  for (const k of [-1, 1]) {
    const x0 = 91.5, x1 = 106, cx = k * (x0 + x1) / 2; s.box(cx, 14.7, 65, x1 - x0, 0.5, 130); b.col(C.stone).box(cx, 14.85, 65, x1 - x0, 0.35, 130.6, 0.06); b.col(C.iron).box(k * 92, 13.9, 65, 0.7, 1, 130, 0, 1, true); b.col(C.plum, 0.8).quad([k * 92, 14.7, 0], [k * 106, 14.7, 0], [k * 106, 14.7, 130], [k * 92, 14.7, 130]);
    for (let z = 0; z <= 130; z += 13) { b.col(C.stone).box(k * 92.4, G, z, 1.6, 2, 1.6, 0.15); b.col(C.iron).lathe([[0.5, 1.4], [0.36, 2.2], [0.3, 10.5], [0.52, 10.8], [0.36, 11.1], [0.8, 12.4], [0.8, 13.9]], k * 92.4, 0, z, 10); s.box(k * 92.4, G, z, 1, 14, 1); if (z < 130) { const arc: P3[] = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; arc.push([k * 92.4, 10.9 + Math.sin(a) * 2.9, z + 6.5 - Math.cos(a) * 6.1]); } b.pipe(arc, 0.17, 5); }
      if (z % 26 === 0) post(b, k * 104.6, 15.2, z + 6, 3.8, 0.2 + r() * 0.7, 1, k > 0 ? Math.PI : 0); if (z < 130) { // tall windows with nothing behind them yet
        const wx = k * 106; b.col(C.brick, 0.85).box(k * 106.6, 15.2, z, 1.4, 11, 2.2, 0.1); s.box(k * 106.6, 15.2, z + 6.5, 0.6, 4, 13); b.col(C.brick, 0.8).box(k * 106.6, 15.2, z + 6.5, 1, 1, 11); b.k(K.window, 0.12 + r() * 0.85).col('#f7c987', 0.42); for (let q = 0; q < 4; q++) for (let h = 0; h < 4; h++) b.quad([wx, 16.4 + h * 2, z + 1.5 + q * 2.6], [wx, 16.4 + h * 2, z + 3.7 + q * 2.6], [wx, 18.1 + h * 2, z + 3.7 + q * 2.6], [wx, 18.1 + h * 2, z + 1.5 + q * 2.6]); b.k(0); b.col(C.stone, 0.9).box(k * 106.6, 25.4, z + 6.5, 1.8, 1.2, 13, 0.1); } }
    const gaps = k < 0 ? [[26, 34], [74, 88]] : [[26, 34], [80, 88]]; let z = 0; for (const [a, c] of [...gaps, [130, 130]]) { b.col(C.ironLight).rail([[k * 91.8, 15.2, z], [k * 91.8, 15.2, a]], 1.1, 2.2); s.fence([k * 91.8, 15.2, z], [k * 91.8, 15.2, a]); z = c; } for (const e of [0, 130]) { b.rail([[k * 91.8, 15.2, e], [k * 106, 15.2, e]], 1.1); s.fence([k * 91.8, 15.2, e], [k * 106, 15.2, e]); }
    for (let q = 12; q < 130; q += 20) if (Math.abs(q - 32) > 5 && Math.abs(q - 84) > 7) bench(b, k * 103.8, 15.2, q, k > 0 ? -Math.PI / 2 : Math.PI / 2); await ctx.breathe();
  }
  flush('galleries'); wall(); await ctx.breathe();

  // ---- the great crane
  { const y = 52.2, za = 93.2, zb = 99; s.box(0, y - 0.4, (za + zb) / 2, 188, 0.4, zb - za); s.box(-5.2, y - 0.4, 101.2, 7, 0.4, 4.6); b.col(C.wood); for (let x = -94; x < 94; x += 2) b.col(C.wood, 0.8 + r() * 0.3).box(x + 1, y - 0.12, (za + zb) / 2, 1.92, 0.12, zb - za); b.col(C.wood, 0.9).box(-5.2, y - 0.12, 101.2, 7, 0.12, 4.6); b.col(C.iron).box(-5.2, y - 0.5, 101.2, 7.2, 0.38, 4.7, 0, 1, true);
    b.col('#a9504a'); const d = (x: number) => 4.4 + 5 * (1 - (x / 94) ** 2); for (const z of [za + 0.25, zb - 0.25]) { b.box(0, y - 0.75, z, 188, 0.62, 0.42, 0, 1, true); let p: P3 | null = null; for (let x = -94; x <= 94; x += 6.2667) { const q: P3 = [x, y - d(x), z]; if (p) { b.bar(p, q, 0.42, 0.5); b.bar(p, [x, y - 0.6, z], 0.2, 0.24, [0, 1, 0], false); } b.bar(q, [x, y - 0.6, z], 0.26, 0.26, [0, 0, 1], false); p = q; } }
    for (let x = -94; x <= 94; x += 6.2667) b.bar([x, y - d(x), za + 0.25], [x, y - d(x), zb - 0.25], 0.22, 0.22, [0, 1, 0], false);
    const south: [number, number][] = [[-94, -8.8], [-1.6, 94]], north: [number, number][] = [[-94, -32], [-24, -21], [-7, 10], [18, 94]]; for (const [a, c] of south) { b.col(C.brass).rail([[a, y, zb - 0.15], [c, y, zb - 0.15]], 1.1, 3); s.fence([a, y, zb - 0.15], [c, y, zb - 0.15]); } for (const [a, c] of north) { b.col(C.brass).rail([[a, y, za + 0.12], [c, y, za + 0.12]], 1.1, 3); s.fence([a, y, za + 0.12], [c, y, za + 0.12]); }
    // driver's hut, trolley, cable and hook
    b.col('#a9504a').box(40, y, 96, 5, 0.9, 4.4, 0.1); b.col(C.iron); for (const x of [37.7, 42.3]) for (const z of [94, 98]) b.bar([x, y, z], [x, y + 3, z], 0.18, 0.18, [0, 0, 1]); b.col('#7f3d45').box(40, y + 3, 96, 5.8, 0.5, 5.2, 0.3, 0.8); s.box(40, y, 96, 5, 3.4, 4.4); b.k(K.window, 0.3).col('#ffcf8a', 0.7); for (const z of [93.95, 98.05]) b.quad([37.9, y + 1, z], [42.1, y + 1, z], [42.1, y + 2.9, z], [37.9, y + 2.9, z]); b.k(0);
    b.col(C.dark).pipe([[60, 47, 96], [60, 22, 96]], 0.09, 5); b.pipe([[60.8, 47, 96], [60.3, 22, 96]], 0.09, 5); b.col(C.brass).box(60.2, 20, 96, 1.6, 2, 0.8, 0.3); const hk: P3[] = []; for (let i = 0; i <= 12; i++) { const a = -1.2 + (i / 12) * 4.2; hk.push([60.2 - Math.sin(a) * 1.3, 17.6 + Math.cos(a) * 1.3, 96]); } b.pipe([[60.2, 20, 96], ...hk], 0.24, 7);
    // stair to the ridge
    const top = H(102) - 2.6; spiral(b, s, -5.2, 102, 1, 2.8, y, top, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 7.25);
    flush('crane'); wall('metal'); await ctx.breathe(); }

  // ---- the vault: twenty-eight railway lines that climb, cross and come down the other side
  { const seg = hi ? 40 : 22, tie = hi ? 46 : 24, run = 92, step = 26, up = new Vector3(), t = new Vector3(), sd = new Vector3(), p = new Vector3(), q = new Vector3(), zc = (z: number) => Math.min(Z1, Math.max(Z0, z));
    for (const dir of [-1, 1]) for (let z0 = Z0 - (dir > 0 ? run : 0); z0 <= Z1 + (dir > 0 ? 0 : run); z0 += step) {
      const P = (a: number) => arch(a, zc(z0 + dir * run * a)), fr = (a: number) => { p.set(...P(a)); q.set(...P(Math.min(1, a + 0.004))); t.set(...P(Math.max(0, a - 0.004))); t.subVectors(q, t).normalize(); up.set(-p.x / VX / VX, -p.y / 90 / 90, 0).normalize(); sd.crossVectors(t, up).normalize(); up.crossVectors(sd, t).normalize(); return new Matrix4().makeBasis(sd, up, t.clone().negate()).setPosition(p); };
      // keep only the part inside the shed
      let a0 = 0, a1 = 1; const inside = (a: number) => { const z = z0 + dir * run * a; return z >= Z0 - 0.5 && z <= Z1 + 0.5; }; while (a0 < 1 && !inside(a0)) a0 += 0.02; while (a1 > 0 && !inside(a1)) a1 -= 0.02; if (a1 - a0 < 0.06) continue;
      const n = Math.max(3, Math.round(seg * (a1 - a0))), F = Array.from({ length: n + 1 }, (_, i) => fr(a0 + ((a1 - a0) * i) / n)); const R = (x: number, w: number, y0: number, y1: number): [number, number][] => [[x - w, y0], [x + w, y0], [x + w, y1], [x - w, y1]];
      b.k(0).col(C.iron, 1.05); for (const k of [-1.25, 1.25]) b.sweep(R(k, 0.2, -0.95, 0), F); b.k(K.rail, 0.25).col(steel, 0.7); for (const k of [-1.25, 1.25]) b.sweep(R(k, 0.07, 0, 0.2), F); b.k(0).col('#7a5a58');
      const m = Math.round(tie * (a1 - a0)); for (let i = 0; i < m; i++) { b.push(fr(a0 + ((a1 - a0) * (i + 0.5)) / m)); b.box(0, -0.12, 0, 3.4, 0.16, 0.42, 0, 1, true); b.pop(); } await ctx.breathe(); }
    b.col(C.iron); for (const a of [0.12, 0.24, 0.37, 0.63, 0.76, 0.88]) for (let z = Z0; z < Z1; z += 13) b.bar(arch(a, z), arch(a, z + 13), 0.22, 0.35, [0, 1, 0], false);
    b.col(C.ironLight); for (const x of [-1.96, 1.96]) for (let z = Z0; z < Z1; z += 13) b.bar([x, H(z) + 0.4, z], [x, H(z + 13) + 0.4, z + 13], 0.3, 0.8); b.k(K.rail, 0.6).col(steel); for (const x of [-1.96, -0.44]) b.bar([x, H(Z0) - 0.1, Z0], [x, H(Z1) - 0.1, Z1], 0.1, 0.16); b.k(0);
    // the open mouth of the shed: a double arch with a fringe of short rails
    for (const z of [Z1 + 1]) { let pr: P3 | null = null, pi: P3 | null = null; const N = hi ? 56 : 32; for (let i = 0; i <= N; i++) { const o = arch(i / N, z), k = 1 - 7 / 100, q: P3 = [o[0] * k, G + (o[1] - G) * k, z]; if (pr && pi) { b.col(C.iron).bar(pr, o, 1.4, 1); b.bar(pi, q, 1, 0.6); if (i % 2) b.bar(pr, q, 0.24, 0.24, [0, 0, 1], false); else b.bar(pi, o, 0.24, 0.24, [0, 0, 1], false); } pr = o; pi = q; } }
    for (const k of [-1, 1]) for (let z = Z0 + 5; z <= Z1; z += 26) { b.col(C.brick, 0.9).box(k * 113, G, z, 6, 6.4, 5, 0.3, 0.9); b.col(C.stone).box(k * 113, 5.8, z, 6.4, 0.9, 5.6, 0.2); s.box(k * 113, G, z, 6, 8, 5); b.k(K.window, 0.1 + r() * 0.8).col('#ffc37a', 1.1).box(k * 109.7, 3.4, z, 0.3, 0.9, 0.6, 0.1).k(0); }
    flush('vault'); wall(); await ctx.breathe(); }

  // ---- ridge walk, and the train that sleeps hanging from it
  { const Y = (z: number) => H(z) - 2.6; for (let z = 84; z < 170; z += 2) b.col(C.wood, 0.8 + 0.3 * r()).box(-1.2, Y(z + 1) - 0.1, z + 1, 2.4, 0.1, 1.9); s.ramp([-1.2, Y(170), 170], [-1.2, Y(84), 84], 2.4); b.col(C.iron); for (let z = 90; z < 170; z += 8) for (const x of [-2.35, -0.05]) b.bar([x, Y(z), z], [x, H(z), z], 0.07, 0.07, [0, 0, 1], false);
    const W = (x: number, a: number, c: number) => { b.col(C.brass).rail([[x, Y(a), a], [x, Y(c), c]], 1.05, 3); s.fence([x, Y(a), a], [x, Y(c), c]); }; W(-2.4, 84, 100.3); W(-2.4, 105, 165.5); W(0, 84, 170);
    const tilt = Math.atan(14 / 260); b.push(new Matrix4().makeRotationX(tilt).setPosition(-1.2, Y(84), 84)); s.push(b.m!.clone());
    for (let c = 0; c < 5; c++) { const z = -10.2 - c * 21, open = c === 0; // upside down: the roof is the floor, the seats hang overhead
      if (open) { b.col('#c9a27a'); for (const k of [-1, 1]) { b.col('#7f3d45').bar([k * 1.62, 0.55, 10], [k * 1.62, 0.55, -30.2 + 20], 0.12, 1.1); b.col('#7f3d45').bar([k * 1.62, 2.4, 10 + z + 10.2], [k * 1.62, 2.4, z - 10], 0.12, 0.7); s.box(k * 1.6, 0, z, 0.15, 2.8, 20); for (let i = 0; i < 9; i++) { b.col(C.wood).bar([k * 1.62, 1, z - 9.6 + i * 2.4], [k * 1.62, 2.2, z - 9.6 + i * 2.4], 0.14, 0.24, [0, 0, 1]); if (i < 8) { b.k(K.window, 0.05 + i * 0.03).col('#ffcf8a', 0.75); const zz = z - 9.4 + i * 2.4; b.quad([k * 1.68, 1.1, zz], [k * 1.68, 1.1, zz + 2], [k * 1.68, 2.05, zz + 2], [k * 1.68, 2.05, zz]); b.k(0); } } }
        b.col('#d9c3a0').box(0, -0.02, z, 3.1, 0.05, 20); b.col('#8a4a52').box(0, 2.62, z, 3.1, 0.12, 20, 0, 1, true); s.box(0, -0.25, z, 3.2, 0.25, 20.4); s.box(0, 2.7, z, 3.2, 0.2, 20);
        for (let i = 0; i < 6; i++) { const zz = z + 8 - i * 3.1; for (const k of [-1, 1]) { b.col('#3f6f72').box(k * 1.05, 2.02, zz, 0.95, 0.2, 0.62, 0.05, 1, true); b.box(k * 1.05, 1.42, zz + 0.32, 0.95, 0.72, 0.14, 0.04, 1, true); b.col(C.brass).bar([k * 0.6, 2.2, zz], [k * 0.6, 2.62, zz], 0.06, 0.06, [0, 0, 1]); } b.col('#e8cf9e').lathe([[0.2, 0.02], [0.24, 0.12], [0.08, 0.3], [0, 0.32]], 0, 0, zz + 1.4, 10); b.k(K.window, 0.04).col('#ffd9a0', 1.6).lathe([[0, 0.34], [0.1, 0.38], [0.08, 0.5], [0, 0.54]], 0, 0, zz + 1.4, 8).k(0); }
        for (const [x, zz, ry, cl] of [[0.7, -3, 0.4, '#9a6b3f'], [-0.9, -7.4, -0.7, '#5d7a56'], [0.95, -12.5, 1.1, '#a8484a'], [-0.6, -16.4, 0.2, '#445f8a'], [0.4, -18.6, 0.9, '#9a6b3f']] as [number, number, number, string][]) { b.move(x, 0, zz, ry); b.col(cl).box(0, 0, 0, 0.72, 0.46, 0.26, 0.05); b.col(C.brass).box(0, 0.44, 0, 0.2, 0.06, 0.05); b.pop(); }
      } else { b.col(c % 2 ? '#7f3d45' : '#6d3a4e'); b.push(new Matrix4().makeRotationZ(Math.PI).setPosition(0, 2.75, z)); carBody(b, 20, false); b.pop(); }
      b.k(0).col(C.dark); for (const d of [-7, 7]) for (const k of [-0.76, 0.76]) { b.push(new Matrix4().makeRotationZ(Math.PI / 2).setPosition(k, 2.95, z + d)); for (const e of [-1, 1]) b.lathe([[0.36, -0.06], [0.42, 0], [0.36, 0.06], [0, 0.08]], 0, 0, e * 0.9, 10); b.pop(); } }
    s.box(0, 0, -20.6, 3.2, 2.8, 0.2); b.col('#8a4a52').box(0, 0, -20.4, 3.2, 2.7, 0.15);
    b.pop(); s.pop(); flush('ridge'); wall('wood'); await ctx.breathe(); }

  // ---- the wall at the end, and its clock
  const cy = 50, zf = -70;
  { // lower wall with arches: one great one for the train, two each side for people, and blind ones between
    const open: [number, number, number][] = [[0, 8.5, 12.5], [-30, 5.5, 10], [30, 5.5, 10], [-70, 5.5, 10], [70, 5.5, 10]].sort((a, c) => a[0] - c[0]) as [number, number, number][], top = 17.6, zb = -88;
    let x = -112; for (const [ox, hw, ht] of [...open, [112, 0, 0] as [number, number, number]]) { const x1 = ox - hw; if (x1 > x) { b.col(C.brick, 0.8).box((x + x1) / 2, G, (zf + zb) / 2, x1 - x, top - G, zf - zb); s.box((x + x1) / 2, G, (zf + zb) / 2, x1 - x, 74, zf - zb > 0 ? 4 : 4); s.box((x + x1) / 2, G, (zf + zb) / 2, x1 - x, top - G, zf - zb); }
      if (hw) { const N = 14, sp = ht - hw * 0.75; for (let i = 0; i < N; i++) { const A = (q: number): [number, number] => [ox - Math.cos((q / N) * Math.PI) * hw, sp + Math.sin((q / N) * Math.PI) * hw * 0.75], [ax, ay] = A(i), [bx, by] = A(i + 1); for (const z of [zf, zb]) { b.col(C.brick, 0.8).quad([ax, ay, z], [bx, by, z], [bx, top, z], [ax, top, z]); const o = 1.15, [aX, aY] = [ox + (ax - ox) * (1 + o / hw), sp + (ay - sp) * (1 + o / hw)], [bX, bY] = [ox + (bx - ox) * (1 + o / hw), sp + (by - sp) * (1 + o / hw)], dz = z === zf ? 0.4 : -0.4; b.col(i % 2 ? C.stone : C.stoneLight).quad([ax, ay, z + dz], [bx, by, z + dz], [bX, bY, z + dz], [aX, aY, z + dz]); b.quad([aX, aY, z], [bX, bY, z], [bX, bY, z + dz], [aX, aY, z + dz]); } b.col(C.plum, 0.7).quad([ax, ay, zf], [ax, ay, zb], [bx, by, zb], [bx, by, zf]); s.quad([ax, ay, zf], [ax, ay, zb], [bx, by, zb], [bx, by, zf]); }
        for (const k of [-1, 1]) { b.col(C.plum, 0.7).quad([ox + k * hw, G, zf], [ox + k * hw, G, zb], [ox + k * hw, sp, zb], [ox + k * hw, sp, zf], 0.7); for (const z of [zf + 0.2, zb - 0.2]) b.col(C.stone).box(ox + k * (hw + 0.6), G, z, 1.5, sp - G, 1, 0.1); b.k(K.window, 0.1 + r() * 0.2).col('#ffc684', 1.3).lathe([[0, 0], [0.3, 0.15], [0.4, 0.8], [0.2, 1.1]], ox + k * (hw + 0.6), sp + 0.4, zf + 1.2, 8).k(0); } }
      x = ox + hw; }
    b.col(C.stone).box(0, top - 0.2, zf + 0.3, 224, 0.9, 1.8, 0.2); b.box(0, top - 0.2, zb - 0.3, 224, 0.9, 1.8, 0.2); b.col(C.plum, 0.8).quad([-112, top, zf], [112, top, zf], [112, top, zb], [-112, top, zb]);
    // blind arcade: a row of tall dark windows above the arches
    for (let x = -104; x <= 104; x += 8) if (Math.abs(x) > 13) { b.k(K.window, 0.1 + r() * 0.8).col('#ffb878', 0.75).box(x, 12.6, zf + 0.12, 2.2, 3.2, 0.12, 0, 1); b.k(0).col(C.stone).box(x, 12.1, zf + 0.25, 3, 0.4, 0.7, 0.1); }
    flush('gate wall'); wall(); await ctx.breathe();
    // ring and spokes: the wall above is only a wheel, so the sky comes through
    const ring = (R: number, w: number, d: number, z: number, N = hi ? 72 : 44) => { const F: Matrix4[] = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; F.push(new Matrix4().makeBasis(new Vector3(Math.cos(a), Math.sin(a), 0), new Vector3(0, 0, 1), new Vector3(-Math.sin(a), Math.cos(a), 0)).setPosition(Math.cos(a) * R, cy + Math.sin(a) * R, z)); } b.sweep([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], F); };
    b.col(C.brass); ring(33.2, 1.5, 2.4, zf - 0.2); b.col(C.stone); ring(35.6, 3.2, 1.6, zf - 0.5); b.col(C.iron); ring(38, 1.6, 2.6, zf - 0.6); b.col(C.brass); ring(33.2, 1.5, 2, -87.4);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), from: P3 = [c * 38.6, cy + d * 38.6, zf - 0.6]; let t = 38; while (t < 140) { t += 1; const x = c * t, y = cy + d * t; if (y < 18 || (x / 111) ** 2 + ((y - G) / (H(zf) - G)) ** 2 > 1) break; } if (t > 41) { b.col(C.iron).bar(from, [c * t, cy + d * t, zf - 0.6], i % 4 ? 0.42 : 1.1, i % 4 ? 0.6 : 1.6, [0, 0, 1], false); } }
    for (const R of [48, 60, 74]) { let p: P3 | null = null; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2, q: P3 = [Math.cos(a) * R, cy + Math.sin(a) * R, zf - 0.6], ok = q[1] > 18 && (q[0] / 111) ** 2 + ((q[1] - G) / (H(zf) - G)) ** 2 < 1; if (p && ok) b.col(C.iron).bar(p, q, 0.4, 0.5, [0, 0, 1], false); p = ok ? q : null; } }
    // small panes that will catch the morning
    for (let i = 0; i < 48; i++) for (const [a, c] of [[39.4, 47.6], [48.4, 59.6]]) { const q = ((i + 0.5) / 48) * Math.PI * 2, w = (Math.PI / 48) * 0.8, P = (g: number, R: number): P3 => [Math.cos(g) * R, cy + Math.sin(g) * R, zf - 0.6], m = P(q, c); if (m[1] < 19 || (m[0] / 109) ** 2 + (m[1] / 98) ** 2 > 1 || r() < 0.35) continue; b.k(K.window, 0.15 + r() * 0.8).col(r.pick(['#ff9d6a', '#ffd38a', '#e88a9a', '#8fb7d8', '#b7a0e0']), 0.32).quad(P(q - w, a), P(q + w, a), P(q + w, c), P(q - w, c)).k(0); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.col(C.brass).bar([Math.sin(a) * 28.6, cy + Math.cos(a) * 28.6, zf + 0.35], [Math.sin(a) * 32.6, cy + Math.cos(a) * 32.6, zf + 0.35], i % 3 ? 0.7 : 1.3, 0.5, [0, 0, 1]); }
    // lower galleries, one each side, on brackets
    for (const k of [-1, 1]) { b.col(C.stone).box(k * 26, 39.05, -66.4, 19, 0.45, 6.2, 0.1, 1, true); s.box(k * 26, 39.05, -66.4, 19, 0.45, 6.2); b.col(C.iron); for (const x of [18, 24, 30, 35]) b.pipe([[k * x, 34.5, -69.6], [k * x, 36, -66.6], [k * x, 39, -64]], 0.22, 6); const zz = -63.4; for (const [a, c] of k < 0 ? [[-35.4, -26.6], [-19.6, -16.6]] : [[16.6, 19.4], [26.8, 35.4]]) { b.col(C.brass).rail([[a, 39.5, zz], [c, 39.5, zz]], 1.1, 1.6); s.fence([a, 39.5, zz], [c, 39.5, zz]); } b.rail([[k * 35.4, 39.5, -69.4], [k * 35.4, 39.5, zz]], 1.1, 1.6); s.fence([k * 35.4, 39.5, -69.4], [k * 35.4, 39.5, zz]); bench(b, k * 32, 39.5, -68.6, 0); }
    // upper balcony where the long hand rests
    b.col(C.stone).box(25.5, 61.6, -69.35, 12.6, 0.4, 1.5, 0.08, 1, true); s.box(25.5, 61.6, -69.35, 12.6, 0.4, 1.5); b.col(C.brass).rail([[22.4, 62, -68.66], [31.7, 62, -68.66]], 1.1, 1.5); s.fence([23.2, 62, -68.66], [31.7, 62, -68.66]); s.fence([31.7, 62, -70], [31.7, 62, -68.6]);
    s.box(0, 18, -70.2, 48.6, 42, 0.3); s.box(-3, 62, -70.2, 53, 26, 0.3); s.box(30.6, 62, -70.2, 5, 6, 0.3); s.box(26, 64.8, -70.2, 6, 12, 0.3);
    // the clock room
    b.col(C.wood); for (let x = -30; x < 30; x += 1) b.col(C.wood, 0.8 + 0.3 * r()).box(x + 0.5, 61.75, -78.6, 0.96, 0.25, 16.6); b.col(C.iron).box(0, 61.2, -78.6, 61, 0.55, 17, 0, 1, true); s.box(0, 61.5, -78.6, 61, 0.5, 17); s.box(26, 61.5, -71, 5, 0.5, 2.6);
    { const N = 22, F: Matrix4[] = []; for (let i = 0; i <= N; i++) { const a = 0.36 + (i / N) * (Math.PI - 0.72); F.push(new Matrix4().makeBasis(new Vector3(Math.cos(a), Math.sin(a), 0), new Vector3(0, 0, 1), new Vector3(-Math.sin(a), Math.cos(a), 0)).setPosition(Math.cos(a) * 34, cy + Math.sin(a) * 34, 0)); } b.col(C.plum).sweep([[-0.2, -87.6], [0.3, -87.6], [0.3, -70.6], [-0.2, -70.6]], F); s.sweep([[-0.2, -87.6], [0.3, -87.6], [0.3, -70.6], [-0.2, -70.6]], F); }
    b.col(C.iron); for (const x of [-18, -9, 9, 18]) { b.lathe([[0.3, 62], [0.2, 62.6], [0.16, 74], [0.4, 74.6]], x, 0, -78, 8); s.box(x, 62, -78, 0.5, 6, 0.5); }
    // back wall: tall slit windows with a door to the outer balcony
    for (let x = -28; x <= 28; x += 4) { const h = Math.sqrt(Math.max(0, 33.5 ** 2 - x * x)) + cy - 62; b.col(C.brick, 0.85).box(x, 62, -87, 1.5, h, 0.8); if (x !== -28) { b.k(K.window, 0.2 + r() * 0.6).col('#ffc078', 0.3).quad([x - 3.2, 63.4, -87], [x - 0.8, 63.4, -87], [x - 0.8, 61 + h * 0.9, -87], [x - 3.2, 61 + h * 0.9, -87]); b.k(0).col(C.brick, 0.8).box(x - 2, 62, -87, 2.6, 1.2, 0.8); } } s.box(3, 62, -87, 54, 26, 0.6); s.box(-29.6, 62, -87, 2.4, 10, 0.6);
    b.col(C.stone).box(-22, 61.6, -90, 18, 0.4, 4.6, 0.08, 1, true); s.box(-22, 61.6, -90, 18, 0.4, 4.6); s.box(-26, 61.5, -87.4, 5, 0.5, 2); for (const [a, c] of [[-31, -28.6], [-23.2, -13]]) { b.col(C.brass).rail([[a, 62, -92.2], [c, 62, -92.2]], 1.1, 1.6); s.fence([a, 62, -92.2], [c, 62, -92.2]); } for (const x of [-31, -13]) { b.rail([[x, 62, -87.6], [x, 62, -92.2]], 1.1, 1.6); s.fence([x, 62, -87.6], [x, 62, -92.2]); } b.col(C.iron); for (const x of [-29, -22, -15]) b.pipe([[x, 55, -87.8], [x, 58, -89], [x, 61.5, -91.6]], 0.24, 6);
    bench(b, -17, 62, -88.4, Math.PI); b.col(C.wood).box(-22, 62, -74, 3, 0.95, 1.4, 0.06); s.box(-22, 62, -74, 3, 1, 1.4); b.col('#e9dcc0').box(-22.4, 62.96, -74, 1, 0.03, 0.7);
    flush('clock house'); wall('wood'); await ctx.breathe(); }

  // hands: two lengths of track
  const mk = (len: number, w: number, tail: number) => { b.k(0); const g = new Group(), n = Math.round((len + tail) / 0.8); b.col(C.dark); for (const k of [-1, 1]) { b.k(0).col(C.iron).bar([-tail, 0, (k * w) / 2], [len, 0, (k * w) / 2], 0.2, 0.42, [0, 1, 0]); b.k(K.rail, 0.6).col('#ffe2b0', 0.9); for (const y of [-0.2, 0.2]) b.bar([-tail, y, k * w * 0.36], [len + 1.4, y, k * w * 0.36], 0.09, 0.1); } b.k(0); for (let i = 0; i < n; i++) b.col(C.brass, 0.75 + 0.25 * (i % 2)).box(-tail + 0.4 + i * 0.8, -0.13, 0, 0.62, 0.26, w); b.col(C.brass); b.bar([len, 0, -w / 2], [len + 2.6, 0, 0], 0.3, 0.3); b.bar([len, 0, w / 2], [len + 2.6, 0, 0], 0.3, 0.3); b.push(new Matrix4().makeRotationX(Math.PI / 2)); b.lathe([[1.6, -1.3], [1.9, -1], [1.9, 1], [1.6, 1.3], [0, 1.45]], 0, 0, 0, 20); b.pop(); const m = new Mesh(b.geo(), mat); m.castShadow = hi; g.add(m); g.position.set(0, cy, -67.5); ctx.add(g); s.box(len / 2 - tail / 2, -0.15, 0, len + tail, 0.3, w); const col = new Mesh(s.geo()); col.visible = false; g.add(col); m.userData.noCollide = true; return { g, col }; };
  const hour = mk(21.6, 2.3, 4), minute = mk(29, 2.1, 5); const cols = [ctx.physics.add(hour.g, { moving: true, tag: 'metal' }).colliders[0], ctx.physics.add(minute.g, { moving: true, tag: 'metal' }).colliders[0]];
  const set = (h: number, m: number) => { hour.g.rotation.z = Math.PI / 2 - (h * Math.PI) / 180; minute.g.rotation.z = Math.PI / 2 - (m * Math.PI) / 180; };
  // glass of the dial
  const face = drawTexture(1024, 1024, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); c.strokeStyle = '#fff'; c.lineCap = 'round'; const ringc = (R: number, w: number) => { c.lineWidth = w; c.beginPath(); c.arc(0, 0, R, 0, 7); c.stroke(); }; ringc(505, 12); ringc(420, 4); ringc(330, 5); ringc(120, 6); ringc(60, 4); for (let i = 0; i < 60; i++) { c.save(); c.rotate((i / 60) * Math.PI * 2); c.lineWidth = i % 5 ? 4 : 12; c.beginPath(); c.moveTo(0, -500); c.lineTo(0, i % 5 ? -478 : -430); c.stroke(); c.restore(); }
    const num = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], rom: Record<string, string> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IIII', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X', 11: 'XI', 12: 'XII' }; num.forEach((n, i) => { c.save(); c.rotate((i / 12) * Math.PI * 2); c.translate(0, -376); const t = rom[n], ws = [...t].map((q) => (q === 'I' ? 15 : 34)), W = ws.reduce((a, q) => a + q, 0); let x = -W / 2; c.lineWidth = 8; [...t].forEach((q, k) => { const w = ws[k], a = x + 3, d = x + w - 4, m = x + w / 2; c.beginPath(); if (q === 'I') { c.moveTo(m, -30); c.lineTo(m, 30); } else if (q === 'V') { c.moveTo(a, -30); c.lineTo(m, 30); c.lineTo(d, -30); } else { c.moveTo(a, -30); c.lineTo(d, 30); c.moveTo(d, -30); c.lineTo(a, 30); } c.stroke(); x += w; }); c.restore(); });
    c.lineWidth = 3; for (let i = 0; i < 24; i++) { c.save(); c.rotate((i / 24) * Math.PI * 2); c.beginPath(); c.moveTo(0, -122); c.quadraticCurveTo(46, -225, 0, -328); c.quadraticCurveTo(-46, -225, 0, -122); c.stroke(); c.restore(); } });
  const dial = new Mesh(new PlaneGeometry(64, 64), new ShaderMaterial({ transparent: true, side: DoubleSide, depthWrite: true, uniforms: { ...u, map: { value: face } }, vertexShader: `varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.); }`,
    fragmentShader: `${SKY_GLSL}\nvarying vec2 vU; varying vec3 vP; uniform sampler2D map; uniform float uPour[6], uDawn, uT; uniform vec3 uHor[6], uZen[6];
    void main(){ vec2 p = (vU - .5) * 2.; float r = length(p); if (r > 1.) discard; if (vP.x > 24. && vP.x < 28. && vP.y > 62. && vP.y < 64.8) discard; float ink = texture2D(map, vU).r, a = mod(atan(p.x, p.y) * .95492966 + 6., 6.); vec3 c = mix(ltHorizon * 1.15 + vec3(.008,.01,.02), ltZenith, .35 * r) ; float on = 0.;
      for (int i = 0; i < 6; i++) { float d = abs(mod(a - float(i) - .5 + 3., 6.) - 3.), w = smoothstep(.53, .47, d) * smoothstep(0., .25, uPour[i] * 1.3 - r * .9 ); c = mix(c, mix(uHor[i], uZen[i], smoothstep(.1, 1., r) * .55) * (.85 + .12 * sin(uT * .6 + float(i) * 2. - r * 4.)), w); on += w; }
      vec3 day = vec3(1.5, .95, .55) * (1.15 - .55 * r) + ltSunColor * .35 * exp(-dot(p - vec2(0., -.9), p - vec2(0., -.9)) * 2.); c = mix(c, day, uDawn * .85); vec3 k = mix(vec3(.42, .44, .62) * (.35 + ltHorizon * 2.) , vec3(.05, .04, .09), clamp(on + uDawn, 0., 1.)); c = mix(c, k, ink * .92); float q = min(1.1, on + uDawn); gl_FragColor = vec4(c, mix(.8, .94, q)); }` }));
  dial.position.set(0, cy, zf + 0.05); dial.name = 'dial'; dial.renderOrder = 2; ctx.add(dial);

  // gears and a pendulum in the room behind
  const gears: Group[] = []; const gear = (x: number, y: number, z: number, R: number, teeth: number, col: string, sp: number) => { b.k(0).push(new Matrix4().makeRotationX(Math.PI / 2)); b.col(col); b.lathe([[R - 0.7, -0.25], [R, -0.25], [R, 0.25], [R - 0.7, 0.25], [R - 0.7, -0.25]], 0, 0, 0, Math.min(48, teeth * 2)); b.lathe([[0, -0.5], [0.7, -0.5], [0.8, 0], [0.7, 0.5], [0, 0.5]], 0, 0, 0, 14); b.pop(); for (let i = 0; i < teeth; i++) { const a = (i / teeth) * 6.28318, c = Math.cos(a), d = Math.sin(a); b.bar([c * (R - 0.05), d * (R - 0.05), 0], [c * (R + 0.42), d * (R + 0.42), 0], 0.42, 0.42, [0, 0, 1]); } for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28318; b.bar([Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0], [Math.cos(a) * (R - 0.5), Math.sin(a) * (R - 0.5), 0], 0.3, 0.34, [0, 0, 1]); } const g = new Group(); const m = new Mesh(b.geo(), mat); g.add(m); g.position.set(x, y, z); g.userData.speed = sp; ctx.add(g); gears.push(g); };
  gear(-4, 69, -74.2, 6, 44, C.brass, 1); gear(6.6, 71.5, -74.8, 4.2, 31, '#a9504a', -1.42); gear(-12.6, 74.2, -74.8, 3.4, 25, C.ironLight, -1.76); gear(0.5, 77.6, -75.4, 2.4, 18, C.brass, -2.44);
  b.k(0).col(C.brass).bar([0, 0, 0], [0, -30, 0], 0.3, 0.3, [0, 0, 1]); b.push(new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -31, 0)); b.lathe([[0, -0.6], [2.4, -0.4], [2.9, 0], [2.4, 0.4], [0, 0.6]], 0, 0, 0, 24); b.pop(); const pendulum = new Group(); pendulum.add(new Mesh(b.geo(), mat)); pendulum.position.set(0, 60.5, -79); ctx.add(pendulum); s.box(0, 25, -79, 1, 1, 1); wall();

  // the departure board, over the arch the train leaves by
  const cv = document.createElement('canvas'); void cv; const G6: Record<string, string> = { A: '04 01 10 30 41 44;02 42', F: '40 00 04;02 32', I: '20 24;10 30;14 34', L: '00 04 44', N: '04 00 44 40', R: '04 00 30 41 32 02;22 44', S: '41 30 10 01 12 32 43 34 14 03', T: '00 40;20 24', M: '04 00 22 40 44', O: '10 30 41 43 34 14 03 01 10', G: '41 30 10 01 03 14 34 43 42 22', ' ': '' };
  const tex: CanvasTexture = drawTexture(1024, 168, () => {}); const cx = (tex.image as HTMLCanvasElement).getContext('2d')!; ctx.track(tex);
  const board = (text: string, p = 1) => { cx.fillStyle = '#0a0b14'; cx.fillRect(0, 0, 1024, 168); const pool = 'LASTFIRTNOMG'; for (let i = 0; i < 11; i++) { const x = 12 + i * 91, done = p * 14 > i + 3, ch = done ? text[i] ?? ' ' : pool[(i * 5 + Math.floor(p * 90)) % pool.length]; cx.fillStyle = '#191b2e'; cx.fillRect(x, 14, 84, 140); cx.strokeStyle = '#ffdf9e'; cx.lineWidth = 11; cx.lineCap = 'round'; cx.lineJoin = 'round'; for (const st of (G6[ch] ?? '').split(';')) { cx.beginPath(); st.split(' ').forEach((q, k) => { if (!q) return; const X = x + 16 + Number(q[0]) * 13, Y = 32 + Number(q[1]) * 26; if (k) cx.lineTo(X, Y); else cx.moveTo(X, Y); }); cx.stroke(); } cx.fillStyle = '#05060c'; cx.fillRect(x, 82, 84, 4); } tex.needsUpdate = true; };
  board('LAST TRAIN '); const plate = new Mesh(new PlaneGeometry(19, 3.12), new ShaderMaterial({ uniforms: { ...u, map: { value: tex } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform sampler2D map; uniform float uDawn; void main(){ gl_FragColor = vec4(texture2D(map, vU).rgb * (.85 + .7 * uDawn), 1.); }' })); plate.position.set(0, 15.4, zf + 1.05); plate.name = 'board'; ctx.add(plate);
  b.k(0).col(C.iron).box(0, 13.6, zf + 0.5, 20, 3.7, 0.9, 0.15); b.col(C.brass).box(0, 13.4, zf + 0.7, 20.6, 0.3, 1.3, 0.08); b.box(0, 17.1, zf + 0.7, 20.6, 0.3, 1.3, 0.08); flush('board frame');
  void laneX; return { board, hands: { hour: hour.g, minute: minute.g, set, solid: (on) => cols.forEach((c) => (c.enabled = on)) }, gears, pendulum, dial };
}
/** One sleeping carriage body, rail at y = 0, centred. Windows are drawn by the material. */
export function carBody(b: Builder, len: number, far: boolean) {
  const h = len / 2, side: [number, number][] = far ? [[-1.5, 0.75], [-1.6, 1.9], [-1.6, 3.35], [-1.1, 4.05], [1.1, 4.05], [1.6, 3.35], [1.6, 1.9], [1.5, 0.75]] : [[-1.48, 0.75], [-1.6, 1.0], [-1.6, 1.9], [-1.6, 3.35], [-1.42, 3.8], [-0.85, 4.12], [0, 4.24], [0.85, 4.12], [1.42, 3.8], [1.6, 3.35], [1.6, 1.9], [1.6, 1.0], [1.48, 0.75]];
  const end = side.map(([x, y]) => [x * 0.9, 0.9 + (y - 0.9) * 0.965] as [number, number]);
  for (let i = 0; i < side.length - 1; i++) { const [x0, y0] = side[i], [x1, y1] = side[i + 1], roof = Math.min(y0, y1) >= 3.34, band = Math.min(y0, y1) >= 1.89 && !roof; b.k(band ? K.body : K.plain).col('#ffffff', roof ? 0.42 : band ? 0.95 : 0.72); b.quad([x0, y0, h - 0.35], [x0, y0, -h + 0.35], [x1, y1, -h + 0.35], [x1, y1, h - 0.35]);
    if (!far) for (const k of [-1, 1]) { const [a, c] = [end[i], end[i + 1]]; b.k(0).quad([x0, y0, k * (h - 0.35)], [x1, y1, k * (h - 0.35)], [c[0], c[1], k * h], [a[0], a[1], k * h]); } }
  b.k(0).col('#ffffff', 0.5); for (const k of [-1, 1]) { const E = far ? side : end; for (let i = 0; i < E.length - 1; i++) b.tri([0, 2.2, k * h * (far ? 0.982 : 1)], [E[i][0], E[i][1], k * h * (far ? 0.982 : 1)], [E[i + 1][0], E[i + 1][1], k * h * (far ? 0.982 : 1)]); }
}
