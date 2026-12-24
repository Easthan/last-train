/** Lantern crabs: shy, houseproud, and each with its own idea of what a shell should be. All of one company are a single mesh; the vertex shader walks them. */
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, LatheGeometry, Mesh, MeshDepthMaterial, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, Vector4, type Material } from 'three';
import { at, clamp, damp, merge, midi, noise3, paint, painted, rng, type Rng } from '../../src/core';
import { drown } from './glass';
import { floor, trackAt } from './layout';
import type { Kit } from './parts';
import { skinNow } from './skin';

/** Fewer sides on a phone. */
let LOD = 0.8; const q = (n: number) => Math.max(4, Math.round(n * LOD));
const col = (hex: string, wear = 0.12, seed = 1) => { const c = new Color(hex); return (p: Vector3, n: Vector3, o: Color) => { o.copy(c).multiplyScalar(1 + wear * 2 * noise3(p.x * 9, p.y * 9, p.z * 9, seed) - 0.18 * Math.max(0, -n.y)); }; };
const lathe = (pts: [number, number][], seg = 14) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), q(seg));
const tube = (pts: [number, number, number][], r: number, seg = 8, rad = 5) => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), q(seg), r, q(rad));
type Shell = { solid: BufferGeometry[]; lamp: BufferGeometry[] };
const BRASS = '#b98d48', DARK = '#6d5330';
const SHELLS: ((r: Rng) => Shell)[] = [
  // A stern lantern: eight-sided, tall, with a crown of little balusters.
  () => ({ solid: [paint(lathe([[0, 0], [0.24, 0], [0.31, 0.05], [0.29, 0.11], [0.21, 0.14]], 8), col(BRASS)), paint(lathe([[0.31, 0.5], [0.33, 0.53], [0.26, 0.6], [0.17, 0.68], [0.1, 0.72], [0.11, 0.77], [0.05, 0.82], [0, 0.88]], 8), col(BRASS, 0.2)), ...Array.from({ length: 8 }, (_, i) => paint(at(new CylinderGeometry(0.014, 0.018, 0.4, 4), Math.cos((i / 8) * 6.283) * 0.255, 0.31, Math.sin((i / 8) * 6.283) * 0.255), col(DARK))), paint(at(new TorusGeometry(0.07, 0.014, q(5), q(10)), 0, 0.93, 0), col(BRASS))], lamp: [lathe([[0.15, 0.13], [0.2, 0.2], [0.21, 0.4], [0.17, 0.5]], 8)] }),
  // A teapot from the packet's saloon. The candle shows under its lid.
  () => ({ solid: [paint(lathe([[0, 0], [0.18, 0], [0.2, 0.03], [0.3, 0.14], [0.34, 0.27], [0.29, 0.4], [0.17, 0.48]]), (p, _n, o) => { o.set(Math.abs(p.y - 0.27) < 0.05 ? '#3f6f7a' : '#e9e0cd').multiplyScalar(0.92 + 0.12 * noise3(p.x * 8, p.y * 8, p.z * 8, 3)); }), paint(at(lathe([[0.2, 0], [0.19, 0.03], [0.1, 0.09], [0.03, 0.11], [0.05, 0.15], [0, 0.19]]), 0.02, 0.53, 0, 0, 1, 0, -0.16), col('#dfd4be')), paint(tube([[0.28, 0.18, 0], [0.42, 0.24, 0], [0.47, 0.38, 0], [0.56, 0.47, 0]], 0.05, 8, 6), col('#e2d8c4')), paint(tube([[-0.28, 0.38, 0], [-0.46, 0.42, 0], [-0.5, 0.25, 0], [-0.3, 0.13, 0]], 0.03, 9, 5), col('#3f6f7a'))], lamp: [lathe([[0.165, 0.47], [0.175, 0.505], [0.165, 0.55]]), at(new SphereGeometry(0.045, q(6), q(5)), 0.575, 0.49, 0)] }),
  // A ship's bell, a bit too big, worn at a tilt.
  () => ({ solid: [paint(at(lathe([[0.4, 0], [0.41, 0.04], [0.33, 0.12], [0.27, 0.3], [0.25, 0.46], [0.19, 0.56], [0.08, 0.6], [0, 0.61]], 18), 0, 0.03, 0, 0, 1, 0.1, 0.14), (p, _n, o) => { o.set(BRASS).multiplyScalar(0.8 + 0.5 * Math.max(0, noise3(p.x * 7, p.y * 7, p.z * 7, 5))); if (Math.abs(p.y - 0.17) < 0.02 || Math.abs(p.y - 0.5) < 0.015) o.multiplyScalar(0.55); }), paint(at(new TorusGeometry(0.08, 0.026, q(6), q(10)), -0.09, 0.7, 0.05), col(DARK))], lamp: [at(new SphereGeometry(0.075, q(8), q(6)), 0, 0.1, -0.44), at(new CylinderGeometry(0.01, 0.01, 0.16, 4), 0, 0.2, -0.44)] }),
  // The head of a figurehead, fast asleep, with a star in her hair. The crab looks out from under her chin.
  () => { const hair = col('#7c4a30', 0.3), line = col('#4a3222'), up = (g: BufferGeometry) => at(g, 0, 0.12, 0.04, 0, 1.12); return { solid: [
    paint(at(new SphereGeometry(0.27, q(24), q(20)), 0, 0.33, 0, 0, [0.88, 1.16, 1]), (p, _n, o) => { o.set('#d9c09a'); if (p.z < -0.1) { const c = Math.hypot(Math.abs(p.x) - 0.13, (p.y - 0.25) * 1.2); o.lerp(new Color('#cf8268'), 0.45 * clamp(1 - c / 0.08)); } o.multiplyScalar(0.88 + 0.16 * noise3(p.x * 5, p.y * 22, p.z * 5, 8)); }),
    paint(limb([[0, 0.39, -0.255, 0.012], [0, 0.32, -0.285, 0.022], [0, 0.27, -0.295, 0.032], [0, 0.245, -0.265, 0.012]]), col('#d2b68e')), paint(tube([[-0.05, 0.178, -0.232], [-0.02, 0.17, -0.247], [0, 0.174, -0.25], [0.02, 0.17, -0.247], [0.05, 0.178, -0.232]], 0.012, 8, 5), col('#a8503f')),
    ...[-1, 1].flatMap((s) => [paint(tube([[0.05 * s, 0.335, -0.258], [0.085 * s, 0.318, -0.252], [0.12 * s, 0.318, -0.238], [0.155 * s, 0.338, -0.215]], 0.0075, 8, 4), line), paint(tube([[0.04 * s, 0.4, -0.258], [0.1 * s, 0.43, -0.238], [0.16 * s, 0.405, -0.205]], 0.0085, 8, 4), line), paint(tube([[0.01 * s, 0.62, -0.13], [0.15 * s, 0.56, -0.16], [0.24 * s, 0.4, -0.06], [0.25 * s, 0.22, 0.02], [0.3 * s, 0.1, 0.02], [0.27 * s, 0.02, -0.03]], 0.06, 14, 7), hair)]),
    paint(at(new SphereGeometry(0.265, q(14), q(11)), 0, 0.4, 0.09, 0, [1, 1.05, 0.95]), hair), paint(at(new SphereGeometry(0.11, q(10), q(8)), 0, 0.69, 0.12), hair), paint(at(lathe([[0.2, 0], [0.13, 0.06], [0.12, 0.14]], 10), 0, -0.05, 0.02), col('#cdb189'))].map(up), lamp: Array.from({ length: 5 }, (_, i) => up(at(new CylinderGeometry(0, 0.032, 0.12, 4), Math.sin((i / 5) * 6.283) * 0.055, 0.585 + Math.cos((i / 5) * 6.283) * 0.055, -0.2, 0, 1, 0, -(i / 5) * 6.283))) }; },
  // A capstan with a candle stuck on top, for company.
  () => ({ solid: [paint(lathe([[0, 0], [0.33, 0], [0.33, 0.06], [0.22, 0.11], [0.17, 0.27], [0.2, 0.4], [0.31, 0.44], [0.32, 0.57], [0.22, 0.62], [0, 0.63]]), (p, _n, o) => { o.set('#7a5c44').multiplyScalar(0.85 + 0.3 * noise3(p.x * 4, p.y * 20, p.z * 4, 4)); if (p.y > 0.42 && p.y < 0.6 && Math.cos(Math.atan2(p.z, p.x) * 6) > 0.6) o.set('#2f241c'); }), ...Array.from({ length: 6 }, (_, i) => paint(at(new CylinderGeometry(0.03, 0.045, 0.34, 4), Math.cos((i / 6) * 6.283) * 0.2, 0.25, Math.sin((i / 6) * 6.283) * 0.2, -(i / 6) * 6.283), col('#8f6f52', 0.2))), paint(at(new TorusGeometry(0.21, 0.035, q(5), q(12)), 0, 0.2, 0, 0, 1, Math.PI / 2), col('#b9a27a', 0.3)), paint(at(new CylinderGeometry(0.045, 0.06, 0.16, 7), 0.03, 0.7, 0), col('#efe6cf'))], lamp: [at(new SphereGeometry(0.05, q(6), q(6)), 0.03, 0.84, 0, 0, [0.8, 1.7, 0.8])] }),
];
/** Tag every vertex: crab, part (0 body 1 leg 2 claw 3 eye 4 shell 5 lamp), a phase or a side, and how far out along the limb. */
const tag = (g: BufferGeometry, crab: number, part: number, ph: number, w: (p: Vector3) => number) => { const h = g.index ? g.toNonIndexed() : g, P = h.getAttribute('position'), a = new Float32Array(P.count * 4), p = new Vector3(); for (let i = 0; i < P.count; i++) a.set([crab, part, ph, w(p.fromBufferAttribute(P, i))], i * 4); if (!h.getAttribute('normal')) h.computeVertexNormals(); if (!h.getAttribute('color')) paint(h, '#ffffff'); h.deleteAttribute('uv'); h.setAttribute('aC', new BufferAttribute(a, 4)); if (h !== g) g.dispose(); return h; };
function limb(pts: [number, number, number, number][]): BufferGeometry { const P: number[] = [], I: number[] = [], n = LOD < 0.6 ? 3 : 5; for (const [x, y, z, r] of pts) for (let j = 0; j < n; j++) { const a = (j / n) * 6.283; P.push(x + Math.sin(a) * r * 0.45, y + Math.cos(a) * r, z + Math.sin(a) * r); } for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n); I.push(a, a + n, b, b, a + n, b + n); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
function crabGeo(i: number, kind: number, r: Rng): BufferGeometry[] {
  const hue = r.pick(['#a5583a', '#8a6a52', '#4f7f78', '#b98a5a', '#7a4c4a']), out: BufferGeometry[] = [], C = new Color(hue), pale = new Color('#e8d6b8');
  const hide = (p: Vector3, n: Vector3, o: Color) => { o.copy(C).lerp(pale, clamp(-n.y * 0.8 + 0.1 + 0.5 * noise3(p.x * 11, p.y * 11, p.z * 11, i))); };
  out.push(tag(paint(at(new SphereGeometry(1, q(14), q(9)), 0, 0.27, 0, 0, [0.37, 0.15, 0.3]), hide), i, 0, 0, () => 0));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) { const z = (k - 1.2) * 0.15, zz = (k - 1.2) * 0.27; out.push(tag(paint(limb([[s * 0.24, 0.26, z, 0.05], [s * 0.42, 0.4, zz * 0.8, 0.05], [s * 0.52, 0.39, zz * 0.95, 0.042], [s * 0.63, 0.17, zz * 1.1, 0.03], [s * 0.68, 0, zz * 1.2, 0.006]]), hide), i, 1, k * 2.2 + (s > 0 ? 3.14 : 0), (p) => clamp((Math.abs(p.x) - 0.28) / 0.38))); }
    out.push(tag(paint(limb([[s * 0.24, 0.27, -0.2, 0.05], [s * 0.38, 0.3, -0.34, 0.055], [s * 0.3, 0.25, -0.46, 0.045]]), hide), i, 2, s, (p) => clamp((-p.z - 0.2) / 0.3)));
    const big = s > 0 ? 1.25 : 0.95; out.push(tag(paint(at(new SphereGeometry(0.1, q(8), q(7)), s * 0.25, 0.25, -0.53, s * 0.3, [0.75 * big, 0.95 * big, 1.25 * big]), hide), i, 2, s, () => 0.9), tag(paint(limb([[s * 0.24, 0.31, -0.6, 0.045 * big], [s * 0.21, 0.32, -0.7, 0.035 * big], [s * 0.16, 0.27, -0.77, 0.006]]), pale), i, 2, s, () => 1), tag(paint(limb([[s * 0.24, 0.2, -0.6, 0.04 * big], [s * 0.2, 0.2, -0.69, 0.03 * big], [s * 0.16, 0.24, -0.76, 0.006]]), pale), i, 2, s, () => 1));
    out.push(tag(paint(limb([[s * 0.09, 0.32, -0.24, 0.02], [s * 0.11, 0.46, -0.3, 0.018], [s * 0.115, 0.52, -0.31, 0.012]]), hide), i, 3, s, (p) => clamp((p.y - 0.3) / 0.2)), tag(paint(at(new SphereGeometry(0.045, q(8), q(7)), s * 0.115, 0.55, -0.32), (p, _n, o) => { o.set(p.z < -0.35 && p.y > 0.565 ? '#ffffff' : '#0c0f12'); }), i, 3, s, () => 1));
  }
  const sh = SHELLS[kind](r), all = merge(sh.solid); out.push(tag(at(all, 0, 0.33, 0.05), i, 4, 0, () => 0)); for (const l of sh.lamp) out.push(tag(paint(at(l, 0, 0.33, 0.05), '#ffd08a'), i, 5, 0, () => 0));
  return out;
}
function join(list: BufferGeometry[]) { const n = list.reduce((s, g) => s + g.getAttribute('position').count, 0), g = new BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['color', 3], ['aC', 4]] as const) { const a = new Float32Array(n * w); let o = 0; for (const h of list) { a.set(h.getAttribute(k).array as Float32Array, o); o += h.getAttribute(k).count * w; } g.setAttribute(k, new BufferAttribute(a, w)); } list.forEach((h) => h.dispose()); return g; }

