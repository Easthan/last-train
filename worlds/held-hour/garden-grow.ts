/** Living things of the Long Garden: whole lives in one day, grown, blossomed, stripped and felled in the vertex shader. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshDepthMaterial, MeshLambertMaterial, Quaternion, RGBADepthPacking, Vector3, type ColorRepresentation, type Material } from 'three';
import { clamp, fbm3, lerp, rng, smooth, type Rng } from '../../src/core';
import { GROUPS, type Hours } from './hours';

type P3 = [number, number, number];
/** What a corner belongs to. Wood stands and topples, leaves open and fall, cores fill the crown, lamps glow. */
export const KIND = { wood: 0, leaf: 1, core: 2, lamp: 3 } as const;

/** Loose triangles with colour, and what each belongs to. */
export class Build {
  P: number[] = []; N: number[] = []; C: number[] = []; V: number[] = []; K: number[] = [];
  kind = 0; seed = 0; piv: P3 = [0, 0, 0]; private col = new Color(); private a = new Vector3(); private b = new Vector3(); private c = new Vector3(); private n = new Vector3();
  constructor(private life = true) {}
  vert(p: ArrayLike<number>, n: ArrayLike<number>) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(this.col.r, this.col.g, this.col.b); if (this.life) { this.V.push(...this.piv); this.K.push(this.kind, this.seed); } }
  paint(c: ColorRepresentation, k = 1) { this.col.set(c).multiplyScalar(k); return this; }
  tri(p: P3, q: P3, r: P3, n?: P3) { let m: ArrayLike<number> = n!; if (!n) { this.a.set(...q).sub(this.b.set(...p)); this.c.set(...r).sub(this.b); this.n.crossVectors(this.a, this.c).normalize(); m = [this.n.x, this.n.y, this.n.z]; } this.vert(p, m); this.vert(q, m); this.vert(r, m); }
  quad(p: P3, q: P3, r: P3, s: P3, n?: P3) { this.tri(p, q, r, n); this.tri(p, r, s, n); }
  box(x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), q = (i: number, j: number, k: number): P3 => { const a = (i * w) / 2, b = (k * d) / 2; return [x + a * c + b * s, y + (j * h) / 2, z - a * s + b * c]; };
    this.quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)); this.quad(q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1)); this.quad(q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1)); this.quad(q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)); this.quad(q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)); this.quad(q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1));
  }
  /** Turned shape: [radius, height] from the bottom up. */
  turn(x: number, y: number, z: number, prof: [number, number][], sides: number, color?: (i: number) => ColorRepresentation) {
    for (let i = 0; i < prof.length - 1; i++) { if (color) this.paint(color(i)); const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l;
      for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2, b = ((j + 1) / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), A: P3 = [x + ca * r0, y + y0, z + sa * r0], B: P3 = [x + cb * r0, y + y0, z + sb * r0], D: P3 = [x + ca * r1, y + y1, z + sa * r1], E: P3 = [x + cb * r1, y + y1, z + sb * r1], na: P3 = [ca * nr, ny, sa * nr], nb: P3 = [cb * nr, ny, sb * nr];
        this.vert(A, na); this.vert(D, na); this.vert(E, nb); this.vert(A, na); this.vert(E, nb); this.vert(B, nb); } }
  }
  /** Tapering limb through points. */
  tube(pts: Vector3[], rad: number[], sides: number, c1: ColorRepresentation, c2: ColorRepresentation = c1) {
    const ring: P3[][] = [], nor: P3[][] = [], d = new Vector3(), u = new Vector3(), v = new Vector3(), k1 = new Color(c1), k2 = new Color(c2);
    pts.forEach((p, i) => { d.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); u.set(0.31, 0.12, 0.94).cross(d).normalize(); v.crossVectors(d, u); const R: P3[] = [], M: P3[] = []; for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), n: P3 = [u.x * x + v.x * y, u.y * x + v.y * y, u.z * x + v.z * y], r = rad[i] * (1 + 0.1 * Math.sin(a * 3 + i)); M.push(n); R.push([p.x + n[0] * r, p.y + n[1] * r, p.z + n[2] * r]); } ring.push(R); nor.push(M); });
    for (let i = 0; i < pts.length - 1; i++) { this.col.copy(k1).lerp(k2, i / Math.max(1, pts.length - 2)); for (let j = 0; j < sides; j++) { this.vert(ring[i][j], nor[i][j]); this.vert(ring[i][j + 1], nor[i][j + 1]); this.vert(ring[i + 1][j + 1], nor[i + 1][j + 1]); this.vert(ring[i][j], nor[i][j]); this.vert(ring[i + 1][j + 1], nor[i + 1][j + 1]); this.vert(ring[i + 1][j], nor[i + 1][j]); } }
  }
  /** Vertices that are not leaves. They come first, so far trees and shadows can draw fewer leaves. */
  solidCount = 0;
  private sort() {
    const n = this.K.length / 2, rest: number[] = [], leaf: number[] = []; for (let i = 0; i < n; i++) (this.K[i * 2] === KIND.leaf ? leaf : rest).push(i); this.solidCount = rest.length;
    const q = leaf.length / 6, order = Array.from({ length: q }, (_, i) => i).sort((a, b) => ((a * 0.618034) % 1) - ((b * 0.618034) % 1)); for (const k of order) for (let j = 0; j < 6; j++) rest.push(leaf[k * 6 + j]);
    const pick = (a: number[], s: number) => { const o = new Array<number>(a.length); rest.forEach((v, i) => { for (let j = 0; j < s; j++) o[i * s + j] = a[v * s + j]; }); return o; }; this.P = pick(this.P, 3); this.N = pick(this.N, 3); this.C = pick(this.C, 3); this.V = pick(this.V, 3); this.K = pick(this.K, 2);
  }
  geometry(sort = false): BufferGeometry {
    if (sort) this.sort(); const g = new BufferGeometry(); g.userData.solid = this.solidCount; g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 3));
    if (this.life) { g.setAttribute('aPiv', new BufferAttribute(new Float32Array(this.V), 3)); g.setAttribute('aK', new BufferAttribute(new Float32Array(this.K), 2)); } return g;
  }
  /** One cloud of leaves with a dark heart. n is how many leaves. */
  cluster(c: Vector3, r: number, flat: number, n: number, size: number, q: Rng, heart: Vector3) {
    const d = new Vector3(), e = new Vector3(), f = new Vector3(), nor = new Vector3(), t = (1 + Math.sqrt(5)) / 2;
    this.kind = KIND.core; this.seed = q(); this.piv = [c.x, c.y, c.z]; const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(([x, y, z]) => { d.set(x, y, z).normalize(); const k = r * 0.74 * q.range(0.8, 1.12); return { p: [c.x + d.x * k, c.y + d.y * k * flat, c.z + d.z * k] as P3, n: [d.x, d.y, d.z] as P3 }; });
    this.paint('#ffffff', 0.7); for (const [i, j, k] of [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]) { this.vert(V[i].p, V[i].n); this.vert(V[j].p, V[j].n); this.vert(V[k].p, V[k].n); }
    this.kind = KIND.leaf;
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + q() * 0.5, s = Math.sqrt(1 - y * y); d.set(Math.cos(a) * s, y, Math.sin(a) * s); const k = r * q.range(0.74, 1.02), p: P3 = [c.x + d.x * k, c.y + d.y * k * flat, c.z + d.z * k]; this.seed = q(); this.piv = p;
      nor.set(p[0], p[1], p[2]).sub(heart).normalize().multiplyScalar(0.6).add(d).normalize(); const N: P3 = [nor.x, nor.y, nor.z];
      e.set(q() - 0.5, q() - 0.5, q() - 0.5).addScaledVector(d, 0.15).cross(d).normalize(); f.crossVectors(d, e).addScaledVector(d, q.range(-0.7, 0.5)).normalize(); const L = size * q.range(0.75, 1.3), W = L * 0.52; this.paint('#ffffff', q.range(0.78, 1.16) * lerp(0.8, 1.08, (d.y + 1) / 2));
      const A: P3 = [p[0] - f.x * L, p[1] - f.y * L, p[2] - f.z * L], B: P3 = [p[0] + e.x * W, p[1] + e.y * W, p[2] + e.z * W], C: P3 = [p[0] + f.x * L, p[1] + f.y * L, p[2] + f.z * L], D: P3 = [p[0] - e.x * W, p[1] - e.y * W, p[2] - e.z * W]; this.quad(A, B, C, D, N);
    }
    this.kind = KIND.wood; this.piv = [0, 0, 0];
  }
}

