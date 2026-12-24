/** The shipyard. Lofts hulls from a few lines, then rigs them. Local frame: waterline y = 0, bow toward -Z, centred. */
import type { BufferGeometry } from 'three';
import { clamp, lerp, noise2, noise3, rng, smooth, type WorldContext } from '../../src/core';
import { PAL, type P3 } from './layout';
import { add, Bag, dim, drive, flush, ink, lp, mix, mul, sub, unit, type Ink, type Steps } from './ship-bag';

export type Kind = 'smack' | 'packet' | 'barque' | 'dredger' | 'ketch';
export interface Mast { z: number; h: number; r: number; /** yards: height share of the mast, half width */ yards: [number, number][]; gaff?: [number, number]; rake?: number }
export interface Lines {
  L: number; B: number; D: number; /** height of the deck amidships */ F: number; /** how much the deck rises to the bow, the stern */ sb: number; ss: number;
  rake: number; srake: number; /** width of the transom, 0..1 */ tw: number; full: number; bw: number; iron: boolean;
  hull: string; band: string; bottom: string; strakes: number; stations: number;
  masts: Mast[]; sprit: number; houses: { z: number; l: number; w: number; h: number; c: string }[]; hatches: { z: number; l: number; w: number }[]; wheel: number;
}
const V = PAL;
export const LINES: Record<Kind, Lines> = {
  smack: { L: 16, B: 2.35, D: 1.9, F: 0.75, sb: 0.95, ss: 0.4, rake: 1.7, srake: 1.1, tw: 0.62, full: 0.75, bw: 0.62, iron: false, hull: V.hullA, band: V.bone, bottom: '#5d6d5c', strakes: 10, stations: 26, masts: [{ z: -2.2, h: 17, r: 0.17, yards: [], gaff: [6.6, 0.62] }], sprit: 4.2, houses: [{ z: 3.4, l: 2.6, w: 1.9, h: 1.25, c: V.timberPale }], hatches: [{ z: 0.4, l: 1.8, w: 1.5 }], wheel: 6 },
  ketch: { L: 24, B: 3.3, D: 2.6, F: 1.3, sb: 1.2, ss: 0.6, rake: 2.6, srake: 1.8, tw: 0.6, full: 0.7, bw: 1.08, iron: false, hull: '#3f5a55', band: V.gold, bottom: '#6b7a63', strakes: 13, stations: 34, masts: [{ z: -4, h: 21, r: 0.22, yards: [[0.8, 3.2]], gaff: [7.2, 0.6] }, { z: 6.6, h: 14.5, r: 0.17, yards: [], gaff: [4.6, 0.58] }], sprit: 5, houses: [{ z: 4, l: 2.4, w: 2.1, h: 1.3, c: V.timberPale }], hatches: [{ z: 0, l: 2, w: 1.8 }], wheel: 9.2 },
  packet: { L: 38, B: 3.7, D: 2.7, F: 1.75, sb: 1.6, ss: 0.8, rake: 2.4, srake: 2.6, tw: 0.5, full: 0.62, bw: 1.02, iron: true, hull: '#2c3a40', band: V.bone, bottom: V.rust, strakes: 12, stations: 40, masts: [{ z: -11, h: 21, r: 0.22, yards: [[0.62, 4.2], [0.82, 3]], rake: 0.07 }, { z: 11.5, h: 18, r: 0.19, yards: [], gaff: [5, 0.55], rake: 0.09 }], sprit: 4.5, houses: [{ z: -4.6, l: 5, w: 3.6, h: 2.3, c: V.bone }, { z: 6, l: 6.4, w: 3.6, h: 2.2, c: V.timberPale }], hatches: [{ z: -13.5, l: 2, w: 1.8 }], wheel: 15.4 },
  barque: { L: 52, B: 4.7, D: 4.2, F: 2.5, sb: 1.7, ss: 1.2, rake: 4.4, srake: 3.4, tw: 0.66, full: 0.8, bw: 1.08, iron: false, hull: '#39474a', band: V.hullC, bottom: '#6f8a78', strakes: 16, stations: 46, masts: [{ z: -14.5, h: 38, r: 0.38, yards: [[0.32, 8.4], [0.52, 7], [0.7, 5.6], [0.85, 4.2]] }, { z: 0.5, h: 42, r: 0.42, yards: [[0.3, 9], [0.5, 7.6], [0.68, 6], [0.84, 4.4]] }, { z: 14.5, h: 30, r: 0.3, yards: [], gaff: [8, 0.5] }], sprit: 9, houses: [{ z: -7, l: 5.4, w: 4, h: 2.3, c: V.timberPale }], hatches: [{ z: 5.6, l: 3.6, w: 2.6 }, { z: -19, l: 1.6, w: 1.6 }], wheel: 21 },
  dredger: { L: 34, B: 5.2, D: 2.6, F: 1.9, sb: 0.7, ss: 0.3, rake: 0.9, srake: 1.2, tw: 0.85, full: 0.32, bw: 0.95, iron: true, hull: '#5d5a50', band: V.gold, bottom: V.rust, strakes: 9, stations: 28, masts: [{ z: 13, h: 13, r: 0.18, yards: [[0.8, 1.6]] }], sprit: 0, houses: [{ z: 8, l: 7, w: 5.6, h: 2.6, c: V.hullB }], hatches: [], wheel: 0 },
};

// ---------------------------------------------------------------- the lines of a hull
export interface Loft { l: Lines; /** a point of the shell: u 0 bow..1 stern, v 0 keel..1 deck edge, on side s */ at(u: number, v: number, s: number): P3; u(z: number): number; /** half breadth and height of the deck at z */ half(z: number): number; deckY(z: number): number; z0: number; z1: number }
export function loft(l: Lines): Loft {
  const z0 = -l.L / 2, z1 = l.L / 2;
  const half = (u: number, v: number) => {
    const a = clamp(u / 0.42), b = clamp((1 - u) / 0.36), bow = Math.pow(Math.max(0, 1 - (1 - a) ** 2.2), l.full) ** (1 + 1.5 * (1 - v)), tw = l.tw * smooth(0.28, 0.98, v), st = tw + (1 - tw) * Math.pow(1 - (1 - b) ** 2, 0.7);
    const mid = Math.min(bow, st), n = lerp(1.35, l.iron ? 4.4 : 3.3, mid), sec = Math.pow(1 - Math.pow(1 - v, n), 0.92);
    return l.B * bow * st * sec * (1 - 0.07 * mid * smooth(0.72, 1, v)) + (1 - a) ** 2 * smooth(0.72, 1, v) * l.B * 0.12 * smooth(0, 0.05, u);
  };
  const dY = (u: number) => l.F + l.sb * Math.max(0, 1 - u / 0.55) ** 2 + l.ss * Math.max(0, (u - 0.55) / 0.45) ** 2;
  const kY = (u: number) => -l.D + l.D * 0.75 * Math.max(0, 1 - u / 0.13) ** 2.4 + l.D * 0.2 * Math.max(0, (u - 0.88) / 0.12) ** 2;
  const at = (u: number, v: number, s: number): P3 => { const a = z0 + l.rake * (1 - v) ** 1.6, b = z1 - l.srake * (1 - smooth(0.25, 1, v)); return [s * half(u, v), lerp(kY(u), dY(u), v), lerp(a, b, u)]; };
  const u = (z: number) => clamp((z - z0) / l.L);
  return { l, at, u, half: (z) => half(u(z), 1), deckY: (z) => dY(u(z)), z0, z1 };
}
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface HullOpts { /** true where the shell is broken away */ hole?: (p: P3) => boolean; /** gaps in the bulwark */ gaps?: { s: number; z0: number; z1: number }[]; deckHoles?: Rect[]; /** leave some seams of the deck open */ leaky?: boolean; inner?: { z0: number; z1: number }; /** bulwarks end here */ railTo?: number; noTransom?: boolean; noBulwark?: boolean; lines?: Lines; /** pour into these instead of new bags */ into?: { hull: Bag; cloth: Bag } }

