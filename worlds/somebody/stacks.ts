/** The Stacks: where machines live while they wait. Far silhouette and solid shapes here; lanes, kitchen and hall in the stacks-* files. */
import { BufferGeometry, Color, Euler, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { at, glow, merge, paint, painted, rng, scatter, type Rng } from '../../src/core';
import { beamGeo, drum, lathe, plates, rbox, truss, tube } from './kit';
import { ENAMEL, PAL, type P3 } from './layout';
import type { Built, World } from './parts';
import { block, deck, Lamps, rail } from './stacks-light';
import { chair, crushed, freight, kettle, sock, sockMaterial } from './stacks-parts';
import { HALL, KITCHEN, ROOF_B, ROOF_C, TOWERS, Y0, type Tower } from './stacks-plan';
import { lanes } from './stacks-lanes';
import { kitchen } from './stacks-kitchen';
import { hall } from './stacks-hall';

export interface Layer { m: Matrix4; kind: number; color: Color; sector: number }
const FREIGHT = [PAL.rose, PAL.powder, PAL.mint, PAL.butter, PAL.cream, '#c9a7c0', '#e7b7a0'];
/** Pile one tower up. Calls back for every block so that far shapes, solids and windows share one truth. */
function pile(t: Tower, put: (kind: number, x: number, y: number, z: number, w: number, h: number, d: number, ry: number, r: Rng) => void) {
  const r = rng(t.seed); let y = Y0 - 0.25, x = t.x, z = t.z, i = 0; while (y < t.top + Y0 - 2) {
    if (t.kind === 'box' || (i > 1 && r() < 0.16)) { const h = r.range(3.9, 4.5), w = t.s * 0.47, l = t.s * r.range(1.12, 1.34), turn = (i % 2 ? Math.PI / 2 : 0) + t.ry + r.range(-0.05, 0.05), c = Math.cos(turn), s = Math.sin(turn), push = r.range(-0.7, 0.7); for (const k of [-1, 1]) { const o = k * w * 0.53, q = k * push; put(3, x + s * o + c * q, y, z + c * o - s * q, l, h, w, turn, r); } y += h; }
    else { const s = t.s * r.range(0.9, 1.05) * (y > 30 ? 0.93 : 1), h = s * r.range(0.6, 0.8); put(r.int(0, 2), x + r.range(-0.4, 0.4), y, z + r.range(-0.4, 0.4), s, h, s, t.ry + r.range(-0.09, 0.09) + r.int(0, 3) * Math.PI / 2, r); y += h - 0.12; }
    i++;
  } return y;
}
/** What stands on a roof: tanks, aerials, huts of doors, stove pipes. */
function roof(o: BufferGeometry[], x: number, y: number, z: number, s: number, r: Rng) {
  const px = () => x + r.range(-0.28, 0.28) * s, pz = () => z + r.range(-0.28, 0.28) * s; if (r() < 0.45) { const a = px(), b = pz(), c = r.pick(ENAMEL), k = r.range(1, 1.7); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) o.push(beamGeo([a + i * k * 0.8, y - 0.1, b + j * k * 0.8], [a + i * k * 0.5, y + 1.9, b + j * k * 0.5], 0.16, PAL.dark)); o.push(at(lathe([[0.9, 0], [1, 0.1], [1, 1.7], [0.96, 1.8], [0.1, 2.35], [0, 2.4]], 11, c), a, y + 1.8, b, 0, k)); }
  if (r() < 0.6) { const a = px(), b = pz(), h = r.range(3, 8); o.push(beamGeo([a, y - 0.1, b], [a + 0.2, y + h, b], 0.1, PAL.dark)); for (let i = 0; i < 4; i++) o.push(beamGeo([a - 0.9 + i * 0.13, y + h - 0.3 - i * 0.45, b - 0.1], [a + 1.1 - i * 0.13, y + h - 0.3 - i * 0.45, b + 0.1], 0.06, PAL.steel)); }
  if (r() < 0.4) { const a = px(), b = pz(), w = r.range(2.2, 3.4), h = r.range(1.9, 2.6), c = r.pick(ENAMEL), a2 = r.range(0, 3); o.push(at(rbox(w, h, w * 0.85, 0.1, c), a, y + h / 2, b, a2), at(rbox(w * 0.75, 0.12, w * 1.05, 0.04, r.pick(ENAMEL)), a, y + h + 0.45, b, a2, 1, 0, 0.5), at(rbox(0.8, 1.6, 0.1, 0.03, PAL.teal), a + Math.sin(a2) * w * 0.43, y + 0.85, b + Math.cos(a2) * w * 0.43, a2)); }
  if (r() < 0.5) { const a = px(), b = pz(), h = r.range(2, 5); o.push(tube([[a, y - 0.3, b], [a, y + h * 0.6, b], [a + 0.3, y + h, b], [a + 1, y + h + 0.3, b]], 0.24, r.pick([PAL.steel, PAL.rose, PAL.cream]), 7, 7)); }
}
function crane(o: BufferGeometry[], solid: (x: number, z: number, w: number, h: number) => void, x: number, z: number, h: number, yaw: number, len: number, col: string, lean: number): P3 {
  const base = new Vector3(x, Y0 - 0.5, z), top = new Vector3(x + Math.cos(yaw) * lean, h, z + Math.sin(yaw) * lean), d = new Vector3(Math.cos(yaw), 0.16, Math.sin(yaw)).normalize(), tip = top.clone().addScaledVector(d, len), tail = top.clone().addScaledVector(d, -len * 0.32), cap = top.clone().add(new Vector3(0, 9, 0));
  o.push(...truss(base, top, 2.4, Math.round(h / 3.4), col, 0.24), ...truss(tail, tip, 1.7, Math.round(len / 2.8), col, 0.18), beamGeo(cap, tip.clone().lerp(top, 0.3), 0.12, PAL.dark), beamGeo(cap, tail, 0.14, PAL.dark), ...truss(top, cap, 1.2, 4, col, 0.16));
  o.push(at(rbox(3.2, 2.6, 2.6, 0.3, PAL.cream), top.x, top.y - 0.4, top.z, -yaw), at(rbox(3, 2.4, 3, 0.2, PAL.teal), tail.x, tail.y - 1.2, tail.z, -yaw)); solid(x, z, 2.8, h * 0.6); return [tip.x, tip.y, tip.z];
}

