/** Flowers of the vents. Each is built twice, shut and open, and the sea decides between the two (garden-mat.ts, `bloom`). */
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, mergeGeometries, noise2 } from '../../../src/core';
import type { GMats } from './garden-mat';

const PI = Math.PI, col = (s: string, k = 1) => new Color(s).multiplyScalar(k);
type Fn = (u: number, v: number, open: number, out: Vector3) => void;
interface Skin { nu: number; nv: number; wrap?: boolean; f: Fn; c(u: number, v: number, out: Color): void; glow?(u: number, v: number): number; hy?(u: number, v: number): number; mode?: number }
/** A sheet that exists in two shapes at once. */
function sheet(s: Skin): BufferGeometry {
  const { nu, nv } = s, n = (nu + 1) * (nv + 1), A = new Float32Array(n * 3), B = new Float32Array(n * 3), C = new Float32Array(n * 3), F = new Float32Array(n * 3), I: number[] = [], p = new Vector3(), c = new Color(); let k = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) { const u = i / nu, v = j / nv; s.f(u, v, 0, p); p.toArray(A, k * 3); s.f(u, v, 1, p); p.toArray(B, k * 3); s.c(u, v, c); c.toArray(C, k * 3); F.set([s.glow?.(u, v) ?? 0, s.hy?.(u, v) ?? Math.max(0, p.y), s.mode ?? 0], k * 3); if (i < nu && j < nv) { const a = k, b = k + nu + 1; I.push(a, b, b + 1, a, b + 1, a + 1); } }
  const norm = (P: Float32Array) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.getAttribute('normal') as BufferAttribute; if (s.wrap) for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; for (const q of [a, b]) N.setXYZ(q, x / l, y / l, z / l); } return g; };
  const g = norm(A), h = norm(B); g.setAttribute('aOpen', h.getAttribute('position')); g.setAttribute('aOpenN', h.getAttribute('normal')); g.setAttribute('color', new BufferAttribute(C, 3)); g.setAttribute('aF', new BufferAttribute(F, 3)); return g;
}
/** Tip a point (made upright, at the origin) by `lean` towards +x. */
const tip = (p: Vector3, lean: number) => { const c = Math.cos(lean), s = Math.sin(lean), x = p.x * c + p.y * s, y = -p.x * s + p.y * c; p.x = x; p.y = y; return p; };

