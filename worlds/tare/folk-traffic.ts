/** The vertical city moves: lift-cars, gondolas and cargo nets in balanced pairs, and three great hulls on their own balance arms. All paths live in the vertex shader. */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { at, merge, paint, rng } from '../../src/core';
import type { City } from './balance';
import { ball as shiny, bevel, box, C, cyl, facet, hoop, Kit, L, rod, sagRope, turned } from './shared';
import { attr, lively, quiet, stamped } from './folk-kit';
import { inn, out } from './track';

interface Line { a: Vector3; b: Vector3; sag: number }
const ball = (r: number, x = 0, y = 0, z = 0, d = 6) => (d > 6 ? shiny(r, x, y, z, d) : new SphereGeometry(r, 5, 3).translate(x, y, z)), ring = (r: number, t: number, y: number, seg = 10) => new TorusGeometry(r, t, 3, seg).rotateX(Math.PI / 2).translate(0, y, 0);
const _p = new Vector3();
const onLine = (l: Line, t: number, o = _p) => { o.copy(l.a).lerp(l.b, t); o.y -= l.sag * 4 * t * (1 - t); return o; };
/** aD: from one end to the other (own frame). aE: phase, speed, sag, swing size. */
export const RIDE_HEAD = /* glsl */ `attribute vec2 aPart; attribute vec3 aD; attribute vec4 aE; attribute vec3 aTint;
  float rideT(float x){ float k = abs(fract(x) * 2. - 1.); k = clamp(k * 1.12 - .06, 0., 1.); return k * k * (3. - 2. * k); }`;
const RIDE = /* glsl */ `{ float t = rideT(ltTime * aE.y + aE.x), t2 = rideT((ltTime + .5) * aE.y + aE.x); float way = (t2 - t) * length(aD) * .012;
  if (aPart.y > .5) vColor.rgb *= aTint; if (aPart.x > .5) vGlowF = 1.;
  float sw = sin(ltTime * .9 + aE.x * 40.) * .03 * aE.w; transformed.x += sw * transformed.y; transformed.z += (way + sw * .6) * transformed.y * step(.01, aE.z);
  transformed += aD * t; transformed.y -= aE.z * 4. * t * (1. - t); }`;