const wood = (c: P3, i: number) => dim(c, 0.86 + 0.28 * (((i * 7919) % 13) / 13));
/** What the sea did to the paint: weed and barnacles, a black wet band, a line of salt, runs of grime below the rail. */
function skinInk(l: Lines, k: number): (p: P3) => P3 {
  const top = ink(l.hull), bot = ink(l.bottom), wet = ink('#1c2624'), salt = ink(V.foam), rust = ink(V.rust), band = ink(l.band), t = (k + 0.5) / l.strakes, j = 0.9 + 0.2 * (((k * 5 + 3) % 7) / 7);
  return (p) => {
    const n = noise3(p[0] * 0.9, p[1] * 1.7, p[2] * 0.5, 3), f = noise2(p[2] * 2.3, p[1] * 0.35, 8); let c = t > 1 - 1.6 / l.strakes ? band : top;
    c = mix(c, l.iron ? rust : ink(V.timberPale), clamp(0.12 + 0.5 * f + 0.25 * n) * 0.75);
    if (p[1] < 0.9) c = mix(c, salt, 0.55 * smooth(0.9, 0.35, p[1]) * clamp(0.5 + n)); if (p[1] < 0.4) c = mix(c, wet, smooth(0.4, 0.1, p[1]));
    if (p[1] < -0.2) c = mix(c, mix(bot, salt, clamp(n * 1.2 - 0.15) * 0.8), smooth(-0.2, -0.6, p[1])); return dim(c, j);
  };
}