export interface LilyLook { petals: number; h: number; size: number; outer: string; inner: string; tip: string; heart: string; rows?: number; mode?: number; leaves?: number; frill?: number; fine?: boolean }
/** Ember lily: hangs shut like a cold lamp; in air it lifts its head and burns. */
export function lily(o: LilyLook): BufferGeometry {
  const parts: BufferGeometry[] = [], { petals: n, h, size: S } = o, mode = o.mode ?? 0, co = col(o.outer), ci = col(o.inner), ct = col(o.tip), hot = col(o.heart, 1.7), stem = col('#7b8f5a'), root = col('#5a3f3c'), rows = o.rows ?? 6;
  const spine = (v: number, open: number, out: Vector3) => { // the stalk: a shepherd's crook that straightens
    const lift = lerp(0.86, 1, open), bow = Math.pow(v, 2.2); out.set(lerp(0.34, 0.12, open) * h * bow * 0.6 + 0.05 * h * Math.sin(v * 4), h * lift * (v - lerp(0.16, 0, open) * Math.pow(v, 7)), 0.05 * h * Math.sin(v * 3)); }, lean = (open: number) => lerp(2.35, 0.42, open), base = new Vector3(), q = new Vector3();
  parts.push(sheet({ nu: 5, nv: 7, wrap: true, mode, f: (u, v, op, p) => { spine(v, op, p); const r = S * lerp(0.085, 0.045, v) * (1 + 0.9 * Math.pow(1 - v, 8)) * (v > 0.95 ? 1.7 : 1), a = u * PI * 2; p.x += Math.cos(a) * r; p.z += Math.sin(a) * r; }, c: (_u, v, c) => c.copy(root).lerp(stem, clamp(v * 1.8)).lerp(co, clamp((v - 0.85) * 5)) }));
  const head = (p: Vector3, op: number) => { tip(p, lean(op)); spine(1, op, base); return p.add(base); };
  for (let i = 0; i < n; i++) { const a0 = (i / n) * PI * 2, back = i % 2;
    parts.push(sheet({ nu: o.fine ? 4 : 2, nv: rows, mode, glow: (u, v) => Math.pow(1 - v, 2.6) * 1.05 + 0.1 + 0.3 * Math.pow(1 - Math.abs(u * 2 - 1), 3) * (1 - v), hy: () => h, c: (u, v, c) => { const m = 1 - Math.abs(u * 2 - 1); c.copy(ci).lerp(ct, Math.pow(v, 1.5)).lerp(hot, Math.pow(1 - v, 3) * 0.8).lerp(co, m * 0.25 * v); },
      f: (u, v, op, p) => { const k = u * 2 - 1; let r: number, y: number, w: number, a: number;
        if (op < 0.5) { r = S * (0.05 + 0.27 * Math.sin(PI * Math.pow(v, 0.8) * 0.97)) * (1 - 0.1 * back); y = S * v * 1.25; a = a0 + k * (PI / n) * 1.25 + v * 0.9; r *= 1 - 0.12 * k * k; p.set(Math.cos(a) * r, y, Math.sin(a) * r); }
        else { const vv = v; r = S * (0.06 + 0.98 * Math.pow(vv, 1.55) + 0.05 * back); y = S * (1.05 * Math.sin(vv * 2.05) * 0.92 - 0.42 * Math.pow(vv, 4) + 0.08 * back * vv); w = S * 0.36 * Math.pow(Math.sin(PI * (0.12 + 0.88 * Math.pow(vv, 0.8))), 0.75) + 0.02 * S; const fr = (o.frill ?? 0.05) * S * Math.sin(vv * 15 + i) * Math.abs(k) * vv; q.set(r, y + 0.16 * S * k * k * Math.sin(vv * PI) + fr, k * w); a = a0 + 0.25 * vv; p.set(q.x * Math.cos(a) - q.z * Math.sin(a), q.y, q.x * Math.sin(a) + q.z * Math.cos(a)); }
        head(p, op); } })); }
  // Stamens and the burning heart.
  const st = Math.min(5, n); for (let i = 0; i < st; i++) { const a = (i / st) * PI * 2 + 0.5; parts.push(sheet({ nu: 1, nv: 3, mode, glow: (_u, v) => 0.5 + 2.2 * v, hy: () => h, c: (_u, v, c) => c.copy(ci).lerp(hot, v), f: (u, v, op, p) => { const w = S * (0.012 + 0.05 * Math.pow(v, 6)) * (u * 2 - 1), r = S * lerp(0.06, 0.26, op) * v; p.set(Math.cos(a) * r - Math.sin(a) * w, S * lerp(0.7, 0.95, op) * v, Math.sin(a) * r + Math.cos(a) * w); head(p, op); } })); }
  parts.push(sheet({ nu: 6, nv: 3, wrap: true, mode, glow: () => 1.9, hy: () => h, c: (_u, _v, c) => c.copy(hot), f: (u, v, op, p) => { const a = u * PI * 2, r = S * lerp(0.05, 0.15, op) * Math.sin(v * PI * 0.96 + 0.06); p.set(Math.cos(a) * r, S * (0.06 + lerp(0.12, 0.34, op) * v), Math.sin(a) * r); head(p, op); } }));
  for (let i = 0; i < (o.leaves ?? 3); i++) { const a = i * 2.4 + 0.6, L = h * (0.42 - i * 0.06); parts.push(sheet({ nu: 2, nv: 4, mode, c: (u, v, c) => c.set('#53684a').lerp(col('#b59a6a'), v * 0.7 + 0.2 * Math.abs(u - 0.5)), f: (u, v, op, p) => { const k = u * 2 - 1, w = 0.11 * h * Math.sin(PI * (0.08 + 0.9 * v)) * k * 0.55, r = L * v * lerp(0.55, 0.95, op), y = L * (Math.sin(v * lerp(2.0, 2.5, op)) * lerp(0.95, 0.55, op)) + 0.05 * h * k * k; p.set(Math.cos(a) * r - Math.sin(a) * w, y + 0.02, Math.sin(a) * r + Math.cos(a) * w); } })); }
  return mergeGeometries(parts)!;
}
/** Bell-tree: an arching stalk of hanging bells, slim shut drops in water, flared lanterns in air. */
export function bellTree(h: number, bells: number, seg: number): BufferGeometry {
  const parts: BufferGeometry[] = [], stalk = (v: number, op: number, p: Vector3) => p.set(h * 0.62 * Math.pow(v, 2.1), h * (v * 1.28 - 0.42 * Math.pow(v, 3.2)) * lerp(0.92, 1, op), h * 0.06 * Math.sin(v * 5)), b = new Vector3();
  parts.push(sheet({ nu: 4, nv: 10, wrap: true, f: (u, v, op, p) => { stalk(v, op, p); const a = u * PI * 2, r = h * 0.022 * (1.15 - v) * (1 + 1.4 * Math.pow(1 - v, 9)); p.x += Math.cos(a) * r; p.z += Math.sin(a) * r; }, c: (_u, v, c) => c.set('#4f3d3a').lerp(col('#a9925c'), v) }));
  for (let i = 0; i < bells; i++) { const v0 = 0.46 + (0.54 * i) / Math.max(1, bells - 1), s = h * lerp(0.115, 0.062, i / bells), side = i % 2 ? 1 : -1, drop = s * 0.55;
    parts.push(sheet({ nu: seg, nv: 5, wrap: true, glow: (_u, v) => 0.16 + 0.75 * Math.pow(v, 3) + (v > 0.95 ? 0.35 : 0), hy: () => h * v0, c: (u, v, c) => c.set('#7e5a48').lerp(col('#e8a24e'), clamp(v * 1.5)).lerp(col('#f3dcae'), Math.pow(v, 6)).offsetHSL(0, 0, 0.03 * Math.cos(u * PI * 12)),
      f: (u, v, op, p) => { stalk(v0, op, b); const a = u * PI * 2, fl = 1 + 0.12 * Math.cos(a * 5) * v * op, r = s * (op < 0.5 ? 0.34 * Math.sin(PI * Math.pow(v, 0.7) * 0.98) : 0.1 + 0.36 * Math.pow(Math.sin(Math.min(1, v * 1.5) * PI / 2), 0.8) + 0.42 * Math.pow(v, 5)) * fl; p.set(b.x + Math.cos(a) * r, b.y - drop - s * 1.45 * v * (op < 0.5 ? 1.1 : 1), b.z + side * s * 0.5 + Math.sin(a) * r); } }));
    parts.push(sheet({ nu: 4, nv: 3, wrap: true, glow: () => 2.1, hy: () => h * v0, c: (_u, _v, c) => c.set('#ffb648').multiplyScalar(1.5), f: (u, v, op, p) => { stalk(v0, op, b); const a = u * PI * 2, r = s * lerp(0.04, 0.17, op) * Math.sin(v * PI); p.set(b.x + Math.cos(a) * r, b.y - drop - s * (0.8 + lerp(0.2, 0.5, op) * v), b.z + side * s * 0.5 + Math.sin(a) * r); } })); }
  return mergeGeometries(parts)!;
}
/** Ember cup: ankle high, in thousands. */
export function cup(petals: number): BufferGeometry {
  const parts: BufferGeometry[] = [], h = 0.42; for (let i = 0; i < petals; i++) { const a = (i / petals) * PI * 2; parts.push(sheet({ nu: 1, nv: 2, glow: (_u, v) => 0.25 + 1.2 * (1 - v), hy: () => h, c: (_u, v, c) => c.set('#ffb04a').multiplyScalar(1.4).lerp(col('#e4552c'), v), f: (u, v, op, p) => { const k = u * 2 - 1, w = 0.085 * (v < 0.3 ? 0.35 : v < 0.8 ? 1.1 : 0.12) * lerp(0.45, 1, op), r = lerp(0.05 * Math.sin(PI * v), 0.04 + 0.2 * v * v, op) ; p.set(Math.cos(a) * r - Math.sin(a) * w * k, h * lerp(0.8, 1, op) + v * lerp(0.2, 0.15, op), Math.sin(a) * r + Math.cos(a) * w * k); } })); }
  parts.push(sheet({ nu: 2, nv: 2, c: (_u, v, c) => c.set('#5a6a48').lerp(col('#a58a58'), v), f: (u, v, op, p) => { const a = u * PI * 2; p.set(Math.cos(a) * 0.014, v * h * lerp(0.8, 1, op), Math.sin(a) * 0.014); } }));
  parts.push(sheet({ nu: 2, nv: 1, c: (_u, v, c) => c.set('#4c5e44').lerp(col('#8c9a62'), v), f: (u, v, op, p) => p.set((u - 0.5) * 0.36, 0.015 + 0.14 * Math.abs(u - 0.5) * 2 + v * 0.02, (v - 0.5) * 0.12 * lerp(0.6, 1, op)) })); return mergeGeometries(parts)!;
}
/** Plume worms: crimson fans out in water; gone down their tubes when you come near, or when the sea does. */
export function plumes(tubes: number, seed: number): BufferGeometry {
  const parts: BufferGeometry[] = []; for (let i = 0; i < tubes; i++) { const a = i * 2.4 + seed, d = 0.16 * Math.sqrt(i) * 1.25, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.7 + 1.3 * Math.abs(noise2(i * 1.7, seed)) + 0.5 * (1 - i / tubes), lx = x * 0.7, lz = z * 0.7, r0 = 0.055;
    parts.push(sheet({ nu: 5, nv: 3, wrap: true, mode: 1, hy: () => 0, c: (_u, v, c) => c.set('#b7a284').lerp(col('#f0e4cc'), v).multiplyScalar(0.75 + 0.25 * Math.sin(v * 38)), f: (u, v, _op, p) => { const q = u * PI * 2, r = r0 * (1 + 0.35 * v + (v > 0.95 ? 0.35 : 0)); p.set(x + lx * v * v + Math.cos(q) * r, h * v - 0.05, z + lz * v * v + Math.sin(q) * r); } }));
    for (let k = 0; k < 6; k++) { const b = (k / 6) * PI * 2 + i; parts.push(sheet({ nu: 1, nv: 3, mode: 1, glow: (_u, v) => 0.25 + 0.3 * v, hy: (_u, v) => v * 1.2, c: (_u, v, c) => c.set('#8e1f2c').lerp(col('#ff8d6a'), v), f: (u, v, op, p) => { const w = 0.05 * Math.sin(PI * (0.15 + 0.8 * v)) * (u * 2 - 1) * op * 1.6, r = op * (0.03 + 0.3 * Math.pow(v, 1.6)); p.set(x + lx + Math.cos(b) * r - Math.sin(b) * w, h - 0.12 + op * 0.46 * Math.sin(v * 1.9), z + lz + Math.sin(b) * r + Math.cos(b) * w); } })); } }
  return mergeGeometries(parts)!;
}
/** Worm-grass: a tuft that goes to ground ahead of your feet. */
export function wormGrass(blades: number): BufferGeometry {
  const parts: BufferGeometry[] = []; for (let i = 0; i < blades; i++) { const a = i * 2.4, d = 0.055 * Math.sqrt(i) * 1.7, h = 0.55 + 0.45 * Math.abs(noise2(i * 3.3, 4)), x = Math.cos(a) * d, z = Math.sin(a) * d; parts.push(sheet({ nu: 1, nv: 3, mode: 1, glow: (_u, v) => (v > 0.9 ? 0.65 : 0.02), hy: (_u, v) => v * h * 1.5, c: (_u, v, c) => c.set('#6b5a5c').lerp(col('#e9d2b8'), v).lerp(col('#ff9a6a'), v > 0.9 ? 0.8 : 0), f: (u, v, op, p) => { const w = 0.02 * (1 - v * 0.6) * (u * 2 - 1), H = h * op, out = v * v * 0.2; p.set(x * (1 + out * 5) - Math.sin(a) * w, H * v - 0.2 * (1 - op), z * (1 + out * 5) + Math.cos(a) * w); } })); } return mergeGeometries(parts)!;
}
/** Glass anemone: a crown of clear fingers; a smooth stone when dry or startled. */
export function anemone(arms: number): BufferGeometry {
  const parts: BufferGeometry[] = [sheet({ nu: 9, nv: 4, wrap: true, mode: 1, hy: () => 0, glow: () => 0.03, c: (_u, v, c) => c.set('#7d4a4c').lerp(col('#e6b7a2'), v), f: (u, v, op, p) => { const a = u * PI * 2, r = 0.42 * Math.cos(Math.max(0, v - 0.35) * 1.5) * (v > 0.95 ? lerp(0.1, 0.6, op) : 1) * (1 + 0.12 * (1 - v)); p.set(Math.cos(a) * r, lerp(0.42, 0.62, op) * v - 0.03, Math.sin(a) * r); } })];
  for (let i = 0; i < arms; i++) { const a = (i * 2.4) % (PI * 2), ring = (i % 3) / 3, L = 0.62 - 0.12 * ring; parts.push(sheet({ nu: 1, nv: 4, mode: 1, glow: (_u, v) => 0.08 + (v > 0.9 ? 1 : 0), hy: (_u, v) => v * 1.3, c: (_u, v, c) => c.set('#caa79c').lerp(col('#bff0dc'), v), f: (u, v, op, p) => { const w = (0.032 - 0.02 * v + (v > 0.9 ? 0.016 : 0)) * (u * 2 - 1), r = 0.26 - ring * 0.16 + op * L * Math.sin(v * 1.5) * (0.9 - ring * 0.45), y = lerp(0.36, 0.56, op) + op * L * (0.95 * Math.sin(v * 2.4) * (0.6 + ring)); p.set(Math.cos(a) * (op < 0.5 ? 0.1 * (1 - v) : r) - Math.sin(a) * w, y, Math.sin(a) * (op < 0.5 ? 0.1 * (1 - v) : r) + Math.cos(a) * w); } })); } return mergeGeometries(parts)!;
}
export interface Spot { x: number; y: number; z: number; s: number; r: number; tint?: Color }
export function plant(g: BufferGeometry, m: GMats['bloom'], at: Spot[], name: string, tall = 1): InstancedMesh {
  const im = new InstancedMesh(g, m, Math.max(1, at.length)), M = new Matrix4(), Q = new Quaternion(), U = new Vector3(0, 1, 0), P = new Vector3(), S = new Vector3(); im.count = at.length;
  at.forEach((p, i) => { im.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), Q.setFromAxisAngle(U, p.r), S.setScalar(p.s))); if (p.tint) im.setColorAt(i, p.tint); }); im.computeBoundingSphere(); if (im.boundingSphere) im.boundingSphere.radius += tall; im.name = name; im.userData.noCollide = true; return im;
}
