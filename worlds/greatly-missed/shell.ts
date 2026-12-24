/** Floors, walls, ceilings, skirting and cornices of the three big rooms, with real openings in them. */
import { Group, type Color, type Vector3 } from 'three';
import { smooth } from '../../src/core';
import { ARCH, C, F, HALL, HEARTH, KDOOR, KITCHEN, KNOTHOLE, KWINDOW, LETTERBOX, MOUSEDOOR, PARLOUR, PWINDOW, STAIRHOLE, type Room } from './layout';
import { Batch, cord, put, slab, type House, type Kind } from './kit';

type Hole = [a0: number, a1: number, b0: number, b1: number];
/** Cut a rectangle [a0..a1]x[b0..b1] into rectangles that leave the holes open. */
export function around(a0: number, a1: number, b0: number, b1: number, holes: Hole[]): Hole[] {
  const xs = [...new Set([a0, a1, ...holes.flatMap((h) => [h[0], h[1]])])].filter((x) => x >= a0 && x <= a1).sort((p, q) => p - q), out: Hole[] = [];
  for (let i = 0; i < xs.length - 1; i++) { let y = b0; const cut = holes.filter((h) => h[0] < xs[i + 1] - 1e-6 && h[1] > xs[i] + 1e-6).sort((p, q) => p[2] - q[2]); for (const h of cut) { if (h[2] > y + 1e-6) out.push([xs[i], xs[i + 1], y, h[2]]); y = Math.max(y, h[3]); } if (y < b1 - 1e-6) out.push([xs[i], xs[i + 1], y, b1]); } return out;
}
/** Wall colour: darker where wall meets floor and ceiling, as if light had to reach for it. */
const shade = (hex: string, y0: number, y1: number, low = 0.55) => (p: Vector3, _n: Vector3, c: Color) => { const k = low + (1 - low) * smooth(y0, y0 + 60, p.y) - 0.3 * smooth(y1 - 60, y1, p.y); c.set(hex).multiplyScalar(k); };

