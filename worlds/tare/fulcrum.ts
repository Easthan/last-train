/** The Fulcrum: station, weighing hall, the pendulum tower, the bridges, and the great beam with its promenade. */
import { type BufferGeometry, CircleGeometry, Color, Group, Mesh, Vector3 } from 'three';
import { at, midi, merge, paint, rng } from '../../src/core';
import { rides, still, type City, type Part } from './balance';
import { arc, balustrade, ball, bevel, box, C, copies, cyl, helix, hoop, Kit, L, mat4, ringPts, rod, turned, U } from './shared';

const PI = Math.PI, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const shade = (a: string, b: string, y0: number, y1: number) => (p: Vector3, _n: Vector3, o: Color) => { o.set(a).lerp(new Color(b), Math.min(1, Math.max(0, (p.y - y0) / (y1 - y0)))); };
/** Turn a lathe or arc inside out, for walls seen from within. */
const inside = (g: BufferGeometry) => { const P = g.getAttribute('position'); const a = P.array as Float32Array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } g.computeVertexNormals(); return g; };
/** Tapering curved rib through points. */
const rib = (k: Kit, pts: Vector3[], r0: number, r1: number, c: string, sides = 7) => { for (let i = 0; i < pts.length - 1; i++) { const n = pts.length - 1; k.add(rod(pts[i], pts[i + 1], r0 + ((r1 - r0) * i) / n, sides, r0 + ((r1 - r0) * (i + 1)) / n), c); } };
const curve = (a: Vector3, b: Vector3, c: Vector3, n: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return a.clone().multiplyScalar(u * u).addScaledVector(b, 2 * u * t).addScaledVector(c, t * t); });

