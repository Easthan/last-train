/** The Halt, the street, and the Song House: warm light in very old timber. */
import { BoxGeometry, Color, Mesh, MeshBasicMaterial, Object3D, TorusGeometry, Vector3 } from 'three';
import { at, fbm2, merge, paint, rng, type WorldContext } from '../../src/core';
import { HALL, height } from './layout';
import { iceMat, plainMat } from './ice';
import { gableEnd, Kit } from './parts';
import { waveform, type Voices } from './voices';

const SNOW = '#b9c9e2', WOODS = ['#7d4f42', '#94553a', '#5f5560', '#9a7246', '#4f6470', '#95474a'], TRIM = '#c09a70', STONE = '#5a6482';
/** r: reach in metres. i: strength. */
export interface Lamp { p: Vector3; c: string; r?: number; i?: number }
/** Warm windows. They all brighten when the song is whole. */
export const windowMat = () => new MeshBasicMaterial({ vertexColors: true });

interface HouseOpts { w: number; d: number; h: number; roof: number; wood: string; open?: boolean; lit?: number; seed: number; chimney?: boolean }
/** A steep house. The door is in the +z wall. */
export function house(o: HouseOpts): Kit {
  const k = new Kit(), { w, d, h, roof, wood } = o, r = rng(o.seed), t = 0.26, dk = new Color(wood).multiplyScalar(0.62), lt = new Color(wood).lerp(new Color('#c09060'), 0.25), door = 1.5, dh = 2.45, top = h;
  k.box(w + 0.5, 3.4, d + 0.5, 0, -3.3, 0, STONE); for (let i = 0; i < 5; i++) k.box(2.3 + i * 0.16, 1.2, 0.55, 0, -1.1 - i * 0.27, d / 2 + 0.55 + i * 0.42, i % 2 ? STONE : '#444d6b');
  // Walls of boards, with a real doorway.
  k.box(t, top, d, -w / 2, 0.1, 0, wood).box(t, top, d, w / 2, 0.1, 0, wood).box(w, top, t, 0, 0.1, -d / 2, wood); const side = (w - door) / 2; k.box(side, top, t, -(door + side) / 2, 0.1, d / 2, wood).box(side, top, t, (door + side) / 2, 0.1, d / 2, wood).box(door, top - dh, t, 0, 0.1 + dh, d / 2, wood);
  for (const z of [-d / 2, d / 2]) k.add(at(gableEnd(w, roof, t, wood), 0, top + 0.08, z)); for (let x = -w / 2 + 0.35; x < w / 2; x += 0.62) for (const z of [-1, 1]) { if (z > 0 && Math.abs(x) < door / 2 + 0.1) continue; const hh = top + roof * (1 - Math.abs(x) / (w / 2)) - 0.2; k.box(0.07, hh, 0.05, x, 0.12, z * (d / 2 + 0.15), dk, { loose: true }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.34, top + 0.1, 0.34, x * w / 2, 0.1, z * d / 2, dk, { loose: true }); for (const x of [-1, 1]) k.box(0.18, dh + 0.1, 0.4, x * (door / 2 + 0.06), 0.1, d / 2, TRIM, { loose: true }); k.box(door + 0.5, 0.22, 0.5, 0, dh + 0.1, d / 2, TRIM, { loose: true });
  // Roof: boards below, a heavy lip of snow above, thicker at the eaves.
  const sl = Math.hypot(w / 2 + 0.7, roof * (1 + 1.4 / w)), an = Math.atan2(roof, w / 2); for (const s of [-1, 1]) { const cx = s * (w / 4 + 0.32), cy = top + roof / 2 - 0.24; k.solid.push(paint(at(new BoxGeometry(sl, 0.16, d + 1.3), cx, cy, 0, 0, 1, 0, -s * an), dk)); const sn = new BoxGeometry(sl + 0.12, 0.42, d + 1.5, 7, 1, 5), P = sn.getAttribute('position'); for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setY(i, P.getY(i) + 0.18 * fbm2(P.getX(i) * 0.8 + o.seed, P.getZ(i) * 0.7, 2, 4) + 0.12); sn.computeVertexNormals(); k.solid.push(paint(at(sn, cx + s * 0.16, cy + 0.26, 0, 0, 1, 0, -s * an), SNOW)); }
  for (const z of [-1, 1]) for (const s of [-1, 1]) k.box(0.14, 2.1, 0.12, s * 0.42, top + roof - 0.9, z * (d / 2 + 0.72), lt, { rz: s * 0.62, loose: true });
  if (o.chimney !== false) { const x = w * 0.22; k.box(0.95, roof + 1.6, 0.95, x, top, -d * 0.2, STONE).box(1.2, 0.26, 1.2, x, top + roof + 1.5, -d * 0.2, SNOW, { loose: true }); }
  // Windows: two panes, a sill of snow. A few are dark: those people never came back for the lamp.
  const win = (x: number, y: number, z: number, ry: number, on: boolean) => { const q = new Kit(), c = on ? new Color('#ffb255').multiplyScalar(r.range(1.0, 1.7)) : new Color('#16223f'); q.box(0.86, 1.1, 0.06, 0, 0, 0.17, c, { lit: true }).box(1.12, 0.1, 0.22, 0, -0.1, 0.18, SNOW, { loose: true }).box(1.12, 0.12, 0.14, 0, 1.08, 0.18, TRIM, { loose: true }).box(0.07, 1.1, 0.12, 0, 0, 0.18, dk, { loose: true }).box(0.86, 0.06, 0.12, 0, 0.55, 0.18, dk, { loose: true }); for (const s of [-1, 1]) q.box(0.12, 1.2, 0.14, s * 0.49, -0.02, 0.18, TRIM, { loose: true }); k.take(q.move(x, y, z, ry)); };
  const lit = o.lit ?? 0.65; for (const s of [-1, 1]) win(s * (door / 2 + side / 2 + 0.05), 1.15, d / 2, 0, r() < lit); win(0, top + roof * 0.28, d / 2, 0, r() < lit); for (const s of [-1, 1]) for (const z of d > 7 ? [-d / 4, d / 4] : [0]) win(s * w / 2, 1.15, z, s * Math.PI / 2, r() < lit); win(0, 1.3, -d / 2, Math.PI, r() < lit);
  if (!o.open) k.box(door, dh, 0.12, 0, 0.1, d / 2 - 0.04, new Color(wood).offsetHSL(0.02, 0.1, -0.05)).box(0.08, 0.28, 0.2, 0.5, 1.1, d / 2 + 0.04, '#c9a25a', { loose: true });
  else { // Somebody lived here. Table laid, bed made, stove cold for years and lit now.
    k.box(w - 0.3, 0.1, d - 0.3, 0, 0.08, 0, '#5d4433'); k.box(1.7, 0.08, 0.95, -w * 0.2, 0.82, -d * 0.08, '#8a6440'); for (const [x, z] of [[-0.75, -0.38], [0.75, -0.38], [-0.75, 0.38], [0.75, 0.38]]) k.box(0.09, 0.72, 0.09, -w * 0.2 + x, 0.12, -d * 0.08 + z, dk, { loose: true });
    for (const s of [-1, 1]) k.box(0.42, 0.06, 0.42, -w * 0.2 + s * 1.2, 0.52, -d * 0.08, TRIM).box(0.05, 0.6, 0.42, -w * 0.2 + s * 1.4, 0.56, -d * 0.08, TRIM, { loose: true }).box(0.36, 0.42, 0.36, -w * 0.2 + s * 1.2, 0.1, -d * 0.08, dk, { loose: true });
    k.cyl(0.09, 0.07, 0.14, -w * 0.2 - 0.3, 0.9, -d * 0.08, '#d8c7a4', { loose: true }).cyl(0.09, 0.07, 0.14, -w * 0.2 + 0.35, 0.9, -d * 0.06, '#d8c7a4', { loose: true }).cyl(0.06, 0.05, 0.22, -w * 0.2, 0.9, -d * 0.12, '#ffcf85', { loose: true, lit: true });
    k.box(1.1, 0.5, 2.1, w / 2 - 0.8, 0.12, -d / 2 + 1.3, '#4c3a34').box(1.06, 0.2, 1.7, w / 2 - 0.8, 0.6, -d / 2 + 1.5, '#7e3140', { loose: true }).box(0.8, 0.16, 0.4, w / 2 - 0.8, 0.66, -d / 2 + 0.5, '#d6dbe6', { loose: true }); k.cyl(0.42, 0.38, 1.0, w * 0.22, 0.1, -d * 0.2, '#22252f', { seg: 10 }).cyl(0.1, 0.1, h + 1, w * 0.22, 1, -d * 0.2, '#22252f', { loose: true }).box(0.4, 0.3, 0.06, w * 0.22, 0.4, -d * 0.2 + 0.41, '#ff8a3a', { lit: true });
    k.box(1.5, 0.05, 0.3, -w / 2 + 0.95, 1.75, -d / 2 + 0.3, TRIM, { loose: true }); for (let i = 0; i < 5; i++) k.cyl(0.07, 0.07, 0.18 + r() * 0.12, -w / 2 + 0.4 + i * 0.27, 1.8, -d / 2 + 0.3, ['#7a90a8', '#b0574a', '#c9a25a'][i % 3], { loose: true }); for (let i = 0; i < 4; i++) k.box(0.16, 0.16, d - 0.3, -w / 2 + ((i + 0.5) * w) / 4, h - 0.1, 0, dk, { loose: true });
  }
  return k;
}
const HOUSES: [number, number, number, number, number, number, number, number][] = [
  // x, z, facing, w, d, h, roof, open
  [-38, 17, 0, 7, 8, 3.0, 4.6, 1], [-60, 15, 0.08, 6.4, 7, 3.4, 5.4, 0], [-82, 18, -0.06, 8, 8.5, 3.1, 5.6, 1], [-106, 14, 0.1, 6.6, 7.4, 3.6, 5.2, 0], [-47, 53, 3.14, 6.8, 7.4, 3.3, 5.0, 0], [-70, 55, 3.05, 7.6, 8.4, 3.0, 5.8, 1], [-94, 53, 3.2, 6.4, 7, 3.4, 4.8, 0], [-118, 57, 3.0, 7.2, 8, 3.3, 5.4, 0],
  [-44, -14, 0.5, 6.2, 7, 3, 4.8, 0], [-70, -20, 0.2, 7, 7.6, 3.3, 5.6, 0], [-98, -18, -0.2, 6.6, 7.2, 3.1, 5, 0], [-128, -14, 0.7, 7.4, 8, 3.2, 5.8, 1], [-42, 92, 2.7, 6.6, 7.4, 3.2, 5.2, 0], [-68, 96, 3.3, 7.2, 8, 3.1, 5.6, 0], [-98, 92, 3.0, 6.4, 7, 3.5, 4.9, 1], [-126, 98, 2.8, 7, 7.6, 3, 5.4, 0], [-58, 128, 3.0, 6.4, 7, 3.2, 5, 0], [-90, 130, 3.4, 7, 7.8, 3.1, 5.6, 0], [-150, -30, 1.2, 6.4, 7.2, 3.3, 5.2, 0], [-168, 88, 2.2, 6.8, 7.4, 3.2, 5.4, 0], [30, 66, -1.4, 6.6, 7.2, 3.1, 5.0, 1], [38, 96, -1.7, 6.2, 7, 3.2, 4.8, 0],
];
export const houseSpots = HOUSES.map(([x, z, , w, d]) => ({ x, z, r: Math.max(w, d) * 0.85 }));

export function buildTown(ctx: WorldContext, voices: Voices, lamps: Lamp[]) {
  const wood = ctx.stream.share(plainMat()), lit = ctx.stream.share(windowMat()), ice = ctx.stream.share(iceMat({ inner: 0.4, rim: 1.1, seam: 0.6, flatShading: true }));
  // Houses come and go in four groups.
  const groups = new Map<string, number[]>(); HOUSES.forEach(([x, z], i) => { const k = `${Math.floor(x / 75)},${Math.floor(z / 75)}`; groups.set(k, [...(groups.get(k) ?? []), i]); });
  for (const ids of groups.values()) { const cx = ids.reduce((s, i) => s + HOUSES[i][0], 0) / ids.length, cz = ids.reduce((s, i) => s + HOUSES[i][1], 0) / ids.length;
    ctx.stream.region([cx, 0, cz], 560, async (c) => { const all = new Kit(); for (const i of ids) { const [x, z, ry, w, d, h, roof, open] = HOUSES[i]; all.take(house({ w, d, h, roof, wood: WOODS[(i * 5) % 6], open: !!open, seed: i + 40, lit: open ? 1 : 0.6 }).move(x, floorY(x, z), z, ry)); await ctx.breathe(); } const s = new Mesh(merge(all.solid), wood), l = new Mesh(merge(all.loose), wood), f = new Mesh(merge(all.lit), lit); s.castShadow = s.receiveShadow = true; l.receiveShadow = true; c.solid(s, { tag: 'wood' }); c.group.add(l, f); await ctx.breathe(); }, { ignoreHeight: true });
  }
  HOUSES.forEach(([x, z, ry, , d, , , open], i) => { if (open) lamps.push({ p: new Vector3(x, floorY(x, z) + 2.2, z), c: '#ffae5a' }); else if (i % 2) lamps.push({ p: new Vector3(x + Math.sin(ry) * (d / 2 + 1.2), floorY(x, z) + 2.6, z + Math.cos(ry) * (d / 2 + 1.2)), c: '#ffae5a' }); });

  // Station house: open on the platform side, with the trumpet the keeper listened through.
  { const k = house({ w: 8.6, d: 10, h: 3.7, roof: 6.2, wood: '#a04c3e', open: true, seed: 3, lit: 1 }), x = -17.4, z = 54, y = 0.62; k.move(x, y, z, Math.PI / 2); const s = new Mesh(merge(k.solid), wood), l = new Mesh(merge(k.loose), wood), f = new Mesh(merge(k.lit), lit); s.castShadow = s.receiveShadow = true; ctx.solid(s, { tag: 'wood' }); ctx.add<Object3D>(l, f); lamps.push({ p: new Vector3(x, y + 2.3, z), c: '#ffb464' }); }
  // Platform furniture: steps down to the street, lamps, benches, crates of sound that never left.
  { const k = new Kit(); for (let i = 0; i < 5; i++) k.box(0.62, 0.34 + 2, 64, -9.0 - i * 0.5, 0.86 - i * 0.3 - 2, 50, i % 2 ? '#5d6684' : '#66708f'); for (const z of [8, 30, 74, 96, 108]) { k.cyl(0.09, 0.06, 3.3, -7.9, 1.2, z, '#20263c', { loose: true }).box(0.9, 0.07, 0.07, -7.5, 4.3, z, '#20263c', { loose: true }).box(0.34, 0.46, 0.34, -7.15, 3.78, z, '#ffbd6a', { lit: true }).cone(0.36, 0.3, -7.15, 4.22, z, '#20263c', 4, true); lamps.push({ p: new Vector3(-7.15, 3.7, z), c: '#ffb464' }); }
    for (const z of [20, 38, 84]) { k.box(0.6, 0.1, 2.6, -7.9, 1.62, z, '#6b4a34').box(0.1, 0.7, 2.6, -8.2, 1.72, z, '#6b4a34', { loose: true }).box(0.5, 0.42, 0.12, -7.9, 1.2, z - 1, '#20263c').box(0.5, 0.42, 0.12, -7.9, 1.2, z + 1, '#20263c'); }
    const r = rng(9); for (let i = 0; i < 14; i++) { const z = 88 + (i % 5) * 1.35, y = 1.2 + Math.floor(i / 5) * 0.86, x = -7.7 + r.range(-0.1, 0.1) + (i % 2) * 0.1; k.box(1.1, 0.82, 1.2, x, y, z + Math.floor(i / 5) * 0.4, i % 3 ? '#7a5638' : '#8a6644', { ry: r.range(-0.06, 0.06) }); k.box(1.16, 0.08, 1.26, x, y + 0.36, z + Math.floor(i / 5) * 0.4, '#2a3048', { loose: true }); }
    // Name board.
    for (const z of [58, 63.4]) k.cyl(0.08, 0.08, 3.1, -8.3, 1.2, z, '#20263c', { loose: true }); k.box(0.12, 0.95, 5.6, -8.3, 3.1, 60.7, '#141b34'); const L = [[0, 1], [0.2, 0.3], [0.4, 0.75], [0.6, 0.45], [0.8, 0.95], [1, 0.25], [1.2, 0.6], [1.4, 0.35], [1.6, 0.8], [1.8, 0.2]]; L.forEach(([a, b]) => k.box(0.04, 0.72 * b, 0.1, -8.21, 3.57 - 0.36 * b, 58.8 + a * 2, '#ffd69a', { lit: true }));
    const s = new Mesh(merge(k.solid), wood), l = new Mesh(merge(k.loose), wood), f = new Mesh(merge(k.lit), lit); s.castShadow = s.receiveShadow = true; ctx.solid(s, { tag: 'stone' }); ctx.add<Object3D>(l, f); }

  // The Song House. The town built it round the note it sang.
  { const y = floorY(HALL.x, HALL.z), k = new Kit(), W = 17, D = 30, H = 9, R = 17, wd = '#7a4a40', dk = '#4c3438', lt = '#b57c50'; k.box(W + 2, 5, D + 2, 0, -4.8, 0, STONE); for (let i = 0; i < 4; i++) k.box(7 - i * 0.6, 0.24, 1, 0, -0.76 + i * 0.24, D / 2 + 3.4 - i * 0.72, STONE);
    k.box(0.5, H, D, -W / 2, 0.2, 0, wd).box(0.5, H, D, W / 2, 0.2, 0, wd).box(W, H, 0.5, 0, 0.2, -D / 2, wd); k.box(6.6, H, 0.5, -5.2, 0.2, D / 2, wd).box(6.6, H, 0.5, 5.2, 0.2, D / 2, wd).box(3.8, H - 5, 0.5, 0, 5.2, D / 2, wd); for (const z of [-D / 2, D / 2]) k.add(at(gableEnd(W, R, 0.5, wd), 0, H + 0.2, z));
    const an = Math.atan2(R, W / 2), sl = Math.hypot(W / 2, R) + 1.8; for (const s of [-1, 1]) { k.solid.push(paint(at(new BoxGeometry(sl, 0.3, D + 3), s * (W / 4 + 0.35), H + R / 2 - 0.4, 0, 0, 1, 0, -s * an), dk), paint(at(new BoxGeometry(sl + 0.2, 0.55, D + 3.4), s * (W / 4 + 0.72), H + R / 2 - 0.2, 0, 0, 1, 0, -s * an), SNOW)); }
    for (let i = 0; i < 6; i++) { const z = -D / 2 + 2.5 + i * 5; for (const s of [-1, 1]) { k.box(0.55, H, 0.55, s * (W / 2 - 0.6), 0.2, z, lt).box(0.38, 0.4, 0.38, s * (W / 2 - 0.62), H * 0.45, z + 0.5, '#ffb45e', { lit: true }); k.loose.push(paint(at(new BoxGeometry(0.42, 11, 0.42), s * 4.4, H + 5.4, z, 0, 1, 0, s * 0.46), lt)); if (Math.abs(z) < D / 2 - 1) { k.box(0.1, 3.4, 1.5, s * (W / 2 + 0.28), 2.6, z + 2.4, new Color('#ffb255').multiplyScalar(1.5), { lit: true }).box(0.1, 3.4, 1.5, s * (W / 2 - 0.3), 2.6, z + 2.4, new Color('#31507c'), { lit: true }); } } k.box(W - 1, 0.4, 0.4, 0, H + 1.4, z, lt, { loose: true }).box(W * 0.5, 0.34, 0.34, 0, H + 8, z, lt, { loose: true }); }
    k.box(W - 0.4, 0.12, D - 0.4, 0, 0.14, 0, '#5c4030'); // Benches in a ring, all facing the middle, as people do when they sing to each other.
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13, rx = 4 + ring * 1.35, rz = 6.4 + ring * 1.9; if (Math.abs(Math.sin(a)) > 0.93 || Math.abs(Math.cos(a)) > 0.95) continue; k.box(1.7, 0.1, 0.45, Math.cos(a) * rx, 0.62, Math.sin(a) * rz, '#7a5236', { ry: -a + Math.PI / 2 }).box(0.12, 0.44, 0.36, Math.cos(a) * rx, 0.2, Math.sin(a) * rz, dk, { ry: -a + Math.PI / 2, loose: true }); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.box(0.5, 0.05, 0.12, Math.cos(a) * 2.4, 0.28, Math.sin(a) * 2.4, '#d9a860', { ry: -a, loose: true }); } k.box(3.6, 3.2, 1.6, 0, 0.2, -D / 2 + 1.2, STONE).box(1.9, 1.5, 0.3, 0, 0.5, -D / 2 + 2.05, '#ff7a30', { lit: true }).box(4.2, 0.3, 2, 0, 3.4, -D / 2 + 1.2, STONE).box(2, 18, 1.2, 0, 3.6, -D / 2 + 1, STONE);
    // Spire: the note itself, in shingles.
    const sp = H + R - 1; [[3.2, 5, 0], [2.3, 4, 4.6], [2.9, 2.4, 8], [1.6, 5, 9.8], [2.1, 1.8, 14], [0.9, 9, 15.2]].forEach(([r0, h, yy], i) => k.cone(r0, h, 0, sp + yy, 6, i % 2 ? SNOW : dk, 8)); k.add(paint(at(new TorusGeometry(1.5, 0.12, 5, 20), 0, sp + 25.4, 6), '#d9a860'), true);
    k.move(HALL.x, y, HALL.z, Math.PI / 2); const s = new Mesh(merge(k.solid), wood), l = new Mesh(merge(k.loose), wood), f = new Mesh(merge(k.lit), lit); s.castShadow = s.receiveShadow = true; ctx.solid(s, { tag: 'wood' }); ctx.add<Object3D>(l, f); lamps.push({ p: new Vector3(HALL.x - 9, y + 3.4, HALL.z), c: '#ff9a4a', r: 9, i: 1.3 }, { p: new Vector3(HALL.x + 6, y + 5, HALL.z), c: '#ffb464', r: 9 }, { p: new Vector3(HALL.x + 19, y + 4, HALL.z), c: '#ffb464' });
  }
  // Smoke is quiet; what comes out of these chimneys is what was said beside the fire.
  { const parts = HOUSES.filter((_, i) => i % 2 === 0).map(([x, z, , , , h, roof], i) => { const y = floorY(x, z) + h + roof + 1.8, r = rng(i + 77); return paint(at(waveform(i + 300, 7 + r() * 5, 0.7, 7), x + 1.4, y + 4.4, z - 1, r() * 6, 1, 0, Math.PI / 2 + r.range(-0.22, 0.22)), i % 3 ? '#6ec6ea' : '#a99cf5'); }); const m = new Mesh(merge(parts), ice); ctx.add(m); }
  // The whistle of the train you came on, and of every one before it: hanging over the platform.
  { const parts = Array.from({ length: 5 }, (_, i) => paint(at(new TorusGeometry(2.2 + i * 1.1, 0.12 + i * 0.03, 5, 40), 0, 0, i * 3.4, 0, [1, 0.86, 1]), i % 2 ? '#8fe0ff' : '#4fa8e8')); const m = new Mesh(merge(parts), ice); m.position.set(-22, 17.5, 96); m.rotation.set(-0.5, 0.5, 0); ctx.solid(m, { tag: 'glass' }); }

  const talk: [string, number, number, string, string][] = [
    ['t1', -11.6, 46, 'hello', '“You came! Give me that bag.”'], ['t2', -14, 66, 'bye', '“Write to me when it thaws.”'], ['t3', -34, 27, 'chat', '“Colder than last year.” “You say that every year.”'], ['t4', -58, 28, 'laugh', 'Somebody laughing at their own joke, sixty winters ago.'], ['t5', -80, 40, 'hammer', 'A hammer, mending a roof that has since fallen in.'],
    ['t6', -100, 28, 'ask', '“Is the sun a long way off, or just late?”'], ['t7', -38, 17, 'kettle', 'A kettle. It was taken off the stove a moment too late.'], ['t8', -82, 18, 'lullaby', 'Four notes, sung to someone nearly asleep.'], ['t9', -70, 55, 'glass', '“To the last winter!” It was not.'], ['t10', -128, -14, 'snore', 'A good night’s sleep.'],
    ['t11', -98, 92, 'sneeze', 'A sneeze, and nobody there to bless it. Bless you.'], ['t12', -56, 74, 'fiddle', 'Half a tune. The other half is in the quarry.'], ['t13', -86, -2, 'child', 'Two children, being told to come in.'], ['t14', -112, 38, 'steps', 'Footsteps, going up to the Song House.'], ['t15', 30, 66, 'whisper', '“Don’t tell her I sold the boat.”'], ['t16', -132, 26, 'accordion', 'Three chords, warming up.'], ['t17', -17.4, 54, 'bell', 'The bell for a train that was on time.'],
  ]; talk.forEach(([id, x, z, s, text]) => { const inside = [-38, -82, -70, -128, -98, 30, -17.4].includes(x) && s !== 'steps'; voices.add(id, [x, (inside ? (x === -17.4 ? 0.62 : floorY(x, z)) : height(x, z)) + (inside ? 2.0 : 1.75), z], s, text, { s: inside ? 0.62 : 0.95 }); });
  return { hallY: floorY(HALL.x, HALL.z), windows: lit };
}
/** Houses stand on the highest ground under them, so no hill comes through the floor. */
export function floorY(x: number, z: number) { let m = -99; for (const a of [-4, 0, 4]) for (const b of [-4, 0, 4]) m = Math.max(m, height(x + a, z + b)); return m + 0.06; }
