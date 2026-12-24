/** The west stack: one hung tower. Low down, the winch that has looked for the ground for three hundred years. High up, the thing it was looking for. */
import { Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { at, clamp, damp, drawTexture, merge, midi, noise2, paint, rng } from '../../src/core';
import { still, type City, type Part } from './balance';
import { arc, balustrade, ball, bevel, box, C, copies, cyl, hoop, hour, Kit, L, mat4, ringPts, rod, sagRope, turned, U } from './shared';
import { inward, lantern, pol, rope, stair, tree, V } from './west-kit';

const PI = Math.PI, X = -L.stackX, LOW = -L.swing, HIGH = L.swing, TOP = 130;
/** How far out the great ribs stand at a height. */
const ribR = (y: number) => 44 - 29.5 * Math.pow(clamp((y - HIGH) / (152 - HIGH)), 0.62);

export async function buildStack(city: City): Promise<Part> {
  const { ctx, mats, balance } = city, hi = ctx.quality === 'high', r = rng('west stack'), solid = still(city);
  const g = new Group(); g.position.x = X; ctx.add(g); const k = new Kit(mats);
  // ---- below: a long tapering pendant, open at the bottom where the line goes out
  k.add(turned([[9, -152], [12, -149], [13, -132], [21, -122], [23, -108], [20, -104], [21, -88], [31, -76], [33, -62], [30, -59], [40, -46], [47, -42], [47, -40.5]], 16, 0.03), (p, _n, o) => { o.set(Math.floor((p.y + 200) / 17) % 2 ? C.porcelain : '#b9c0ae'); }, 'window');
  for (const [q, y] of [[12.5, -149], [23.4, -108], [33.6, -62], [47.4, -41.2]]) k.add(hoop(q, 0.6, 0, y, 0, true, 32), C.oldBrass);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2 + 0.13, q = i % 2 ? 26 : 36, y = i % 2 ? -78 : -52, s = r.range(2.2, 3.4), len = r.range(12, 24); k.add(at(turned([[0.05, -len - 3], [0.5, -len], [s, -len * 0.55], [s * 0.86, -len * 0.45], [s * 0.94, -len * 0.1], [s * 0.4, 1]], 8, 0.05), ...pol(q, a, y), a), r.pick([C.porcelain, C.clay, C.rose]), 'window'); k.add(ball(0.6, ...pol(q, a, y - len - 3.4), 7), C.lamp, 'lamp'); }
  await ctx.breathe();
  // ---- the Sounding House
  k.put(arc(6.2, 47, LOW, 1.6, 0, PI * 2, 40), (p, _n, o) => { const q = Math.hypot(p.x, p.z); o.set(q < 9 ? C.oldBrass : '#66737c'); }); k.add(arc(5.9, 6.6, LOW + 0.25, 1.9, 0, PI * 2, 32), C.brass, 'brass'); for (const q of [12, 18, 24]) k.add(arc(q, q + 0.35, LOW + 0.03, 0.03, 0, PI * 2, 40), C.brass);
  k.add(arc(6.2, 6.9, LOW - 1, 100, 0, PI * 2, 16), '#4b4a55'); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) k.add(ball(0.35, ...pol(6, j * 2.1 + i * 0.7, LOW - 6 - i * 10), 6), C.lamp, 'lamp');
  for (let i = 0; i < 16; i++) { // piers with tall slits of evening between them; the slit at angle 0 is the door
    const c = (i / 16) * PI * 2, a0 = c + 0.07, a1 = c + PI / 8 - 0.07; if (i === 0) { k.put(arc(34, 43, -6, 32, 0.19, a1, 3), '#73878f'); continue; } if (i === 15) { k.put(arc(34, 43, -6, 32, a0, PI * 2 - 0.19, 3), '#73878f'); k.put(arc(34, 43, -6, 20, PI * 2 - 0.19, PI * 2 + 0.19, 3), '#73878f'); k.put(arc(34, 43, -6, 32, a0, a0 + 0.1, 2), C.clay); }
    else k.put(arc(34, 43, -6, 32, a0, a1, 3), i % 2 ? '#8598a0' : '#73878f');
    k.put(arc(34.5, 42, -31, 7, c - 0.07, c + 0.07, 1), '#6b7d86'); k.put(arc(34.5, 42, -6, 5, c - 0.07, c + 0.07, 1), '#6b7d86'); k.add(arc(38, 38.15, -11, 20, c - 0.07, c + 0.07, 1), '#ffffff', 'glass'); for (let j = 0; j < 4; j++) k.add(rod(pol(38, c - 0.07, -15 - j * 4), pol(38, c + 0.07, -15 - j * 4), 0.12, 4), C.oldBrass);
  }
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * PI * 2; k.add(at(turned([[0.5, -40], [1.8, -37], [1.5, -34], [1.4, -10], [2.2, -7], [2.6, -5]], 6), ...pol(43.6, a, 0)), C.porcelain); }
  k.put(arc(0, 47.5, -4, 2.2, 0, PI * 2, 32), '#66737c'); k.add(hoop(47.4, 0.7, 0, -4.4, 0, true, 32), C.brass); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2; let q = V(...pol(33.8, a, -20)); for (let j = 1; j <= 5; j++) { const n = V(...pol(33.8 - 30 * Math.pow(j / 5, 1.5), a, -20 + 13.5 * Math.sin((j / 5) * PI / 2))); k.add(rod(q, n, 0.5, 6), C.darkWood); q = n; } }
  await ctx.breathe();
  // Doorway and jetties.
  for (const s of [-1, 1]) { k.add(at(turned([[1.2, 0], [1.3, 0.6], [0.8, 1.4], [0.7, 9], [1.1, 10], [0.2, 13]], 8), ...pol(44, s * 0.23, LOW)), C.porcelain); k.add(ball(0.6, ...pol(45.6, s * 0.2, LOW + 4), 8), C.lamp, 'lamp'); }
  for (const y of [LOW, HIGH]) { k.put(box(16.8, 1, 8, 53.2, y - 0.5, 0), C.bone); k.add(box(16.8, 0.06, 1.6, 53.2, y + 0.02, 0), '#a98466'); for (const s of [-1, 1]) { balustrade(k, [V(48, y, s * 3.8), V(61.4, y, s * 3.8)]); let q = V(47, y - 9, s * 3); for (let j = 1; j <= 5; j++) { const n = V(47 + j * 2.7, y - 9 + 8.3 * Math.sin((j / 5) * PI / 2), s * 3); k.add(rod(q, n, 0.35, 6), C.brass, 'brass'); q = n; } k.add(at(turned([[0.4, 0], [0.2, 0.4], [0.14, 3], [0.3, 3.2]], 7), 61, y, s * 3.8), C.brass, 'brass'); k.add(ball(0.34, 61, y + 3.5, s * 3.8, 7), C.lamp, 'lamp'); } }
  // Galleries round the hall, one above the other.
  for (const [i, y] of [LOW + 9, LOW + 18].entries()) { const s0 = i ? 2.2 : 0.55, s1 = s0 + 0.62, base = i ? LOW + 9 : LOW; k.put(arc(28.5, 34.4, y, 0.4, s1, s0 + PI * 2 - 0.02, 40), '#7a5a48', 'stone', 'wood'); stair(k, 28.7, 31.6, base, y, s0, s1 + 0.01, C.wood, 'wood'); balustrade(k, ringPts(28.6, y, s1, s0 + PI * 2 - 0.02, 40), 1.05, C.oldBrass, hi ? 2.2 : 6); balustrade(k, Array.from({ length: 7 }, (_, j) => V(...pol(28.7, s0 + ((s1 - s0) * j) / 6, base + ((y - base) * j) / 6))), 1.05, C.oldBrass, hi ? 2.2 : 6); for (let j = 0; j < 12; j++) { const a = s1 + 0.2 + j * 0.45; if (a > s0 + 6.2) break; k.add(rod(pol(28.9, a, y - 0.3), pol(34, a, y - 4), 0.18, 5), C.darkWood); k.add(ball(0.3, ...pol(28.9, a, y - 0.75), 6), C.lamp, 'lamp'); } }
  balustrade(k, ringPts(7.4, LOW, 0.5, PI * 2 - 0.5, 20), 1.05, C.brass); await ctx.breathe();
  // The frame that carries the drum.
  const DX = -9.6, DY = LOW + 15; for (const s of [-1, 1]) { for (const e of [-1, 1]) { k.put(rod([DX + e * 8, LOW, s * 11], [DX + e * 0.8, DY + 1, s * 10.4], 0.95, 6, 0.7), C.wood, 'stone', 'wood'); k.add(rod([DX + e * 5.4, LOW + 5, s * 10.8], [DX - e * 3, DY - 3.5, s * 10.5], 0.4, 5), C.darkWood); k.add(bevel(3, 1, 3, 0.2, DX + e * 8, LOW + 0.5, s * 11), C.oldBrass, 'brass'); } k.add(rod([DX - 6, LOW + 5, s * 10.9], [DX + 6, LOW + 5, s * 10.9], 0.6, 6), C.wood); k.add(cyl(1.8, 1.8, 2.2, 14).rotateX(PI / 2).translate(DX, DY, s * 10.5), C.brass, 'brass'); }
  // Chandelier of old lanterns, and the bell that hangs beside the line.
  k.add(hoop(12, 0.3, 0, -13, 0, true, 32), C.brass); for (let i = 0; i < 6; i++) k.add(rod(pol(12, i * 1.047, -13), [0, -6.5, 0], 0.08, 4), C.oldBrass); const lights = []; for (let i = 0; i < 24; i++) lights.push(mat4(...pol(12, (i / 24) * PI * 2, -13.9), i, 1.9)); for (let i = 0; i < 26; i++) lights.push(mat4(...pol(46.4, (i / 26) * PI * 2 + 0.15, HIGH + 2.6), i, 1.2));
  k.put(cyl(0.3, 0.22, 5, 8, 5.9, LOW + 2.5, 5.9), C.oldBrass, 'brass', 'metal'); k.add(rod([5.9, LOW + 5, 5.9], [3.4, LOW + 5.4, 3.4], 0.2, 6), C.oldBrass, 'brass');
  const bell = new Mesh(merge([paint(turned([[1.15, -1.5], [1.05, -1.25], [0.72, -0.7], [0.6, -0.2], [0.3, 0.1], [0.08, 0.35]], 16, 0, true), C.brass), paint(hoop(1.1, 0.09, 0, -1.4, 0, true, 18), C.oldBrass), paint(ball(0.2, 0, -1.6, 0, 7), C.vermilion)]), mats.stone); bell.position.set(3.4, LOW + 5, 3.4); g.add(bell); await ctx.breathe();

  // ---- the middle: people live in the drums between the two halls
  k.add(turned([[43, -4], [44, 2], [37, 5], [35.5, 9], [35, 18], [30, 19.5], [29, 28], [36, 32], [45, 35.5], [47.5, 37], [47.5, 37.8]], 16, 0.025), (p, _n, o) => { o.set(p.y < 4 ? C.bone : p.y < 19 ? '#d9b48e' : p.y < 30 ? C.porcelain : '#b9c0ae'); }, 'window');
  for (const [q, y] of [[37.4, 5], [30.4, 19.4], [47.6, 37.2]]) { k.add(hoop(q, 0.5, 0, y, 0, true, 32), C.brass); } if (hi) balustrade(k, ringPts(38, 5, 0, PI * 2, 32), 1, C.brass, 2.6);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2 + 0.22, s = r.range(2, 3), y = r.range(8, 22), q = y > 18 ? 30.5 : 35.5; if (Math.abs(Math.sin(a / 2)) < 0.1) continue; k.add(at(turned([[0.05, -s * 3], [0.3, -s * 2], [s * 0.8, -s * 0.8], [s, 0], [s, 5], [s * 1.2, 5.2]], 8), ...pol(q, a, y), a), r.pick([C.rose, C.clay, C.porcelain]), 'window'); k.add(at(turned([[s * 1.35, 0], [s * 0.8, s * 0.7], [s * 0.25, s * 1.9], [0.05, s * 2.8]], 8), ...pol(q, a, y + 5.2), a), r.pick(['#3c6f74', '#2f5a68', '#8a5a48'])); }
  await ctx.breathe();

  // ---- the Skyhook: terrace, ribs, a climb, a crown
  k.put(arc(0, 47.6, HIGH, 0.6, 0, PI * 2, 40), (p, _n, o) => { const q = Math.hypot(p.x, p.z); o.set(q < 14 ? '#e6d6b4' : q > 44 ? C.brass : '#d2bd98'); }); for (const q of [10, 20, 30, 40]) k.add(arc(q, q + 0.4, HIGH + 0.03, 0.03, 0, PI * 2, 40), C.brass); for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.add(box(30, 0.03, 0.22, ...pol(25, a, HIGH + 0.015), -a), '#a98a62'); }
  balustrade(k, ringPts(46.8, HIGH, 0.1, PI * 2 - 0.1, 48), 1.1, C.brass, hi ? 2 : 6);
  const RIBS = 6, ra = (i: number) => ((i + 0.5) / RIBS) * PI * 2; for (let i = 0; i < RIBS; i++) { const a = ra(i), n = 13; let q = V(...pol(ribR(HIGH), a, HIGH - 0.5)); for (let j = 1; j <= n; j++) { const y = HIGH + (114 * j) / n, u = V(...pol(ribR(y), a, y)), w = 2.5 - 1.5 * (j / n); k.add(rod(q, u, w + 0.12, 7, w), j % 4 === 0 ? C.brass : C.porcelain, j % 4 === 0 ? 'brass' : 'stone'); if (j < 5) k.wall(rod(q, u, w, 6)); q = u; } k.add(at(turned([[3.6, 0], [3.9, 1], [3, 2.6], [2.6, 3]], 8), ...pol(ribR(HIGH), a, HIGH)), C.oldBrass, 'brass'); k.add(at(turned([[1.5, 0], [1.8, 1.4], [0.8, 3], [0.3, 6.5], [0.05, 10]], 8), ...pol(ribR(152), a, 151.6)), C.brass, 'brass'); }
  for (const y of [66, 96, 126, 151]) k.add(hoop(ribR(y), 0.55, 0, y, 0, true, 36), C.brass); await ctx.breathe();
  // Cable garden: strings from the hoops to the terrace, climbed by vines.
  for (let i = 0; i < (hi ? 72 : 36); i++) { const a = (i / (hi ? 72 : 36)) * PI * 2, a2 = a + 0.5; if (Math.cos(a) > 0.93) continue; k.add(rod(pol(41.5, a, HIGH), pol(ribR(66) - 0.3, a2, 66), 0.045, 3), C.oldBrass); if (i % 3 === 0) for (let j = 0; j < (hi ? 7 : 4); j++) { const t = r.range(0.02, 0.5), p = V(...pol(41.5, a, HIGH)).lerp(V(...pol(ribR(66) - 0.3, a2, 66)), t); k.add(at(ball(1, 0, 0, 0, 5), p.x, p.y, p.z, r() * 6, [r.range(0.4, 0.9), r.range(0.5, 1.1), r.range(0.4, 0.9)]), r.pick([C.moss, C.leaf, '#5f8050', C.rose]), 'leaf'); } }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2 + 0.26; const p = pol(36, a, HIGH); k.put(arc(2.4, 2.9, 0.8, 0.8, 0, PI * 2, 12).translate(...p), C.porcelain); k.add(cyl(2.5, 2.5, 0.5, 12, p[0], p[1] + 0.3, p[2]), '#6b5140'); tree(k, r, p[0], p[1] - 0.2, p[2], r.range(4, 6.5)); for (let j = 0; j < 5; j++) k.add(ball(r.range(0.4, 0.8), p[0] + r.range(-1.7, 1.7), p[1] + 0.8, p[2] + r.range(-1.7, 1.7), 6), r.pick([C.moss, C.leaf, C.rose, '#c9b45e']), 'leaf'); k.push(...pol(30.5, a + 0.13, HIGH), inward(a + 0.13)); k.put(bevel(2.6, 0.18, 0.7, 0.06, 0, 0.5, 0), C.wood, 'stone', 'wood'); for (const s of [-1, 1]) k.add(at(turned([[0.3, 0], [0.16, 0.2], [0.28, 0.42]], 7), s, 0, 0), C.brass, 'brass'); k.pop(); }
  await ctx.breathe();
  // Pads to climb while you weigh nothing: a slow spiral, five metres at a time.
  const pads: Vector3[] = []; { let a = 0.35, y = HIGH + 4.2; while (y < TOP - 4) { const q = Math.max(13.5, Math.min(24, ribR(y) - 7)); pads.push(V(...pol(q, a, y))); a += 10.8 / q; y += pads.length % 5 === 0 ? 3.6 : 4.9; } }
  pads.forEach((p, i) => { const rest = i % 5 === 4, s = rest ? 4.2 : 3, a = Math.atan2(p.z, p.x); k.put(at(turned([[0.05, -s * 1.1], [0.35, -s * 0.7], [s * 0.7, -0.6], [s, -0.35], [s, 0], [0.01, 0.01]], 12), p.x, p.y, p.z), (q, _n, o) => { o.set(q.y > -0.1 ? '#e6d6b4' : i % 2 ? C.porcelain : '#b9c0ae'); }); k.add(hoop(s, 0.12, p.x, p.y - 0.05, p.z, true, 16), C.brass); k.add(ball(0.32, p.x, p.y - s * 1.1 - 0.3, p.z, 6), C.lamp, 'lamp');
    const hy = [66, 96, 126, 151].find((h) => h > p.y + 7)!, tip = V(...pol(Math.hypot(p.x, p.z), a, p.y + 6.5)); for (let j = 0; j < 3; j++) { const b = a + (j * PI * 2) / 3 + PI / 3; k.add(rod([p.x + Math.cos(b) * s * 0.95, p.y, p.z + Math.sin(b) * s * 0.95], tip, 0.06, 4), C.brass); } k.add(rod(tip, pol(ribR(hy), a, hy), 0.09, 4), C.oldBrass); k.add(ball(0.35, tip.x, tip.y, tip.z, 7), C.vermilion);
    if (rest) { k.put(at(turned([[0.3, 0], [0.7, 0.5], [0.62, 0.9]], 9), p.x + Math.cos(a) * 2.8, p.y, p.z + Math.sin(a) * 2.8), C.clay); k.add(ball(0.9, p.x + Math.cos(a) * 2.8, p.y + 1.5, p.z + Math.sin(a) * 2.8, 7), C.leaf, 'leaf'); } });
  // Crown.
  k.put(arc(0, 9.4, TOP, 0.5, 0, PI * 2, 24), '#e6d6b4'); k.add(turned([[0.1, -7], [1.4, -5], [2.2, -3], [7, -1.4], [9.6, -0.5], [9.8, -0.1]], 16).translate(0, TOP, 0), C.porcelain); k.add(hoop(9.6, 0.3, 0, TOP - 0.1, 0, true, 32), C.brass); for (const q of [2.6, 5.4]) k.add(arc(q, q + 0.25, TOP + 0.03, 0.03, 0, PI * 2, 28), C.vermilion); for (let i = 0; i < RIBS; i++) { k.add(rod(pol(9.4, ra(i), TOP - 0.3), pol(ribR(TOP), ra(i), TOP - 0.3), 0.4, 6), C.brass, 'brass'); k.add(ball(0.4, ...pol(9.2, ra(i) + 0.3, TOP + 0.4), 8), C.lamp, 'lamp'); }
  { const last = pads[pads.length - 1], a = Math.atan2(last.z, last.x) + 0.75; void a; }
  k.finish(g, solid); g.add(copies(lantern(hi), mats.lamp, lights, false)); await ctx.breathe();

  // ---- the drum, its gears and the line
  const drum = new Group(); drum.position.set(DX, DY, 0); g.add(drum); const wood = [paint(cyl(7.6, 7.6, 17, 20).rotateX(PI / 2), C.darkWood)], metal = []; for (let i = 0; i < 15; i++) if (i !== 7 && (hi || i % 2)) { const t = hoop(8.3, hi ? 0.88 : 1.25, 0, 0, 0, false, hi ? 30 : 22); t.translate(0, 0, (i - 7) * 1.12); wood.push(paint(t, (p, _n, o) => { o.set('#dfb064').multiplyScalar(0.75 + 0.35 * Math.abs(Math.sin(Math.atan2(p.y, p.x) * 22 + p.z * 2.4))); })); } wood.push(paint(hoop(8.3, 0.88, 0, 0, 0, false, 30), '#dfb064'));
  for (const s of [-1, 1]) { metal.push(paint(hoop(10.2, 0.5, 0, 0, s * 8.9, false, 36), C.brass)); for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; metal.push(paint(at(box(1, 0.75, 1), Math.cos(a) * 11, Math.sin(a) * 11, s * 8.9, 0, 1, 0, a), C.oldBrass)); } for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; metal.push(paint(rod([0, 0, s * 8.9], [Math.cos(a) * 10, Math.sin(a) * 10, s * 8.9], 0.5, 6), C.brass)); } metal.push(paint(cyl(1.6, 1.6, 1.6, 12).rotateX(PI / 2).translate(0, 0, s * 8.9), C.vermilion)); }
  const dw = new Mesh(merge(wood), mats.stone), dm = new Mesh(merge(metal), mats.stone); for (const m of [dw, dm]) m.castShadow = m.receiveShadow = true; drum.add(dw, dm); await ctx.breathe();
  const pinion = new Group(); pinion.position.set(DX + 11.3, DY + 6.6, 8.9); { const pm = [paint(cyl(1.9, 1.9, 1.1, 14).rotateX(PI / 2), C.brass)]; for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; pm.push(paint(at(box(0.9, 0.7, 1), Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0, 0, 1, 0, a), C.oldBrass)); } pinion.add(new Mesh(merge(pm), mats.brass)); } g.add(pinion);
  const PITCH = 9, lineG = rope(0.92, -262, DY + 1.6, PITCH, hi ? 12 : 8, hi ? 1.5 : 3), ropeC = (y: number) => 0.8 + 0.2 * noise2(y * 0.7, 3); { // where the line leaves the drum it bends away over the top
    const b = rope(1, 0, 12, PITCH, hi ? 12 : 8, 1), P = b.getAttribute('position'); for (let i = 0; i < P.count; i++) { const th = P.getY(i) / 8.3, q = 8.3 - 0.95 * th * th * 0.7 + P.getX(i); P.setX(i, Math.cos(th) * q); P.setY(i, Math.sin(th) * q); } b.computeVertexNormals(); const m = new Mesh(paint(b, '#e0b268'), mats.stone); m.position.set(DX, DY - 0.05, 0); g.add(m); }
  const line = new Mesh(paint(lineG, (p, _n, o) => { o.set('#e8bd70').multiplyScalar(ropeC(p.y)); }), mats.stone); line.position.set(DX + 9.2, 0, 0); line.position.x = DX + 8.3; line.castShadow = true; g.add(line);
  // ---- the weight that hangs from the sky, on the same rope
  const hang = new Group(); hang.position.set(0, 330, 0); g.add(hang); const bob = [paint(turned([[0.05, 0], [0.35, 0.7], [2.1, 3.8], [2.55, 5]], 18, 0, true), C.brass), paint(turned([[2.55, 5], [2.65, 5.3], [2.62, 6], [2.5, 6.2]], 18, 0, true), C.vermilion), paint(turned([[2.5, 6.2], [2.3, 7], [1.2, 8.2], [0.95, 8.9], [1.15, 9.2], [0.9, 9.6]], 18, 0, true), C.porcelain)]; for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; bob.push(paint(rod([Math.cos(a) * 2.55, 5, Math.sin(a) * 2.55], [Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4], 0.12, 5), C.oldBrass)); } const BY = TOP + 1.3 - 330; const bm = new Mesh(merge(bob), mats.stone); bm.position.y = BY; bm.castShadow = true; const up = new Mesh(paint(rope(0.92, BY + 9.4, 0, PITCH, hi ? 12 : 8, hi ? 1.5 : 3), (p, _n, o) => { o.set('#e8bd70').multiplyScalar(ropeC(p.y)); }), mats.stone); hang.add(bm, up); await ctx.breathe();

  // ---- three hundred years of tallies on the wall
  const W = hi ? 1024 : 512, tally = drawTexture(W, W / 2, (c) => { c.fillStyle = '#3f4d58'; c.fillRect(0, 0, W, W / 2); const q = rng('tally'), s = W / 1024; c.lineCap = 'round'; for (let row = 0; row < 19; row++) { let x = 14; const y = 16 + row * 26; while (x < 1005) { const n = q.int(3, 5); c.strokeStyle = `rgba(${q.int(215, 245)},${q.int(200, 225)},${q.int(165, 195)},${0.45 + q() * 0.5})`; c.lineWidth = 1.7 * s; for (let i = 0; i < Math.min(4, n); i++) { c.beginPath(); c.moveTo((x + i * 4) * s, (y + q.range(-1, 1)) * s); c.lineTo((x + i * 4 + q.range(-1, 1)) * s, (y + 15) * s); c.stroke(); } if (n === 5) { c.beginPath(); c.moveTo((x - 3) * s, (y + 12) * s); c.lineTo((x + 15) * s, (y + 3) * s); c.stroke(); } x += q() < 0.08 ? 40 : 24; } } c.strokeStyle = '#e2391f'; c.lineWidth = 3 * s; c.beginPath(); c.arc(968 * s, 470 * s, 13 * s, 0, 7); c.stroke(); });
  const tm = ctx.stream.share(hour(new MeshLambertMaterial({ map: tally }), { plain: true })); ctx.track(tally); const curved = (a0: number, a1: number, y0: number, y1: number, rad: number) => { const s = arc(rad, rad + 0.05, y1, y1 - y0, a0, a1, 14), P = s.getAttribute('position'), uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { let a = Math.atan2(P.getZ(i), P.getX(i)); if (a < 0) a += PI * 2; uv[i * 2] = (a - a0) / (a1 - a0); uv[i * 2 + 1] = (P.getY(i) - y0) / (y1 - y0); } s.setAttribute('uv', new (P.constructor as new (a: Float32Array, n: number) => typeof P)(uv, 2)); return s; };
  const wall = new Mesh(curved(2.45, 3.85, -17.6, -7, 33.6), tm); wall.receiveShadow = true; g.add(wall); for (const [a0, a1] of [[1.25, 2.5], [2.65, 3.7], [3.95, 5.1]]) { const m = new Mesh(curved(a0, a1, LOW + 1.4, LOW + 8.2, 33.6), tm); g.add(m); }

  // ---- near-only: ledgers, lecterns, crates of old sounding lead
  ctx.stream.region([X, LOW + 6, 0], 105, async (c) => {
    const n = new Kit(mats), q = rng('ledgers'), G = new Group(); G.position.x = X; c.group.add(G); const tones = ['#7a3f38', '#2f5a68', '#8a6a38', '#5d6a58', '#4b3530', '#c39a78'];
    for (let i = 0; i < 9; i++) { const a = 1.55 + i * 0.42, y = i % 2 ? LOW + 9 : LOW; n.push(...pol(32.4, a, y), inward(a)); n.put(box(4.4, 3.2, 0.9, 0, 1.6, 0), C.darkWood, 'stone', 'wood'); for (let s = 0; s < 4; s++) { n.add(box(4.2, 0.7, 0.1, 0, 0.45 + s * 0.76, 0.42), '#2c211d'); let x = -2.0; while (x < 1.95) { const w = q.range(0.09, 0.2), h = q.range(0.42, 0.64); n.add(box(w * 0.92, h, 0.3, x + w / 2, 0.12 + s * 0.76 + h / 2, 0.5), q.pick(tones)); x += w; } } n.pop(); if (i % 3 === 0) await ctx.breathe(); }
    for (let i = 0; i < 6; i++) { const a = 1.9 + i * 0.5, p = pol(22.5, a, LOW); n.push(...p, inward(a)); n.put(at(turned([[0.6, 0], [0.2, 0.3], [0.16, 1], [0.4, 1.1]], 8), 0, 0, 0), C.wood, 'stone', 'wood'); n.add(at(box(1.2, 0.1, 0.8), 0, 1.2, 0, 0, 1, -0.35), C.darkWood); for (const s of [-1, 1]) n.add(at(box(0.5, 0.08, 0.62), s * 0.26, 1.3, 0, 0, 1, -0.35, s * -0.08), '#efe2c4'); n.add(ball(0.17, 0.75, 1.65, 0.1, 7), C.lamp, 'lamp'); n.add(rod([0.55, 1.2, 0.1], [0.75, 1.5, 0.1], 0.03, 4), C.brass); n.pop(); }
    for (let i = 0; i < 16; i++) { const a = q.range(0.5, 5.8), p = pol(q.range(24, 27), a, LOW), s = q.range(0.6, 1.3); n.put(at(turned([[0.05, 0], [0.5, 0.25], [0.6, 0.9], [0.25, 1.25], [0.12, 1.5]], 9), p[0], p[1], p[2], 0, s), i % 6 ? C.oldBrass : C.vermilion, i % 6 ? 'brass' : 'stone'); }
    for (let i = 0; i < 5; i++) { const p = pol(17 + (i % 2) * 2, 2.6 + i * 0.27, LOW); n.put(hoop(1.1, 0.34, p[0], LOW + 0.35, p[2], true, 14), '#dfb064'); n.add(hoop(1.05, 0.34, p[0], LOW + 0.95, p[2], true, 14), '#a07d4e'); }
    n.add(sagRope(V(-20, LOW + 17.6, 20), V(20, LOW + 17.6, 20), 2.4, 0.05), C.darkWood); n.add(sagRope(V(-20, LOW + 17.6, -20), V(20, LOW + 17.6, -20), 2.4, 0.05), C.darkWood);
    n.finish(G, (m, tag) => c.solid(m, { tag }));
  });

  // ---- hooks, bells, the touch
  balance.hook('stack-low', null, [X + 40, LOW, 2.9], 0, { side: -1, label: 'Lend your weight to bring the Lantern Pan down' }); balance.hook('stack-high', null, [X + 41, HIGH, 3.4], 0, { side: 1, label: 'Lend your weight to bring the Lantern Pan up' });
  const A = ctx.audio, lowBell = A.spot(new Vector3(X, LOW + 3, 0), { ref: 14, max: 420, reverb: 0.8 }), topBell = A.spot(new Vector3(X, TOP + 5, 0), { ref: 14, max: 420, reverb: 0.9 });
  const ring = (to: GainNode, at0: number, v: number, base = 38) => { for (const [m, q, d] of [[0, 1.0, 8], [12, 0.6, 6], [19, 0.4, 4.5], [27, 0.22, 3]]) A.fm(midi(base + m), { at: A.now + at0, dur: d, gain: 0.3 * q * v, ratio: 1.41, index: 2.2, to }); A.hit({ at: A.now + at0, cutoff: 900, dur: 0.12, gain: 0.25 * v, to }); };
  let found = ctx.save.get('found', false), swing = 9, bobT = 9, fest = found ? 1 : 0; U.uFest.value = fest; ctx.track(() => { U.uFest.value = 0; });
  ctx.interact({ at: [X + 6.6, LOW + 1.4, 5.6], radius: 3.6, label: 'Ring the bell on the line', use() { swing = 0; bobT = Math.min(bobT, 0.8); ring(lowBell, 0, 1); ring(topBell, 2.6, 0.75); if (!found) ctx.hud.note('A long way above you, something answers.'); } });
  ctx.interact({ at: [X, TOP + 1.8, 0], radius: 4.5, label: 'Touch the hanging weight', use() { bobT = 0; ring(topBell, 0, 1); ring(lowBell, 2.6, 0.8); swing = -2.6; ctx.secret('line', 'The line has no end'); if (!found) { found = true; ctx.save.set('found', true); balance.sway(0.05); ctx.hud.note('Far below, the bell on the line rings. It is the same line.'); } } });
  ctx.env.zone([X, LOW + 10, 0], 40, 9, { horizon: '#8d7f78', contrast: 0.99, saturation: 0.72, ambient: 2.7, skyLight: '#ffeed8', groundLight: '#a08a7c', sunColor: '#ffc890', sunIntensity: 1.2, fog: 0.0016, tint: '#fff5e8', shadowTint: '#6f6a86', bloom: 0.7 });
  let spin = 0;
  return {
    update(dt, t) {
      const sp = 0.055 * (1 + 0.25 * Math.sin(t * 0.7)); spin += sp * dt; drum.rotation.z = -spin; pinion.rotation.z = spin * 5.2; line.position.y = -((spin * 9.2) % (PITCH / 3)); line.rotation.y = 0;
      swing += dt; bell.rotation.z = swing > 0 && swing < 9 ? Math.sin(swing * 5) * 0.4 * Math.exp(-swing * 0.5) : 0; bobT += dt; const e = bobT < 20 ? Math.exp(-bobT * 0.25) : 0; hang.rotation.x = 0.0008 * Math.sin(t * 0.5) + 0.003 * e * Math.sin(bobT * 1.6); hang.rotation.z = 0.0008 * Math.cos(t * 0.43);
      if (found && fest < 1) { fest = damp(fest, 1.02, 0.35, dt); U.uFest.value = Math.min(1, fest); }
    },
    tour: [
      { name: 'sounding house', at: [X + 26, LOW + 0.1, 0], look: [X - 9, LOW + 13, 0], via: 'jump', before() { balance.snap(-1); } },
      { name: 'the line', at: [X + 12, LOW + 0.1, 4], look: [X - 7, LOW + 8, 1] },
      { name: 'skyhook terrace', at: [X + 27, HIGH + 0.1, 0], look: [X - 4, HIGH + 46, 0], via: 'jump', before() { balance.snap(1); } },
      { name: 'skyhook crown', at: [X + 7, TOP + 0.1, 3.4], look: [X, TOP + 6, 0], via: 'jump' },
      { name: 'over the city', at: [X + 38, HIGH + 0.1, 4], look: [-L.panX, 20, 0], via: 'jump', before() { balance.snap(0); } },
    ],
  };
}
