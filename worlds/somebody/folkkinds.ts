/** The retired machines: one painted, jointed geometry per kind. All joints move in the vertex shader, so a crowd is one draw call. */
import { BufferAttribute, BufferGeometry, Color, SphereGeometry, TorusGeometry, Vector3, type ColorRepresentation, type MeshLambertMaterial } from 'three';
import { at, merge, paint, painted } from '../../src/core';
import { beamGeo, drum, lathe, rbox, tube } from './kit';
import { PAL } from './layout';

/** How one part of a machine moves. Angles in radians, about the machine's own left-right axis. +Z is forwards. */
interface Joint { p?: [number, number, number]; swing?: number; phase?: number; lift?: number; knee?: [number, number, number]; bend?: number; gesture?: number; head?: boolean; spin?: number; lit?: number }
type Part = [BufferGeometry[], Joint?];
function assemble(parts: Part[]): BufferGeometry {
  const gs = parts.map(([l]) => merge(l)), n = gs.reduce((a, g) => a + g.getAttribute('position').count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), piv = new Float32Array(n * 3), kn = new Float32Array(n * 4), mo = new Float32Array(n * 4), sp = new Float32Array(n * 3), I: number[] = []; let o = 0;
  gs.forEach((g, k) => { const j = parts[k][1] ?? {}, c = g.getAttribute('position').count, a = j.p ?? [0, 0, 0], q = j.knee ?? [0, 0, 0]; P.set(g.getAttribute('position').array, o * 3); N.set(g.getAttribute('normal').array, o * 3); C.set(g.getAttribute('color').array, o * 3); for (const i of g.index!.array) I.push(i + o);
    for (let i = o; i < o + c; i++) { piv.set(a, i * 3); kn.set([...q, j.bend ?? 0], i * 4); mo.set([j.swing ?? 0, j.phase ?? 0, j.lift ?? 0, j.gesture ?? 0], i * 4); sp.set([j.head ? 1 : 0, j.lit ?? 0, j.spin ?? 0], i * 3); } o += c; g.dispose(); });
  const r = new BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['aPiv', piv, 3], ['aKnee', kn, 4], ['aMot', mo, 4], ['aSp', sp, 3]] as const) r.setAttribute(k, new BufferAttribute(a, s)); r.setIndex(I); return r;
}
/** The shared body of light and joints. iA: stride phase, stride amount, gesture 0..1, lamp strength. iB: head yaw, head pitch. */
export function folkMaterial(): MeshLambertMaterial {
  const m = painted(); m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aPiv, aSp; attribute vec4 aKnee, aMot, iA; attribute vec2 iB; varying float vLit;
void folkRot(inout vec2 v, float a) { float c = cos(a), s = sin(a); v = vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
void folkPose(inout vec3 p, inout vec3 n) {
  float ph = iA.x + aMot.y, k = aKnee.w * max(0., cos(ph)) * iA.y;
  if (aKnee.w != 0.) { p -= aKnee.xyz; folkRot(p.yz, k); folkRot(n.yz, k); p += aKnee.xyz; }
  float a = aMot.x * sin(ph) * iA.y * -1. + aMot.w * iA.z + aSp.z * iA.x; p -= aPiv; folkRot(p.yz, a); folkRot(n.yz, a);
  if (aSp.x > .5) { folkRot(p.yz, iB.y); folkRot(n.yz, iB.y); folkRot(p.zx, iB.x); folkRot(n.zx, iB.x); }
  p += aPiv; p.y += aMot.z * max(0., cos(ph)) * iA.y;
}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 folkP = position; folkPose(folkP, objectNormal); vLit = aSp.y * iA.w;').replace('#include <begin_vertex>', 'vec3 transformed = folkP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vLit;');
  }; m.customProgramCacheKey = () => 'somebody-folk'; return m;
}
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), WARM = '#ffcf7a';
const ball = (r: number, c: ColorRepresentation, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1], d = 8) => at(paint(new SphereGeometry(r, d, Math.ceil(d * 0.7)), c), x, y, z, 0, s);
const ring = (r: number, t: number, c: ColorRepresentation, x: number, y: number, z: number, n = 16) => at(paint(new TorusGeometry(r, t, 5, n), c), x, y, z);
/** Turned shape lying along +Z. */
const lie = (g: BufferGeometry, x: number, y: number, z: number) => at(g, x, y, z, 0, 1, Math.PI / 2);
const worn = (g: BufferGeometry, seed: number) => { const C = g.getAttribute('color'), P = g.getAttribute('position'), c = new Color(), e = new Color('#9a6a5e'); for (let i = 0; i < C.count; i++) { const k = Math.sin(P.getX(i) * 9 + seed) * Math.sin(P.getY(i) * 7 + seed * 2) * Math.sin(P.getZ(i) * 8); c.fromBufferAttribute(C, i).lerp(e, Math.max(0, k) * 0.3 + 0.12 * Math.max(0, 0.3 - P.getY(i))); C.setXYZ(i, c.r, c.g, c.b); } return g; };