export async function buildFulcrum(city: City): Promise<Part> {
  const { ctx, mats, balance } = city, hi = ctx.quality === 'high', solid = still(city), r = rng('tare fulcrum');
  const group = (n: string) => { const g = new Group(); g.name = n; ctx.add(g); return g; };
  const lamp = (k: Kit, x: number, y: number, z: number, s = 1) => { k.add(at(turned([[0.02, -0.34], [0.2, -0.1], [0.24, 0.08], [0.1, 0.3]], 8), x, y, z, 0, s), C.lamp, 'lamp'); k.add(at(turned([[0.27, 0.22], [0.12, 0.38], [0.03, 0.56]], 8), x, y, z, 0, s), C.oldBrass); };
  /** Street lamp hung from a crook. */
  const post = (k: Kit, x: number, y: number, z: number, ry: number) => { k.push(x, y, z, ry); k.add(cyl(0.2, 0.12, 0.5, 8, 0, 0.25, 0), C.teal); k.add(cyl(0.08, 0.055, 4, 6, 0, 2.4, 0), C.teal); rib(k, curve(V(0, 4.3, 0), V(0, 5.3, 0.1), V(0, 4.9, 1.1), 5), 0.055, 0.04, C.oldBrass, 5); lamp(k, 0, 4.35, 1.1); k.wall(cyl(0.18, 0.18, 3, 5, 0, 1.5, 0), 'metal'); k.pop(); };
  const bench = (k: Kit, x: number, z: number, ry: number) => { k.push(x, 0, z, ry); k.put(bevel(2.4, 0.12, 0.6, 0.04, 0, 0.48, 0), C.wood, 'stone', 'wood'); k.add(bevel(2.4, 0.5, 0.08, 0.03, 0, 0.88, -0.3), C.wood); for (const s of [-1, 1]) { k.add(turned([[0.18, 0], [0.07, 0.2], [0.14, 0.44]], 8).translate(s * 0.9, 0, 0), C.oldBrass); } k.pop(); };

  // ---- Platform: under seven hung brass lilies whose stems reach out from the tower.
  {
    const k = new Kit(mats), g = group('platform');
    k.wall(box(122, 1.2, 14.25, 1, -0.6, 51.125));
    for (let i = 0; i < 20; i++) k.add(bevel(6.02, 1.2, 11.6, 0.06, -57 + i * 6.1, -0.605, 49.8), i % 2 ? '#dccdae' : '#d2c09c');
    k.add(box(122, 1.18, 1.1, 1, -0.59, 56.1), C.teal); k.add(box(122, 1.2, 1.6, 1, -0.6, 57.45), '#efe5cf'); k.add(box(122, 0.02, 0.22, 1, 0.008, 56.75), C.brass, 'brass');
    k.add(box(122, 0.7, 0.5, 1, -1.5, 57.6), C.oldBrass);
    for (let i = 0; i < 7; i++) {
      const x = -54 + i * 18, top = 7.6 + (i % 2) * 1.6, R = 7.4 - (i % 2) * 0.8;
      // Upturned flower: a fluted funnel of brass and milk glass on a long curved stem.
      k.add(at(turned([[0.35, -0.7], [0.8, -0.1], [2.4, 0.75], [R * 0.72, 1.35], [R, 1.75], [R * 0.99, 1.92], [R * 0.7, 1.55], [2.2, 1.0], [0.3, 0.6]], hi ? 28 : 16, 0.07, true), x, top, 49.5), (p, _n, o) => { const d = Math.hypot(p.x, p.z) / R; o.set(d > 0.93 ? C.brass : d > 0.45 ? '#e9dcc0' : C.teal); });
      for (let j = 0; j < 8; j++) { const a = (j / 8) * PI * 2; k.add(rod([x + Math.cos(a) * 0.7, top - 0.25, 49.5 + Math.sin(a) * 0.7], [x + Math.cos(a) * R * 0.97, top + 1.72, 49.5 + Math.sin(a) * R * 0.97], 0.05, 4), C.oldBrass); }
      const ax = x * 0.34, c = curve(V(ax, 46, 18), V(x * 0.9, 38, 46), V(x, top + 0.6, 49.5), hi ? 12 : 8); rib(k, c, 0.55, 0.16, C.teal);
      lamp(k, x, top - 1.35, 49.5, 1.7); k.add(rod([x, top - 0.8, 49.5], [x, top - 0.3, 49.5], 0.04, 4), C.oldBrass);
      if (i !== 3) { k.add(turned([[2, 0], [2, 0.42], [1.7, 0.5], [0.5, 0.55]], 20).translate(x, 0, 48), C.porcelain); k.wall(cyl(2, 2, 0.5, 14, x, 0.25, 48)); k.add(turned([[0.5, 0.5], [0.9, 0.9], [0.7, 1.5], [0.25, 2.3], [0.05, 2.5]], 10, 0.1).translate(x, 0, 48), C.moss, 'leaf'); }
      if (i < 6) { bench(k, x + 9, 46.6, 0); }
    }
    // Weighing machines and luggage scales, one of them still loaded.
    for (const [x, z] of [[-28, 46.2], [22, 46.2], [44, 46.4]]) { k.push(x, 0, z); k.put(bevel(1.3, 0.22, 1.3, 0.05, 0, 0.11, 0), C.oldBrass, 'brass', 'metal'); k.put(bevel(0.34, 1.7, 0.34, 0.08, 0, 0.95, -0.55), C.teal); k.add(at(cyl(0.55, 0.55, 0.16, 20), 0, 2.05, -0.5, 0, 1, PI / 2), C.brass, 'brass'); k.add(at(cyl(0.46, 0.46, 0.18, 20), 0, 2.05, -0.49, 0, 1, PI / 2), '#f3ead6'); k.add(rod([0, 2.05, -0.38], [0.2, 2.35, -0.38], 0.02, 4), C.darkWood); k.pop(); }
    for (let i = 0; i < 9; i++) { const s = r.range(0.4, 0.8); k.add(bevel(s * 1.5, s, s, 0.06, -28.1 + r.range(-0.4, 0.4) + (i > 3 ? 3 + r() * 2 : 0), (i > 3 ? 0 : 0.22) + s / 2 + (i < 3 ? i * 0.55 : 0), 46.2 + r.range(-0.3, 0.3), r() * 0.6), r.pick([C.wood, C.clay, C.slate, C.rose])); }
    balustrade(k, [V(-60, 0, 44), V(-12, 0, 44)], 1.05, C.teal, 2.4); balustrade(k, [V(12, 0, 44), V(62, 0, 44)], 1.05, C.teal, 2.4); balustrade(k, [V(-60, 0, 57), V(-60, 0, 44)], 1.05, C.teal, 2.4); balustrade(k, [V(62, 0, 57), V(62, 0, 44)], 1.05, C.teal, 2.4);
    // Hung beneath: girders and lodgings seen from the climb in.
    for (let i = 0; i < 9; i++) { const x = -52 + i * 13; k.add(turned([[0.2, -15 - (i % 3) * 5], [1.8, -11 - (i % 3) * 3], [3.4, -8], [3.6, -2.4], [2.2, -1.2]], 10, 0.05).translate(x, 0, 51), i % 2 ? C.porcelain : C.bone, 'window'); k.add(hoop(3.6, 0.22, x, -5.2, 51, true, 14), C.brass); }
    k.finish(g, solid); await ctx.breathe();
  }
  // ---- Plaza: the ring round the well.
  {
    const k = new Kit(mats), g = group('plaza'), R = L.plazaR, W = L.well; k.wall(arc(W, R, 0, 1.2)); k.wall(box(24, 1.2, 9, 0, -0.6, 41)); k.add(box(24, 1.16, 9, 0, -0.62, 41), '#d6c5a2');
    const ringed: [number, number, string, string, number][] = [[W, 14.2, C.brass, C.brass, 1], [14.2, 16.4, C.teal, C.teal, 1], [16.4, 24, '#eadfc6', '#d5c19a', 32], [24, 24.5, C.oldBrass, C.oldBrass, 1], [24.5, 33, '#dccba8', '#cdb68c', 48], [33, 33.5, C.oldBrass, C.oldBrass, 1], [33.5, 39, '#e6dabf', '#5c8a8c', 32], [39, R, '#efe5cf', '#efe5cf', 1]];
    for (const [a, b, c1, c2, n] of ringed) if (n === 1) k.add(arc(a, b, 0, 1.2), c1); else for (let i = 0; i < n; i++) k.add(arc(a, b, 0, 1.2, (i / n) * PI * 2, ((i + 1) / n) * PI * 2, 2), i % 2 ? c1 : c2);
    balustrade(k, ringPts(W + 0.25, 0, 0, PI * 2, 36), 1.1, C.brass, 1.2);
    // Rim balustrade, open to the platform and both bridges.
    const gap = Math.asin(6 / R), gz = Math.asin(12 / R); for (const [a, b] of [[gap, PI / 2 - gz], [PI / 2 + gz, PI - gap], [PI + gap, PI * 2 - gap]]) balustrade(k, ringPts(R - 0.3, 0, a, b, Math.round((b - a) * 14)), 1.05, C.teal, 1.8);
    for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * PI * 2; if (Math.sin(a) < -0.45) continue; post(k, Math.cos(a) * 34.8, 0, Math.sin(a) * 34.8, -a - PI / 2); }
    for (const a of [0.55, 1.05, 2.1, 2.6]) bench(k, Math.cos(a) * 30, Math.sin(a) * 30, -a - PI / 2);
    // Two small shops on wheels with awnings, and planters.
    for (const [a, c] of [[0.8, C.rose], [2.35, C.cloth]] as const) { k.push(Math.cos(a) * 29, 0, Math.sin(a) * 29, -a - PI / 2 + PI); k.put(bevel(3.4, 1.1, 1.5, 0.08, 0, 0.75, 0), C.wood, 'stone', 'wood'); k.add(at(turned([[2.6, 0], [1.4, 0.7], [0.1, 1.5]], 10, 0.12), 0, 2.7, 0, 0, [1, 1, 0.7]), (p, _n, o) => { o.set(Math.floor((Math.atan2(p.z, p.x) / PI) * 5 + 10) % 2 ? c : C.porcelain); }, 'cloth'); for (const sx of [-1, 1]) k.add(cyl(0.05, 0.05, 2.7, 5, sx * 1.5, 1.4, 0.6), C.oldBrass); for (let i = 0; i < 9; i++) k.add(ball(r.range(0.12, 0.22), -1.4 + i * 0.35, 1.42, r.range(-0.3, 0.3), 7), r.pick([C.rose, C.leaf, C.brass, C.clay])); lamp(k, 0, 2.3, 0.7, 0.8); k.pop(); }
    k.finish(g, solid); await ctx.breathe();
  }
  // ---- The hanging root of the station, open at the bottom: the well goes all the way through.
  {
    const k = new Kit(mats), g = group('root');
    k.add(turned([[14.2, -138], [15.5, -134], [15.5, -124], [18, -120], [17, -96], [22, -90], [22, -86], [18.5, -80], [20, -58], [28, -48], [30, -44], [30, -40], [25, -36], [27, -22], [35, -14], [38.6, -8], [39.6, -1.2]], hi ? 32 : 20, 0.035), (p, n, o) => { o.set(Math.abs(n.y) > 0.6 ? (n.y > 0 ? C.teal : C.oldBrass) : [-128, -88, -42, -5].some((b) => Math.abs(p.y - b) < 1.8) ? C.brass : p.y < -80 ? '#cdb48c' : C.porcelain); }, 'window');
    k.add(inside(turned([[13.4, -138], [13.4, -100], [12.6, -99], [13.4, -98], [13.4, -60], [12.6, -59], [13.4, -58], [13.4, -22], [12.6, -21], [13.4, -20], [13, -1.1]], 24)), C.bone, 'window'); k.wall(inside(turned([[13.6, -138], [13.2, -1.2]], 16)));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; k.add(rod([Math.cos(a) * 39.4, -1.5, Math.sin(a) * 39.4], [Math.cos(a) * 29.4, -40, Math.sin(a) * 29.4], 0.45, 5), C.oldBrass); }
    for (let i = 0; i < 40; i++) { const a = r() * PI * 2, y = r.range(-118, -10), R = y > -36 ? 37 + y * 0.28 : y > -80 ? 27 : 20; lamp(k, Math.cos(a) * R, y, Math.sin(a) * R, 2.2); }
    k.finish(g, solid); await ctx.breathe();
  }
  // ---- Tower: eight piers, four window walls, four tall open bays, a winding stair and the pendulum.
  const T = 20.5, stairA0 = 0.55, stairTurns = 2.25, stairA1 = stairA0 + stairTurns * PI * 2; // ends in the south gallery, a = 0.55 + 4.5 pi = near +Z
  {
    const k = new Kit(mats), g = group('tower');
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * PI * 2, cs = Math.cos(a), sn = Math.sin(a), at2 = (rr: number, y: number) => V(cs * rr, y, sn * rr);
      // Pier: a swelling fin that sweeps out at the foot and carries on as a horn above the gallery.
      const prof: [number, number, number, number][] = [[27.5, 0, 4.2, 2.6], [24.2, 7, 3.4, 2.3], [22.6, 18, 3, 2.1], [21.9, 40, 2.8, 2], [21.4, 66, 2.8, 2], [21.8, 82, 3.4, 2.4], [23.2, 90, 2.6, 2], [23.6, 100, 1.9, 1.5], [22.4, 112, 1.2, 1], [19, 124, 0.7, 0.6]];
      for (let j = 0; j < prof.length - 1; j++) { const [r0, y0, w0, d0] = prof[j], [r1, y1, w1] = prof[j + 1], A = at2(r0, y0), B = at2(r1, y1); k.add(rod(A, B, w0 * 0.55, 8, w1 * 0.55), j > 5 ? C.bone : C.porcelain); k.add(rod(at2(r0 + d0 * 0.62, y0), at2(r1 + d0 * 0.55, y1), 0.2, 5), C.brass); }
      k.wall(cyl(2.4, 1.7, 14, 8, cs * 25.4, 7, sn * 25.4)); k.wall(cyl(1.6, 1.8, 76, 7, cs * 21.6, 52, sn * 21.6));
      for (const y of [7, 18, 40, 66, 82]) k.add(hoop(y === 7 ? 2.3 : 1.85, 0.28, cs * (y === 7 ? 24.2 : 21.9), y, sn * (y === 7 ? 24.2 : 21.9), true, 12), C.brass);
    }
    for (let b = 0; b < 4; b++) { // window walls on the diagonals, above an arch
      const m = ((b + 0.5) / 4) * PI * 2, h = PI / 8 - 0.06; const seg = 5;
      for (const [ra, flip] of [[T, 0], [T - 0.7, 1]] as const) { const w = arc(ra - 0.05, ra, 80, 66, m - h, m + h, seg); if (flip) { k.add(arc(ra - 0.05, ra, 80, 66, m - h, m + h, seg), '#d9c7a0', 'window'); w.dispose(); } else k.add(w, C.porcelain, 'window'); }
      k.wall(arc(T - 0.9, T + 0.2, 80, 68, m - h - 0.05, m + h + 0.05, 3)); for (const y of [13.6, 35, 57, 79.4]) k.add(arc(T - 1, T + 0.8, y, 1, m - h - 0.05, m + h + 0.05, 5), y === 35 ? C.teal : C.brass);
      for (let j = 0; j < 5; j++) { const a = m - h + ((j + 0.5) / 5) * h * 2; k.add(turned([[0.05, 9.2], [0.5, 10.6], [0.62, 12.4], [0.3, 13.4]], 7).translate(Math.cos(a) * T, 0, Math.sin(a) * T), C.oldBrass); }
    }
    for (let b = 0; b < 4; b++) { // open bays with tracery: hoops and long bars
      const m = (b / 4) * PI * 2, h = PI / 8 - 0.07; for (const y of [16, 38, 60]) { k.add(arc(T - 0.5, T + 0.3, y, 0.6, m - h, m + h, 6), C.oldBrass); } for (const s of [-0.34, 0.34]) k.add(rod([Math.cos(m + s * h * 2) * T, 15.6, Math.sin(m + s * h * 2) * T], [Math.cos(m + s * h * 2) * T, 78, Math.sin(m + s * h * 2) * T], 0.14, 5), C.oldBrass);
      for (const y of [27, 49]) { const c = new Group(); void c; const hp = hoop(4.4, 0.16, 0, 0, 0, false, 24); hp.rotateY(PI / 2 - m).translate(Math.cos(m) * (T - 0.2), y, Math.sin(m) * (T - 0.2)); k.add(hp, C.brass); }
    }
    await ctx.breathe();
    // Winding stair, 14.6 to 18.6 m out, landing in the gallery.
    const n = 330; k.wall(helix(14.6, 18.6, 0, L.beamY, stairA0, stairA1, 0.5), 'stone');
    for (let i = 0; i < n; i++) { const a = stairA0 + ((stairA1 - stairA0) * (i + 0.5)) / n, y = (L.beamY * (i + 0.5)) / n; k.add(box(4, 0.34, 0.72, Math.cos(a) * 16.6, y - 0.16, Math.sin(a) * 16.6, -a), i % 11 === 0 ? C.brass : i % 2 ? '#dccba6' : '#cfbb92'); }
    k.add(helix(14.55, 18.65, -0.35, L.beamY - 0.35, stairA0, stairA1, 0.35, hi ? 90 : 60), C.wood);
    const hp = (rr: number, m: number, i0 = 0) => Array.from({ length: m + 1 - i0 }, (_, i) => { const t = (i + i0) / m, a = stairA0 + (stairA1 - stairA0) * t; return V(Math.cos(a) * rr, L.beamY * t, Math.sin(a) * rr); }); balustrade(k, hp(14.7, hi ? 110 : 70), 1.05, C.brass, hi ? 0.9 : 1.8);
    for (let i = 4; i < 44; i++) { const t = i / 44, a = stairA0 + (stairA1 - stairA0) * t; k.add(rod([Math.cos(a) * 18.6, L.beamY * t - 0.4, Math.sin(a) * 18.6], [Math.cos(a) * 20.4, L.beamY * t - 2, Math.sin(a) * 20.4], 0.14, 4), C.oldBrass); if (i % 2) lamp(k, Math.cos(a) * 18.2, L.beamY * t + 3, Math.sin(a) * 18.2, 1.1); }
    // Gallery at the height of the beam: two crescents, north and south, each with a step on to the beam.
    const e = 0.52; for (const s of [1, -1]) { const m = (s * PI) / 2, a0 = m - (PI / 2 - e), a1 = m + (PI / 2 - e); const cut = stairA1 % (PI * 2); if (s === 1) { // leave the stairhead open
        k.put(arc(13.6, 24.5, L.beamY, 0.8, cut - 0.02, a1), '#dfd0ad'); k.put(arc(18.65, 24.5, L.beamY, 0.8, a0, cut), '#dfd0ad'); k.put(arc(13.6, 14.6, L.beamY, 0.8, a0, cut), '#dfd0ad'); } else k.put(arc(13.6, 24.5, L.beamY, 0.8, a0, a1), '#dfd0ad');
      if (s < 0) balustrade(k, ringPts(24.2, L.beamY, a0, a1, 18), 1.1, C.brass, 1.4); else { balustrade(k, ringPts(24.2, L.beamY, a0, m - 0.2, 9), 1.1, C.brass, 1.4); balustrade(k, ringPts(24.2, L.beamY, m + 0.2, a1, 9), 1.1, C.brass, 1.4); } k.put(box(6, 0.5, 8.4, 0, L.beamY - 0.24, s * 9.4), C.teal, 'stone', 'metal'); for (const q of [-1, 1]) balustrade(k, [V(q * 3, L.beamY, s * 5.8), V(q * 3, L.beamY, s * 13.8)], 1.05, C.brass, 1.2);
      balustrade(k, ringPts(13.7, L.beamY, s > 0 ? a0 : a0, m - 0.24, 7), 1.05, C.brass, 1.2); balustrade(k, ringPts(13.7, L.beamY, m + 0.24, a1, 7), 1.05, C.brass, 1.2);
      // Horn that carries the beam's bearing.
      k.add(turned([[3.2, 62], [4.6, 70], [3.4, 79], [4.4, 84]], 12).translate(0, 0, s * 17), C.porcelain); for (const y of [84.4]) k.add(hoop(4.4, 0.35, 0, y, s * 17, true, 18), C.brass);
      const lens = at(cyl(3.6, 3.6, 1.3, 24), 0, L.beamY + 6.2, s * 7.6, 0, 1, PI / 2); k.add(lens, C.brass, 'brass'); k.add(at(cyl(1.1, 1.1, 2.2, 12), 0, L.beamY + 6.2, s * 7.7, 0, 1, PI / 2), C.vermilion);
      rib(k, curve(V(0, L.beamY + 6, s * 8.6), V(0, L.beamY + 12, s * 21), V(0, L.beamY - 1, s * 23), 9), 1.1, 1.6, C.porcelain, 8);
    }
    // Crown: a ring where the horns meet, and a small house hung in the middle of the air.
    k.add(hoop(19, 0.7, 0, 124, 0, true, 40), C.brass); k.add(hoop(19, 0.35, 0, 120.5, 0, true, 40), C.teal); k.wall(arc(18, 20, 124.6, 1), 'metal'); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * PI * 2; rib(k, curve(V(Math.cos(a) * 19, 124, Math.sin(a) * 19), V(Math.cos(a) * 13, 146, Math.sin(a) * 13), V(0, 152, 0), 7), 0.55, 0.3, C.teal); }
    k.add(turned([[0.3, 148], [2.6, 152], [3, 155], [1, 160], [0.8, 170], [1.6, 172], [0.2, 190]], 12), C.brass); k.add(ball(1.5, 0, 163, 0, 12), C.vermilion); k.add(rod([0, 190, 0], [0, 420, 0], 0.3, 5), C.oldBrass);
    k.push(0, 116, 0); k.add(turned([[0.2, -6], [2.4, -3.4], [4.6, -1], [4.7, -0.05]], 12), C.bone, 'window'); k.put(arc(0.01, 5.2, 0, 0.3), C.wood, 'stone', 'wood'); k.add(turned([[4.9, 3.1], [5.8, 3], [3.2, 5], [1.2, 8.6], [0.2, 10]], 12, 0.05), C.teal); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2 + 0.2; k.add(rod([Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5], [Math.cos(a) * 4.5, 3.2, Math.sin(a) * 4.5], 0.14, 6), C.porcelain); } k.add(rod([0, 9, 0], [0, 33, 0], 0.18, 5), C.oldBrass); k.put(bevel(1.6, 0.8, 0.9, 0.06, 0, 0.4, 0), C.wood, 'stone', 'wood'); k.add(at(cyl(0.5, 0.5, 0.06, 16), -0.4, 1.35, 0), C.brass, 'brass'); k.add(at(cyl(0.5, 0.5, 0.06, 16), 0.4, 1.2, 0), C.brass, 'brass'); k.add(rod([-0.45, 1.8, 0], [0.45, 1.65, 0], 0.03, 4), C.brass); k.add(rod([0, 0.8, 0], [0, 1.75, 0], 0.04, 5), C.brass); k.add(bevel(0.34, 0.03, 0.22, 0.01, 0.4, 1.25, 0, 0.3), '#f7f0df'); lamp(k, 0, 2.6, 0, 1.4); k.pop();
    // Floating pads to the crown house, for those who weigh nothing.
    const pads: [number, number, number][] = [[7, 93, 17.5], [12.5, 98, 13], [14.5, 103, 6.5], [11, 108, 1.5], [7.6, 112.5, -3.4]]; for (const [x, y, z] of pads) { k.put(turned([[0.2, -1.6], [1.4, -0.5], [1.9, -0.12], [1.9, 0]], 10).translate(x, y, z), C.bone); k.wall(cyl(1.9, 1.9, 0.2, 10, x, y - 0.1, z)); k.add(rod([x, y, z], [x * 1.25, 124, z * 1.25], 0.04, 4), C.oldBrass); }
    k.finish(g, solid); await ctx.breathe();
  }
  const pend = group('pendulum'); { const k = new Kit(mats); k.add(rod([0, 0, 0], [0, -66, 0], 0.24, 6), C.brass, 'brass'); k.add(at(turned([[0.05, -6.6], [0.5, -5], [2.4, -2], [3.4, 0.4], [3.3, 1.4], [1.6, 3], [0.5, 4.2], [0.3, 6]], hi ? 28 : 18, 0, true), 0, -69, 0), (p, _n, o) => { o.set(p.y > -0.4 && p.y < 1.2 ? C.vermilion : C.brass); }, 'brass'); k.add(hoop(3.5, 0.16, 0, -67.6, 0, true, 28), C.oldBrass); k.finish(pend); pend.position.y = 82; ctx.interact({ at: [0, 1.2, 13.6], radius: 3, label: 'Listen to the well', use: () => { ctx.audio.fm(midi(38), { dur: 6, gain: 0.2, ratio: 1.41, index: 2, reverb: 1, to: ctx.audio.sfx }); ctx.audio.fm(midi(62), { at: ctx.audio.now + 3.2, dur: 5, gain: 0.05, ratio: 2, index: 1, reverb: 1, to: ctx.audio.sfx }); ctx.hud.note('Your knock goes down. A moment later it comes back, from above.'); } }); }

  // ---- The weighing hall: under its own dome on the north side, with a dial for the whole city.
  let needle!: Group, model!: Group, modelPans: Group[] = [];
  {
    const k = new Kit(mats), g = group('weighing hall'), m = -PI / 2, h = 0.92, r0 = 26.5, r1 = 39.4, H = 11;
    k.put(arc(r1 - 0.6, r1, H, H, m - h, m + h, 18), '#d9c8a4', 'window'); for (const s of [-1, 1]) { const a = m + s * h; k.put(arc(r0, r1, H, H, a - 0.02, a + 0.02, 1), C.bone); }
    for (let i = 0; i <= 9; i++) { const a = m - h + (i / 9) * h * 2, x = Math.cos(a) * r0, z = Math.sin(a) * r0; k.add(turned([[1.0, 0], [1.0, 0.7], [0.62, 1.1], [0.5, 6.6], [0.95, 7.6], [1.15, 8.2]], 10, 0.08).translate(x, 0, z), i % 2 ? C.porcelain : '#e4d5b5'); k.wall(cyl(0.7, 0.6, 8, 7, x, 4, z)); if (i < 9) { const b = m - h + ((i + 0.5) / 9) * h * 2; const pt = (t: number) => { const q = a + (b - a) * 2 * t; return V(Math.cos(q) * r0, 7.4 + 2.2 * Math.sin(t * PI), Math.sin(q) * r0); }; for (let j = 0; j < 6; j++) k.add(rod(pt(j / 6), pt((j + 1) / 6), 0.36, 6), C.brass); lamp(k, Math.cos(b) * (r0 + 0.2), 7.8, Math.sin(b) * (r0 + 0.2), 1.6); } }
    k.add(arc(r0 - 0.9, r0 + 0.5, H, 1.8, m - h, m + h, 20), C.porcelain); k.add(arc(r0 - 1.2, r0 + 0.2, H + 0.4, 0.5, m - h, m + h, 20), C.brass);
    // Ribbed vault from wall to colonnade.
    for (let i = 0; i < 12; i++) { const A = m - h + (i / 12) * h * 2, B = m - h + ((i + 1) / 12) * h * 2; for (let j = 0; j < 4; j++) { const f = (t: number): [number, number] => [r1 - 0.3 + (r0 - r1) * t, H + 4.6 * Math.sin(t * PI) ** 0.8]; const [ra, ya] = f(j / 4), [rb, yb] = f((j + 1) / 4); const q = (a: number, rr: number, y: number) => [Math.cos(a) * rr, y, Math.sin(a) * rr]; const P = new Float32Array([...q(A, ra, ya), ...q(B, rb, yb), ...q(A, rb, yb), ...q(A, ra, ya), ...q(B, ra, ya), ...q(B, rb, yb)]); const mk = (rev: boolean) => { const gg = new CircleGeometry(1, 3); gg.deleteAttribute('uv'); gg.deleteAttribute('normal'); gg.setIndex(null); gg.setAttribute('position', new (gg.getAttribute('position').constructor as never as new (a: Float32Array, n: number) => never)(P.slice(), 3)); gg.computeVertexNormals(); return rev ? inside(gg) : gg; }; k.add(mk(false), i % 2 ? C.teal : '#3b8088'); k.add(mk(true), i % 2 ? '#e9dcc0' : '#d9c396'); } }
    k.wall(arc(r0, r1, H + 4.4, 0.6, m - h, m + h, 10));
    // Counters, shelves of scales, ledgers.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = m + s * (0.36 + i * 0.19); k.push(Math.cos(a) * 36.4, 0, Math.sin(a) * 36.4, -a - PI / 2 + PI); k.put(bevel(5, 1.05, 0.9, 0.06, 0, 0.52, 0), C.darkWood, 'stone', 'wood'); k.add(bevel(5.3, 0.09, 1.1, 0.03, 0, 1.1, 0), C.brass, 'brass'); for (let q = 0; q < 3; q++) { const x = -1.7 + q * 1.7; k.add(turned([[0.22, 1.14], [0.06, 1.24], [0.05, 1.8]], 8).translate(x, 0, 0), C.oldBrass); k.add(rod([x - 0.55, 1.85 + 0.08 * (q - 1), 0], [x + 0.55, 1.85 - 0.08 * (q - 1), 0], 0.03, 4), C.brass); for (const e of [-1, 1]) k.add(cyl(0.24, 0.12, 0.08, 10, x + e * 0.55, 1.5 - e * 0.08 * (q - 1), 0), C.brass, 'brass'); } for (let y = 0; y < 3; y++) { k.add(box(4.8, 0.08, 0.5, 0, 2.6 + y * 1.1, 2), C.wood); for (let q = 0; q < 11; q++) k.add(bevel(0.26, r.range(0.5, 0.85), 0.34, 0.03, -2.1 + q * 0.42, 3 + y * 1.1, 2), r.pick([C.rose, C.teal, C.clay, C.cloth, C.slate])); } k.pop(); }
    // The dial: seven metres of brass over the back wall.
    k.push(0, 6.9, -37.9); k.add(at(cyl(3.9, 3.9, 0.5, 40), 0, 0, 0, 0, 1, PI / 2), C.brass, 'brass'); k.add(at(cyl(3.5, 3.5, 0.56, 40), 0, 0, 0.02, 0, 1, PI / 2), '#f4ecd8'); for (let i = -12; i <= 12; i++) { const a = i * 0.1, big = i % 4 === 0; k.add(rod([Math.sin(a) * (big ? 2.6 : 2.95), Math.cos(a) * (big ? 2.6 : 2.95), 0.33], [Math.sin(a) * 3.25, Math.cos(a) * 3.25, 0.33], big ? 0.06 : 0.03, 4), i === 0 ? C.vermilion : C.indigo); } k.pop();
    k.finish(g, solid);
    needle = group('needle'); { const q = new Kit(mats); q.add(rod([0, -0.9, 0], [0, 3, 0], 0.13, 5, 0.02), C.vermilion); q.add(at(cyl(0.34, 0.34, 0.2, 14), 0, 0, 0, 0, 1, PI / 2), C.brass); q.finish(needle); needle.position.set(0, 6.9, -37.4); }
    // A model of the city that is not a model: it is tied to the same line.
    const s = new Kit(mats), sg = group('small scale'); s.push(0, 0, -31.5); s.put(turned([[2.6, 0], [2.6, 0.3], [2, 0.42], [0.5, 0.6], [0.34, 1.2], [0.5, 2.2], [0.2, 3.9]], 16), C.porcelain); s.add(hoop(2.6, 0.08, 0, 0.3, 0, true, 28), C.brass); s.add(ball(0.24, 0, 4, 0, 10), C.vermilion); s.pop(); s.finish(sg, solid);
    model = group('small beam'); model.position.set(0, 4, -31.5); { const q = new Kit(mats); q.add(rod([-3.6, 0, 0], [0, 0.35, 0], 0.08, 6, 0.16), C.brass, 'brass'); q.add(rod([3.6, 0, 0], [0, 0.35, 0], 0.08, 6, 0.16), C.brass, 'brass'); q.add(rod([-3.6, 0, 0], [3.6, 0, 0], 0.07, 6), C.brass, 'brass'); q.finish(model); }
    for (const e of [-1, 1]) { const p = group('small pan'), q = new Kit(mats); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; q.add(rod([0, 0, 0], [Math.cos(a) * 0.8, -2, Math.sin(a) * 0.8], 0.014, 3), C.oldBrass); } q.add(turned([[0.05, -2.6], [0.5, -2.3], [0.85, -2.02], [0.85, -1.96], [0.1, -1.98]], 16), C.brass, 'brass'); if (e < 0) for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.18 + i * 0.045, hh = 0.25 + r() * 0.35; q.add(bevel(0.16, hh, 0.16, 0.02, Math.cos(a) * d, -1.96 + hh / 2, Math.sin(a) * d, a), C.porcelain); q.add(at(turned([[0.13, 0], [0.01, 0.2]], 4), Math.cos(a) * d, -1.96 + hh, Math.sin(a) * d, a), i % 2 ? C.teal : C.rose); } else for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 0.15 + i * 0.05; q.add(ball(0.1 + r() * 0.07, Math.cos(a) * d, -1.7 + r() * 0.2, Math.sin(a) * d, 7), i % 4 ? C.moss : C.rose); } q.finish(p); modelPans.push(p); }
    balance.hook('hall-west', null, [-5, 0, -29.6], 0, { side: -1, label: 'Lend your weight to the west' }); balance.hook('hall-east', null, [5, 0, -29.6], 0, { side: 1, label: 'Lend your weight to the east' });
    await ctx.breathe();
  }
  // ---- Bridges: two streets in the air.
  for (const s of [-1, 1]) {
    const k = new Kit(mats), g = group('bridge'); const X = (x: number) => s * x; k.wall(box(152, 1.1, 12, X(114.2), -0.55, 0));
    for (let i = 0; i < 30; i++) { const x = 40.4 + i * 5; k.add(bevel(4.96, 1.1, 11.9, 0.05, X(x + 2), -0.555, 0), i % 2 ? '#ddccaa' : '#d3bf98'); k.add(box(4.96, 0.02, 1.1, X(x + 2), 0.004, 0), i % 2 ? C.teal : '#7f9b95'); } k.add(box(150, 0.03, 0.16, X(115), 0.012, 0), C.brass, 'brass');
    // Arched keel below.
    for (let i = 0; i < 15; i++) { const d = (x: number) => -2 - 15 * Math.pow(Math.abs((x - 115) / 75), 2.2), x0 = 40 + i * 10, x1 = x0 + 10; for (const z of [-4.6, 4.6]) { k.add(rod([X(x0), d(x0), z * 0.8], [X(x1), d(x1), z * 0.8], 0.55, 6), C.teal); k.add(rod([X(x0), d(x0), z * 0.8], [X(x0), -0.8, z], 0.26, 5), C.oldBrass); k.add(rod([X(x0), d(x0), z * 0.8], [X(x1), -0.9, z], 0.14, 4), C.oldBrass); } k.add(rod([X(x0), d(x0), -3.7], [X(x0), d(x0), 3.7], 0.2, 4), C.oldBrass); }
    for (const z of [-5.8, 5.8]) balustrade(k, [V(X(41), 0, z), V(X(66), 0, z)], 1.05, C.teal, 2), balustrade(k, [V(X(66), 0, z), V(X(189.5), 0, z)], 1.05, C.teal, 2);
    // Gatehouses: people live over the street.
    for (const [x, hh, c] of [[74, 1, C.rose], [116, 1.35, C.teal], [158, 0.9, C.clay]] as const) {
      k.push(X(x), 0, 0); for (const z of [-5.1, 5.1]) { k.put(turned([[1.5, -1.2], [1.35, 1], [1, 2], [0.95, 5], [1.5, 6.4]], 10, 0.05).translate(0, 0, z), C.porcelain); k.add(turned([[0.1, -9], [1.2, -5.5], [1.5, -1.2]], 8).translate(0, 0, z), C.bone, 'window'); }
      const H = 6.4 + 7.4 * hh; k.add(bevel(7.4, 0.8, 14.4, 0.2, 0, 6.6, 0), C.brass); k.add(box(6.4, 7.2 * hh, 12.6, 0, 7 + 3.6 * hh, 0), hh > 1 ? '#e8dcc2' : '#dcc6a0', 'window'); k.wall(box(7, H - 6, 13.4, 0, (H + 6.4) / 2, 0)); k.add(bevel(7.2, 0.5, 13.6, 0.15, 0, H + 0.6, 0), C.brass);
      const n = hh > 1 ? 3 : 2; for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 4.6; k.add(at(turned([[2.9, 0], [2.5, 1.3], [1.2, 3.2], [0.12, 6.6 * hh]], 8, 0.04), 0, H + 0.8, z), c); k.add(ball(0.26, 0, H + 0.8 + 6.7 * hh, z, 7), C.brass); } for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { k.add(turned([[0.1, -1.4], [0.8, -0.5], [1, 0], [1, 0.9]], 8).translate(sx * 3.4, 8.4 + (i % 2) * 3 * hh, -4 + i * 4), C.wood); lamp(k, sx * 3.9, 5.7, -4 + i * 4, 1.2); }
      k.add(rod([0, H + 4, 0], [0, 84, 0], 0.1, 4), C.oldBrass); k.pop();
    }
    // Between them: stalls, lamps, planters on overhanging balconies, washing.
    for (const [x, z, t] of [[56, -1, 0], [56, 1, 1], [94, 1, 0], [96, -1, 1], [136, -1, 0], [138, 1, 2], [176, 1, 1], [176, -1, 0]] as const) {
      k.push(X(x), 0, z * 7.6, z > 0 ? PI : 0); k.put(bevel(7, 0.9, 5, 0.2, 0, -0.46, 0), '#cdb68c'); k.add(turned([[0.2, -5], [1.6, -2.6], [3, -0.9]], 8), C.bone);
      if (t === 0) { k.put(bevel(4.4, 1, 1.1, 0.08, 0, 0.5, 0.2), C.wood, 'stone', 'wood'); k.add(at(bevel(5.2, 0.1, 3.2, 0.04), 0, 3, 0.4, 0, 1, 0.22), r.pick([C.rose, C.cloth, C.leaf]), 'cloth'); for (const q of [-1, 1]) { k.add(cyl(0.06, 0.06, 3, 5, q * 2.3, 1.5, -0.8), C.oldBrass); k.add(cyl(0.06, 0.06, 2.7, 5, q * 2.3, 1.35, 1.6), C.oldBrass); } for (let i = 0; i < 14; i++) k.add(turned([[0.06, 0], [0.16, 0.1], [0.12, 0.26], [0.05, 0.36]], 6).translate(-1.9 + (i % 7) * 0.62, 1, i < 7 ? 0 : 0.42), r.pick([C.brass, C.rose, C.teal, C.clay])); lamp(k, 0, 2.5, 0.9, 1.1); }
      else { k.put(turned([[1.9, 0], [2, 0.5], [1.7, 0.62], [0.2, 0.62]], 12), C.porcelain); for (let i = 0; i < 5; i++) k.add(turned([[0.1, 0], [0.9, 0.7], [0.75, 1.2], [0.05, 1.6]], 7).translate(Math.cos(i * 1.4) * 0.8, 0.6 + (i % 3) * 0.7, Math.sin(i * 1.4) * 0.7), i % 3 ? C.moss : C.leaf, 'leaf'); if (t === 2) for (let i = 0; i < 16; i++) k.add(ball(0.13, r.range(-1.2, 1.2), 1.4 + r() * 1.2, r.range(-1, 1.2), 5), C.rose, 'leaf'); }
      k.pop();
    }
    for (let x = 48; x < 190; x += 14) for (const z of [-1, 1]) if ((x / 14) % 2 < 1 === z > 0) post(k, X(x), 0, z * 5.3, z > 0 ? PI : 0);
    // Nests of lodgings hanging under the street.
    for (let i = 0; i < 12; i++) { const x = 52 + i * 11.6, y = -4 - r() * 5; if (Math.abs(x - 74) < 4) continue; k.push(X(x), y, r.range(-2.4, 2.4), 0, r.range(0.8, 1.3)); k.add(turned([[0.2, -11], [1.4, -8], [2.6, -6.4], [2.7, 0], [3.4, 0.3], [0.4, 3.4]], 9, 0.04), (_p, n, o) => { o.set(Math.abs(n.y) > 0.5 && n.y > 0 ? r.pick([C.teal, C.clay]) : C.porcelain); }, 'window'); k.pop(); }
    k.finish(g, solid); await ctx.breathe();
  }
  // ---- The beam.
  const beam = group('beam'); beam.position.y = L.beamY; const feather = group('feather');
  {
    const k = new Kit(mats), E = 252, N = 42, hgt = (x: number) => 7 + 12 * Math.pow(1 - Math.min(1, Math.abs(x) / E), 1.4), low = (x: number) => -3.4 - 4 * (1 - Math.min(1, Math.abs(x) / E));
    k.wall(box(E * 2, 0.7, 10.4, 0, -0.35, 0), 'wood');
    for (let i = 0; i < 126; i++) k.add(box(3.9, 0.3, 8.4, -E + 2 + i * 4, -0.16, 0), i % 2 ? '#a57f56' : '#9a744d'); for (const z of [-4.6, 4.6]) k.add(box(E * 2, 0.55, 0.9, 0, -0.25, z), C.teal);
    for (const z of [-5.4, 5.4]) {
      for (let i = 0; i < N; i++) {
        const a = -E + (i * 2 * E) / N, b = a + (2 * E) / N, mid = (a + b) / 2;
        k.add(rod([a, hgt(a), z], [b, hgt(b), z], 0.62, 6), C.teal); k.add(rod([a, low(a), z * 0.8], [b, low(b), z * 0.8], 0.5, 6), C.teal);
        k.add(rod([a, low(a), z * 0.8], [a, hgt(a), z], 0.3, 5), C.porcelain); if (hi) k.add(ball(0.78, a, hgt(a), z, 7), C.brass);
        const q = mid < 0; k.add(rod([a, q ? -0.3 : hgt(a), z], [b, q ? hgt(b) : -0.3, z], 0.17, 4), C.brass); if (hi && Math.abs(mid) < 190) k.add(rod([a, q ? hgt(a) : -0.3, z], [b, q ? -0.3 : hgt(b), z], 0.1, 4), C.oldBrass); if (i % 2 === 0) k.add(rod([a, hgt(a), -5.4], [a, hgt(a), 5.4], 0.2, 4), C.oldBrass);
      }
      balustrade(k, [V(-E, 0, z * 0.82), V(-3.2, 0, z * 0.82)], 1.05, C.brass, 3); balustrade(k, [V(3.2, 0, z * 0.82), V(E, 0, z * 0.82)], 1.05, C.brass, 3);
    }
    await ctx.breathe();
    for (const s of [-1, 1]) {
      for (let x = 24; x < 240; x += 24) { rib(k, curve(V(s * x, 0, 4.2), V(s * x, 4.4, 4.2), V(s * x, 4.4, 0), 5), 0.08, 0.05, C.oldBrass, 5); lamp(k, s * x, 3.9, 0, 1.4); }
      for (const [x, z] of [[62, 3], [134, -3], [186, 3]]) bench(k, s * x, z, z > 0 ? PI : 0);
      for (const x of [98, 168]) { k.push(s * x, 0, -3); k.put(cyl(0.3, 0.16, 1.1, 9, 0, 0.55, 0), C.teal, 'stone', 'metal'); k.add(rod([0.1, 1.35, 0.55], [-0.1, 1.6, -0.8], 0.13, 9, 0.2), C.brass, 'brass'); k.pop(); }
      // Tips: a sheave the size of a house, and the shackle that holds the district.
      const w = hoop(8.6, 0.8, 0, 0, 0, false, 40); w.translate(s * 240, 0.2, 0); for (const z of [-6.6, 6.6]) { k.add(w.clone().translate(0, 0, z), C.brass); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; k.add(rod([s * 240, 0.2, z], [s * 240 + Math.cos(a) * 8.2, 0.2 + Math.sin(a) * 8.2, z], 0.22, 5), C.oldBrass); } k.add(at(cyl(1.6, 1.6, 0.9, 16), s * 240, 0.2, z, 0, 1, PI / 2), C.vermilion); }
      k.put(turned([[5.2, 0], [5.6, 0.5], [5.1, 0.6]], 16).translate(s * (E + 4), 0, 0), C.porcelain); k.wall(cyl(5.4, 5.4, 0.6, 16, s * (E + 4), -0.3, 0), 'wood'); k.add(arc(0.01, 5.3, 0.02, 0.6).translate(s * (E + 4), 0, 0), C.wood); k.add(turned([[0.2, -9], [2, -5], [5.2, -0.4]], 12).translate(s * (E + 4), 0, 0), C.bone, 'window'); balustrade(k, ringPts(5.2, 0, s > 0 ? -2.2 : PI - 2.2, s > 0 ? 2.2 : PI + 2.2, 14).map((p) => p.add(V(s * (E + 4), 0, 0))), 1.05, C.brass, 1.2);
    }
    k.finish(beam, rides(city)); beam.traverse((o) => { if ((o as Mesh).isMesh) o.frustumCulled = true; });
    // The feather at the very end.
    { const q = new Kit(mats); q.add(rod([-0.45, 0, 0], [0.5, 0.12, 0], 0.012, 4), C.bone); const f = turned([[0.01, -0.5], [0.09, -0.2], [0.11, 0.1], [0.05, 0.42], [0.005, 0.55]], 8, 0, true); q.add(at(f, 0.05, 0.06, 0, 0, [1, 1, 0.12], 0, -PI / 2 + 0.1), '#fff7e6', 'leaf'); q.finish(feather); feather.position.set(257.6, 1.32, 0); beam.add(feather); }
    ctx.interact({ at: feather, radius: 3, label: 'Lift the feather', use: () => { ctx.secret('feather', 'One feather was holding up the west'); balance.sway(0.06); ctx.audio.fm(midi(86), { dur: 3, gain: 0.1, reverb: 1, to: ctx.audio.sfx }); lifted = 1; } });
    await ctx.breathe();
  }
  let lifted = 0, lift: (dt: number) => void = () => {};
  ctx.interact({ at: [0.4, 117.4, 0], radius: 3.4, label: 'Weigh the letter', use: () => { ctx.secret('letter', 'A letter weighs what it says'); ctx.hud.note('“To whoever finds the ground: please wave.”'); } });
  // A lift for tired legs: its twin car goes down as you go up.
  {
    const cars: Group[] = []; let y = 0, want = 0; const top = L.beamY, X0 = 0, spots: [number, number][] = [[-2.6, 27], [2.6, 27]];
    for (const [i, [x, z]] of spots.entries()) { const g = group('lift'), k = new Kit(mats); k.put(arc(0.01, 1.9, 0, 0.3, 0, PI * 2, 14), C.wood, 'stone', 'wood'); k.add(hoop(1.9, 0.09, 0, 0.02, 0, true, 18), C.brass); k.add(turned([[2, 2.7], [1.9, 2.95], [1, 3.6], [0.1, 4.1]], 14, 0.06), C.teal); k.add(turned([[0.1, -1.6], [1.2, -0.8], [1.9, -0.3]], 12), C.bone); for (let j = 0; j < 8; j++) { const a = (j / 8) * PI * 2 + 0.39; k.add(rod([Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85], [Math.cos(a) * 1.85, 2.75, Math.sin(a) * 1.85], 0.05, 5), C.brass); } lamp(k, 0, 2.4, 0, 0.9); k.finish(g, rides(city)); g.position.set(x, i ? top : 0, z); cars.push(g);
      const sg = group('lift frame'), q = new Kit(mats); for (const e of [-1, 1]) q.add(rod([x + e * 0.2, 0, z + 2.3], [x + e * 0.2, 96, z + 2.3], 0.09, 5), C.oldBrass); q.add(rod([x, 96, z + 2.3], [x, 96, z - 6], 0.3, 6), C.teal); q.finish(sg);
      const call = (yy: number, zz: number) => ctx.interact({ at: [x, yy + 1.2, zz], radius: 2.4, label: () => (Math.abs(y - want) > 0.1 ? 'The lift is moving' : 'Send the lifts'), use: () => { want = want ? 0 : top; ctx.audio.hit({ cutoff: 900, dur: 0.08, gain: 0.3 }); } }); call(0, z); call(top, z); }
    // Landing at the gallery.
    const g = group('landing'), k = new Kit(mats); k.put(box(9, 0.6, 1.2, 0, top - 0.3, 24.55), C.teal, 'stone', 'metal'); k.finish(g, solid); void X0;
    lift = (dt) => { if (y !== want) { const d = want - y, v = Math.min(9, 0.6 + Math.sqrt(Math.abs(d)) * 2.2, 0.6 + Math.sqrt(Math.abs(top - Math.abs(d)) + 0.01) * 2.6) * dt; y = Math.abs(d) <= v ? want : y + Math.sign(d) * v; } cars[0].position.y = y; cars[1].position.y = top - y; };
  }
  void merge; void paint; void copies; void mat4; void U;
  // Coming home from the fall.
  let fell = false;
  return {
    update(dt, time) {
      const t = balance.tilt, ang = -Math.asin((L.swing * t) / L.arm); beam.rotation.z = ang; pend.rotation.z = 0.105 * Math.sin(time * 0.72) + ang * 0.25; needle.rotation.z = -t * 1.2; lift(dt);
      model.rotation.z = -t * 0.3; modelPans.forEach((p, i) => { const s = i ? 1 : -1; p.position.set(s * 3.6 * Math.cos(t * 0.3), 4 - s * 3.6 * Math.sin(t * 0.3), -31.5); });
      if (lifted) { feather.position.y += dt * (0.5 + 0.4 * Math.sin(time * 2)); feather.position.x += dt * 0.6; feather.rotation.y += dt; if (feather.position.y > 40) { lifted = 0; feather.position.set(257.6, 1.32, 0); } }
      const p = ctx.player; if (!p.aboard && balance.live) { if (p.position.y > 290 && p.velocity.y < -4) fell = true; if (fell && p.grounded && p.position.y < 200) { fell = false; ctx.secret('round', 'Down comes round to up'); } if (p.position.y > 230) { p.velocity.y = Math.max(p.velocity.y, -60); } if (fell && p.position.y < 90 && p.position.y > 0) p.velocity.y = Math.max(p.velocity.y, -(5 + p.position.y * 0.6)); }
    },
    tour: [
      { name: 'platform', at: [0, 0.1, 50], look: [0, 60, 0] }, { name: 'plaza', at: [10, 0.1, 31], look: [-6, 50, 0] }, { name: 'weighing hall', at: [0, 0.1, -25.6], look: [0, 5, -38], path: [[25, 0.1, 18], [23, 0.1, -8]] },
      { name: 'the great beam', at: [40, L.beamY + 0.1, 0], look: [240, 70, 0], via: 'jump', before: () => balance.snap(0) }, { name: 'gallery', at: [0, L.beamY + 0.1, 19.5], look: [0, L.beamY + 9, 0], path: [[0.5, L.beamY + 0.1, 0]] },
      { name: 'bridge west', at: [-100, 0.1, 0], look: [-240, 20, 0], via: 'jump' },
    ],
  };
}
