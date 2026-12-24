/** The giant kelp: braided stems in two rows that lean together overhead, and the light that falls between them. */
import { AdditiveBlending, BufferGeometry, Color, CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { clamp, lerp, noise2, rng, smooth, type V3 } from '../../../src/core';
import type { Kit } from '../kit';
import { height, nearTrack, slopeAt } from '../layout';
import { wet } from '../sea';
import { Build, wetK } from './nave-kit';

/** The nave runs north from the chapel's great door. */
export const AVENUE = { x: -176, z0: -128, z1: -296, half: 11.5 };
const COLD = new Color('#3f6b2c'), GOLD = new Color('#c9a83a'), LIME = new Color('#8fa83a'), STEM = new Color('#7a6a2c');

/** One kelp, H metres tall. `arch` bends it over to local +X, `far` keeps only its silhouette. */
function kelp(H: number, arch: number, far: boolean, seed: number, low: boolean): BufferGeometry {
  const b = new Build(), R = rng(seed), stem = (t: number): V3 => { const lean = arch * Math.pow(t, 2.6); return [lean + Math.sin(t * 7 + seed) * 0.9 * t, H * (t - 0.16 * (arch / 16) * Math.pow(t, 5)), Math.cos(t * 5.5 + seed * 2) * 0.9 * t]; };
  const tint = (t: number, k: number) => (_p: Vector3, _n: Vector3, c: Color) => { c.copy(COLD).lerp(LIME, smooth(0.05, 0.6, t)).lerp(GOLD, smooth(0.45, 1, t) * 0.8 + k * 0.2); };
  const seg = far ? (low ? 6 : 9) : 24, rad = (t: number) => lerp(0.5, 0.13, Math.pow(t, 0.6)) * (1 + 1.3 * Math.exp(-t * 34));
  if (far) b.tube(Array.from({ length: seg + 1 }, (_, i) => stem(i / seg)), (t) => rad(t) * 1.1, 4, STEM.getHex());
  else for (let k = 0; k < 3; k++) { const pts: V3[] = []; for (let i = 0; i <= seg; i++) { const t = i / seg, p = stem(t), a = t * H * 0.3 + (k / 3) * Math.PI * 2, q = rad(t) * 0.62; pts.push([p[0] + Math.cos(a) * q, p[1], p[2] + Math.sin(a) * q]); } b.tube(pts, (t) => rad(t) * 0.64, 4, (_p, _n, c) => { c.copy(STEM).offsetHSL(k * 0.012, 0, -0.05 + k * 0.05); }); }
  // Holdfast: a fist of roots.
  if (!far) for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28 + R() * 0.5, l = R.range(1.4, 2.6); b.tube([[Math.cos(a) * 0.3, 1.3, Math.sin(a) * 0.3], [Math.cos(a) * l * 0.55, 0.65, Math.sin(a) * l * 0.55], [Math.cos(a + 0.3) * l, -0.5, Math.sin(a + 0.3) * l]], (t) => 0.3 * (1 - t * 0.7), 4, '#6b5a34'); }
  // Blades: long, ruffled, each on a float.
  const n = far ? (low ? 24 : 46) : low ? 46 : 70; const v = new Vector3();
  for (let i = 0; i < n; i++) {
    const t = 0.07 + 0.93 * Math.pow((i + R() * 0.8) / n, 0.86), o = stem(t), a = i * 2.4 + R() * 0.6, crown = smooth(0.62, 1, t), L = (far ? 1.15 : 1) * lerp(6.5, 13.5, crown) * R.range(0.75, 1.2) * (t < 0.2 ? 0.7 : 1), W = (far ? 2.1 : 1) * lerp(1.1, 1.75, crown) * R.range(0.8, 1.2), ph = R() * 6.28, droop = lerp(0.25, 1.15, crown) * R.range(0.7, 1.2), rise = R.range(0.2, 0.75), tw = R.range(-1.1, 1.1); let ax = Math.cos(a), az = Math.sin(a); if (arch) { ax += 0.5 * crown; const l = Math.hypot(ax, az); ax /= l; az /= l; }
    const q = rad(t) * 0.7, bx = o[0] + ax * (q + 0.5), bz = o[2] + az * (q + 0.5), by = o[1] + 0.25, spine = (s: number): V3 => { const d = L * (s - 0.16 * s * s * droop); return [bx + ax * d + Math.sin(s * 3 + ph) * 0.6 * s, by + L * (rise * s - droop * s * s * 0.95), bz + az * d + Math.cos(s * 2.6 + ph) * 0.6 * s]; };
    const col = tint(t, R()); const nv = far ? (low ? 2 : 3) : low ? 4 : t > 0.55 ? 5 : 7, nu = far ? 1 : 2, i0 = b.T.length;
    b.grid(nu, nv, (u, s) => { const p = spine(s), k = (u - 0.5) * 2, w = W * 0.5 * Math.pow(Math.sin(Math.PI * clamp(0.06 + s * 0.94)), 0.55) * (1 - s * 0.35), an = tw * s + 0.35 * Math.sin(ph + s * 4), fr = far ? 0 : Math.abs(k) * 0.34 * Math.sin(s * 21 + ph + k * 1.6) * W; return [p[0] - az * k * w * Math.cos(an), p[1] + k * w * Math.sin(an) + fr, p[2] + ax * k * w * Math.cos(an)]; }, col, 0, { su: 2, sv: 1, dir: [0, 1, 0] });
    for (let k = i0; k < b.T.length; k += 3) { b.T[k] -= 1; b.T[k + 2] = 1 + ph; }
    if (!far && (i % 2 === 0 || (!low && t < 0.45))) { const g = Math.min(1, W) * 0.42; b.push(o[0] + ax * (q + 0.15), o[1] + 0.12, o[2] + az * (q + 0.15), Math.atan2(ax, az), 1, 1.1, 0); b.lathe(0, 0, 0, [[0.03, 0], [g * 0.56, g * 0.6], [g * 0.5, g * 1.6], [0.04, g * 2.4]], 5, '#e2b64a'); b.pop(); for (let k = b.T.length - 6 * 4 * 3; k < b.T.length; k += 3) b.T[k + 2] = -1; }
  } void v; return b.geo();
}
/** Sways as one long line; blades flutter; sunlight comes through them. */
const kelpMaterial = () => wetK(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
  vertex: `float hh = max(transformed.y, 0.0); float ph = vtBase.x * 0.11 + vtBase.z * 0.15; float still = 1.0 - 0.85 * vtDry(vtBase + vec3(0., 3., 0.)); float amp = min(hh * 0.0011 * hh, 5.5) * still; transformed.xz += vec2(sin(vtTime * 0.42 + ph + hh * 0.035), 0.7 * cos(vtTime * 0.33 + ph * 1.3 + hh * 0.03)) * amp; if (tk.z > .5) { float f = tk.y * tk.y * still; vec3 cur = vec3(.62, .55, .78) * (4.6 + 1.6 * sin(vtTime * .21 + ph)) * f; transformed += (transpose(mat3(vtM)) * cur) / dot(vtM[1].xyz, vtM[1].xyz); transformed.y += f * 1.3 * sin(vtTime * 0.8 + tk.z * 3. + tk.y * 3.5); transformed.x += f * .9 * cos(vtTime * 0.63 + tk.z * 5. + tk.y * 3.); }`,
  fragment: `vec3 vd = normalize(vtP - cameraPosition); float toSun = max(dot(vd, ltSunDir), 0.); float blade = step(.5, vTk.z); float rib = exp(-abs(vTk.x) * 9.); float wr = sin(vTk.y * 60. + abs(vTk.x) * 5.) * .5 + .5; vec3 thru = diffuseColor.rgb * vec3(1.5, 1.35, .7); gl_FragColor.rgb *= mix(1., .78 + .22 * wr + .35 * rib, blade); gl_FragColor.rgb += blade * thru * (.16 + 1.5 * pow(toSun, 3.)) * (.55 + .45 * wr) * (1. - .45 * rib) * smoothstep(60., 190., vtP.y); gl_FragColor.rgb += step(vTk.z, -.5) * diffuseColor.rgb * vec3(1.3, 1.1, .6) * (.55 + .9 * pow(toSun, 2.));`,
}, false, false, 'kelp');

