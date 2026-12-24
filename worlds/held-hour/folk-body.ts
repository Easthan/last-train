/** The people of the canyon, turned and painted like the bell-strikers on a town clock. One mesh per build; the pose is worked out on the GPU. */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshDepthMaterial, MeshLambertMaterial, RGBADepthPacking, Sphere, Vector3, type ColorRepresentation, type Material } from 'three';

type P3 = [number, number, number];
/** Which part a corner moves with. */
const B = { coat: 0, head: 1, armL: 2, armR: 3, key: 4, sun: 5, lamp: 6 } as const;
/** How it is coloured: as painted, by the coat's tint, by the second tint, or lit. */
const T = { plain: 0, coat: 1, trim: 2, lit: 3 } as const;
export type Build = 'striker' | 'lady' | 'elder' | 'keeper' | 'child';
export interface Shape { shoulder: number; hip: number; arm: number; neck: number; height: number }
export const SHAPES: Record<Build, Shape> = {
  striker: { shoulder: 1.72, hip: 1.08, arm: 0.78, neck: 1.83, height: 2.75 }, lady: { shoulder: 1.62, hip: 1.04, arm: 0.74, neck: 1.74, height: 2.3 },
  elder: { shoulder: 1.5, hip: 0.98, arm: 0.7, neck: 1.6, height: 2.1 }, keeper: { shoulder: 1.78, hip: 1.12, arm: 0.8, neck: 1.9, height: 3 }, child: { shoulder: 0.86, hip: 0.56, arm: 0.42, neck: 0.93, height: 1.35 },
};
const ENAMEL = '#f4e9d4', BRASS = '#d09c42', DARK = '#3a2a3c';

class Body {
  P: number[] = []; N: number[] = []; C: number[] = []; K: number[] = []; bone: number = B.coat; tone: number = T.plain; private c = new Color(ENAMEL); constructor(private sides: number) {}
  col(c: ColorRepresentation, k = 1) { this.c.set(c).multiplyScalar(k); return this; }
  v(p: P3, n: P3) { const l = Math.hypot(...n) || 1; this.P.push(...p); this.N.push(n[0] / l, n[1] / l, n[2] / l); this.C.push(this.c.r, this.c.g, this.c.b); this.K.push(this.bone, this.tone); }
  /** A turned form round (x, z), wider one way than the other. Rows are [radius, y, forward, colour, tone]. pleat ripples it. */
  turn(x: number, z: number, rows: [number, number, number?, ColorRepresentation?, number?][], wide = 1, deep = 1, pleat = 0, sides = this.sides, tilt = 0) {
    const st = Math.sin(tilt), sg = rows[rows.length - 1][1] >= rows[0][1] ? 1 : -1, pt = (r: number, y: number, f: number, a: number, k: number): P3 => { const q = r * (1 + pleat * k * Math.cos(a * (sides / 2))); const X = Math.cos(a) * q * wide, Z = Math.sin(a) * q * deep - f; return [x + X, y + X * st, z + Z]; };
    for (let i = 0; i < rows.length - 1; i++) { const [r0, y0, f0 = 0, c, t] = rows[i], [r1, y1, f1 = 0] = rows[i + 1]; if (c) this.col(c); if (t !== undefined) this.tone = t; const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (sg * (y1 - y0)) / l, ny = (-sg * (r1 - r0)) / l, h = rows[rows.length - 1][1] - rows[0][1] || 1, k0 = Math.max(0, 1 - ((y0 - rows[0][1]) / h) * 1.5), k1 = Math.max(0, 1 - ((y1 - rows[0][1]) / h) * 1.5);
      for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2, b = ((j + 1) / sides) * Math.PI * 2, A = pt(r0, y0, f0, a, k0), D = pt(r1, y1, f1, a, k1), E = pt(r1, y1, f1, b, k1), F = pt(r0, y0, f0, b, k0), na: P3 = [Math.cos(a) * nr * deep, ny, Math.sin(a) * nr * wide], nb: P3 = [Math.cos(b) * nr * deep, ny, Math.sin(b) * nr * wide]; if (sg > 0) { this.v(A, na); this.v(D, na); this.v(E, nb); this.v(A, na); this.v(E, nb); this.v(F, nb); } else { this.v(A, na); this.v(E, nb); this.v(D, na); this.v(A, na); this.v(F, nb); this.v(E, nb); } } }
  }
  quad(a: P3, b: P3, c: P3, d: P3) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n: P3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const p of [a, b, c, a, c, d]) this.v(p, n); }
  box(x: number, y: number, z: number, w: number, h: number, d: number) { const q = (i: number, j: number, k: number): P3 => [x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2]; this.quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)); this.quad(q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1)); this.quad(q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1)); this.quad(q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)); this.quad(q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)); }
  geometry() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 3)); g.setAttribute('aB', new BufferAttribute(new Float32Array(this.K), 2)); return g; }
}

