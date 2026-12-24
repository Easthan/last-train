/** What the masons of the lower city built, again and again, never twice the same. */
import type { ColorRepresentation } from 'three';
import type { Rng } from '../../../src/core';
import { curve, type Geo, type P3 } from './city-geo';

/** Stone, flame and living light being laid at once. */
export interface Set3 { s: Geo; f: Geo; g: Geo; hi: boolean; r: Rng }
export const BONE = '#cbbd9e', CREAM = '#e8d9b8', VERM = '#c8452c', OCHRE = '#d99a3c', GREEN = '#2f6b58', GOLD = '#e0b050', DARK = '#3a3334', ROSE = '#c98264';
export const PLASTER = [CREAM, OCHRE, VERM, ROSE, BONE, CREAM, '#d9b87a'], ROOF = [VERM, GREEN, VERM, '#a83a26', '#c98a3c', '#35806a'];
const ALL = (k: Set3, fn: (g: Geo) => void) => { fn(k.s); fn(k.f); fn(k.g); };
export const frame = (k: Set3, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1) => ALL(k, (g) => g.at(x, y, z, ry, rx, rz, s));
export const done = (k: Set3) => ALL(k, (g) => g.end());

/** An ogee window, centre foot at x,y on a wall facing +z at z. */
export function win(k: Set3, x: number, y: number, w: number, h: number, z = 0, o: { lit?: number; frame?: ColorRepresentation; sill?: boolean; shutter?: ColorRepresentation } = {}) {
  const { s, f, r } = k, sp = h * 0.6, ri = h * 0.4, lit = o.lit ?? (r() < 0.86 ? 1 : 0);
  const alive = o.lit === undefined && r() < 0.075, p = alive ? k.g : f; p.at(x, y, z + 0.03); if (alive) p.col('#5fd8c0', 0.55 + r() * 0.5); else p.col(r() < 0.8 ? '#ff9a3c' : '#ffc06a', lit ? 1.5 + r() * 1.3 : 0.12); p.pane(w, sp, ri); p.end();
  s.at(x, y, z); const kc = s.c.clone(); s.col(o.frame ?? BONE); if (!k.hi && w < 1.75) { s.at(0, -0.12, 0.015); s.pane(w * 1.45, sp * 1.04, ri * 1.25, 0, 1.08, 1, 0, 4); s.end(); s.c.copy(kc); s.end(); return; } s.band([[-w / 2, 0], ...curve(w / 2, sp, ri, w > 1.75 && k.hi ? 6 : 4), [w / 2, 0]], Math.min(0.28, w * 0.2), 0.16, 0, w > 1.75 && k.hi); if (o.sill !== false) { s.quad([-w * 0.75, 0, 0], [w * 0.75, 0, 0], [w * 0.75, -0.06, 0.4], [-w * 0.75, -0.06, 0.4], 0, 1, 0.2); s.quad([-w * 0.75, -0.06, 0.4], [w * 0.75, -0.06, 0.4], [w * 0.6, -0.4, 0], [-w * 0.6, -0.4, 0], 0, -0.4, 1, 1, 0.8); }
  if (o.shutter && k.hi) { s.col(o.shutter); for (const q of [-1, 1]) { s.at(q * (w * 0.5 + 0.2), 0, 0.12, q * -0.5); s.box(q * w * 0.24, 0, 0, w * 0.46, sp, 0.07, 1, 0.02); s.end(); } } s.c.copy(kc); s.end();
}
/** The bell curve, from the lip (1, 0) to the crown (0, 1). */
export const BELL: [number, number][] = [[1.12, 0], [1.0, 0.07], [0.9, 0.2], [0.82, 0.36], [0.74, 0.52], [0.6, 0.68], [0.4, 0.8], [0.2, 0.88], [0.1, 0.96]];
/** Round bell dome with ribs and a finial. */
export function dome(g: Geo, x: number, y: number, z: number, r: number, h: number, seg = 16, a: ColorRepresentation = VERM, b: ColorRepresentation = CREAM, broken = 0) {
  g.at(x, y, z); g.col(BONE).lathe(0, 0, [[r * 1.0, -0.5], [r * 1.18, -0.2], [r * 1.18, 0.1], [r * 1.1, 0.2]], seg); g.col(a); const P = BELL.map(([u, v]) => [u * r, v * h] as [number, number]); if (g.n < 7) P.splice(1, 1), P.splice(3, 1);
  g.lathe(0, 0, P, seg, { rib: 0.035, alt: b, a0: broken * 0.5, a1: Math.PI * 2 - broken }); if (broken) g.col(DARK).lathe(0, 0, P.map(([u, v]) => [u * 0.94, v]), seg, { inside: true, a0: broken * 0.5, a1: Math.PI * 2 - broken }); else finial(g, 0, h * 0.94, 0, r * 0.16 + 0.12); g.end();
}
export function finial(g: Geo, x: number, y: number, z: number, s: number) { const p = g.pat; g.pat = 0; g.at(x, y, z, 0, 0, 0, s); g.col(GOLD).lathe(0, 0, s > 0.45 && g.n > 6 ? [[0.9, 0], [0.5, 0.5], [0.35, 1.2], [1, 1.8], [1.1, 2.4], [0.7, 3], [0.25, 3.4], [0.16, 4.6], [0.42, 5], [0.3, 5.5], [0, 6.6]] : g.n > 6 ? [[0.7, 0], [0.35, 1.2], [1.1, 2.2], [0.25, 3.4], [0, 6]] : [[0.5, 0], [1, 2.2], [0, 6]], g.n > 6 ? (s > 0.45 ? 8 : 5) : 4); g.end(); g.pat = p; }
/** Square bell roof. */
export function hat(g: Geo, x: number, y: number, z: number, hw: number, hd: number, h: number, a: ColorRepresentation, fin = true) { g.at(x, y, z); g.col(a); const P = BELL.filter((_, i) => g.n > 6 || i % 2 === 0); g.loft(0, 0, P.map(([u, v]) => [hw * u * 1.04, hd * u * 1.04, v * h] as [number, number, number])); g.col(BONE).loft(0, 0, [[hw * 1.0, hd * 1.0, -0.4], [hw * 1.2, hd * 1.2, -0.12], [hw * 1.2, hd * 1.2, 0.06], [hw * 1.1, hd * 1.1, 0.1]], { base: true }); if (fin) finial(g, 0, h * 0.93, 0, Math.min(hw, hd) * 0.13 + 0.1); g.end(); }
/** Corbelled balcony on a wall facing +z. */
export function balcony(k: Set3, x: number, y: number, z: number, w: number, d = 1.3) {
  const g = k.s, c = g.c.clone(); g.at(x, y, z); g.col(BONE); g.loft(0, d / 2, [[w * 0.32, d * 0.1, -1.1], [w * 0.42, d * 0.3, -0.5], [w * 0.5, d * 0.5, -0.12], [w * 0.52, d * 0.54, 0.08]], { base: false }); g.box(0, 0.95, d * 0.95, w * 1.04, 0.16, 0.2, 1, 0.04, true); for (const s of [-1, 1]) g.box(s * w * 0.49, 0.95, d * 0.5, 0.18, 0.16, d, 1, 0.04, true);
  const n = k.hi ? Math.round(w / 0.7) : Math.max(2, Math.round(w / 1.2)); for (let i = 0; i <= n; i++) g.loft(-w / 2 + (w * i) / n, d * 0.95, [[0.05, 0.05, 0.05], [0.12, 0.12, 0.35], [0.05, 0.05, 0.95]], { cap: false });
  if (k.r() < 0.6) { g.col(k.r.pick(['#3f7a58', '#6d8a4a', VERM, OCHRE])); const q = w * (0.3 + 0.4 * k.r()); g.quad([-q / 2, 1.1, d + 0.13], [q / 2, 1.1, d + 0.13], [q / 2 - 0.1, -0.4 - k.r(), d + 0.2], [-q / 2 + 0.1, -0.5 - k.r(), d + 0.2], 0, 0, 1); } g.c.copy(c); g.end();
}
/** Bell-shaped bay window that hangs on a wall. */
export function oriel(k: Set3, x: number, y: number, z: number, r: number, h: number, wall: ColorRepresentation, roof: ColorRepresentation) {
  const g = k.s, seg = k.hi ? 8 : 5, A = { a0: 0, a1: Math.PI }; g.at(x, y, z); g.col(BONE).lathe(0, 0, [[0.15, -r * 1.5], [r * 0.35, -r * 1.1], [r * 0.6, -r * 0.5], [r * 1.08, -0.15], [r * 1.08, 0.1]], seg, A); g.col(wall).lathe(0, 0, [[r, 0.1], [r * 0.97, h]], seg, A); g.col(BONE).lathe(0, 0, [[r, h * 0.42], [r * 1.07, h * 0.45], [r, h * 0.49]], seg, A).lathe(0, 0, [[r * 0.97, h - 0.1], [r * 1.22, h + 0.15], [r * 1.22, h + 0.3]], seg, A); g.col(roof).lathe(0, 0, BELL.map(([u, v]) => [u * r * 1.1, h + 0.28 + v * r * 1.9] as [number, number]), seg, A); finial(g, 0, h + 0.2 + r * 1.75, 0.05, r * 0.14); g.end();
  for (const a of [-0.9, 0, 0.9]) { frame(k, x + Math.sin(a) * r * 0.94, y, z + Math.cos(a) * r * 0.94, a); win(k, 0, h * 0.52, r * 0.5, h * 0.4, 0.06, { sill: false }); if (k.hi) win(k, 0, 0.35, r * 0.5, h * 0.3, 0.06, { sill: false }); done(k); }
}
/** One of the founders in a bell hat, hands folded round a handbell. */
export function founder(g: Geo, x: number, y: number, z: number, h: number, ry = 0, c: ColorRepresentation = BONE) {
  const n = g.n > 6 ? 14 : 8; g.at(x, y, z, ry, 0, 0, h / 10); g.col(c); g.loft(0, 0, [[2.6, 2.4, -1.6], [2.4, 2.2, -0.3], [2.6, 2.4, 0]], { cap: true }); const pk = g.pat; g.pat = 0.12; g.lathe(0, 0, [[2.1, 0], [1.75, 0.7], [1.5, 2.4], [1.35, 4.4], [1.5, 5.8], [1.35, 6.6], [0.6, 7.05], [0.5, 7.4]], n); for (let i = 0; i < 5; i++) g.tube([[(i - 2) * 0.62, 0.05, 2.0 - Math.abs(i - 2) * 0.24], [(i - 2) * 0.42, 2.4, 1.46 - Math.abs(i - 2) * 0.16], [(i - 2) * 0.34, 3.9, 1.33 - Math.abs(i - 2) * 0.13]], 0.13, 4); g.lathe(0, 0.1, [[0.3, 7.1], [0.66, 7.5], [0.72, 8], [0.55, 8.5]], 9); if (n > 8) { g.loft(0, 0.74, [[0.3, 0.12, 6.7], [0.42, 0.2, 7.2], [0.2, 0.2, 7.52]]); g.loft(0, 0.8, [[0.13, 0.16, 7.55], [0.06, 0.06, 8.0]]); for (const e of [-1, 1]) g.at(e * 0.3, 7.88, 0.76, e * 0.35).loft(0, 0, [[0.2, 0.05, -0.05], [0.24, 0.09, 0.03], [0.2, 0.04, 0.1]]).end(); g.lathe(0, 0, [[1.35, 6.5], [1.62, 6.3], [1.5, 6.75], [0.7, 7.15]], n); } g.lathe(0, 0.05, [[0.5, 8.1], [1.55, 7.95], [1.5, 8.1], [1.0, 8.5], [0.75, 9.1], [0.35, 9.6], [0, 10]], n);
  for (const s of [-1, 1]) g.tube([[s * 1.35, 6.2, 0], [s * 1.6, 5.0, 0.7], [s * 0.9, 4.3, 1.55], [s * 0.2, 4.4, 1.8]], 0.42, 6); g.col(GOLD).lathe(0, 1.95, [[0.62, 3.1], [0.46, 3.5], [0.4, 4], [0.1, 4.3]], 8); g.end(); g.pat = pk;
}
/** Hanging chain with lamps of living light and one flame in three. */
export function chain(k: Set3, a: P3, b: P3, sag: number, lamps: number, r = 0.07, every = 3) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = k.hi ? Math.max(6, Math.min(16, Math.round(L / 3))) : 6, pt = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; k.s.col('#4d4038').tube(Array.from({ length: n + 1 }, (_, i) => pt(i / n)), r, 3);
  for (let i = 1; i <= lamps; i++) { const p = pt(i / (lamps + 1)); lamp(k, p[0], p[1] - 0.2, p[2], 0.28 + k.r() * 0.16, i % every === 0); }
}
/** A bell-shaped lamp hanging from its crown at x,y,z. */
export function lamp(k: Set3, x: number, y: number, z: number, s = 0.35, flame = true) { const n = k.hi ? 6 : 4; k.f.pat = 2; k.s.pat = 0; k.s.col('#6b4a2c').lathe(x, z, [[s * 1.15, y - s * 1.5], [s * 0.85, y - s * 1.1], [s * 0.7, y - s * 0.5], [s * 0.2, y], [0.03, y + s * 0.6]], n); const g = flame ? k.f : k.g; g.col(flame ? '#ffb050' : '#7fe8cc', flame ? 2.6 : 1.7); g.lathe(x, z, [[0.01, y - s * 2.3], [s * 0.6, y - s * 1.9], [s * 0.7, y - s * 1.4], [s * 0.3, y - s * 0.9]], n > 4 ? 6 : 4); k.s.pat = 1; }
/** Standing lamp post, about 3.4 m. */
export function post(k: Set3, x: number, y: number, z: number, flame = true, h = 3.4) { const g = k.s; g.col(BONE).loft(x, z, [[0.34, 0.34, y], [0.26, 0.26, y + 0.5], [0.12, 0.12, y + 0.8]], { cap: false }); g.col('#5b4634').lathe(x, z, [[0.12, y + 0.7], [0.07, y + h * 0.6], [0.09, y + h]], 5); g.tube([[x, y + h, z], [x + 0.25, y + h + 0.35, z], [x + 0.6, y + h + 0.3, z], [x + 0.75, y + h, z]], 0.05, 4); lamp(k, x + 0.75, y + h - 0.1, z, 0.34, flame); }