/** Shell, keel, stem, rudder, deck and bulwarks. */
export function* buildHull(b: Bag, f: Loft, far: boolean, o: HullOpts = {}): Steps {
  const l = f.l, nu = far ? 14 : l.stations, ns = far ? 5 : l.strakes, lap = l.iron ? 0.025 : 0.045;
  const keep = o.hole ? (s: number, k: number) => (i: number) => { const a = f.at((i + 0.5) / nu, (k + 0.5) / ns, s); return !o.hole!(a); } : undefined;
  for (const s of [-1, 1]) for (let k = 0; k < ns; k++) {
    const c = far ? skinInk(l, Math.round(((k + 0.5) / ns) * l.strakes - 0.5)) : skinInk(l, k), kp = keep?.(s, k), q = (i: number, v: number, out: number): P3 => { const p = f.at(i / nu, v, s); p[0] += s * out; return p; };
    b.grid(nu, 1, (i, j) => q(i, (k + j) / ns, j || !k || far ? 0 : lap), c, s > 0, kp);
    if (!far && k) b.grid(nu, 1, (i, j) => q(i, k / ns, j ? lap : 0), (p) => dim(c(p), 0.35), s > 0, kp);
    if (o.inner && !far) b.grid(nu, 1, (i, j) => { const p = f.at(i / nu, (k + j) / ns, s); p[0] -= s * Math.min(0.2, Math.abs(p[0])); return p; }, (p) => dim(wood(ink(V.timber), k * 3 + Math.floor(p[2] / 5)), 0.8), s < 0, (i) => { const z = f.at(i / nu, 0.8, 1)[2]; return z > o.inner!.z0 - 1 && z < o.inner!.z1 + 1 && (!kp || kp(i)); }); yield;
  }
  // The stern, closed.
  if (!o.noTransom) b.grid(4, far ? 3 : 8, (i, j) => { const p = f.at(1, j / (far ? 3 : 8), 1); return [p[0] * (i / 2 - 1), p[1], p[2] + 0.12 * (1 - (i / 2 - 1) ** 2)]; }, skinInk(l, l.strakes - 3));
  // Keel, stem and sternpost.
  const kc = dim(ink(l.iron ? V.rust : V.timberDark), 0.9), kn = far ? 8 : 22, K: P3[] = []; for (let i = 8; i >= 0; i--) K.push(add(f.at(0, i / 8, 1), [0, i > 7 ? 0.25 : 0, -0.12])); for (let i = 1; i <= kn; i++) K.push(add(f.at(i / kn, 0, 1), [0, -0.14, 0]));
  b.grid(3, K.length - 1, (i, j) => { const p = K[j], w = l.B * 0.045 + 0.05, d = j < 9 ? 0.16 : 0.34; const q = [[-w, 0.25], [-w, -d], [w, -d], [w, 0.25]][i]; return j < 9 ? [q[0], p[1] - (j > 5 ? d * 0.5 : 0), p[2] - (q[1] < 0 ? d : -0.3)] : [q[0], p[1] + q[1], p[2]]; }, kc);
  const st = f.at(1, 0, 1), sz = st[2], sy = st[1];
  b.box(0, sy + l.D * 0.42, sz + l.srake * 0.12, l.B * 0.1, l.D * 1.05, 0.34, kc, { rx: 0.1 });
  // Rudder, with its straps.
  const rl = l.L * 0.045 + 0.35; b.box(0, sy + l.D * 0.4 - 0.1, sz + rl * 0.62 + 0.25, 0.14, l.D * 0.98, rl, skinInk(l, 1), { bev: far ? 0 : 0.05, top: 0.8, rx: 0.1 }); if (!far) for (const h of [0.15, 0.45, 0.72]) b.box(0, sy + l.D * h, sz + rl * 0.42, 0.2, 0.09, rl * 0.8, V.brass, { rx: 0.1 });
  // Wales: heavy timbers that run the length.
  if (!far) for (const s of [-1, 1]) for (const v of [0.74, 0.985]) { const W: P3[] = []; for (let i = 0; i <= 20; i++) W.push(add(f.at(i / 20, v, s), [s * 0.05, 0, 0])); if (o.hole) { let run: P3[] = []; for (const p of [...W, null]) if (p && !o.hole(p)) run.push(p); else { if (run.length > 1) b.tube(run, 0.1, 4, v > 0.9 ? l.band : V.timberDark); run = []; } } else b.tube(W, 0.05 + l.B * 0.014, 4, v > 0.9 ? l.band : V.timberDark); }
  // Barnacles and trailing weed, for whoever walks below.
  if (!far) { const r = rng(l.L * 31); for (let i = 0; i < l.L * 3.2; i++) { const s = r.sign(), p = f.at(r.range(0.06, 0.95), r.range(0.03, 0.42), s), h = r.range(0.05, 0.16), w = h * 0.9, q = add(p, [s * h, -h, 0]); for (let j = 0; j < 4; j++) { const a = j * 1.57, e = (j + 1) * 1.57; b.tri(add(p, [0, Math.cos(a) * w, Math.sin(a) * w]), add(p, [0, Math.cos(e) * w, Math.sin(e) * w]), q, s > 0 ? V.bone : V.foam); b.tri(add(p, [0, Math.cos(e) * w, Math.sin(e) * w]), add(p, [0, Math.cos(a) * w, Math.sin(a) * w]), q, V.bone); } }
    for (let i = 0; i < l.L * 0.8; i++) { const u = r.range(0.15, 0.95), p = f.at(u, 0, 1), h = r.range(0.6, 2.2); b.tube([p, add(p, [r.range(-0.2, 0.2), -h * 0.5, 0.1]), add(p, [r.range(-0.5, 0.5), -h, r.range(-0.3, 0.3)])], (k) => 0.05 * (1 - k) + 0.008, 3, '#3c5a3a'); } }
  yield; yield* buildDeck(b, f, far ? 1.6 : l.B > 3 ? 0.42 : 0.34, far ? 8 : Math.round(l.L / 2), o, true);
  yield; if (!o.noBulwark) bulwark(b, f, far, o);
}
/** Planks fore and aft, cut to the shape of the ship and round any hatch. */
export function* buildDeck(b: Bag, f: Loft, w: number, nz: number, o: HullOpts, pretty: boolean): Steps {
  const l = f.l, a = f.z0 + 0.35, e = f.z1 - 0.02, zs: number[] = []; for (let i = 0; i <= nz; i++) zs.push(lerp(a, e, i / nz)); const xs: number[] = []; const n = Math.ceil(l.B / w) + 1; for (let i = -n; i <= n; i++) xs.push(i * w - w / 2);
  for (const h of o.deckHoles ?? []) { zs.push(h.z0, h.z1); if (!pretty) xs.push(h.x0, h.x1); } zs.sort((p, q) => p - q); xs.sort((p, q) => p - q);
  const pale = ink(V.timberPale), dark = ink(V.timber), frost = ink(V.foam);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { if (!j) yield;
    const z0 = zs[j], z1 = zs[j + 1]; if (z1 - z0 < 0.01 || xs[i + 1] - xs[i] < 0.01) continue; const h0 = Math.max(0, f.half(z0) - 0.04), h1 = Math.max(0, f.half(z1) - 0.04), X = (x: number, h: number) => clamp(x, -h, h), x0 = xs[i], x1 = xs[i + 1];
    if (X(x0, h0) === X(x1, h0) && X(x0, h1) === X(x1, h1)) continue; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (o.deckHoles?.some((h) => cx > h.x0 - 0.05 && cx < h.x1 + 0.05 && cz > h.z0 && cz < h.z1)) continue;
    const open = o.leaky && pretty && (i * 31 + j * 17) % 23 === 0, y0 = f.deckY(z0), y1 = f.deckY(z1), g = pretty && w < 1 ? 0.02 : 0, cam = (x: number) => (1 - (x / l.B) ** 2) * 0.08;
    const c = pretty ? (() => { const q = wood(mix(pale, dark, 0.35 + 0.3 * noise2(i * 3.1, Math.floor(j / 4 + i * 0.37) * 1.7, 2)), i * 3 + Math.floor(j / 3 + i / 2)); return (p: P3): P3 => mix(q, frost, 0.5 * smooth(0.15, 0.6, noise2(p[0] * 0.4, p[2] * 0.3, 6)) + 0.25 * smooth(0.75, 1, Math.abs(p[0]) / (f.half(p[2]) + 0.01))); })() : V.timber;
    const A: P3 = [X(x0 + g, h0), 0, z0], B: P3 = [X(x1 - g, h0), 0, z0], C: P3 = [X(x1 - g, h1), 0, z1], D: P3 = [X(x0 + g, h1), 0, z1]; for (const p of [A, B]) p[1] = y0 + cam(p[0]); for (const p of [C, D]) p[1] = y1 + cam(p[0]);
    if (open) continue; b.quad(A, D, C, B, c); if (g) b.quad([X(x1 - g, h0), y0 - 0.015 + cam(x1), z0], [X(x1 - g, h1), y1 - 0.015 + cam(x1), z1], [X(x1 + g, h1), y1 - 0.015 + cam(x1), z1], [X(x1 + g, h0), y0 - 0.015 + cam(x1), z0], V.timberDark);
    if (o.leaky && pretty) { const lo = (p: P3): P3 => [p[0], p[1] - 0.12, p[2]]; b.quad(lo(A), lo(B), lo(C), lo(D), dim(wood(ink(V.timberPale), i * 3), 1.5)); }
  }
}
function bulwark(b: Bag, f: Loft, far: boolean, o: HullOpts) {
  const l = f.l, n = far ? 12 : 34, h = l.bw, a = f.z0, e = o.railTo ?? f.z1, inb = dim(ink(V.bone), 0.72), out = ink(l.hull);
  for (const s of [-1, 1]) {
    const P = (i: number, y: number, t: number): P3 => { const z = lerp(a, e, i / n); return [s * Math.max(0, f.half(z) * (1 + 0.02 * y) - t), f.deckY(z) + y, z]; }, gap = (i: number) => { const z = lerp(a, e, (i + 0.5) / n); return !o.gaps?.some((g) => g.s === s && z > g.z0 && z < g.z1); };
    b.grid(n, 1, (i, j) => P(i, j ? h : -0.02, 0), (p) => mix(out, ink(V.timberPale), clamp(noise2(p[2] * 1.7, 4, 3) * 0.6 + 0.1)), s > 0, gap); b.grid(n, 1, (i, j) => P(i, j ? h : 0, 0.13), inb, s < 0, gap);
    b.grid(n, 1, (i, j) => { const q = P(i, h + 0.03, j ? 0.24 : -0.09); return q; }, (p) => mix(ink(V.timber), ink(V.foam), 0.35 * clamp(noise2(p[2], s, 4) + 0.4)), s < 0, gap); if (!far) { b.grid(n, 1, (i, j) => P(i, j ? h + 0.03 : h - 0.06, -0.09), V.timberDark, s > 0, gap); b.grid(n, 1, (i, j) => P(i, j ? h + 0.03 : h - 0.06, 0.24), V.timberDark, s < 0, gap);
      for (let i = 1; i < n; i++) if (gap(i) && gap(i - 1)) { const p = P(i, h / 2, 0.19); b.box(p[0], p[1], p[2], 0.12, h, 0.13, V.timberPale); } }
  }
  const zt = e, w = f.half(zt); if (!o.noTransom && o.railTo === undefined) { b.box(0, f.deckY(zt) + h / 2, zt - 0.05, w * 2, h, 0.16, out); b.box(0, f.deckY(zt) + h + 0.02, zt - 0.05, w * 2 + 0.2, 0.09, 0.36, V.timber); }
}

