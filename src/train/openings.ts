/** Every hole light can come through, as shapes for the walls and as a small picture for the shader. */
import { ClampToEdgeWrapping, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three';
import { WINDOWS, type Win } from './layout';

export type Loop = [number, number][];
/** Outline of a window in (z, y): straight sides, a flattened arch above, rounded feet. Runs counter-clockwise. */
export function outline(w: Win, grow = 0, n = 10): Loop {
  const a = w.w / 2 + grow, y0 = w.sill - grow, sp = w.spring, hd = w.head + grow, o: Loop = [];
  if (w.tint === 'port') { const cy = (w.sill + w.head) / 2, r = (w.head - w.sill) / 2 + grow; for (let i = 0; i < n * 3; i++) { const t = (i / (n * 3)) * Math.PI * 2; o.push([w.z + Math.cos(t) * a, cy + Math.sin(t) * r]); } return o; }
  const r = 0.09; for (let i = 0; i <= 3; i++) { const t = Math.PI + (i / 3) * (Math.PI / 2); o.push([w.z - a + r + Math.cos(t) * r, y0 + r + Math.sin(t) * r]); } for (let i = 0; i <= 3; i++) { const t = Math.PI * 1.5 + (i / 3) * (Math.PI / 2); o.push([w.z + a - r + Math.cos(t) * r, y0 + r + Math.sin(t) * r]); }
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI, c = Math.cos(t), s = Math.sin(t); o.push([w.z + Math.sign(c) * Math.abs(c) ** 0.8 * a, sp + s ** 0.8 * (hd - sp)]); } return o;
}
/** Glazed openings in the ceiling: centre z, length along z, half width across. */
export interface Sky { z: number; l: number; x: number }
export const SKYLIGHTS: Sky[][] = [
  [{ z: -6.2, l: 3.6, x: 0.42 }], [-6.9, -4.1, 4.1, 6.9].map((z) => ({ z, l: 1.9, x: 0.4 })), [-6.8, -3.9].map((z) => ({ z, l: 1.9, x: 0.36 })), [-7.2, -3.4, 3.4, 7.2].map((z) => ({ z, l: 0.9, x: 0.3 })), [-8.6, -6.6, -4.6, -2.6, 0, 2.6, 4.6, 6.6].map((z) => ({ z, l: z ? 1.84 : 2.9, x: 1.14 })),
];
/** Glass doors: the pane within each leaf. */
export const DOOR = { half: 0.8, head: 2.12, pane: { z0: 0.13, z1: 0.68, y0: 0.62, y1: 1.92 } };
export const TINTS = ['#e8a13a', '#c9502e', '#4f9a8a', '#e9c877', '#3f6fa8', '#d98a6a'];

/** Four pictures: left wall, right wall, roof, ends (front half | back half). Colour is what the glass lets through. */
export function lightMask(car: number, high: boolean): DataArrayTexture {
  const W = high ? 1024 : 512, H = high ? 128 : 64, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true })!, data = new Uint8Array(W * H * 4 * 4);
  const X = (z: number) => ((z + 10) / 20) * W, Y = (y: number) => (1 - y / 3) * H; const clear = () => { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }, keep = (layer: number) => { const d = c.getImageData(0, 0, W, H).data; for (let y = 0; y < H; y++) data.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), (layer * H + y) * W * 4); };
  const path = (l: Loop) => { c.beginPath(); l.forEach(([z, y], i) => (i ? c.lineTo(X(z), Y(y)) : c.moveTo(X(z), Y(y)))); c.closePath(); };
  for (const side of [-1, 1]) { clear();
    for (const w of WINDOWS[car]) if (w.side === side) { path(outline(w, -0.02)); c.save(); c.clip(); c.fillStyle = '#f4fbf6'; c.fillRect(0, 0, W, H); if (w.tint === 'fan') fanLight(w, (z, y) => [X(z), Y(y)], c); if (w.tint === 'port') { c.fillStyle = '#d8efe6'; c.fillRect(0, 0, W, H); } c.strokeStyle = '#000'; c.lineWidth = (0.035 / 20) * W; if (w.tint !== 'port' && w.tint !== 'fan') { c.beginPath(); c.moveTo(X(w.z), 0); c.lineTo(X(w.z), H); c.stroke(); } c.lineWidth = (0.04 / 3) * H; c.beginPath(); c.moveTo(X(w.z - w.w), Y(w.spring - 0.02)); c.lineTo(X(w.z + w.w), Y(w.spring - 0.02)); if (w.tint !== 'port') c.stroke(); c.restore(); }
    const p = DOOR.pane; c.fillStyle = '#eef8f2'; for (const e of [-1, 1]) c.fillRect(X(e < 0 ? -p.z1 : p.z0), Y(p.y1), X(p.z1) - X(p.z0), Y(p.y0) - Y(p.y1)); keep(side < 0 ? 0 : 1); }
  clear(); const RX = (x: number) => (0.5 - x / 3.2) * H; for (const s of SKYLIGHTS[car]) { c.fillStyle = car === 4 ? '#e6f4ea' : '#f2e6c4'; c.fillRect(X(s.z - s.l / 2 + 0.04), RX(s.x), (s.l - 0.08) * W / 20, RX(-s.x) - RX(s.x)); c.fillStyle = '#000'; const n = car === 4 ? 3 : 1; for (let i = 1; i <= n; i++) c.fillRect(X(s.z - s.l / 2 + (s.l * i) / (n + 1) - 0.02), 0, Math.max(1.5, (0.04 / 20) * W), H); if (car === 4) for (const x of [-0.6, 0, 0.6]) c.fillRect(0, RX(x) - 1, W, 2); } keep(2);
  clear(); if (car === 0 || car === 4) { const o = car === 0 ? 0 : W / 2; c.fillStyle = '#eef8f4'; c.fillRect(o + W * 0.03, Y(2.32), W * 0.44, Y(0.82) - Y(2.32)); c.fillStyle = '#000'; for (let i = 1; i < 7; i++) c.fillRect(o + (W / 2) * (i / 7) - W * 0.004, 0, W * 0.008, H); } keep(3);
  const t = new DataArrayTexture(data, W, H, 4); t.format = RGBAFormat; t.type = UnsignedByteType; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Stained glass in the head of a saloon window: a rising fan. Shared by the light and by the glass you see. */
export function fanLight(w: Win, at: (z: number, y: number) => [number, number], c: CanvasRenderingContext2D) {
  const n = 9, y0 = w.spring, R = w.w; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, ring = (r0: number, r1: number, col: string) => { c.fillStyle = col; c.beginPath(); const q: [number, number][] = [[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * r1, Math.sin(a) * r1], [Math.cos(b) * r1, Math.sin(b) * r1], [Math.cos(b) * r0, Math.sin(b) * r0]]; q.forEach(([z, y], k) => { const p = at(w.z + z, y0 + y * 0.26); if (k) c.lineTo(...p); else c.moveTo(...p); }); c.fill(); }; ring(0.0, 0.3, TINTS[3]); ring(0.3, 0.52, TINTS[i % 2 ? 0 : 1]); ring(0.52, R, TINTS[[2, 5, 4][i % 3]]); }
}
