/** Ommer, the oldest. The railway runs along her spine, the station stands on her back, and she is asleep. */
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { at as put, buildPlatform, buildTrack, clamp, damp, fbm2, matte, Rail, rng, smooth, type RailNode, type TourStop, type V3, type WorldContext, type WorldTrack } from '../../src/core';
import { Forest, plant, trunks, undergrowth, type Berth, type Kit } from './beast';
import { bells, BONE, hut, jetty, lamp, lampPost, plank, TIMBER, winding, type Two } from './build';
import { Geo, mat, V } from './geo';
import { antler, antlerAt, antlerSkin, Kine, type KineSpec } from './kine';
import { hideMaterial } from './mats';

export const TRACK: WorldTrack = {
  platform: 'left',
  arrival: [
    { p: [486, 82, 1640], speed: 40, rail: 'none' }, { p: [462, 80, 1480] }, { p: [420, 78, 1200], speed: 36 }, { p: [378, 74, 920], speed: 40 }, { p: [262, 34, 700], roll: -0.16 }, { p: [96, -16, 566], roll: -0.1, speed: 38 }, { p: [14, 26, 424], speed: 32 }, { p: [0, 15, 318], roll: 0 },
    { p: [0, 3.2, 236], speed: 27, rail: 'rails' }, { p: [0, 0, 178], speed: 20 }, { p: [0, 0, 135], speed: 16 }, { p: [0, 0, 60], speed: 12 }, { p: [0, 0, 0], speed: 8 }],
  departure: [
    { p: [0, 0, 0], speed: 8 }, { p: [0, 0, -60], speed: 14 }, { p: [0, 0, -165], speed: 26 }, { p: [0, 7, -240], speed: 34 }, { p: [0, 28, -320], speed: 40 }, { p: [0, 66, -402], speed: 46, rail: 'none' }, { p: [-22, 118, -500], roll: 0.1 }, { p: [-110, 164, -650], speed: 42, roll: 0.16 }, { p: [-260, 168, -820], roll: 0.1 }, { p: [-420, 150, -980], roll: 0 }, { p: [-560, 146, -1120], speed: 46 }],
};
export const BASE = -34, HALF = 410, HILL = { x: 64, z: -64, h: 47, r: 62 };
const spec: KineSpec = {
  id: 'ommer', len: HALF * 2, wide: 262, high: 34, deep: 118, seed: 21, relief: 9, hide: '#4c5a68', belly: '#a7a79f', moss: '#74874f', moss2: '#c2a862', path: '#b49c78', song: '#ffcf87', fin: 200, roots: 150, eye: 0,
  flats: [{ x: -100, z: 60, r: 11, y: 23.2, f: 16 }, { x: 100, z: 60, r: 11, y: 23.2, f: 16 }, { x: -34, z: -250, r: 7, y: 38.5, f: 14 }, { x: 34, z: -250, r: 7, y: 38.5, f: 14 }, { x: HILL.x, z: HILL.z, r: 13, y: 34 + HILL.h, f: 16 }, { x: -52, z: -8, r: 14, y: 30.5, f: 16 }, { x: -34, z: 236, r: 8, y: 30, f: 14 }],
  paths: [[[-10, 46], [-26, 52], [-52, 54], [-98, 60]], [[-26, 52], [-44, 24], [-52, 6]], [[-10, 100], [-24, 140], [-34, 190], [-34, 240], [-36, 268]], [[14, 60], [46, 62], [98, 60]], [[14, 60], [12, 118], [-10, 122]], [[14, 60], [26, 16], [52, -14], [64, -46]], [[-52, -20], [-46, -90], [-46, -170], [-35, -246]], [[64, -80], [56, -130], [48, -190], [35, -246]], [[-36, 268], [-50, 290]]],
};
const inn = new Rail(TRACK.arrival), out = new Rail(TRACK.departure);
/** Rail height over a z on the spine, before and after the stop. */
const railY: number[] = []; { for (const r of [inn, out]) for (let s = 0; s <= r.length; s += 1) { const p = r.point(s), i = Math.round(p.z) + 500; if (Math.abs(p.x) < 4 && i >= 0 && i < 760) railY[i] = p.y; } for (let i = 758; i >= 0; i--) railY[i] ??= railY[i + 1] ?? 0; }
export class Ommer extends Kine {
  constructor() { super(spec); }
  override line(z: number) { const h = this.s.high * this.hump(z), y = z < 228 ? railY[Math.round(clamp(z, -412, 228)) + 500] - 0.66 - BASE - h : 34 - h - 3 - 24 * smooth(300, 410, z); return y + (z < 260 ? 0 : 0); }
  private hump(z: number) { return clamp(1 - Math.max(0, (z / HALF - 0.1)) * 0.5) * smooth(-1.25, -0.3, z / HALF); }
  override top(x: number, z: number, detail = true) {
    const v = z / HALF; if (Math.abs(v) > 1) return NaN; const w = this.halfWidth(z), t = x / w; if (Math.abs(t) > 1) return NaN; const near = smooth(8, 40, Math.abs(x)); let y = this.line(z) + this.s.high * this.hump(z) * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.5), 0.62); if (!detail) return y;
    const e = near * (1 - Math.abs(t) ** 4) * smooth(-0.86, -0.5, v) * (1 - smooth(0.72, 0.9, v)); const lea = x < 0 ? smooth(-60, -20, z) * (1 - smooth(110, 170, z)) : 0; y += e * (11 * fbm2(x / 52, z / 52, 3, 21) + 3) * (1 - 0.85 * lea) - 2.5 * lea * near; const d = Math.hypot(x - HILL.x, z - HILL.z); y += near * HILL.h * Math.exp(-((d / HILL.r) ** 2) * 1.9) * (1 + 0.14 * fbm2(x / 17, z / 17, 3, 8)); y += e * 15 * Math.exp(-(((x + 74) / 40) ** 2) - ((z + 120) / 60) ** 2) + e * 13 * Math.exp(-(((x - 70) / 34) ** 2) - ((z - 150) / 44) ** 2);
    for (const f of this.s.flats!) { const k = 1 - smooth(f.r, f.r + f.f!, Math.hypot(x - f.x, z - f.z)); if (k > 0) y += (f.y - y) * k; } const cut = 1 - smooth(5.5, 13, Math.abs(x)); return y + (this.line(z) + this.s.high * this.hump(z) - y) * cut * (z < 262 ? 1 : 0);
  }
  override free(x: number, z: number, gap = 3) { if (Math.abs(x) < 12 + gap && z < 330) return false; if (x < 0 && x > -20 && z > -10 && z < 122) return false; if (z > 240 && Math.abs(Math.abs(x) - 31) < 17) return false; return super.free(x, z, gap); }
}
export const JETTY = 50, DECK = -10.6;
export interface OmmerParts { lamps: Vector3[]; kine: Ommer; group: Group; forest: Forest; berths: Berth[]; tour: TourStop[]; eye: { open: number; update(dt: number, look: Vector3): void }; sing: { value: number }; bloom: { value: number }; places: Record<string, Vector3>; nest: V3; climb: V3[]; anchors: { mobile: Vector3 } }