// ---------------------------------------------------------------- things on deck
export function deckhouse(b: Bag, x: number, y: number, z: number, w: number, h: number, l: number, c: string, far: boolean) {
  b.box(x, y + h / 2, z, w, h, l, c, { top: 0.97 }); b.box(x, y + h + 0.07, z, w + 0.4, 0.14, l + 0.4, V.timber, { bev: far ? 0 : 0.05 }); if (far) return;
  b.box(x, y + 0.08, z, w + 0.1, 0.16, l + 0.1, V.timberDark); for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(x + s * w * 0.49, y + h / 2, z + q * l * 0.49, 0.13, h, 0.13, V.timber);
  const n = Math.max(1, Math.round(l / 1.5)); if (h > 1.8) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const zz = z + ((i + 0.5) / n - 0.5) * l * 0.9; b.box(x + s * w * 0.492, y + h * 0.62, zz, 0.07, 0.8, 0.72, V.timberDark, { bev: 0.02 }); b.box(x + s * (w * 0.492 + 0.02), y + h * 0.62, zz, 0.07, 0.62, 0.54, '#e8c98a'); b.box(x + s * (w * 0.492 + 0.04), y + h * 0.62, zz, 0.05, 0.62, 0.05, V.timberDark); }
  if (h > 1.8) { b.box(x, y + h * 0.45, z + l * 0.492, 0.95, h * 0.88, 0.08, V.timberDark, { bev: 0.02 }); b.box(x, y + h * 0.45, z + l * 0.492 + 0.03, 0.75, h * 0.8, 0.06, V.teal, { bev: 0.02 }); } else { b.box(x, y + h * 0.5, z + l * 0.492, w * 0.42, h * 0.8, 0.08, V.timberDark, { bev: 0.02 }); b.box(x, y + h + 0.2, z, w * 0.5, 0.2, l * 0.45, V.timberDark, { top: 0.7 }); }
}
export function barrel(b: Bag, x: number, y: number, z: number, s = 1, lie = false) { b.in(x, y, z, x * 3, () => { b.lathe(0, 0, 0, [[0.3 * s, 0], [0.38 * s, 0.25 * s], [0.4 * s, 0.45 * s], [0.38 * s, 0.65 * s], [0.3 * s, 0.9 * s], [0, 0.87 * s]], 9, V.timber); for (const h of [0.18, 0.72]) b.lathe(0, 0, 0, [[0.375 * s, h * s], [0.4 * s, (h + 0.04) * s], [0.385 * s, (h + 0.08) * s]], 9, V.rust); }, lie ? 1.57 : 0); }
export function coil(b: Bag, x: number, y: number, z: number, r = 0.45) { for (let k = 0; k < 3; k++) { const l: P3[] = []; for (let i = 0; i <= 10; i++) { const a = i * 0.6283; l.push([x + Math.cos(a) * (r - k * 0.03), y + 0.06 + k * 0.1, z + Math.sin(a) * (r - k * 0.03)]); } b.tube(l, 0.055, 4, V.rope); } }
export function wheel(b: Bag, x: number, y: number, z: number, r = 0.72) { b.box(x, y + 0.45, z - 0.25, 0.42, 0.9, 0.36, V.timber, { bev: 0.04, top: 0.8 }); const c: P3 = [x, y + 1, z], l: P3[] = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * 6.2832; l.push(add(c, [Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, 0])); } b.tube(l, 0.045, 5, V.brass); for (let i = 0; i < 8; i++) { const a = i * 0.7854; b.tube([c, add(c, [Math.cos(a) * r, Math.sin(a) * r, 0])], (k) => (k > 0.9 ? 0.04 : 0.024), 4, V.timberPale); } b.lathe(x, y + 1, z, [[0.1, -0.08], [0.12, 0], [0.1, 0.08]], 6, V.brass); }
function anchor(b: Bag, p: P3, s: number) { b.in(p[0], p[1], p[2], 0.7, () => { const c = '#3a4240'; b.tube([[0, 0, 0], [0, -2.1 * s, 0]], 0.09 * s, 6, c); b.tube([[-0.7 * s, -0.25 * s, 0], [0.7 * s, -0.25 * s, 0]], 0.06 * s, 5, V.timber, true); const arm: P3[] = []; for (let i = 0; i <= 8; i++) { const a = -2.5 + (i / 8) * 1.86; arm.push([Math.cos(a) * 1.15 * s, -0.98 * s + Math.sin(a) * 1.12 * s, 0]); } b.tube(arm, (k) => (0.05 + 0.06 * Math.sin(k * 3.14)) * s, 5, c); for (const q of [arm[0], arm[8]]) b.box(q[0], q[1], 0, 0.34 * s, 0.3 * s, 0.42 * s, c, { top: 0.4, rz: q[0] > 0 ? -0.6 : 0.6 }); const ring: P3[] = []; for (let i = 0; i <= 8; i++) ring.push([Math.cos(i * 0.785) * 0.2 * s, 0.18 * s + Math.sin(i * 0.785) * 0.2 * s, 0]); b.tube(ring, 0.04 * s, 4, c); }); }
function chain(b: Bag, pts: P3[], s: number) { for (let i = 0; i < pts.length - 1; i++) { const d = sub(pts[i + 1], pts[i]), L = Math.hypot(...d), n = Math.max(1, Math.round(L / (s * 1.5))); for (let k = 0; k < n; k++) { const q = lp(pts[i], pts[i + 1], (k + 0.5) / n), t = unit(d); b.in(q[0], q[1], q[2], Math.atan2(t[0], t[2]), () => { for (const e of [-1, 1]) b.box((k + i) % 2 ? e * s * 0.38 : 0, (k + i) % 2 ? 0 : e * s * 0.38, 0, s * 0.26, s * 0.26, s * 1.9, '#4a4f49'); }, -Math.asin(clamp(t[1], -1, 1))); } } }

