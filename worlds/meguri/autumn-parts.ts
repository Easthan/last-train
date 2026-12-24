/** Small parts shared by the autumn face: joining, leaves cut from paper, twisted roofs, a way to put things on the sides of a turning tower. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Matrix4, Vector2, Vector3, type ColorRepresentation } from 'three';
import { displace, paint, type V3 } from '../../src/core';
import { C, limb } from './look';

/** Join painted geometry without welding: quick enough to do while the train is moving. Frees its parts. */
export function join(list: BufferGeometry[]): BufferGeometry {
  let n = 0; for (const g of list) n += g.index ? g.index.count : g.getAttribute('position').count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3); let o = 0;
  for (const g of list) { if (!g.getAttribute('normal')) g.computeVertexNormals(); const p = g.getAttribute('position').array, m = g.getAttribute('normal').array, k = g.getAttribute('color')?.array, ix = g.index?.array, c = ix ? ix.length : p.length / 3; for (let i = 0; i < c; i++) { const a = (ix ? ix[i] : i) * 3; for (let j = 0; j < 3; j++) { P[o + j] = p[a + j]; N[o + j] = m[a + j]; K[o + j] = k ? k[a + j] : 1; } o += 3; } g.dispose(); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('color', new BufferAttribute(K, 3)); return g;
}
/** A box standing on side k (0 = +Z, then turning) of a square tower turned by tw: x along the side, z out from the axis. */
export function onSide(k: number, tw: number, x: number, y: number, z: number, w: number, h: number, d: number, color: ColorRepresentation, rx = 0, rz = 0): BufferGeometry {
  const g = new BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); g.rotateY(tw + (k * Math.PI) / 2); return paint(g, color);
}
export const sidePoint = (k: number, tw: number, x: number, y: number, z: number): V3 => { const a = tw + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, y, -x * s + z * c]; };
/** A maple leaf cut from paper, lying in XY, stalk at the bottom, about 1 across. */
export function leafShape(color: ColorRepresentation = '#ffffff', lobes = 7): BufferGeometry {
  const pts: [number, number][] = [], n = lobes * 2 + 1; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + 0.34 + ((Math.PI * 2 - 0.68) * i) / (n - 1), tip = i % 2 === 1, up = 0.5 + 0.5 * Math.sin(a), r = tip ? 0.2 + 0.36 * up ** 0.8 : 0.17 + 0.05 * up; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const P: number[] = []; for (let i = 0; i < n; i++) { const [x, y] = pts[i], [u, v] = pts[(i + 1) % n]; P.push(0, 0, 0.05, x, y, -0.02 - 0.06 * Math.abs(x), u, v, -0.02 - 0.06 * Math.abs(u)); } P.push(-0.012, -0.2, 0, 0.012, -0.2, 0, 0, -0.55, 0.03);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return paint(g, color);
}
export interface Skirt { a: number; b: number; y0: number; y1: number; lift: number; twA: number; twB: number; color: ColorRepresentation; ribs: number; keep?: (k: number, u: number) => boolean }
/** One roof of a turning tower: the eave belongs to the storey below, the top to the storey above, and the tiles sweep round between them. b = 0 closes it to a point. */
export function skirt(o: Skirt): BufferGeometry[] {
  const low = o.ribs < 14, nu = low ? 8 : 14, nv = low ? 3 : 5, th = 0.3, out: BufferGeometry[] = [], base = new Color(o.color), up = (u: number, t: number) => o.lift * Math.pow(Math.abs(u), 4) * (1 - t) ** 2;
  const pt = (k: number, u: number, t: number, dy = 0): V3 => { const h = (o.a + (o.b - o.a) * t) * (1 + 0.05 * Math.pow(Math.abs(u), 4) * (1 - t)), y = o.y0 + (o.y1 - o.y0) * (0.3 * t + 0.7 * t * t) + up(u, t) + dy; return sidePoint(k, o.twA + (o.twB - o.twA) * t, u * h, y, h); };
  const T: number[] = [], K: number[] = [], c = new Color(), tri = (a: V3, b: V3, d: V3, s: number) => { T.push(...a, ...b, ...d); c.copy(base).multiplyScalar(s); for (let i = 0; i < 3; i++) K.push(c.r, c.g, c.b); }, quad = (a: V3, b: V3, d: V3, e: V3, s: number) => { tri(a, b, d, s); tri(b, e, d, s); };
  for (let k = 0; k < 4; k++) for (let i = 0; i < nu; i++) { const u = (i / nu) * 2 - 1, v = ((i + 1) / nu) * 2 - 1; if (o.keep && !o.keep(k, (u + v) / 2)) continue; for (let j = 0; j < nv; j++) { const t = j / nv, q = (j + 1) / nv; quad(pt(k, u, t), pt(k, v, t), pt(k, u, q), pt(k, v, q), 0.78 + 0.2 * t + (j % 2) * 0.07); if (j < (low ? 2 : 3)) quad(pt(k, v, t, -th), pt(k, u, t, -th), pt(k, v, q, -th), pt(k, u, q, -th), 0.36); } quad(pt(k, u, 0, -th), pt(k, v, 0, -th), pt(k, u, 0), pt(k, v, 0), 0.62);
    // a pale line under the eave, as if the block was wiped there
    quad(pt(k, u, 0.02, -th - 0.13), pt(k, v, 0.02, -th - 0.13), pt(k, u, 0, -th), pt(k, v, 0, -th), 1.9); }
  // Rows of round tiles, running up and round.
  for (let k = 0; k < 4; k++) for (let i = 0; i < o.ribs; i++) { const u = ((i + 0.5) / o.ribs) * 2 - 1; if (o.keep && !o.keep(k, u)) continue; const w = 0.085 / o.a, m = low ? 2 : 4; for (let j = 0; j < m; j++) { const t = (j / m) * 0.98, q = ((j + 1) / m) * 0.98, w0 = w * (1 + t * 0.3), A = pt(k, u - w0, t, 0.01), B = pt(k, u, t, 0.13), D = pt(k, u + w0, t, 0.01), E = pt(k, u - w0, q, 0.01), F = pt(k, u, q, 0.13), G = pt(k, u + w0, q, 0.01); quad(A, B, E, F, 1.12); quad(B, D, F, G, 0.86); if (j === 0) tri(A, D, B, 1.7); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(T), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); g.computeVertexNormals(); out.push(g);
  // Hips that run out past the corner and curl.
  for (let k = 0; k < 4; k++) { if (o.keep && !o.keep(k, 0.95)) continue; const p: V3[] = []; for (let j = 5; j >= 0; j--) p.push(pt(k, 1, (j / 5) * (o.b < 0.1 ? 0.96 : 1), 0.12)); const e = p[5], d = p[4], l = Math.hypot(e[0] - d[0], e[2] - d[2]), x = (e[0] - d[0]) / l, z = (e[2] - d[2]) / l; p.push([e[0] + x * 0.45, e[1] + 0.32, e[2] + z * 0.45], [e[0] + x * 0.62, e[1] + 0.8, e[2] + z * 0.62], [e[0] + x * 0.42, e[1] + 1.12, e[2] + z * 0.42]); out.push(limb(p, 0.2, 0.07, base.clone().multiplyScalar(0.7), 5, 2 + k)); }
  return out;
}
/** Where a roof's corner hangs its chime. */
export const cornerOf = (o: Skirt, k: number): V3 => sidePoint(k, o.twA, o.a * 1.05, o.y0 + o.lift - 0.35, o.a * 1.05);
export const lathe = (pts: [number, number][]) => pts.map(([x, y]) => new Vector2(x, y));
/** The bell's outline from lip to crown, radius 1 at the lip, height 2.15. */
export const BELL: [number, number][] = [[0.93, 0.04], [1, 0], [1.02, 0.1], [0.96, 0.2], [0.92, 0.34], [0.905, 0.42], [0.93, 0.46], [0.9, 0.5], [0.87, 0.85], [0.85, 1.15], [0.875, 1.19], [0.845, 1.23], [0.81, 1.5], [0.74, 1.72], [0.6, 1.9], [0.38, 2.02], [0.12, 2.06], [0, 2.06]];
/** A small stone: far fewer faces than look.ts's rock, for things there are many of. */
export const stone = (r: number, seed: number, color: ColorRepresentation) => { const g = displace(new IcosahedronGeometry(r, 1), r * 0.5, 0.9 / r, seed); g.scale(1, 0.72, 1); const c = new Color(color); return paint(g, (_p, n, o) => { o.copy(c).multiplyScalar(0.74 + 0.3 * Math.max(0, n.y)); }); };
/** Still things from all over the face, gathered into one drawn mesh each for stone and timber, and for lamps. */
const pools = new WeakMap<object, { flat: BufferGeometry[]; lamp: BufferGeometry[] }>();
export function pool(stage: object) { let p = pools.get(stage); if (!p) pools.set(stage, (p = { flat: [], lamp: [] })); return p; }
export const place = (m: Matrix4, p: V3) => new Vector3(...p).applyMatrix4(m);
void C;
