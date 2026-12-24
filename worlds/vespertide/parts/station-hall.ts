import { rosette } from './station-row';
/** Lanternhead's train hall: a bell cut lengthwise, hung over the track, one side open to the trench. */
import { CatmullRomCurve3, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { at, fbm3, rng } from '../../../src/core';
import { Bag, K, V, bar, bench, block, chain, flat, hot, lamp, lathe, loft, mixed, ogee, pier, pot, rod, smallBell, tone, wall, windowAt, shift, bellRoof, roofTone, rect } from './station-lib';

/** Half the bell: [distance from the middle line x = 5, height]. */
const HALF = new CatmullRomCurve3([V(19.4, -0.95, 0), V(17.2, 1.2, 0), V(15.6, 4.4, 0), V(14.7, 8.5, 0), V(13.7, 12.6, 0), V(11.8, 16.6, 0), V(8.6, 19.8, 0), V(4.8, 21.8, 0), V(2.1, 23.6, 0), V(0.7, 26, 0), V(0, 29, 0)], false, 'centripetal');
export const ARC = HALF.getLength();
const N = 80, SAMP = Array.from({ length: N + 1 }, (_, i) => HALF.getPointAt(i / N));
/** A point on the hall's skin: v metres up from the foot, side -1 cliff, 1 trench, h metres inwards. */
export function skin(v: number, side: number, z: number, h = 0, out = new Vector3()) { const f = Math.max(0, Math.min(N - 0.001, (v / ARC) * N)), i = Math.floor(f), a = SAMP[i], b = SAMP[i + 1], k = f - i, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); const x = a.x + dx * k, y = a.y + dy * k; return out.set(5 + side * (x - (dy / l) * h), y + (dx / l) * h, z); }
export const RIBS = [-112, -103, -94, -85, -76, -67, -58, -49, -40, -20, -11, -2, 7];