// ---------------------------------------------------------------- rig
export interface Sail { /** corners: head left, head right, foot right, foot left. The head stays on the spar when furled. */ c: [P3, P3, P3, P3]; belly: P3 }
export interface Rigged { sails: Sail[]; lamps: P3[]; pennant: P3 }
/** Masts, yards, shrouds, ratlines, stays. sails: how the canvas is left. */
export function* buildRig(b: Bag, cloth: Bag | null, f: Loft, far: boolean, canvas: 'furled' | 'wreck' | 'bare', o: { fallen?: number[]; masts?: Mast[] } = {}): Steps<Rigged> {
  const l = f.l, R: Rigged = { sails: [], lamps: [], pennant: [0, 10, 0] }, sp = mix(ink(V.timber), ink(V.timberPale), 0.5), r = rng(l.L * 7), tops: P3[] = [], masts = o.masts ?? l.masts;
  for (const [mi, m] of masts.entries()) { yield;
    const y = f.deckY(m.z), lean = m.rake ?? 0.03, M = (k: number, dx = 0, dz = 0): P3 => [dx, y + m.h * k, m.z + m.h * k * lean + dz], ns = far ? 5 : 9, broken = o.fallen?.includes(mi), H = broken ? 0.42 : 1;
    b.tube(broken ? [M(-0.03), M(0.2), M(H)] : [M(-0.05), M(0.3), M(0.62), M(1)], (k) => m.r * lerp(1, broken ? 0.7 : 0.32, k * k), ns, (p) => mix(sp, ink(V.timberDark), clamp(0.4 * noise2(p[1] * 0.9, m.z, 2) + (p[1] - y < 1 ? 0.5 : 0)))); if (!far) { b.lathe(0, y, m.z, [[m.r * 1.7, 0], [m.r * 1.5, 0.25], [m.r * 1.02, 0.4]], 8, V.timberDark); for (const k of [0.12, 0.2, 0.27, 0.45]) if (k < H) b.lathe(0, y + m.h * k, m.z + m.h * k * lean, [[m.r * 1.0, 0], [m.r * 1.09, 0.05], [m.r * 1.0, 0.14]], 8, V.rope); }
    tops.push(M(H)); if (broken) { for (let i = 0; i < 5; i++) { const a = i * 1.256; b.tube([M(H, Math.cos(a) * m.r * 0.5, Math.sin(a) * m.r * 0.5), M(H + 0.03 + r() * 0.03, Math.cos(a) * m.r * 0.6, Math.sin(a) * m.r * 0.6)], (k) => m.r * 0.3 * (1 - k) + 0.01, 3, V.timberPale); } continue; }
    if (!far && m.h > 16) { const p = M(0.36); b.box(0, p[1], p[2] + 0.1, m.r * 7, 0.12, m.r * 5.4, V.timber, { bev: 0.04, top: 1.15 }); for (const s of [-1, 1]) b.box(s * m.r * 1.6, p[1] - 0.35, p[2], 0.1, 0.7, m.r * 3, V.timberDark, { top: 1.8 }); b.lathe(0, y + m.h, M(1)[2], [[0.12, 0], [0.16, 0.08], [0, 0.16]], 6, V.brass); }
    if (mi === (masts.length > 2 ? 1 : 0)) R.pennant = M(1);
    for (const [yi, [k, hw]] of m.yards.entries()) { yield;
      const ry = (r() - 0.5) * (canvas === 'wreck' ? 0.5 : 0.12), rz = canvas === 'wreck' ? (r() - 0.5) * 0.35 : 0, c = M(k, 0, -m.r - 0.16), Y = (t: number): P3 => [c[0] + t * hw * Math.cos(ry), c[1] + t * hw * Math.sin(rz), c[2] + t * hw * Math.sin(ry)];
      b.tube([Y(-1), Y(-0.5), Y(0), Y(0.5), Y(1)], (q) => m.r * 0.52 * (1 - 0.6 * Math.abs(q * 2 - 1)), far ? 3 : 6, sp); for (const s of [-1, 1]) if (!far) { b.rope(Y(s * 0.96), M(Math.min(1, k + 0.09)), 0, 0.022, V.rope, 1); b.rope(Y(s * 0.96), [s * f.half(m.z + 5) * 0.96, f.deckY(m.z + 5) + l.bw, Math.min(f.z1 - 1, m.z + 5 + yi)], 0.6, 0.02, V.rope, 5); }
      const low = yi ? m.yards[yi - 1] : [0.1, hw * 1.02], s: Sail = { c: [Y(-0.94), Y(0.94), [low[1] * 0.92, y + m.h * low[0] + 0.5, c[2] - 0.1], [-low[1] * 0.92, y + m.h * low[0] + 0.5, c[2] - 0.1]], belly: [0, 0, -hw * 0.42] }; R.sails.push(s);
      const fate = canvas === 'wreck' ? r() : canvas === 'furled' ? 0 : 2; if (fate < 0.55) furl(b, s, far, yi + mi * 5); else if (fate < 1 && cloth) torn(cloth, s, far, r() * 90);
    }
    if (m.gaff) {
      const [bl, gk] = m.gaff, a = M(0.11, 0, m.r + 0.1), e: P3 = [canvas === 'wreck' ? bl * 0.3 : 0, a[1] + 0.35, a[2] + bl], g0 = M(gk, 0, m.r + 0.1), g1: P3 = [canvas === 'wreck' ? bl * 0.16 : 0, g0[1] + bl * 0.42, g0[2] + bl * 0.66];
      b.tube([a, lp(a, e, 0.5), e], (k) => m.r * 0.55 * (1 - 0.4 * k), far ? 3 : 6, sp); b.tube([g0, lp(g0, g1, 0.5), g1], (k) => m.r * 0.48 * (1 - 0.4 * k), far ? 3 : 6, sp); if (!far) { b.rope(g1, M(0.95), 0, 0.022, V.rope, 1); b.rope(e, M(0.95), 0, 0.02, V.rope, 1); b.rope(e, [0, f.deckY(e[2]) + 0.3, Math.min(f.z1 - 0.5, e[2] - 0.6)], 0.2, 0.03, V.rope, 3); }
      const s: Sail = { c: [g0, g1, e, a], belly: [bl * 0.2, 0, 0] }; R.sails.push(s); if (canvas !== 'bare') { const k: Sail = { c: [add(a, [0, 0.3, 0]), add(e, [0, 0.25, 0]), e, a], belly: [0, 0, 0] }; if (canvas === 'furled' || !cloth || r() < 0.4) furl(b, k, far, mi); else torn(cloth, s, far, 33 + mi); }
    }
    // Shrouds: four a side, tied across with ratlines.
    const hk = m.h > 16 ? 0.36 : 0.66, n = far ? 2 : m.h > 25 ? 4 : 3, sprd = m.h * 0.055;
    for (const s of [-1, 1]) {
      const T = M(hk, s * m.r), F = (i: number): P3 => { const z = m.z + (i - 0.4) * sprd; return [s * (f.half(z) + 0.1), f.deckY(z) + l.bw * 0.95, z]; }; for (let i = 0; i < n; i++) { b.rope(F(i), T, 0, far ? 0.05 : 0.034, V.rope, 1); if (!far) b.box(F(i)[0], F(i)[1] - 0.05, F(i)[2], 0.12, 0.34, 0.16, V.timberDark, { bev: 0.03 }); }
      if (!far) for (let h = 1; h < m.h * hk * 1.45; h++) { const k = h / (m.h * hk * 1.55); b.rope(lp(F(0), T, k), lp(F(n - 1), T, k), 0.04, 0.016, V.rope, 2); } if (m.h > 16) { const T2 = M(0.72, s * m.r * 0.6), E: P3 = [s * m.r * 3.4, T[1], T[2] + 0.2]; b.rope(E, T2, 0, far ? 0.04 : 0.026, V.rope, 1); if (!far) { b.rope(add(E, [0, 0, 0.6]), T2, 0, 0.026, V.rope, 1); for (let h = 1; h < 9; h++) b.rope(lp(E, T2, h / 11), lp(add(E, [0, 0, 0.6]), T2, h / 11), 0, 0.015, V.rope, 1); } }
    }
    if (!far) { const p: P3 = [0, y + 2.7, m.z + m.r + 0.35]; b.tube([[0, y + 2.95, m.z], [0, y + 2.95, m.z + m.r + 0.35]], 0.03, 4, V.brass); R.lamps.push(b.lantern(add(p, [0, 0.12, 0]), 1.1, V.brass, '#cfd3b8')); }
  }
  // Bowsprit and the stays.
  const by = f.deckY(f.z0) + l.bw * 0.4; if (l.sprit) { const a: P3 = [0, by, f.z0 + 1.6], e: P3 = [0, by + l.sprit * 0.32, f.z0 - l.sprit]; b.tube([a, lp(a, e, 0.5), e], (k) => (l.masts[0].r * 0.85) * (1 - 0.6 * k), far ? 4 : 7, sp); b.rope(e, f.at(0, 0.5, 1), 0, 0.045, V.rope, 1); if (tops[0]) { const t = tops[0]; b.rope(e, t, 0.3, far ? 0.05 : 0.032, V.rope, 5); if (!far) { b.rope(lp(a, e, 0.55), [0, lerp(by, t[1], 0.6), l.masts[0].z], 0.3, 0.032, V.rope, 4); if (canvas !== 'bare') furl(b, { c: [lp(a, e, 0.55), e, e, a], belly: [0, 0, 0] }, far, 9); } R.sails.push({ c: [lp(e, t, 0.05), lp(e, t, 0.82), [0.6, by + 3.4, l.masts[0].z - 1.2], [0.2, by + 2.6, l.masts[0].z - 1.8]], belly: [l.sprit * 0.3, 0, 0] }); } }
  for (let i = 1; i < tops.length; i++) b.rope(tops[i - 1], tops[i], 0.5, far ? 0.05 : 0.03, V.rope, 5); if (tops.length) b.rope(tops[tops.length - 1], [0, f.deckY(f.z1) + l.bw, f.z1 - 0.2], 0.3, 0.035, V.rope, 4);
  return R;
}
/** Canvas rolled up on its spar, bunched between the ties. */
export function furl(b: Bag, s: Sail, far: boolean, seed: number) { const [a, e] = s.c, n = far ? 4 : 14, w = Math.hypot(...sub(e, a)), R = 0.09 + w * 0.02, l: P3[] = []; for (let i = 0; i <= n; i++) { const q = lp(a, e, 0.03 + (0.94 * i) / n); l.push(add(q, [0, -R * 0.7 - 0.06 * Math.abs(Math.sin(i * 1.57)), -R * 0.5])); } b.tube(l, (k) => R * (0.55 + 0.5 * Math.abs(Math.sin(k * n * 0.785)) + 0.25 * noise2(k * 9, seed, 4)) * (0.5 + Math.sin(k * 3.14) * 0.6), far ? 4 : 6, (p) => mix(ink(V.canvas), ink('#8a8a7c'), clamp(0.5 + 0.7 * noise3(p[0] * 2, p[1] * 2, p[2] * 2, 7)))); }
/** Canvas that was full of wind when the wind stopped, and has torn since. */
export function torn(b: Bag, s: Sail, far: boolean, seed: number) {
  const nx = far ? 5 : 12, ny = far ? 4 : 9, cut = (i: number) => 0.45 + 0.5 * clamp(0.5 + noise2(i * 0.7, seed, 5) * 1.3);
  b.grid(nx, ny, (i, j) => { const u = i / nx, v = (j / ny) * cut(i), p = lp(lp(s.c[0], s.c[1], u), lp(s.c[3], s.c[2], u), v), k = Math.sin(u * 3.14) * Math.sin(Math.min(1, v * 1.1) * 2.6) + 0.2 * noise2(u * 5, v * 5 + seed, 3); return add(p, mul(s.belly, k)); }, (p) => mix(ink(V.canvas), ink('#7f8a80'), clamp(0.35 + 0.8 * noise3(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5, seed))), false, (i, j) => noise2(i * 1.3 + seed, j * 1.1, 9) > -0.62);
}