interface Stand { x: number; z: number; H: number; ry: number; arch: boolean }
export async function buildKelp(k: Kit, clear: (x: number, z: number) => number) {
  const { ctx } = k, high = ctx.quality === 'high', R = rng('nave-kelp'), mat = ctx.stream.share(kelpMaterial()), share = ctx.stream.share.bind(ctx.stream), HA = 62, HF = 78;
  const G: Record<string, BufferGeometry> = {}; for (const [n, f] of [['archNear', () => kelp(HA, 15, false, 3, !high)], ['archFar', () => kelp(HA, 15, true, 3, !high)], ['freeNear', () => kelp(HF, 3, false, 7, !high)], ['freeFar', () => kelp(HF, 3, true, 7, !high)]] as const) { G[n] = share(f()); await ctx.breathe(); }
  const stands: Stand[] = [], ok = (x: number, z: number, d: number) => stands.every((s) => Math.hypot(s.x - x, s.z - z) > d), add = (x: number, z: number, H: number, ry: number, arch: boolean) => { const y = height(x, z); if (y + H > 318) H = 318 - y; if (slopeAt(x, z) > 1 || nearTrack([x, y + 40, z], 26) || nearTrack([x, y + 75, z], 26)) return; stands.push({ x, z, H, ry, arch }); };
  // The nave: pairs that meet overhead; then the aisles behind them, taller, leaning less.
  const A = AVENUE, pitch = high ? 11.2 : 15; for (let z = A.z0; z >= A.z1; z -= pitch) for (const s of [-1, 1]) { add(A.x + s * (A.half + R.range(-0.7, 0.7)), z + R.range(-1, 1), R.range(56, 66), (s > 0 ? Math.PI : 0) + R.range(-0.14, 0.14), true); if (high || R() < 0.55) add(A.x + s * (A.half + 14 + R.range(-1.5, 1.5)), z + pitch / 2 + R.range(-2, 2), R.range(70, 88), (s > 0 ? Math.PI : 0) + R.range(-0.4, 0.4), true); }
  // Thickets: clumped by noise, with clearings.
  const want = Math.round(150 * lerp(0.5, 1, ctx.density)); let n = 0; for (let i = 0; i < 6000 && n < want; i++) { const x = R.range(-398, -92), z = R.range(-300, 262), c = clear(x, z); if (c < 1) continue; if (noise2(x / 52, z / 52, 31) + 0.45 * noise2(x / 21, z / 21, 7) < (z < -110 || x < -300 ? -0.08 : 0.3)) continue; if (!ok(x, z, 9.5)) continue; const l = stands.length; add(x, z, R.range(52, 112) * (x > -125 ? 0.75 : 1), R() * 6.28, false); if (stands.length > l) n++; if (i % 60 === 0) await ctx.breathe(); }
  // Far silhouettes in a few big sheets; near ones in small chunks that take their place when you are close.
  const M = new Matrix4(), Q = new Quaternion(), U = new Vector3(0, 1, 0), P = new Vector3(), Sc = new Vector3(), c = new Color(), zero = new Matrix4().makeScale(0, 0, 0), post = share(new CylinderGeometry(0.4, 0.8, 26, 6)); post.translate(0, 12, 0);
  const mx4 = (s: Stand) => { const q = s.H / (s.arch ? HA : HF), w = s.arch ? 1 : lerp(1, q, 0.45) * 1.05; return M.compose(P.set(s.x, height(s.x, s.z) - 0.4, s.z), Q.setFromAxisAngle(U, s.ry), Sc.set(w, q, w)); };
  const inst = (list: Stand[], g: BufferGeometry) => { const im = new InstancedMesh(g, mat, list.length); list.forEach((s, i) => { im.setMatrixAt(i, mx4(s)); const v = noise2(s.x / 7, s.z / 7, 2) * 0.14; im.setColorAt(i, c.setRGB(1 + v, 1 + v * 0.5, 1 - v)); }); im.computeBoundingSphere(); im.boundingSphere!.radius += 8; im.userData.noCollide = true; im.name = 'kelp'; return im; };
  const cells = (S: number, list: Stand[]) => { const m = new Map<string, Stand[]>(); for (const s of list) { const key = `${Math.floor(s.x / S)},${Math.floor(s.z / S)},${s.arch}`; (m.get(key) ?? m.set(key, []).get(key)!).push(s); } return [...m.values()]; }, where = new Map<Stand, [InstancedMesh, number]>();
  for (const list of cells(high ? 170 : 240, stands)) { const far = inst(list, G[list[0].arch ? 'archFar' : 'freeFar']); ctx.add(far); list.forEach((s, i) => where.set(s, [far, i])); await ctx.breathe(); }
  for (const list of cells(44, stands)) {
    const mx = list.reduce((a, s) => a + s.x, 0) / list.length, mz = list.reduce((a, s) => a + s.z, 0) / list.length, show = (s: Stand, on: boolean) => { const [f, i] = where.get(s)!; f.setMatrixAt(i, on ? mx4(s) : zero); f.instanceMatrix.needsUpdate = true; };
    ctx.stream.region([mx, height(mx, mz) + 6, mz], high ? (list[0].arch ? 52 : 38) : 34, async (ch) => { const near = inst(list, G[list[0].arch ? 'archNear' : 'freeNear']); const cs = list.map((s) => ctx.physics.addGeometry(post, new Matrix4().makeTranslation(s.x, height(s.x, s.z), s.z), { tag: 'wood' })); await ctx.breathe(); ch.group.add(near); list.forEach((s) => show(s, false)); ch.onFree(() => { list.forEach((s) => show(s, true)); cs.forEach((x) => ctx.physics.remove(x)); }); });
  }
  buildShafts(k, share); return stands;
}
/** Evening light falling between the crowns: a handful of long soft blades, all from the same sun. */
function buildShafts({ ctx }: Kit, share: <T>(x: T) => T) {
  const b = new Build(), R = rng('shafts'), sun = new Vector3(0.24, 0.93, 0.27).normalize(), n = ctx.quality === 'high' ? 9 : 5, A = AVENUE;
  const shaft = (x: number, z: number, w: number, L: number, ph: number) => { const y = height(x, z) - 1, top = new Vector3(x, y, z).addScaledVector(sun, L), i0 = b.T.length; for (const a of [0.35, 1.4, 2.45]) { const dx = Math.cos(a) * w * 0.5, dz = Math.sin(a) * w * 0.5; b.quad([x - dx * 1.5, y, z - dz * 1.5], [x + dx * 1.5, y, z + dz * 1.5], [top.x + dx * 0.7, top.y, top.z + dz * 0.7], [top.x - dx * 0.7, top.y, top.z - dz * 0.7], '#ffeeb0', 0, undefined, [-1, 0, 1, 1]); } for (let k = i0; k < b.T.length; k += 3) b.T[k + 2] = ph; };
  for (let i = 0; i < n; i++) shaft(A.x + R.range(-7, 7), lerp(A.z0 - 6, A.z1 + 10, (i + 0.5) / n) + R.range(-4, 4), R.range(5, 10), R.range(78, 100), R() * 20);
  if (ctx.quality === 'high') for (const [x, z] of [[-196, 84], [-222, 40], [-112, 60], [-265, -90], [-320, 60]]) shaft(x, z, R.range(8, 14), 110, R() * 20);
  const m = share(wetK(new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }), { add: true, light: true, fragment: `float e = 1. - abs(vTk.x); e = e * e * (3. - 2. * e); float gl = .6 + .4 * sin(vtTime * .31 + vTk.z * 3.) * sin(vtTime * .17 + vTk.z); float st = .7 + .3 * sin(vTk.x * 9. + vTk.z * 7. + vtTime * .2); gl_FragColor.rgb *= .125 * e * e * gl * st * smoothstep(0.02, .3, vTk.y) * smoothstep(1., .55, vTk.y) * smoothstep(12., 42., distance(vtP, cameraPosition));` }, false, false, 'shaft')), mesh = new Mesh(b.geo(), m); mesh.renderOrder = 15; mesh.name = 'shafts'; mesh.userData.noCollide = true; ctx.add(mesh);
}
void wet;
