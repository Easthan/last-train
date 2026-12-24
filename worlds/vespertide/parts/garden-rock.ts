/** Grown stone: chimneys, limbs, terraces, and the great hollow one. Everything carries aV (ember, firelight, staining). */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Matrix4, Vector3 } from 'three';
import { clamp, fbm3, lerp, mergeGeometries, noise2, noise3, rng, smooth } from '../../../src/core';

export type V = [number, number, number];
const TAU = Math.PI * 2;
/** Grow a grid of points into a mesh. wrap joins the last column to the first. */
export class Grid {
  P: number[] = []; C: number[] = []; A: number[] = []; I: number[] = [];
  vert(x: number, y: number, z: number, c: Color, heat = 0, lit = 0, crust = 1) { this.P.push(x, y, z); this.C.push(c.r, c.g, c.b); this.A.push(heat, lit, crust); return this.P.length / 3 - 1; }
  quad(a: number, b: number, c: number, d: number) { this.I.push(a, b, c, a, c, d); }
  done(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 3)); g.setAttribute('aV', new BufferAttribute(new Float32Array(this.A), 3)); g.setIndex(this.I); g.computeVertexNormals(); return g; }
}
/** Give a painted geometry the vent material's attributes. */
export function vented(g: BufferGeometry, heat = 0, lit = 0, crust = 0.3): BufferGeometry {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aV'].includes(k)) g.deleteAttribute(k); const n = g.getAttribute('position').count;
  if (!g.getAttribute('aV')) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([heat, lit, crust], i * 3); g.setAttribute('aV', new BufferAttribute(a, 3)); } if (!g.index) g.setIndex([...Array(n).keys()]); return g;
}
export const fuse = (l: BufferGeometry[]) => { const r = mergeGeometries(l)!; l.forEach((g) => g.dispose()); r.computeBoundingSphere(); return r; };
const hex = (s: string) => new Color(s), DARK = hex('#4a3a42'), BONE = hex('#dcc9a4'), OCHRE = hex('#d3973c'), RUST = hex('#b4512c'), SULPH = hex('#e0c452'), SOOT = hex('#2b2228');
export const CORAL = hex('#ead2c0'), PINK = hex('#e2a58f');

