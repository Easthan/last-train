/** Small helpers for the spring face: a bag that gathers everything still into a few meshes, and organic tubes and blossom curtains. */
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { drawTexture, fbm3, rng, type V3 } from '../../src/core';
import { ground, outward, xz } from './layout';
import type { Stage } from './years';

export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Local frame at a place: +Z out from the mountain, +X against the sun. */
export const frame = (deg: number, r: number, y?: number, ry = 0) => { const [x, z] = xz(deg, r); return new Matrix4().compose(v3(x, y ?? ground(x, z), z), new Quaternion().setFromAxisAngle(v3(0, 1, 0), outward(deg) + ry), v3(1, 1, 1)); };
export const place = (x: number, y: number, z: number, ry = 0, s = 1) => new Matrix4().compose(v3(x, y, z), new Quaternion().setFromAxisAngle(v3(0, 1, 0), ry), v3(s, s, s));

/** Fast join of painted geometry, giving the frame back as it goes. */
export async function join(list: BufferGeometry[], breathe?: () => Promise<void>): Promise<BufferGeometry> {
  let n = 0, m = 0; for (const g of list) { const c = g.getAttribute('position').count; n += c; m += g.index ? g.index.count : c; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3).fill(1), I = new Uint32Array(m); let o = 0, q = 0, w = 0;
  for (const g of list) { if (!g.getAttribute('normal')) g.computeVertexNormals(); const c = g.getAttribute('position').count; P.set(g.getAttribute('position').array as Float32Array, o * 3); N.set(g.getAttribute('normal').array as Float32Array, o * 3); const k = g.getAttribute('color'); if (k) K.set(k.array as Float32Array, o * 3); if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) I[q++] = a[i] + o; } else for (let i = 0; i < c; i++) I[q++] = o + i; o += c; g.dispose(); if (breathe && (w += c) > 9000) { w = 0; await breathe(); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('color', new BufferAttribute(K, 3)); g.setIndex(new BufferAttribute(I, 1)); return g;
}
/** Dry stone wall: every stone its own shape, printed in few tones. Repeats every 4 m. */
export function wallMat(age: number) {
  const r = rng('wall' + age), tones = age < 0 ? ['#b3a49b', '#a2958f', '#c0b0a4', '#97898a'] : age === 0 ? ['#a09a8a', '#8f8b80', '#aba290', '#85807c'] : ['#8b8d78', '#7d8070', '#98967f', '#72746a'], map = drawTexture(512, 512, (c) => {
    c.fillStyle = age < 0 ? '#75666a' : age === 0 ? '#625e58' : '#53564c'; c.fillRect(0, 0, 512, 512); let y = 0; const hs = [62, 48, 70, 54, 44, 66, 58, 50, 60]; for (const h of hs) { let x = -r() * 60; const x0 = x, end = x0 + 512; while (x < end - 8) { let w = 46 + r() * 74; if (end - x - w < 40) w = end - x; const col = new Color(tones[Math.floor(r() * 4)]).multiplyScalar(0.92 + r() * 0.14), st = `#${col.getHexString()}`, hi = `#${col.clone().multiplyScalar(1.16).getHexString()}`, lo = `#${col.clone().multiplyScalar(0.78).getHexString()}`, k = Array.from({ length: 10 }, () => r()), moss = age >= 0 && r() < (age ? 0.7 : 0.4), mk = r(); for (const ox of [-512, 0, 512]) { const X = x + ox + 1, Y = y + 1, W = w - 2, H = h - 2, poly = (d: number) => { c.beginPath(); const P: [number, number][] = [[0.12 + 0.1 * k[0], 0.02], [0.5, 0.02 + 0.06 * k[1]], [0.9 - 0.12 * k[2], 0.03], [0.99, 0.25 + 0.2 * k[3]], [0.97, 0.8], [0.84 - 0.1 * k[4], 0.98], [0.5, 0.96], [0.12 + 0.08 * k[5], 0.99], [0.02, 0.74], [0.02 + 0.03 * k[6], 0.24]]; P.forEach(([a, b], i) => { const n = P[(i + 1) % P.length], px = X + a * W, py = Y + b * H + d, qx = X + n[0] * W, qy = Y + n[1] * H + d; if (!i) c.moveTo((px + qx) / 2, (py + qy) / 2); else c.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2); }); c.closePath(); }; poly(0); c.fillStyle = lo; c.fill(); c.save(); c.clip(); c.fillStyle = st; c.fillRect(X, Y, W, H * 0.8); c.fillStyle = hi; c.globalAlpha = 0.7; c.beginPath(); c.ellipse(X + W * (0.35 + 0.2 * k[7]), Y + H * 0.16, W * 0.42, H * 0.17, 0, 0, 7); c.fill(); c.globalAlpha = 1; if (moss) { c.fillStyle = age ? '#7f9455' : '#8a9a62'; c.beginPath(); c.ellipse(X + W * mk, Y, W * 0.5, H * (0.22 + 0.3 * k[8]), 0, 0, 7); c.fill(); } c.restore(); } x += w; } y += h; } }, [1, 1]); return new MeshLambertMaterial({ map, vertexColors: true, side: 2 });
}
export type Kind = 'flat' | 'paint' | 'cloth' | 'lamp';
export class Bag {
  parts: Record<Kind, BufferGeometry[]> = { flat: [], paint: [], cloth: [], lamp: [] }; cols: Record<string, BufferGeometry[]> = {};
  wP: number[] = []; wU: number[] = []; wK: number[] = []; wI: number[] = [];
  constructor(public s: Stage) {}
  /** One face of stonework: two top corners, two bottom corners (same order), and how far along the wall it starts. */
  wall(a: V3, b: V3, a2: V3, b2: V3, run: number, m: Matrix4 | null = null, tone = 1) { const o = this.wP.length / 3, L = Math.hypot(b[0] - a[0], b[2] - a[2]); for (const [p, u, y] of [[a, run, a[1]], [b, run + L, b[1]], [b2, run + L, b2[1]], [a2, run, a2[1]]] as const) { const q = v3(...p); if (m) q.applyMatrix4(m); this.wP.push(q.x, q.y, q.z); this.wU.push(u / 5, y / 5); } for (const t of [1, 1, 0.8, 0.8]) this.wK.push(t * tone, t * tone, t * tone); this.wI.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  put(k: Kind, m: Matrix4 | null, ...g: BufferGeometry[]) { for (const x of g) { if (m) x.applyMatrix4(m); this.parts[k].push(x); } }
  /** Solid stand-in, never drawn. */
  col(tag: string, m: Matrix4 | null, ...g: BufferGeometry[]) { for (const x of g) { const c = new BufferGeometry(); c.setAttribute('position', x.getAttribute('position').clone()); if (x.index) c.setIndex(x.index.clone()); if (m) c.applyMatrix4(m); (this.cols[tag] ??= []).push(c); } }
  /** Drawn and solid. */
  both(k: Kind, tag: string, m: Matrix4 | null, ...g: BufferGeometry[]) { this.col(tag, m, ...g); this.put(k, m, ...g); }
  async done() {
    const { s } = this, br = () => s.breathe(); for (const k of ['flat', 'paint', 'cloth', 'lamp'] as Kind[]) { if (!this.parts[k].length) continue; const m = new Mesh(await join(this.parts[k], br), s.mats[k]); m.name = 'spring-' + k; m.castShadow = k !== 'lamp'; m.receiveShadow = k !== 'lamp'; s.add(m); await br(); }
    if (this.wI.length) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.wP), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.wU), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.wK), 3)); g.setIndex(this.wI); g.computeVertexNormals(); const m = new Mesh(g, wallMat(s.age)); m.name = 'spring-wall'; m.castShadow = m.receiveShadow = true; s.add(m); await br(); }
    for (const [tag, l] of Object.entries(this.cols)) { const g = await join(l, br), c = s.ctx.physics.addGeometry(g, new Matrix4(), { tag }); s.onFree(() => { s.ctx.physics.remove(c); g.dispose(); }); await br(); }
  }
}
/** Quad grid from a function. */
export function grid(nu: number, nv: number, f: (u: number, v: number) => Vector3, col: (u: number, v: number, p: Vector3, o: Color) => void, o: { flip?: boolean; wrap?: boolean; skip?: (u: number, v: number) => boolean } = {}): BufferGeometry {
  const w = o.wrap ? nu : nu + 1, P: number[] = [], K: number[] = [], I: number[] = [], c = new Color(); for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { const p = f(i / nu, j / nv); P.push(p.x, p.y, p.z); col(i / nu, j / nv, p, c); K.push(c.r, c.g, c.b); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (o.skip?.((i + 0.5) / nu, (j + 0.5) / nv)) continue; const a = j * w + i, b = j * w + ((i + 1) % w), d = a + w, e = b + w; if (o.flip) I.push(a, d, b, b, d, e); else I.push(a, b, d, b, e, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Even points along control points (Catmull). */
export function path(pts: V3[], n: number): Vector3[] {
  const r: Vector3[] = [], L = pts.length - 1; for (let i = 0; i <= n; i++) { const u = (i / n) * L, k = Math.min(L - 1, Math.floor(u)), t = u - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(L, k + 2)], f = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); r.push(v3(f(0), f(1), f(2))); } return r;
}
const X = new Vector3(), Y = new Vector3();
/** Skin round a spine. rad(t, angle, centre). Angle 0 is sideways (level), a quarter turn is up for level spines. */
export function tube(sp: Vector3[], sides: number, rad: (t: number, a: number, c: Vector3) => number, col: (t: number, a: number, r: number, p: Vector3, o: Color) => void, o: { flip?: boolean; skip?: (t: number, a: number) => boolean; upright?: boolean } = {}): BufferGeometry {
  const n = sp.length - 1, fr = sp.map((_p, i) => { const T = sp[Math.min(n, i + 1)].clone().sub(sp[Math.max(0, i - 1)]).normalize(), ref = o.upright ? v3(0, 0, -1) : v3(0, 1, 0); const x = new Vector3().crossVectors(T, ref); if (x.lengthSq() < 0.02) x.set(1, 0, 0); x.normalize(); return { x, y: new Vector3().crossVectors(x, T).normalize() }; });
  for (let i = 1; i <= n; i++) if (fr[i].x.dot(fr[i - 1].x) < 0) { fr[i].x.negate(); fr[i].y.negate(); }
  const R: number[] = []; const g = grid(sides, n, (u, t) => { const i = Math.round(t * n), a = u * 6.28319, r = rad(t, a, sp[i]); R.push(r); X.copy(fr[i].x).multiplyScalar(Math.cos(a) * r); Y.copy(fr[i].y).multiplyScalar(Math.sin(a) * r); return sp[i].clone().add(X).add(Y); }, (u, t, p, c) => col(t, u * 6.28319, R[R.length - 1], p, c), { wrap: true, flip: !o.flip, skip: o.skip && ((u, t) => o.skip!(t, u * 6.28319)) }); return g;
}
const cD = new Color('#38272f'), cM = new Color('#71525a'), cL = new Color('#a98a86'), cS = new Color('#c9b8ae');
/** Cherry bark: dark furrows, silvery ridges, and the level scars that cherries have. d is -1 furrow .. 1 ridge. */
export const bark = (d: number, p: Vector3, o: Color) => { const n = fbm3(p.x * 0.9, p.y * 0.35, p.z * 0.9, 2, 5); o.copy(cD).lerp(cM, Math.min(1, Math.max(0, 0.55 + d * 0.6 + n * 0.4))); if (d > 0.1) o.lerp(cL, Math.min(1, (d - 0.1) * 0.75)); const s = Math.sin(p.y * 5.3 + n * 9 + Math.sin(p.x * 1.3 + p.z) * 1.5); if (s > 0.86 && d > -0.2) o.lerp(cS, 0.42); };
/** A plain limb with bark. */
export const bough = (sp: Vector3[], r0: number, r1: number, sides: number, seed = 0, pow = 0.85) => { const f = (t: number, a: number) => 0.1 * Math.sin(a * 3 + t * 5 + seed) + 0.05 * Math.sin(a * 5 - t * 9 + seed); return tube(sp, sides, (t, a) => (r0 + (r1 - r0) * Math.pow(t, pow)) * (t === 0 ? 0.12 : 1 + f(t, a)), (t, a, _r, p, o) => bark(f(t, a) * 6, p, o)); };

/** Blossom by the card: curtains, clouds and carpets, all in one mesh for mats.leaf.blossom. */
export class Petals {
  P: number[] = []; N: number[] = []; T: number[] = []; K: number[] = []; H: number[] = []; I: number[] = []; R; get cards() { return this.I.length / 6; }
  constructor(seed: string, public tint: [number, number, number] = [1, 1, 1]) { this.R = rng('petal' + seed); }
  card(c: Vector3, ax: Vector3, ay: Vector3, w: number, h: number, n: Vector3, k: [number, number, number]) { const o = this.P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.P.push(c.x + ax.x * x * w + ay.x * y * h, c.y + ax.y * x * w + ay.y * y * h, c.z + ax.z * x * w + ay.z * y * h); this.N.push(n.x, n.y, n.z); this.T.push((x + 1) / 2, (y + 1) / 2); this.K.push(k[0] * this.tint[0], k[1] * this.tint[1], k[2] * this.tint[2]); this.H.push(c.x, c.y, c.z); } this.I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  /** A hanging strand of blossom, leaning away from (cx, cz) and tapering to pale tips. */
  strand(p: Vector3, len: number, size: number, cx = 0, cz = 0) { const R = this.R, dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz) || 1, step = size * 1.12, n = Math.max(2, Math.round(len / step)), out = 0.1 + R() * 0.12, nn = v3((dx / d) * 0.85, 0.42, (dz / d) * 0.85).normalize(), hue = 0.9 + R() * 0.16, q = v3(0, 0, 0), ax = v3(0, 0, 0), ay = v3(0, 0, 0); for (let i = 0; i < n; i++) { const t = i / (n - 1), a = R() * 3.1416, s = size * (t < 0.2 ? 0.8 + t : 1.05 - 0.6 * t) * (0.85 + 0.3 * R()); q.set(p.x + (dx / d) * out * i * step * (1 - t * 0.5), p.y - i * step, p.z + (dz / d) * out * i * step * (1 - t * 0.5)); ax.set(Math.cos(a), 0, Math.sin(a)); ay.set((R() - 0.5) * 0.24, 1, (R() - 0.5) * 0.24); const b = (0.7 + 0.42 * t) * hue; this.card(q, ax, ay, s * 0.66, s, nn, [b, b * (0.9 + 0.14 * t), b * (0.94 + 0.1 * t)]); } }
  /** A cloud of blossom on top of a limb. */
  cloud(p: Vector3, r: [number, number, number], count: number, size: number, cy: number) { const R = this.R; for (let i = 0; i < count; i++) { const y = 1 - 1.75 * ((i + 0.5) / count), t = i * 2.39996 + R(), q = Math.sqrt(Math.max(0, 1 - y * y)), n = v3(Math.cos(t) * q, y, Math.sin(t) * q), d = 0.68 + 0.32 * R(), c = v3(p.x + n.x * r[0] * d, p.y + n.y * r[1] * d, p.z + n.z * r[2] * d), f = v3(n.x + (R() - 0.5), n.y + (R() - 0.5), n.z + (R() - 0.5)).normalize(), a = v3(f.z, 0, -f.x); if (a.lengthSq() < 0.02) a.set(1, 0, 0); a.normalize(); const b = new Vector3().crossVectors(f, a), s = size * (0.75 + 0.5 * R()), k = 0.72 + 0.2 * (y * 0.5 + 0.5) + 0.16 * Math.min(1, Math.max(0, (c.y - cy) / 14)); this.card(c, a, b, s, s, v3(n.x * 0.8, n.y * 0.8 + 0.5, n.z * 0.8).normalize(), [k, k * 0.95, k * 0.98]); } }
  /** Fallen petals lying on the ground. */
  carpet(f: (x: number, z: number) => number, cx: number, cz: number, rad: number, count: number, size = 0.8, clear = 0) { const R = this.R, e = 0.4; for (let i = 0; i < count; i++) { const a = R() * 6.283, d = clear + (rad - clear) * Math.pow(R(), 0.8), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = f(x, z), sx = (f(x + e, z) - f(x - e, z)) / (2 * e), sz = (f(x, z + e) - f(x, z - e)) / (2 * e); if (Math.hypot(sx, sz) > 0.8) continue; const sp = R() * 6.283, u = v3(Math.cos(sp), sx * Math.cos(sp) + sz * Math.sin(sp), Math.sin(sp)), w = v3(-Math.sin(sp), -sx * Math.sin(sp) + sz * Math.cos(sp), Math.cos(sp)), s = size * (0.6 + 0.8 * R()); this.card(v3(x, y + 0.05 + R() * 0.03, z), u, w, s, s, v3(-sx, 1, -sz).normalize(), [1, 0.95, 0.97]); } }
  mesh(s: Stage, m: Matrix4 | null = null) { const g = new BufferGeometry(), F = (a: number[], k: number) => new BufferAttribute(new Float32Array(a), k); g.setAttribute('position', F(this.P, 3)); g.setAttribute('normal', F(this.N, 3)); g.setAttribute('uv', F(this.T, 2)); g.setAttribute('color', F(this.K, 3)); g.setAttribute('hub', F(this.H, 3)); g.setIndex(this.I); const o = new Mesh(g, s.mats.leaf.blossom); if (m) m.decompose(o.position, o.quaternion, o.scale); o.castShadow = o.receiveShadow = true; o.name = 'spring-blossom'; this.P = this.N = this.T = this.K = this.H = this.I = []; return o; }
}

