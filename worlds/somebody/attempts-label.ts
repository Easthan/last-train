/** Yellow inspection labels, all on one painted sheet: one texture, one draw call. */
import { BufferAttribute, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, type BufferGeometry } from 'three';
import { drawTexture, mergeGeometries } from '../../src/core';
import { beamGeo } from './kit';
import { PAL } from './layout';
export interface Label { no: string; lines: string[]; at: Matrix4; w: number; /** Height of the board's middle above its origin; posts reach the ground. */ up: number }
export function labels(list: Label[]): { board: Mesh; posts: BufferGeometry[] } {
  const W = 512, H = 288, cols = 2, rows = Math.ceil(list.length / cols), tex = drawTexture(W * cols, H * rows, (c) => list.forEach((l, i) => {
    c.save(); c.translate((i % cols) * W, Math.floor(i / cols) * H); c.fillStyle = PAL.signal; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(140,80,20,.13)'; for (let k = 0; k < 26; k++) c.fillRect(((k * 197 + i * 61) % W), ((k * 89 + i * 37) % H), 6 + (k % 5) * 9, 3); c.strokeStyle = '#3a3557'; c.lineWidth = 7; c.strokeRect(14, 14, W - 28, H - 28); c.lineWidth = 2; c.strokeRect(24, 24, W - 48, H - 48);
    c.fillStyle = '#2b3050'; c.textBaseline = 'middle'; c.font = '700 26px Georgia, serif'; c.fillText('INSPECTED', 46, 56); c.font = '700 66px Georgia, serif'; c.textAlign = 'right'; c.fillText(l.no, W - 44, 66); c.textAlign = 'left'; c.fillRect(46, 104, W - 92, 3); let px = 42; c.font = `italic 600 ${px}px Georgia, serif`; const wide = Math.max(...l.lines.map((t) => c.measureText(t).width)); px = Math.min(42, Math.floor((42 * (W - 96)) / wide)); c.font = `italic 600 ${px}px Georgia, serif`; l.lines.forEach((t, k) => c.fillText(t, 46, 148 + k * 50)); 
    c.strokeStyle = 'rgba(180,60,50,.55)'; c.lineWidth = 5; c.translate(W - 78, H - 66); c.rotate(-0.3); c.beginPath(); c.arc(0, 0, 33, 0, 7); c.stroke(); c.fillStyle = 'rgba(180,60,50,.6)'; c.font = '700 17px Georgia, serif'; c.textAlign = 'center'; c.fillText('TRY', 0, -9); c.fillText('AGAIN', 0, 11); c.restore();
  }));
  const posts: BufferGeometry[] = [], gs = list.map((l, i) => { const h = (l.w * H) / W, g = new PlaneGeometry(l.w, h), uv = g.getAttribute('uv') as BufferAttribute; for (let k = 0; k < 4; k++) uv.setXY(k, ((i % cols) + uv.getX(k)) / cols, 1 - (Math.floor(i / cols) + 1 - uv.getY(k)) / rows); g.rotateX(-0.12); g.translate(0, l.up, 0); g.applyMatrix4(l.at); const t = l.w * 0.035; for (const s of [-1, 1]) posts.push(beamGeo([s * l.w * 0.36, -1, -t * 1.6 - h * 0.09], [s * l.w * 0.36, l.up + h * 0.3, -t * 1.6 - h * 0.09], t, PAL.steel).applyMatrix4(l.at)); const bz = -t * 0.7 - h * 0.075; posts.push(beamGeo([-l.w / 2, l.up, bz], [l.w / 2, l.up, bz], t * 0.7, PAL.brick, h * 0.98).applyMatrix4(l.at.clone())); return g; });
  const m = new Mesh(mergeGeometries(gs)!, new MeshLambertMaterial({ map: tex })); m.receiveShadow = true; return { board: m, posts };
}