export async function buildOmmer(kit: Kit): Promise<OmmerParts> {
  const ctx = kit.ctx, low = ctx.quality === 'low', k = new Ommer(), group = new Group(), hide = hideMaterial('#ffcf87'), W = (x: number, y: number, z: number) => V(x, y + BASE, z), gy = (x: number, z: number) => k.top(x, z) + BASE; group.position.y = BASE; group.name = 'ommer'; hide.U.uRow.value = 0.5;
  const body = new Mesh(k.body(low ? 8 : 4.6, low), hide.m); body.castShadow = body.receiveShadow = true; group.add(body); ctx.add(group); group.updateMatrixWorld(true); await ctx.breathe();
  // Great fins, folded low and trailing.
  for (const sd of [-1, 1]) { const h = new Group(), f = new Mesh(k.fin(sd), hide.m); f.receiveShadow = true; h.position.set(sd * k.joint.x * 0.98, k.joint.y - 26, k.joint.z + 60); h.rotation.set(0, sd * -0.5, sd * -0.62, 'YXZ'); h.add(f); group.add(h); }
  ctx.physics.addHeight((x, z) => { const y = k.top(x, z); return y === y ? y + BASE : null; }); await ctx.breathe();
  // Rails.
  ctx.add(buildTrack(inn, { sleeper: '#5e463c', bed: '#8d7a5e', rail: '#8f8376' }), buildTrack(out, { sleeper: '#5e463c', bed: '#8d7a5e', rail: '#8f8376' })); await ctx.breathe();
  // Two sinks in world coordinates.
  const lamps: Vector3[] = [], g: Two = { fix: new Geo(), wood: new Geo(), lamps }, far: Two = { fix: new Geo(), wood: new Geo(), lamps };
  station(ctx, g); await ctx.breathe();
  // Four jetties.
  const berths: Berth[] = []; for (const [id, x, z] of [['west', -1, 60], ['east', 1, 60], ['west tail', -1, -250], ['east tail', 1, -250]] as [string, number, number][]) { const x0 = z > 0 ? 94 : 32, L = z > 0 ? 56 : 64, y = gy(x * (z > 0 ? 100 : 34), z) + 0.18, a = V(x * x0, y, z), b = V(x * (x0 + L), y, z); jetty(far, a, b, 9); berths.push({ id, at: b.clone(), out: V(x, 0, 0), yaw: 0 }); }
  await ctx.breathe();
  // Song house on the hill, drovers' rest in the meadow.
  const hillY = gy(HILL.x, HILL.z); hut(g, V(HILL.x, hillY + 0.05, HILL.z), 2.4, 8.2, 4.6, ['#8f4a44', '#57323e']); hut(g, V(-52, gy(-52, -8) + 0.05, -10), 0.35, 5.2, 3.2, ['#a5764e', '#6b4a44']); inside(g, V(HILL.x, hillY + 0.07, HILL.z)); rest(g, V(-52, gy(-52, -8) + 0.07, -10)); await ctx.breathe();
  for (const [x, z, d] of [[-24, 48, 0], [-50, 50, 1], [-78, 53, 0], [-40, 14, 2], [26, 56, 0], [60, 58, 1], [-20, 134, 0], [-31, 186, 1], [-30, 232, 0], [40, -2, 2], [54, -34, 1], [-44, -60, 0], [-50, -130, 2], [-40, -206, 1], [60, -160, 0]]) lampPost(g, V(x, gy(x, z) - 0.1, z), 3, d);
  // Antlers: bone hills with a stair wound round the left one.
  const az = 287, ax = 31, H = 168, base = (sd: number) => V(sd * ax, gy(sd * ax, az) - 4, az), skin = antlerSkin(new Color('#e4d5b4'), new Color('#75614f')); for (const sd of [-1, 1]) antler(far.fix, base(sd), sd, H, 8.4, { range: (a: number, b: number) => (a + b) / 2 } as never, skin, undefined, low ? 9 : 14, true);
  const main = antlerAt(base(-1), -1, H, true), y0 = base(-1).y, ctr = (y: number) => main(clamp((y - y0) / H)), rad = (y: number) => 8.4 * (1 - clamp((y - y0) / H) * 0.86) * (1 + 0.25 * Math.exp(-((y - y0) / H) * 22)) + 2.1, nestY = y0 + H * 0.46, start = gy(-34, 268) + 0.1;
  const line = winding(far, ctr, rad, start, nestY, 17.5, -Math.PI / 2 - 0.25, 2.6, 1); await ctx.breathe(); const trunkSolid = new Geo(); for (const sd of [-1, 1]) { const m = antlerAt(base(sd), sd, H, true), pts = []; for (let i = 0; i <= 8; i++) pts.push(m(i / 16)); trunkSolid.tube(pts, (q) => 8.4 * (1 - q * 0.5 * 0.86) - 0.1, '#fff', 10, false); }
  const nc = ctr(nestY), end = line[line.length - 1], ea = Math.atan2(end.z - nc.z, end.x - nc.x); nest(far, nc, nestY, ea);
  // The eye, and a stair down to it.
  const eyeAt = V(-k.halfWidth(326) * 0.98, 0, 326); eyeAt.y = k.line(326) + BASE - 9; const rx = -k.halfWidth(296) + 5, ry = gy(rx, 296) + 0.2, fx = eyeAt.x - 15, fy = eyeAt.y - 6; ramp(far, V(rx + 2, ry, 292), V(rx - 7, ry, 292), 3); ramp(far, V(rx - 7, ry, 290.6), V(fx, fy, 318), 3); plank(far, 15, 0.4, 17, mat(fx + 0.5, fy - 0.2, 325), TIMBER); for (const [x, z] of [[fx - 6.6, 317.5], [fx - 6.6, 332.5]]) lampPost(far, V(x, fy, z), 2.6, 0); for (const z of [318, 325, 332]) far.fix.tube([V(fx + 4, fy - 0.3, z), V(fx + 9, fy - 9, z), V(fx + 20, fy - 15, z)], [0.3, 0.6, 0.9], BONE, 6, false);
  const eye = bigEye(group, eyeAt.clone().sub(group.position), hide.m); await ctx.breathe();
  const solid = new MeshBasicMaterial({ visible: false }), ghost = (q: Geo, tag: string) => { const m = new Mesh(q.build(), solid); m.visible = false; ctx.add(m); ctx.physics.add(m, { tag }); }; for (const q of [g, far]) { const m = new Mesh(q.fix.build(), kit.leaf); m.castShadow = m.receiveShadow = true; ctx.add(m); await ctx.breathe(); ghost(q.wood, 'wood'); await ctx.breathe(); }
  // Forest: dark firs over the shoulders and the tail, gold birches in the open meadow.
  const list = plant(k, [{ kind: 'fir', variants: low ? [0] : [0, 1, 2], n: 620, s: [0.75, 1.45], gap: 4.4, where: (x, z) => fbm2(x / 60, z / 60, 3, 31) + (z < -60 ? 0.25 : 0) + (Math.abs(x) > 66 ? 0.18 : 0) - (z > 215 ? 0.3 : 0) > 0.12 && !(x < -18 && z > -40 && z < 96 && x > -110) }, { kind: 'birch', variants: low ? [1] : [0, 1], n: 120, s: [0.8, 1.35], gap: 6, where: (x, z) => z > -140 && fbm2(x / 34, z / 34, 2, 77) > 0.1 && !(x < -14 && z > 30 && z < 72) }], low ? 0.42 : 1, 'ommer'); await ctx.breathe();
  const forest = new Forest(kit, group, k, list, low ? 5 : 8, 1e9); trunks(trunkSolid, []); const tg = new Geo(); trunks(tg, list.map((t) => ({ ...t, y: t.y + BASE }))); ghost(tg, 'wood'); ghost(trunkSolid, 'stone'); await ctx.breathe();
  undergrowth(kit, group, k, { root: '#6f7d3f', tip: '#e5c877', flower: '#fff1cf', h: 0.75, n: 210, flowers: 2 }, 1.6, 13, []);
  const p = (x: number, z: number, up = 0.1): V3 => [x, gy(x, z) + up, z], v3 = (q: Vector3): V3 => [q.x, q.y + 0.1, q.z]; void W; void InstancedMesh; void BoxGeometry; void matte; void put; void damp;
  const climb: V3[] = [p(-34, 236), p(-33.5, 262), ...line.map(v3), [nc.x + Math.cos(ea + 0.35) * 7.4, nestY + 0.1, nc.z + Math.sin(ea + 0.35) * 7.4]];
  return { lamps, kine: k, group, forest, berths, eye, sing: hide.U.uSing, bloom: hide.U.uBloom, climb, nest: climb[climb.length - 1], places: { hill: V(HILL.x, hillY, HILL.z), eye: V(fx, fy, 325), eyeBall: eyeAt, rest: V(-52, gy(-52, -8), -10), stair: V(rx - 7, ry, 292), stairTop: V(rx + 2, ry, 292) }, anchors: { mobile: V(HILL.x, hillY + 4.2, HILL.z) }, tour: [] };
}
/** A plank ramp between two points, with side ropes. */
export function ramp(g: Two, a: Vector3, b: Vector3, w: number) { const d = b.clone().sub(a), L = Math.hypot(d.x, d.z), ry = Math.atan2(d.x, d.z), n = Math.max(2, Math.round(L / 0.5)); const s = V(Math.cos(ry), 0, -Math.sin(ry)); g.wood.sheet(1, Math.max(1, Math.round(L / 3)), (u, v, o) => o.copy(a).addScaledVector(d, v * 1.01 - 0.005).addScaledVector(s, (u - 0.5) * w), '#fff', true); for (let i = 0; i < n; i++) { const p = a.clone().addScaledVector(d, (i + 0.5) / n); g.fix.box(w, 0.12, 0.52, mat(p.x, p.y - 0.07, p.z, ry), TIMBER); } for (const e of [-1, 1]) { const r: Vector3[] = []; for (let i = 0; i <= 6; i++) { const p = a.clone().addScaledVector(d, i / 6).addScaledVector(s, (e * w) / 2); if (i % 2 === 0) g.fix.limb(p, p.clone().add(V(0, 1.05, 0)), 0.07, 0.05, BONE, 4); r.push(p.add(V(0, i % 2 ? 0.86 : 1.03, 0))); } g.fix.tube(r, () => 0.035, '#c9a27a', 4, false); } }
function nest(g: Two, c: Vector3, y: number, ea: number) {
  const R = 9.6, open = (a: number) => { const d = Math.abs(((a - ea + 9.4248) % 6.2832) - 3.1416); return d < 0.34; }; const ring = (o: Vector3, a: number, r: number, h = 0) => o.set(c.x + Math.cos(a) * r, y + h, c.z + Math.sin(a) * r);
  // The floor leaves a gap where the stair comes up.
  const a0 = ea + 0.12, span = 6.2832 - 0.62; g.fix.sheet(40, 5, (u, v, o) => ring(o, a0 + u * span, 4 + v * (R - 4)), TIMBER, false); g.fix.sheet(40, 3, (u, v, o) => ring(o, a0 + u * span, 4 + v * (R - 4), -0.4), TIMBER, true); g.fix.sheet(40, 1, (u, v, o) => ring(o, a0 + u * span, R, -0.4 * v), TIMBER, true, true); g.wood.sheet(32, 2, (u, v, o) => ring(o, a0 + u * span, 3 + v * (R - 3)), '#fff', true); g.wood.sheet(32, 2, (u, v, o) => ring(o, a0 + u * span, 3 + v * (R - 3), -0.4), '#fff', false);
  const board = 3.4; for (let i = 0; i < 26; i++) { const a = a0 + (i / 25) * span; if (Math.abs(((a - board + 9.4248) % 6.2832) - 3.1416) < 0.16 || open(a)) continue; const p = new Vector3(); ring(p, a, R - 0.15); g.fix.limb(p, p.clone().add(V(0, 1.15, 0)), 0.09, 0.06, BONE, 5); if (i % 5 === 1) lamp(g, p.clone().add(V(0, 1.5, 0)), 0.2); }
  for (let s = 0; s < 2; s++) { const pts: Vector3[] = []; for (let i = 0; i <= 20; i++) { const a = s ? a0 + (board - 0.2 - a0 + 6.2832) % 6.2832 * (i / 20) : board + 0.2 + ((a0 + span - board - 0.2 + 12.566) % 6.2832) * (i / 20); pts.push(ring(new Vector3(), a, R - 0.15, 1.1)); } g.fix.tube(pts, () => 0.05, '#c9a27a', 4, false); }
  const bd = V(Math.cos(board), 0, Math.sin(board)); plank(g, 1.3, 0.16, 6, mat(c.x + bd.x * (R + 2.6), y - 0.02, c.z + bd.z * (R + 2.6), Math.atan2(bd.x, bd.z)), TIMBER); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.fix.tube([V(c.x + Math.cos(a) * 3, y - 9, c.z + Math.sin(a) * 3), V(c.x + Math.cos(a) * 6, y - 4.4, c.z + Math.sin(a) * 6), V(c.x + Math.cos(a) * 9, y - 0.4, c.z + Math.sin(a) * 9)], [0.5, 0.34, 0.25], BONE, 5, false); }
}
function station(ctx: WorldContext, g: Two) {
  buildPlatform(ctx as never, inn, 'left', { color: '#8c7460', edge: '#f0dcae', tag: 'wood' }); const x0 = -8.75, T = 1.2;
  for (let z = -5.5; z < 111; z += 0.62) g.fix.box(6.5, 0.05, 0.56, mat(-5.45, T + 0.02, z), TIMBER);
  // A roof carried on the ribs of some older kine.
  for (let i = 0; i < 9; i++) { const z = 22 + i * 9; g.fix.tube([V(x0 + 0.5, T, z), V(x0 - 0.5, 3.6, z), V(x0 + 0.6, 6, z), V(-5.2, 7.4, z), V(-2.2, 7.2, z), V(-0.9, 6.5, z)], [0.42, 0.36, 0.3, 0.24, 0.17, 0.05], BONE, 8); if (i % 2 === 0) lamp(g, V(-3.4, 5.4, z), 0.27); g.fix.limb([-3.4, 5.8, z], [-3.4, 7.3, z], 0.02, 0.02, '#4b3a36', 3); }
  const c1 = new Color('#d08a72'), c2 = new Color('#a85a55'); for (let j = 0; j < 5; j++) g.fix.sheet(64, 2, (u, v, o) => { const q = (j + v * 1.35) / 5, a = 2.72 - Math.min(1, q) * 1.86; o.set(-5.2 + Math.cos(a) * 4.7, 3.15 + Math.sin(a) * 4.5 + (v === 0 ? 0 : 0.05) + 0.16 * Math.cos(u * 50.265) * -0.6, 20 + u * 76); if (v === 0) o.y += 0.05; }, (p, _n, o) => o.copy(c1).lerp(c2, 0.5 + 0.5 * fbm2(p.x * 1.4, p.z * 1.4, 2, j)), true, true);
  for (const z of [30, 48, 66, 84]) { for (const s of [-1, 1]) g.fix.tube([V(-7.7, T, z + s * 1.1), V(-7.7, T + 0.5, z + s * 1.1), V(-8.1, T + 1.1, z + s * 1.1)], [0.09, 0.09, 0.05], BONE, 5); plank(g, 0.55, 0.08, 2.6, mat(-7.55, T + 0.5, z), TIMBER); plank(g, 0.08, 0.5, 2.6, mat(-8.0, T + 0.95, z, 0, 1, 0, 0.2), TIMBER, false); }
  // Crates of saplings the drovers never loaded.
  for (const [x, z] of [[-7.4, 6], [-6.5, 7.6], [-7.6, 9], [-7.2, 104]]) { plank(g, 1, 0.8, 1.1, mat(x, T + 0.4, z, z), TIMBER); g.fix.puff(V(x, T + 1.25, z), V(0.45, 0.45, 0.45), 18, 0.24, 'leaf', '#a9c77a', '#4c6b45', rng('crate' + z)); }
  bells(g, mat(-5.4, T, 14, 0), [74, 78, 81, 83], '#ffb59c'); ramp(g, V(-8.6, T, 46), V(-14.5, -0.55, 46), 5); ramp(g, V(-8.6, T, 100), V(-14.5, -0.55, 100), 4); plank(g, 5, 0.3, 4, mat(-5.4, T - 0.15, 113, 0)); ramp(g, V(-5.4, T, 114.6), V(-5.4, -0.55, 121), 4);
  for (const z of [-3, 108]) lampPost(g, V(-7.9, T, z), 3.4, 0);
}
/** Song house: a hearth, benches in a ring, five niches with a lamp each. */
function inside(g: Two, c: Vector3) { for (let i = 0; i < 6; i++) { const a = 2.4 + 1 + i * 0.88, p = V(c.x + Math.sin(a) * 6.6, c.y, c.z + Math.cos(a) * 6.6); plank(g, 3.2, 0.1, 0.75, mat(p.x, c.y + 0.5, p.z, a), TIMBER); for (const s of [-1, 1]) g.fix.limb([p.x + Math.cos(a) * s * 1.2, c.y, p.z - Math.sin(a) * s * 1.2], [p.x + Math.cos(a) * s * 1.2, c.y + 0.48, p.z - Math.sin(a) * s * 1.2], 0.12, 0.1, BONE, 5); } for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.fix.box(0.55, 0.42, 0.4, mat(c.x + Math.sin(a) * 1.25, c.y + 0.18, c.z + Math.cos(a) * 1.25, a), '#7a7480'); } g.wood.box(2.4, 0.5, 2.4, mat(c.x, c.y + 0.2, c.z), '#fff'); g.lamps?.push(V(c.x, c.y + 1.3, c.z)); g.fix.lit = 3; for (let i = 0; i < 7; i++) g.fix.limb([c.x + Math.sin(i * 2.4) * 0.45, c.y + 0.1, c.z + Math.cos(i * 2.4) * 0.45], [c.x + Math.sin(i * 2.4 + 1) * 0.2, c.y + 0.75, c.z + Math.cos(i * 2.4 + 1) * 0.2], 0.17, 0.02, '#ff8a3c', 5); g.fix.lit = 0; }
function rest(g: Two, c: Vector3) { for (const a of [1.7, 3.4, 5]) { const p = V(c.x + Math.sin(a) * 3.4, c.y, c.z + Math.cos(a) * 3.4); plank(g, 2.1, 0.4, 0.95, mat(p.x, c.y + 0.3, p.z, a), TIMBER); g.fix.box(2, 0.22, 0.9, mat(p.x, c.y + 0.6, p.z, a), '#b5534a'); g.fix.box(0.5, 0.2, 0.7, mat(p.x + Math.cos(a) * 0.7, c.y + 0.78, p.z - Math.sin(a) * 0.7, a), '#eadfc6'); } plank(g, 1.1, 0.08, 1.1, mat(c.x, c.y + 0.85, c.z, 0.4), TIMBER); g.fix.limb([c.x, c.y, c.z], [c.x, c.y + 0.82, c.z], 0.2, 0.14, TIMBER, 6); lamp(g, V(c.x + 0.2, c.y + 1.15, c.z), 0.18); }
/** An eye nine metres across under a stone-grey lid. */
function bigEye(group: Group, at: Vector3, hide: import('three').Material) {
  const G = new Group(); G.position.copy(at); group.add(G); const r = 9, dome = (rr: number, squash: number, tint: import('./geo').Tint, lit: number, a1 = 1, n = 26) => { const g = new Geo(); g.lit = lit; g.sheet(n, Math.round(n / 2), (u, v, o) => { const a = u * 6.2832, b = v * Math.PI * 0.5 * a1; o.set(-Math.cos(b) * rr * squash, Math.sin(b) * Math.sin(a) * rr, Math.sin(b) * Math.cos(a) * rr * 1.2); }, tint, true); return g.build(); };
  const c0 = new Color('#ffb84a'), c1 = new Color('#c4552c'), white = new Mesh(dome(r, 0.5, (p, _n, o) => { const d = Math.hypot(p.y, p.z / 1.2) / r, a = Math.atan2(p.y, p.z); o.copy(c0).lerp(c1, smooth(0.2, 0.75, d + 0.12 * fbm2(a * 6, d * 5, 3, 2))); o.multiplyScalar(d > 0.78 ? 0.35 : 1); }, 0.85, 1, 40), hide), pupil = new Mesh(dome(r * 0.4, 0.3, '#0c0810', 0), hide), spark = new Mesh(dome(r * 0.1, 0.4, '#fff4da', 4), hide); pupil.position.x = -r * 0.42; spark.position.set(-r * 0.56, r * 0.16, r * 0.14); const look = new Group(); look.add(pupil, spark); G.add(white, look);
  const lidGeo = (up: boolean) => { const g = new Geo(), a = new Color('#5a6773'), b = new Color('#39434f'); g.sheet(40, 16, (u, v, o) => { const t = (u - 0.5) * Math.PI, e = v * Math.PI * 0.5; const q = Math.cos(t); o.set(-Math.cos(e) * q * r * 0.62 - 0.35 - (v < 0.06 ? 0.7 * q : 0), Math.sin(e) * r * 1.16 * q, Math.sin(t) * r * 1.36); }, (p, _n, o) => o.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(Math.abs(p.y) * 2.4 + 1.2 * fbm2(p.z / 3, p.y / 2, 2, 5))), true, true); const m = new Mesh(g.build(), hide); m.receiveShadow = true; if (!up) m.scale.y = -1; return m; };
  const up = lidGeo(true), dn = lidGeo(false); G.add(up, dn); const brow = new Geo(); brow.tube([V(2, 3, -15), V(-3.4, 9.6, -9), V(-5.4, 11.6, 0), V(-3.4, 9.6, 9), V(2, 3, 15)], [0.8, 2, 2.5, 2, 0.8], '#53606c', 9); brow.sheet(24, 10, (u, v, o) => { const a = u * 6.2832, b = v * 1.5708; o.set(1.2 - Math.cos(b) * r * 0.28, Math.sin(b) * Math.sin(a) * r * 1.35, Math.sin(b) * Math.cos(a) * r * 1.6); }, '#3f4a56', true); const bm = new Mesh(brow.build(), hide); G.add(bm); void SphereGeometry; void Matrix4;
  const state = { open: 0, update(dt: number, p: Vector3) { const v = (up as Mesh & { k?: number }); v.k = damp(v.k ?? 0, state.open, 0.45, dt); const blink = state.open > 0.5 && Math.sin(performance.now() / 1400) > 0.997 ? 0.4 : 0, k = Math.max(0, v.k - blink); up.rotation.z = -k * 0.95; dn.rotation.z = k * 0.24; const d = p.clone().sub(G.getWorldPosition(new Vector3())); look.rotation.y = damp(look.rotation.y, clamp(Math.atan2(d.z, -d.x), -0.5, 0.5) * -1 * -1, 1.4, dt); look.rotation.z = damp(look.rotation.z, clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.4, 0.4), 1.4, dt); white.visible = look.visible = k > 0.01; } }; return state;
}
export const rails = { inn, out }; export type { RailNode };