export async function buildTraffic(city: City): Promise<(dt: number, time: number) => void> {
  const { ctx, mats } = city, r = rng('tare traffic'), high = ctx.quality === 'high';
  const rail: Vector3[] = []; for (const w of [inn, out]) for (let s = 0; s <= w.length; s += 7) rail.push(w.point(s, new Vector3()));
  /** Is this point free of the train, the pans, the stacks, the beam, the bridges and the station? */
  const free = (p: Vector3, gap = 14) => {
    const R = Math.hypot(p.x, p.z), ax = Math.abs(p.x); if (R < 52) return false; if (Math.hypot(ax - L.panX, p.z) < 60 || Math.hypot(ax - L.stackX, p.z) < 60) return false;
    if (Math.abs(p.z) < 13 && ax < 270 && p.y > -28 && p.y < 150) return false; if (p.z > 36 && p.z < 74 && ax < 85 && p.y > -22 && p.y < 26) return false;
    for (const q of rail) if (p.distanceToSquared(q) < gap * gap) return false; return true;
  };
  const lineFree = (l: Line, gap = 14) => { const n = Math.ceil(l.a.distanceTo(l.b) / 9); for (let i = 0; i <= n; i++) if (!free(onLine(l, i / n), gap)) return false; return true; };

  // ---- lines: tall falls in pairs, and slack ones strung across.
  const lines: { l: Line; pair: boolean }[] = [], falls = high ? 66 : 26, slack = high ? 26 : 11;
  for (let t = 0; t < 900 && lines.length < falls; t++) {
    const a = r() * 6.283, R = 58 + 300 * Math.pow(r(), 1.25), x = Math.cos(a) * R, z = Math.sin(a) * R, top = r.range(70, 250), bot = r.range(-230, -50), l = { a: new Vector3(x, bot, z), b: new Vector3(x, top, z), sag: 0 }; if (lines.some((o) => Math.hypot(o.l.a.x - x, o.l.a.z - z) < 13)) continue; if (lineFree(l)) lines.push({ l, pair: true }); if (t % 30 === 0) await ctx.breathe();
  }
  const nf = lines.length; for (let t = 0; t < 900 && lines.length < nf + slack; t++) {
    const a = r() * 6.283, R = r.range(75, 330), l0 = new Vector3(Math.cos(a) * R, r.range(-120, 170), Math.sin(a) * R), b = r() * 6.283, len = r.range(90, 240), l: Line = { a: l0, b: l0.clone().add(new Vector3(Math.cos(b) * len, r.range(-50, 50), Math.sin(b) * len)), sag: len * r.range(0.04, 0.09) }; if (l.b.length() > 430) continue; if (lineFree(l, 18)) lines.push({ l, pair: false }); if (t % 30 === 0) await ctx.breathe();
  }
  // ---- the cars. Their hanging point is the origin; everything is below it.
  const lamp = (g: BufferGeometry) => paint(g, C.lamp);
  const lift = stamped([
    { g: [paint(turned([[0.2, -3.9], [0.9, -3.55], [1.25, -3.2], [1.3, -3.1]], 8), C.oldBrass), paint(turned([[1.3, -1.35], [1.42, -1.25], [0.95, -0.85], [0.25, -0.55], [0.12, 0]], 8), C.porcelain), paint(turned([[1.22, -3.1], [1.22, -2.55]], 8), C.porcelain), ...Array.from({ length: 8 }, (_, i) => paint(rod([Math.cos(i * 0.785) * 1.22, -2.6, Math.sin(i * 0.785) * 1.22], [Math.cos(i * 0.785) * 1.25, -1.3, Math.sin(i * 0.785) * 1.25], 0.07, 4), C.brass)), paint(cyl(0.09, 0.02, 0.7, 6, 0, -4.2, 0), C.brass)], a: 0 },
    { g: [paint(turned([[1.24, -2.95], [1.24, -2.7]], 8), '#ffffff')], a: 0, b: 1 }, { g: [lamp(turned([[1.05, -2.55], [1.05, -1.35]], 8))], a: 1 },
  ]);
  const gond = stamped([
    { g: [paint(at(turned([[0.35, -3.3], [0.85, -3.05], [1.05, -2.6]], 10), 0, 0, 0, 0, [1, 1, 1.9]), C.wood), paint(at(ring(1.06, 0.07, -2.6), 0, 0, 0, 0, [1, 1, 1.9]), C.brass), paint(rod([0, 0, 0], [0, -0.9, 0], 0.05, 4), C.oldBrass), ...[-1, 1].flatMap((s) => [paint(rod([0, -0.85, s * 0.9], [0, -2.6, s * 1.75], 0.05, 4), C.brass), paint(rod([0, -0.9, 0], [0, -0.85, s * 0.9], 0.05, 4), C.brass)]), paint(box(0.3, 0.55, 0.3, 0, -2.35, -0.6), C.teal), paint(box(0.3, 0.6, 0.3, 0.1, -2.35, 0.5), C.bone), paint(ball(0.16, 0, -1.95, -0.6, 6), C.bone), paint(ball(0.16, 0.1, -1.92, 0.5, 6), C.clay)], a: 0 },
    { g: [paint(at(turned([[1.25, -1.45], [0.9, -1.12], [0.05, -0.95]], 10), 0, 0, 0, 0, [1, 1, 1.75]), '#f4ead6')], a: 0, b: 1 }, { g: [-1, 1].map((s) => lamp(ball(0.17, 0, -1.75, s * 1.72, 6))), a: 1 },
  ]);
  const net = stamped([
    { g: [paint(rod([0, 0, 0], [0, -1, 0], 0.05, 5), C.oldBrass), ...Array.from({ length: 6 }, (_, i) => { const a = i * 1.047; return [paint(rod([0, -0.9, 0], [Math.cos(a) * 1.05, -2.4, Math.sin(a) * 1.05], 0.03, 3), C.oldBrass), paint(rod([Math.cos(a) * 1.05, -2.4, Math.sin(a) * 1.05], [Math.cos(a) * 0.4, -3.9, Math.sin(a) * 0.4], 0.03, 3), C.oldBrass)]; }).flat(), paint(ring(1.06, 0.035, -2.4, 8), C.oldBrass), paint(box(0.9, 0.7, 0.8, -0.2, -3.35, 0.1, 0.4), C.wood), paint(box(0.75, 0.6, 0.7, 0.35, -2.75, -0.2, 0.9), C.cloth), paint(cyl(0.3, 0.3, 0.7, 8, -0.4, -2.65, -0.3), C.slate)], a: 0 },
    { g: [paint(box(0.65, 0.5, 0.6, -0.05, -2.15, 0.25, 0.2), '#ffffff')], a: 0, b: 1 }, { g: [lamp(ball(0.15, 0, -1.05, 0, 6))], a: 1 },
  ]);
  type Car = { l: Line; ph: number; sp: number; sc: number; off: Vector3; yaw: number }; const cars: Car[][] = [[], [], []], ropes: Line[] = [];
  for (const { l, pair } of lines) {
    const len = l.a.distanceTo(l.b), v = r.range(2.2, 6.5), sp = v / (2 * len), kind = pair ? (r() < 0.62 ? 0 : 2) : 1, sc = r.range(1.2, 2.3);
    if (pair) { const g = r.range(1.7, 2.3) * sc, a = r() * 6.28, n = r() < 0.4 ? 2 : 1; for (const s of [0, 1]) { const off = new Vector3(Math.cos(a) * g * (s ? 1 : -1), 0, Math.sin(a) * g * (s ? 1 : -1)); ropes.push({ a: l.a.clone().add(off), b: l.b.clone().add(off).setY(l.b.y + 260), sag: 0 }); for (let i = 0; i < n; i++) cars[i ? 2 : kind].push({ l, ph: s * 0.5 + i * 0.17 + v, sp, sc, off, yaw: r() * 6.28 }); } }
    else { ropes.push(l); const n = Math.max(2, Math.round(len / 45)), yaw = Math.atan2(l.b.x - l.a.x, l.b.z - l.a.z); for (let i = 0; i < n; i++) cars[1].push({ l, ph: i / n, sp: sp * 0.8, sc: sc * 1.05, off: new Vector3(), yaw }); }
  }
  const mat = ctx.stream.share(lively('ride', { plain: true }, RIDE_HEAD, RIDE)), M = new Matrix4(), Q = new Quaternion(), Y = new Vector3(0, 1, 0), d = new Vector3(), tints = [C.porcelain, C.teal, C.rose, C.brass, C.cloth, C.slate, '#efe6d2'];
  const { Color } = await import('three'), tc = new Color();
  [lift, gond, net].forEach((g, k) => {
    const list = cars[k], im = quiet(new InstancedMesh(g, mat, Math.max(1, list.length))); im.name = 'traffic ' + k; list.forEach((c, i) => im.setMatrixAt(i, M.compose(d.copy(c.l.a).add(c.off), Q.setFromAxisAngle(Y, c.yaw), new Vector3(c.sc, c.sc, c.sc))));
    attr(im, 'aD', 3, (i, o) => { const c = list[i]; if (!c) return void o.push(0, 0, 0); d.copy(c.l.b).sub(c.l.a).applyAxisAngle(Y, -c.yaw).divideScalar(c.sc); o.push(d.x, d.y, d.z); }); attr(im, 'aE', 4, (i, o) => { const c = list[i]; if (!c) return void o.push(0, 0, 0, 0); o.push(c.ph, c.sp, c.l.sag / c.sc, c.l.sag ? 1.4 : 0.5); }); attr(im, 'aTint', 3, (_i, o) => { tc.set(r.pick(tints)); o.push(tc.r, tc.g, tc.b); }); ctx.add(im);
  });
  // ---- the ropes: one unit tube, stretched and sagged by the shader, never thinner than a hair on screen.
  { const S = 9, P: number[] = [], I: number[] = [], N: number[] = [], Cc: number[] = []; tc.set('#4a4a48'); for (let i = 0; i <= S; i++) for (let j = 0; j < 3; j++) { const a = j * 2.094; P.push(Math.cos(a), Math.sin(a), i / S); N.push(Math.cos(a), Math.sin(a), 0); Cc.push(tc.r, tc.g, tc.b); } for (let i = 0; i < S; i++) for (let j = 0; j < 3; j++) { const a = i * 3 + j, b = i * 3 + ((j + 1) % 3); I.push(a, b, b + 3, a, b + 3, a + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(Cc), 3)); g.setIndex(I);
    const rm = ctx.stream.share(lively('rope', { plain: true, double: true }, 'attribute vec3 aD; attribute vec2 aE;', `{ float z = position.z; vec3 c = aD * z; c.y -= aE.x * 4. * z * (1. - z); vec3 dir = normalize(aD), sx = normalize(cross(dir, abs(dir.y) > .9 ? vec3(1,0,0) : vec3(0,1,0))), sy = cross(sx, dir); float far = length((modelMatrix * instanceMatrix * vec4(c,1.)).xyz - cameraPosition); transformed = c + (sx * position.x + sy * position.y) * max(aE.y, far * .00045); }`));
    const im = quiet(new InstancedMesh(g, rm, ropes.length)); im.name = 'ropes'; ropes.forEach((l, i) => im.setMatrixAt(i, M.makeTranslation(l.a.x, l.a.y, l.a.z))); attr(im, 'aD', 3, (i, o) => { d.copy(ropes[i].b).sub(ropes[i].a); o.push(d.x, d.y, d.z); }); attr(im, 'aE', 2, (i, o) => { o.push(ropes[i].sag, 0.05); }); ctx.add(im); }
  await ctx.breathe();

  // ---- the hulls: a seed-shaped ship on one end of its own balance arm, its red weight on the other.
  const k = new Kit(mats), flank = (y: number, t: number) => 6.4 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.3)), 0.62) * (1 - 0.1 * y);
  const prof: [number, number][] = []; for (let i = 0; i <= 14; i++) { const t = -1 + i / 7; prof.push([flank(0, t), t * 23]); }
  const body = turned(prof, 18, 0.07); at(body, 0, 0, 0, 0, 1, Math.PI / 2); k.add(body, (p, n, o) => { const band = Math.abs(((p.z + 60) % 5.6) - 2.8) < 0.5; o.set(n.y < -0.35 ? C.teal : band ? C.bone : C.porcelain); if (p.y > 3.4) o.set(C.clay).multiplyScalar(0.95); });
  for (const t of [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]) k.add(at(hoop(flank(0, t) + 0.12, 0.17, 0, 0, 0, false, 18), 0, 0, t * 23), C.brass);
  // A long cabin under the keel, a roof garden, stern vanes, a prow lamp.
  k.add(facet(bevel(5, 3.7, 25, 0.9, 0, -6.1, 0)), C.porcelain, 'window'); k.add(bevel(6, 0.5, 27, 0.2, 0, -4.1, 0), C.brass); k.add(bevel(5.6, 0.5, 26, 0.2, 0, -8.1, 0), C.wood); k.add(turned([[0.1, -11.4], [0.7, -10.4], [1.5, -9.2], [1.9, -8.2]], 8), C.oldBrass);
  k.add(facet(bevel(3.4, 3.1, 8, 0.5, 0, 7.4, -5)), C.bone, 'window'); k.add(turned([[2.9, 8.9], [2.5, 9.6], [0.3, 11.2], [0.12, 13]], 8), C.teal); k.add(bevel(7, 0.35, 26, 0.15, 0, 5.85, 0), C.wood);
  for (const s of [-1, 1]) { for (let z = -12; z <= 12; z += 2) k.add(rod([s * 3.4, 6, z], [s * 3.4, 7.1, z], 0.05, 4), C.brass); k.add(rod([s * 3.4, 7.1, -12.5], [s * 3.4, 7.1, 12.5], 0.07, 5), C.brass); for (const [z, h] of [[3, 1.3], [6.5, 1.7], [10, 1.2]]) { k.add(rod([s * 1.7, 6, z], [s * 1.7, 6 + h, z], 0.14, 5, 0.1), C.darkWood); k.add(ball(h * 0.85, s * 1.7, 6.6 + h, z, 7), C.moss); } for (let i = 0; i < 6; i++) k.add(ball(0.32, s * (flank(0, (i - 2.5) / 4.2) + 0.5), -1.2, (i - 2.5) * 5.4, 7), C.lamp, 'lamp'); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.314, c = Math.cos(a), s = Math.sin(a), g = new BufferGeometry(), V = [[c * 1.6, s * 1.6, 18], [c * 11, s * 11, 27], [c * 9.4, s * 9.4, 31], [c * 1, s * 1, 25]]; g.setAttribute('position', new BufferAttribute(new Float32Array([...V[0], ...V[1], ...V[2], ...V[0], ...V[2], ...V[3]]), 3)); k.add(g, i % 2 ? C.rose : C.cloth, 'cloth'); k.add(rod(V[0] as [number, number, number], V[1] as [number, number, number], 0.16, 5, 0.06), C.brass); k.add(rod(V[3] as [number, number, number], V[2] as [number, number, number], 0.1, 5, 0.05), C.brass); }
  k.add(turned([[0.2, 0], [1, 0.8], [0.8, 1.8], [0.2, 2.4]], 8).rotateX(-Math.PI / 2).translate(0, 0, -22.6), C.lamp, 'lamp');
  // The arm: hull hung from the short end, weight on the long one, one line going up from the pivot.
  const top = 27, piv = new Vector3(0, top + 2, 7); k.add(rod([0, top, -9], [0, top + 3.2, 30], 0.75, 7, 0.4), C.brass); k.add(rod([0, top + 5, 7], [0, top, -9], 0.2, 5), C.oldBrass); k.add(rod([0, top + 5, 7], [0, top + 3.2, 30], 0.2, 5), C.oldBrass); k.add(rod([0, top, 7], [0, top + 6, 7], 0.5, 7), C.oldBrass); k.add(hoop(1.6, 0.3, 0, piv.y, 7, false, 16), C.brass); k.add(rod([0, top + 6, 7], [0, top + 260, 7], 0.14, 4), '#4a4a48');
  for (const s of [-1, 1]) for (const z of [-17, -9, 0]) k.add(rod([0, top + 0.2, -9], [s * 2.6, 5.4, z], 0.09, 4), C.oldBrass);
  k.add(rod([0, top + 3.2, 30], [0, top - 9, 30], 0.12, 5), C.oldBrass); k.add(turned([[0.1, -4.6], [1.6, -2.2], [2.5, 0.2], [2.2, 1.9], [0.9, 3], [0.5, 4]], 14, 0, true).translate(0, top - 12, 30), C.vermilion); k.add(hoop(2.5, 0.22, 0, top - 11.6, 30, true, 18), C.brass);
  for (const z of [-9, 8]) { k.add(sagRope(new Vector3(-2, -8, z), new Vector3(2, -8, z), 6, 0.09, 5), C.oldBrass); k.add(bevel(2.2, 1.7, 2.6, 0.2, 0, -12.4, z, 0.3), z > 0 ? C.wood : C.teal); }
  const tmp = new (await import('three')).Group(); k.finish(tmp); const hulls = (tmp.children as import('three').Mesh[]).map((x) => { const im = quiet(new InstancedMesh(x.geometry, x.material as never, 3)); im.name = 'hulls'; im.instanceMatrix.setUsage(DynamicDrawUsage); ctx.add(im); return im; });
  // Ovals that stay clear of everything; checked against the train's line below.
  const course = [{ x: 0, z: -205, a: 185, b: 105, y: 34, w: 0.021, p: 1.2 }, { x: -20, z: 235, a: 165, b: 95, y: 58, w: -0.018, p: 4.1 }, { x: 10, z: -230, a: 230, b: 110, y: -92, w: -0.015, p: 2.4 }];
  if (import.meta.env?.DEV) for (const c of course) { let m2 = 1e9; for (let i = 0; i < 120; i++) { const a = (i / 120) * 6.283; for (const q of rail) m2 = Math.min(m2, Math.hypot(c.x + Math.cos(a) * c.a - q.x, c.y - q.y, c.z + Math.sin(a) * c.b - q.z)); } if (m2 < 45) console.warn('hull course near the line', c.y, m2.toFixed(0)); }
  const pos = new Vector3(), one = new Vector3(1, 1, 1), roll = new Quaternion(), Z = new Vector3(0, 0, 1); void merge; 
  return (_dt, time) => { for (let i = 0; i < 3; i++) { const c = course[i], a = time * c.w + c.p, s = Math.sign(c.w); pos.set(c.x + Math.cos(a) * c.a, c.y + Math.sin(time * 0.17 + i * 2) * 3, c.z + Math.sin(a) * c.b); const yaw = Math.atan2(Math.sin(a) * c.a * s, -Math.cos(a) * c.b * s); Q.setFromAxisAngle(Y, yaw).multiply(roll.setFromAxisAngle(Z, Math.sin(time * 0.31 + i) * 0.02 + 0.03 * s)); M.compose(pos, Q, one); for (const h of hulls) h.setMatrixAt(i, M); } for (const h of hulls) h.instanceMatrix.needsUpdate = true; };
}