/** cA place and heading; cB up.x up.z size stride; cC tuck (below 0: a wave of the claw) phase lamp look. */
const rig = (n: number) => /* glsl */ `attribute vec4 aC; uniform vec4 cA[${n}], cB[${n}], cC[${n}]; varying float vLamp;
mat3 crabB(int i){ vec3 U = vec3(cB[i].x, sqrt(max(.1, 1. - dot(cB[i].xy, cB[i].xy))), cB[i].y); float y = cA[i].w; vec3 F = vec3(sin(y), 0., cos(y)); vec3 R = normalize(cross(U, F)); return mat3(R, U, cross(R, U)); }
mat3 crabL(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
vec3 crabP(vec3 p){ int i = int(aC.x + .5); vec4 B = cB[i], C = cC[i]; float t = max(C.x, 0.), hi = max(-C.x, 0.), k = aC.y, w = aC.w; vLamp = k > 4.5 ? C.z : 0.;
  if (k < .5) { p.y = mix(p.y, p.y * .5, t); }
  else if (k < 1.5) { float a = C.y + aC.z; p.x += sin(a) * .13 * w * B.w; p.y += max(0., cos(a)) * .15 * w * B.w; p = mix(p, vec3(p.x * .5, p.y * .35 + .02, p.z * .55), t); }
  else if (k < 2.5) { p.y += hi * w * (.34 + (aC.z > 0. ? .1 * sin(C.y * 2.) : -.1)); p.z += hi * w * .18; p.x += hi * w * aC.z * .16; p = mix(p, vec3(p.x * .75, p.y * .5, p.z * .52), t); }
  else if (k < 3.5) { p.y += hi * w * .08; p = mix(p, vec3(p.x, .2 + (p.y - .3) * .15, p.z * .8), smoothstep(.25, .95, t)); }
  else { p.y -= .24 * t; p.y += .02 * sin(C.y * 2.) * B.w; p = crabL(C.w) * p; }
  return cA[i].xyz + crabB(i) * p * B.z; }`;