export interface TrunkOpts { at: V; h: number; r: number; seed: number; segs: number; bend?: number; dir?: number; heat?: number; tone?: number; shelves?: number }
/** One chimney. Accretes in shelves, flutes, leans, and ends in a broken, burning lip. */
export function trunk(o: TrunkOpts): { geo: BufferGeometry; top: Vector3; mouth: number; centre(t: number): Vector3; radius(t: number): number } {
  const { h: H, r: R, seed, segs } = o, G = new Grid(), rnd = rng('trunk' + seed), dir = o.dir ?? rnd() * TAU, bend = (o.bend ?? 0.1) * H, sp = clamp(H / rnd.range(7, 10), 1.6, 6.5), amp = (o.shelves ?? 1) * clamp(R * 0.26, 0.16, 1.5), k = rnd.int(5, 9), tw = rnd.range(-1.2, 1.2) / Math.max(H, 8), tone = o.tone ?? rnd(), wob = R * 0.55;
  const centre = (t: number) => new Vector3(o.at[0] + Math.cos(dir) * bend * t * t + wob * noise2(t * 3.1, seed) * t, o.at[1] + t * H, o.at[2] + Math.sin(dir) * bend * t * t + wob * noise2(t * 2.7, seed + 9) * t);
  const radius = (t: number) => R * (lerp(1, 0.44, Math.pow(t, 0.85)) + 0.95 * Math.exp(-t * H / (R * 0.75)) + 0.1 * Math.sin(t * 9 + seed) * (1 - t));
  // Rows bunch up under each shelf, so the undercuts stay sharp.
  const per = segs > 20 ? [0, 0.5, 0.95] : segs > 8 ? [0, 0.6, 0.96] : [0, 0.95], ys: number[] = [-0.12 * Math.min(1, 6 / H)], n = Math.round(H / sp); for (let i = 0; i < n; i++) for (const f of per) ys.push((i + f) / n); ys.push(1); if (H > 12 && segs > 20) ys.splice(1, 0, -0.01);
  const c = new Color(), rows: number[][] = [], put = (y: number, rad: (a: number) => number, dy: (a: number) => number, heat: number, soot: number, lit = 0) => {
    const q = centre(Math.max(0, y)), row: number[] = [], ring = Math.floor(y * n + 1e-6), f = clamp(y * n - ring); q.y = o.at[1] + y * H;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU, ca = Math.cos(a), sa = Math.sin(a), rr = rad(a), v = noise3(ca * 1.6 + seed, y * H * 0.14, sa * 1.6, seed + 3), v2 = noise3(ca * 3 + seed, y * H * 0.35, sa * 3, seed + 5);
      c.copy(DARK).lerp(tone < 0.5 ? RUST : OCHRE, clamp(0.45 + v * 1.1)); c.lerp(BONE, clamp(0.12 + v2 * 0.9 + 0.65 * Math.pow(f, 3) * (1 - soot))); c.lerp(SULPH, clamp((v - 0.12) * 1.5) * 0.65); c.lerp(SOOT, soot * 0.8);
      row.push(G.vert(q.x + ca * rr, q.y + dy(a), q.z + sa * rr, c, heat * (0.35 + 0.65 * smooth(-0.3, 0.5, v)), lit, 1));
    } rows.push(row);
  };
  const body = (y: number) => (a: number) => { const ring = Math.floor(y * n + 1e-6), f = clamp(y * n - ring), m = clamp(0.35 + 1.2 * noise3(Math.cos(a) * 1.3, ring * 3.7, Math.sin(a) * 1.3, seed)); const fl = Math.abs(Math.sin(k * 0.5 * a + tw * y * H * 3 + noise2(a, y * 4) * 0)) ; return Math.max(0.12, radius(Math.max(0, y)) * (0.86 + 0.22 * fl * (1 - 0.6 * y) + 0.24 * fbm3(Math.cos(a) * 1.4, y * H * 0.12, Math.sin(a) * 1.4, 3, seed)) + amp * Math.pow(f, 2.4) * m * (1 - 0.4 * y)); };
  const tilt = (y: number) => (a: number) => (y <= 0.001 || y > 0.999 ? 0 : sp * 0.36 * noise3(Math.cos(a), y * n * 0.6, Math.sin(a), seed + 8)), heat = o.heat ?? 0.5;
  for (const y of ys) put(y, body(y), tilt(y), heat * (0.3 + 0.9 * smooth(0.55, 1, y) + 0.4 * smooth(0.25, 0, y)), smooth(0.8, 1, y) * 0.8);
  const crown = (a: number) => R * (segs > 12 ? 1 : 0.5) * (0.5 * noise3(Math.cos(a) * 2.2, 1, Math.sin(a) * 2.2, seed + 6) + 0.12 * Math.sin(a * 5)), rt = radius(1);
  put(1, (a) => rt * 1.02 + 0.1 * Math.sin(a * 5), (a) => R * 0.28 + crown(a), 1.05, 0.9); put(1, () => rt * 0.72, (a) => R * 0.2 + crown(a) * 0.8, 1.35, 1, 0.6); put(1, () => rt * 0.56, () => -R * 0.5, 2.1, 1); put(1, () => rt * 0.12, () => -R * 1.0, 2.6, 1);
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < segs; i++) { const e = (i + 1) % segs; G.quad(rows[j][i], rows[j + 1][i], rows[j + 1][e], rows[j][e]); }
  const top = centre(1); return { geo: G.done(), top, mouth: rt * 0.7, centre, radius };
}
/** A cheap solid stand-in for a trunk. */
export function trunkHull(t: { centre(t: number): Vector3; radius(t: number): number }): BufferGeometry {
  const G = new Grid(), c = new Color(), ts = [-0.05, 0.06, 0.2, 0.5, 1], S = 9; ts.forEach((u, j) => { const q = t.centre(Math.max(0, u)), r = t.radius(Math.max(0, u)) * 1.02; if (u < 0) q.y -= 1; for (let i = 0; i < S; i++) { const a = (i / S) * TAU; G.vert(q.x + Math.cos(a) * r, q.y, q.z + Math.sin(a) * r, c); if (j) { const e = (i + 1) % S, b = (j - 1) * S; G.quad(b + i, b + S + i, b + S + e, b + e); } } });
  const top = G.vert(t.centre(1).x, t.centre(1).y, t.centre(1).z, c), b = (ts.length - 1) * S; for (let i = 0; i < S; i++) G.I.push(b + i, top, b + ((i + 1) % S)); return G.done();
}
export interface LimbOpts { segs?: number; rows?: number; seed?: number; rough?: number; colour?(t: number, a: number, out: Color): void; heat?: number; lit?: number; crust?: number; flat?: number; knots?: number }
/** A grown limb along a curve: arches, bridges, roots, ribs. */
export function limb(pts: V[] | Vector3[], rad: (t: number) => number, o: LimbOpts = {}): BufferGeometry {
  const cv = new CatmullRomCurve3(pts.map((p) => (Array.isArray(p) ? new Vector3(...p) : p))), S = o.segs ?? 9, N = o.rows ?? 14, G = new Grid(), fr = cv.computeFrenetFrames(N, false), c = new Color(), sd = o.seed ?? 1, rough = o.rough ?? 0.28, p = new Vector3();
  for (let j = 0; j <= N; j++) { const t = j / N; cv.getPointAt(t, p); const kn = 1 + (o.knots ?? 0.12) * Math.pow(Math.abs(Math.sin(t * N * 0.8 + sd)), 3), R = rad(t) * kn;
    for (let i = 0; i < S; i++) { const a = (i / S) * TAU, x = Math.cos(a) * (o.flat ?? 1), y = Math.sin(a), n = noise3(x * 1.4 + sd, t * N * 0.35, y * 1.4, sd), r = R * (1 + rough * n), nx = fr.normals[j].x * x + fr.binormals[j].x * y, ny = fr.normals[j].y * x + fr.binormals[j].y * y, nz = fr.normals[j].z * x + fr.binormals[j].z * y; if (o.colour) o.colour(t, a, c); else c.copy(DARK).lerp(RUST, clamp(0.4 + n)).lerp(BONE, clamp(0.35 + 0.9 * ny * 0.6 + n * 0.5)); G.vert(p.x + nx * r, p.y + ny * r, p.z + nz * r, c, (o.heat ?? 0) * (0.5 + 0.5 * n), o.lit ?? 0, o.crust ?? 0.8); if (j) { const e = (i + 1) % S, b = (j - 1) * S; G.quad(b + i, b + e, b + S + e, b + S + i); } } }
  for (const [b, q, f] of [[0, 0, 1], [N * S, 1, 0]]) { cv.getPointAt(q, p); if (o.colour) o.colour(q, 0, c); const m = G.vert(p.x, p.y, p.z, c, 0, o.lit ?? 0, o.crust ?? 0.8); for (let i = 0; i < S; i++) { const e = (i + 1) % S; if (f) G.I.push(b + i, m, b + e); else G.I.push(b + e, m, b + i); } }
  return G.done();
}
/** Pale terraces, each a lipped, wandering disc, like the pools of a hot spring. You can walk up them. */
export function terraces(x: number, y: number, z: number, r0: number, r1: number, levels: number, step: number, seed: number, segs = 40, colour = CORAL): BufferGeometry {
  const G = new Grid(), c = new Color(), rows: number[][] = [], edge = (l: number, a: number) => lerp(r0, r1, l / Math.max(1, levels - 1)) * (1 + 0.13 * noise2(Math.cos(a) * 1.6 + l * 0.7 + seed, Math.sin(a) * 1.6) + 0.035 * Math.sin(a * 11 + l * 2));
  const ring = (l: number, dr: number, yy: number, m: number, heat = 0) => { const row: number[] = []; for (let i = 0; i < segs; i++) { const a = (i / segs) * TAU, e = Math.max(0, edge(l, a) + dr); c.copy(colour).lerp(PINK, clamp(0.3 + 0.9 * noise2(Math.cos(a) * 4 + l, Math.sin(a) * 4)) * 0.6).lerp(DARK, m); row.push(G.vert(x + Math.cos(a) * e, y + yy, z + Math.sin(a) * e, c, heat, 0, 0.35)); } rows.push(row); };
  for (let l = 0; l < levels; l++) { const t = (l + 1) * step; ring(l, 0.02, l === 0 ? -1 : t - step, 0.45); ring(l, 0.16, t - step * 0.35, 0.12); ring(l, 0.05, t + 0.035, 0); ring(l, -0.24, t + 0.03, 0); ring(l, -0.42, t - 0.02, 0.22); }
  const m = G.vert(x, y + levels * step, z, c.copy(colour)); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < segs; i++) { const e = (i + 1) % segs; G.quad(rows[j][i], rows[j + 1][i], rows[j + 1][e], rows[j][e]); } const L = rows[rows.length - 1]; for (let i = 0; i < segs; i++) G.I.push(L[i], m, L[(i + 1) % segs]); return G.done();
}