/** Faces -z. Feet at y = 0. */
export function bodyGeo(kind: Build, hi: boolean): BufferGeometry {
  const b = new Body(hi ? 14 : 9), S = SHAPES[kind], H = S.hip, W = S.shoulder, n = S.neck, child = kind === 'child', k = child ? 0.56 : 1;
  // A brass foot that runs in the groove, then the coat, turned in one piece.
  b.turn(0, 0, [[0.24 * k, 0, 0, '#8a5f2c'], [0.27 * k, 0.03], [0.22 * k, 0.08, 0, BRASS], [0.08 * k, 0.1], [0.08 * k, 0.2]], 1, 1, 0, 10);
  const hem = kind === 'lady' ? 0.5 : kind === 'keeper' ? 0.44 : child ? 0.27 : 0.37, waist = kind === 'elder' ? 0.27 : kind === 'lady' ? 0.185 : child ? 0.15 : 0.22;
  b.turn(0, 0, [[hem * 0.8, 0.1, 0, DARK, T.plain], [hem, 0.09, 0, '#ffffff', T.trim], [hem * 0.985, 0.17, 0, '#ffffff', T.coat], [hem * 0.86, H * 0.45, 0, '#f2eef0'], [waist * 1.3, H * 0.86, 0.01, '#ffffff'], [waist, H * 1.06, 0.01, BRASS, T.plain], [waist * 1.02, H * 1.12, 0.01, '#ffffff', T.coat], [0.255 * k, W - 0.16 * k, 0.03 * k], [0.25 * k, W - 0.02 * k, 0.02 * k], [0.11 * k, n - 0.03 * k, 0.01], [0.085 * k, n + 0.02 * k, 0, ENAMEL, T.plain], [0.075 * k, n + 0.08 * k]], 1.16, 0.84, kind === 'lady' ? 0.075 : 0.045);
  b.tone = T.trim; b.col('#ffffff');
  if (kind === 'striker') { // Two capes and a high collar.
    b.turn(0, 0, [[0.42, W - 0.34], [0.36, W - 0.16], [0.2, n - 0.05]], 1.2, 0.92, 0.05); b.tone = T.coat; b.turn(0, 0, [[0.36, W - 0.2, 0, '#fff', T.coat], [0.3, W - 0.06], [0.15, n]], 1.2, 0.92, 0.04); b.turn(0, 0, [[0.13, n - 0.06, 0, '#fff', T.trim], [0.17, n + 0.11, -0.02]], 1, 1, 0, 10); }
  else if (kind === 'lady') { b.turn(0, 0, [[0.4, W - 0.26], [0.33, W - 0.08], [0.12, n + 0.02]], 1.12, 0.95, 0.09); }
  else if (kind === 'elder') { b.turn(0, 0, [[0.5, H + 0.02], [0.44, W - 0.3], [0.32, W - 0.05], [0.15, n + 0.02]], 1.05, 0.9, 0.06); }
  else if (kind === 'keeper') { b.turn(0, 0, [[0.4, W - 0.16], [0.42, W - 0.08], [0.17, n + 0.05]], 1.25, 0.95, 0); for (const x of [-0.13, 0.13]) { b.box(x, H * 0.72, -0.33, 0.13, H * 1.05, 0.02); } }
  else { b.turn(0, 0, [[0.2, W - 0.1], [0.13, n + 0.02]], 1.15, 1, 0.08); }
  b.tone = T.plain; b.col(BRASS); if (kind !== 'elder') for (let i = 0; i < (child ? 2 : 4); i++) for (const x of child ? [0] : [-0.075, 0.075]) b.box(x, H * 1.16 + i * 0.1 * k, -(0.245 + (kind === 'lady' ? -0.03 : 0)) * k - i * 0.004, 0.032, 0.032, 0.03);
  // The key in the back, small and always turning.
  b.bone = B.key; { const y = W - 0.34 * k, z = 0.2 * k; b.col(BRASS); b.box(0, y, z + 0.09 * k, 0.035 * k, 0.035 * k, 0.2 * k); const zz = z + 0.21 * k, r = 0.085 * k; for (const e of [-1, 1]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, c = ((i + 1) / 8) * Math.PI * 2, p = (q: number, t: number, d: number): P3 => [e * r * 1.05 + Math.cos(q) * t, y + Math.sin(q) * t, zz + d]; for (const [d, f] of [[0.012, 1], [-0.012, -1]] as const) { const A = p(a, r * 0.45, d), D = p(a, r, d), C = p(c, r, d), E = p(c, r * 0.45, d); f > 0 ? b.quad(A, D, C, E) : b.quad(E, C, D, A); } b.quad(p(a, r, -0.012), p(c, r, -0.012), p(c, r, 0.012), p(a, r, 0.012)); } }
  // Head: an egg of enamel, with only as much face as an egg can bear.
  b.bone = B.head; const hr = child ? 0.13 : 0.142, hy = n + 0.06 * k + hr * 1.2; b.tone = T.plain; const hs = hi ? 14 : 10, rows: [number, number, number?, ColorRepresentation?][] = []; for (let i = 0; i <= 7; i++) { const a = -Math.PI / 2 + (i / 7) * Math.PI; rows.push([Math.cos(a) * hr * (a < 0 ? 0.92 : 1), hy + Math.sin(a) * hr * 1.28, 0, ENAMEL]); } b.turn(0, 0, rows, 0.94, 1, 0, hs);
  const fz = -hr; b.col('#e6d6bb'); b.quad([-0.02 * k, hy - hr * 0.3, fz * 0.97], [0.02 * k, hy - hr * 0.3, fz * 0.97], [0.004, hy + hr * 0.3, fz * 0.98], [-0.004, hy + hr * 0.3, fz * 0.98]); b.quad([0, hy + hr * 0.3, fz * 0.99], [-0.018 * k, hy - hr * 0.3, fz * 0.96], [0, hy - hr * 0.32, fz * 1.17], [0, hy + hr * 0.3, fz * 1.0]); b.quad([0, hy + hr * 0.3, fz * 1.0], [0, hy - hr * 0.32, fz * 1.17], [0.018 * k, hy - hr * 0.3, fz * 0.96], [0, hy + hr * 0.3, fz * 0.99]);
  for (const e of [-1, 1]) { b.col('#5b4148'); const x = e * hr * 0.42, y = hy + hr * 0.18, z = fz * 0.93; b.quad([x + hr * 0.2, y - 0.004, z + 0.012 - (e < 0 ? 0.012 : 0)], [x - hr * 0.2, y - 0.004, z + 0.012 - (e > 0 ? 0.012 : 0)], [x - hr * 0.2, y + 0.008, z + 0.012 - (e > 0 ? 0.012 : 0)], [x + hr * 0.2, y + 0.008, z + 0.012 - (e < 0 ? 0.012 : 0)]); b.col('#eec0a6'); b.quad([x + e * 0.02 + 0.026 * k, hy - hr * 0.32, z + 0.026], [x + e * 0.02 - 0.026 * k, hy - hr * 0.32, z + 0.016], [x + e * 0.02 - 0.02 * k, hy - hr * 0.08, z + 0.012], [x + e * 0.02 + 0.02 * k, hy - hr * 0.08, z + 0.022]); }
  b.col('#c0574a'); b.quad([0.03 * k, hy - hr * 0.62, fz * 0.82], [-0.03 * k, hy - hr * 0.62, fz * 0.82], [-0.018 * k, hy - hr * 0.54, fz * 0.88], [0.018 * k, hy - hr * 0.54, fz * 0.88]);
  const top = hy + hr * 0.62;
  if (kind === 'striker') b.turn(0, 0, [[0.27, top - 0.01, 0, '#fff', T.coat], [0.275, top + 0.015], [0.155, top + 0.03, 0, BRASS, T.plain], [0.158, top + 0.09, 0, '#fff', T.coat], [0.15, top + 0.36], [0.185, top + 0.52], [0.18, top + 0.55], [0, top + 0.57]], 0.92, 1.08);
  else if (kind === 'lady') { b.turn(0, 0, [[0.12, top - 0.02, 0, '#fff', T.trim], [0.42, top - 0.06, 0], [0.43, top - 0.04], [0.17, top + 0.06, 0, '#fff', T.coat], [0.15, top + 0.17], [0.08, top + 0.23], [0, top + 0.24]], 1.05, 0.95, 0, undefined, 0.16); b.col('#fff'); b.tone = T.plain; b.turn(0.1, 0.05, [[0, top + 0.08, 0, '#e27a5c', T.plain], [0.06, top + 0.12], [0.05, top + 0.2], [0, top + 0.22]], 1, 1, 0, 7); b.tone = T.plain; b.turn(0, 0.09, [[0.1, hy - 0.06, 0, DARK], [0.115, hy], [0.06, hy + 0.09]], 1, 1, 0, 8); }
  else if (kind === 'elder') b.turn(0, 0, [[0.25, top + 0.02, 0, '#fff', T.coat], [0.23, top - 0.02], [0.165, top + 0.03, 0, DARK, T.plain], [0.165, top + 0.07, 0, '#fff', T.coat], [0.14, top + 0.17], [0.07, top + 0.22], [0, top + 0.23]], 0.95, 1.1);
  else if (kind === 'keeper') b.turn(0, 0, [[0.19, top - 0.12, 0, '#fff', T.trim], [0.17, top + 0.02, 0, BRASS, T.plain], [0.172, top + 0.06, 0, '#fff', T.coat], [0.12, top + 0.42], [0.06, top + 0.72, -0.02], [0.025, top + 0.86, -0.05, BRASS, T.plain], [0.05, top + 0.9, -0.05], [0, top + 0.98, -0.05]], 1, 1);
  else b.turn(0, 0, [[0.145, top - 0.05, 0, '#fff', T.trim], [0.15, top], [0.13, top + 0.08, 0, '#fff', T.coat], [0.05, top + 0.13], [0.03, top + 0.15, 0, BRASS, T.plain], [0.04, top + 0.19], [0, top + 0.23]]);
  // Arms hang from the shoulder and end in a mitten of enamel.
  for (const e of [-1, 1]) { b.bone = e < 0 ? B.armL : B.armR; const x = e * 0.3 * k, y = W - 0.07 * k, a = S.arm; b.turn(x, 0, [[0, y + 0.07 * k, 0, '#fff', T.coat], [0.075 * k, y + 0.04 * k], [0.082 * k, y - 0.1 * k], [0.07 * k, y - a * 0.5, 0.02 * k], [0.086 * k, y - a * 0.78, 0.055 * k, '#fff', T.trim], [0.088 * k, y - a * 0.86, 0.065 * k, '#fff', T.trim], [0.035 * k, y - a * 0.875, 0.065 * k]], 1, 1, 0, 8); b.turn(x, 0, [[0.04 * k, y - a * 0.85, 0.065 * k, ENAMEL, T.plain], [0.062 * k, y - a * 0.93, 0.075 * k], [0.05 * k, y - a * 1.0, 0.085 * k], [0, y - a * 1.05, 0.09 * k]], 0.8, 1.15, 0, 7); }
  // Folded away until wanted: a parasol in the right hand, a lantern in the left.
  if (kind === 'lady') { b.bone = B.sun; b.tone = T.plain; b.col('#8a5f2c'); b.turn(0, 0, [[0.012, -0.12, 0, '#8a5f2c', T.plain], [0.012, 1.2], [0.03, 1.22, 0, BRASS], [0, 1.36]], 1, 1, 0, 6); const N = 10; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, c = ((i + 1) / N) * Math.PI * 2, m = (a + c) / 2, q = (t: number, r: number, y: number): P3 => [Math.cos(t) * r, y, Math.sin(t) * r]; b.tone = i % 2 ? T.trim : T.plain; b.col(i % 2 ? '#ffffff' : '#f6ead2'); const A = q(a, 0.42, 1.08), C = q(c, 0.42, 1.08), D = q(a, 0.74, 0.9), E = q(c, 0.74, 0.9), F = q(m, 0.68, 0.93), O: P3 = [0, 1.2, 0]; b.quad(O, C, A, O); b.quad(A, C, E, D); b.quad(D, E, F, D); b.quad(O, A, C, O); b.quad(A, D, E, C); } }
  if (kind !== 'child') { b.bone = B.lamp; b.tone = T.plain; b.turn(0, 0, [[0.01, 0, 0, BRASS, T.plain], [0.012, -0.12], [0.07, -0.15], [0.075, -0.17]], 1, 1, 0, 7); b.turn(0, 0, [[0.06, -0.17, 0, '#ffd08a', T.lit], [0.085, -0.25], [0.06, -0.33]], 1, 1, 0, 7); b.turn(0, 0, [[0.07, -0.33, 0, BRASS, T.plain], [0.05, -0.37], [0, -0.37]], 1, 1, 0, 7); }
  return b.geometry();
}