export async function buildShell(H: House): Promise<{ parlour: Group; kitchen: Group; hall: Group }> {
  const out = { parlour: new Group(), kitchen: new Group(), hall: new Group() }, breathe = () => H.ctx.breathe();
  const wall = (B: Batch, axis: 'x' | 'z', a: number, b: number, s0: number, s1: number, R: Room, holes: Hole[], hex: string, kind: Kind) => {
    for (const [p, q, y0, y1] of around(s0, s1, R.y0, R.y1, holes)) { const n = Math.max(1, Math.round((y1 - y0) / 40)); for (let i = 0; i < n; i++) { const u = y0 + ((y1 - y0) * i) / n, v = y0 + ((y1 - y0) * (i + 1)) / n; B.add(axis === 'x' ? slab(a, b, u, v, p, q) : slab(p, q, u, v, a, b), shade(hex, R.y0, R.y1), kind, { tag: 'wood' }); } }
  };
  // Skirting board, dado and cornice along one inside face, broken at the openings.
  const trims = (B: Batch, axis: 'x' | 'z', face: number, into: 1 | -1, s0: number, s1: number, R: Room, gaps: [number, number][], hex: string, skirt = 17) => {
    let s = s0; const runs: [number, number][] = []; for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g0 > s) runs.push([s, g0]); s = Math.max(s, g1); } if (s < s1) runs.push([s, s1]);
    const bar = (p: number, q: number, y0: number, y1: number, d: number, r: number) => { const a = Math.min(face, face + into * d), b = Math.max(face, face + into * d); B.add(axis === 'x' ? slab(a, b, y0, y1, p, q, r) : slab(p, q, y0, y1, a, b, r), hex, axis === 'x' ? 'woodZ' : 'woodX'); };
    for (const [p, q] of runs) { bar(p, q, R.y0, R.y0 + skirt, 3, 0.6); bar(p, q, R.y0 + skirt, R.y0 + skirt + 2.2, 4, 0.9); bar(p, q, R.y0, R.y0 + 2.4, 4.2, 1); }
    bar(s0, s1, R.y1 - 5, R.y1, 11, 1.4); bar(s0, s1, R.y1 - 11, R.y1 - 5, 6, 1.6); bar(s0, s1, R.y1 - 26, R.y1 - 24, 3, 0.8);
  };
  const frame = (B: Batch, axis: 'x' | 'z', face: number, into: 1 | -1, a0: number, a1: number, y0: number, y1: number, w: number, hex: string) => {
    const bar = (p: number, q: number, u: number, v: number, d: number, k: Kind) => { const a = Math.min(face, face + into * d), b = Math.max(face, face + into * d); B.add(axis === 'x' ? slab(a, b, u, v, p, q, 1) : slab(p, q, u, v, a, b, 1), hex, k); }, along: Kind = axis === 'x' ? 'woodZ' : 'woodX';
    bar(a0 - w, a0, y0, y1 + w, 4.6, 'woodY'); bar(a1, a1 + w, y0, y1 + w, 4.6, 'woodY'); bar(a0 - w - 2, a1 + w + 2, y1, y1 + w, 5.4, along); bar(a0 - w * 0.45, a0 - w * 0.2, y0, y1, 6, 'woodY'); bar(a1 + w * 0.2, a1 + w * 0.45, y0, y1, 6, 'woodY'); bar(a0 - w - 4, a1 + w + 4, y1 + w, y1 + w + 2.4, 8, along);
  };
  // ---- parlour
  { const R = PARLOUR, B = new Batch(330);
    for (const [x0, x1, z0, z1] of around(R.x0, R.x1, R.z0, R.z1, [[STAIRHOLE.x0, STAIRHOLE.x1, STAIRHOLE.z0, STAIRHOLE.z1]])) B.add(slab(x0, x1, F - 4, F, z0, z1), '#84664c', 'boards', { tag: 'wood' });
    wall(B, 'z', R.z0 - 12, R.z0, R.x0 - 12, R.x1 + 12, R, [[HEARTH.x0, HEARTH.x1, HEARTH.y0, HEARTH.y1]], '#4b7d80', 'paperA');
    wall(B, 'z', R.z1, R.z1 + 12, R.x0 - 12, R.x1 + 12, R, [[PWINDOW.x0, PWINDOW.x1, PWINDOW.y0, PWINDOW.y1]], '#4b7d80', 'paperA');
    wall(B, 'x', R.x0 - 10.4, R.x0, R.z0, R.z1, R, [[ARCH.z0, ARCH.z1, ARCH.y0, ARCH.y1]], '#4b7d80', 'paperA');
    wall(B, 'x', R.x1, R.x1 + 10.4, R.z0, R.z1, R, [[KDOOR.z0, KDOOR.z1, KDOOR.y0, KDOOR.y1]], '#4b7d80', 'paperA');
    trims(B, 'z', R.z0, 1, R.x0, R.x1, R, [[-84, 84]], '#d9c7a0'); trims(B, 'z', R.z1, -1, R.x0, R.x1, R, [], '#d9c7a0'); trims(B, 'x', R.x0, 1, R.z0, R.z1, R, [[ARCH.z0 - 12, ARCH.z1 + 12]], '#d9c7a0'); trims(B, 'x', R.x1, -1, R.z0, R.z1, R, [[KDOOR.z0 - 12, KDOOR.z1 + 12]], '#d9c7a0');
    frame(B, 'x', R.x0, 1, ARCH.z0, ARCH.z1, ARCH.y0, ARCH.y1, 12, '#d9c7a0'); frame(B, 'x', R.x1, -1, KDOOR.z0, KDOOR.z1, KDOOR.y0, KDOOR.y1, 12, '#d9c7a0'); frame(B, 'z', R.z1, -1, PWINDOW.x0, PWINDOW.x1, PWINDOW.y0, PWINDOW.y1, 10, '#d9c7a0');
    await B.build(H.ctx, out.parlour, H.mat, breathe, false);
    const D = new Batch(1e4); D.add(slab(R.x0, R.x1, R.y1, R.y1 + 4, R.z0, R.z1), '#e9dcbc', 'plain', { solid: false });
    for (let i = -3; i <= 3; i++) D.add(slab(R.x0, R.x1, R.y1 - 14, R.y1, i * 88 - 7, i * 88 + 7, 1.2), '#6b4a30', 'woodX', { solid: false });
    await D.build(H.ctx, out.parlour, H.mat, breathe, false); }
  // ---- kitchen
  { const R = KITCHEN, B = new Batch(330);
    B.add(slab(R.x0 - 12, R.x1, F - 4, F, R.z0, R.z1), '#ffffff', 'tile', { tag: 'stone' });
    wall(B, 'z', R.z0 - 12, R.z0, R.x0 - 12, R.x1 + 12, R, [], '#b9c9b4', 'plain'); wall(B, 'z', R.z1, R.z1 + 12, R.x0 - 12, R.x1 + 12, R, [[KWINDOW.x0, KWINDOW.x1, KWINDOW.y0, KWINDOW.y1]], '#b9c9b4', 'plain'); wall(B, 'x', R.x1, R.x1 + 12, R.z0, R.z1, R, [], '#b9c9b4', 'plain');
    wall(B, 'x', R.x0 - 1.5, R.x0, R.z0, R.z1, R, [[KDOOR.z0, KDOOR.z1, KDOOR.y0, KDOOR.y1]], '#b9c9b4', 'plain');
    const g: [number, number][] = [[KDOOR.z0 - 12, KDOOR.z1 + 12]]; trims(B, 'z', R.z0, 1, R.x0, R.x1, R, [], '#e3dcc6', 12); trims(B, 'z', R.z1, -1, R.x0, R.x1, R, [], '#e3dcc6', 12); trims(B, 'x', R.x0, 1, R.z0, R.z1, R, g, '#e3dcc6', 12); trims(B, 'x', R.x1, -1, R.z0, R.z1, R, [], '#e3dcc6', 12);
    frame(B, 'x', R.x0, 1, KDOOR.z0, KDOOR.z1, KDOOR.y0, KDOOR.y1, 11, '#e3dcc6'); frame(B, 'z', R.z1, -1, KWINDOW.x0, KWINDOW.x1, KWINDOW.y0, KWINDOW.y1, 9, '#e3dcc6');
    B.add(slab(R.x0, R.x1, R.y1, R.y1 + 4, R.z0, R.z1), '#d8d6c4', 'plain', { solid: false }); await B.build(H.ctx, out.kitchen, H.mat, breathe, false); }
  // ---- hall
  { const R = HALL, B = new Batch(330), k = KNOTHOLE;
    for (const [x0, x1, z0, z1] of around(R.x0, R.x1 + 12, R.z0, R.z1, [[k.x - k.r, k.x + k.r, k.z - k.r, k.z + k.r]])) B.add(slab(x0, x1, F - 4, F, z0, z1), '#6e5a50', 'boards', { tag: 'wood' });
    wall(B, 'z', R.z0 - 12, R.z0, R.x0 - 12, R.x1 + 12, R, [], '#77698a', 'paperB'); wall(B, 'x', R.x0 - 12, R.x0, R.z0, R.z1, R, [], '#77698a', 'paperB');
    wall(B, 'x', R.x1, R.x1 + 1.5, R.z0, R.z1, R, [[ARCH.z0, ARCH.z1, ARCH.y0, ARCH.y1]], '#77698a', 'paperB'); wall(B, 'x', R.x1, R.x1 + 12, R.z0, R.z1, { ...R, y0: PARLOUR.y1 }, [], '#77698a', 'paperB'); wall(B, 'x', R.x1, R.x1 + 12, PARLOUR.z1, R.z1, R, [], '#77698a', 'paperB');
    wall(B, 'z', R.z1, R.z1 + 12, R.x0 - 12, R.x1 + 12, R, [[LETTERBOX.x0, LETTERBOX.x1, LETTERBOX.y0, LETTERBOX.y1], [MOUSEDOOR.x0, MOUSEDOOR.x1, MOUSEDOOR.y0, MOUSEDOOR.y1]], '#3f5a4c', 'woodY');
    trims(B, 'z', R.z0, 1, R.x0, R.x1, R, [], '#4c3a33'); trims(B, 'x', R.x0, 1, R.z0, R.z1, R, [], '#4c3a33'); trims(B, 'x', R.x1, -1, R.z0, R.z1, R, [[ARCH.z0 - 12, ARCH.z1 + 12]], '#4c3a33'); frame(B, 'x', R.x1, -1, ARCH.z0, ARCH.z1, ARCH.y0, ARCH.y1, 12, '#4c3a33');
    B.add(slab(R.x0, R.x1, R.y1, R.y1 + 4, R.z0, R.z1), '#4b4358', 'plain', { solid: false }); await B.build(H.ctx, out.hall, H.mat, breathe, false); }
  void C; void cord; void put; return out;
}