/** The Cathedral: a chimney 86 m high that burned out and left a nave. */
export const CATH = { x: 285, z: 300, h: 86, bays: 12, sill: 40, turns: 2 };
export function cathedral(y0: number, low: boolean) {
  const B = CATH.bays, bayW = TAU / B, door = Math.atan2(214 - CATH.z, 214 - CATH.x), cols = low ? 4 : 8, S = B * cols, H = CATH.h; // bay 0 is centred on the door that faces the bell
  const inner = (y: number) => (y < 12 ? lerp(17.2, 15.6, y / 12) : y < 42 ? lerp(15.6, 11.4, (y - 12) / 30) : y < 66 ? lerp(11.4, 7.4, (y - 42) / 24) : lerp(7.4, 4.6, (y - 66) / 20));
  const outer = (y: number, a: number) => { const n = Math.floor(y / 7.2), f = y / 7.2 - n; return inner(y) + 2.7 + 5 * Math.exp(-y / 5) + 1.1 * Math.abs(Math.cos((a - door) * B * 0.5 + Math.PI / 2)) * 1.5 + 1.7 * Math.pow(f, 2.6) * clamp(0.3 + 1.3 * noise3(Math.cos(a) * 1.8, n * 2.3, Math.sin(a) * 1.8, 77)) + 1.8 * fbm3(Math.cos(a) * 2.1, y * 0.09, Math.sin(a) * 2.1, 3, 78); };
  // Openings, as half-widths by height. Kind: door, high window, lancets.
  type Hole = { s: number; spring: number; top: number; w: number }; const D: Hole = { s: -4, spring: 5.2, top: 11, w: 3.1 }, L1: Hole = { s: 7, spring: 17, top: 23, w: 1.75 }, L2: Hole = { s: 29, spring: 35, top: 39.5, w: 1.25 }, L3: Hole = { s: 47, spring: 54, top: 59, w: 0.95 }, W: Hole = { s: CATH.sill, spring: 44.2, top: 49.5, w: 2.4 };
  const holes = (b: number): Hole[] => (b === 0 ? [D, W, { ...L3, s: 53 }] : b === 5 ? [D, L2, L3] : b === 1 || b === 11 ? [L1, L2, L3] : [L1, L2, L3]);
  const half = (h: Hole, y: number) => (y <= h.spring ? h.w * (1 + 0.1 * Math.sin((y - h.s) / (h.spring - h.s) * Math.PI)) : h.w * Math.max(0, 1 - Math.pow((y - h.spring) / (h.top - h.spring), 1.7)) * (1 + 0.05));
  const col = (b: number, i: number, y: number) => { // 0..cols across a bay → -1..1, with columns at the quarter points gliding to the edges of the openings
    const u = (i / cols) * 2 - 1, hw = bayW * inner(y) * 0.5; let e = 0.42; for (const h of holes(b)) { const wy = Math.max(0.0008, half(h, clamp(y, h.s, h.top)) / hw), near = y < h.s ? smooth(5, 0, h.s - y) : y > h.top ? smooth(5, 0, y - h.top) : 1; e = lerp(e, wy, near); } const a = Math.abs(u), s = Math.sign(u); return s * (a <= 0.5 ? (a / 0.5) * e : lerp(e, 1, (a - 0.5) / 0.5)); };
  const set = new Set<number>([-4, 0]); for (let y = 2; y <= H; y += low ? 5 : 2.4) set.add(+y.toFixed(1)); for (const h of [D, L1, L2, L3, W, { ...L3, s: 53 }]) { for (const y of [h.s, h.spring, h.top]) set.add(y); for (const f of [0.35, 0.65, 0.88]) set.add(+(lerp(h.spring, h.top, f)).toFixed(1)); } const ys = [...set].sort((a, b) => a - b).filter((y, i, l) => i === 0 || y - l[i - 1] > 0.25 || [40, 53, 47, 29, 7].includes(y));
  const out = new Grid(), inn = new Grid(), pane = { P: [] as number[], U: [] as number[], I: [] as number[] }, c = new Color(), O: number[][] = [], N: number[][] = [], ang = (b: number, i: number, y: number) => door + (b + col(b, i, y) * 0.5) * bayW;
  for (const y of ys) {
    const ro: number[] = [], ri: number[] = []; for (let k = 0; k < S; k++) {
      const b = Math.floor((k + cols / 2) / cols) % B, i = (k + cols / 2) % cols, a = ang(b, i, y), ca = Math.cos(a), sa = Math.sin(a), R = outer(Math.max(0, y), a), v = noise3(ca * 3, y * 0.09, sa * 3, 5), ringF = Math.pow((Math.max(0, y) / 7.2) % 1, 3);
      c.copy(DARK).lerp(RUST, clamp(0.4 + v * 1.2)).lerp(OCHRE, clamp(noise3(ca * 2, y * 0.05, sa * 2, 9) * 1.5)).lerp(BONE, clamp(0.12 + ringF * 0.75 + v * 0.5)).lerp(SOOT, smooth(60, 84, y) * 0.8); const crown = y >= H - 0.01 ? 2.6 * noise3(ca * 4, 0, sa * 4, 11) + 1.2 * Math.abs(Math.cos((a - door) * B * 0.5)) : 0;
      ro.push(out.vert(CATH.x + ca * R, y0 + y + crown, CATH.z + sa * R, c, 0.3 + 0.7 * smooth(45, 84, y), 0, 1));
      // Inside: a rib between every two bays, banded mineral between.
      const u = Math.abs(col(b, i, y)), rib = smooth(0.74, 1, u), r = inner(Math.max(0, y)) - rib * 1.15 + 0.35 * noise3(ca * 5, y * 0.2, sa * 5, 6), band = 0.5 + 0.5 * Math.sin(y * 1.1 + 3 * noise3(ca * 2, y * 0.1, sa * 2, 4));
      c.copy(RUST).lerp(OCHRE, band).lerp(CORAL, rib * 0.85).lerp(SULPH, clamp(noise3(ca * 3, y * 0.12, sa * 3, 13)) * 0.6).lerp(SOOT, smooth(50, 84, y) * 0.6);
      ri.push(inn.vert(CATH.x + ca * r, y0 + y, CATH.z + sa * r, c, 0.1 + 0.35 * smooth(5, 0, y) + 0.95 * smooth(48, 80, y), 0.16 + 0.34 * smooth(16, 0, y) + 0.3 * smooth(56, 80, y), 0.6));
    } O.push(ro); N.push(ri);
  }
  const inHole = (b: number, y: number) => holes(b).find((h) => y > h.s && y < h.top), q = new Vector3();
  const glassy = (h: Hole) => h !== D && h !== W;
  for (let j = 0; j < ys.length - 1; j++) for (let k = 0; k < S; k++) {
    const e = (k + 1) % S, b = Math.floor((k + cols / 2) / cols) % B, i = (k + cols / 2) % cols, mid = (ys[j] + ys[j + 1]) / 2, h = i >= cols / 4 && i < cols * 0.75 ? inHole(b, mid) : undefined;
    if (!h) { out.quad(O[j][k], O[j + 1][k], O[j + 1][e], O[j][e]); inn.quad(N[j][k], N[j][e], N[j + 1][e], N[j + 1][k]); continue; }
    // Reveals: join the outer face to the inner one round each opening. Own vertices, so the edge stays crisp.
    const jamb = (A: number[], Bq: number[], flip: boolean) => { const vs = [[O, A], [O, Bq], [N, Bq], [N, A]].map(([L, w]) => { const g = L === O ? out : inn, id = (L as number[][])[(w as number[])[0]][(w as number[])[1]] * 3; return inn.vert(g.P[id], g.P[id + 1], g.P[id + 2], c.copy(L === O && glassy(h) ? DARK : CORAL).lerp(RUST, 0.45), glassy(h) ? 0.35 : 0.1, glassy(h) ? 0.7 : 0.3, 0.6); }); if (flip) inn.quad(vs[3], vs[2], vs[1], vs[0]); else inn.quad(vs[0], vs[1], vs[2], vs[3]); };
    if (i === cols / 4) jamb([j, k], [j + 1, k], true); if (i === cols * 0.75 - 1) jamb([j, e], [j + 1, e], false); if (Math.abs(ys[j] - h.s) < 0.01) jamb([j, k], [j, e], false);
    if (glassy(h)) { const s = pane.P.length / 3; for (const [jj, kk] of [[j, k], [j, e], [j + 1, e], [j + 1, k]]) { const a = O[jj][kk] * 3, d = N[jj][kk] * 3; q.set(lerp(inn.P[d], out.P[a], 0.62), inn.P[d + 1], lerp(inn.P[d + 2], out.P[a + 2], 0.62)); pane.P.push(q.x, q.y, q.z); const bb = kk === e && i === cols - 1 ? b + 1 : b; pane.U.push(col(bb, kk === e ? i + 1 : i, ys[jj]) * bayW * inner(ys[jj]) * 0.5, ys[jj], b * 7 + (h.s > 25 ? 3 : 0)); } pane.I.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  }
  const last = ys.length - 1; for (let k = 0; k < S; k++) { const e = (k + 1) % S; out.quad(O[last][k], inn2out(k), inn2out(e), O[last][e]); } function inn2out(k: number) { const d = N[last][k] * 3; return out.vert(inn.P[d], inn.P[d + 1], inn.P[d + 2], SOOT, 1.6, 0, 0); }
  const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(new Float32Array(pane.P), 3)); pg.setAttribute('aUv', new BufferAttribute(new Float32Array(pane.U), 3)); pg.setIndex(pane.I); pg.computeVertexNormals();
  // The ledge: two easy turns up the wall to the high window.
  const led = new Grid(), a0 = door + bayW * 0.62, a1 = door + TAU * CATH.turns, M = low ? 72 : 150, prof = 6, hull = new Grid(), at = (t: number) => { const y = t < 0.965 ? lerp(-0.1, CATH.sill, t / 0.965) : CATH.sill; return { a: lerp(a0, a1 + 0.16, t), y }; };
  for (let j = 0; j <= M; j++) { const { a, y } = at(j / M), ca = Math.cos(a), sa = Math.sin(a), ro = inner(y) + 0.7, w = 3.1 + 0.35 * noise2(j * 0.22, 3), pts = [[ro, 0], [ro - w + 0.35, 0.02 + 0.03 * noise2(j * 0.9, 5)], [ro - w, 0.16], [ro - w - 0.12, -0.12], [ro - w * 0.62, -0.75 - 0.35 * Math.abs(Math.sin(j * 0.5))], [ro, -2.1]];
    pts.forEach(([r, dy], i) => { c.copy(CORAL).lerp(PINK, i === 2 ? 0.05 : 0.45).lerp(RUST, i > 3 ? 0.6 : 0); led.vert(CATH.x + ca * r, y0 + y + dy, CATH.z + sa * r, c, i > 3 ? 0.35 : 0, 0.3 + 0.12 * Math.sin(j), 0.35); if (j && i < prof - 1) { const b = (j - 1) * prof + i; led.quad(b, b + 1, b + prof + 1, b + prof); } });
    if (j % 3 === 0 || j === M) { [[ro, 0], [ro - w, 0], [ro - w, -0.5], [ro, -1.6]].forEach(([r, dy], i) => { hull.vert(CATH.x + ca * r, y0 + y + dy, CATH.z + sa * r, c); if (j && i < 3) { const b = hull.P.length / 3 - 1 - 4; hull.quad(b, b + 1, b + 5, b + 4); } }); } }
  return { out: out.done(), inn: inn.done(), pane: pg, ledge: led.done(), ledgeHull: hull.done(), door, inner, outer, ledgeAt: at };
}
export const mat = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
