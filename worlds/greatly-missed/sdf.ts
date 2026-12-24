/** Soft bodies: describe a shape as a distance function, get a smooth painted mesh. Surface nets over a grid. */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

export type Sdf = (x: number, y: number, z: number) => number;
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
export const sphere = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => Math.hypot(x - cx, y - cy, z - cz) - r;
/** Close enough to a true distance for smooth joins. */
export const ellipsoid = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; };
/** Rounded cone between two points with two radii. */
export const limb = (x: number, y: number, z: number, a: [number, number, number], b: [number, number, number], ra: number, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - (ra + (rb - ra) * h); };
export const box = (x: number, y: number, z: number, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, r = 0) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };

/** Mesh the zero surface of f inside a box. cell: grid size in metres. breathe: hand frames back while building. */
export async function sdfMesh(f: Sdf, min: [number, number, number], max: [number, number, number], cell: number, breathe?: () => Promise<void>): Promise<BufferGeometry> {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const v = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Coarse skip: a cell far from the surface tells us its neighbours are too.
  for (let k = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; ) { const d = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell), skip = Math.max(1, Math.floor(Math.abs(d) / cell * 0.5) - 1); for (let s = 0; s < skip && i < nx; s++, i++) v[id(i, j, k)] = d; } if (breathe) await breathe(); }
  const at = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [], I: number[] = [];
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const b = id(i, j, k); let m = 0; for (let c = 0; c < 8; c++) if (v[b + corner[c]] < 0) m |= 1 << c; if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [p, q] of edges) { const vp = v[b + corner[p]], vq = v[b + corner[q]]; if (vp < 0 === vq < 0) continue; const t = vp / (vp - vq); x += (p & 1) + ((q & 1) - (p & 1)) * t; y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++; }
      at[b] = P.length / 3; P.push(min[0] + (i + x / n) * cell, min[1] + (j + y / n) * cell, min[2] + (k + z / n) * cell);
    }
    if (breathe) await breathe();
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const b = id(i, j, k), s = v[b] < 0;
    if (s !== v[b + 1] < 0) quad(at[b - nx - nx * ny], at[b - nx * ny], at[b], at[b - nx], !s);
    if (s !== v[b + nx] < 0) quad(at[b - 1 - nx * ny], at[b - 1], at[b], at[b - nx * ny], !s);
    if (s !== v[b + nx * ny] < 0) quad(at[b - 1 - nx], at[b - nx], at[b], at[b - 1], !s);
  }
  const g = new BufferGeometry(), pos = new Float32Array(P), nor = new Float32Array(P.length), e = cell * 0.35, q = new Vector3();
  for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; q.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); nor[i] = q.x; nor[i + 1] = q.y; nor[i + 2] = q.z; if (breathe && i % 6000 === 0) await breathe(); }
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setIndex(I); return g;
}