// ---------------------------------------------------------------- the four kinds, complete
export interface Built { hull: Bag; cloth: Bag; rig: Rigged }
export function* buildShip(kind: Kind, far: boolean, canvas: 'wreck' | 'bare' | 'furled', o: HullOpts & { fallen?: number[]; skipHouse?: boolean } = {}): Steps<Built> {
  const l = o.lines ?? LINES[kind], f = loft(l), b = o.into?.hull ?? new Bag(), cloth = o.into?.cloth ?? new Bag(); yield* buildHull(b, f, far, o); const D = (z: number) => f.deckY(z) + 0.06;
  if (!o.skipHouse) l.houses.forEach((h) => deckhouse(b, 0, D(h.z) - 0.1, h.z, h.w, h.h, h.l, h.c, far));
  for (const h of l.hatches) if (!o.deckHoles?.some((q) => h.z > q.z0 - 1 && h.z < q.z1 + 1)) { const y = D(h.z); b.box(0, y + 0.15, h.z, h.w + 0.3, 0.42, h.l + 0.3, V.timberDark, { bev: far ? 0 : 0.05 }); if (!far) for (let i = 0; i < 5; i++) b.box((i / 4 - 0.5) * h.w * 0.8, y + 0.4, h.z, h.w * 0.17, 0.09, h.l, i % 2 ? V.timber : V.timberPale, { bev: 0.02 }); }
  if (!far) {
    if (l.wheel) wheel(b, 0, D(l.wheel) - 0.08, l.wheel, kind === 'smack' ? 0.55 : 0.75); const r = rng(l.L), w = l.B * 0.7;
    for (let i = 0; i < 4; i++) { const z = r.range(f.z0 * 0.6, f.z1 * 0.7), s = r.sign(); if (i % 2) coil(b, s * Math.min(w, f.half(z) - 0.8), D(z), z, 0.36); else barrel(b, s * Math.min(w, f.half(z) - 0.75), D(z) - 0.06, z, 0.95); }
    // Windlass, bitts, hawse chain and the anchor that is still down.
    const bz = f.z0 + l.L * 0.13, by = D(bz); b.tube([[-0.9, by + 0.42, bz], [-0.45, by + 0.42, bz], [0.45, by + 0.42, bz], [0.9, by + 0.42, bz]], (k) => 0.15 + 0.05 * Math.abs(k * 2 - 1), 8, V.timber, true); for (const s of [-1, 1]) b.box(s * 1.05, by + 0.35, bz, 0.22, 0.85, 0.3, V.timberDark, { bev: 0.04 });
    const h = f.at(0.05, 0.86, 1), s = 0.1 + l.B * 0.018; b.lathe(h[0], h[1] - 0.05, h[2], [[0.1, 0], [0.2, 0.05], [0.1, 0.1]], 7, V.rust); const q: P3[] = [h]; const dl = l.L * 0.36; for (let i = 1; i <= 6; i++) { const k = i / 6; q.push([h[0] + 0.5 * k + 0.8 * Math.sin(k * 3), h[1] - dl * k, h[2] - 3.4 * Math.sqrt(k) + 0.8 * k]); } chain(b, q, s * 1.6); anchor(b, add(q[6], [0, -0.2, 0]), 0.5 + l.B * 0.17);
    const h2 = f.at(0.06, 0.93, -1); anchor(b, add(h2, [-0.35, 0.4, 0]), 0.35 + l.B * 0.11);
  }
  yield; let rig = yield* buildRig(b, cloth, f, far, canvas, { fallen: o.fallen });
  yield; if (kind === 'packet') paddler(b, f, far); if (kind === 'dredger') bucketry(b, f, far); if (kind === 'smack' && !far) nets(cloth, f);
  rig = { ...rig }; return { hull: b, cloth, rig };
}
function paddler(b: Bag, f: Loft, far: boolean) {
  const y = f.deckY(1), n = far ? 7 : 14;
  // The tall thin funnel, with a crown.
  b.lathe(0, y, 1, [[0.95, 0], [0.9, 0.5], [0.62, 0.7], [0.58, 10.2], [0.7, 10.4], [0.86, 11.3], [0.66, 11.25], [0.5, 9.8]], far ? 7 : 14, (p) => (p[1] > y + 9.4 ? ink(V.timberDark) : p[1] > y + 7.4 ? ink(V.bone) : mix(ink('#c9a45c'), ink(V.rust), clamp(0.3 + 0.8 * noise3(p[0], p[1] * 0.5, p[2], 4))))); for (const s of [-1, 1]) for (const q of [-1, 1]) b.rope([0, y + 8.6, 1], [s * f.half(1) * 0.9, y + 0.9, 1 + q * 4], 0.1, 0.025, V.rope, 2);
  if (!far) b.tube([[0.75, y, 1.7], [0.75, y + 9, 1.7], [0.75, y + 9.6, 1.9]], 0.09, 6, V.brass);
  for (const s of [-1, 1]) {
    const x0 = s * (f.half(0) - 0.1), x1 = s * (f.half(0) + 2.1), c = 0.7, R = 2.75; // The box over the wheel: a half drum with a fan carved on its face.
    b.grid(n, 1, (i, j) => { const a = (i / n) * 3.1416; return [j ? x1 : x0, c + Math.sin(a) * R, Math.cos(a) * -R]; }, V.bone, s < 0); b.grid(n, 1, (i, j) => { const a = (i / n) * 3.1416, q = j ? R : 0.55; return [x1, c + Math.sin(a) * q, -Math.cos(a) * q]; }, (p) => (Math.hypot(p[1] - c, p[2]) < 1 ? ink(V.gold) : ink(V.bone)), s > 0);
    if (!far) for (let i = 1; i < 12; i++) { const a = (i / 12) * 3.1416; b.tube([[x1 + s * 0.04, c + Math.sin(a) * 0.55, -Math.cos(a) * 0.55], [x1 + s * 0.04, c + Math.sin(a) * R, -Math.cos(a) * R]], (k) => 0.05 + 0.06 * k, 4, i % 2 ? V.teal : V.brass); } b.box((x0 + x1) / 2, f.deckY(0) - 0.12, 0, 2.3, 0.22, 7.6, V.timber); b.box((x0 + x1) / 2, c - 0.15, 0, 2.3, 0.3, 5.7, V.timberDark);
    const N = far ? 6 : 10; for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832; b.box((x0 + x1) / 2 + s * 0.05, 0.1 + Math.sin(a) * 2.05, Math.cos(a) * 2.05, 1.75, 0.62, 0.1, i % 3 ? V.rust : V.timber, { rx: -a }); if (!far) for (const e of [0.25, 0.8]) b.tube([[lerp(x0, x1, e), 0.1, 0], [lerp(x0, x1, e), 0.1 + Math.sin(a) * 2.2, Math.cos(a) * 2.2]], 0.05, 3, V.rust); }
    if (!far) { for (const e of [0.25, 0.8]) for (const q of [1.45, 2.15]) { const l: P3[] = []; for (let i = 0; i <= 16; i++) { const a = i * 0.3927; l.push([lerp(x0, x1, e), 0.1 + Math.sin(a) * q, Math.cos(a) * q]); } b.tube(l, 0.055, 4, V.rust); } for (let k = -1; k <= 1; k += 2) { const z = k * 9; b.in(s * (f.half(z) + 0.25), f.deckY(z) + 2.1, z, 0, () => { b.grid(8, 4, (i, j) => { const u = i / 8 * 2 - 1, a = (j / 4) * 3.1416, w = 0.75 * Math.pow(1 - Math.abs(u) ** 2.4, 0.6); return [Math.cos(a) * w, -Math.sin(a) * w * 0.75, u * 2.4]; }, (p) => mix(ink(V.foam), ink(V.hullB), clamp(-p[1])), false); b.grid(8, 1, (i, j) => { const u = i / 8 * 2 - 1, w = 0.75 * Math.pow(1 - Math.abs(u) ** 2.4, 0.6); return [(j ? 1 : -1) * w, 0.02, u * 2.4]; }, V.canvas); }); for (const q of [-1.7, 1.7]) b.tube([[s * (f.half(z) - 0.3), f.deckY(z), z + q], [s * (f.half(z) - 0.3), f.deckY(z) + 2.9, z + q], [s * (f.half(z) + 0.3), f.deckY(z) + 3.4, z + q]], 0.07, 5, V.timberDark); } }
  }
  if (!far) { const z = -4.6, y2 = f.deckY(z) + 2.4; for (const s of [-1, 1]) b.rope([s * 1.9, y2 + 0.95, z - 2.4], [s * 1.9, y2 + 0.95, z + 2.4], 0, 0.04, V.brass, 1); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.tube([[s * 1.9, y2, z - 2.4 + i * 1.2], [s * 1.9, y2 + 0.95, z - 2.4 + i * 1.2]], 0.03, 4, V.brass); }
}
function bucketry(b: Bag, f: Loft, far: boolean) {
  const y = f.deckY(-5), c = '#8a7a55', T: P3 = [0, y + 9.4, -1.5], E: P3 = [0, -11, -23];
  // The gantry: two A-frames, latticed.
  for (const s of [-1, 1]) { const a: P3 = [s * 2.6, y, -7], e: P3 = [s * 2.6, y, 2], t: P3 = [s * 1.7, y + 10, -2.2]; for (const [p, q] of [[a, t], [e, t]] as [P3, P3][]) { b.tube([p, q], 0.19, 4, c); } const n = far ? 3 : 7; for (let i = 1; i < n; i++) { const k = i / n, p = lp(a, t, k), q = lp(e, t, k); b.tube([p, q], 0.07, 3, V.rust); if (!far) b.tube([p, lp(e, t, (i + 1) / n)], 0.05, 3, V.rust); } }
  for (const h of [0.55, 1]) b.tube([[-lerp(2.6, 1.7, h), y + 10 * h, lerp(-2.5, -2.2, h)], [lerp(2.6, 1.7, h), y + 10 * h, lerp(-2.5, -2.2, h)]], 0.16, 4, c);
  b.lathe(0, 0, 0, [[0, 0]], 3, c); const wh: P3[] = []; for (let i = 0; i <= 12; i++) wh.push([0, T[1] + Math.sin(i * 0.5236) * 1.15, T[2] + Math.cos(i * 0.5236) * 1.15]); b.tube(wh, 0.14, 4, V.rust); for (let i = 0; i < 6; i++) b.tube([T, wh[i * 2]], 0.06, 3, V.rust);
  // The ladder, and the endless chain of buckets that goes down over the bow.
  for (const s of [-0.75, 0.75]) for (const h of [0.45, -0.45]) b.tube([[s, T[1] - 0.6 + h, T[2] - 0.6], [s, E[1] + h, E[2]]], 0.12, 4, c); const n = far ? 8 : 24; for (let i = 0; i <= n; i++) { const p = lp(T, E, i / n); b.tube([[-0.75, p[1] - 0.5, p[2]], [0.75, p[1] + (i % 2 ? -0.5 : 0.3), p[2] - 0.6]], 0.06, 3, V.rust); }
  const d = unit(sub(E, T)), rx = Math.atan2(d[1], -d[2]), m = far ? 9 : 18; for (const u of [1, -1]) for (let i = 0; i < m; i++) { const p = lp(T, E, (i + (u > 0 ? 0.2 : 0.7)) / m), q = add(p, [0, u * 1.0, u * -0.75]); b.in(q[0], q[1], q[2], 0, () => { b.grid(6, 2, (a, j) => { const t = (a / 6) * 3.1416, w = [0.32, 0.55, 0.62][j]; return [Math.cos(t) * w, -0.35 + j * 0.42, Math.sin(t) * w * 0.85 * u]; }, (p2) => mix(ink(V.rust), ink(V.brass), clamp(p2[1])), u > 0); b.box(0, 0, -0.05 * u, 1.15, 0.85, 0.08, V.rust); }, rx + (u < 0 ? 3.1416 : 0)); }
  if (far) return; for (const z of [-13, -14.2]) b.box(0, f.deckY(z) + 0.5, z, 3.2, 0.12, 0.2, c); b.lathe(0, f.deckY(9) + 2.6, 9, [[0.5, 0], [0.46, 3.6], [0.6, 3.8], [0.5, 4]], 10, (p) => mix(ink(V.rust), ink(V.timberDark), clamp(p[1] / 7)));
  const s = f.at(1, 0.12, 1); for (let k = 0; k < 4; k++) b.in(0, s[1] + 0.35, s[2] - 0.3, 0, () => b.grid(3, 4, (i, j) => { const r = 0.15 + j * 0.27, a = (i / 3 - 0.5) * (0.9 - j * 0.1); return [Math.sin(a) * r * 1.3, Math.cos(a) * r, a * 0.5]; }, V.brass), 0, k * 1.5708);
}
/** Nets hung to dry on a smack's stays, and still wet. */
function nets(b: Bag, f: Loft) { const m = f.l.masts[0], P = (u: number, v: number): P3 => [lerp(0.2, 1.9, v) + 0.15 * Math.sin(u * 12), lerp(5.2, 1.2, v) - Math.sin(u * 3.14) * 0.5 * (1 - v), m.z + 0.6 + u * 4.2], c = mix(ink('#5b6b55'), ink(V.rope), 0.5); for (let i = 0; i <= 14; i++) for (const q of [0, 1]) b.tube([0, 1, 2, 3, 4, 5, 6].map((k) => (q ? P(k / 6, i / 14) : P(i / 14, k / 6))), 0.018, 3, c); }