/** A street lamp that learned to walk from watching herons. */
function heron() {
  const leg = (x: number, ph: number): Part[] => { const hip: [number, number, number] = [x, 2.35, -0.05], knee: [number, number, number] = [x, 1.25, -0.32]; return [
    [[tube([[x, 2.35, -0.05], [x, 1.8, -0.16], [x, 1.25, -0.32]], 0.05, PAL.teal, 6, 5), ball(0.1, PAL.cream, x, 1.25, -0.32), ball(0.13, PAL.butter, x, 2.35, -0.05)], { p: hip, swing: 0.42, phase: ph }],
    [[tube([[x, 1.25, -0.32], [x, 0.6, -0.14], [x, 0.06, 0.02]], 0.036, PAL.teal, 6, 5), ...[-0.5, 0, 0.5].map((a) => beamGeo(V(x, 0.05, 0), V(x + Math.sin(a) * 0.36, 0.02, 0.05 + Math.cos(a) * 0.36), 0.055, PAL.dark)), beamGeo(V(x, 0.05, 0), V(x, 0.03, -0.2), 0.05, PAL.dark)], { p: hip, swing: 0.42, phase: ph, knee, bend: 0.95 }]]; };
  const neck = tube([[0, 2.5, 0.25], [0, 2.95, 0.55], [0, 3.55, 0.42], [0, 4.15, 0.2], [0, 4.62, 0.42], [0, 4.66, 0.8]], 0.055, PAL.mint, 7, 18);
  return assemble([
    [[worn(at(lathe([[0.02, -0.62], [0.2, -0.5], [0.34, -0.15], [0.36, 0.2], [0.24, 0.5], [0.1, 0.62], [0.01, 0.66]], 10, PAL.mint), 0, 2.5, -0.1, 0, [1, 1, 0.85], Math.PI / 2 - 0.25), 1), ring(0.35, 0.03, PAL.cream, 0, 2.48, 0.05), beamGeo(V(-0.1, 2.62, -0.55), V(-0.16, 2.5, -1.15), 0.07, PAL.powder, 0.2), beamGeo(V(0.1, 2.62, -0.55), V(0.16, 2.5, -1.15), 0.07, PAL.powder, 0.2), beamGeo(V(0, 2.68, -0.55), V(0, 2.62, -1.3), 0.07, PAL.mint, 0.2)]],
    [[neck, at(rbox(0.1, 0.16, 0.05, 0.02, PAL.signal), 0, 3.5, 0.5)], { p: [0, 2.5, 0.2], gesture: 0.42 }],
    [[at(worn(lathe([[0.09, 0.32], [0.12, 0.2], [0.2, 0.12], [0.44, -0.12], [0.52, -0.2], [0.48, -0.2], [0.18, 0.08], [0.01, 0.1]], 14, PAL.mint), 2), 0, 4.6, 0.9, 0, 1, -0.35)], { p: [0, 4.66, 0.8], head: true, gesture: 0.42 }],
    [[ball(0.17, WARM, 0, 4.5, 0.94, [1, 1, 1], 9)], { p: [0, 4.66, 0.8], head: true, gesture: 0.42, lit: 2.2 }],
    ...leg(-0.2, 0), ...leg(0.2, Math.PI)]);
}
/** A washing machine: round glass face, slow thoughts turning over inside. */
function washer() {
  const foot = (x: number, ph: number): Part => [[at(rbox(0.26, 0.34, 0.3, 0.05, PAL.steel), x, 0.2, 0), at(rbox(0.32, 0.12, 0.48, 0.04, PAL.dark), x, 0.06, 0.05)], { p: [x, 0.45, 0], swing: 0.55, phase: ph, lift: 0.08 }];
  const socks = [PAL.rose, PAL.powder, PAL.butter, PAL.mint, PAL.brick].map((c, i) => { const a = (i / 5) * Math.PI * 2; return ball(0.12, c, 0, 0.84 + Math.cos(a) * 0.15, 0.44 + 0.0, [1.3, 0.8, 0.35], 7).translate(Math.sin(a) * 0.15, 0, 0.02); });
  return assemble([
    [[worn(at(rbox(1.02, 1.12, 0.92, 0.09, PAL.white), 0, 0.88, 0), 3), at(rbox(0.96, 0.2, 0.05, 0.02, PAL.powder), 0, 1.31, 0.47), at(rbox(0.28, 0.12, 0.05, 0.02, PAL.cream), -0.28, 1.31, 0.5), ring(0.35, 0.055, PAL.steel, 0, 0.84, 0.48, 20), at(drum(0.33, 0.03, '#39435e', 18), 0, 0.84, 0.455, 0, 1, Math.PI / 2), at(rbox(0.07, 0.14, 0.08, 0.02, PAL.cream), 0.4, 0.84, 0.51), tube([[0.4, 1.2, -0.46], [0.62, 1.0, -0.62], [0.5, 0.4, -0.66], [0.2, 0.25, -0.5]], 0.045, PAL.steel, 6, 10)]],
    [[lie(drum(0.055, 0.06, PAL.dark, 10), 0.14, 1.31, 0.52), lie(drum(0.055, 0.06, PAL.dark, 10), 0.32, 1.31, 0.52)]],
    [socks, { lit: 0.25 }], [[ball(0.09, WARM, -0.11, 0.9, 0.5, [1, 1, 0.4], 9), ball(0.09, WARM, 0.11, 0.9, 0.5, [1, 1, 0.4], 9)], { lit: 1.8 }],
    [[at(rbox(0.9, 0.07, 0.8, 0.03, PAL.powder), 0, 1.48, 0.02)], { p: [0, 1.46, -0.38], gesture: -0.75 }], foot(-0.27, 0), foot(0.27, Math.PI)]);
}
/** Carpet sweepers, in coveys. A brush for a skirt and a feather of bristle for a hat. */
function sweeper() {
  const skirt: BufferGeometry[] = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; skirt.push(beamGeo(V(Math.cos(a) * 0.2, 0.13, Math.sin(a) * 0.24), V(Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.34), 0.05, i % 2 ? PAL.butter : '#d9b77a', 0.02)); }
  return assemble([[[worn(at(lathe([[0.25, 0.1], [0.27, 0.15], [0.24, 0.25], [0.13, 0.33], [0.01, 0.35]], 11, '#ffffff'), 0, 0, 0, 0, [1, 1, 1.15]), 5), ring(0.24, 0.02, PAL.dark, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0.15, 0), ...skirt]],
    [[ball(0.045, WARM, -0.08, 0.24, 0.24, [1, 1, 1], 6), ball(0.045, WARM, 0.08, 0.24, 0.24, [1, 1, 1], 6)], { lit: 1.8 }],
    [[tube([[0, 0.33, 0.02], [0, 0.45, 0.04], [0, 0.52, 0.12]], 0.014, PAL.dark, 4, 4), ball(0.045, PAL.brick, 0, 0.53, 0.15, [0.7, 0.8, 1.3], 6)], { p: [0, 0.33, 0], gesture: -0.9, swing: 0.25 }]]);
}
/** A park bench on pram wheels that got tired of waiting to be sat on. */
function bench() {
  const wheel = (x: number, z: number): Part => { const l: BufferGeometry[] = [at(paint(new TorusGeometry(0.3, 0.045, 5, 16), PAL.dark), x, 0.32, z, Math.PI / 2)]; for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; l.push(beamGeo(V(x, 0.32 + Math.cos(a) * 0.28, z + Math.sin(a) * 0.28), V(x, 0.32 - Math.cos(a) * 0.28, z - Math.sin(a) * 0.28), 0.03, PAL.steel)); } return [l, { p: [x, 0.32, z], spin: 1 }]; };
  const g: BufferGeometry[] = []; for (let i = 0; i < 4; i++) g.push(worn(at(rbox(0.17, 0.07, 3, 0.02, i % 2 ? PAL.mint : PAL.cream), -0.3 + i * 0.2, 0.74, 0), i)); for (let i = 0; i < 3; i++) g.push(at(rbox(0.06, 0.15, 3, 0.02, i % 2 ? PAL.cream : PAL.mint), -0.47 - i * 0.05, 0.95 + i * 0.2, 0));
  for (const z of [-1.2, 1.2]) g.push(tube([[0.42, 0.32, z], [0.36, 0.68, z], [-0.38, 0.66, z], [-0.62, 1.55, z]], 0.045, PAL.teal, 6, 14), tube([[0.4, 0.68, z], [0.46, 1.02, z], [0.2, 1.06, z], [-0.42, 1.0, z]], 0.035, PAL.teal, 6, 12), beamGeo(V(-0.42, 0.32, z), V(0.42, 0.32, z), 0.06, PAL.teal));
  g.push(tube([[0, 0.7, 1.45], [0, 0.95, 1.75], [0, 1.45, 1.8]], 0.035, PAL.teal, 6, 10), tube([[0.1, 0.7, -1.45], [0, 0.72, -1.75]], 0.03, PAL.teal, 5, 5));
  return assemble([[g], wheel(-0.44, -1.2), wheel(0.44, -1.2), wheel(-0.44, 1.2), wheel(0.44, 1.2), [[lie(lathe([[0.08, -0.12], [0.17, 0.02], [0.19, 0.12], [0.15, 0.12], [0.02, 0.05]], 12, PAL.butter), 0, 1.5, 1.84)], { p: [0, 1.45, 1.8], head: true }], [[ball(0.1, WARM, 0, 1.5, 1.94, [1, 1, 0.6], 8)], { p: [0, 1.45, 1.8], head: true, lit: 2 }]]);
}
/** A kettle on three thin legs, always just about to say something. */
function kettle() {
  const legs = [[-0.2, 0.12, 0], [0.2, 0.12, Math.PI], [0, -0.22, Math.PI / 2]].map(([x, z, ph]): Part => [[tube([[x, 0.52, z], [x * 1.9, 0.36, z * 1.9], [x * 1.6, 0.03, z * 1.6]], 0.026, PAL.dark, 5, 8), ball(0.045, PAL.dark, x * 1.6, 0.03, z * 1.6 + 0.02, [1, 0.6, 1.4], 6)], { p: [x, 0.52, z], swing: 0.5, phase: ph, lift: 0.05 }]);
  return assemble([...legs, [[worn(lathe([[0.02, 0.44], [0.32, 0.46], [0.39, 0.56], [0.36, 0.76], [0.24, 0.94], [0.2, 0.96]], 16, '#ffffff'), 7), tube([[0, 0.62, 0.32], [0, 0.72, 0.5], [0, 0.94, 0.62]], 0.055, PAL.cream, 8, 8), tube([[0, 0.88, 0.2], [0, 1.24, 0.17], [0, 1.28, -0.14], [0, 0.9, -0.24]], 0.03, PAL.dark, 6, 14)]],
    [[ball(0.07, WARM, -0.17, 0.74, 0.29, [1, 1, 0.6], 8), ball(0.07, WARM, 0.17, 0.74, 0.29, [1, 1, 0.6], 8)], { lit: 1.8 }], [[at(lathe([[0.01, 0.01], [0.21, 0], [0.2, 0.03], [0.1, 0.08], [0.01, 0.09]], 14, PAL.cream), 0, 0.95, 0), ball(0.045, PAL.brick, 0, 1.07, 0, [1, 1, 1], 7)], { p: [0, 0.95, -0.2], gesture: -1.0, lift: 0.03 }]]);
}
/** A pillar box in a round hat, with a slot for a mouth and a great many letters it never delivered. */
function pillar() {
  const foot = (x: number, ph: number): Part => [[at(rbox(0.26, 0.14, 0.42, 0.05, PAL.dark), x, 0.08, 0.06), at(drum(0.08, 0.2, PAL.steel, 8), x, 0.2, 0)], { p: [x, 0.36, 0], swing: 0.45, phase: ph, lift: 0.05 }];
  return assemble([[[worn(at(lathe([[0.02, 0.28], [0.42, 0.28], [0.44, 0.38], [0.38, 0.42], [0.37, 1.5], [0.4, 1.55], [0.37, 1.6]], 16, '#6fa3a8'), 0, 0, 0), 4), at(rbox(0.4, 0.09, 0.08, 0.02, '#2a2440'), 0, 1.3, 0.37), at(rbox(0.46, 0.04, 0.12, 0.015, PAL.cream), 0, 1.38, 0.4), at(rbox(0.32, 0.4, 0.05, 0.02, PAL.cream), 0, 0.85, 0.37), ring(0.05, 0.015, PAL.dark, 0.1, 0.8, 0.41, 8), at(rbox(0.24, 0.02, 0.16, 0.004, PAL.white), 0.03, 1.29, 0.45, 0.15)]],
    [[ball(0.05, WARM, -0.13, 1.48, 0.37, [1, 1, 0.6], 7), ball(0.05, WARM, 0.13, 1.48, 0.37, [1, 1, 0.6], 7)], { lit: 2 }],
    [[worn(at(lathe([[0.01, 0.02], [0.47, 0], [0.48, 0.06], [0.36, 0.16], [0.12, 0.22], [0.09, 0.3], [0.01, 0.33]], 16, PAL.rose), 0, 1.6, 0), 2), at(lathe([[0.01, -0.012], [0.36, -0.012], [0.365, 0.01]], 14, PAL.cream), 0, 1.6, 0), ring(0.47, 0.02, PAL.cream, 0, 0, 0, 16).rotateX(Math.PI / 2).translate(0, 1.62, 0)], { p: [0, 1.62, -0.42], gesture: -0.95 }], foot(-0.2, 0), foot(0.2, Math.PI)]);
}
/** A claw-footed bath, upside down, with a tap for a head: the oldest and slowest of them. */
function tortoise() {
  const shell: BufferGeometry[] = [], prof: [number, number][] = [[1.02, 0.62], [1.1, 0.6], [1.1, 0.7], [0.98, 0.76], [0.92, 1.1], [0.72, 1.42], [0.36, 1.55], [0.01, 1.57]];
  shell.push(worn(at(lathe(prof, 18, PAL.white), 0, 0, 0, 0, [0.78, 1, 1.35]), 6)); for (const [x, z] of [[-0.4, 0.55], [0.4, 0.55], [-0.4, -0.6], [0.4, -0.6]]) shell.push(ball(0.12, PAL.butter, x, 1.46, z, [1, 1.3, 1], 7), ball(0.07, PAL.butter, x, 1.66, z, [1, 1, 1], 6)); // its own claw feet, in the air
  const leg = (x: number, z: number, ph: number): Part => [[ball(0.2, PAL.steel, x, 0.62, z, [1, 1.1, 1], 8), tube([[x, 0.62, z], [x * 1.2, 0.35, z], [x * 1.16, 0.08, z + 0.05]], 0.11, PAL.steel, 7, 6), at(rbox(0.32, 0.14, 0.4, 0.05, PAL.butter), x * 1.16, 0.08, z + 0.1)], { p: [x, 0.65, z], swing: 0.4, phase: ph, lift: 0.08 }];
  return assemble([[shell], leg(-0.62, 0.8, 0), leg(0.62, 0.8, Math.PI), leg(-0.62, -0.85, Math.PI), leg(0.62, -0.85, 0),
    [[tube([[0, 0.78, 1.15], [0, 0.95, 1.5], [0, 1.5, 1.66], [0, 1.72, 1.9], [0, 1.6, 2.14], [0, 1.42, 2.18]], 0.085, PAL.butter, 8, 18), at(drum(0.11, 0.08, PAL.butter, 10), 0, 1.4, 2.18), beamGeo(V(-0.26, 1.66, 1.72), V(0.26, 1.66, 1.72), 0.05, PAL.butter), ball(0.08, PAL.brick, -0.28, 1.66, 1.72), ball(0.08, PAL.powder, 0.28, 1.66, 1.72)], { p: [0, 0.85, 1.2], head: true, gesture: 0.35 }],
    [[ball(0.075, WARM, -0.1, 1.72, 2.02, [1, 1, 1], 7), ball(0.075, WARM, 0.1, 1.72, 2.02, [1, 1, 1], 7)], { p: [0, 0.85, 1.2], head: true, gesture: 0.35, lit: 2 }], [[tube([[0, 0.7, -1.4], [0.1, 0.55, -1.7], [0, 0.35, -1.85]], 0.03, PAL.steel, 5, 6), ball(0.08, PAL.dark, 0, 0.32, -1.85, [1, 1, 1], 6)], { p: [0, 0.7, -1.35], swing: 0.3 }]]);
}
export interface Kind { make(): BufferGeometry; speed: number; /** Metres per full stride. */ stride: number; /** Radius it keeps clear; how high its load sits; how tall. */ r: number; load: number; tall: number; sway: number; bow: number; colors: readonly ColorRepresentation[]; voice: number }
const W = '#ffffff';
export const KINDS = {
  heron: { make: heron, speed: 1.5, stride: 2.6, r: 0.6, load: 2.85, tall: 4.8, sway: 0.02, bow: 0.1, colors: [W, '#ffe9d9', '#e6efff'], voice: 52 },
  washer: { make: washer, speed: 1.1, stride: 0.9, r: 0.65, load: 1.54, tall: 1.5, sway: 0.09, bow: 0.16, colors: [W, '#ffe6d8', '#dff2ea', '#dfe9ff'], voice: 48 },
  sweeper: { make: sweeper, speed: 2.6, stride: 0.3, r: 0.32, load: 0.36, tall: 0.5, sway: 0.05, bow: 0.12, colors: [PAL.mint, PAL.rose, PAL.butter, PAL.powder, PAL.cream], voice: 84 },
  bench: { make: bench, speed: 1.7, stride: 1.9, r: 1.5, load: 0.78, tall: 1.5, sway: 0, bow: 0.04, colors: [W, '#ffe9d9'], voice: 57 },
  kettle: { make: kettle, speed: 1.3, stride: 0.55, r: 0.4, load: 1.3, tall: 1.2, sway: 0.07, bow: 0.12, colors: [PAL.mint, PAL.rose, PAL.butter, PAL.powder, PAL.white], voice: 72 },
  pillar: { make: pillar, speed: 1.0, stride: 0.7, r: 0.45, load: 1.92, tall: 1.9, sway: 0.08, bow: 0.1, colors: [W, '#ffe2c8', '#d8f0ff', '#ffd2d2'], voice: 55 },
  tortoise: { make: tortoise, speed: 0.8, stride: 1.3, r: 1.3, load: 1.6, tall: 1.9, sway: 0.03, bow: 0.03, colors: [W, '#dff2ea', '#ffe6d8'], voice: 41 },
} satisfies Record<string, Kind>;
export type KindName = keyof typeof KINDS;