const VERT = /* glsl */ `
attribute vec2 aB; attribute vec4 iA, iB, iC; attribute vec3 iT1, iT2; uniform vec4 uS; varying float vLit;
vec3 fkX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); }
vec3 fkZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x - s*p.y, s*p.x + c*p.y, p.z); }
vec3 fkY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }
// iA: left arm, right arm, nod, turn. iB: lean, sway, sit, lantern. iC: key, parasol, arms out, head tilt. uS: shoulder, hip, arm, neck.
void folk(inout vec3 p, inout vec3 n){
  float id = aB.x, k = uS.x / 1.72; bool arm = id > 1.5 && id < 3.5;
  if (id > 4.5) { float left = step(5.5, id), e = 1. - 2.*left, up = left > .5 ? iA.x : iA.y; vec3 hand = vec3(0., -uS.z*.95, -.075*k); hand = fkX(hand, up); hand = fkZ(hand, e*iC.z) + vec3(e*.3*k, uS.x - .07*k, 0.);
    if (left < .5) { p.xz *= mix(.12, 1., iC.y); p *= step(.02, iC.y); vec3 q = fkX(p, .2*iC.y); n = fkX(n, .2*iC.y); p = q + hand; } else p = p*step(.02, iB.w)*(.6+.4*iB.w) + hand; }
  else if (arm) { float e = id > 2.5 ? 1. : -1., up = e > 0. ? iA.y : iA.x; vec3 s = vec3(e*.3*k, uS.x - .07*k, 0.); p -= s; float bend = clamp((-p.y - uS.z*.45)*3., 0., 1.) * uS.z*.0; p.z -= bend; p = fkZ(fkX(p, up), e*iC.z) + s; n = fkZ(fkX(n, up), e*iC.z); }
  else if (id > 3.5) { vec3 c = vec3(0., uS.x - .34*k, 0.); p = fkZ(p - c, iC.x) + c; n = fkZ(n, iC.x); }
  else if (id > .5) { vec3 c = vec3(0., uS.w, 0.); p -= c; p = fkZ(p, iC.w); n = fkZ(n, iC.w); p = fkX(p, iA.z); n = fkX(n, iA.z); p = fkY(p, iA.w) + c; n = fkY(n, iA.w); }
  if (iB.z > .01) { float T = uS.y*.52, y = p.y; vec3 q = p; if (id < .5 && y < uS.y) { float d = uS.y - y; if (d < T) q = vec3(p.x*.9, uS.y - T + p.z*-.6 - .02, -d + min(p.z, 0.)*.1); else q = vec3(p.x*.8, y, -T + p.z*.5); } else q.y -= T; p = mix(p, q, iB.z); }
  float w = smoothstep(.1, uS.x, p.y); p = mix(p, fkX(p, -iB.x), w); p = mix(p, fkZ(p, iB.y), w);
}`;
function patch<M extends Material>(m: M, S: Shape, depth: boolean): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uS = { value: [S.shoulder, S.hip, S.arm, S.neck] }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT);
    if (depth) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 fN = vec3(0.,1.,0.); vLit = 0.; folk(transformed, fN);'); return; }
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 fP = position; folk(fP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = fP;').replace('#include <color_vertex>', '#include <color_vertex>\n vLit = aB.y > 2.5 ? iB.w : 0.; if (aB.y > .5 && aB.y < 1.5) vColor.rgb *= iT1; else if (aB.y > 1.5 && aB.y < 2.5) vColor.rgb *= iT2;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.,.72,.36) * vLit * 2.4;');
  };
  m.customProgramCacheKey = () => 'hh-folk' + depth; return m;
}
export interface Crowd { mesh: InstancedMesh; A: Float32Array; B: Float32Array; C: Float32Array; M: Float32Array; flush(): void }
export function crowd(kind: Build, count: number, hi: boolean, tints: [Color, Color][], area: Sphere): Crowd {
  const S = SHAPES[kind], g = bodyGeo(kind, hi), m = new InstancedMesh(g, patch(new MeshLambertMaterial({ vertexColors: true }), S, false), count); m.instanceMatrix.setUsage(DynamicDrawUsage);
  const mk = (n: string, size: number, dyn = true) => { const a = new InstancedBufferAttribute(new Float32Array(count * size), size); if (dyn) a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; }, a = mk('iA', 4), b = mk('iB', 4), c = mk('iC', 4), t1 = mk('iT1', 3, false), t2 = mk('iT2', 3, false); tints.forEach(([x, y], i) => { x.toArray(t1.array, i * 3); y.toArray(t2.array, i * 3); });
  m.customDepthMaterial = patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), S, true); m.boundingSphere = area; m.castShadow = m.receiveShadow = true; m.userData.noCollide = true; m.name = 'folk ' + kind;
  return { mesh: m, A: a.array as Float32Array, B: b.array as Float32Array, C: c.array as Float32Array, M: m.instanceMatrix.array as Float32Array, flush() { a.needsUpdate = b.needsUpdate = c.needsUpdate = m.instanceMatrix.needsUpdate = true; } };
}
void Vector3;
