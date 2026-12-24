/**
 * The printed look of Meguri, and the parts every face is built from.
 * Everything that grows knows its season from its bearing, in the shader, so the same tree
 * is in blossom on one side of the mountain and under snow on the other, and the whole year can move.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, IcosahedronGeometry, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, Vector4, type CanvasTexture, type ColorRepresentation, type Material } from 'three';
import { at, displace, drawTexture, glow, merge, paint, painted, rng, shiny, sweep, type V3, type WorldContext } from '../../src/core';
import { CX, CZ } from './layout';

/** Shared by every material here; years.ts drives them. */
export const U = {
  /** How far the seasons have moved round the mountain, in years. */
  uShift: { value: 0 },
  /** Growth of spring, summer, autumn, winter: 0 hidden in the ground, 1 full. */
  uGrow: { value: new Vector4(1, 1, 1, 1) },
  /** Age shown on each face: -1, 0, 1. */
  uAge: { value: new Vector4(0, 0, 0, 0) },
  /** A gust from the bell: x,z centre, radius of the ring, strength. */
  uGust: { value: new Vector4(0, 0, 0, 0) },
  uT: { value: 0 },
};
const HEAD = /* glsl */ `
#ifndef MEG
#define MEG
uniform float uShift, uT; uniform vec4 uGrow, uAge, uGust;
float mBear(vec2 p){ float a = atan(p.y - (${CZ.toFixed(1)}), p.x - (${CX.toFixed(1)})) / 6.2831853; return fract(a + 1.0); }
float mPick(vec4 v, float b){ return b < .25 ? v.x : b < .5 ? v.y : b < .75 ? v.z : v.w; }
/** Weight of each season at a bearing: flat over each face, soft at its edges. */
vec4 mSeason(float b){ float s = fract(b + uShift) * 4.0; vec4 w; for(int i=0;i<4;i++){ float d = abs(s - (float(i)+.5)); d = min(d, 4.0-d); w[i] = 1.0 - smoothstep(.44,.56,d); } return w / max(w.x+w.y+w.z+w.w, .001); }
#endif
`;
type Sh = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };
const inject = (s: Sh) => { Object.assign(s.uniforms, U); };