// ---------------------------------------------------------------- what can be stood on
/** Simple solid stand-in: shell, deck, bulwarks, houses, hatches and masts. */
export function solidShip(kind: Kind, o: HullOpts & { fallen?: number[]; skipHouse?: boolean; fine?: boolean } = {}): BufferGeometry {
  const l = o.lines ?? LINES[kind], f = loft(l), b = new Bag(), nu = o.fine ? l.stations : 14, nv = o.fine ? l.strakes : 4; b.age = 0;
  for (const s of [-1, 1]) b.grid(nu, nv, (i, j) => f.at(i / nu, j / nv, s), V.timber, s > 0, o.hole ? (i, j) => !o.hole!(f.at((i + 0.5) / nu, (j + 0.5) / nv, s)) : undefined);
  if (!o.noTransom) b.grid(2, 3, (i, j) => { const p = f.at(1, j / 3, 1); return [p[0] * (i - 1), p[1], p[2]]; }, V.timber); flush(buildDeck(b, f, 1.5, Math.round(l.L / 2), o, false));
  const n = 34, a = f.z0, e = o.railTo ?? f.z1; if (!o.noBulwark) for (const s of [-1, 1]) b.grid(n, 1, (i, j) => { const z = lerp(a, e, i / n); return [s * Math.max(0, f.half(z) - 0.08), f.deckY(z) + (j ? l.bw : -0.1), z]; }, V.timber, false, (i) => { const z = lerp(a, e, (i + 0.5) / n); return !o.gaps?.some((g) => g.s === s && z > g.z0 && z < g.z1); });
  if (o.railTo === undefined && !o.noTransom && !o.noBulwark) b.box(0, f.deckY(f.z1) + l.bw / 2, f.z1 - 0.05, f.half(f.z1) * 2, l.bw, 0.16, V.timber);
  if (!o.skipHouse) l.houses.forEach((h) => b.box(0, f.deckY(h.z) + h.h / 2, h.z, h.w, h.h + 0.2, h.l, V.timber)); for (const h of l.hatches) if (!o.deckHoles?.some((q) => h.z > q.z0 - 1 && h.z < q.z1 + 1)) b.box(0, f.deckY(h.z) + 0.2, h.z, h.w + 0.3, 0.44, h.l + 0.3, V.timber);
  l.masts.forEach((m) => b.box(0, f.deckY(m.z) + 1.5, m.z, m.r * 1.8, 3.4, m.r * 1.8, V.timber)); if (l.wheel) b.box(0, f.deckY(l.wheel) + 0.8, l.wheel - 0.1, 0.8, 1.6, 0.5, V.timber);
  if (kind === 'packet') { b.box(0, f.deckY(1) + 2, 1, 1.5, 4, 1.5, V.timber); for (const s of [-1, 1]) b.box(s * (f.half(0) + 1), 1.4, 0, 2.2, 4, 5, V.timber); } if (kind === 'dredger') b.box(0, f.deckY(-6) + 2.6, -4, 1.9, 5.2, 11, V.timber);
  const g = b.geometry(); g.deleteAttribute('color'); g.deleteAttribute('normal'); return g;
}