interface Crab { home: Vector3; p: Vector3; go: Vector3; yaw: number; size: number; phase: number; stride: number; tuck: number; fear: number; near: number; rest: number; look: number; bold: number; kind: number; lamp: number; up: Vector3; gy: number; n: number; wave: number }

export async function buildCrabs(k: Kit) {
  LOD = k.ctx.quality === 'high' ? 0.78 : 0.52;
  const { ctx, state: st } = k, P = ctx.player.position, V = new Vector3(), D = new Vector3(), r = rng('crabs'), companies: { mesh: Mesh; list: Crab[]; under: boolean; A: Vector4[]; B: Vector4[]; C: Vector4[] }[] = [];
  const ground = (u: boolean, x: number, z: number) => (u ? floor(x, z) : skinNow(st, x, z));
  const make = async (homes: [number, number][], under: boolean) => {
    const list: Crab[] = [], geos: BufferGeometry[] = [], n = homes.length;
    for (let i = 0; i < n; i++) { const [x, z] = homes[i], kind = (i + (under ? 3 : 0)) % 5, h = new Vector3(x, ground(under, x, z), z); geos.push(...crabGeo(i, kind, r)); list.push({ home: h, p: h.clone(), go: h.clone(), yaw: r() * 6.28, size: (under ? 1.05 : 0.8) + 0.9 * Math.pow(r(), 1.4), phase: r() * 6, stride: 0, tuck: 0, fear: 0, near: 0, rest: r() * 6, look: 0, bold: kind === 1 ? 1 : r() * 0.6, kind, lamp: 1, up: new Vector3(0, 1, 0), gy: h.y, n: i, wave: 0 }); await ctx.breathe(); }
    const A = list.map(() => new Vector4()), B = list.map(() => new Vector4()), C = list.map(() => new Vector4()), m = under ? drown(painted(), k.mats.u) : painted(), was = (m as unknown as { _ltFn?(s: unknown, r: unknown): void })._ltFn, code = rig(n);
    const bend = (s: { uniforms: Record<string, unknown>; vertexShader: string }) => { Object.assign(s.uniforms, { cA: { value: A }, cB: { value: B }, cC: { value: C } }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${code}`).replace('#include <begin_vertex>', 'vec3 transformed = crabP(position);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal; { int i = int(aC.x + .5); vec3 n = normal; if (aC.y > 3.5) n = crabL(cC[i].w) * n; objectNormal = crabB(i) * n; }'); };
    m.onBeforeCompile = (s, rr) => { was?.(s, rr); bend(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;').replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1., .74, .42) * vLamp;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'bc-crab' + n;
    const dm = new MeshDepthMaterial(); (dm as Material).onBeforeCompile = (s) => bend(s); dm.customProgramCacheKey = () => 'bc-crab-d' + n;
    const mesh = new Mesh(join(geos), m); mesh.customDepthMaterial = dm; mesh.frustumCulled = false; mesh.castShadow = !under && ctx.quality === 'high'; mesh.receiveShadow = true; ctx.add(mesh); companies.push({ mesh, list, under, A, B, C }); await ctx.breathe();
  };
  const top: [number, number][] = [[-17, -34], [22, -30], [-28, -46], [13, -62], [26, 14], [-56, -66], [-104, -72], [-134, -8], [-132, 54], [-62, 128], [-22, 126], [184, -78], [-32, -286], [40, 262]], low: [number, number][] = [[-66, -106], [-48, -92], [-84, -150], [-58, -196], [-42, -246], [-92, -300], [-30, -345], [-182, -168]];
  await make(ctx.quality === 'high' ? top : top.slice(0, 11), false); await make(ctx.quality === 'high' ? low : low.slice(0, 6), true);
  const ting = (c: Crab, d: number) => { const g = 0.05 * clamp(1 - d / 14), n = [74, 81, 69, 77, 62][c.kind]; ctx.audio.fm(midi(n), { dur: c.kind === 2 ? 2.4 : 0.35, ratio: c.kind === 2 ? 2.76 : 3.4, index: c.kind === 4 ? 3 : 1.4, gain: g, reverb: 0.3, to: ctx.audio.sfx }); };
  const pick = (c: Crab, under: boolean) => { for (let go = 0; go < 5; go++) { const a = r() * 6.283, d = 2 + 9 * r(), x = c.home.x + Math.cos(a) * d, z = c.home.z + Math.sin(a) * d; if (!under && trackAt(x, z).d < 7) continue; D.set(x - c.p.x, 0, z - c.p.z); const l = D.length(); if (l < 0.5) continue; D.divideScalar(l); V.copy(c.p); V.y += 0.6 * c.size; if (ctx.physics.raycast(V, D, l + 1)) continue; c.go.set(x, 0, z); return; } c.go.copy(c.p); };
  let frame = 0;
  return { count: top.length + low.length, update(dt: number, t: number) {
    const cam = ctx.camera.position, aboard = ctx.player.aboard, sp = Math.hypot(ctx.player.velocity.x, ctx.player.velocity.z); frame++;
    for (const co of companies) {
      let seen = false; for (const c of co.list) if (c.p.distanceToSquared(cam) < 120 * 120) { seen = true; break; } co.mesh.visible = seen; if (!seen) continue;
      co.list.forEach((c, i) => {
        const dx = P.x - c.p.x, dz = P.z - c.p.z, d = Math.hypot(dx, dz), level = Math.abs(P.y - c.p.y) < 5 && !aboard, reach = 4 + (sp > 6 ? 3 : 0) - c.bold * 0.8;
        if (level && d < reach) { if (c.near === 0 && c.tuck < 0.3) { c.fear = 1; ting(c, d); } c.near += dt; if (sp > 6.5) c.near = Math.min(c.near, 1.5); } else c.near = Math.max(0, c.near - dt * 0.8);
        // Tuck in at once; after a while one eye; then, if you are gentle, the lamp comes round to look at you.
        let want = 0; if (level && d < reach) want = c.near < 3.2 ? 1 : c.near < 5.4 ? 0.5 : 0; else if (c.near > 2.4) want = 0.35; else c.fear = 0;
        c.tuck = damp(c.tuck, want, want > c.tuck ? 13 : 2.2, dt); const watching = level && d < 13 && c.tuck < 0.8;
        if (watching) { if (d < reach && c.near > 6 && c.wave <= 0 && c.near < 6.2) c.wave = 2.4; } c.wave -= dt;
        c.rest -= dt; const follow = c.bold > 0.9 && watching && c.near < 0.1 && d > 5.5; let gx = c.go.x - c.p.x, gz = c.go.z - c.p.z, gl = Math.hypot(gx, gz);
        if (follow) { gx = dx; gz = dz; gl = d - 5; } else if (gl < 0.4) { if (c.rest < 0) { pick(c, co.under); c.rest = 3 + r() * 9; } }
        const move = gl > 0.4 && c.tuck < 0.25 && c.wave <= 0 && (follow || c.rest < 7); const v = move ? (0.55 + 0.5 * c.bold) * Math.sqrt(c.size) * (0.6 + 0.4 * Math.sin(t * 1.3 + i)) : 0; c.stride = damp(c.stride, move ? 1 : 0, 6, dt);
        const gn = Math.hypot(gx, gz) || 1; if (v) { c.p.x += (gx / gn) * v * dt; c.p.z += (gz / gn) * v * dt; }
        // They go sideways, as they should: the side leads, the face looks off to the left.
        const goalYaw = watching && !move ? Math.atan2(-dx, -dz) : move ? Math.atan2(-gx, -gz) + Math.PI / 2 : c.yaw; let e = goalYaw - c.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); c.yaw += e * (1 - Math.exp(-2.6 * dt)) * (1 - c.tuck);
        c.phase += dt * (v / c.size) * 9 + dt * (c.wave > 0 ? 5 : 0); if (move && Math.abs(e) > 0.05) c.phase += dt * 3;
        if ((frame + i) % 3 === 0 || dt > 0.03) { const g0 = ground(co.under, c.p.x, c.p.z), q = 0.5 * c.size, gx1 = ground(co.under, c.p.x + q, c.p.z), gz1 = ground(co.under, c.p.x, c.p.z + q); c.gy = g0; V.set(-(gx1 - g0) / q, 1, -(gz1 - g0) / q).normalize(); c.up.lerp(V, 0.3).normalize(); } c.p.y = damp(c.p.y, c.gy, 14, dt);
        let la = watching ? Math.atan2(-dx, -dz) - c.yaw : Math.sin(t * 0.21 + i * 2) * 0.5; la = Math.atan2(Math.sin(la), Math.cos(la)); c.look = damp(c.look, la, 2.4, dt);
        c.lamp = damp(c.lamp, (0.35 + 3.2 * st.dusk + (co.under ? 3 : 0) + (watching ? 0.9 : 0)) * (1 - 0.75 * c.tuck) * (0.92 + 0.08 * Math.sin(t * 7.3 + i * 5)), 3, dt);
        co.A[i].set(c.p.x, c.p.y, c.p.z, c.yaw); co.B[i].set(c.up.x, c.up.z, c.size, c.stride); co.C[i].set(c.wave > 0 ? -Math.min(1, c.wave * 2, (2.4 - c.wave) * 3) : c.tuck, c.phase, c.lamp, c.look);
      });
    }
  }, companies };
}