export async function build(w: World): Promise<Built> {
  const { ctx } = w, fine = ctx.quality === 'high', lamps = new Lamps(), mat = lamps.patch(ctx.stream.share(painted())), layers: Layer[] = [], hooks: P3[] = [], panes: { p: P3; ry: number; w: number; h: number; hot: number }[] = [], dress: BufferGeometry[] = [], bulbs: P3[] = [];
  const M = new Matrix4(), Q = new Quaternion(), UP = new Vector3(0, 1, 0), c = new Color(), E = new Euler(), V = new Vector3(), one = new Vector3(1, 1, 1); let swing: ((t: number) => void) | null = null;
  const put = (kind: number, x: number, y: number, z: number, W: number, h: number, d: number, ry: number, r: Rng) => {
    layers.push({ m: M.compose(new Vector3(x, y, z), Q.setFromAxisAngle(UP, ry), new Vector3(W, h, d)).clone(), kind, sector: z < -135 ? 0 : x < -215 ? 1 : 2, color: kind === 3 ? c.set(r.pick(FREIGHT)).offsetHSL(0, 0, r.range(-0.05, 0.03)).clone() : c.setHSL(r.pick([0.03, 0.1, 0.42, 0.6]), r.range(0.3, 0.75), r.range(0.78, 0.97)).clone() }); block(ctx, x, y, z, W * 1.01, h, d * 1.01, ry);
    if (kind === 3) for (const s of [-1, 1]) { if (r() < 0.3) continue; const n = r.int(1, 3); for (let i = 0; i < n; i++) { const a = ((i + 1) / (n + 1) - 0.5) * W * 0.85, b = s * (d / 2 + 0.03); panes.push({ p: [x + Math.cos(ry) * a + Math.sin(ry) * b, y + h * 0.52, z - Math.sin(ry) * a + Math.cos(ry) * b], ry: ry + (s < 0 ? Math.PI : 0), w: r.range(0.9, 1.5), h: r.range(1.1, 1.6), hot: r() }); } }
  };
  for (const t of TOWERS) { const top = pile(t, put); if (t.s > 7 || fine) roof(dress, t.x, top, t.z, t.s, rng(t.seed + 9)); } await ctx.breathe();
  // The two rooftops on the way down from the hall.
  { const r = rng('roofs'); for (const [q, n] of [[ROOF_B, 3], [ROOF_C, 2]] as const) { const h = q.top + 0 - Y0; for (let i = 0; i < n; i++) put(i % 3, q.x, Y0 + (h * i) / n, q.z, q.w - 0.3 - i * 0.1, h / n + (i === n - 1 ? 0 : 0.05), q.d - 0.3, (i % 2) * 0.02, r); dress.push(at(rbox(q.w + 0.3, 0.3, q.d + 0.3, 0.08, '#c9b09a'), q.x, q.top - 0.13, q.z)); block(ctx, q.x, q.top - 0.28, q.z, q.w + 0.3, 0.3, q.d + 0.3); } }
  // The way up. Inside the hall it winds round the walls; outside it crosses the north lane and comes down over two roofs.
  { const r = rng('way'), H = HALL, k = H.half - 2.3, L = k - 1.3, C: [number, number][] = [[k, k], [k, -k], [-k, -k], [-k, k]]; for (let i = 0; i <= 8; i++) { const [a, b] = C[i % 4], y = Y0 + i * 5.5; if (i) deck(ctx, dress, [H.x + a, y, H.z + b - 1.35], [H.x + a, y, H.z + b + 1.35], 2.7, r, { rail: 0, under: false }); if (i === 8) break; const [p, q] = C[(i + 1) % 4], ux = Math.sign(p - a), uz = Math.sign(q - b); deck(ctx, dress, [H.x + a + ux * (k - L), y, H.z + b + uz * (k - L)], [H.x + p - ux * (k - L), y + 5.5, H.z + q - uz * (k - L)], 2.6, r, { rail: 2, railColor: PAL.cream }); }
    const e = H.x + H.half; deck(ctx, dress, [e - 1.1, 24, -136.3], [e + 0.4, 24, -136.3], 2.6, r, { rail: 0 }); deck(ctx, dress, [e + 0.4, 24, -136.3], [e + 6, 24, -136.3], 2.6, r, { rail: 3 }); const x1 = ROOF_B.x - ROOF_B.w / 2, n = 6; let q: P3 = [e + 6, 24, -136.3]; for (let i = 1; i <= n; i++) { const t = i / n, p: P3 = [e + 6 + (x1 + 0.3 - e - 6) * t, 24 - 2 * t - 2.2 * Math.sin(Math.PI * t) * 0.8, -136.3]; deck(ctx, dress, q, p, 2.4, r, { rail: 3 }); q = p; }
    for (const s of [-1, 1]) { const c0: P3[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; c0.push([e + 0.5 + (x1 - e) * t, 29.5 - 5.5 * t - 9 * t * (1 - t), -136.3 + s * 1.35]); } dress.push(tube(c0, 0.08, PAL.dark, 5, 16)); }
    deck(ctx, dress, [-161, 22.02, -131.2], [-161, 14.02, -111.6], 2.6, r, { railColor: PAL.cream }); deck(ctx, dress, [-160, 14.02, -100.2], [-160, Y0 + 0.05, -73], 2.6, r, { railColor: PAL.cream }); }
  // Roof gardens: planks, rails, and tubs of light bulbs that somebody taught them to water.
  { const r = rng('gardens'); for (const [q, x0, x1, z0, z1] of [[ROOF_B, -173, -159, -145, -131], [ROOF_C, -165, -153, -112, -100]] as const) { for (let z = z0; z < z1; z += 0.7) for (let x: number = x0; x < x1 - 0.1;) { const l = Math.min(x1 - x, r.range(2.2, 5)); dress.push(beamGeo([x + l / 2, q.top + 0.0, z + 0.02], [x + l / 2, q.top + 0.0, z + 0.66], l - 0.05, r.pick(['#d8bfa4', '#c9a98f', '#c7a3a0', '#b8a6ae']), 0.08)); x += l; } }
    const R = (a: P3, b: P3) => rail(ctx, dress, a, b, PAL.cream), B = ROOF_B.top + 0.03, C = ROOF_C.top + 0.03; R([-173, B, -145], [-159, B, -145]); R([-159, B, -145], [-159, B, -131]); R([-173, B, -145], [-173, B, -137.8]); R([-173, B, -134.8], [-173, B, -131]); R([-173, B, -131], [-162.6, B, -131]); R([-153, C, -112], [-153, C, -100]); R([-159.4, C, -112], [-153, C, -112]); R([-158.4, C, -100], [-153, C, -100]); R([-165, C, -112], [-165, C, -100]); R([-165, C, -100], [-161.6, C, -100]); R([-165, C, -112], [-162.6, C, -112]);
    const tub = (x: number, y: number, z: number, ry: number) => { dress.push(at(lathe([[0.4, 0], [0.62, 0.1], [0.78, 0.55], [0.86, 0.6], [0.8, 0.66], [0.7, 0.5], [0, 0.5]], 12, r.pick([PAL.white, PAL.mint, PAL.powder])), x, y + 0.12, z, ry, [1.9, 1, 1])); block(ctx, x, y, z, 2.9, 0.75, 1.4, ry); for (let i = 0; i < 9; i++) { const a = r.range(-1.1, 1.1), b = r.range(-0.4, 0.4), h = r.range(0.7, 1.7), X = x + Math.cos(ry) * a + Math.sin(ry) * b, Z = z - Math.sin(ry) * a + Math.cos(ry) * b, lx = X + r.range(-0.25, 0.25), lz = Z + r.range(-0.25, 0.25); dress.push(beamGeo([X, y + 0.6, Z], [lx, y + h, lz], 0.035, PAL.teal), at(rbox(0.3, 0.02, 0.13, 0.008, PAL.mint), (X + lx) / 2, y + 0.4 + h / 2, (Z + lz) / 2, r() * 6, 1, 0, 0.4)); bulbs.push([lx, y + h + 0.1, lz]); } lamps.add(x, y + 1.6, z, 5); };
    tub(-170, B, -142.5, 0.1); tub(-165.8, B, -143.4, -0.1); tub(-161.6, B, -141, 1.5); tub(-155, C, -110, 1.6); tub(-155, C, -106.4, 1.5); tub(-155, C, -102.8, 1.65); for (const [x, z] of [[-168.6, -139.9], [-166.6, -140.3], [-164.6, -140.2]]) { dress.push(...chair(r.pick([PAL.rose, PAL.mint, PAL.powder])).map((g) => at(g, x, B, z, 2.6, 1.1)), ...kettle(r.pick(ENAMEL), PAL.dark, 9).map((g) => at(g, x, B + 0.54, z, 1.1, 0.62))); } }
  await ctx.breathe();
  // The hall's outside: a hollow tower skinned in doors.
  { const { x, z, half: H, top } = HALL, h = top - Y0, T = 1, wall = (ax: number, az: number, W: number, D: number, y0: number, y1: number) => block(ctx, x + ax, y0, z + az, W, y1 - y0, D);
    const m = H - T / 2, dz = 9.7, up = top + 1.1, lo = Y0 - 1; for (const k of [-1, 1]) wall(k * 6.8, m, 10.4, T, lo, up); wall(0, m, 3.4, T, Y0 + 4.4, up); wall(-m, 0, T, 2 * H, lo, up); wall(0, -m, 2 * H, T, lo, up);
    wall(m, -1.9, T, 20.2, lo, up); wall(m, 11.6, T, 0.8, lo, up); wall(m, dz, T, 3, lo, 23.8); wall(m, dz, T, 3, 27, up);
    { const r = rng('eyes'); for (let i = 0; i < 26; i++) { const sd = i % 4, a = Math.round(r.range(-3, 3)) * 3.2, y = Y0 + 8 + r.int(0, 10) * 3.2, nx = [1, 0, -1, 0][sd], nz = [0, 1, 0, -1][sd]; if (nx > 0 && a > 5 && y > 18 && y < 30) continue; panes.push({ p: [x + nx * (H + 0.32) + nz * a, y, z + nz * (H + 0.32) - nx * a], ry: Math.atan2(nx, nz), w: 1.1, h: 1.7, hot: r.range(0.4, 1) }); } }
    const f = (u: number, v: number, q: Vector3) => { const k = (u * 4) % 4, s = Math.floor(k), e = H + 0.02, t = ((k - s) * 2 - 1) * e; q.set(...([[e, -t], [-t, -e], [-e, t], [t, e]][s] as [number, number]), 0); const a = q.x, b = q.y; q.set(x + a, Y0 + v * (h + 0.75) + (0.5 * Math.sin(u * 25) + 0.5 * Math.sin(u * 61)) * v * (1 - v) * 3, z + b); };
    for (let sd = 0; sd < 4; sd++) { const f0 = f; dress.push(plates((u, v, q) => f0((sd + 0.001 + u * 0.998) / 4, v, q), { nu: 7, nv: 15, gap: 0.03, thick: 0.4, lift: 0.12, wide: 0.45, missing: 0, edge: '#6a5570', open: (u, v) => { const q = new Vector3(); f((sd + u) / 4, v, q); return (q.z > z + H - 0.1 && Math.abs(q.x - x) < 2 && q.y < Y0 + 4.4) || (q.x > x + H - 0.1 && Math.abs(q.z - (z + dz)) < 1.8 && q.y > 23.6 && q.y < 27.4); } }, rng('skin' + sd))); }
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) dress.push(beamGeo([x + a * H, Y0 - 1, z + b * H], [x + a * H, top + 1.0, z + b * H], 0.9, PAL.teal)); for (const y of [Y0 + 4.6]) dress.push(at(rbox(4.4, 0.5, 1.6, 0.1, PAL.teal), x, y, z + H + 0.5)); for (const s of [-1, 1]) dress.push(at(rbox(0.5, 4.6, 1.2, 0.1, PAL.teal), x + s * 1.95, Y0 + 2.2, z + H + 0.2), at(rbox(1.0, 3.2, 0.4, 0.1, PAL.teal), x + H + 0.2, 25.4, z + dz + s * 1.75, Math.PI / 2)); dress.push(at(rbox(0.5, 0.4, 4.2, 0.1, PAL.teal), x + H + 0.3, 27.1, z + dz));
    // Roof deck, three sides of a square round the light.
    for (const [a, b, W, D] of [[0, -1, 23, 0.3], [0, 1, 23, 0.3], [1, 0, 0.3, 23], [-1, 0, 0.3, 23]]) dress.push(at(rbox(W, 1.3, D, 0.05, '#d9b9a8'), x + a * 11.4, top + 0.45, z + b * 11.4)); const r = rng('deck'); const O = { rail: 0 as const, under: false }; deck(ctx, dress, [x + 8.4, top, z + 8.35], [x + 8.4, top, z - 11], 5.2, r, O); deck(ctx, dress, [x + 5.8, top, z - 8.4], [x - 11, top, z - 8.4], 5.2, r, O); deck(ctx, dress, [x - 8.4, top, z - 5.8], [x - 8.4, top, z + 11], 5.2, r, O);
    rail(ctx, dress, [x + 5.8, top, z - 5.8], [x + 5.8, top, z + 8.3], PAL.cream); rail(ctx, dress, [x - 5.8, top, z - 5.8], [x + 5.8, top, z - 5.8], PAL.cream); rail(ctx, dress, [x - 5.8, top, z - 5.8], [x - 5.8, top, z + 11], PAL.cream); for (const y of [top + 1.12]) for (const [a, b, c2, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) dress.push(beamGeo([x + a * H, y, z + b * H], [x + c2 * H, y, z + d * H], 1.1, PAL.cream, 0.18)); }
  // The kitchen's walls are near things, but its roof is a kettle you can see from the platform.
  { const K = KITCHEN; dress.push(at(merge(kettle(PAL.rose, PAL.cream, 20)), K.x, Y0 + K.h + 0.3, K.z, -2.4, 9.4)); block(ctx, K.x, Y0 + K.h + 0.3, K.z, 6.5, 5.5, 6.5); }
  const hang = [crane(dress, (a, b, s, h) => block(ctx, a, Y0, b, s, h, s), -274, -166, 74, 0.55, 46, PAL.butter, 7), crane(dress, (a, b, s, h) => block(ctx, a, Y0, b, s, h, s), -236, -24, 62, -1.1, 38, PAL.mint, -4), crane(dress, (a, b, s, h) => block(ctx, a, Y0, b, s, h, s), -243, -196, 56, 2.5, 34, PAL.rose, 5)]; hooks.push(...hang);
  await ctx.breathe();

  const detail: { im: InstancedMesh; far: BufferGeometry; close: BufferGeometry }[] = []; let isClose = false, dressed: Mesh | null = null, made: BufferGeometry[][] | null = null;
  ctx.stream.region([-190, 2, -110], 1250, async (k) => {
    const make = (f: boolean) => [crushed(11, f), crushed(23, f), freight(f)].map((g) => ctx.stream.share(g)), [kinds, close] = (made ??= ((far) => [far, fine ? make(true) : far])(make(false))); await ctx.breathe();
    kinds.forEach((g, i) => { for (let q = 0; q < 3; q++) { const l = layers.filter((x) => (x.kind === 3 ? 2 : x.kind % 2) === i && x.sector === q); if (!l.length) continue; const im = new InstancedMesh(g, mat, l.length); l.forEach((x, j) => { im.setMatrixAt(j, x.m); im.setColorAt(j, x.color); }); im.receiveShadow = true; im.computeBoundingSphere(); k.group.add(im); detail.push({ im, far: g, close: close[i] }); } }); k.onFree(() => { detail.length = 0; dressed = null; }); await ctx.breathe();
    const d = new Mesh(merge(dress.map((g) => g.clone())), mat); d.castShadow = fine && isClose; d.receiveShadow = true; k.group.add(d); dressed = d; await ctx.breathe();
    const sh = new InstancedMesh(beamGeo([0, 0.5, -0.49], [0, 0.5, 0.49], 0.98, '#fff', 1), new MeshLambertMaterial({ colorWrite: false, depthWrite: false }), layers.length); layers.forEach((l, i) => sh.setMatrixAt(i, l.m)); sh.castShadow = true; sh.computeBoundingSphere(); k.group.add(sh);
    // Windows: amber where someone is in.
    const lit = panes.filter((p) => p.hot > 0.2), g = beamGeo([0, 0, -0.025], [0, 0, 0.025], 1, '#fff'); const im = scatter(g, glow('#ffb35c', 2.6), lit.map((p) => ({ p: p.p, ry: p.ry, s: [p.w, p.h, 1] as P3, color: c.setHSL(0.09 + 0.03 * p.hot, 0.9, 0.45 + 0.3 * (p.hot - 0.35)).getStyle() })), false); k.group.add(im, scatter(lathe([[0, 0.17], [0.1, 0.1], [0.12, 0], [0.05, -0.12], [0.05, -0.18]].reverse() as [number, number][], 7, '#fff'), glow('#ffd58a', 2.6), bulbs.map((p) => ({ p })), false));
    const load = new InstancedMesh(merge([beamGeo([0, 0, 0], [0, -15, 0], 0.12, PAL.dark), at(crushed(51, false), 0, -21, 0, 0.3, 5.4), beamGeo([-2.7, -15.7, 0], [0, -14.6, 0], 0.1, PAL.dark), beamGeo([2.7, -15.7, 0], [0, -14.6, 0], 0.1, PAL.dark)]), mat, hooks.length); load.castShadow = true; load.frustumCulled = false; k.group.add(load); swing = (t) => { hooks.forEach((h, i) => { Q.setFromEuler(E.set(0.05 * Math.sin(t * 0.55 + i * 2), t * 0.05 + i, 0.05 * Math.cos(t * 0.48 + i))); load.setMatrixAt(i, M.compose(V.set(h[0], h[1] - 0.6, h[2]), Q, one)); }); load.instanceMatrix.needsUpdate = true; }; swing(0); k.onFree(() => { swing = null; });
    const so = new Mesh(sock(), sockMaterial()); so.position.set(-192, 20.4, -134.4); so.rotation.y = 0.12; so.scale.setScalar(12.5); so.castShadow = true; k.group.add(so);
  }, { ignoreHeight: true });

  ctx.env.zone([-195, 10, -112], 122, 46, { sunIntensity: 2.1, sunColor: '#ffb48a', ambient: 1.02, skyLight: '#a3a2da', groundLight: '#c9938c', zenith: '#46558f', horizon: '#ecb0a0', fog: 0.0024, shadowTint: '#7a78a8', saturation: 0.95, contrast: 1.06, bloom: 0.65, clouds: 0.5, cloudColor: '#ffc9b4', cloudShade: '#8478b4', stars: 0.15 });
  const near = [await lanes(w, lamps, mat, panes, hooks, layers), await kitchen(w, lamps, mat), await hall(w, lamps, mat)];
  return {
    update(dt, t, p) { if (w.near.stacks > 0.12 !== isClose) { isClose = !isClose; if (dressed) dressed.castShadow = fine && isClose; for (const d of detail) d.im.geometry = isClose ? d.close : d.far; } if (w.near.stacks <= 0) return; lamps.update(dt, p); swing?.(t); for (const n of near) n.update?.(dt, t, p); },
    tour: [
      { name: 'the stacks from the plaza', at: [-152, 2, -57], look: [-205, 21, -112], via: 'jump' },
      { name: 'the lane with one sock', at: [-190, 2, -110], look: [-192, 12, -136], path: [[-172, 2, -78], [-187, 2, -98]] },
      { name: 'the kitchen that makes tea', at: [-174.3, 2, -107.2], look: [-173.1, 2.75, -115], path: [[-186, 2, -109.5], [-178.4, 2, -108.3]] },
      { name: 'the hall of things left behind', at: [-222, 2, -137.5], look: [-223, 17, -150], path: [[-179, 2, -108.3], [-186, 2, -109], [-204, 2, -119], [-222, 2, -127]] },
      { name: 'the roof with the view', at: [-213.4, 46, -154], look: [-66, 84, -385], path: [[-217, 2, -136.4], [-210.4, 2, -136], [-211.6, 3.6, -143], [-211.7, 7.5, -156.3], [-232.3, 13.0, -156.3], [-232.3, 18.5, -135.7], [-211.7, 24.0, -135.7], [-211.7, 29.5, -156.3], [-232.3, 35.0, -156.3], [-232.3, 40.5, -135.7], [-211.7, 46.0, -135.7]] },
    ],
  };
}