export type LeafKind = 'blossom' | 'maple' | 'pine' | 'broad' | 'grass';
/** Colours through the year: spring, summer, autumn, winter. */
export const RAMPS: Record<LeafKind, [string, string, string, string]> = {
  blossom: ['#ffc4d2', '#6f9f55', '#d9743a', '#e9eff7'], maple: ['#a9c46a', '#5d8f42', '#e8442a', '#dfe8f2'], pine: ['#4d7d55', '#39704f', '#5b7746', '#8fa9b8'], broad: ['#a5cc6e', '#4f8a48', '#e39a34', '#e2eaf3'], grass: ['#9cc266', '#5a9a50', '#d9a85a', '#dfe7ee'],
};
function clump(kind: LeafKind): CanvasTexture {
  const r = rng('leaf' + kind); return drawTexture(256, 256, (c) => { c.clearRect(0, 0, 256, 256); const n = kind === 'pine' ? 90 : 120;
    for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * (kind === 'pine' ? 0.55 : 1), v = Math.round(150 + 105 * (i / n) * (0.75 + 0.25 * r())); c.fillStyle = `rgb(${v},${v},${v})`; c.save(); c.translate(x, y); c.rotate(r() * 6.283); c.beginPath();
      if (kind === 'blossom') { for (let k = 0; k < 5; k++) { const b = (k / 5) * 6.283; c.moveTo(Math.cos(b) * 7, Math.sin(b) * 7); c.ellipse(Math.cos(b) * 7, Math.sin(b) * 7, 8, 5.6, b, 0, 6.283); } }
      else if (kind === 'maple') { for (let k = 0; k < 14; k++) { const b = (k / 14) * 6.283, q = k % 2 ? 5 : 17 - 3 * Math.abs(Math.sin(b)); c.lineTo(Math.cos(b) * q, Math.sin(b) * q); } }
      else if (kind === 'pine') { c.rotate(-c.getTransform().e * 0); c.lineWidth = 2.6; c.strokeStyle = c.fillStyle as string; for (let k = 0; k < 11; k++) { const b = -Math.PI * (k / 10); c.moveTo(0, 0); c.lineTo(Math.cos(b) * 24, Math.sin(b) * 24); } c.stroke(); c.beginPath(); }
      else c.ellipse(0, 0, 15, 7.5, 0, 0, 6.283);
      c.fill(); c.restore(); } });
}
/** All materials for one visit. */
export function makeMats(ctx: WorldContext) {
  const S = ctx.stream, leaf = {} as Record<LeafKind, MeshLambertMaterial>;
  for (const kind of ['blossom', 'maple', 'pine', 'broad'] as LeafKind[]) {
    const m = new MeshLambertMaterial({ map: S.share(clump(kind)), alphaTest: 0.42, side: DoubleSide, vertexColors: true }), ramp = RAMPS[kind].map((c) => new Color(c)), bare = kind === 'pine' ? 1 : 0.62;
    m.onBeforeCompile = (s) => { inject(s as Sh); (s.uniforms as Record<string, unknown>).uRamp = { value: ramp };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\nuniform vec3 uRamp[4]; varying vec3 vRamp; attribute vec3 hub;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position;
          vec3 mO = vec3(0.); 
          #ifdef USE_INSTANCING
          mO = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz;
          #else
          mO = (modelMatrix * vec4(0.,0.,0.,1.)).xyz;
          #endif
          float mB = mBear(mO.xz), mG = mPick(uGrow, mB); vec4 mS = mSeason(mB);
          transformed = hub + (transformed - hub) * mix(1.0, ${bare.toFixed(2)}, mS.w); transformed *= mG;
          float mTone = .93 + .14 * fract(sin(dot(mO.xz, vec2(12.9, 78.2))) * 437.5);
          vRamp = (uRamp[0]*mS.x + uRamp[1]*mS.y + uRamp[2]*mS.z + uRamp[3]*mS.w) * mTone;
          float mW = sin(uT*1.3 + mO.x*.13 + position.y*.6 + position.x*.8) + .5*sin(uT*3.1 + position.z*1.7 + mO.z*.2);
          float mR = length(mO.xz - uGust.xy) - uGust.z; mW += uGust.w * 9.0 * exp(-mR*mR/260.0) * sin(uT*17.0 + position.x*3.);
          transformed.xz += mW * .035 * vec2(1.,.6) * (1.0 + position.y*.05);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRamp;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vRamp;').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\nnormal = normalize(vNormal);`);
    }; m.customProgramCacheKey = () => 'meg-leaf-' + bare; leaf[kind] = S.share(m);
  }
  /** Painted things that weather: snow settles in winter, moss and wear come with age, and they sink and rise as years turn. */
  const weather = (m: Material, key: string) => { m.onBeforeCompile = (s) => { inject(s as Sh);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\nvarying vec3 vMW; varying vec3 vMN; varying vec2 vMSA;`).replace('#include <begin_vertex>', `vec3 transformed = position;
      vec3 mO; vec4 mP; vec3 mN = normal;
      #ifdef USE_INSTANCING
      mO = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz; mN = mat3(instanceMatrix) * mN;
      float mG = mPick(uGrow, mBear(mO.xz)); transformed *= mG; mP = modelMatrix * instanceMatrix * vec4(transformed,1.);
      #else
      mP = modelMatrix * vec4(position, 1.); 
      #endif
      vMW = mP.xyz; vMN = normalize(mat3(modelMatrix) * mN); float mB = mBear(vMW.xz); vMSA = vec2(mSeason(mB).w, mPick(uAge, mB));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMW; varying vec3 vMN; varying vec2 vMSA;
      float mH(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float mN3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(mH(i),mH(i+vec3(1,0,0)),f.x),mix(mH(i+vec3(0,1,0)),mH(i+vec3(1,1,0)),f.x),f.y),mix(mix(mH(i+vec3(0,0,1)),mH(i+vec3(1,0,1)),f.x),mix(mH(i+vec3(0,1,1)),mH(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float n = mN3(vMW * 1.7) * .6 + mN3(vMW * 6.1) * .4; float g = mN3(vec3(vMW.x*2.2, vMW.y*14., vMW.z*2.2));
        diffuseColor.rgb *= .88 + .2 * n + .08 * g;
        float up = vMN.y; float old = clamp(vMSA.y + .35, 0., 1.35);
        float moss = smoothstep(.62 - old*.25, .9, n + up*.42) * old * .8 * (1.-vMSA.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20,.30,.11)*(.7+.7*n), moss*.85);
        float sn = vMSA.x * smoothstep(.38,.62, up + (n-.5)*.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84,.9,.98), sn); }`);
  }; m.customProgramCacheKey = () => 'meg-w-' + key; return S.share(m); };
  return {
    leaf,
    /** Vertex-painted, soft-edged. */ paint: weather(painted(), 'p') as MeshLambertMaterial,
    /** Vertex-painted, carved-looking facets: rock, timber, roofs. */ flat: weather(painted({ flatShading: true }), 'f') as MeshLambertMaterial,
    /** Vertex-painted, two-sided: cloth, paper, thin roofs. */ cloth: weather(painted({ side: DoubleSide }), 'c') as MeshLambertMaterial,
    /** Vertex-painted light: lamps, windows, embers. Paint with colours; they bloom. */ lamp: S.share((() => { const m = new MeshBasicMaterial({ vertexColors: true }); m.color.setScalar(2.3); return m; })()),
    /** Vermilion lacquer: rare. */ lacquer: S.share(shiny('#c93a22', { roughness: 0.42 })), bronze: S.share(shiny('#6f8f78', { metalness: 0.55, roughness: 0.45 })), ice: S.share(shiny('#b9d8ea', { roughness: 0.12, metalness: 0.05 })),
    glow: (c: ColorRepresentation, k = 2) => S.share(glow(c, k)),
  };
}
export type Mats = ReturnType<typeof makeMats>;

// ---------- parts ----------
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const C = { wood: '#7a5638', dark: '#3d2c24', pale: '#c9a878', char: '#2c2a2e', stone: '#8d8c86', stoneDark: '#64676a', plaster: '#ece3cf', paper: '#ffe0a6', thatch: '#9a8054', tile: '#46536b', straw: '#cfae62', rope: '#d9c08a', verm: '#c93a22', indigo: '#2b3a5e', bronze: '#6f8f78' };
/** A beam between two points. */
export function beamBetween(a: V3, b: V3, w: number, color: ColorRepresentation, h = w): BufferGeometry { const A = v(...a), B = v(...b), d = B.clone().sub(A), L = d.length(), g = paint(new BoxGeometry(w, h, L), color), up = Math.abs(d.y) > L * 0.98 ? v(1, 0, 0) : v(0, 1, 0), m = new Matrix4().lookAt(A, B, up); g.applyMatrix4(m); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; }
export const post = (x: number, y0: number, y1: number, z: number, r: number, color: ColorRepresentation, sides = 7) => paint(at(new CylinderGeometry(r * 0.9, r * 1.06, y1 - y0, sides), x, (y0 + y1) / 2, z), color);
export const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: ColorRepresentation, ry = 0) => paint(at(new BoxGeometry(w, h, d), x, y, z, ry), color);
/** A tapering, bending limb through points; radius from r0 to r1. */
export function limb(pts: V3[], r0: number, r1: number, color: ColorRepresentation, sides = 7, seed = 1): BufferGeometry {
  const P = pts.map((p) => v(...p)), n = P.length, fr: Matrix4[] = [], q = new Quaternion(), T = v(0, 0, 0), last = v(0, 0, 1), R = rng(seed); let base: Quaternion | null = null;
  for (let i = 0; i < n; i++) { T.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); if (!base) base = new Quaternion().setFromUnitVectors(last, T); else base.premultiply(q.setFromUnitVectors(last, T)); last.copy(T); const s = r0 + (r1 - r0) * Math.pow(i / (n - 1), 0.8); fr.push(new Matrix4().compose(P[i], base, v(s, s, 1))); }
  const o: Vector2[] = []; for (let k = 0; k < sides; k++) { const a = (k / sides) * 6.2832, w = 0.86 + 0.28 * R(); o.push(new Vector2(Math.cos(a) * w, Math.sin(a) * w)); } const g = sweep(o, fr); return paint(g, color);
}
/** Curve between control points. */
export function curve(pts: V3[], per = 5): V3[] { const r: V3[] = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < per; k++) { const t = k / per, f = (j: 0 | 1 | 2) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); r.push([f(0), f(1), f(2)]); } } r.push(pts[pts.length - 1]); return r; }
/** Leaf cards round a set of lobes. Use with mats.leaf[kind]. Lit as one soft mass. */
export function foliage(lobes: { p: V3; r: number | V3 }[], cards: number, size: number, seed = 1, droop = 0): BufferGeometry {
  const R = rng('fol' + seed), vol = lobes.map((l) => (typeof l.r === 'number' ? l.r * l.r : (l.r[0] * l.r[2] + l.r[1] * l.r[0]) / 2)), sum = vol.reduce((a, b) => a + b, 0), P: number[] = [], N: number[] = [], UV: number[] = [], K: number[] = [], H: number[] = [], I: number[] = [], n = v(0, 0, 0), c = v(0, 0, 0), a = v(0, 0, 0), b = v(0, 0, 0); let lo = 1e9, hi = -1e9; for (const l of lobes) { const y = typeof l.r === 'number' ? l.r : l.r[1]; lo = Math.min(lo, l.p[1] - y); hi = Math.max(hi, l.p[1] + y); }
  lobes.forEach((l, li) => { const r = typeof l.r === 'number' ? [l.r, l.r, l.r] : l.r, cnt = Math.max(3, Math.round((cards * vol[li]) / sum)); for (let i = 0; i < cnt; i++) {
    const y = 1 - (2 * (i + 0.5)) / cnt, t = i * 2.39996 + R() * 0.6, q = Math.sqrt(Math.max(0, 1 - y * y)); n.set(Math.cos(t) * q, y, Math.sin(t) * q); const d = 0.72 + 0.28 * R(); c.set(l.p[0] + n.x * r[0] * d, l.p[1] + n.y * r[1] * d, l.p[2] + n.z * r[2] * d); if (droop && n.y < 0.3) c.y -= droop * R();
    const f = v(n.x + (R() - 0.5) * 1.1, n.y + (R() - 0.5) * 1.1, n.z + (R() - 0.5) * 1.1).normalize(); a.set(0, 1, 0).cross(f); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); b.crossVectors(f, a); const sp = R() * 6.283, cs = Math.cos(sp), sn = Math.sin(sp), s = size * (0.75 + 0.5 * R()), o = P.length / 3, up = v(n.x * 0.9, n.y * 0.9 + 0.35, n.z * 0.9).normalize(), sh = 0.5 + 0.5 * Math.min(1, Math.max(0, (c.y - lo) / (hi - lo))) * (0.75 + 0.25 * d);
    for (const [x, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = (x * cs - w * sn) * s, W = (x * sn + w * cs) * s; P.push(c.x + a.x * X + b.x * W, c.y + a.y * X + b.y * W, c.z + a.z * X + b.z * W); N.push(up.x, up.y, up.z); UV.push((x + 1) / 2, (w + 1) / 2); K.push(sh, sh, sh); H.push(l.p[0], l.p[1], l.p[2]); } I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  } });
  const g = new BufferGeometry(), F = (x: number[], k: number) => new BufferAttribute(new Float32Array(x), k); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('uv', F(UV, 2)); g.setAttribute('color', F(K, 3)); g.setAttribute('hub', F(H, 3)); g.setIndex(I); return g;
}
/** Woodland trees: { trunk, leaves } to scatter with the same places. About 200 to 300 triangles each. */
export function tree(kind: 'cherry' | 'maple' | 'pine' | 'cedar' | 'broad', seed = 1, detail = 1): { trunk: BufferGeometry; leaves: BufferGeometry; leaf: LeafKind } {
  const R = rng(kind + seed), parts: BufferGeometry[] = [], lobes: { p: V3; r: V3 }[] = [], k = (n: number) => Math.max(8, Math.round(n * detail));
  if (kind === 'cedar') { const H = 13 + R() * 4; parts.push(limb(curve([[0, -0.4, 0], [0.1, H * 0.4, 0], [0, H, 0.1]], 3), 0.5, 0.08, '#6b4636', 6, seed)); for (let i = 0; i < 6; i++) { const t = i / 5, y = H * (0.3 + 0.7 * t), w = 2.7 * (1 - t * 0.8); lobes.push({ p: [(R() - 0.5) * 0.6, y, (R() - 0.5) * 0.6], r: [w, 1.1, w] }); } return { trunk: merge(parts), leaves: foliage(lobes, k(64), 1.35, seed, 0.7), leaf: 'pine' }; }
  if (kind === 'pine') { const H = 7 + R() * 2, b = 1.6 * R.sign(), sp = curve([[0, -0.4, 0], [b * 0.7, H * 0.33, 0.3], [-b * 0.4, H * 0.66, -0.2], [b * 0.3, H, 0]], 3); parts.push(limb(sp, 0.42, 0.12, '#5a3f34', 6, seed)); for (let i = 0; i < 5; i++) { const t = 0.42 + (i / 4) * 0.58, a = i * 2.4 + R(), w = (i === 4 ? 0.2 : 2.6 * (1 - t * 0.5)), q = sp[Math.floor(t * (sp.length - 1))], e: V3 = [q[0] + Math.cos(a) * w, q[1] + 0.3, q[2] + Math.sin(a) * w]; parts.push(limb([q, [(q[0] + e[0]) / 2, q[1] + 0.1, (q[2] + e[2]) / 2], e], 0.16, 0.06, '#5a3f34', 4, i)); lobes.push({ p: [e[0], e[1] + 0.3, e[2]], r: [1.9, 0.55, 1.7] }); } return { trunk: merge(parts), leaves: foliage(lobes, k(56), 1.0, seed), leaf: 'pine' }; }
  const H = kind === 'broad' ? 6 : 4, col = kind === 'cherry' ? '#5b4247' : '#5f4a3c'; parts.push(limb(curve([[0, -0.4, 0], [0.3 * R.sign(), H * 0.45, 0.2], [0.1, H * 0.8, -0.1]], 3), 0.36, 0.2, col, 6, seed)); const n = 5; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R() * 0.7, w = (kind === 'maple' ? 2.7 : 2.3) * (0.7 + 0.5 * R()), y = H * 0.8 + 0.7 + R() * 2, e: V3 = [Math.cos(a) * w, y, Math.sin(a) * w]; parts.push(limb([[0.1, H * 0.62, 0], [e[0] * 0.5, H * 0.75 + 0.6, e[2] * 0.5], e], 0.18, 0.05, col, 4, i)); lobes.push({ p: e, r: kind === 'maple' ? [2, 0.95, 2] : [1.8, 1.4, 1.8] }); } lobes.push({ p: [0, H + 2, 0], r: [2.1, 1.5, 2.1] });
  return { trunk: merge(parts), leaves: foliage(lobes, k(78), kind === 'maple' ? 1.05 : 1.0, seed, kind === 'cherry' ? 0.5 : 0), leaf: kind === 'cherry' ? 'blossom' : kind === 'maple' ? 'maple' : 'broad' };
}
/** A sweeping roof with upturned corners: w along x, d along z, eaves at y=0. hip 0 gable … 1 pyramid. */
export function roof(w: number, d: number, h: number, color: ColorRepresentation, o: { hip?: number; lift?: number; thick?: number; ribs?: boolean } = {}): BufferGeometry {
  const hip = o.hip ?? 0.55, lift = o.lift ?? 0.5, th = o.thick ?? 0.28, nu = 12, nv = 7, P: number[] = [], I: number[] = []; const pt = (s: number, u: number, t: number): V3 => { // s side ±1 (z), u -1..1 along x, t 0 eave..1 ridge
    const rx = (w / 2) * (1 - hip * t), x = u * rx, z = s * (d / 2) * (1 - t), c = Math.pow(Math.abs(u), 5) * lift * (1 - t) ** 2, y = h * Math.pow(t, 1.45) * 0.86 + h * 0.14 * t + c; return [x, y, z]; };
  const patch = (f: (i: number, j: number) => V3, nI: number, nJ: number, flip: boolean) => { const o0 = P.length / 3; for (let j = 0; j <= nJ; j++) for (let i = 0; i <= nI; i++) P.push(...f(i / nI, j / nJ)); for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) { const a = o0 + j * (nI + 1) + i, b = a + 1, c = a + nI + 1, e = c + 1; if (flip) I.push(a, c, b, b, c, e); else I.push(a, b, c, b, e, c); } };
  for (const s of [1, -1]) patch((i, j) => pt(s, i * 2 - 1, j), nu, nv, s < 0); for (const s of [1, -1]) patch((i, j) => { const a = pt(1, s, j), b = pt(-1, s, j); return [a[0], a[1], a[2] + (b[2] - a[2]) * i]; }, 5, nv, s < 0);
  const top = new BufferGeometry(); top.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); top.setIndex(I); const under = top.clone(); under.translate(0, -th, 0); const ix = under.index!.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  const c = new Color(color), dark = c.clone().multiplyScalar(0.42), parts = [paint(top.toNonIndexed(), (p, _n, q) => { q.copy(c).multiplyScalar(0.86 + 0.24 * (p.y / h)); if (o.ribs !== false) q.multiplyScalar(Math.abs(Math.sin(p.x * 4.2)) > 0.35 ? 1 : 0.8); }), paint(under.toNonIndexed(), dark)];
  const rim: V3[] = []; for (let i = 0; i <= nu; i++) rim.push(pt(1, (i / nu) * 2 - 1, 0)); for (let i = 1; i < 6; i++) { const a = pt(1, 1, 0); rim.push([a[0], a[1], a[2] * (1 - (2 * i) / 5)]); } for (let i = 1; i <= nu; i++) rim.push(pt(-1, 1 - (i / nu) * 2, 0)); for (let i = 1; i <= 5; i++) { const a = pt(-1, -1, 0); rim.push([a[0], a[1], a[2] * (1 - (2 * i) / 5)]); }
  const E: number[] = [], J: number[] = []; rim.forEach(([x, y, z]) => E.push(x, y, z, x, y - th, z)); for (let i = 0; i < rim.length - 1; i++) { const a = i * 2; J.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } const e = new BufferGeometry(); e.setAttribute('position', new BufferAttribute(new Float32Array(E), 3)); e.setIndex(J); parts.push(paint(e.toNonIndexed(), dark.clone().multiplyScalar(1.5)));
  const rl = w * (1 - hip); parts.push(paint(at(new CylinderGeometry(0.17 + th * 0.3, 0.2 + th * 0.3, rl + 0.8, 7), 0, h + 0.08, 0, 0, 1, 0, Math.PI / 2), dark)); for (const s of [1, -1]) parts.push(paint(at(new SphereGeometry(0.3 + th * 0.4, 8, 6), (s * (rl + 0.8)) / 2, h + 0.18, 0), dark)); return merge(parts);
}
/** A timber house you can walk into: opening on +Z. Origin on the ground, floor 0.45 up. Lamps are separate so they can glow. */
export function house(w: number, d: number, o: { thatch?: boolean; seed?: number; wall?: number } = {}): { body: BufferGeometry; lamps: BufferGeometry } {
  const H = o.wall ?? 2.75, R = rng('house' + (o.seed ?? 1)), g: BufferGeometry[] = [], L: BufferGeometry[] = [], X = w / 2 - 0.35, Z = d / 2 - 0.35, f = 0.42;
  g.push(box(0, f - 0.12, 0, w + 1.6, 0.24, d + 1.8, C.pale), box(0, 0.12, 0, w + 0.6, 0.3, d + 0.8, C.stoneDark), box(0, 0.12, d / 2 + 1.25, 2.2, 0.24, 0.8, C.stone)); for (const x of [-X, -X / 3, X / 3, X]) for (const z of [-Z, Z]) g.push(box(x, f + H / 2, z, 0.2, H, 0.2, C.dark)); for (const x of [-X, X]) g.push(box(x, f + H / 2, 0, 0.2, H, 0.2, C.dark));
  for (const y of [f + H - 0.1, f + H * 0.72]) { g.push(box(0, y, Z, w - 0.6, 0.16, 0.14, C.dark), box(0, y, -Z, w - 0.6, 0.16, 0.14, C.dark), box(X, y, 0, 0.14, 0.16, d - 0.6, C.dark), box(-X, y, 0, 0.14, 0.16, d - 0.6, C.dark)); }
  g.push(box(0, f + H / 2, -Z, w - 0.8, H, 0.08, C.plaster)); for (const s of [-1, 1]) { g.push(box(s * X, f + H / 2, 0, 0.08, H, d - 0.8, C.plaster), box(s * X, f + 0.4, 0, 0.12, 0.8, d - 0.8, C.wood)); L.push(box((s * X * 2) / 3, f + H * 0.37, Z, X * 0.62, H * 0.62, 0.05, C.paper)); for (let i = 0; i < 4; i++) g.push(box((s * X * 2) / 3 + (i - 1.5) * X * 0.19, f + H * 0.37, Z + 0.04, 0.045, H * 0.64, 0.04, C.dark)); for (let i = 0; i < 4; i++) g.push(box((s * X * 2) / 3, f + 0.2 + i * H * 0.18, Z + 0.04, X * 0.64, 0.04, 0.04, C.dark)); }
  const rf = roof(w + 2.4, d + 2.6, o.thatch ? 3.6 : 2.3, o.thatch ? C.thatch : C.tile, { hip: 0.42, lift: o.thatch ? 0.15 : 0.45, thick: o.thatch ? 0.55 : 0.24, ribs: !o.thatch }); rf.translate(0, f + H + 0.05, 0); g.push(rf); L.push(lampShape(R.sign() * X * 0.9, f + H - 0.75, d / 2 + 0.75, 0.22)); return { body: merge(g), lamps: merge(L) };
}
/** A paper lantern body (paint is already warm): for mats.lamp. */
export const lampShape = (x: number, y: number, z: number, r = 0.22, color: ColorRepresentation = '#ffb45e') => paint(at(new CapsuleGeometry(r, r * 0.9, 3, 8), x, y, z), color);
/** Stone lantern: body for mats.flat, flame for mats.lamp. 1.9 m tall. */
export function stoneLantern(): { body: BufferGeometry; lamps: BufferGeometry } { return { body: merge([paint(at(new CylinderGeometry(0.42, 0.5, 0.25, 6), 0, 0.1, 0), C.stoneDark), paint(at(new CylinderGeometry(0.15, 0.22, 0.95, 6), 0, 0.65, 0), C.stone), paint(at(new CylinderGeometry(0.42, 0.22, 0.2, 6), 0, 1.2, 0), C.stone), ...[0, 1, 2, 3, 4, 5].map((i) => box(Math.cos(i * 1.047) * 0.28, 1.45, Math.sin(i * 1.047) * 0.28, 0.08, 0.34, 0.08, C.stone)), paint(at(new ConeGeometry(0.62, 0.42, 6), 0, 1.82, 0), C.stoneDark), paint(at(new SphereGeometry(0.1, 6, 5), 0, 2.08, 0), C.stone)]), lamps: paint(at(new IcosahedronGeometry(0.17, 0), 0, 1.45, 0), '#ffab4d') }; }
/** Boulder, base near y=0. */
export const rock = (r: number, seed = 1, color: ColorRepresentation = C.stone) => { const g = displace(new IcosahedronGeometry(r, 2), r * 0.5, 0.9 / r, seed); g.scale(1, 0.72, 1); const c = new Color(color); return paint(g, (p, n, o) => { o.copy(c).multiplyScalar(0.72 + 0.3 * Math.max(0, n.y) + 0.12 * Math.sin(p.y * 5 / r + p.x)); }); };
/** The great woven straw ring that marks the turn of a season. Stands across +Z, foot at y=0. */
export function strawRing(R: number, tube = R * 0.1): BufferGeometry {
  const parts: BufferGeometry[] = []; for (let s = 0; s < 3; s++) { const pts: V3[] = [], n = 72; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832, t = a * 13 + (s * 6.2832) / 3, q = R + Math.cos(t) * tube * 0.55; pts.push([Math.sin(a) * q, R * 0.93 - Math.cos(a) * q, Math.sin(t) * tube * 0.55]); } parts.push(limb(pts, tube * 0.62, tube * 0.62, s === 1 ? '#b99650' : C.straw, 6, s + 3)); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832 + 0.26; parts.push(paint(at(new TorusGeometry(tube * 1.12, tube * 0.13, 5, 12), Math.sin(a) * R, R * 0.93 - Math.cos(a) * R, 0, Math.PI / 2, 1, a, 0), C.verm)); } return merge(parts);
}
/** A Walker: straw cloak, broad hat, a face kept in shadow. Height 1 = 1.6 m. Origin at the feet, facing +Z. */
export function walker(o: { h?: number; cloak?: ColorRepresentation; hat?: boolean; staff?: boolean; sit?: boolean } = {}): BufferGeometry {
  const h = o.h ?? 1, g: BufferGeometry[] = [], c = o.cloak ?? C.straw, sit = o.sit ? 0.55 : 0; for (let i = 0; i < 4; i++) g.push(paint(at(new ConeGeometry(0.36 - i * 0.045, 0.62, 9, 1, true), 0, (o.sit ? 0.3 : 0.42) + i * 0.21 * (o.sit ? 0.8 : 1), i * 0.012), (p, _n, q) => { q.set(c).multiplyScalar((0.72 + 0.1 * i) * (Math.sin(Math.atan2(p.z, p.x) * 17 + i * 2) > 0 ? 1 : 0.82)); }));
  g.push(paint(at(new SphereGeometry(0.15, 9, 7), 0, 1.36 - sit * 0.7, 0.03), '#b98d6c'), paint(at(new SphereGeometry(0.162, 9, 7), 0, 1.385 - sit * 0.7, -0.012), '#d8d4cc')); if (o.hat !== false) g.push(paint(at(new ConeGeometry(0.43, 0.26, 12), 0, 1.55 - sit * 0.7, 0), '#c7a55c'));
  if (!o.sit) for (const s of [-1, 1]) g.push(box(s * 0.1, 0.1, 0.03, 0.11, 0.2, 0.2, C.dark)); if (o.staff) g.push(post(0.38, 0, 1.75, 0.14, 0.022, C.wood, 5)); const r = merge(g); r.scale(h, h, h); return r;
}