/** Town house. Front faces +z; local origin at the middle of its foot. */
export function house(k: Set3, w: number, d: number, floors: number, o: { roof?: number; wall?: string; sides?: number[]; jetty?: number } = {}) {
  const { s, r } = k, fh = 3.5, wall = o.wall ?? r.pick(PLASTER), roof = r.pick(ROOF), jet = o.jetty ?? r.range(0.15, 0.5); let hw = w / 2, hd = d / 2, y = 0; const sides = o.sides ?? [0, 1, 2, 3], trim = wall === BONE ? CREAM : BONE;
  const each = (fn: (len: number, a: number) => void, z: () => number) => { for (const a of sides) { frame(k, 0, 0, 0, (a * Math.PI) / 2); fn(a % 2 ? hd * 2 : hw * 2, a); done(k); } void z; };
  s.col(r() < 0.4 ? BONE : r.pick(['#d8b98c', '#c9a27c', '#d5c3a0'])).loft(0, 0, [[hw + 0.5, hd + 0.5, -0.3], [hw + 0.45, hd + 0.45, 0.4], [hw + 0.12, hd + 0.12, 0.8], [hw, hd, 3.9]], { cap: false, dark: 0.7 }); each((len, a) => { const z = a % 2 ? hw : hd; if (a === 0) { s.col(trim); win(k, 0, 0.05, 1.9, 3.1, z + 0.1, { lit: 1, sill: false }); } else if (k.hi && len > 5) win(k, 0, 1.4, 1.1, 1.8, z + 0.13); }, () => 0); y = 3.9;
  for (let i = 1; i < floors; i++) {
    s.col(trim).course(0, y - 0.1, 0, hw, hd, 0.5, jet + 0.12); hw += jet; hd += jet; s.col(wall, i % 2 ? 1 : 0.94).loft(0, 0, [[hw, hd, y + 0.3], [hw * 0.985, hd * 0.985, y + fh]], { cap: false, dark: 0.85 });
    each((len, a) => { const z = (a % 2 ? hw : hd) * 0.992, n = a % 2 ? 1 : Math.max(1, Math.floor(len / 2.5)), big = i === 1 && a % 2 === 0; if (big && len > 5) { win(k, 0, y + 0.55, 1.5, 2.5, z, { frame: trim }); balcony(k, 0, y + 0.45, z, 3.2); for (const q of [-1, 1]) if (len > 7) win(k, q * len * 0.34, y + 0.95, 0.95, 1.9, z, { frame: trim, shutter: roof }); } else for (let j = 0; j < n; j++) if (r() < 0.9) win(k, ((j + 0.5) / n - 0.5) * len * 0.92, y + 0.95, 0.95, 1.9, z, { frame: trim, shutter: r() < 0.35 ? roof : undefined }); }, () => 0); y += fh;
  }
  const kind = o.roof ?? (r() < 0.62 ? 0 : 1); s.col(trim).course(0, y - 0.15, 0, hw, hd, 0.6, 0.45);
  if (kind === 0) hat(s, 0, y + 0.45, 0, hw * 0.98, hd * 0.98, Math.min(hw, hd) * r.range(1.3, 2.1), roof); else { s.col(trim).loft(0, 0, [[hw, hd, y + 0.4], [hw, hd, y + 1.2]]); dome(s, 0, y + 1.7, 0, Math.min(hw, hd) * 0.72, Math.min(hw, hd) * 1.25, k.hi ? 12 : 8, roof, roof === GREEN ? '#5f9a80' : trim); if (k.hi) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) finial(s, a * (hw - 0.3), y + 1.15, b * (hd - 0.3), 0.22); }
  return { hw, hd, h: y };
}
/** Round tower on a flared foot, with a belfry and a bell roof. */
export function tower(k: Set3, r0: number, h: number, o: { wall?: string; roof?: string; seg?: number; broken?: boolean; bell?: boolean; bands?: number } = {}) {
  const { s, r } = k, seg = o.seg ?? (k.hi ? 14 : 8), wall = o.wall ?? r.pick(PLASTER), roof = o.roof ?? r.pick(ROOF), H = h * 0.72, nb = o.bands ?? Math.max(2, Math.round(H / 7)), rad = (y: number) => r0 * (1 - 0.2 * (y / H)) + r0 * 0.45 * Math.pow(Math.max(0, 1 - y / (H * 0.16)), 2);
  const prof: [number, number][] = [[rad(0), -0.6]]; for (const y of [0, 0.03, 0.07, 0.12, 0.18]) prof.push([rad(y * H), y * H]); s.col(BONE).lathe(0, 0, prof, seg, { dark: 0.7 });
  for (let i = 0; i < nb; i++) { const a = H * (0.18 + (0.82 * i) / nb), b = H * (0.18 + (0.82 * (i + 1)) / nb); s.col(i % 2 ? wall : BONE).lathe(0, 0, [[rad(a), a], [rad(b), b]], seg, { dark: 0.86 }); s.col(CREAM).lathe(0, 0, [[rad(b), b - 0.35], [rad(b) + 0.35, b - 0.1], [rad(b) + 0.35, b + 0.12], [rad(b), b + 0.3]], seg); const n = k.hi ? 4 : 3; for (let j = 0; j < n; j++) { const t = (j / n) * Math.PI * 2 + i * 0.6; frame(k, Math.sin(t) * rad((a + b) / 2) * 0.985, (a + b) / 2 - 1.3, Math.cos(t) * rad((a + b) / 2) * 0.985, t); win(k, 0, 0, Math.min(1.1, r0 * 0.36), 2.4, 0.04); done(k); } }
  if (o.broken) { const R = rad(H), n = seg; for (let j = 0; j < n; j++) { const t0 = (j / n) * Math.PI * 2, q = 1 + 4.5 * Math.max(0, Math.sin(t0 * 1 + 1)) * (0.6 + 0.4 * r()); s.col(j % 2 ? wall : BONE).lathe(0, 0, [[R, H], [R, H + q], [R - 0.7, H + q * 0.93], [R - 0.7, H - 1]], 1, { a0: t0, a1: t0 + (Math.PI * 2) / n }); } s.col(DARK).lathe(0, 0, [[R - 0.6, H - 0.6], [0, H - 0.9]], seg); return; }
  const R = rad(H), B = h * 0.13, G = R * 1.28; s.col(BONE).lathe(0, 0, [[R, H - 1.4], [R * 1.08, H - 0.7], [G, H], [G * 1.05, H + 0.15], [G * 1.05, H + 1.15], [G * 0.98, H + 1.2], [G * 0.98, H + 0.3], [0, H + 0.3]], seg);
  const nc = k.hi ? 8 : 5; s.col(CREAM); for (let j = 0; j < nc; j++) { const t = ((j + 0.5) / nc) * Math.PI * 2; s.at(0, H + 0.3, 0, t); const w = 2 * R * 0.86 * Math.tan(Math.PI / nc); s.at(0, 0, R * 0.86); s.arch(w, B, w * 0.68, B * 0.55, B * 0.36, 0.5, { band: 0.16, back: k.hi }); s.end(); s.end(); }
  if (o.bell !== false) { s.col('#9a6a34').lathe(0, 0, BELL.map(([u, v]) => [u * R * 0.42, H + 0.3 + B * 0.32 + v * R * 0.8] as [number, number]), 9); k.f.col('#ff9a3c', 1.4).lathe(0, 0, [[R * 0.8, H + 0.36], [0, H + 0.36]], 8); }
  dome(s, 0, H + 0.4 + B, 0, R * 0.98, h * 0.2, seg, roof, roof === VERM ? CREAM : roof === GREEN ? '#5f9a80' : BONE);
}
/** Arched bridge from a to b, level decks joined by a gentle hump. Returns length and heading. */
export function bridge(k: Set3, a: P3, b: P3, w = 2.6, o: { arches?: number; drop?: number; wall?: ColorRepresentation; piers?: number } = {}) {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), n = o.arches ?? Math.max(1, Math.round(L / 9)), bw = L / n, H = o.drop ?? Math.min(6, bw * 0.8), g = k.s, dy = b[1] - a[1];
  g.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, ry, 0, Math.atan2(dy, L)); g.col(o.wall ?? BONE); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * bw; for (const s of [0, 1]) { g.at(x, -H, 0, s * Math.PI); g.at(0, 0, w / 2); g.arch(bw, H, bw * 0.74, H * 0.3, H * 0.5, s ? 0.01 : w, { band: 0.22, proud: 0.12, y0: 0 }); g.end(); g.end(); } if (i) { const p = o.piers ?? 0; g.loft(x - bw / 2, 0, [[bw * 0.06, w * 0.3, -H - 2.2 - p], [bw * 0.13, w * 0.5, -H - 0.4], [bw * 0.13, w * 0.52, -H + 0.1]], { base: true }); } }
  g.quad([-L / 2, 0, -w / 2], [L / 2, 0, -w / 2], [L / 2, 0, w / 2], [-L / 2, 0, w / 2], 0, 1, 0); g.col(CREAM); for (const s of [-1, 1]) { g.loft(0, s * (w / 2 + 0.05), [[L / 2, 0.22, -0.25], [L / 2, 0.3, 0], [L / 2, 0.16, 0.12], [L / 2, 0.14, 0.75], [L / 2, 0.24, 0.85], [L / 2, 0.2, 1]]); for (let i = 0; i <= n; i++) g.loft(-L / 2 + i * bw, s * (w / 2 + 0.05), [[0.3, 0.3, 0], [0.26, 0.26, 1.3], [0.36, 0.36, 1.4], [0.05, 0.05, 2]]); } g.end(); return { L, ry };
}
/** Balustrade along x, centred, foot at y 0. */
export function rail(g: Geo, L: number, step = 1.1) { g.col(BONE).loft(0, 0, [[L / 2, 0.24, 0], [L / 2, 0.18, 0.18]]).loft(0, 0, [[L / 2, 0.13, 0.82], [L / 2, 0.24, 0.92], [L / 2, 0.2, 1.08]], { base: true }); const n = Math.max(1, Math.round(L / step)); for (let i = 0; i < n; i++) g.loft(-L / 2 + ((i + 0.5) * L) / n, 0, [[0.07, 0.07, 0.15], [0.16, 0.13, 0.4], [0.07, 0.07, 0.82]], { cap: false }); const m = Math.max(1, Math.round(L / 8)); for (let i = 0; i <= m; i++) g.loft(-L / 2 + (i * L) / m, 0, [[0.34, 0.34, 0], [0.3, 0.3, 1.2], [0.4, 0.4, 1.32], [0.3, 0.3, 1.5], [0.05, 0.05, 1.95]]); }
/** Steps between two points along z; x0..x1 wide. Both walls go down to `foot`. */
export function flight(k: Set3, x0: number, x1: number, zA: number, yA: number, zB: number, yB: number, o: { foot?: number; rise?: number; walls?: boolean; rail?: number[]; tread?: ColorRepresentation } = {}) {
  const g = k.s, n = Math.max(2, Math.round(Math.abs(yB - yA) / (o.rise ?? (k.hi ? 0.35 : 0.7)))), dz = (zB - zA) / n, dy = (yB - yA) / n, f = o.foot ?? Math.min(yA, yB) - 0.3, out = Math.sign(dz) * -Math.sign(dy);
  for (let i = 0; i < n; i++) { const z = zA + i * dz, y = yA + (i + 1) * dy; const top = dy < 0 ? y : y; g.col(i % 2 ? '#d3c6a6' : '#c6b795'); if (o.tread && i % 6 === 0) g.col(o.tread); g.quad([x0, top, z], [x1, top, z], [x1, top, z + dz], [x0, top, z + dz], 0, 1, 0); const zr = dy < 0 ? z : z; g.col('#a99a7c'); g.quad([x0, y, zr], [x1, y, zr], [x1, y - dy, zr], [x0, y - dy, zr], 0, 0, out); }
  if (o.walls !== false) { g.col(BONE); for (const [x, s] of [[x0, -1], [x1, 1]]) { const m = 4; for (let i = 0; i < m; i++) { const a = i / m, b = (i + 1) / m; g.quad([x, f, lerp(zA, zB, a)], [x, f, lerp(zA, zB, b)], [x, lerp(yA, yB, b), lerp(zA, zB, b)], [x, lerp(yA, yB, a), lerp(zA, zB, a)], s, 0, 0, 0.75, 1); } } }
  for (const x of o.rail ?? []) { g.col(CREAM); const W = 0.26, sl = (y: number) => [[x - W, zA, yA + y], [x + W, zA, yA + y], [x + W, zB, yB + y], [x - W, zB, yB + y]].map(([X, Z, Y]) => [X, Y, Z] as P3); const A = sl(1.02), B = sl(-0.2); g.quad(A[0], A[1], A[2], A[3], 0, 1, 0); g.quad(A[0], A[3], B[3], B[0], -1, 0, 0); g.quad(A[1], A[2], B[2], B[1], 1, 0, 0); const m = Math.max(2, Math.round(Math.abs(zB - zA) / 6)); for (let i = 0; i <= m; i++) { const t = i / m, y = lerp(yA, yB, t), z = lerp(zA, zB, t); g.loft(x, z, [[0.42, 0.42, y - 0.6], [0.36, 0.36, y + 1.3], [0.48, 0.48, y + 1.45], [0.36, 0.36, y + 1.62], [0.06, 0.06, y + 2.15]]); } }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** One bay of a retaining wall, 8 m wide, facing +z. Three storeys that step back. H total. */
export function bay(k: Set3, H: number, kind: number, o: { walk?: number; bare?: boolean } = {}) {
  const { s, f, r } = k, W = 8, a = H * 0.34, b = H * 0.32, D0 = o.walk ?? 4, z0 = D0, z1 = D0 - 1.3, z2 = D0 - 2.7, wall = r.pick(PLASTER), wall2 = r.pick(PLASTER), roof = r.pick(ROOF);
  if (o.bare) { s.col(r() < 0.5 ? BONE : wall).quad([-4, 0, 0.3], [4, 0, 0.3], [4, H, 0.3], [-4, H, 0.3], 0, 0, 1, 0.75, 1); for (const v of [0.3, 0.55, 0.78]) { s.col(CREAM).loft(0, 0.3, [[4, 0.02, H * v - 0.9], [4, 0.3, H * v - 0.6], [4, 0.3, H * v - 0.4], [4, 0.1, H * v - 0.35]]); for (const q of [-2, 2]) win(k, q, H * v, 1.2, 2.8, 0.3); } s.col(CREAM).loft(0, 0.3, [[W / 2, 0.1, H - 0.9], [W / 2, 0.7, H - 0.45], [W / 2, 0.7, H - 0.15], [W / 2, 0.5, H]]); s.col(BONE).loft(-4, 0.4, [[0.6, 0.5, 0], [0.45, 0.35, H - 1]]); return; }
  const n0 = s.n; if (n0 > 6) s.n = 6;
  if (kind === 3) { // one great arch through two storeys
    const h = a + b; s.at(0, 0, z0 - 0.5); s.col(BONE).arch(W, h, 5.8, h * 0.58, h * 0.3, D0 - 0.6, { band: 0.55, proud: 0.35, bandCol: CREAM }); s.end(); s.col('#8d8069').quad([-3, 0, 0.12], [3, 0, 0.12], [3, h, 0.12], [-3, h, 0.12], 0, 0, 1, 0.6, 0.9);
    if (r() < 0.6) founder(s, 0, 1.6, 1.8, h * 0.55, 0, r() < 0.5 ? BONE : '#8fa08a'); else { frame(k, 0, 0, 0.15); win(k, 0, 0, 2.6, 4.6, 0, { sill: false, lit: 1 }); win(k, -1.5, h * 0.45, 1, 2.4); win(k, 1.5, h * 0.45, 1, 2.4); done(k); } chain(k, [0, h * 0.86, z0 - 1.6], [0, h * 0.86 - 0.01, z0 - 1.5], 0, 0); s.col('#4d4038').tube([[0, h * 0.86, z0 - 1.6], [0, h * 0.62, z0 - 1.6]], 0.05, 3); lamp(k, 0, h * 0.62, z0 - 1.6, 0.8, r() < 0.5);
    s.col(BONE).quad([-4, h, z0 - 0.5], [4, h, z0 - 0.5], [4, h, 0], [-4, h, 0], 0, 1, 0); s.col(CREAM).loft(0, z0 - 0.45, [[W / 2, 0.1, h - 0.6], [W / 2, 0.55, h - 0.2], [W / 2, 0.55, h + 0.1], [W / 2, 0.3, h + 0.2]]);
  } else {
    s.at(0, 0, z0); s.col(BONE).arch(W, a, 5.6, a * 0.45, a * 0.36, D0 - 0.4, { band: 0.4, proud: 0.2, bandCol: kind === 1 ? wall : CREAM }); s.end(); s.col('#9d8f76').quad([-4, 0, 0.35], [4, 0, 0.35], [4, a, 0.35], [-4, a, 0.35], 0, 0, 1, 0.55, 0.8); win(k, -1.5, 0, 1.5, 3, 0.4, { sill: false, lit: 1 }); win(k, 1.3, 1.3, 1.6, 1.9, 0.4); if (r() < 0.5) { s.col('#4d4038').tube([[0, a * 0.8, z0 - 1.5], [0, a * 0.62, z0 - 1.5]], 0.04, 3); lamp(k, 0, a * 0.62, z0 - 1.5, 0.42, true); }
    s.col(CREAM).loft(0, z0, [[W / 2, 0.02, a - 0.7], [W / 2, 0.45, a - 0.25], [W / 2, 0.45, a + 0.05], [W / 2, 0.2, a + 0.12]], {}); s.col(BONE).quad([-4, a + 0.05, z0], [4, a + 0.05, z0], [4, a + 0.05, z1 - 0.5], [-4, a + 0.05, z1 - 0.5], 0, 1, 0);
    // middle storey
    s.col(wall).quad([-4, a, z1], [4, a, z1], [4, a + b, z1 - 0.12], [-4, a + b, z1 - 0.12], 0, 0, 1, 0.8, 1); s.col(CREAM).loft(0, z1 - 0.1, [[W / 2, 0.02, a + b - 0.6], [W / 2, 0.42, a + b - 0.2], [W / 2, 0.42, a + b], [W / 2, 0.15, a + b + 0.15]]); s.col(BONE).quad([-4, a + b, z1], [4, a + b, z1], [4, a + b, 0], [-4, a + b, 0], 0, 1, 0);
    if (kind === 1) { oriel(k, 0, a + b * 0.42, z1 - 0.1, 1.7, b * 0.62, wall2, roof); win(k, -2.9, a + b * 0.34, 0.9, 2.3, z1); win(k, 2.9, a + b * 0.34, 0.9, 2.3, z1); } else if (kind === 2) for (let j = 0; j < 6; j++) win(k, ((j % 3) - 1) * 2.3, a + (j < 3 ? 1 : b * 0.54), 1.05, 2.3, z1 - 0.04, { frame: CREAM }); else { win(k, 0, a + b * 0.2, 1.7, b * 0.5, z1, { frame: CREAM }); balcony(k, 0, a + b * 0.17, z1, 4.4); win(k, -2.8, a + b * 0.3, 1, 2.5, z1, { shutter: roof }); win(k, 2.8, a + b * 0.3, 1, 2.5, z1, { shutter: roof }); }
  }
  // top storey: a blind arcade
  const y = a + b, h = H - y, n = 3; if (!k.hi) { s.col(kind === 2 ? wall2 : BONE).quad([-4, y, z2], [4, y, z2], [4, H - 0.6, z2], [-4, H - 0.6, z2], 0, 0, 1); for (let j = 0; j < n; j++) win(k, (j - 1) * 2.67, y + 0.3, 1.6, h * 0.7, z2, { sill: false }); } else for (let j = 0; j < n; j++) { s.at((j - 1) * (W / n), y, z2); s.col(kind === 2 ? wall2 : BONE).arch(W / n, h - 0.6, 1.7, h * 0.42, h * 0.3, 0.8, { band: 0.18, proud: 0.12 }); s.end(); f.col('#ff9a3c', r() < 0.55 ? 1.3 + r() : 0.1); f.at((j - 1) * (W / n), y, z2 - 0.78); f.pane(1.7, h * 0.42, h * 0.3); f.end(); }
  s.col(CREAM).loft(0, z2 - 0.4, [[W / 2, 0.42, H - 0.9], [W / 2, 1.0, H - 0.45], [W / 2, 1.0, H - 0.15], [W / 2, 0.8, H]]); if (k.hi) { s.col(BONE); for (let j = 0; j < 8; j++) s.loft(-3.5 + j, z2 + 0.25, [[0.12, 0.05, H - 1.3], [0.16, 0.3, H - 0.6]], { cap: false }); }
  // pier between bays, a flying foot and a little bell hat
  s.col(BONE).loft(-W / 2, z0 / 2 + 0.3, [[1.0, z0 / 2 + 0.9, 0], [0.85, z0 / 2 + 0.6, 1.2], [0.75, z0 / 2 + 0.25, a], [0.6, z0 / 2 - 0.3, a + b], [0.5, z0 / 2 - 0.9, H - 1]], { dark: 0.7 }); hat(s, -W / 2, a + b * 0.55, z0 - 0.1, 0.8, 0.8, 2.6, kind === 1 ? roof : GREEN, k.hi); s.col(BONE).loft(-W / 2, z0 - 0.1, [[0.62, 0.7, a * 0.8], [0.72, 0.75, a + b * 0.52]], { cap: false }); s.n = n0;
}

/** Market stall with a scalloped awning and what was still on it. */
export function stall(k: Set3, x: number, y: number, z: number, ry: number) {
  const { s, r } = k, a = r.pick([VERM, OCHRE, GREEN]), p = s.pat; s.pat = 0; s.at(x, y, z, ry); s.col('#7a4a2e'); for (const [q, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.tube([[q * 1.5, 0, e * 0.9], [q * 1.5, e < 0 ? 3 : 2.5, e * 0.9]], 0.07, 4); s.loft(0, 0, [[1.6, 0.8, 0.75], [1.65, 0.85, 0.9]], { base: true }); s.loft(0, 0, [[1.4, 0.6, 0.1], [1.4, 0.6, 0.18]], { base: true });
  for (let i = 0; i < 7; i++) { const u = -1.75 + i * 0.5, c = i % 2 ? CREAM : a; s.col(c); for (const o of [1, -1]) { s.col(c, o > 0 ? 1 : 2.2); s.quad([u, 3.12, -1.05], [u + 0.5, 3.12, -1.05], [u + 0.5, 2.5, 1.25], [u, 2.5, 1.25], 0, o, 0.3 * o); } s.col(c); s.quad([u, 2.5, 1.25], [u + 0.5, 2.5, 1.25], [u + 0.36, 2.16, 1.27], [u + 0.14, 2.16, 1.27], 0, 0, 1); }
  for (let i = 0; i < 7; i++) { const u = -1.3 + i * 0.43; urn(s, u, 0.9, r.range(-0.4, 0.4), r.range(0.25, 0.5), r.pick(['#a4673f', OCHRE, GREEN, CREAM, VERM])); } s.end(); s.pat = p; lamp(k, x, y + 2.75, z, 0.3, true);
}
export function urn(g: Geo, x: number, y: number, z: number, h: number, c: ColorRepresentation) { g.col(c).lathe(x, z, [[h * 0.2, y], [h * 0.42, y + h * 0.4], [h * 0.36, y + h * 0.7], [h * 0.15, y + h * 0.88], [h * 0.24, y + h]], 7); }
/** Stone bench with bell feet. */
export function bench(g: Geo, x: number, y: number, z: number, ry: number) { g.at(x, y, z, ry); g.col(CREAM); for (const q of [-0.8, 0.8]) g.loft(q, 0, [[0.24, 0.3, 0], [0.13, 0.2, 0.2], [0.18, 0.26, 0.42]], { cap: false }); g.loft(0, 0, [[1.2, 0.3, 0.42], [1.25, 0.34, 0.48], [1.22, 0.31, 0.56]], { base: true }); g.end(); }