/** What they carry to Somebody. Origin at the underside, about 1 to 2.4 m. */
export const LOADS = {
  door: () => merge([at(rbox(1.05, 2.15, 0.1, 0.03, PAL.powder), 0, 0.1, 0, Math.PI / 2, 1, Math.PI / 2), ...[-0.5, 0.5].map((z) => at(rbox(0.7, 0.75, 0.05, 0.03, PAL.cream), 0, 0.17, z, Math.PI / 2, 1, Math.PI / 2)), ball(0.07, PAL.butter, 0.4, 0.22, 0.05)]),
  clock: () => merge([at(paint(new TorusGeometry(0.62, 0.09, 6, 22), PAL.teal), 0, 0.68, 0), at(drum(0.6, 0.1, PAL.white, 22), 0, 0.68, 0, 0, 1, Math.PI / 2), beamGeo(V(0, 0.68, 0.07), V(0.02, 1.1, 0.07), 0.05, PAL.ink), beamGeo(V(0, 0.68, 0.07), V(0.24, 0.54, 0.07), 0.07, PAL.ink), ...Array.from({ length: 12 }, (_, i) => at(rbox(0.04, i % 3 ? 0.08 : 0.15, 0.02, 0.005, PAL.dark), Math.sin((i / 12) * 6.283) * 0.48, 0.68 + Math.cos((i / 12) * 6.283) * 0.48, 0.06, 0, 1, 0, -(i / 12) * 6.283))]),
  pipe: () => merge([tube([[0, 0.14, -1.3], [0, 0.14, 0.3], [0, 0.3, 0.95], [0, 0.85, 1.05]], 0.13, PAL.rose, 9, 14), at(drum(0.19, 0.1, PAL.steel, 10), 0, 0.14, -1.3, 0, 1, Math.PI / 2), at(drum(0.19, 0.1, PAL.steel, 10), 0, 0.88, 1.05)]),
  bath: () => merge([at(lathe([[0.01, 0.12], [0.5, 0.14], [0.66, 0.35], [0.74, 0.72], [0.82, 0.76], [0.82, 0.7], [0.72, 0.66], [0.62, 0.3], [0.45, 0.06], [0.01, 0.04]], 14, PAL.white), 0, 0, 0, 0, [0.72, 1, 1.3]), ...[-1, 1].map((z) => tube([[0, 0.7, z * 0.95], [0, 0.95, z * 1.0], [0, 0.95, z * 0.8]], 0.05, PAL.butter, 6, 6))]),
};
