/** What went down with the splash: a ship's saloon, shaken out and caught in drops all the way down the Thread, and the camp someone kept in the bubble. */
import { AdditiveBlending, Color, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three';
import { glow, lerp, rng, smooth } from '../../src/core';
import { inner, POCK, pol, rThread, T0, T1, YP, yThread } from './crown';
import { PAL, type P3 } from './layout';
import type { Kit, Part } from './parts';
import { TUNE as SONG } from './score-tune';
import { Bag, ink } from './ship-bag';
import { solidGeometry } from './ship-walk';

/** The opening of "Till the Water Wakes", one note a drop. */
const TUNE = SONG.map((n) => n[0]);
const RED = '#a8463a', GOLD = '#d9a94e', BONE = PAL.bone, WOOD = PAL.timber, TEAL = PAL.teal;
const ringOf = (r: number, n = 14, y = 0): P3[] => Array.from({ length: n + 1 }, (_, i): P3 => [Math.cos((i / n) * 6.2832) * r, y, Math.sin((i / n) * 6.2832) * r]);

const THINGS: ((b: Bag) => void)[] = [
  // a chair, going over backwards
  (b) => { b.box(0, 0, 0, 0.8, 0.09, 0.78, RED, { bev: 0.03 }); for (const s of [-1, 1]) { b.tube([[s * 0.34, -0.75, 0.4], [s * 0.36, 0, 0.36], [s * 0.33, 0.95, 0.52]], 0.045, 6, WOOD); b.tube([[s * 0.34, 0, -0.34], [s * 0.36, -0.75, -0.4]], 0.045, 6, WOOD); } for (const y of [0.4, 0.66, 0.9]) b.box(0, y, 0.45 + y * 0.08, 0.68, 0.12, 0.04, WOOD); },
  // tea for one
  (b) => { b.lathe(0, -0.4, 0, [[0.05, 0], [0.3, 0.02], [0.5, 0.3], [0.45, 0.6], [0.2, 0.72], [0.06, 0.8], [0.09, 0.88], [0, 0.94]], 16, (p) => (Math.abs(p[1] + 0.08) < 0.07 ? ink(TEAL) : ink(BONE))); b.tube([[0.42, -0.2, 0], [0.75, 0, 0], [0.92, 0.32, 0]], (k) => 0.1 - 0.05 * k, 8, BONE); b.tube([[-0.4, 0.15, 0], [-0.8, 0.12, 0], [-0.78, -0.25, 0], [-0.46, -0.22, 0]], 0.045, 6, BONE); b.in(0.75, 0.85, 0.35, 0, () => b.lathe(0, 0, 0, [[0.08, 0], [0.2, 0.1], [0.24, 0.28], [0.21, 0.27], [0.02, 0.06]], 12, BONE), 0.9, 0.8); },
  // a horn
  (b) => { b.tube([[-0.95, 0.1, 0], [-0.2, 0.1, 0], [0.4, 0.1, 0.05], [0.62, -0.12, 0.08], [0.4, -0.34, 0.08], [-0.3, -0.34, 0.04], [-0.46, -0.12, 0], [-0.3, 0.1, -0.06], [0.7, 0.12, -0.06]], 0.05, 8, GOLD, true); b.in(0.7, 0.12, -0.06, 0, () => b.lathe(0, 0, 0, [[0.05, 0], [0.09, 0.25], [0.2, 0.42], [0.42, 0.5], [0.4, 0.49], [0.08, 0.24]], 16, GOLD), 0, -1.5708); for (const x of [-0.12, 0.04, 0.2]) b.tube([[x, -0.3, 0], [x, 0.36, 0]], 0.05, 7, BONE, true); },
  // the saloon clock
  (b) => { b.in(0, 0, 0, 0, () => { b.lathe(0, -0.12, 0, [[0, 0], [0.78, 0], [0.82, 0.1], [0.74, 0.24], [0.68, 0.2], [0, 0.2]], 28, (p) => (Math.hypot(p[0], p[2]) > 0.67 ? ink(WOOD) : ink(BONE))); for (let i = 0; i < 12; i++) { const a = i * 0.5236; b.box(Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55, 0.12, 0.03, 0.04, '#26282c', { ry: -a }); } b.box(0.16, 0.12, 0.05, 0.42, 0.03, 0.05, '#26282c', { ry: -0.3 }); b.box(-0.08, 0.13, 0.22, 0.05, 0.03, 0.5, RED, { ry: 0.3 }); }, 1.5708); },
  // a birdcage with its door open
  (b) => { b.lathe(0, -0.75, 0, [[0, 0], [0.52, 0], [0.54, 0.09], [0, 0.09]], 18, GOLD); for (let i = 0; i < 14; i++) { if (i === 3 || i === 4) continue; const a = (i / 14) * 6.2832, c = Math.cos(a), s = Math.sin(a); b.tube([[c * 0.5, -0.7, s * 0.5], [c * 0.5, 0.25, s * 0.5], [c * 0.36, 0.6, s * 0.36], [0, 0.78, 0]], 0.014, 4, GOLD); } b.tube(ringOf(0.5, 18, 0.22), 0.02, 5, GOLD); b.tube([[-0.42, -0.1, 0], [0.42, -0.1, 0]], 0.02, 5, WOOD); b.tube(ringOf(0.1, 8, 0.88), 0.018, 4, GOLD); },
  // a ship's wheel
  (b) => b.in(0, 0, 0, 0, () => { b.tube(ringOf(0.62, 24), 0.07, 8, WOOD); b.lathe(0, -0.1, 0, [[0, 0], [0.17, 0.02], [0.17, 0.18], [0, 0.2]], 12, GOLD); for (let i = 0; i < 8; i++) { const a = i * 0.7854; b.tube([[0, 0, 0], [Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66], [Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0]], 0.038, 6, WOOD, true); } }, 1.3, 0.3),
  // an umbrella, blown out
  (b) => { const n = 24; b.grid(n, 6, (i, j) => { const a = (i / n) * 6.2832, t = j / 6, r = t * 1.0 * (1 - 0.07 * Math.abs(Math.sin(a * 4)) * t); return [Math.cos(a) * r, 0.72 - 0.5 * t * t, Math.sin(a) * r]; }, (p) => (Math.floor(((Math.atan2(p[2], p[0]) + 6.2832) / 6.2832) * 8 + 0.01) % 2 ? ink(RED) : ink(BONE))); b.tube([[0, 0.8, 0], [0, -0.75, 0], [0.08, -0.92, 0], [0.22, -0.88, 0], [0.24, -0.76, 0]], 0.03, 6, WOOD); },
  // a globe with a sea on it that is not this one
  (b) => { b.lathe(0, -0.6, 0, Array.from({ length: 13 }, (_, i): [number, number] => [0.6 * Math.sin((i / 12) * 3.1416) + 0.001, 0.6 - 0.6 * Math.cos((i / 12) * 3.1416)]), 24, (p) => (Math.sin(p[0] * 5 + 1) + Math.sin(p[1] * 6 + p[2] * 4) + Math.sin(p[2] * 7) > 0.5 ? ink('#b99b5a') : ink('#2f7f8a'))); b.in(0, 0, 0, 0, () => b.tube(ringOf(0.72, 24), 0.035, 6, GOLD), 1.5708); b.tube([[0, -0.72, 0], [0, -1, 0]], 0.05, 6, GOLD); b.lathe(0, -1.12, 0, [[0, 0], [0.34, 0], [0.3, 0.09], [0.05, 0.14]], 14, WOOD); },
  // a violin and its bow
  (b) => { const o = (y: number) => 0.3 + 0.1 * Math.cos(y * 7.5 - 2.6) + 0.04 * (y < 0 ? 1 : -0.6); for (const s of [-1, 1]) b.grid(12, 10, (i, j) => { const y = -0.62 + (j / 10) * 0.95, w = o(y) * Math.sqrt(Math.max(0, 1 - ((y + 0.145) / 0.48) ** 8)); return [(i / 6 - 1) * w, y, s * (0.07 + 0.04 * Math.cos((i / 6 - 1) * 1.5))]; }, '#a5552a', s > 0); b.box(0, 0.6, 0.06, 0.07, 0.66, 0.05, '#2a2320'); b.tube([[0, 0.92, 0.04], [0, 1.05, 0], [0, 1.02, -0.09]], 0.045, 6, '#a5552a'); for (const x of [-0.02, 0.02]) b.tube([[x, -0.5, 0.13], [x, 0.92, 0.1]], 0.006, 3, BONE); b.tube([[0.55, -0.8, 0.2], [0.72, 0.85, 0.1]], 0.02, 5, WOOD); b.tube([[0.59, -0.78, 0.24], [0.76, 0.83, 0.14]], 0.008, 3, BONE); },
  // letters
  (b) => { const r = rng('post'); for (let i = 0; i < 16; i++) b.in(r.range(-0.8, 0.8), r.range(-0.8, 0.8), r.range(-0.7, 0.7), r() * 6, () => { b.box(0, 0, 0, 0.42, 0.015, 0.27, i % 4 ? BONE : '#c9d5c2'); b.lathe(0, 0.005, 0, [[0.045, 0], [0.04, 0.015], [0, 0.015]], 8, RED); }, r() * 3, r() * 3); },
  // a pair of dancing shoes
  (b) => { for (const s of [-1, 1]) b.in(s * 0.35, s * 0.3, 0, s * 0.7, () => { b.grid(12, 8, (i, j) => { const a = (i / 12) * 6.2832, t = j / 8, w = 0.13 + 0.05 * Math.sin(t * 4.5); return [Math.cos(a) * w * Math.sqrt(Math.max(0.02, 1 - (t * 2 - 1) ** 6)), 0.13 * Math.max(-0.4, Math.sin(a)) * (0.6 + 0.4 * t) + 0.24 * (1 - t) ** 2, -0.45 + t * 0.9]; }, RED); b.tube([[0, 0.12, -0.38], [0, -0.18, -0.42]], 0.045, 6, RED, true); b.lathe(0, 0.1, 0.32, [[0.02, 0], [0.09, 0.03], [0.02, 0.06]], 6, GOLD); }, s * 0.6, 0.3); },
  // the last lamp off the dinner table, still lit
  (b) => { b.lathe(0, -0.7, 0, [[0, 0], [0.34, 0], [0.3, 0.08], [0.07, 0.16], [0.06, 0.5], [0.24, 0.66], [0.26, 0.82], [0.12, 0.9]], 16, GOLD); b.lathe(0, 0.3, 0, [[0.62, -0.1], [0.3, 0.46], [0.27, 0.45], [0.58, -0.1]], 20, TEAL); },
];

export async function buildThread({ ctx, mats }: Kit): Promise<Part> {
  const things = new Bag(), lamps = new Bag(), metal = new Bag(), shells = new Bag(), so = new Bag(), r = rng('thread'); lamps.age = 0; shells.age = 0;
  const drops: { p: Vector3; k: number; hit: number }[] = [], N = THINGS.length, high = ctx.quality === 'high';
  for (let i = 0; i < N; i++) {
    const t = lerp(0.15, 0.95, i / (N - 1)), a = lerp(T0, T1, t), y = yThread(t) + 1.5, side = y > -17 || i % 2 ? -1 : 1, p = pol(a, rThread(t) + side * (side > 0 ? 4.7 : 4.6), y), R = 1.5 + 0.35 * r();
    things.in(p.x, p.y, p.z, a + r.range(-0.6, 0.6), () => THINGS[i](things), r.range(-0.5, 0.5), r.range(-0.6, 0.6)); if (i === N - 1) lamps.lathe(p.x, p.y + 0.05, p.z, [[0.02, 0], [0.14, 0.12], [0.11, 0.3], [0.02, 0.42]], 8, '#ffffff');
    // The drop round it, drawn out above into the thread it fell on.
    const S: [number, number][] = []; for (let j = 0; j <= 10; j++) { const q = (j / 10) * 2.45; S.push([Math.sin(q) * R + 0.001, -Math.cos(q) * R]); } S.push([0.42 * R, 1.02 * R], [0.2 * R, 1.35 * R], [0.07 * R, 1.9 * R], [0.03, 2.9 * R]); shells.lathe(p.x, p.y, p.z, S, high ? 28 : 16, '#ffffff'); drops.push({ p, k: 0, hit: -9 }); if (i % 3 === 2) await ctx.breathe();
  }
  // Sea-lanterns hung along the outside of the way down.
  for (let i = 0; i < 24; i++) { const t = lerp(0.05, 0.97, i / 23), a = lerp(T0, T1, t), s = i % 2 ? 1 : -1, p = pol(a, rThread(t) + s * 2.15, yThread(t) + 0.95), f = pol(a, rThread(t) + s * 1.95, yThread(t) - 0.2); metal.tube([[f.x, f.y, f.z], [f.x, p.y + 0.35, f.z], [p.x, p.y + 0.5, p.z], [p.x, p.y + 0.3, p.z]], 0.03, 5, GOLD); const c = metal.lantern([p.x, p.y, p.z], 1, GOLD, GOLD); void c; lamps.lathe(p.x, p.y - 0.3, p.z, [[0.04, 0], [0.11, 0.08], [0.11, 0.24], [0.03, 0.34]], 8, '#ffffff'); }

  // ------------------------------------------------ the camp in the bubble
  { const c = pol(POCK, inner(POCK, YP + 1.6) + 5.4, YP), camp = new Matrix4().makeRotationY(POCK).setPosition(c.x, YP, c.z); for (const b of [things, lamps, metal, so]) b.push(camp); // +Z runs deeper into the wall, X across it
    things.grid(10, 7, (i, j) => [-3 + i * 0.27, 0.035 + 0.02 * Math.sin(i * 2 + j), 0.6 + j * 0.27], (p) => (Math.abs(p[0] + 1.65) > 1.15 || Math.abs(p[2] - 1.55) > 0.75 ? ink(TEAL) : (Math.floor(p[0] * 3.7) + Math.floor(p[2] * 3.7)) & 1 ? ink(RED) : ink(BONE)), true);
    // stove, kettle, chimney
    metal.lathe(-2.9, 0.05, 2.9, [[0, 0.2], [0.36, 0.2], [0.42, 0.35], [0.42, 0.85], [0.34, 0.95], [0.12, 0.97]], 14, '#c89a4e'); for (let i = 0; i < 3; i++) metal.tube([[-2.9 + Math.cos(i * 2.1) * 0.3, 0, 2.9 + Math.sin(i * 2.1) * 0.3], [-2.9 + Math.cos(i * 2.1) * 0.25, 0.3, 2.9 + Math.sin(i * 2.1) * 0.25]], 0.035, 5, GOLD); metal.tube([[-2.9, 0.95, 2.95], [-2.9, 2.1, 3], [-2.6, 2.7, 3.3], [-2.2, 4.0, 3.6]], 0.09, 8, GOLD); lamps.box(-2.62, 0.55, 2.58, 0.05, 0.22, 0.26, '#ffffff', { ry: 0.8 }); so.box(-2.9, 0.5, 2.9, 0.8, 1, 0.8, WOOD);
    things.lathe(-2.72, 1.02, 2.75, [[0, 0], [0.2, 0], [0.22, 0.12], [0.12, 0.25], [0, 0.28]], 12, TEAL); things.tube([[-2.92, 1.18, 2.75], [-2.72, 1.44, 2.75], [-2.52, 1.18, 2.75]], 0.014, 4, GOLD);
    // a bed of sailcloth, books, a chart table made of a hatch
    things.box(2.75, 0.18, 0.2, 1.0, 0.26, 2.1, BONE, { bev: 0.08, ry: 0.1 }); things.box(2.75, 0.33, 0.55, 1.06, 0.12, 1.3, RED, { bev: 0.05, ry: 0.1 }); things.box(2.65, 0.4, -0.6, 0.6, 0.16, 0.36, TEAL, { bev: 0.06, ry: 0.15 }); so.box(2.75, 0.2, 0.2, 1, 0.45, 2.1, WOOD);
    for (let i = 0; i < 9; i++) things.box(1.95 + 0.03 * Math.sin(i * 5), 0.06 + i * 0.085, -0.9 + 0.03 * Math.cos(i * 3), 0.42, 0.075, 0.3, [RED, TEAL, BONE, '#7a5a34', '#c0a262'][i % 5], { ry: 0.3 * Math.sin(i * 7) });
    things.box(-3.0, 0.62, -0.6, 0.8, 0.06, 1.5, PAL.timberPale); for (const x of [-3.3, -2.7]) for (const z of [-1.2, 0]) things.box(x, 0.3, z, 0.07, 0.62, 0.07, WOOD); so.box(-3, 0.35, -0.6, 0.8, 0.7, 1.5, WOOD); things.box(-3.0, 0.66, -0.7, 0.55, 0.012, 0.8, BONE, { ry: 0.12 }); for (let i = 0; i < 5; i++) things.tube([[-3.2 + i * 0.09, 0.672, -1 + i * 0.13], [-3.05 + i * 0.05, 0.675, -0.85 + i * 0.12]], 0.008, 3, RED); lamps.lathe(-3.2, 0.68, -0.1, [[0.03, 0], [0.09, 0.08], [0.07, 0.22], [0.01, 0.3]], 8, '#ffffff');
    // signal flags and paper boats strung from wall to wall
    for (const [z, y] of [[-0.6, 3.6], [1.6, 4.1], [3.4, 3.5]] as const) { const A: P3 = [-3.3, y, z], B: P3 = [3.3, y + 0.2, z + 0.4]; things.rope(A, B, 0.55, 0.014, PAL.rope, 16); for (let i = 1; i < 12; i++) { const k = i / 12, x = lerp(A[0], B[0], k), q = lerp(A[1], B[1], k) - 0.55 * 4 * k * (1 - k), zz = lerp(A[2], B[2], k); if ((i + (z > 1 ? 1 : 0)) % 3 === 0) { const L = 0.5 + 0.5 * r(); things.tube([[x, q, zz], [x, q - L, zz]], 0.005, 3, BONE); const yy = q - L - 0.14; for (const s of [-1, 1]) { things.quad([x - 0.24, yy + 0.12, zz], [x + 0.24, yy + 0.12, zz], [x + 0.13, yy, zz + s * 0.06], [x - 0.13, yy, zz + s * 0.06], BONE); things.tri([x - 0.1, yy + 0.05, zz + s * 0.02], [x + 0.1, yy + 0.05, zz + s * 0.02], [x, yy + 0.27, zz], '#c9d5c2'); } } else things.grid(3, 2, (u, v) => [x - 0.16 + u * 0.107, q - v * 0.17, zz + 0.05 * Math.sin(u * 1.8 + v + i)], [RED, TEAL, GOLD, BONE][(i * 7 + (z * 10 | 0)) & 3]); } }
    // a chair, turned to the way out
    things.in(1.2, 0.75, -1.5, 0.35, () => THINGS[0](things)); so.box(1.2, 0.5, -1.5, 0.8, 1, 0.8, WOOD); }

  const mesh = (b: Bag, m: Mesh['material']) => { const o = new Mesh(b.geometry(), m); ctx.add(o); return o; };
  const o1 = mesh(things, mats.cloth), o2 = mesh(metal, mats.brass), o3 = mesh(lamps, glow('#ffc070', 2.6)); await ctx.breathe();
  const shellMat = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uC: { value: new Color('#8ff0d2') }, uE: { value: new Vector3(0, 0, 0) }, uK: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 uC; uniform vec3 uE; uniform float uK; varying vec3 vN; varying vec3 vP; void main(){ vec3 V = normalize(cameraPosition - vP), n = normalize(vN); float f = pow(1.0 - abs(dot(V, n)), 2.6), s = pow(max(0.0, dot(reflect(-V, n), normalize(vec3(0.3, 0.9, 0.2)))), 40.0), e = uK * exp(-dot(vP - uE, vP - uE) * 0.12); gl_FragColor = vec4(uC * (f * 0.55 + 0.035) + vec3(1.0, 0.95, 0.8) * s * 0.8 + vec3(1.0, 0.75, 0.4) * e * (0.25 + f), 1.0); }' });
  const o4 = mesh(shells, shellMat); o4.renderOrder = 6; ctx.physics.addGeometry(solidGeometry(so), undefined, { tag: 'wood' });
  const all = [o1, o2, o3, o4], cam = ctx.camera.position, mid = pol(0, 0, -20); let k = 0;
  return { spots: {}, tour: [], update(dt, t) {
    const near = Math.hypot(cam.x - mid.x, cam.z - mid.z) < (cam.y < -4 ? 170 : 105); for (const o of all) o.visible = near; if (!near) return;
    // Each drop rings as you pass it, so that walking down plays the hymn and walking up plays it backwards.
    drops.forEach((d, i) => { if (t - d.hit > 7 && cam.distanceToSquared(d.p) < 30) { d.hit = t; k = 1; shellMat.uniforms.uE.value.copy(d.p); const out = ctx.audio.spot(d.p, { ref: 7, max: 60, reverb: 0.8 }), f = 440 * 2 ** ((TUNE[i] + 12 - 69) / 12); ctx.audio.fm(f, { dur: 4.5, ratio: 3.51, index: 0.9, gain: 0.22, to: out }); ctx.audio.fm(f / 2, { dur: 5.5, ratio: 1, index: 0.3, gain: 0.12, to: out }); } });
    k = Math.max(0, k - dt * 0.4); shellMat.uniforms.uK.value = smooth(0, 1, k) * 1.4;
  } };
}
