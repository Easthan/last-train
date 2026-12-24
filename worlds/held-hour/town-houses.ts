/** The houses of Evenfall: built of timed stones by nine, whole until nine at night, rubble by ten. */
import { BufferGeometry, Color, CylinderGeometry, Shape, TorusGeometry, Vector3 } from 'three';
import { at, paint, rng, type Rng } from '../../src/core';
import { ground } from './layout';
import { gear } from './parts';
import { arch, box, C, cyl, join, lathe, paintLit, plate, type Stones } from './town-kit';

export type Roof = 'gear' | 'hip' | 'spire' | 'dome' | 'barrel' | 'loggia';
export interface House { x: number; y: number; z: number; w: number; d: number; n: number; roof: Roof; wall: string; top: string; ry?: number; jetty?: number; shop?: boolean; cliff?: boolean; scaffold?: boolean; seed: number; fine: boolean; /** Sides hidden by neighbours. */ hide?: [boolean, boolean] }
const FH = 3.1, WARM = ['#ffb35a', '#ffc676', '#ff9d48', '#ffd694'];
export const TOP = 21;

function windowAt(r: Rng, w: number, h: number, x: number, y: number, z: number, fine: boolean, shutter: string | null): BufferGeometry[] {
  const k = r() < 0.14 ? 0.12 : 0.9 + r() * 0.9, out = [arch(w + 0.34, h + 0.26, x, y - 0.08, z + 0.05, C.ivory, 0, fine ? 4 : 2), arch(w, h, x, y, z + 0.13, r.pick(WARM), k, fine ? 4 : 2), box(w + 0.5, 0.14, 0.34, x, y - 0.1, z + 0.12, C.ivory)];
  if (fine) out.push(box(0.07, h, 0.05, x, y + h / 2, z + 0.16, C.dark), box(w, 0.07, 0.05, x, y + h * 0.52, z + 0.16, C.dark)); if (shutter && fine) for (const s of [-1, 1]) out.push(box(w * 0.46, h * 0.86, 0.08, x + s * w * 0.8, y + h * 0.44, z + 0.1, shutter)); return out;
}
/** Local frame: front looks to +z, foot at y = 0, centred. */
export function house(S: Stones, o: House) {
  const r = rng(o.seed), { w, d, n } = o, jet = o.jetty ?? 0, H = n * FH, rest = o.y + 0.5, first = 5 + r() * 0.5, late = r() * 0.25, wallC = new Color(o.wall), shut = r() < 0.55 ? r.pick([C.verdD, C.plum, C.terra]) : null;
  S.place(o.x, o.y, o.z, o.ry ?? -Math.PI / 2); const birth = (y: number) => first + 2.5 * (y / (H + 5)), fall = (y: number) => TOP + late + 0.75 * (1 - y / (H + 5));
  S.body(0, 0, 0, w + jet, H + 1.5, d + jet);
  // What always stands: the plinth and a few stubborn corners.
  S.stay(box(w + 0.5, 0.36, d + 0.5, 0, 0.18, 0, C.bone)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (r() < 0.75) { const q = 0.7 + r() * 2.2; S.stay(box(0.9, q, 0.9, sx * (w / 2 - 0.5), q / 2, sz * (d / 2 - 0.5), wallC.clone().multiplyScalar(0.86))); } if (!o.cliff) S.block(0, 0, 0, w + 0.5, 0.36, d + 0.5);
  for (let i = 0; i < n; i++) {
    const g = i ? jet * Math.min(1, i / 2) : 0, W = w + g, D = d + g, y = i * FH, tone = wallC.clone().multiplyScalar(0.95 + 0.1 * r());
    const wide = W > 6.6, ww = i === n - 1 ? 0.8 : 1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const back = sz > 0 ? 0.9 : D / 2; if (sz > 0) for (const v of [0, 1]) S.stone([box(W / 2 - 0.02, FH / 2, D / 2 - 0.9, (sx * W) / 4, y + FH * (0.25 + v * 0.5), (D / 2 - 0.9) / 2, tone)], birth(y + r() * 2), fall(y), rest + r() * 0.4);
      const P: BufferGeometry[] = [box(W / 2, FH, back, (sx * W) / 4, y + FH / 2, sz > 0 ? D / 2 - 0.45 : -D / 4, tone), box(W / 2 + 0.14, 0.24, D / 2 + 0.14, (sx * (W + 0.14)) / 4, y + FH - 0.08, (sz * (D + 0.14)) / 4, C.ivory)];
      if (sz > 0) {
        const z = D / 2, shopWin = i === 0 && o.shop;
        if (i === 0 && sx < 0) P.push(arch(1.9, 2.75, -W / 4, 0.3, z + 0.06, C.ivory, 0), arch(1.4, 2.4, -W / 4, 0.3, z + 0.12, r.pick([C.verdD, C.plum, C.terra]), 0), arch(0.8, 0.55, -W / 4, 1.95, z + 0.16, '#ffb35a', 1.4, 3), paint(at(new TorusGeometry(0.16, 0.035, 4, 8), -W / 4, 1.3, z + 0.17), C.brass));
        else if (shopWin) { P.push(...windowAt(r, W / 2 - 1.1, 2, W / 4, 0.75, z, o.fine, null)); for (let k = 0; k < 6; k++) P.push(box((W / 2 - 0.3) / 6, 0.08, 1.7, W / 4 + ((k - 2.5) * (W / 2 - 0.3)) / 6, 2.85, z + 0.8, k % 2 ? C.ivory : o.top === C.terra ? C.verd : C.terra, 0, 0.38)); }
        else if (wide) for (const q of [0.27, 0.74]) P.push(...windowAt(r, 0.85 * ww, 1.75, (sx * W * q) / 2, y + 0.75, z, o.fine, null)); else P.push(...windowAt(r, 1.05 * ww, 1.85, (sx * W) / 4, y + 0.7, z, o.fine, shut));
      }
      if (sz < 0 && !o.hide?.[sx < 0 ? 0 : 1]) { const s = windowAt(r, 0.8, 1.6, sz * D * 0.24 * -sx, y + 0.8, W / 2, false, null).map((q) => q.rotateY((sx * Math.PI) / 2)); P.push(...s); }
      S.stone(P, birth(y + r() * 2), fall(y), rest + r() * 0.5);
    }
    // A balcony now and then, hung like a watch cock.
    if (i > 0 && i < n && r() < 0.42) { const bw = W * 0.74, z = D / 2, P = [box(bw, 0.2, 1.25, 0, y + 0.34, z + 0.6, C.ivory), box(bw, 0.08, 0.08, 0, y + 1.25, z + 1.16, C.brass), box(0.2, 0.8, 0.9, -bw * 0.36, y - 0.05, z + 0.4, C.bone, 0, 0.6), box(0.2, 0.8, 0.9, bw * 0.36, y - 0.05, z + 0.4, C.bone, 0, 0.6)]; const m = o.fine ? 9 : 5; for (let k = 0; k <= m; k++) P.push(box(0.06, 0.9, 0.06, (k / m - 0.5) * bw, y + 0.85, z + 1.16, C.brassD)); if (r() < 0.7) for (let k = 0; k < 4; k++) P.push(paint(at(new CylinderGeometry(0.05, 0.34, 0.6, 5), (k / 3 - 0.5) * bw * 0.8, y + 0.7, z + 0.95), k % 2 ? C.verd : '#7fae84')); S.stone(P, birth(y + 4), fall(y + 2), rest); }
  }
  roof(S, o, r, w + jet, d + jet, H, birth, fall, rest);
  if (o.shop) { const s = 0.75 + r() * 0.35; S.stone([box(0.08, 0.08, 1.7, w / 2 - 0.4, 4.1, d / 2 + 0.8, C.dark), paint(gear(s, 12, 0.16, { spokes: 4 }).rotateY(Math.PI / 2).translate(w / 2 - 0.4, 3.0, d / 2 + 1.2), C.brass), box(0.05, 0.6, 0.05, w / 2 - 0.4, 3.8, d / 2 + 1.2, C.dark)], birth(5), fall(1), rest); }
  if (o.cliff) for (const sx of [-1, 0, 1]) S.stay(box(0.5, 6.5, 0.6, sx * (w / 2 - 0.4), -2.3, -0.2, C.wood, 0, -0.75), box(0.7, 0.5, d + 1.6, sx * (w / 2 - 0.4), -0.25, 0.2, C.bone), box(w + 0.6, 0.18, 0.18, 0, 1, d / 2 + 0.9, C.brassD));
  if (o.scaffold) scaffold(S, r, w + jet, d + jet, H, o.y);
}
function roof(S: Stones, o: House, r: Rng, W: number, D: number, H: number, birth: (y: number) => number, fall: (y: number) => number, rest: number) {
  const b = birth(H + 3), f = fall(H + 3), c = o.top, fine = o.fine, halfPrism = (h: number, sz: number, over = 0.4) => { const s = new Shape(); s.moveTo(-W / 2 - over, 0); s.lineTo(W / 2 + over, 0); s.lineTo(0, h); s.closePath(); return plate(s, D / 2 + over / 2, c).translate(0, H, (sz * (D + over)) / 4); };
  const chimney = () => { const x = (r() < 0.5 ? -1 : 1) * W * 0.3, z = -D * 0.2, q = 2 + r() * 2.2; S.stone([box(0.8, q, 0.8, x, H + q / 2 + 0.6, z, C.blush), box(1.05, 0.25, 1.05, x, H + q + 0.6, z, C.ivory), cyl(0.16, 0.22, 0.7, x, H + q + 1, z, C.terra, 6)], b, f, rest); };
  if (o.roof === 'gear') {
    // A stepped gable carrying a wheel from the family's first clock.
    const h = W * 0.95, z = D / 2, s = new Shape(), k = 5; s.moveTo(-W / 2, 0); for (let i = 0; i < k; i++) { const x = -W / 2 + (i * W) / (2 * k), y = ((i + 1) * h) / k; s.lineTo(x, y * 0.92 + 0.3); s.lineTo(x + W / (2 * k), y * 0.92 + 0.3); } for (let i = k - 1; i >= 0; i--) { const x = W / 2 - (i * W) / (2 * k), y = ((i + 1) * h) / k; s.lineTo(x - W / (2 * k), y * 0.92 + 0.3); s.lineTo(x, y * 0.92 + 0.3); } s.lineTo(W / 2, 0); s.closePath();
    S.stone([halfPrism(h * 0.86, -1)], b, f, rest); S.stone([halfPrism(h * 0.86, 1, 0.1)], b + 0.2, f, rest); const P = [plate(s, 0.45, o.wall).translate(0, H, z - 0.05)], R = W * 0.3; P.push(gear(R, 18, 0.22, { spokes: 5, style: fine ? 'crescent' : 'arm' }).translate(0, H + h * 0.36, z + 0.42), paintLit(at(new CylinderGeometry(R * 0.8, R * 0.8, 0.05, 14), 0, H + h * 0.36, z + 0.22, 0, 1, Math.PI / 2), '#ffc070', 1.2), lathe([[0.42, 0], [0.5, 0.2], [0.12, 0.5], [0.22, 0.9], [0, 1.7]], 7, C.brass, 0, H + h * 0.92 + 0.3, z)); S.stone(P, b + 0.35, f, rest); if (r() < 0.6) chimney();
  } else if (o.roof === 'hip') {
    const h = W * (0.9 + r() * 0.5), g = paint(at(new CylinderGeometry(0.12, Math.SQRT1_2, 1, 4), 0, H + h / 2, 0, 0, [W + 0.9, h, D + 0.9]), c); void g; const hip = paint(new CylinderGeometry(0.1, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(W + 0.9, h, D + 0.9).translate(0, H + h / 2, 0), c); g.dispose(); const P = [hip, lathe([[0.3, 0], [0.34, 0.2], [0.08, 0.5], [0.16, 0.9], [0, 2]], 6, C.brass, 0, H + h - 0.1, 0)];
    P.push(box(1.5, 1.6, 1.4, 0, H + 1, D / 2 - 0.55, o.wall), arch(0.9, 1.2, 0, H + 0.35, D / 2 + 0.2, '#ffc070', 1.3, 3), box(1.9, 0.16, 1.9, 0, H + 1.9, D / 2 - 0.5, c, 0, 0.2)); S.stone(P, b, f, rest); chimney();
  } else if (o.roof === 'spire') {
    const R = Math.min(W, D) * 0.62, h = W * 1.9; for (let q = 0; q < 2; q++) S.stone([lathe([[R, 0], [R * 0.72, h * 0.16], [R * 0.46, h * 0.42], [R * 0.2, h * 0.75], [0.1, h]], 5, q ? new Color(c).multiplyScalar(1.08) : c, 0, H, 0, q * Math.PI, Math.PI), ...(q ? [lathe([[0.1, 0], [0.4, 0.3], [0.1, 0.7], [0.06, 1.8], [0, 2.2]], 6, C.brass, 0, H + h, 0)] : [])], b + q * 0.2, f, rest);
    S.stone([box(W + 0.5, 0.35, D + 0.5, 0, H + 0.1, 0, C.ivory)], b - 0.2, f, rest);
  } else if (o.roof === 'dome') {
    // A bell jar over the workroom, so the dust keeps off.
    const R = Math.min(W, D) * 0.47, h = R * 1.75, q = [[1, 0], [1.04, 0.25], [1, 0.5], [0.82, 0.76], [0.5, 0.93], [0.16, 1]] as const, m = fine ? 8 : 5; S.stone([box(W + 0.4, 0.4, D + 0.4, 0, H + 0.15, 0, C.ivory), cyl(R * 1.12, R * 1.18, 0.9, 0, H + 0.75, 0, C.bone, 16)], b - 0.3, f, rest);
    for (let k = 0; k < 2; k++) S.stone([lathe(q.map(([a, y]) => [a * R, y * h]), m, c, 0, H + 1.1, 0, k * Math.PI, Math.PI)], b + k * 0.25, f, rest); const ribs: BufferGeometry[] = []; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; for (let j = 0; j < 4; j++) { const [a0, y0] = q[j], [a1, y1] = q[j + 1], A = new Vector3(a0 * R, y0 * h), B = new Vector3(a1 * R, y1 * h); ribs.push(box(0.16, A.distanceTo(B) + 0.1, 0.16, 0, 0, 0, C.brass, 0, 0, Math.atan2(A.x - B.x, B.y - A.y)).translate((A.x + B.x) / 2 + 0.06, H + 1.1 + (A.y + B.y) / 2, 0).rotateY(a)); } }
    ribs.push(paintLit(new CylinderGeometry(R * 0.2, R * 0.2, 0.7, 8).translate(0, H + h + 1.4, 0), '#ffd694', 2), lathe([[0.7, 0], [0.4, 0.3], [0.12, 0.6], [0.26, 1], [0, 2]], 8, C.brass, 0, H + h + 1.7, 0)); S.stone(ribs, b + 0.5, f, rest);
  } else if (o.roof === 'barrel') {
    const R = W / 2 + 0.15, seg = 10, shell = (sz: number) => paint(new CylinderGeometry(R, R, D / 2 + 0.2, seg, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(0, H, (sz * D) / 4), c); S.stone([shell(-1)], b, f, rest); S.stone([shell(1)], b + 0.2, f, rest);
    // The mainspring, coiled in the gable.
    const P: BufferGeometry[] = [paint(new CylinderGeometry(R + 0.2, R + 0.2, 0.4, 16, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(0, H, D / 2 + 0.05), C.ivory), paintLit(new CylinderGeometry(R * 0.8, R * 0.8, 0.1, 14, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(0, H + 0.1, D / 2 + 0.25), '#ffb35a', 1.1)]; const N = fine ? 26 : 14; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 5, a1 = ((i + 1) / N) * Math.PI * 5, q = R * (0.1 + (0.32 * i) / N), q1 = R * (0.1 + (0.32 * (i + 1)) / N), x = Math.cos(a) * q, y = Math.sin(a) * q, x1 = Math.cos(a1) * q1, y1 = Math.sin(a1) * q1; P.push(box(Math.hypot(x1 - x, y1 - y) + 0.06, 0.1, 0.14, (x + x1) / 2, H + R * 0.45 + (y + y1) / 2, D / 2 + 0.36, C.brassD, 0, 0, Math.atan2(y1 - y, x1 - x))); } S.stone(P, b + 0.35, f, rest); chimney();
  } else {
    // Open loggia under a flat hat: the drying floor.
    const P: BufferGeometry[] = [box(W + 0.5, 0.3, D + 0.5, 0, H + 0.1, 0, C.ivory)]; for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) P.push(cyl(0.18, 0.24, 2.6, sx * (W / 2 - 0.4), H + 1.5, sz * (D / 2 - 0.4), C.ivory, 7)); S.stone(P, b - 0.3, f, rest); S.stone([paint(new CylinderGeometry(0.35, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(W + 1.6, 1.8, D + 1.6).translate(0, H + 3.7, 0), c), box(W + 1.2, 0.16, D + 1.2, 0, H + 2.85, 0, C.brass)], b + 0.3, f, rest);
    const cloth: BufferGeometry[] = [box(W - 0.8, 0.03, 0.03, 0, H + 2.3, 0, C.dark)]; for (let k = 0; k < 5; k++) cloth.push(box(0.6 + r() * 0.4, 0.8 + r() * 0.6, 0.03, (k / 4 - 0.5) * (W - 2), H + 1.75, r() * 0.1, r.pick([C.ivory, C.rose, C.verd, C.ochre, '#f0d0b8']))); S.stone(cloth, b + 0.5, f, rest);
  }
}
/** Timber that is only there while the stones are in the air. */
function scaffold(S: Stones, r: Rng, W: number, D: number, H: number, y0: number) {
  const z = D / 2 + 1.5, levels = Math.ceil(H / 2.6), down = y0 - 6; for (let i = 0; i < levels; i++) { const y = i * 2.6, b = 3.9 + i * 0.16, f = 8.9 + (levels - i) * 0.12, P: BufferGeometry[] = [box(W + 1.4, 0.1, 1.1, 0, y + 2.5, z, '#b98a5a')]; for (const x of [-W / 2 - 0.5, 0, W / 2 + 0.5]) P.push(box(0.14, 2.7, 0.14, x, y + 1.3, z + 0.45, C.wood), box(0.12, 2.7, 0.12, x, y + 1.3, z - 0.45, C.wood)); P.push(box(0.09, Math.hypot(W / 2, 2.4), 0.09, (i % 2 ? 1 : -1) * W * 0.25, y + 1.3, z + 0.5, '#9a6a44', 0, 0, (i % 2 ? 1 : -1) * Math.atan2(W / 2, 2.4))); S.stone(P, b, f, down); }
  if (r() < 0.8) S.stone([box(0.2, 7, 0.2, W / 2 + 0.9, H + 1, z, C.wood), box(0.18, 0.18, 5, W / 2 + 0.9, H + 4.3, z - 1, C.wood), paint(gear(0.6, 10, 0.2, { spokes: 4 }).translate(W / 2 + 0.9, H + 4.3, z + 1.4), C.brass), box(0.05, 4, 0.05, W / 2 + 0.9, H + 2.2, z - 3.2, C.dark), box(1, 0.8, 1, W / 2 + 0.9, H + 0.2, z - 3.2, C.ivory)], 4.4, 9.4, down);
}

/** Where everybody lives. Gaps are streets, wells and stairs. */
export function plan(density: number): { near: House[][]; } {
  const r = rng(4242), out: House[][] = [[], [], []], walls = [C.ivory, '#f0d9b6', C.blush, '#e9c79c', C.ivory, C.rose, '#dfe0cc'], tops = [C.verd, C.plum, C.terra, C.verdD, C.verd, '#6a4a68'], roofs: Roof[] = ['gear', 'dome', 'hip', 'gear', 'barrel', 'spire', 'gear', 'loggia', 'dome', 'hip'];
  let q = 0; const row = (y: number, front: number, zs: [number, number][], floors: [number, number], depth: [number, number]) => { for (const [z0, z1] of zs) { let z = z0; while (z < z1 - 4.6) { let w = Math.min(z1 - z, 5.2 + r() * 3); if (z1 - z - w < 4.8) w = Math.min(8.4, z1 - z); const n = Math.round(floors[0] + r() * (floors[1] - floors[0])), d = depth[0] + r() * (depth[1] - depth[0]), narrow = w < 6.6; let roof = roofs[q % roofs.length]; if (roof === 'dome' && w < 5.8) roof = 'spire'; if (roof === 'spire' && w > 7.4) roof = 'dome'; const back = r() * 1.1; out[z + w / 2 < -34 ? 0 : z + w / 2 < 42 ? 1 : 2].push({ x: front + d / 2 + back, y, z: z + w / 2, w: w - 0.5, d, n, roof, wall: walls[(q * 3 + 1) % walls.length], top: roof === 'dome' && q % 3 === 0 ? C.brass : tops[(q * 5 + 2) % tops.length], jetty: narrow && n > 2 ? 0.7 : 0, shop: r() < (y < 10 ? 0.75 : 0.3), scaffold: r() < 0.5, seed: 100 + q, fine: density >= 1 && y < 15 }); q++; z += w + (r() < 0.22 ? 2 : 0.05); } } };
  row(1.2, 15.2, [[-86, -66], [-59, -31], [-8, 18], [25, 42], [52, 72], [80, 98], [104, 120]], [1.6, 2.6], [8, 9.5]);
  row(9.2, 42.4, [[-88, -60], [-52, -34], [36, 58], [68, 92], [99, 121]], [2.6, 4.4], [8.5, 10]);
  row(18.2, 66.2, [[-86, -58], [-50, -16], [-4, 16], [27, 54], [66, 88], [96, 118]], [3, 5.4], [8, 9.5]);
  // The ones who came late, and had to build on the cliff.
  for (const [z, y, n, roof] of [[-72, 38, 2, 'gear'], [-44, 46, 3, 'spire'], [-6, 36, 2, 'dome'], [10, 44, 3, 'gear'], [44, 34, 2, 'loggia'], [62, 43, 3, 'gear'], [84, 36, 2, 'spire']] as [number, number, number, Roof][]) { let x = 70; while (ground(x, z) < y + 2 && x < 110) x += 0.5; out[z < -34 ? 0 : z < 42 ? 1 : 2].push({ x: x - 2.6, y, z, w: 6.4, d: 6.6, n, roof, wall: walls[q % 3], top: tops[(q * 5) % 6], jetty: 0.5, seed: 900 + q++, fine: false, cliff: true, scaffold: r() < 0.5 }); }
  for (const g of out) for (const a of g) { const near = (s: number) => out.some((l) => l.some((b) => b !== a && b.y === a.y && Math.abs(b.x - a.x) < 5 && Math.abs(b.z - s * (b.w / 2) - (a.z + s * (a.w / 2))) < 1.4 && b.n >= a.n - 1)); a.hide = [near(-1), near(1)]; }
  return { near: out };
}
/** Market stalls: up by nine, down with everything else. */
export function stalls(S: Stones) {
  const r = rng(55), spots: [number, number, number, number][] = [[39.4, 9.2, 4.5, Math.PI / 2], [43.5, 9.2, 32.5, Math.PI], [50.5, 9.2, 32, Math.PI], [52.5, 9.2, 8.6, 0], [46.5, 9.2, 5.5, 0], [53.6, 9.2, 24, -Math.PI / 2], [17, 1.2, 20.6, Math.PI / 2], [27, 1.2, 20.6, -Math.PI / 2], [17, 1.2, -62.6, Math.PI / 2]];
  spots.forEach(([x, y, z, ry], i) => { S.place(x, y, z, ry); const a = [C.verd, C.terra, C.plum, C.ochre][i % 4], w = 3.2, P: BufferGeometry[] = [box(w, 0.9, 1.1, 0, 0.45, 0, C.wood), box(w + 0.2, 0.1, 1.3, 0, 0.94, 0, '#b98a5a')]; for (const s of [-1, 1]) P.push(box(0.1, 2.5, 0.1, s * w * 0.48, 1.25, 0.6, C.brassD), box(0.1, 2.9, 0.1, s * w * 0.48, 1.45, -0.6, C.brassD));
    S.stone(P, 7.8 + r() * 0.3, TOP, y + 0.3); const Q: BufferGeometry[] = []; for (let k = 0; k < 8; k++) Q.push(box(w / 8 + 0.06, 0.07, 1.9, ((k - 3.5) * (w + 0.5)) / 8, 2.72, 0.1, k % 2 ? C.ivory : a, 0, 0.24), box(w / 8 + 0.06, 0.3, 0.05, ((k - 3.5) * (w + 0.5)) / 8, 2.36, 1.03, k % 2 ? C.ivory : a)); S.stone(Q, 8.1, TOP, y + 0.4);
    const G: BufferGeometry[] = [paintLit(new CylinderGeometry(0.13, 0.16, 0.28, 7).translate(0, 2.2, 0.2), '#ffc070', 2.6)]; for (let k = 0; k < 9; k++) { const u = (k / 8 - 0.5) * (w - 0.6), v = (r() - 0.5) * 0.6; if (i % 3 === 0) G.push(gear(0.14 + r() * 0.16, 10, 0.05, { spokes: 4, color: k % 3 ? C.brass : C.verd }).rotateX(-0.9).translate(u, 1.18, v)); else if (i % 3 === 1) G.push(paint(new CylinderGeometry(0.04, 0.15, 0.24, 6).translate(u, 1.11, v), r.pick([C.terra, C.ochre, '#7fae84', '#c0573c']))); else G.push(lathe([[0.1, 0], [0.17, 0.1], [0.12, 0.3], [0.05, 0.36], [0.08, 0.44]], 7, r.pick([C.rose, C.verd, C.ivory, C.brass]), u, 0.99, v)); } S.stone(G, 8.3, TOP, y + 0.3); S.body(0, 0, 0, w, 1.2, 1.2); });
}
/** Bridges between roofs and washing over alleys: timed like the houses they join. */
export function between(S: Stones, list: House[], fine: boolean) {
  const r = rng(77); for (let i = 0; i < list.length - 1; i++) { const a = list[i], b = list[i + 1]; if (a.y !== b.y || a.cliff) continue; const za = a.z + a.w / 2, zb = b.z - b.w / 2, gap = zb - za, x = (a.x + b.x) / 2, top = Math.min(a.n, b.n) * FH; if (gap < 1.4 || gap > 11) continue; S.place(x, a.y, (za + zb) / 2, 0);
    if (gap > 5 && a.n > 1 && b.n > 1) { const L = gap + 0.6, y = top - 2.4, P: BufferGeometry[] = []; for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 7, yy = y + 0.9 * Math.sin(t * Math.PI); P.push(box(1.9, 0.3, L / 7 + 0.06, 0, yy, (t - 0.5) * L, C.ivory), box(0.1, 0.1, L / 7 + 0.06, -0.9, yy + 1.1, (t - 0.5) * L, C.brass), box(0.07, 1, 0.07, -0.9, yy + 0.6, (t - 0.5) * L, C.brassD), box(0.5, 0.7 + 1.5 * Math.abs(t - 0.5), L / 7 + 0.06, 0, yy - 0.5 - 0.7 * Math.abs(t - 0.5), (t - 0.5) * L, C.blush)); } S.stone(P, 7.9, 21.05, a.y + 0.6); }
    for (let k = 0; k < (fine ? 3 : 1); k++) { const y = 3.2 + k * 2.1; if (y > top - 0.5) break; const px = -2.6 + k * 1.7, P = [box(0.03, 0.03, gap, px, y, 0, C.dark)]; const m = Math.max(2, Math.floor(gap / 0.9)); for (let j = 0; j < m; j++) P.push(box(0.03, 0.7 + r() * 0.7, 0.55, px, y - 0.5, ((j + 0.5) / m - 0.5) * gap, r.pick([C.ivory, C.rose, C.verd, C.ochre, C.plum, '#f0d0b8']))); S.stone(P, 8 + k * 0.1, 21, a.y + 0.2); }
  }
}
void join;