/** Hours after 4.5, when everything here is seed: 7.5 is noon, 14.3 the held hour, 17 night. */
const LIFE = (group: number, full: number) => /* glsl */ `
attribute vec3 aPiv; attribute vec2 aK; attribute vec2 aI; uniform float uHours[${GROUPS}]; varying float vLf;
float grN(){ return mod(uHours[${group}] - 4.5 + aI.x, 24.); }
void grow(inout vec3 p, inout vec3 nn){
  float n = grN(), g = smoothstep(-.4, ${full.toFixed(1)}, n) * smoothstep(0., .5, n), s = aK.y; vec3 sc = vec3(g*(.45+.55*g), g, g*(.45+.55*g));
  if (aK.x > .5 && aK.x < 2.5) {
    vec3 c = aPiv*sc, d = p - aPiv; float heart = step(1.5, aK.x), open = smoothstep(2.2+s*1.6, ${(full * 0.62).toFixed(1)}+s*2.2, n), f = clamp((n - 15. - s*2.) / 1.2, 0., 1.);
    open *= mix(1. - smoothstep(20.+s, 22.+s, n), 1. - smoothstep(15., 16.6, n), heart);
    if (heart < .5) { float w = f*f; c.y = mix(c.y, .07 + s*.12, w); c.xz += vec2(sin(s*91.+f*4.), cos(s*57.+f*3.)) * w * (1.2 + aPiv.y*.13); d.y *= 1. - .85*w; d.xz = mat2(cos(f*5.), sin(f*5.), -sin(f*5.), cos(f*5.)) * d.xz; nn = normalize(mix(nn, vec3(0.,1.,0.), w)); }
    p = c + d*open*mix(.6, 1., g);
  } else {
    p *= sc; float t = clamp((n - 17.3 - s*.2 - aI.y*.7) / 1.1, 0., 1.), a = t*t*(1.52 + .12*sin(t*9.)*(1.-t)), q = aI.y*6.2831853; vec3 ax = vec3(cos(q), 0., sin(q)); float co = cos(a), si = sin(a);
    p = p*co + cross(ax, p)*si + ax*dot(ax, p)*(1.-co); nn = nn*co + cross(ax, nn)*si + ax*dot(ax, nn)*(1.-co); float rot = smoothstep(20.5, 23.2, n); p *= 1. - .75*rot; p.y -= rot*rot*2.5; p *= step(n, 23.3);
  }
}`;
function patch<T extends Material>(m: T, H: Hours, group: number, full: number, cols: [string, string, string] | null): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uHours = H.uH; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LIFE(group, full) + (cols ? 'uniform vec3 uBloom, uLeaf, uGold;' : ''));
    if (!cols) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 grD = vec3(0.,1.,0.); vLf = 0.; grow(transformed, grD);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLf;'); return; }
    s.uniforms.uBloom = { value: new Color(cols[0]) }; s.uniforms.uLeaf = { value: new Color(cols[1]) }; s.uniforms.uGold = { value: new Color(cols[2]) };
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 grP = position; grow(grP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = grP;').replace('#include <color_vertex>', `#include <color_vertex>
      vLf = aK.x > 2.5 ? 2. : (aK.x > .5 ? 1. : 0.); if (aK.x > .5 && aK.x < 1.5) { float n = grN(), s = aK.y; vec3 c = mix(uBloom*(.9+.25*s), uLeaf*(.75+.5*s), smoothstep(4.9+s*1.1, 6.4+s*1.2, n)); c = mix(c, uGold*(.8+.4*s), smoothstep(9.+s*3., 16.5+s*2., n)*.85); vColor.rgb = c*color.rgb; } if (aK.x > 1.5 && aK.x < 2.5) { float n = grN(); vec3 c = mix(uBloom*.8, uLeaf*.9, smoothstep(5.5, 7.2, n)); vColor.rgb = mix(c, uGold*.85, smoothstep(10., 17., n)*.8)*color.rgb; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLf;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_FOG
      if (vLf > .5 && vLf < 1.5) totalEmissiveRadiance += diffuseColor.rgb * ltSunColor * .34 * pow(max(dot(normalize(vLtRel), ltSunDir), 0.), 3.);
      #endif
      if (vLf > 1.5) totalEmissiveRadiance += diffuseColor.rgb * 1.8;`);
  };
  m.customProgramCacheKey = () => `hh-grow${group}-${full}${cols ? '' : 'd'}`; return m;
}
export interface Spot { p: Vector3; ry: number; s: number; shift?: number; fall?: number }
/** Many trees of one kind. Two draw calls with the shadow. */
export function grove(H: Hours, g: BufferGeometry, spots: Spot[], cols: [string, string, string], group = 0, full = 7.5): InstancedMesh {
  const m = new InstancedMesh(g, patch(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), H, group, full, cols), spots.length), I = new Float32Array(spots.length * 2), M = new Matrix4(), Q = new Quaternion(), U = new Vector3(0, 1, 0);
  spots.forEach((o, i) => { m.setMatrixAt(i, M.compose(o.p, Q.setFromAxisAngle(U, o.ry), new Vector3(o.s, o.s, o.s))); I.set([o.shift ?? 0, o.fall ?? 0], i * 2); }); g.setAttribute('aI', new InstancedBufferAttribute(I, 2));
  m.customDepthMaterial = patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }), H, group, full, null); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.userData.noCollide = true;
  // Leaves drawn: all when near, a third when far, a quarter in the shadow.
  const all = g.getAttribute('position').count, hard = g.userData.solid as number, part = (k: number) => hard + Math.round(((all - hard) * k) / 6) * 6; let now = all; m.userData.lod = (near: boolean) => { now = near ? all : part(0.34); g.setDrawRange(0, now); m.castShadow = near; };
  m.onBeforeShadow = () => { g.setDrawRange(0, part(0.25)); }; m.onAfterShadow = () => { g.setDrawRange(0, now); }; return m;
}

const BARK = '#7d5548', BARK2 = '#a8776a';
export type TreeStyle = 'round' | 'tier' | 'spire';
/** A garden tree. The three styles have three silhouettes: a cloud, a stack of dials, a flame. */
export function treeGeo(style: TreeStyle, seed: number, rich: number): BufferGeometry {
  const b = new Build(), q = rng(seed), V = (x: number, y: number, z: number) => new Vector3(x, y, z), n = (k: number) => Math.round(k * rich);
  const limb = (from: Vector3, to: Vector3, r0: number, r1: number, sag = 0.4) => { const pts: Vector3[] = [], rad: number[] = []; for (let i = 0; i <= 3; i++) { const t = i / 3, p = from.clone().lerp(to, t); p.y += Math.sin(t * Math.PI) * sag; pts.push(p); rad.push(lerp(r0, r1, t)); } b.seed = 0; b.tube(pts, rad, 5, BARK, BARK2); };
  if (style === 'round') {
    const heart = V(0, 5.6, 0), stem = [V(0, -0.3, 0), V(0.12, 0.5, 0.05), V(-0.1, 1.8, 0.1), V(0.15, 3.2, -0.05)]; b.tube(stem, [0.62, 0.36, 0.27, 0.24], 8, BARK, BARK2);
    for (let i = 0; i < 13; i++) { const y = 1 - (1.45 * (i + 0.4)) / 13, a = i * 2.4 + 0.4, r = Math.sqrt(1 - y * y) * 2.7, c = V(Math.cos(a) * r, 5.5 + y * 2.4, Math.sin(a) * r); if (i % 2 === 0) limb(V(0.1, 2.9, 0), c, 0.17, 0.05); b.cluster(c, q.range(1.15, 1.55), 0.86, n(60), 0.34, q, heart); }
  } else if (style === 'tier') {
    const pts = [V(0, -0.3, 0), V(0.25, 1.2, 0.1), V(-0.25, 2.9, -0.15), V(0.3, 4.6, 0.1), V(0, 6.3, 0)]; b.tube(pts, [0.5, 0.3, 0.24, 0.17, 0.08], 7, BARK, BARK2);
    for (const [y, r, ox, oz, k] of [[3.1, 2.7, 0.9, 0.5, 6], [4.6, 2.2, -0.8, -0.5, 5], [5.8, 1.6, 0.35, 0.2, 4], [6.8, 0.8, 0, 0, 1]]) for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2 + y, c = V(ox + Math.cos(a) * r * (k > 1 ? 0.62 : 0), y + q.range(-0.08, 0.08), oz + Math.sin(a) * r * (k > 1 ? 0.62 : 0)); if (k > 1) limb(V(0, y - 0.9, 0), c, 0.1, 0.03, 0.1); b.cluster(c, r * 0.58, 0.32, n(48), 0.31, q, V(ox, y - 1.4, oz)); }
  } else {
    b.tube([V(0, -0.3, 0), V(0.05, 3, 0), V(-0.05, 8, 0.05), V(0, 12.4, 0)], [0.42, 0.24, 0.16, 0.04], 6, BARK, BARK2);
    for (let i = 0; i < 13; i++) { const t = i / 12, a = i * 2.4, r = Math.sin(Math.pow(t, 0.75) * 2.7 + 0.35) * 0.62; b.cluster(V(Math.cos(a) * r, 1.9 + t * 11, Math.sin(a) * r), lerp(1.2, 0.5, Math.pow(t, 1.6)), 1.35, n(46), 0.3, q, V(0, 1.9 + t * 10, 0)); }
  }
  return b.geometry(true);
}

// ------------------------------------------------------------ the Day Tree
export const BIG = { deck: 22.2, inner: 3.15, rise: 3.2, start: 0.75, rail: 7.6, view: -1.83 };
export const stairAngle = (y: number) => BIG.start + (y / BIG.rise) * Math.PI * 2;
export const BIG_END = stairAngle(BIG.deck);
/** 35 m of tree with a stair up the hollow and a deck in the crown. solid holds the simple shapes you touch. */
export function bigTree(rich: number): { geo: BufferGeometry; solid: BufferGeometry } {
  const b = new Build(), s = new Build(false), q = rng(4077), A = 48, rowH = BIG.deck / 32, Ri = BIG.inner, Y = BIG.deck, TAU = Math.PI * 2;
  const R = (a: number, y: number) => lerp(5.2, 4, smooth(0, 8, y)) + 1.5 * Math.pow(Math.max(0, Math.cos(a * 3.5 + 1.2)), 2) * Math.exp(-y / 1.7) + 0.2 * Math.sin(a * 11 + y * 0.25) * (0.6 + 0.4 * Math.sin(y * 0.5 + a)) + 0.35 * fbm3(Math.cos(a) * 1.4, y * 0.12, Math.sin(a) * 1.4, 3, 5) + 0.5 * smooth(17, Y, y);
  const at = (r: number, a: number, y: number): P3 => [Math.cos(a) * r, y, Math.sin(a) * r];
  // Knot-holes, each where the stair passes with the thing worth seeing outside it.
  const holes: { a: number; y: number }[] = []; for (const [turn, want] of [[0, Math.PI], [1, BIG.view], [2, 2.2], [3, Math.PI], [4, BIG.view], [5, 0.6]]) holes.push({ a: want, y: BIG.rise * (turn + ((((want - BIG.start) / TAU) % 1) + 1) % 1) + 1.55 });
  const open = (i: number, j: number) => { const a = ((i + 0.5) / A) * TAU, y = (j + 0.5) * rowH, w = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(w) < 0.39 && y < 2.75) return true; return holes.some((h) => Math.abs(Math.atan2(Math.sin(a - h.a), Math.cos(a - h.a))) < 0.2 && Math.abs(y - h.y) < 0.75); };
  const rows = 32, bark = new Color(), dark = new Color('#5d3d3a'), lite = new Color('#b98672');
  for (let j = 0; j < rows; j++) for (let i = 0; i < A; i++) {
    if (open(i, j)) continue; const a0 = (i / A) * TAU, a1 = ((i + 1) / A) * TAU, y0 = j * rowH - (j ? 0 : 0.6), y1 = (j + 1) * rowH, am = (a0 + a1) / 2;
    const p = at(R(a0, y0), a0, y0), p1 = at(R(a1, y0), a1, y0), r1 = at(R(a1, y1), a1, y1), r0 = at(R(a0, y1), a0, y1);
    const gn = (a: number, y: number): P3 => { const e = 0.05, d = (R(a + e, y) - R(a - e, y)) / (2 * e) / R(a, y), dy = (R(a, y + 0.2) - R(a, y - 0.2)) / 0.4, c = Math.cos(a), si = Math.sin(a), x = c + d * si, z = si - d * c, l = Math.hypot(x, dy, z); return [x / l, -dy / l, z / l]; };
    bark.copy(dark).lerp(lite, clamp((R(am, y0) - lerp(4.8, 3.8, smooth(0, 8, y0))) * 1.1 + 0.25 + 0.2 * fbm3(am * 6, y0 * 0.4, 1, 2, 9))); b.paint(bark);
    b.vert(p, gn(a0, y0)); b.vert(r0, gn(a0, y1)); b.vert(r1, gn(a1, y1)); b.vert(p, gn(a0, y0)); b.vert(r1, gn(a1, y1)); b.vert(p1, gn(a1, y0));
    const n0: P3 = [-Math.cos(a0), 0, -Math.sin(a0)], n1: P3 = [-Math.cos(a1), 0, -Math.sin(a1)], q0 = at(Ri, a0, y0), q1 = at(Ri, a1, y0), q2 = at(Ri, a1, y1), q3 = at(Ri, a0, y1); b.paint(j % 2 ? '#c08a64' : '#b47e5c', 0.9 + 0.1 * (i % 2)); b.vert(q0, n0); b.vert(q1, n1); b.vert(q2, n1); b.vert(q0, n0); b.vert(q2, n1); b.vert(q3, n0);
    b.paint('#d8a878'); if (open((i + 1) % A, j)) b.quad(p1, q1, q2, r1); if (open((i + A - 1) % A, j)) b.quad(p, r0, q3, q0); if (j < rows - 1 && open(i, j + 1)) b.quad(r0, r1, q2, q3); if (j && open(i, j - 1)) b.quad(p, q0, q1, p1);
    s.quad(at(4.1, a0, y0), at(4.1, a0, y1), at(4.1, a1, y1), at(4.1, a1, y0)); s.quad(q0, q1, q2, q3); if (open((i + 1) % A, j)) s.quad(at(4.1, a1, y0), q1, q2, at(4.1, a1, y1)); if (open((i + A - 1) % A, j)) s.quad(at(4.1, a0, y0), at(4.1, a0, y1), q3, q0);
  }
  // Brass settings round the knot-holes and the door.
  const ring = (pts: Vector3[], r: number, c: string) => b.tube(pts, pts.map(() => r), 5, c);
  for (const h of holes) { const pts: Vector3[] = []; for (let i = 0; i <= 18; i++) { const t = (i / 18) * TAU, a = h.a + Math.cos(t) * 0.23; pts.push(new Vector3(...at(R(a, h.y) + 0.06, a, h.y + Math.sin(t) * 0.92))); } ring(pts, 0.13, '#c8963e'); }
  { const pts: Vector3[] = []; for (let i = 0; i <= 20; i++) { const t = i / 20, a = 0.42 * (t < 0.3 ? -1 : t > 0.7 ? 1 : -Math.cos(((t - 0.3) / 0.4) * Math.PI)), y = t < 0.3 ? (t / 0.3) * 2.5 : t > 0.7 ? ((1 - t) / 0.3) * 2.5 : 2.5 + Math.sin(((t - 0.3) / 0.4) * Math.PI) * 0.7; pts.push(new Vector3(...at(Math.max(R(a, y), 4.9) + 0.05, a, y))); } ring(pts, 0.17, '#c8963e'); }
  // Stair: drawn as steps, walked as a ramp.
  const N = Math.round(Y / 0.2), step = (Y / N); for (let i = 0; i < N; i++) { const y = (i + 1) * step, a0 = stairAngle(i * step), a1 = stairAngle((i + 1) * step) + 0.03, t = 0.13, i0 = at(0.3, a0, y), o0 = at(Ri + 0.05, a0, y), o1 = at(Ri + 0.05, a1, y), i1 = at(0.3, a1, y), d = (p: P3): P3 => [p[0], p[1] - t, p[2]]; b.paint(i % 2 ? '#e6cfa4' : '#d3b184'); b.quad(i0, i1, o1, o0, [0, 1, 0]); b.paint('#c98f68'); b.quad(d(i0), d(o0), d(o1), d(i1), [0, -1, 0]); b.paint('#efe4cc'); b.quad(i0, o0, d(o0), d(i0));
    const h = (k: number, r: number) => at(r, stairAngle(k * step), k * step + 0.04); s.quad(h(i, 0.2), h(i + 1, 0.2), h(i + 1, Ri), h(i, Ri)); }
  b.paint('#c8963e'); b.turn(0, 0, 0, [[0.34, 0], [0.34, Y + 1], [0.5, Y + 1.1], [0.42, Y + 1.5], [0, Y + 1.7]], 10); s.turn(0, 0, 0, [[0.34, 0], [0.34, Y + 1.5]], 8);
  b.paint('#c79a72'); b.turn(0, 0.03, 0, [[Ri + 0.1, 0], [0, 0.01]], 24);
  for (let i = 0; i < 9; i++) { const y = 2.6 + i * 2.3, a = stairAngle(y - 1.8), p = at(Ri - 0.22, a, y); b.kind = KIND.lamp; b.paint('#ffc070'); b.turn(p[0], p[1], p[2], [[0, -0.16], [0.13, -0.05], [0.13, 0.08], [0, 0.17]], 7); b.kind = KIND.wood; }
  // Deck, landing and rail.
  for (let i = 0; i < 56; i++) { const a0 = (i / 56) * TAU, a1 = ((i + 1) / 56) * TAU, r0 = Ri - 0.12, r1 = BIG.rail + 0.25, A0 = at(r0, a0, Y), A1 = at(r0, a1, Y), B0 = at(r1, a0, Y), B1 = at(r1, a1, Y), lo = (p: P3): P3 => [p[0], p[1] - 0.22, p[2]]; b.paint(i % 2 ? '#c99a6c' : '#b98659'); b.quad(A0, A1, B1, B0, [0, 1, 0]); b.paint('#7a4f40'); b.quad(lo(A0), lo(B0), lo(B1), lo(A1), [0, -1, 0]); b.paint('#efe4cc'); b.quad(B0, B1, lo(B1), lo(B0)); b.quad(A1, A0, lo(A0), lo(A1)); s.quad(A0, A1, B1, B0);
    const g0 = at(BIG.rail, a0, Y), g1 = at(BIG.rail, a1, Y), up = (p: P3): P3 => [p[0], p[1] + 1.15, p[2]]; s.quad(g0, up(g0), up(g1), g1); b.paint('#c8963e'); b.tube([new Vector3(...up(g0)), new Vector3(...up(g1))], [0.07, 0.07], 5, '#c8963e'); if (i % 4 === 0) b.turn(g0[0], Y, g0[2], [[0.09, 0], [0.05, 0.5], [0.1, 0.62], [0.05, 0.74], [0.05, 1.15]], 6); }
  for (let i = 0; i < 6; i++) { const a0 = BIG_END + i * 0.1, a1 = a0 + 0.1, c: P3[] = [at(0.3, a0, Y), at(0.3, a1, Y), at(Ri, a1, Y), at(Ri, a0, Y)]; b.paint('#d3b184'); b.quad(c[0], c[1], c[2], c[3], [0, 1, 0]); s.quad(c[0], c[1], c[2], c[3]); }
  // A bench that looks at the great face.
  for (let i = 0; i < 8; i++) { const a = BIG.view + (i - 3.5) * 0.09, p = at(6.1, a, Y + 0.42); b.paint(i % 2 ? '#a9643f' : '#b87248'); b.box(p[0], p[1], p[2], 0.7, 0.1, 0.57, -a); if (i % 7 === 0) { b.paint('#8a5f2c'); b.box(p[0], Y + 0.2, p[2], 0.5, 0.4, 0.1, -a); } }
  // Limbs, and the crown they carry. The west and north are left open for the view.
  const exit = Math.atan2(Math.sin(BIG_END + 0.2), Math.cos(BIG_END + 0.2)), heart = new Vector3(0, 25, 0); const limbs: number[] = []; for (let i = 0; i < 7; i++) { let a = BIG.view + Math.PI / 7 + (i / 7) * TAU; const d = Math.atan2(Math.sin(a - exit), Math.cos(a - exit)); if (Math.abs(d) < 0.32) a += d < 0 ? -0.3 : 0.3; limbs.push(a); }
  const V = (r: number, a: number, y: number) => new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  for (const [i, a] of limbs.entries()) { const w = 0.14 * (i % 2 ? 1 : -1), path = [V(3.7, a, 20.6), V(4.3, a + w * 0.3, 23), V(5.6, a + w, 25.6), V(8.2, a + w * 1.6, 28.4), V(11, a + w * 2, 30.4)]; b.tube(path, [0.86, 0.6, 0.5, 0.36, 0.12], 9, '#8d6054', '#b98672'); s.tube(path.slice(0, 3), [0.8, 0.58, 0.48], 6, '#fff'); b.tube([V(5.6, a + w, 25.6), V(4.6, a + w * 3, 29), V(3, a, 32.5)], [0.42, 0.28, 0.08], 6, '#8d6054', '#b98672'); b.tube([V(5.2, a + w, 25), V(8.6, a + 0.35, 26.6), V(12, a + 0.44, 27.2)], [0.36, 0.2, 0.06], 5, '#8d6054', '#b98672'); }
  const cl = Math.round(lerp(30, 46, rich)); for (let i = 0; i < cl; i++) { const t = (i + 0.5) / cl, r = Math.sqrt(t) * 13.6, a = i * 2.39996, y = 34.2 - 6.6 * t * t - 0.6 * q(); b.cluster(V(r, a, y - 0.4), q.range(2.3, 3.3), 0.72, Math.round(120 * rich), 0.5, q, heart); }
  for (let i = 0; i < 13; i++) { const a = BIG.view + 0.75 + (i / 12) * (TAU - 2.35); b.cluster(V(q.range(11, 14), a, q.range(24.4, 27)), q.range(1.7, 2.5), 0.8, Math.round(84 * rich), 0.46, q, heart); }
  // Lanterns hung in the crown by people who liked to read there.
  b.seed = 0; b.piv = [0, 0, 0]; for (let i = 0; i < 16; i++) { const a = i * 2.39996 + 0.3, r = 3.6 + ((i * 0.618) % 1) * 7.6, y = 25.4 + ((i * 0.37) % 1) * 1.3, x = Math.cos(a) * r, z = Math.sin(a) * r; b.kind = KIND.wood; b.paint('#c8963e'); b.box(x, y + 1, z, 0.025, 1.7, 0.025); b.turn(x, y + 0.16, z, [[0.16, 0], [0.05, 0.1], [0, 0.14]], 6); b.kind = KIND.lamp; b.paint('#ffb45e'); b.turn(x, y, z, [[0, -0.2], [0.13, -0.08], [0.15, 0.05], [0.1, 0.17]], 7); } b.kind = KIND.wood;
  s.paint('#fff'); return { geo: b.geometry(true), solid: s.geometry() };
}

// ------------------------------------------------------------ flowers that each keep one hour
export function flowerGeo(): BufferGeometry {
  const b = new Build(); b.kind = 0; b.piv = [0, 0, 0]; for (let i = 0; i < 4; i++) { const a = i * 1.7, c = Math.cos(a), s = Math.sin(a); b.paint(i % 2 ? '#5f8f6e' : '#4d7a62'); b.tri([-s * 0.05, 0, c * 0.05], [s * 0.05, 0, -c * 0.05], [c * 0.3, 0.42 + i * 0.06, s * 0.3], [c * 0.3, 0.9, s * 0.3]); }
  for (const [x, z, h, r] of [[0, 0, 0.72, 0.2], [0.22, 0.1, 0.55, 0.15], [-0.14, 0.2, 0.48, 0.14]]) { b.kind = 0; b.paint('#5f8f6e'); b.piv = [0, 0, 0]; b.tri([x * 0.3 - 0.015, 0, z * 0.3], [x * 0.3 + 0.015, 0, z * 0.3], [x, h, z], [0, 0.8, 0.6]); b.kind = 1; b.piv = [x, h, z]; b.paint('#ffffff'); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, e = 0.55; b.quad([x, h, z], [x + Math.cos(a - e) * r * 0.7, h + 0.07, z + Math.sin(a - e) * r * 0.7], [x + Math.cos(a) * r * 1.15, h + 0.05, z + Math.sin(a) * r * 1.15], [x + Math.cos(a + e) * r * 0.7, h + 0.07, z + Math.sin(a + e) * r * 0.7], [Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35]); } b.paint('#ffd87a'); b.quad([x - r * 0.25, h + 0.07, z], [x, h + 0.07, z + r * 0.25], [x + r * 0.25, h + 0.07, z], [x, h + 0.07, z - r * 0.25], [0, 1, 0]); }
  return b.geometry();
}
/** Each opens within an hour or two of its own hour, so the bloom walks round the beds with the sun. */
export function flowers(H: Hours, g: BufferGeometry, list: { p: Vector3; hour: number; s: number; c: Color }[]): InstancedMesh {
  const mat = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), m = new InstancedMesh(g, mat, list.length), hr = new Float32Array(list.length), tint = new Float32Array(list.length * 3), M = new Matrix4(), Q = new Quaternion(), U = new Vector3(0, 1, 0);
  list.forEach((o, i) => { m.setMatrixAt(i, M.compose(o.p, Q.setFromAxisAngle(U, i * 2.4), new Vector3(o.s, o.s, o.s))); hr[i] = o.hour; o.c.toArray(tint, i * 3); }); g.setAttribute('aHr', new InstancedBufferAttribute(hr, 1)); g.setAttribute('aTint', new InstancedBufferAttribute(tint, 3));
  mat.onBeforeCompile = (s) => { s.uniforms.uHours = H.uH; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aPiv, aTint; attribute vec2 aK; attribute float aHr; uniform float uHours[${GROUPS}]; varying float vOp;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed = aK.x > .5 ? aPiv + (transformed - aPiv)*vec3(mix(.22,1.25,op), mix(2.2,1.,op), mix(.22,1.25,op)) : transformed; transformed.y *= .62 + .5*op;`).replace('#include <color_vertex>', '#include <color_vertex>\n float dH = abs(mod(uHours[0] - aHr + 12., 24.) - 12.), op = 1. - smoothstep(.7, 2.6, dH); vOp = op*aK.x; if (aK.x > .5) vColor.rgb *= mix(vec3(.13,.23,.12), aTint*1.05, op);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOp;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vOp * .16;'); };
  mat.customProgramCacheKey = () => 'hh-flower'; m.receiveShadow = true; m.userData.noCollide = true; m.computeBoundingSphere(); return m;
}