/** Fold away the woodland trees that stand where something of ours stands this century, and put them back when the years turn. */
export function clearWoods(s: Stage, inWay: (x: number, z: number) => boolean) {
  const M = new Matrix4(), Z = new Matrix4().makeScale(0, 0, 0), p = new Vector3(), touched: { m: InstancedMesh; i: number; was: Matrix4 }[] = []; s.ctx.scene.traverse((o) => { const m = o as InstancedMesh; if (!m.isInstancedMesh || m.name !== 'woods') return; m.updateWorldMatrix(true, false); for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); if (M.elements[15] !== 1 || M.elements[5] === 0) continue; p.setFromMatrixPosition(M); if (Math.abs(p.x + 330) > 360 || !inWay(p.x, p.z)) continue; touched.push({ m, i, was: M.clone() }); m.setMatrixAt(i, Z); m.instanceMatrix.needsUpdate = true; } });
  const off = [...s.ctx.physics.colliders].filter((c) => c.enabled && c.tag === 'wood' && Math.hypot(c.box.max.x - c.box.min.x, c.box.max.z - c.box.min.z) < 3 && c.box.max.y - c.box.min.y < 9 && c.box.max.y - c.box.min.y > 2 && inWay((c.box.min.x + c.box.max.x) / 2, (c.box.min.z + c.box.max.z) / 2)); for (const c of off) c.enabled = false;
  s.onFree(() => { for (const { m, i, was } of touched) { m.setMatrixAt(i, was); m.instanceMatrix.needsUpdate = true; } for (const c of off) c.enabled = true; });
}
