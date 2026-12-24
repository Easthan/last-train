/** A coarse picture of each room in 10 cm cells: colour and how full. The shader uses it for soft contact shade, furniture shadows and reflections. */
import { ClampToEdgeWrapping, Data3DTexture, LinearFilter, RGBAFormat, UnsignedByteType, Vector3 } from 'three';
import type { Geo } from './geo';
export const VOL = { x: 28, y: 28, z: 206, cell: 0.1, x0: -1.4, y0: 0, z0: -10.3 };
export function roomVolume(g: Geo, from = 0): Data3DTexture {
  const { x: X, y: Y, z: Z, cell } = VOL, n = X * Y * Z, sum = new Float32Array(n * 3), w = new Float32Array(n), p = new Vector3(), ab = new Vector3(), ac = new Vector3();
  g.each((a, b, c, rgb, _pat, anim) => {
    if (anim === 6 || anim === 1 || anim === 2) return; ab.subVectors(b, a); ac.subVectors(c, a); const area = p.crossVectors(ab, ac).length() / 2; if (area < 1e-6) return; const k = Math.max(1, Math.ceil(Math.sqrt(area) / 0.045)), share = area / ((k * (k + 1)) / 2);
    for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) { p.copy(a).addScaledVector(ab, (i + 0.33) / k).addScaledVector(ac, (j + 0.33) / k); const x = Math.floor((p.x - VOL.x0) / cell), y = Math.floor((p.y - VOL.y0) / cell), z = Math.floor((p.z - VOL.z0) / cell); if (x < 0 || y < 0 || z < 0 || x >= X || y >= Y || z >= Z) continue; const o = (z * Y + y) * X + x; w[o] += share; sum[o * 3] += rgb[0] * share; sum[o * 3 + 1] += rgb[1] * share; sum[o * 3 + 2] += rgb[2] * share; }
  }, from);
  const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) if (w[i] > 0) { d[i * 4] = (sum[i * 3] / w[i]) * 255; d[i * 4 + 1] = (sum[i * 3 + 1] / w[i]) * 255; d[i * 4 + 2] = (sum[i * 3 + 2] / w[i]) * 255; d[i * 4 + 3] = Math.min(1, w[i] / (cell * cell * 0.9)) * 255; }
  // Bleed colour one cell outwards, so filtering does not darken edges.
  for (let z = 1; z < Z - 1; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const o = (z * Y + y) * X + x; if (w[o] > 0) continue; let c = 0, r = 0, gg = 0, b = 0; for (const [q, ok] of [[o - 1, x > 0], [o + 1, x < X - 1], [o - X, y > 0], [o + X, y < Y - 1], [o - X * Y, true], [o + X * Y, true]] as [number, boolean][]) if (ok && w[q] > 0) { c++; r += d[q * 4]; gg += d[q * 4 + 1]; b += d[q * 4 + 2]; } if (c) { d[o * 4] = r / c; d[o * 4 + 1] = gg / c; d[o * 4 + 2] = b / c; } }
  const t = new Data3DTexture(d, X, Y, Z); t.format = RGBAFormat; t.type = UnsignedByteType; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
