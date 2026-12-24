/** The Foundry: where nine generations poured their bells. The warmest room in the world, when the sea lets it be. */
import { InstancedMesh, Matrix4, MeshBasicMaterial, type BufferGeometry } from 'three';
import { wet } from '../sea';
import type { Kit } from '../kit';
import { bellGeometry } from '../bells';
import { Geo, solids, type P3 } from './city-geo';
import { BELL, BONE, CREAM, DARK, GOLD, GREEN, OCHRE, VERM, chain, dome, done, finial, flight, founder, frame, lamp, rail, win, type Set3 } from './city-arch';
import { at, merge, rng, type WorldContext } from '../../../src/core';

const X = 112, Y = -47, Z = -128, W = 16.5, L = 23, SP = 11.5, RISE = 10.5; // half width, half length, vault spring, vault rise
const vault = (x: number, grow = 0) => { const a = Math.min(1, Math.abs(x) / (W + grow)); return SP + (RISE + grow) * (0.72 * Math.sqrt(1 - a * a) + 0.28 * Math.pow(1 - a, 2)); };
const PIT = { x0: -9, x1: 6, z0: -11, z1: 9, y: -2.95 };

/** Outer shell and the big things that show from far off. `k` is the terrace chunk. */
export function foundryShell(k: Set3) {
  const { s } = k, V: [number, number][] = [], N = k.hi ? 20 : 12; for (let i = 0; i <= N; i++) { const x = -Math.cos((i / N) * Math.PI) * W; V.push([x, vault(x)]); }
  frame(k, X, Y, Z);
  // podium
  s.col(BONE).loft(0, 0, [[W + 1.6, L + 1.2, -3.2], [W + 1.4, L + 1.0, -0.7], [W + 1.7, L + 1.3, -0.45], [W + 1.7, L + 1.3, -0.2], [W + 1.5, L + 1.1, 0]], { cap: false, dark: 0.7 });
  // roof: tiled outside, ribbed plaster inside
  const bays = 5, bl = (L * 2) / bays; for (let b = 0; b < bays; b++) for (let i = 0; i < N; i++) {
    const z0 = -L + b * bl, z1 = z0 + bl, [x0, y0] = V[i], [x1, y1] = V[i + 1], g = 1.06, m = (x0 + x1) / 2, up = (y0 + y1) / 2 - SP + 3; s.col((i + b) % 7 === 0 ? '#a8391f' : VERM); s.quad([x0 * g, y0 + 0.9, z0], [x1 * g, y1 + 0.9, z0], [x1 * g, y1 + 0.9, z1], [x0 * g, y0 + 0.9, z1], m, up, 0);
    s.col(Math.abs(m) > 11 ? '#b98d68' : Math.abs(m) > 5 ? '#d8c6a4' : '#c9ac84'); s.quad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], -m, -up, 0);
  }
  for (let b = 0; b <= bays; b++) { const z = -L + b * bl; s.at(0, 0, z); s.col(CREAM); const R = V.map(([x, y]) => [x * 0.955, y - 0.75] as [number, number]); for (const q of [-1, 1]) for (let i = 0; i < N; i++) s.quad([V[i][0], V[i][1], q * 0.55], [V[i + 1][0], V[i + 1][1], q * 0.55], [R[i + 1][0], R[i + 1][1], q * 0.45], [R[i][0], R[i][1], q * 0.45], 0, 0, q); for (let i = 0; i < N; i++) s.quad([R[i][0], R[i][1], -0.45], [R[i + 1][0], R[i + 1][1], -0.45], [R[i + 1][0], R[i + 1][1], 0.45], [R[i][0], R[i][1], 0.45], -(R[i][0] + R[i + 1][0]) / 2, -4, 0); s.col(GOLD); for (let i = 0; i < N; i++) { const g = 1.09; for (const q of [-1, 1]) s.quad([V[i][0] * g, V[i][1] + 1.35, q * 0.4], [V[i + 1][0] * g, V[i + 1][1] + 1.35, q * 0.4], [V[i + 1][0] * g, V[i + 1][1] + 0.85, q * 0.6], [V[i][0] * g, V[i][1] + 0.85, q * 0.6], 0, 0, q); s.quad([V[i][0] * g, V[i][1] + 1.35, -0.4], [V[i + 1][0] * g, V[i + 1][1] + 1.35, -0.4], [V[i + 1][0] * g, V[i + 1][1] + 1.35, 0.4], [V[i][0] * g, V[i][1] + 1.35, 0.4], V[i][0] + V[i + 1][0], V[i][1], 0); } s.end();
    for (const q of [-1, 1]) { s.col(BONE).loft(q * (W + 0.9), z, [[1.2, 0.95, -3.2], [1.0, 0.85, 0], [0.8, 0.7, 7], [0.55, 0.6, SP + 1.5]], { dark: 0.7 }); s.col(CREAM).loft(q * (W + 0.7), z, [[1.0, 0.95, SP + 1.4], [1.15, 1.1, SP + 1.7], [0.9, 0.9, SP + 2]]); finial(s, q * (W + 0.7), SP + 2, z, 0.42); s.col(CREAM).loft(q * (W - 0.4), z, [[0.75, 0.75, 0], [0.55, 0.55, 0.9], [0.45, 0.45, 9.8], [0.8, 0.75, 10.8], [0.95, 0.8, 11.4]], { dark: 0.8 }); } }
  // ridge bells
  for (let b = 0; b < bays; b++) finial(s, 0, SP + RISE + 1.1, -L + (b + 0.5) * bl, 0.55);
  // east side: five open arches to the trench
  for (let b = 0; b < bays; b++) { const z = -L + (b + 0.5) * bl; s.at(W, 0, z, Math.PI / 2); s.col('#d3ab72').arch(bl, SP + 0.6, 6.8, 5.2, 4.4, 1.3, { band: 0.55, proud: 0.32, bandCol: CREAM, back: true }); s.end(); s.at(-W, 0, z, -Math.PI / 2); s.col(OCHRE).quad([-bl / 2, -3, 0], [bl / 2, -3, 0], [bl / 2, SP + 0.6, 0], [-bl / 2, SP + 0.6, 0], 0, 0, 1, 0.7, 1); s.end(); s.at(-W + 0.05, 0, z, Math.PI / 2); s.col('#a4765c').quad([-bl / 2, 0, 0], [bl / 2, 0, 0], [bl / 2, SP + 0.6, 0], [-bl / 2, SP + 0.6, 0], 0, 0, 1, 0.55, 1); s.end(); frame(k, -W, 5.6, z, Math.PI / 2); for (const q of [-2.4, 0, 2.4]) win(k, q, q ? 0 : 0.6, 1.3, q ? 3.4 : 4, 0.08, { lit: 1, frame: CREAM }); done(k); }
  // gables
  for (const q of [1, -1]) { s.at(0, 0, q * L, q > 0 ? 0 : Math.PI); const open = q > 0; s.col('#dcae72'); s.arch(W * 2, (x) => vault(x, 0.3) + 0.2, open ? 11 : 9, open ? 6.5 : 5, open ? 5.2 : 4.4, 1.3, { band: 0.9, proud: 0.5, bandCol: VERM, back: true, y0: 0 }); s.col(CREAM); s.band(V.map(([x, y]) => [x, y] as [number, number]), 1.1, 0.5, -0.6); for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) { s.col(CREAM).loft(e * (7.4 + i * 3.3), 0.25, [[0.5, 0.4, 0], [0.36, 0.28, 0.7], [0.32, 0.24, 9.6 - i * 0.3], [0.5, 0.45, 10.2 - i * 0.3]]); } s.col(CREAM).loft(e * 10.9, 0.2, [[4.6, 0.1, 9.6], [4.6, 0.5, 10], [4.6, 0.5, 10.4], [4.6, 0.2, 10.5]], { base: true }); s.pat = 0; for (let i = 0; i < 6; i++) { const z = 0.42 + i * 0.07; s.col(i % 2 ? VERM : GREEN).lathe(e * (7.2 + i * 1.32), 0.1, BELL.map(([u, v]) => [u * z, 10.62 + v * z * 1.5] as [number, number]), 10, { a0: 0, a1: Math.PI }); } s.pat = 1; } if (!open) { founder(s, 0, 0.6, 0.6, 7.4, 0, CREAM); founder(s, 0, 0.6, -2.4, 8.2, Math.PI, CREAM); s.col('#a89878').quad([-5, 0, -1.2], [5, 0, -1.2], [5, 10, -1.2], [-5, 10, -1.2], 0, 0, 1); s.quad([-5, 0, -1.25], [5, 0, -1.25], [5, 10, -1.25], [-5, 10, -1.25], 0, 0, -1); } s.end();
    frame(k, 0, 0, q * L, q > 0 ? 0 : Math.PI); for (const [x, y, w, h] of [[0, 13.6, 2.2, 5.4], [-3.3, 12.6, 1.6, 4.4], [3.3, 12.6, 1.6, 4.4], [-10.6, 5, 1.5, 4], [10.6, 5, 1.5, 4], [-10.6, 0.8, 1.5, 3], [10.6, 0.8, 1.5, 3], [-6.4, 12.4, 1.2, 3], [6.4, 12.4, 1.2, 3]]) win(k, x, y, w, h, 0.04, { lit: 1, frame: VERM }); done(k); frame(k, 0, 0, q * (L - 1.36), q > 0 ? Math.PI : 0); for (const [x, y, w, h] of [[0, 13.6, 2.2, 5.4], [-3.3, 12.6, 1.6, 4.4], [3.3, 12.6, 1.6, 4.4], [-10.6, 5, 1.5, 4], [10.6, 5, 1.5, 4]]) win(k, x, y, w, h, 0.04, { lit: 1, frame: VERM }); done(k); }
  founder(s, -8.7, -0.05, L + 3.4, 6.4); founder(s, 8.7, -0.05, L + 3.4, 6.4);
  // chimneys of the three furnaces
  for (const [z, h] of [[-13.8, 34], [-4.6, 41], [4.6, 30]]) { s.at(-W - 0.3, 0, z); s.col('#b5623a').lathe(0, 0, [[2.4, -3], [2.2, 4], [1.7, 9], [1.45, h * 0.6], [1.3, h - 3]], k.hi ? 12 : 8, { rib: 0.04, alt: OCHRE }); s.col(CREAM).lathe(0, 0, [[1.3, h - 3], [1.9, h - 2.2], [1.9, h - 1.6], [1.4, h - 1.3], [1.4, h], [1.75, h + 0.4], [1.3, h + 0.5], [1.1, h - 0.5]], k.hi ? 12 : 8); for (const y of [h * 0.35, h * 0.6]) s.lathe(0, 0, [[1.5, y], [1.95, y + 0.3], [1.95, y + 0.6], [1.45, y + 0.9]], k.hi ? 12 : 8); s.end(); k.f.pat = 2; k.f.at(-W - 0.3, 0, z); k.f.col('#ff6a24', 2).lathe(0, 0, [[1.2, h + 0.1], [0, h + 0.3]], 7); k.f.end(); }
  // the lantern over the hanging bell
  s.at(-2, SP + RISE + 0.3, 0); s.col(CREAM).lathe(0, 0, [[3.6, -1.4], [3.2, 0.5], [3.5, 0.8], [2.9, 1]], 12); for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; s.at(0, 1, 0, t); s.at(0, 0, 2.55); s.col(CREAM).arch(2.1, 4, 1.4, 2, 1.4, 0.4, { band: 0.12 }); s.end(); s.end(); } s.end(); k.f.at(-2, SP + RISE + 1.2, 0); k.f.col('#ffa040', 1.6).lathe(0, 0, [[2.2, 0], [2.2, 3.6]], 8); k.f.end(); dome(s, -2, SP + RISE + 5.5, 0, 2.9, 5.5, k.hi ? 16 : 8, GREEN, '#5f9a80');
  done(k);
  // steps up from the plaza, balcony over the trench
  flight(k, X - 6.5, X + 6.5, Z + L + 8.8, -50, Z + L + 1, Y, { foot: -50, rail: [X - 6.8, X + 6.8], tread: '#c98264' });
  s.col(BONE); s.at(X + W + 3.6, Y, Z); s.loft(0, 0, [[1.2, 13, -5], [2.4, 14, -1.2], [2.9, 14.4, -0.6], [2.9, 14.4, 0]], { base: true }); s.end(); s.at(X + W + 6.2, Y, Z, Math.PI / 2); rail(s, 28); s.end(); for (const q of [-1, 1]) { s.at(X + W + 3.8, Y, Z + q * 14.1); rail(s, 4.8); s.end(); }
}
export function foundrySolids(ctx: WorldContext) {
  const b = solids(ctx), at = (x: number, y: number, z: number, w: number, h: number, d: number, tag = 'stone') => b.box(X + x, Y + y, Z + z, w, h, d, 0, tag), P = PIT, w1 = W + 1.5, l1 = L + 1.1;
  // floor round the pit
  at((-w1 + P.x0) / 2, -3.1, 0, w1 + P.x0, 3.1, l1 * 2); at((w1 + P.x1) / 2, -3.1, 0, w1 - P.x1, 3.1, l1 * 2); at((P.x0 + P.x1) / 2, -3.1, (P.z1 + l1) / 2, P.x1 - P.x0, 3.1, l1 - P.z1); at((P.x0 + P.x1) / 2, -3.1, (P.z0 - l1) / 2, P.x1 - P.x0, 3.1, l1 + P.z0);
  b.ramp([X + 3.8, Y, Z + P.z1 + 0.05], [X + 3.8, Y + P.y, Z + 3.6], 3.2);
  at(-W, 0, 0, 1, SP, L * 2); at(0, 0, -L + 0.6, W * 2, 22, 1.2); for (const q of [-1, 1]) at(q * 11, 0, L - 0.6, 11, 22, 1.2); at(0, 11.6, L - 0.6, 12, 10, 1.2); for (let i = 0; i <= 5; i++) { const z = -L + (i * L * 2) / 5; at(W - 0.2, -3, z, 1.9, 15, 2.4); at(-W + 0.3, 0, z, 1.6, 12, 1.4); } at(W, 9.8, 0, 1.3, 2.4, L * 2);
  for (const q of [-1, 1]) { const n = 5; for (let i = 0; i < n; i++) { const x0 = q * W * Math.cos((i / n) * Math.PI / 2), x1 = q * W * Math.cos(((i + 1) / n) * Math.PI / 2), y0 = vault(x0), y1 = vault(x1); b.ramp([X + x0, Y + y0 + 0.5, Z], [X + x1, Y + y1 + 0.5, Z], L * 2 + 1); } }
  b.ramp([X, -50, Z + L + 9.2], [X, Y, Z + L + 0.9], 13); at(W + 3.6, -1, 0, 5.8, 1, 28.8); at(W + 6.3, 0, 0, 0.4, 1.1, 28.8);
  // gallery on the west side, its stair, and the ringer's walk out to the bell
  at(-W + 2.2, 4.1, -5.2, 3.6, 0.4, 32.6, 'wood'); at(-W + 4, 4.5, -8.9, 0.16, 1, 25.2, 'wood'); at(-W + 4, 4.5, 8.7, 0.16, 1, 4.8, 'wood'); b.ramp([X - W + 2.1, Y, Z + L - 3.6], [X - W + 2.1, Y + 4.5, Z + 11.1], 2.6, 'wood'); at((-W + 4 - 0.6) / 2, 4.1, 5.0, W - 4 + 0.8, 0.4, 2.3, 'wood'); at(-6, 4.5, 6.15, 12, 1, 0.12, 'wood');
}
/** Things you see from the terrace through the open arches. */
export function foundryHall(k: Set3) {
  const { s, f } = k, P = PIT; frame(k, X, Y, Z);
  // floor with runners inlaid from the crucible to every mould
  const F = (x0: number, z0: number, x1: number, z1: number, y = 0) => { const nx = Math.ceil((x1 - x0) / 4), nz = Math.ceil((z1 - z0) / 4); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { s.col((i + j) % 2 ? '#a8896a' : '#b89a78'); const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * j) / nz, d = z0 + ((z1 - z0) * (j + 1)) / nz; s.quad([a, y, c], [b, y, c], [b, y, d], [a, y, d], 0, 1, 0); } };
  F(-W - 1.4, -L - 1, P.x0, L + 1); F(P.x1, -L - 1, W + 1.4, L + 1); F(P.x0, -L - 1, P.x1, P.z0); F(P.x0, P.z1, P.x1, L + 1); s.mottle = 0.35; s.col('#6b4d38').quad([P.x0, P.y, P.z0], [P.x1, P.y, P.z0], [P.x1, P.y, P.z1], [P.x0, P.y, P.z1], 0, 1, 0); s.mottle = 0.2;
  s.col('#8a6a50'); s.quad([P.x0, P.y, P.z0], [P.x1, P.y, P.z0], [P.x1, 0, P.z0], [P.x0, 0, P.z0], 0, 0, 1, 0.6, 1); s.quad([P.x0, P.y, P.z1], [P.x1, P.y, P.z1], [P.x1, 0, P.z1], [P.x0, 0, P.z1], 0, 0, -1, 0.6, 1); s.quad([P.x0, P.y, P.z0], [P.x0, P.y, P.z1], [P.x0, 0, P.z1], [P.x0, 0, P.z0], 1, 0, 0, 0.6, 0.6); s.quad([P.x1, P.y, P.z0], [P.x1, P.y, P.z1], [P.x1, 0, P.z1], [P.x1, 0, P.z0], -1, 0, 0, 0.6, 0.6);
  s.col(CREAM); const curb = (x: number, z: number, hw: number, hd: number) => s.loft(x, z, [[hw, hd, 0], [hw, hd, 0.28], [hw - 0.08, hd - 0.08, 0.36]]); curb((P.x0 + P.x1) / 2, P.z0, 7.6, 0.28); curb(P.x0, (P.z0 + P.z1) / 2, 0.28, 10); curb(P.x1, (P.z0 + P.z1) / 2, 0.28, 10); curb(-3.4, P.z1, 5.7, 0.28);
  for (let i = 0; i < 9; i++) { const t = i / 9, z = P.z1 + (3.6 - P.z1) * t; s.col('#c6b795').quad([2.2, -t * 2.95, z], [5.4, -t * 2.95, z], [5.4, -t * 2.95, z - 0.6], [2.2, -t * 2.95, z - 0.6], 0, 1, 0); s.col('#94846a').quad([2.2, -t * 2.95, z], [5.4, -t * 2.95, z], [5.4, -t * 2.95 - 0.33, z], [2.2, -t * 2.95 - 0.33, z], 0, 0, -1); }
  // molten bronze in the runners (burns only where it is dry)
  f.pat = 2;
  const run = (pts: P3[], w: number) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, px = (-dz / l) * w, pz = (dx / l) * w; f.col('#ff7a22', 2.6).quad([a[0] - px, a[1], a[2] - pz], [a[0] + px, a[1], a[2] + pz], [b[0] + px, b[1], b[2] + pz], [b[0] - px, b[1], b[2] - pz], 0, 1, 0, 1, 1.1); s.col('#5a4336'); for (const q of [-1, 1]) s.tube([[a[0] + q * px * 1.5, a[1], a[2] + q * pz * 1.5], [b[0] + q * px * 1.5, b[1], b[2] + q * pz * 1.5]], w * 0.45, 4); } };
  run([[4.0, 0.05, -14.6], [1.5, 0.05, -13.4], [-1.5, 0.05, -12.6], [-1.8, 0.05, -11.2]], 0.32); f.col('#ff8a2a', 3).quad([-2.1, 0.06, -11], [-1.5, 0.06, -11], [-1.5, -2.6, -10.6], [-2.1, -2.6, -10.6], 0, 0, 1); run([[-1.8, -2.62, -10.7], [-2, -2.62, -6], [-5.5, -2.62, -3], [-5.6, -2.62, 2]], 0.28); run([[-2, -2.62, -6], [1.6, -2.62, -4], [2, -2.62, -0.5]], 0.24);
  // moulds half buried
  s.pat = 0.15; f.pat = 2;
  for (const [x, z, r] of [[-5.6, 3.6, 2.1], [2.2, 0.2, 1.5], [-5.8, -7.6, 1.3], [3.2, -8, 1.7], [-1.4, 5.4, 1.1]]) { s.col('#7a5238').lathe(x, z, [[r * 1.7, P.y], [r * 1.35, P.y + r * 0.35], [r * 1.12, P.y + r * 0.4]], 14); s.col('#a4673f').lathe(x, z, [[r * 1.12, P.y + r * 0.3], [r * 1.0, P.y + r * 0.7], [r * 0.8, P.y + r * 1.3], [r * 0.62, P.y + r * 1.75], [r * 0.3, P.y + r * 1.95], [r * 0.26, P.y + r * 2.2]], 14); s.col('#4d4038'); for (const y of [0.75, 1.3]) s.lathe(x, z, [[r * (1.08 - y * 0.22), P.y + r * y - 0.06], [r * (1.14 - y * 0.22), P.y + r * y], [r * (1.08 - y * 0.22), P.y + r * y + 0.06]], 14); f.col('#ff8a2a', 2.6).lathe(x, z, [[r * 0.27, P.y + r * 2.19], [0, P.y + r * 2.2]], 9); }
  // furnaces: bell-mouthed hoods against the west wall
  s.pat = 1;
  for (const z of [-13.8, -4.6, 4.6]) {
    s.at(-W + 0.1, 0, z, Math.PI / 2); s.col('#8f4a2e').loft(0, 0.9, [[3.1, 1.2, 0], [2.9, 1.1, 1], [2.7, 1.0, 3.4], [1.9, 0.6, 4.05]], { dark: 0.6 }); s.at(0, 0, 2.05); s.col('#a85a36').arch(5.2, 3.9, 2.7, 1.2, 1.7, 1.4, { band: 0.36, proud: 0.2, bandCol: OCHRE }); s.end(); s.end();
    f.at(-W + 0.1, 0, z, Math.PI / 2); f.col('#ff5a1a', 2.4); f.pat = 2; f.at(0, 0.02, 2.1); f.pane(2.7, 1.2, 1.7, 0, 1.5, 0.35); f.end(); f.end(); for (let i = 0; i < 14; i++) { const a = k.r() * 2 - 1, q = 0.16 + k.r() * 0.2; f.col(k.r() < 0.5 ? '#ff7a24' : '#ffb040', 1.6 + k.r() * 1.6); f.loft(-W + 1.75 + k.r() * 1.3, z + a * 1.2, [[q, q, 0.02], [q * 0.9, q * 0.7, q], [q * 0.3, q * 0.3, q * 1.5]]); }
    k.s.col(DARK).loft(-W + 3.6, z + 2.6, [[0.5, 0.5, 0], [0.55, 0.55, 0.7], [0.5, 0.5, 0.75]]); // quench tub
  }
  // the pouring crucible, tipped
  s.pat = 0; f.pat = 2;
  s.at(5.6, 9.2, -16.2, 0.62, 0, 0); s.at(0, 0, 0, 0, 0.72); s.col('#5b4a44').lathe(0, 0, [[0.2, -3.7], [1.7, -3.5], [2.7, -2.4], [3.15, -0.6], [3.2, 1.4], [3.55, 2.0], [3.6, 2.35], [3.3, 2.4], [2.95, 1.6], [2.9, 0.6], [0, 0.4]], k.hi ? 22 : 12); s.col('#8a5a2a').lathe(0, 0, [[3.2, -0.7], [3.45, -0.55], [3.45, -0.1], [3.2, 0.05]], k.hi ? 22 : 12); s.col('#5b4a44').loft(0, 3.5, [[0.8, 0.4, 1.4], [0.9, 0.9, 2.2], [0.8, 0.9, 2.4]]); s.end(); s.col('#8a5a2a').tube([[-4.4, 0, 0], [4.4, 0, 0]], 0.42, 8); s.end();
  f.at(5.6, 9.2, -16.2, 0.62, 0, 0); f.at(0, 0, 0, 0, 0.72); f.col('#ff8a2a', 2.6).lathe(0, 0, [[3.05, 1.75], [0, 1.75]], 14); f.end(); f.col('#ff9a34', 3).tube([[0, 0.3, 4.1], [0, -1, 4.7], [0, -4, 5.0], [0, -9.1, 5.1]], 0.26, 6); f.end();
  { const c = Math.cos(0.62), q = Math.sin(0.62); for (const e of [-1, 1]) { const x = 5.6 + e * 4.2 * c, z = -16.2 - e * 4.2 * q; s.col('#4d4038').tube([[x, 9.2, z], [x, vault(x) - 0.6, z]], 0.13, 4); for (let y = 10; y < vault(x) - 1; y += 0.85) s.lathe(x, z, [[0.12, y], [0.3, y + 0.22], [0.12, y + 0.45]], 5); } } s.col('#7a4a2e').loft(5.6, -16.2, [[8, 0.5, 18.2], [8, 0.5, 19]], { base: true });
  s.pat = 0;
  // timber jib cranes, one holding a bell half out of the pit
  for (const [x, z, a, up] of [[8.6, 6.4, 2.55, 0], [-11.0, -9.6, -0.5, 1]] as const) { s.at(x, 0, z, a); s.col('#7a4a2e').loft(0, 0, [[0.5, 0.5, 0], [0.32, 0.32, 0.8], [0.26, 0.26, 9]]); s.tube([[0, 8.2, 0], [6.8, 9.3, 0]], 0.24, 4); s.tube([[0, 4.2, 0], [4.6, 8.8, 0]], 0.18, 4); s.col('#4d4038').tube([[6.4, 9.2, 0], [6.4, up ? 5 : 3.4, 0]], 0.06, 3); s.tube([[6.4, 9.3, 0], [0.4, 8.8, 0], [0.6, 1.4, 0]], 0.05, 3); s.at(0.75, 1.2, 0, 0, Math.PI / 2); s.col('#8a5a2a').lathe(0, 0, [[0.55, -0.6], [0.55, -0.5], [0.3, -0.45], [0.3, 0.45], [0.55, 0.5], [0.55, 0.6]], 9); s.end(); if (!up) s.col('#8d6334').lathe(6.4, 0, BELL.map(([u, v]) => [u * 1.05, 1.5 + v * 1.9] as [number, number]).reverse().reverse(), 14, { rib: 0.02 }); s.end(); }
  done(k);
  // gallery, stair, ringer's walk
  s.pat = 0.1;
  frame(k, X, Y, Z); s.col('#8a5236'); for (let i = 0; i < 16; i++) s.box(-W + 2.2, 4.3, -20.4 + i * 2.05 + 0.03, 3.6, 0.2, 1.98, 1, 0.03, true); s.col('#6b3f2a'); for (const z of [-19, -9.2, 0, 9]) s.tube([[-W + 0.6, 2.6, z], [-W + 3.8, 4.3, z]], 0.16, 4); s.at(-W + 4, 4.5, -8.9, Math.PI / 2); wood(s, 25.2); s.end(); s.at(-W + 4, 4.5, 8.7, Math.PI / 2); wood(s, 4.8); s.end(); for (let i = 0; i < 7; i++) s.box(-11.7 + i * 1.72, 4.3, 5, 1.66, 0.2, 2.3, 1, 0.03, true); s.at(-6, 4.5, 6.1); wood(s, 12); s.end(); s.col('#4d4038'); for (const x of [-7.5, -0.6]) for (const z of [3.9, 6.1]) s.tube([[x, 4.4, z], [x * 1.0, vault(x) - 0.4, z]], 0.05, 3); done(k);
  s.pat = 1; k.s.at(0, 0, 0); flight(k, X - W + 0.8, X - W + 3.4, Z + L - 3.6, Y, Z + 11.1, Y + 4.5, { foot: Y, walls: false, rail: [X - W + 3.5], rise: 0.32 }); k.s.end();
}
const wood = (s: Geo, l: number) => { s.col('#7a4a2e').loft(0, 0, [[l / 2, 0.07, 0.92], [l / 2, 0.1, 1.04]], { base: true }); for (let i = 0; i <= l / 0.9; i++) s.loft(-l / 2 + i * 0.9, 0, [[0.05, 0.05, 0], [0.05, 0.05, 0.94]], { cap: false }); };
/** Small, close things, streamed. */
export function foundryDetail(K: Kit, k: Set3): { bronze: BufferGeometry } {
  const { s } = k, r = k.r, parts: BufferGeometry[] = []; frame(k, X, Y, Z); s.pat = 0;
  // the row of bells that were never hung, from thimble to taller than a man
  let z = 15.5; for (let i = 0; i < 9; i++) { const q = 0.32 + i * 0.2, x = 11.6 - q * 0.2; z -= q * 1.15 + 0.35; parts.push(at(bellGeometry(q, 11 + i), X + x, Y + 0.34, Z + z)); s.col('#7a4a2e'); for (const e of [-1, 1]) s.box(x + e * q * 0.55, 0, z, 0.24, 0.34, q * 2.3, 1, 0.03); z -= q * 1.15; }
  // ladles, tongs, amphorae of charcoal, stacked crates, a table with patterns
  for (let i = 0; i < 22; i++) { const x = r() < 0.5 ? r.range(-12.4, -10.4) : r.range(7.4, 9.4), z = r.range(-20, 20); if ((x < 0 && z > 11) || (z < -10 && x > 0)) continue; const h = r.range(0.5, 1.1); if (r() < 0.6) s.col(r.pick(['#a4673f', '#8f4a2e', OCHRE, GREEN])).lathe(x, z, [[h * 0.2, 0], [h * 0.42, h * 0.35], [h * 0.38, h * 0.7], [h * 0.16, h * 0.9], [h * 0.24, h]], 8); else s.col('#7a4a2e').at(x, 0, z, r() * 2).box(0, 0, 0, h, h * 0.8, h, 0.96).end(); }
  s.col('#7a4a2e'); s.box(10.2, 0.85, 19, 4.4, 0.14, 1.7, 1, 0.03, true); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box(10.2 + a * 1.9, 0, 19 + b * 0.6, 0.18, 0.86, 0.18, 0.8); for (let i = 0; i < 6; i++) { const q = 0.1 + i * 0.035; parts.push(at(bellGeometry(q, 40 + i), X + 8.6 + i * 0.6, Y + 1.0, Z + 19)); }
  for (const [x, z] of [[-12.6, 18], [13, -20], [-3, 15.5], [3, 15.5]] as const) lamp(k, x, x > -5 && x < 5 ? 8 : 5.4, z, 0.55, true); s.col('#4d4038'); for (const x of [-3, 3]) s.tube([[x, 8.2, 15.5], [x, vault(x) - 0.6, 15.5]], 0.05, 3); done(k);
  chain(k, [X - 12, Y + 13, Z - 20], [X + 12, Y + 13, Z - 2], 3.5, 6, 0.07, 1); chain(k, [X + 12, Y + 13, Z - 12], [X - 12, Y + 13, Z + 18], 3.5, 7, 0.07, 1); return { bronze: merge(parts) };
}
/** Sparks over the pour and the three hearths, all moved by the shader. */
export function sparks(K: Kit): InstancedMesh {
  const n = K.ctx.quality === 'high' ? 110 : 45, g = new Geo(4); g.mottle = 0; g.col('#ffb050', 3).loft(0, 0, [[0.028, 0.028, 0], [0.02, 0.02, 0.07]], { base: true });
  const m = wet(new MeshBasicMaterial({ vertexColors: true }), { light: true, dryOnly: true, vertex: 'float k = vtBase.x * 7.3 + vtBase.z * 3.7; float t = fract(vtTime * (0.16 + 0.1 * fract(k)) + k); transformed *= (1.0 - t) * smoothstep(0.0, 0.05, t); transformed += vec3(sin(t * 7.0 + k) * 0.7 * t, t * (3.0 + 4.0 * fract(k * 1.7)), cos(t * 6.0 + k * 2.0) * 0.7 * t);' }), im = new InstancedMesh(g.geometry(), m, n), r = rng('sparks'), M4 = new Matrix4();
  for (let i = 0; i < n; i++) { const q = i % 4; const [x, y, z] = q === 3 ? [8.6, 0.1, -12] : [-W + 3, 0.4, [-13.8, -4.6, 4.6][q]]; im.setMatrixAt(i, M4.makeTranslation(X + x + r.range(-0.9, 0.9), Y + y, Z + z + r.range(-1.1, 1.1))); } im.userData.noCollide = true; im.frustumCulled = false; return im;
}
