/** The Long Garden: beds turned like a watch plate, a flower for every hour, and trees that live their whole lives in one day. */
import { Color, CylinderGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { at, fbm2, glow, lerp, merge, paint, rng, type TourStop } from '../../src/core';
import type { HH } from './kit';
import { ground, HELD } from './layout';
import { GROUP, mod, solidBetween } from './hours';
import { blueMat, BRASS, brassMat, DARKBRASS, gear, IVORY } from './parts';
import { BIG, BIG_END, bigTree, Build, flowerGeo, flowers, grove, treeGeo, type Spot } from './garden-grow';
export interface Part { update?(dt: number, time: number): void; tour?: TourStop[] }

type P2 = [number, number]; type P3 = [number, number, number];
const TAU = Math.PI * 2, SUN: P2 = [-55, -82], BAR: P2 = [-52, -128], TREE: P2 = [-62, -175];
/** The paved ways. The first is the long walk from the promenade to the pendulum bowl. */
const WAYS: { half: number; pts: P2[] }[] = [
  { half: 2.3, pts: [[-30, -46], [-30, -140], [-27, -186], [-22, -240]] }, { half: 1.5, pts: [[-30, -82], [-46, -82]] }, { half: 1.7, pts: [[-30, -128], [-40, -128]] },
  { half: 1.5, pts: [[-54.4, -91], [-53, -116]] }, { half: 1.5, pts: [[-54.4, -140], [-59, -164]] }, { half: 1.6, pts: [[-27.6, -175], [-54, -175]] },
];
const TOPIARY: { x: number; z: number; r: number; kind: 'wheel' | 'fork' | 'balance' | 'screw' }[] = [
  { x: -37.5, z: -72, r: 2.6, kind: 'wheel' }, { x: -37.5, z: -93, r: 2.6, kind: 'fork' }, { x: -20, z: -104, r: 2.4, kind: 'balance' }, { x: -36.4, z: -114.5, r: 2.3, kind: 'screw' }, { x: -36.4, z: -141.5, r: 2.3, kind: 'screw' }, { x: -19, z: -146, r: 2.6, kind: 'wheel' }, { x: -37, z: -162, r: 2.4, kind: 'balance' }, { x: -37, z: -188, r: 2.6, kind: 'fork' }, { x: -20, z: -68, r: 2.3, kind: 'screw' }, { x: -79, z: -128, r: 2.8, kind: 'wheel' }, { x: -17.5, z: -188, r: 2.3, kind: 'screw' },
];
/** Rim of the canyon, a little way in: where the low wall runs. */
const RIM: P2[] = [[-68, -56], [-79, -76], [-88, -98], [-92, -118], [-93.5, -142], [-92, -162], [-86, -180], [-79, -194], [-63, -205], [-50, -212], [-41, -226]];
const segD = (x: number, z: number, a: P2, b: P2) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
const inside = (x: number, z: number) => { if (x > -11.5 || z > -57 || z < -238) return false; for (let i = 0; i < RIM.length - 1; i++) { const a = RIM[i], b = RIM[i + 1]; if (z <= a[1] && z >= b[1]) return x > lerp(a[0], b[0], (z - a[1]) / (b[1] - a[1])) + 2.4; } return false; };
const wayD = (x: number, z: number) => { let d = 1e9; for (const w of WAYS) for (let i = 0; i < w.pts.length - 1; i++) d = Math.min(d, segD(x, z, w.pts[i], w.pts[i + 1]) - w.half); return d; };
const topD = (x: number, z: number) => { let d = 1e9; for (const t of TOPIARY) d = Math.min(d, Math.hypot(t.x - x, t.z - z) - t.r); return d; };
const PLATES: { c: P2; clear: number }[] = [{ c: SUN, clear: 12 }, { c: BAR, clear: 13.6 }, { c: TREE, clear: 10.5 }];
/** Which of the three plates a place belongs to. */
const plate = (x: number, z: number) => { let b = 0, bd = 1e9; PLATES.forEach((p, i) => { const d = Math.hypot(x - p.c[0], z - p.c[1]) - p.clear; if (d < bd) { bd = d; b = i; } }); return b; };
/** The hour a direction stands for: where the sun is at that hour, seen from the middle. */
const hourAt = (c: P2, x: number, z: number) => mod((Math.atan2(x - c[0], -(z - c[1])) / TAU) * 24, 24);
const BLOOM = ['#cdb4ee', '#b98ad6', '#ee8a9c', '#ff9f78', '#ffd25a', '#fff0b0', '#ffb03c', '#ee4e34', '#b52f5a', '#cdb4ee'].map((c) => new Color(c));
const bloomAt = (h: number, o: Color) => { const k = (h / 24) * 9, i = Math.floor(k); return o.copy(BLOOM[i]).lerp(BLOOM[Math.min(9, i + 1)], k - i); };

export async function buildGarden(w: HH): Promise<Part> {
  const { ctx, H } = w, hi = ctx.quality === 'high', r = rng('long garden'), b = new Build(false), s = new Build(false);
  const G = (x: number, z: number) => ground(x, z), tmp = new Color(), t2 = new Color();
  // ------------------------------------------------ paving
  for (const wy of WAYS) for (let i = 0; i < wy.pts.length - 1; i++) {
    const [ax, az] = wy.pts[i], [bx, bz] = wy.pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / (hi ? 1.5 : 2.4)), dx = (bx - ax) / L, dz = (bz - az) / L, q = (t: number, o: number, up: number): P3 => { const x = ax + dx * t - dz * o, z = az + dz * t + dx * o; return [x, G(x, z) + up, z]; }, h = wy.half;
    for (let k = 0; k < n; k++) { const t0 = (k / n) * L, t1 = ((k + 1) / n) * L; for (let c = 0; c < 4; c++) { const o0 = -h + (c * h) / 2, o1 = o0 + h / 2; b.paint((k + c) % 2 ? '#dcb48e' : '#cf9f7c', 0.94 + 0.12 * r()); b.quad(q(t0, o0, 0.09), q(t0, o1, 0.09), q(t1, o1, 0.09), q(t1, o0, 0.09), [0, 1, 0]); }
      for (const e of [-1, 1]) { b.paint(k % 2 ? IVORY : '#dccfb6'); const a = e * h, c = e * (h + 0.32), A = q(t0, a, 0.17), B = q(t0, c, 0.17), C = q(t1, c, 0.17), D = q(t1, a, 0.17); b.quad(A, B, C, D, [0, 1, 0]); b.quad(A, D, q(t1, a, 0), q(t0, a, 0), [dz * e, 0.2, -dx * e]); b.quad(B, C, q(t1, c, -0.2), q(t0, c, -0.2), [-dz * e, 0.2, dx * e]); }
      // A single brass groove down the middle, the kind the people run in.
      if (wy === WAYS[0]) { b.paint(BRASS); b.quad(q(t0, -0.07, 0.1), q(t0, 0.07, 0.1), q(t1, 0.07, 0.1), q(t1, -0.07, 0.1), [0, 1, 0]); } }
  } await ctx.breathe();
  /** A band of a round floor. */
  const band = (c: P2, r0: number, r1: number, n: number, up: number, col: (i: number) => string) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, q = (rr: number, a: number): P3 => { const x = c[0] + Math.sin(a) * rr, z = c[1] - Math.cos(a) * rr; return [x, G(x, z) + up, z]; }; b.paint(col(i), 0.95 + 0.1 * r()); b.quad(q(r0, a0), q(r0, a1), q(r1, a1), q(r1, a0), [0, 1, 0]); } };
  for (const [c, r0, r1] of [[BAR, 5, 13.2], [SUN, 0, 11.4], [TREE, 5.4, 10]] as [P2, number, number][]) { const k = Math.round((r1 - r0) / 1.35); for (let i = 0; i < k; i++) band(c, lerp(r0, r1, i / k), lerp(r0, r1, (i + 1) / k), 48, 0.1, (j) => ((i + (j >> 1)) % 2 ? '#e0bb95' : i % 3 === 1 ? '#c98f70' : '#d3a581')); band(c, r1, r1 + 0.35, 72, 0.18, (j) => (j % 2 ? IVORY : '#dccfb6')); }
  // The bar's court is a flower clock: a brass mark for every hour.
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, m = i % 6 === 0, q = (rr: number, o: number): P3 => { const x = BAR[0] + Math.sin(a) * rr + Math.cos(a) * o, z = BAR[1] - Math.cos(a) * rr + Math.sin(a) * o; return [x, G(x, z) + 0.12, z]; }, h = m ? 0.24 : 0.1; b.paint(BRASS); b.quad(q(m ? 7.5 : 9.5, -h), q(m ? 7.5 : 9.5, h), q(12.6, h), q(12.6, -h), [0, 1, 0]); }
  // ------------------------------------------------ the sundial: at any hour its shadow lies on that hour
  { const [cx, cz] = SUN, y = G(cx, cz), n = 96, R = 8.6, q = (rr: number, a: number, up: number): P3 => [cx + Math.sin(a) * rr, y + up, cz - Math.cos(a) * rr];
    for (let i = 0; i < n; i++) { const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU; b.paint('#eadfc8', 0.97 + 0.05 * r()); b.quad(q(0.4, a0, 0.3), q(0.4, a1, 0.3), q(R, a1, 0.3), q(R, a0, 0.3), [0, 1, 0]); b.paint('#d2a184'); b.quad(q(R, a0, 0.3), q(R, a1, 0.3), q(R + 0.5, a1, 0), q(R + 0.5, a0, 0)); s.quad(q(0, a0, 0.3), q(0, a1, 0.3), q(R, a1, 0.3), q(R, a0, 0.3)); s.quad(q(R, a0, 0.3), q(R, a1, 0.3), q(R + 0.5, a1, 0), q(R + 0.5, a0, 0)); }
    const mark = (a: number, r0: number, r1: number, wd: number, c: string, up = 0.315) => { b.paint(c); const ca = Math.cos(a), sa = Math.sin(a), p = (rr: number, o: number): P3 => [cx + sa * rr + ca * o, y + up, cz - ca * rr + sa * o]; b.quad(p(r0, -wd), p(r0, wd), p(r1, wd), p(r1, -wd), [0, 1, 0]); };
    for (let i = 0; i < 96; i++) mark((i / 96) * TAU, i % 4 ? 7.7 : i % 24 ? 6.6 : 5.2, 8.1, i % 4 ? 0.02 : i % 24 ? 0.05 : 0.13, i % 24 ? '#4a3540' : DARKBRASS);
    for (const rr of [2.4, 5, 8.2]) for (let i = 0; i < 72; i++) { const a0 = (i / 72) * TAU, a1 = ((i + 1) / 72) * TAU; b.paint('#7a4c44'); b.quad(q(rr, a0, 0.312), q(rr, a1, 0.312), q(rr + 0.05, a1, 0.312), q(rr + 0.05, a0, 0.312), [0, 1, 0]); }
    // The hour everyone chose: a ruby where the shadow falls when the sun is held.
    const hs = ((HELD + 12) / 24) * TAU; b.paint('#ff3b4a'); const hp = q(7.2, hs, 0.3); b.turn(hp[0], hp[1], hp[2], [[0.26, 0], [0.2, 0.1], [0, 0.14]], 10); b.paint(BRASS); b.turn(hp[0], hp[1], hp[2], [[0.38, 0], [0.36, 0.06], [0.27, 0.06]], 14);
    // Gnomon: a pierced brass blade on a jewel setting, thin enough to throw a line.
    b.turn(cx, y + 0.28, cz, [[0.95, 0], [0.9, 0.22], [0.55, 0.3], [0.42, 0.75], [0.6, 0.85], [0.3, 1.0], [0.16, 1.7], [0.2, 1.8], [0.11, 2.0], [0.09, 3.7], [0.2, 3.85], [0.2, 4.05], [0.06, 4.2], [0.02, 5.4], [0, 5.5]], 14, (i) => (i % 5 === 1 ? '#ff3b4a' : i % 2 ? BRASS : DARKBRASS)); s.turn(cx, y, cz, [[0.8, 0], [0.5, 2.4]], 8);
    for (let i = 0; i < 5; i++) { const a = hs + Math.PI + (i - 2) * 0.42, p = q(10.6, a, 0); b.paint('#d08a68'); b.box(p[0], p[1] + 0.25, p[2], 1.9, 0.5, 0.55, -a); b.paint(IVORY); b.box(p[0], p[1] + 0.53, p[2], 2.05, 0.1, 0.7, -a); s.box(p[0], p[1] + 0.28, p[2], 2, 0.58, 0.65, -a); } }
  await ctx.breathe();
  // ------------------------------------------------ beds: rings round three jewels, all the way out until the rings of the next one
  const blooms: { p: Vector3; hour: number; s: number; c: Color }[] = [], spots: Record<'round' | 'tier' | 'spire', Spot[]> = { round: [], tier: [], spire: [] };
  const okBed = (x: number, z: number, i: number, m: number) => inside(x, z) && wayD(x, z) > 0.75 + m && topD(x, z) > 0.8 + m && plate(x, z) === i;
  for (const [i, pl] of PLATES.entries()) {
    for (let k = 0, r0 = pl.clear + 0.6; r0 < 62; k++) {
      const kind = i === 1 && k === 0 ? 'flower' : k % 3 === 0 ? 'flower' : k % 3 === 1 ? 'hedge' : 'trees', wd = i === 1 && k === 0 ? 3.4 : kind === 'flower' ? 2.4 : kind === 'hedge' ? 1.1 : 3, r1 = r0 + wd, rm = (r0 + r1) / 2, n = Math.round((TAU * rm) / (hi ? 1.5 : 2.3));
      const q = (rr: number, a: number, up: number): P3 => { const x = pl.c[0] + Math.sin(a) * rr, z = pl.c[1] - Math.cos(a) * rr; return [x, G(x, z) + up, z]; };
      const good: boolean[] = []; for (let j = 0; j < n; j++) { const a = ((j + 0.5) / n) * TAU, gap = kind === 'hedge' && mod(j + 2, Math.max(8, Math.round(n / 12))) < 2; good.push(!gap && [r0, rm, r1].every((rr) => { const p = q(rr, a, 0); return okBed(p[0], p[2], i, 0); })); }
      for (let j = 0; j < n; j++) if (good[j] && !(good[(j + 1) % n] || good[(j + n - 1) % n])) good[j] = false;
      for (let j = 0; j < n; j++) {
        if (!good[j]) continue; const a0 = (j / n) * TAU, a1 = ((j + 1) / n) * TAU;
        const wob = (a: number) => (kind === 'hedge' ? 0.07 * Math.sin(a * n * 1.9) : 0);
        const prof: [number, number, string][] = kind === 'hedge' ? [[r0, -0.2, '#5b8a72'], [r0 - 0.05, 0.85, '#6a9c80'], [r0 + 0.2, 1.12, '#8dbb95'], [r1 - 0.2, 1.12, '#6a9c80'], [r1 + 0.05, 0.85, '#5b8a72'], [r1, -0.2, '#5b8a72']] : [[r0, -0.2, IVORY], [r0, 0.34, IVORY], [r0 + 0.26, 0.34, '#d9a988'], [r0 + 0.26, 0.22, kind === 'trees' ? '#7d8f62' : '#74483f'], [r1 - 0.26, 0.22, '#d9a988'], [r1 - 0.26, 0.34, IVORY], [r1, 0.34, IVORY], [r1, -0.2, IVORY]];
        for (let m = 0; m < prof.length - 1; m++) { const [ra, ya, c] = prof[m], [rb, yb] = prof[m + 1], A = q(ra, a0, ya + wob(a0 + m)), B = q(ra, a1, ya + wob(a1 + m)), C = q(rb, a1, yb + wob(a1 + m)), D = q(rb, a0, yb + wob(a0 + m)); b.paint(c, kind === 'hedge' ? 0.84 + 0.3 * r() : 0.95 + 0.08 * r()); b.quad(A, B, C, D); }
        const e = prof.map(([rr, yy]) => [rr, yy] as const); for (const [side, a] of [[good[(j + n - 1) % n], a0], [good[(j + 1) % n], a1]] as const) if (!side) { const o = q(rm, a, -0.2); b.paint(kind === 'hedge' ? '#47705d' : '#e0d2b8'); for (let m = 0; m < e.length - 1; m++) { const A = q(e[m][0], a, e[m][1]), B = q(e[m + 1][0], a, e[m + 1][1]); b.tri(o, B, A); b.tri(o, A, B); s.tri(o, A, B); } }
        const top = kind === 'hedge' ? 1.12 : 0.26; s.quad(q(r0, a0, -0.2), q(r0, a1, -0.2), q(r0, a1, top), q(r0, a0, top)); s.quad(q(r0, a0, top), q(r0, a1, top), q(r1, a1, top), q(r1, a0, top)); s.quad(q(r1, a0, top), q(r1, a1, top), q(r1, a1, -0.2), q(r1, a0, -0.2));
        if (kind === 'flower' || (kind === 'trees' && j % 3 === 0)) { const near = i === 1 && k === 0, cnt = near ? (hi ? 7 : 3) : kind === 'trees' ? 2 : hi ? 4 : 2; for (let f = 0; f < cnt; f++) { const a = lerp(a0, a1, r()), rr = lerp(r0 + 0.5, r1 - 0.5, r()), p = q(rr, a, 0.2), hr = hourAt(pl.c, p[0], p[2]); bloomAt(mod(hr + r.range(-0.5, 0.5), 24), tmp); blooms.push({ p: new Vector3(...p), hour: hr, s: r.range(0.85, 1.35) * (near ? 1.15 : 1), c: tmp.clone().lerp(t2.set('#ffffff'), 0.1 * r()) }); } }
        if (kind === 'trees' && j % (hi ? 4 : 5) === 1) { const a = (a0 + a1) / 2, p = q(rm, a, 0.2); if (Math.hypot(p[0] - TREE[0], p[2] - TREE[1]) > 19 && okBed(p[0], p[2], i, 0.9)) { const st = i === 0 ? 'tier' : 'round'; spots[st].push({ p: new Vector3(...p), ry: r() * 6.28, s: r.range(0.82, 1.16), shift: r.range(-0.35, 0.3), fall: r() }); } }
      } r0 = r1 + (kind === 'hedge' ? 1.9 : 2.1); await ctx.breathe();
    }
  }
  // Flames of trees in pairs down the long walk.
  for (let z = -56; z > -232; z -= hi ? 12.5 : 25) for (const e of [-1, 1]) { const t = z > -140 ? -30 : z > -186 ? lerp(-30, -27, (-140 - z) / 46) : lerp(-27, -22, (-186 - z) / 54), x = t + e * 4.4; if (WAYS.slice(1).some((v) => segD(x, z, v.pts[0], v.pts[1]) < v.half + 1.4) || topD(x, z) < 1.2) continue; spots.spire.push({ p: new Vector3(x, G(x, z), z), ry: r() * 6, s: r.range(0.86, 1.1), shift: r.range(-0.3, 0.25), fall: r() }); b.turn(x, G(x, z) - 0.1, z, [[1.05, 0], [1.05, 0.34], [0.8, 0.36], [0.8, 0.24], [0, 0.26]], 12, (i) => (i < 2 ? IVORY : '#74483f')); }
  // ------------------------------------------------ dry channels: sand where the water went, running from jewel to jewel
  const channel = (pts: P2[]) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, q = (x: number, z: number, o: number, up: number): P3 => { const X = x + nx * o, Z = z + nz * o; return [X, G(X, Z) + up, Z]; }; b.paint(i % 2 ? '#e8bd84' : '#e2b27a'); b.quad(q(ax, az, -0.75, 0.115), q(ax, az, 0.75, 0.115), q(bx, bz, 0.75, 0.115), q(bx, bz, -0.75, 0.115), [0, 1, 0]); for (const e of [-1, 1]) { b.paint(i % 2 ? '#d0906e' : '#bf7a5c'); b.quad(q(ax, az, e * 0.75, 0.24), q(ax, az, e * 1.05, 0.24), q(bx, bz, e * 1.05, 0.24), q(bx, bz, e * 0.75, 0.24), [0, 1, 0]); b.quad(q(ax, az, e * 1.05, 0.24), q(ax, az, e * 1.05, -0.2), q(bx, bz, e * 1.05, -0.2), q(bx, bz, e * 1.05, 0.24)); b.quad(q(ax, az, e * 0.75, 0.24), q(ax, az, e * 0.75, 0), q(bx, bz, e * 0.75, 0), q(bx, bz, e * 0.75, 0.24)); } } };
  for (const [c, rr, from, to] of [[SUN, 12.05, 0.35, 2.75], [SUN, 12.05, 3.45, 6.0], [TREE, 10.7, 1.75, 2.9], [TREE, 10.7, 3.4, 5.9]] as [P2, number, number, number][]) { const pts: P2[] = [], n = 22; for (let i = 0; i <= n; i++) { const a = lerp(from, to, i / n), x = c[0] + Math.sin(a) * rr, z = c[1] - Math.cos(a) * rr; if (wayD(x, z) < 1.2) continue; pts.push([x, z]); } for (let i = 0; i < pts.length - 1; i++) if (Math.hypot(pts[i][0] - pts[i + 1][0], pts[i][1] - pts[i + 1][1]) < 3) channel([pts[i], pts[i + 1]]); }
  // ------------------------------------------------ topiary: an escapement in clipped green
  const hedge = (g: BufferGeometry, x: number, y: number, z: number, ry: number, rx = 0) => { const m = at(g, 0, 0, 0, ry, 1, rx).toNonIndexed(), P = m.getAttribute('position'), N = m.getAttribute('normal'); for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), v = Math.floor(i / 3), j1 = Math.sin(v * 127.1 + x) * 0.22, j2 = Math.sin(v * 311.7 + z) * 0.22, k = 0.86 + 0.3 * fbm2(px * 2.2 + pz, py * 2.2 - pz, 2, 7) + 0.24 * Math.max(0, N.getY(i)) + j1 * 0.5; b.paint('#72a886', k); b.vert([px + x, py + y, pz + z], [N.getX(i) + j1, N.getY(i) + j2, N.getZ(i) - j1]); } m.dispose(); if (m !== g) g.dispose(); };
  for (const t of TOPIARY) {
    const y = G(t.x, t.z), ry = t.x < -30 ? Math.PI / 2 + 0.5 : Math.PI / 2 - 0.5; b.turn(t.x, y - 0.1, t.z, [[t.r + 0.25, 0], [t.r + 0.25, 0.4], [t.r, 0.5], [t.r - 0.3, 0.5], [t.r - 0.3, 0.42], [0, 0.45]], 24, (i) => (i < 3 ? IVORY : '#74483f')); s.turn(t.x, y - 0.1, t.z, [[t.r + 0.25, 0], [t.r + 0.25, 1.6], [0, 1.7]], 12);
    if (t.kind === 'wheel') { hedge(gear(3, 15, 1, { spokes: 5, rim: 0.7, hub: 0.7 }), t.x, y + 3.5, t.z, ry); hedge(new CylinderGeometry(0.5, 0.8, 1.4, 10), t.x, y + 0.6, t.z, 0); }
    else if (t.kind === 'balance') { hedge(new TorusGeometry(2.1, 0.42, 7, 26), t.x, y + 3, t.z, ry); hedge(new CylinderGeometry(0.3, 0.3, 4.2, 8), t.x, y + 3, t.z, 0); hedge(new SphereGeometry(0.75, 10, 7), t.x, y + 3, t.z, 0); hedge(new CylinderGeometry(0.4, 0.75, 1, 10), t.x, y + 0.6, t.z, 0); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; hedge(new SphereGeometry(0.42, 7, 5), t.x + Math.cos(a) * 2.6 * Math.cos(ry), y + 3 + Math.sin(a) * 2.6, t.z - Math.cos(a) * 2.6 * Math.sin(ry), 0); } }
    else if (t.kind === 'fork') { hedge(new CylinderGeometry(0.45, 0.8, 3.4, 10), t.x, y + 1.9, t.z, 0); const T = new TorusGeometry(1.7, 0.5, 7, 16, Math.PI); hedge(T, t.x, y + 5.2, t.z, ry, Math.PI); for (const e of [-1, 1]) hedge(new CylinderGeometry(0.75, 0.42, 1, 6), t.x + Math.cos(ry) * 1.7 * e, y + 5.6, t.z - Math.sin(ry) * 1.7 * e, 0.4); hedge(new SphereGeometry(0.8, 9, 7), t.x, y + 3.5, t.z, 0); }
    else { let yy = y + 0.45; for (const [rr, hh] of [[1.75, 1], [1.35, 0.95], [1, 0.9], [0.7, 0.85]]) { hedge(new CylinderGeometry(rr * 0.92, rr, hh * 0.72, 14), t.x, yy + hh * 0.36, t.z, 0); hedge(new CylinderGeometry(rr * 0.5, rr * 0.55, hh * 0.4, 9), t.x, yy + hh * 0.85, t.z, 0); yy += hh; } hedge(new SphereGeometry(0.62, 10, 8), t.x, yy + 0.35, t.z, 0); }
  } await ctx.breathe();
  // ------------------------------------------------ the low wall along the edge, broken where there is something to see
  for (let i = 0; i < RIM.length - 1; i++) { const [ax, az] = RIM[i], [bx, bz] = RIM[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.round((L - 5) / 2.4), dx = (bx - ax) / L, dz = (bz - az) / L, ry = -Math.atan2(dz, dx); for (let k = 0; k < n; k++) { const t = 2.5 + ((k + 0.5) / n) * (L - 5), x = ax + dx * t, z = az + dz * t, y = G(x, z), l = (L - 5) / n; if (y < -1.5) continue; b.paint(k % 2 ? '#cf8a6a' : '#c27a5c'); b.box(x, y + 0.25, z, l * 0.99, 1.1, 0.5, ry); b.paint(IVORY); b.box(x, y + 0.86, z, l, 0.14, 0.72, ry); s.box(x, y + 0.4, z, l, 1.1, 0.7, ry); if (k === 0 || k === n - 1) { b.paint('#d98f6c'); b.box(x, y + 0.6, z, 0.95, 1.8, 0.95, ry); b.turn(x, y + 1.5, z, [[0.62, 0], [0.62, 0.14], [0.25, 0.22], [0.42, 0.55], [0.42, 0.7], [0.1, 1], [0, 1.3]], 10, (m) => (m < 2 ? IVORY : BRASS)); } } }
  const stone = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true })); stone.castShadow = stone.receiveShadow = true; stone.name = 'garden'; ctx.add(stone); await ctx.breathe();
  const sg = ctx.track(s.geometry()); ctx.physics.addGeometry(sg, undefined, { tag: 'stone' }); await ctx.breathe();
  w.bars.add([BAR[0], G(...BAR) + 0.12, BAR[1]], { r: 4.3 });

  // ------------------------------------------------ trees, flowers
  const woods: ReturnType<typeof grove>[] = []; let nearWas: boolean | null = null; const rich = hi ? 1 : 0.38, looks: Record<keyof typeof spots, [string, string, string]> = { round: ['#ffc2bb', '#6f9f73', '#e0a050'], tier: ['#fff0dd', '#5f9a8a', '#c9b060'], spire: ['#f0a3a0', '#4f8570', '#d08a48'] };
  for (const [j, k] of (['round', 'tier', 'spire'] as const).entries()) if (spots[k].length) { const gm = grove(H, treeGeo(k, 31 + j, rich), spots[k], looks[k]); woods.push(gm); ctx.add(gm); const post = ctx.track(new CylinderGeometry(0.28, 0.34, 3, 6)), M = new Matrix4(); solidBetween(ctx, H, spots[k].map((o) => ctx.physics.addGeometry(post, M.makeTranslation(o.p.x, o.p.y + 1.4, o.p.z), { tag: 'wood' })), 9, 21.6); await ctx.breathe(); }
  const bed = flowers(H, flowerGeo(), blooms); ctx.add(bed); await ctx.breathe();

  // ------------------------------------------------ the Day Tree, and the pin that keeps it
  const by = G(...TREE), big = bigTree(hi ? 1 : 0.45), base = new Vector3(TREE[0], by, TREE[1]); await ctx.breathe();
  const tree = grove(H, big.geo, [{ p: base, ry: 0, s: 1, fall: 0.62 }], ['#ffb9b0', '#5f9468', '#d99a48'], GROUP.tree, 8.4); tree.name = 'day tree'; woods.push(tree); ctx.add(tree);
  ctx.track(big.solid); const FROM = 12.6, TO = 21.7; solidBetween(ctx, H, [ctx.physics.addGeometry(big.solid, new Matrix4().makeTranslation(base.x, base.y, base.z), { tag: 'wood' })], FROM, TO, GROUP.tree);
  const kept = ctx.save.get<number | null>('treePin', null); if (kept !== null) H.pins[GROUP.tree] = kept;
  const pin = new Group(), px = TREE[0] + 6.9, pz = TREE[1] + 3.6; pin.position.set(px, by, pz); ctx.add(pin); const yaw = Math.atan2(TREE[0] - px, TREE[1] - pz);
  const stand = new Mesh(merge([paint(at(new CylinderGeometry(0.42, 0.6, 0.3, 14), 0, 0.2, 0), IVORY), paint(at(new CylinderGeometry(0.13, 0.2, 0.95, 10), 0, 0.75, 0), BRASS), paint(at(new TorusGeometry(0.24, 0.07, 7, 16), 0, 1.35, 0), DARKBRASS)]), brassMat()); stand.rotation.y = yaw; stand.castShadow = true; pin.add(stand); ctx.physics.add(stand, { tag: 'metal' });
  const spike = new Mesh(merge([at(new CylinderGeometry(0.1, 0.015, 2.6, 12), 0, 0, 0.7, 0, 1, -Math.PI / 2), at(new SphereGeometry(0.2, 12, 9), 0, 0, -0.62), at(new TorusGeometry(0.3, 0.06, 7, 20), 0, 0, -1.05, Math.PI / 2)]), blueMat()); spike.position.set(px, by + 1.35, pz); spike.rotation.y = yaw; spike.castShadow = true; spike.userData.noCollide = true; ctx.add(spike); const ruby = new Mesh(new SphereGeometry(0.1, 10, 8), glow('#ff3b4a', 1.4)); ruby.position.set(0, 0.24, -0.62); ruby.userData.noCollide = true; spike.add(ruby);
  const dx = Math.sin(yaw), dz = Math.cos(yaw), alive = () => { const h = H.of(GROUP.tree); return h > FROM && h < TO; }; let inn = kept !== null ? 1 : 0;
  ctx.interact({ at: [px, by + 1.35, pz], radius: 2.8, label: () => (H.pins[GROUP.tree] === null ? 'Pin the tree to this hour' : 'Draw the pin'), use() {
    if (H.pins[GROUP.tree] === null) { H.pins[GROUP.tree] = H.h; ctx.save.set('treePin', H.h); ctx.hud.note(alive() ? 'The pin goes in. This tree will keep its hour, whatever the rest do.' : 'The pin goes in. The tree will keep this hour, such as it is.', 6); ctx.audio.hit?.(); }
    else { H.pins[GROUP.tree] = null; ctx.save.set('treePin', null); ctx.hud.note('The pin comes out. The tree goes to find the others.', 5); } } });
  // Sitting in the crown. At night there should be no crown to sit in.
  const seat = new Vector3(TREE[0] + Math.cos(BIG.view) * 6, by + BIG.deck + 0.05, TREE[1] + Math.sin(BIG.view) * 6), look = new Vector3(-170, 86, -588); let sitting = false; const spot = seat.clone().setY(seat.y + 1);
  const rise = () => { sitting = false; ctx.player.frozen = false; };
  ctx.interact({ at: spot, radius: 3, label: () => (sitting ? 'Get up' : 'Sit in the crown'), enabled: alive, use() {
    if (sitting) { rise(); return; } sitting = true; const p = ctx.player; p.position.copy(seat); p.velocity.set(0, 0, 0); p.lookAt(look); p.frozen = true; spot.copy(seat); spot.addScaledVector(new Vector3(Math.cos(BIG.view), 0, Math.sin(BIG.view)), 1.4); spot.y += 1.5;
    if (H.h > 20.4 || H.h < 4.6) { if (!ctx.secret('tree', 'A tree that should have fallen')) ctx.hud.note('Leaves above you, stars above those.', 5); } else ctx.hud.note('By night this tree is on the ground. It has never seen what you could see from here.', 7); } });
  const deckLook = (): P3 => { const a = BIG.view - 0.55; return [TREE[0] + Math.cos(a) * 5.3, by + BIG.deck + 0.1, TREE[1] + Math.sin(a) * 5.3]; }; void BIG_END;
  const g = (x: number, z: number): P3 => [x, G(x, z) + 0.1, z];
  return {
    update(dt) {
      const away = Math.hypot(ctx.camera.position.x + 48, ctx.camera.position.z + 135), nigh = away < (hi ? 105 : 72); bed.visible = away < (hi ? 170 : 110); if (nigh !== nearWas) { nearWas = nigh; for (const m of woods) m.userData.lod(nigh); stone.castShadow = nigh; }
      const want = H.pins[GROUP.tree] === null ? 0 : 1; if (inn !== want) inn += Math.sign(want - inn) * Math.min(Math.abs(want - inn), dt * 2.2); const k = inn * inn * 1.75; spike.position.x = px + dx * k; spike.position.z = pz + dz * k; if (sitting && (!alive() || ctx.player.aboard || ctx.player.position.distanceTo(seat) > 2)) rise(); },
    tour: [
      { name: 'long garden', at: g(-30, -64), look: [-34, 5, -180], via: 'jump' }, { name: 'flower clock', at: g(-39.6, -128), look: [-62, 12, -160], path: [g(-30, -80), g(-30, -128)] },
      { name: 'day tree', at: g(-45, -175), look: [-62, 15, -175], path: [g(-30, -128), g(-28.5, -160), g(-27.8, -175)] }, { name: 'crown', at: deckLook(), look: [-170, 80, -588], via: 'jump' },
    ],
  };
}