// ---------------------------------------------------------------- one of each, shared by the whole fleet
export interface ShipGeo { near: BufferGeometry; far: BufferGeometry; cloth: BufferGeometry | null; solid: BufferGeometry; /** near and far geometry triangles */ tris: [number, number, number] }
const yard = new WeakMap<WorldContext, Map<Kind, Promise<ShipGeo>>>();
/** The merged geometry of a kind of ship: made once, shared by every one of them, freed with the world. */
export function shipGeometry(ctx: WorldContext, kind: Kind): Promise<ShipGeo> {
  let m = yard.get(ctx); if (!m) yard.set(ctx, (m = new Map())); let p = m.get(kind);
  if (!p) m.set(kind, (p = (async () => { const S = <T>(x: T) => ctx.stream.share(x); const a = await drive(ctx, buildShip(kind, false, 'wreck')); await ctx.breathe(); const t = [a.hull.tris, 0, a.cloth.tris] as [number, number, number], near = S(a.hull.geometry()), cloth = a.cloth.tris ? S(a.cloth.geometry()) : null; await ctx.breathe(); const b = await drive(ctx, buildShip(kind, true, 'wreck')); t[1] = b.hull.tris; const far = S(b.hull.geometry()); await ctx.breathe(); const solid = S(solidShip(kind)); await ctx.breathe(); return { near, far, cloth, solid, tris: t }; })())); return p;
}