export function hallFrame(b: Bag, ribs: Bag, phone: boolean) {
  const seg = phone ? 12 : 22, metal = mixed('#6d5a3a', K.verdi, 0.45, 0.35, 4), r = rng('hall');
  for (const z of RIBS) {
    const big = z === -40 || z === -20;
    for (const s of [-1, 1]) {
      const p = (h: number) => Array.from({ length: seg + 1 }, (_, i) => skin((i / seg) * ARC, s, z, h)); const w = big ? 0.62 : 0.42;
      ribs.add('stone', bar(p(0), w, 0.3), metal); ribs.add('stone', bar(p(1.25).map((q, i) => (i === seg ? q.set(5, 26.5, z) : q)), w * 0.8, 0.2), metal);
      // Lacing: rings that shrink towards the crown, like a peal running up the scale.
      const m = phone ? 5 : 14; for (let i = 0; i < m; i++) { const v = ((i + 0.5) / m) * ARC * 0.9, a = skin(v, s, z, 0.6), g = new TorusGeometry(0.5 - i * 0.012, 0.05, 3, phone ? 6 : 9); b.add('stone', at(g, a.x, a.y, z), i % 4 === 1 ? tone('#b98a3e', 0.1, i) : metal); }
      // Foot: a stone shoe with a bronze boot.
      const f = skin(0.3, s, z); b.add('stone', at(loft([[-0.2, 1.1, 0.9], [0.5, 1.05, 0.85], [0.7, 0.85, 0.65], [1.5, 0.62, 0.5], [1.6, 0.75, 0.6], [1.78, 0.6, 0.45]], 0.14, 0, 1), f.x - s * 0.35, -0.95, z), tone(K.bone, 0.14, z)); b.hull(1.9, 5, 1.2, f.x - s * 0.6, 1.4, z);
    }
    // Crown: a spire that is a bell with its mouth to the sky's light.
    b.add('stone', at(lathe([[0.62, -3.2], [0.5, -2], [0.34, -0.8], [0.6, -0.5], [0.62, -0.3], [0.2, 0.1], [0.1, 1.4], [0.24, 1.6], [0.1, 1.85], [0.001, big ? 5 : 3.2]], 8), 5, 28.6, z), tone('#b98a3e', 0.12, 2));
    if (big) smallBell(b, 5, 22.2, z, 0.7);
  }
  // Purlins, and the long glazing bars between them.
  for (const s of [-1, 1]) for (let i = 0; i <= 13; i++) { const v = 3 + i * ((ARC - 5) / 13); if ((s > 0 && v < 14.5) || (s < 0 && v > 3.5 && v < 21)) continue; const a = skin(v, s, RIBS[0], 0.05), c = skin(v, s, RIBS[RIBS.length - 1], 0.05); const t = i % 4 === 1; b.add('stone', bar([a, c], t ? 0.3 : 0.1, t ? 0.34 : 0.1, V(0, 1, 0)), metal); }
  // Trench side: great ogee arches from foot to foot. The widest is the way out.
  for (let i = 0; i < RIBS.length - 1; i++) {
    const z0 = RIBS[i], z1 = RIBS[i + 1], w = z1 - z0, wide = w > 12, q = ogee(w - 0.6, 1, wide ? 12 : 7, 0.5), base = 2.2, top = wide ? 15.2 : 13.2, line = (h: number, k: number) => q.map((p) => skin(base + (top - base) * p.y * k, 1, (z0 + z1) / 2 + p.x, h));
    b.add('stone', bar(line(0.1, 1), 0.36, 0.3, V(1, 0, 0)), metal); b.add('stone', bar(line(0.1, 1.045).map((p) => p), 0.16, 0.12, V(1, 0, 0)), tone('#c79a48', 0.1, 1));
    // Combed spandrels hang from the top beam to the arch.
    const n = (wide ? 26 : 12) / (phone ? 2 : 1); for (let k = 1; k < n; k++) { const x = (k / n - 0.5) * (w - 0.8), u = Math.abs(x) / ((w - 0.6) / 2); let hy = 0.5; for (let j = 0; j < q.length - 1; j++) if ((q[j].x <= x && q[j + 1].x >= x)) { const t = (x - q[j].x) / Math.max(1e-4, q[j + 1].x - q[j].x); hy = q[j].y + (q[j + 1].y - q[j].y) * t; } void u; const v0 = base + (top - base) * hy, v1 = wide ? 16.3 : 14.6; if (v1 - v0 < 0.4) continue; const z = (z0 + z1) / 2 + x; b.add('stone', bar(phone ? [skin(v0, 1, z, 0.1), skin(v1, 1, z, 0.1)] : [skin(v0, 1, z, 0.1), skin((v0 + v1) / 2, 1, z, 0.1), skin(v1, 1, z, 0.1)], 0.07, 0.07, V(0, 0, 1), false), metal); }
    if (wide) { smallBell(b, skin(top, 1, -30, 0.1).x, skin(top, 1, -30).y - 2.1, -30, 0.75, mixed('#d9a23e', '#c8953f', 0.5, 1)); b.add('stone', at(new SphereGeometry(0.32, 8, 6), skin(top, 1, -30, 0.1).x, skin(top, 1, -30).y, -30), '#d9a23e'); }
    void r;
  }
}
/** Panes: green to amber, some fallen. */
export function hallGlass(b: Bag, phone: boolean) {
  const cols = ['#8fc79a', '#b9d890', '#e3cf72', '#e9a94a', '#d8743a', '#7fb894'], rows = phone ? 8 : 14, r = rng('panes'); const nz = phone ? 2 : 4;
  for (const s of [-1, 1]) { const lo = s < 0 ? 22.4 : 16.4, dv = (ARC - 2.6 - lo) / rows; for (let i = 0; i < RIBS.length - 1; i++) { const z0 = RIBS[i], w = RIBS[i + 1] - z0, m = w > 12 ? nz * 2 : nz; for (let k = 0; k < m; k++) for (let j = 0; j < rows; j++) { const hole = fbm3(i * 0.9 + k * 0.23, j * 0.33, s * 5, 3, 12); if (hole > 0.2 || r() < 0.05) continue; const za = z0 + (k / m) * w + 0.07, zb = z0 + ((k + 1) / m) * w - 0.07, v0 = lo + j * dv + 0.05, v1 = v0 + dv - 0.1; const pts = [skin(v0, s, za), skin(v0, s, zb), skin(v1, s, zb), skin(v1, s, za)]; const g = flat([new Vector2(0, 0), new Vector2(1, 0), new Vector2(1, 1), new Vector2(0, 1)]), P = g.getAttribute('position'); for (let q = 0; q < 4; q++) { const e = pts[P.getX(q) < 0.5 ? (P.getY(q) < 0.5 ? 0 : 3) : P.getY(q) < 0.5 ? 1 : 2]; P.setXYZ(q, e.x, e.y, e.z); } g.deleteAttribute('uv'); g.computeVertexNormals(); const band = Math.abs((k + 0.5) / m - 0.5) * 2, ci = j / rows + band * 0.35 + r() * 0.22; b.add('glass', g, cols[Math.min(5, Math.floor((s < 0 ? ci : 1.25 - ci) * 4.4) + (r() < 0.12 ? 1 : 0)) < 0 ? 0 : Math.max(0, Math.min(5, Math.floor((s < 0 ? ci : 1.25 - ci) * 4.4)))]); } } }
}
/** Everything on the platform and the ledge below it. */
export function hallDress(b: Bag, phone: boolean) {
  const r = rng('platform');
  // Tiled platform: worn cream field, vermilion guide line, a bell rosette where the doors open.
  const Y = 1.206; const ts = phone ? 1.36 : 0.68; for (let z = -110.9; z < 5.9; z += ts) for (let x = 2.55; x < 10.7; x += ts) { const edge = x > 9.2 || x < 2.7, d = Math.hypot(x + ts / 2 - 6, z + ts / 2 + 30), ring = false; if (d < 3) continue; const q = flat(rect(x + 0.012, -z - ts + 0.012, Math.min(10.72, x + ts - 0.012), -z - 0.012)); q.rotateX(-Math.PI / 2); q.translate(0, Y, 0); b.add('stone', q, tone(ring ? (Math.floor(d / 0.7) % 3 === 0 ? '#a8563e' : Math.floor(d / 0.7) % 3 === 1 ? '#d8c39a' : '#7a8f78') : edge ? '#8f9c84' : Math.abs(((x - 6) ** 2) ** 0.5 + Math.abs(((z + 200) % 5.44) - 2.72) - 1.7) < 0.36 ? '#b07a5a' : r() < 0.1 ? '#b8a07c' : r() < 0.5 ? '#d0c09e' : '#c4b392', 0.1, 3)); }
  rosette(b, 6, Y + 0.004, -30, [[0.5, 8, '#c9a050'], [1.25, 16, '#a8563e', '#d8c39a'], [1.55, 24, '#4d7a68'], [2.6, 24, '#d8c39a', '#c9a468', '#d8c39a', '#a8563e'], [2.95, 48, '#7a8f78', '#a89a7c'], [3.5, 40, '#c4b392', '#b8a888']]);
  // Lamps in a long line, lower and lower towards the door.
  for (let z = -106; z <= 0; z += phone ? 12 : 7.5) { const d = Math.abs(z + 30); lamp(b, 8.6, 6.2 + Math.min(3.6, d * 0.06), z, 1.25, 22 - Math.min(3, d * 0.06), 2.6); if (!phone) lamp(b, 12.6, 7.8 + Math.min(3, d * 0.05), z + 3.7, 0.85, 12, 2.2); }
  // The three great lamps in the open bay.
  for (const [z, y, s] of [[-37, 9.6, 2.3], [-30, 11.4, 3.1], [-23, 9.6, 2.3]] as const) lamp(b, 15.2, y, z, s, 22 - y - s * 0.6, 2.2);
  for (const z of [-104, -72, -62, -52, -14, -6]) bench(b, 9.9, 1.2, z, 3, Math.PI);
  for (const z of [-68, -57, -46.5, -17.5, -9.6, 1.5]) pot(b, 9.7, 1.2, z, 1.15, z % 2 ? K.verm : '#3f7a62', true, Math.abs(z));
  // Luggage nobody came back for.
  const trunk = (x: number, z: number, w: number, h: number, d: number, ry: number, c: string, y = 1.2) => { b.add('stone', at(block(w, h, d, 0.98, 0.05), x, y, z, ry), tone(c, 0.12, x)); for (const s of [-0.3, 0.3]) b.add('stone', at(block(0.07, h + 0.03, d + 0.03, 0.98, 0.01), x + Math.cos(ry) * s * w, y, z - Math.sin(ry) * s * w, ry), '#c79a48'); };
  trunk(8.9, -64.6, 1.2, 0.6, 0.6, 1.7, '#7a4630'); trunk(8.95, -64.5, 0.9, 0.36, 0.5, 1.5, K.green, 1.8); trunk(9.6, -48.9, 0.8, 0.5, 0.45, 0.4, '#a5542f'); b.hull(0.7, 1, 1.3, 8.9, 1.7, -64.6);
  // Steps, the breadth of the open bay, from the platform to the ledge.
  for (let i = 0; i < 6; i++) { const y = 0.9 - i * 0.35, x = 10.75 + i * 0.62; b.add('stone', at(loft([[-0.35, 0.34, 9 + i * 0.35], [-0.05, 0.34, 9 + i * 0.35], [0, 0.29, 8.95 + i * 0.35]], 0.04, phone ? 2 : 12), x + 0.31, y, -30), tone(i % 2 ? '#d3c3a0' : '#c4b392', 0.16, i)); } b.hulls.push(at(wall([new Vector2(10.6, 1.2), new Vector2(10.6, -1.2), new Vector2(14.6, -1.0)], [], 21), 0, 0, -30));
  for (const s of [-1, 1]) { b.add('stone', at(loft([[-2.2, 0.8, 0.8], [0.2, 0.74, 0.74], [0.35, 0.9, 0.9], [0.55, 0.85, 0.85]], 0.1), 11.6, 1.2, -30 + s * 10.4), tone(K.bone, 0.14, s)); lampPost(b, 11.6, 1.75, -30 + s * 10.4, 3.2); b.hull(1.6, 6, 1.6, 11.6, 1, -30 + s * 10.4); }
  // Back stairs at the southern end, for a short cut to the Grand Stair.
  for (let i = 0; i < 6; i++) b.add('stone', at(block(0.7, 0.35, 5), 11.05 + i * 0.62, 0.55 - i * 0.35, 1.5), tone('#c4b392', 0.14, i)); b.hulls.push(at(wall([new Vector2(10.6, 1.2), new Vector2(10.6, -1.2), new Vector2(14.6, -1.0)], [], 5), 0, 0, 1.5));
  for (const z of [-0.95 - 0.35, 4.3]) balustrade2(b, V(10.55, 1.2, z), V(14.7, -0.95, z));
  // Skirt of the platform: little arches, a lamp in each third one.
  for (let z = -109; z < 5; z += 3.5) { if (z > -42.5 && z < -18.5) continue; if (z > -2) continue; const o = ogee(2.3, 1.55, 4); b.add('stone', at(wall(rect(-1.75, 0, 1.75, 2.1), [shift(o, 0, 0.12)], 0.3), 10.86, -0.92, z, Math.PI / 2), tone(K.bone, 0.14, z)); const p = flat(shift(o, 0, 0.12)); b.add('stone', at(p, 10.8, -0.92, z, Math.PI / 2), '#4a3a32'); }
}
const balustrade2 = (b: Bag, a: Vector3, c: Vector3) => { b.add('stone', bar([a.clone().add(V(0, 1, 0)), c.clone().add(V(0, 1, 0))], 0.22, 0.12, V(0, 0, 1)), tone('#a8743a', 0.1, 2)); for (let i = 0; i <= 5; i++) { const p = a.clone().lerp(c, i / 5); b.add('stone', rod(p, p.clone().add(V(0, 1, 0)), 0.05), K.iron); } b.hull(4.4, 1.3, 0.2, (a.x + c.x) / 2, (a.y + c.y) / 2 + 0.6, a.z, 0, 0, -0.47); };
export function lampPost(b: Bag, x: number, y: number, z: number, h: number, ry = 0, s = 1.1) {
  b.add('stone', at(lathe([[0.34, 0], [0.32, 0.12], [0.16, 0.3], [0.12, 0.7], [0.15, 0.78], [0.09, 0.9], [0.065, h - 0.1], [0.12, h], [0.05, h + 0.1], [0.001, h + 0.5]], 8), x, y, z), mixed('#5a5a48', K.verdi, 0.5, 1.4, x)); const c = Math.cos(ry), q = -Math.sin(ry), arm = [0, 0.4, 0.75, 0.9].map((t, i) => V(x + c * t * s, y + h + [0, 0.28, 0.16, -0.08][i], z + q * t * s)); b.add('stone', bar(arm, 0.05, 0.07, V(-q, 0, c)), K.iron); lamp(b, arm[3].x, y + h - 0.75 * s, arm[3].z, s);
}
/** The keeper's lodge: one room, a table laid for two. Floor is level with the platform. Origin at floor centre; the door faces -x. */
export function lodge(b: Bag) {
  const W = 4.4, D = 4.6, H = 4.1, wallC = mixed('#d8b06a', K.cream, 0.3, 0.7, 3), inC = tone('#dcc49a', 0.12, 4, 0.8);
  b.add('stone', at(block(W * 2 + 1.4, 2.12, D * 2 + 1.4, 0.98, 0.12), 0, -2.13, 0), tone(K.bone, 0.16, 8)); for (let i = 0; i < 11; i++) b.add('stone', at(block(0.76, 0.04, D * 2 - 0.4, 1, 0.01), -3.95 + i * 0.79, 0, 0), tone(i % 2 ? '#8a5a38' : '#9a6840', 0.12, i));
  const win = (x: number, w = 1.3, h = 2, y = 1.1) => shift(ogee(w, h, 5), x, y), door = shift(ogee(1.9, 3.1, 6), 0, 0.02);
  const face = (len: number, holes: Vector2[][], x: number, z: number, ry: number) => { b.add('stone', at(wall(rect(-len, 0, len, H), holes, 0.36), x, 0, z, ry), (p, n, c) => { (Math.abs(p.z) < 0.17 ? inC : p.z > 0 ? wallC : inC)(p, n, c); if (p.y < 0.9 && p.z > 0.1) c.set('#8f4a3a'); }); for (const h of holes) { const m = h.map((q) => q.clone()), cx = (Math.min(...m.map((q) => q.x)) + Math.max(...m.map((q) => q.x))) / 2; void cx; for (const s of [0.2, -0.2]) b.add('stone', at(bar(m.map((q) => V(q.x, q.y, s)), 0.14, 0.18), x, 0, z, ry), tone(K.verm, 0.1, 2)); } };
  face(D, [door, win(-3), win(3)], -W, 0, -Math.PI / 2); face(D, [win(-2.2, 2, 2.4, 0.95), win(2.2, 2, 2.4, 0.95)], W, 0, Math.PI / 2); face(W, [win(-2, 1.5, 2.1), win(1.6, 1.5, 2.1)], 0, D, 0); face(W, [], 0, -D, Math.PI);
  const wallHull = (w: number, d: number, x: number, z: number) => b.hull(w, H, d, x, H / 2, z); wallHull(0.4, D - 0.9, -W, -(D + 0.9) / 2); wallHull(0.4, D - 0.9, -W, (D + 0.9) / 2); wallHull(0.4, D * 2, W, 0); wallHull(W * 2, 0.4, 0, D); wallHull(W * 2, 0.4, 0, -D); b.hull(W * 2 + 1.4, 2.2, D * 2 + 1.4, 0, -1.08, 0); b.hull(W * 2, 0.4, D * 2, 0, H + 0.3, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add('stone', at(loft([[0, 0.42, 0.42], [0.8, 0.36, 0.36], [H - 0.3, 0.32, 0.32], [H + 0.1, 0.5, 0.5]], 0.08), x * W, 0, z * D), tone(K.bone, 0.14, x + z));
  b.add('stone', at(block(W * 2 + 1.2, 0.3, D * 2 + 1.2, 1), 0, H, 0), tone('#7a4a30', 0.1, 2)); b.add('stone', at(bellRoof(W * 2, D * 2, 7.4, 1.1, 14), 0, H + 0.3, 0), roofTone(K.green, 7.4, 14, 5)); b.add('stone', at(lathe([[0.3, 0], [0.12, 0.5], [0.28, 0.8], [0.08, 1.1], [0.001, 2.2]], 8), 0, H + 7.4, 0), '#c79a48');
  for (let i = -3; i <= 3; i++) b.add('stone', at(block(0.2, 0.26, D * 2 - 0.3, 1), i * 1.25, H - 0.27, 0), '#5a3624');
  { const o = ogee(3, 2.7, 6); b.add('stone', at(flat(o), 0, 0.7, -D - 0.2, Math.PI), '#8f3a28'); b.add('stone', at(bar(o.map((p) => V(p.x, p.y, 0.08)), 0.24, 0.2), 0, 0.7, -D - 0.2, Math.PI), K.gold); smallBell(b, 0, 1.4, -D - 0.45, 0.55); }
  // Stove, and its pipe out through the roof.
  b.add('stone', at(lathe([[0.62, 0], [0.62, 0.1], [0.46, 0.2], [0.5, 0.5], [0.42, 0.95], [0.26, 1.3], [0.16, 1.45], [0.14, 4.2]], 12), 3.3, 0, 3.5), mixed('#3c3634', '#6a4a38', 0.3, 2)); const fire = flat(ogee(0.42, 0.4, 3)); b.add('flame', at(fire, 2.93, 0.28, 3.13, -Math.PI * 0.75), hot('#ff8a2c', 2.6)); b.hull(1, 1.6, 1, 3.3, 0.8, 3.5); b.add('bronze', at(lathe([[0.001, 0], [0.17, 0.02], [0.2, 0.14], [0.12, 0.26], [0.05, 0.3], [0.001, 0.36]], 10), 3.25, 1.42, 3.4), '#b8752f');
  // Bed built into the wall, a quilt of every colour they had.
  b.add('stone', at(block(2.5, 0.5, 1.6, 1), 2.6, 0, -3.5), '#6b3f2a'); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) b.add('stone', at(block(0.42, 0.16, 0.38, 0.96, 0.03), 1.6 + i * 0.41, 0.5, -4.08 + j * 0.385), [K.verm, K.cream, K.ochre, K.green, '#a8493a'][(i * 2 + j * 3) % 5]); b.add('stone', at(block(0.5, 0.2, 1.2, 0.85, 0.08), 3.55, 0.52, -3.5), '#efe4cc'); b.hull(2.6, 0.7, 1.7, 2.6, 0.35, -3.5); b.add('stone', at(wall(shift(ogee(1.7, 1.7, 4), 0, 0), [], 0.1), 3.95, 0, -3.5, Math.PI / 2), '#7a4a30');
  // Table laid for two: one cup used, the other still upside down.
  b.add('stone', at(lathe([[0.4, 0], [0.12, 0.12], [0.09, 0.62], [0.7, 0.7], [0.72, 0.76], [0.001, 0.77]], 18), 1.9, 0, 0.3), tone('#8f5a34', 0.1, 3)); b.hull(1.3, 0.8, 1.3, 1.9, 0.4, 0.3);
  for (const s of [-1, 1]) { b.add('stone', at(lathe([[0.001, 0], [0.13, 0.01], [0.19, 0.035], [0.12, 0.02], [0.001, 0.015]], 12), 1.9, 0.77, 0.3 + s * 0.42), K.cream); const cup = lathe([[0.05, 0], [0.075, 0.1], [0.08, 0.12], [0.06, 0.1], [0.001, 0.02]], 9); b.add('stone', at(cup, 2.2, s > 0 ? 0.77 : 0.89, 0.3 + s * 0.3, 0, 1, s > 0 ? 0 : Math.PI), s > 0 ? K.verm : '#3f7a62'); b.add('stone', at(block(0.46, 0.06, 0.46, 1, 0.02), 1.9, 0.46, 0.3 + s * 1.15), '#a5673a'); for (const [x, z] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) b.add('stone', at(block(0.05, 0.46, 0.05, 1, 0.01), 1.9 + x * 0.18, 0, 0.3 + s * 1.15 + z * 0.18), '#6b3f2a'); b.add('stone', at(wall(ogee(0.46, 0.62, 3), [], 0.05), 1.9, 0.5, 0.3 + s * 1.36), '#a5673a'); }
  b.add('stone', at(lathe([[0.05, 0], [0.05, 0.02], [0.025, 0.05], [0.025, 0.2], [0.001, 0.2]], 6), 1.9, 0.77, 0.3), '#efe4cc'); b.add('flame', at(lathe([[0.001, 0], [0.026, 0.04], [0.001, 0.13]], 5), 1.9, 0.98, 0.3), hot('#ffd27a', 4));
  // Shelf of small bells, largest to smallest, one gap.
  for (const y of [1.5, 2.25]) { b.add('stone', at(block(3.6, 0.07, 0.34, 1, 0.02), -1.4, y, -4.24), '#6b3f2a'); for (let i = 0; i < 8; i++) { if (y > 2 && i === 5) continue; const q = 0.17 - i * 0.013 - (y > 2 ? 0.03 : 0); smallBell(b, -2.9 + i * 0.43, y + 0.08, -4.24, q, i % 3 ? '#c8953f' : mixed('#b8803a', K.verdi, 0.5, 4), 10); } }
  // Ticket counter under the platform-side window, with its brass grille and punch.
  b.add('stone', at(block(0.7, 1.02, 3.2, 0.96, 0.05), -3.6, 0, 2.6), tone('#7a4630', 0.12, 6)); b.add('stone', at(block(0.9, 0.08, 3.4, 1, 0.03), -3.6, 1.02, 2.6), '#a5673a'); b.hull(0.8, 1.1, 3.3, -3.6, 0.55, 2.6); for (let i = 0; i < 9; i++) b.add('bronze', rod(V(-3.95, 1.1, 2.4 + i * 0.15), V(-3.95, 2.5, 2.4 + i * 0.15), 0.018, 0.018, 4), '#c79a48'); for (let i = 0; i < 6; i++) b.add('stone', at(block(0.12, 0.05 + i * 0.012, 0.2, 1, 0.01), -3.55, 1.1, 1.3 + i * 0.26), i % 2 ? '#efe4cc' : K.ochre);
  // Rug, coat pegs, oilskin and a second, smaller one.
  rosette(b, -0.4, 0.065, 0.2, [[0.2, 6, '#d99a3c'], [0.55, 12, '#8f3a28', '#e8d9b8'], [0.66, 24, '#2f6b58'], [1.1, 16, '#a8493a', '#c9643a'], [1.22, 32, '#e8d9b8', '#2f6b58'], [1.45, 28, '#8f3a28', '#a8493a']]); for (const [z, s, c] of [[0.42, 1, K.ochre], [-0.42, 0.62, K.verm]] as const) b.add('leaf', at(wall(ogee(0.7, 1.5, 4, 0.3), [], 0.12), 4.05, 2.35 - 1.5 * s, z, -Math.PI / 2, s), c);
  lamp(b, -0.4, 2.85, 0.2, 0.85, 0.6, 2.6); lampPost(b, -4.95, 0, -1.9, 2.8, Math.PI); void pier; void windowAt; void chain;
}
/** Signal mast: a gallows of lamps the trains no longer read. */
export function mast(b: Bag, x: number, y: number, z: number) {
  const m = mixed('#6d5a3a', K.verdi, 0.45, 0.6, 9); b.add('stone', at(loft([[0, 1.1, 1.1], [0.7, 1.02, 1.02], [0.9, 0.7, 0.7], [1.6, 0.55, 0.55]], 0.15), x, y, z), tone(K.bone, 0.14, 1)); b.hull(2, 6, 2, x, y + 3, z);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add('stone', bar([V(x + i * 0.5, y + 1.4, z + j * 0.5), V(x + i * 0.34, y + 9, z + j * 0.34), V(x + i * 0.14, y + 19, z + j * 0.14)], 0.13, 0.13), m); for (let k = 0; k < 12; k++) { const h = 2 + k * 1.4, w = 0.5 - k * 0.028; for (const [i, j] of [[1, 0], [0, 1]]) for (const s of [-1, 1]) b.add('stone', bar([V(x + (i ? s * w : -w), y + h, z + (j ? s * w : -w)), V(x + (i ? s * w : w), y + h + 1.3, z + (j ? s * w : w))], 0.05, 0.05, V(j, 0, i)), m); }
  for (const [h, s, k] of [[17, 1, 2.6], [13.6, -1, 2], [10.4, 1, 1.5]] as const) { b.add('stone', bar([V(x, y + h, z), V(x + s * k * 0.6, y + h + 0.6, z), V(x + s * k, y + h + 0.2, z)], 0.16, 0.2), m); chain(b, V(x + s * k, y + h + 0.1, z), V(x + s * k, y + h - 0.9, z), 0, 0.1); lamp(b, x + s * k, y + h - 2.1, z, 1.7, 0, 2.6); }
  b.add('stone', at(bellRoof(1, 1, 2.6, 0.35, 5), x, y + 19, z), roofTone(K.verm, 2.6, 5, 2)); b.add('stone', at(lathe([[0.1, 0], [0.05, 0.6], [0.16, 0.8], [0.001, 2]], 6), x, y + 21.6, z), '#c79a48');
}
