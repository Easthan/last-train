/** What every part of Tare is built from: measurements, palette, materials that know the hour by their height, and a kit that sorts parts into few draw calls. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial,
  Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, type ColorRepresentation,
} from 'three';
import { at, merge, paint, type WorldContext } from '../../src/core';

/** Metres. Floors of the station, plaza, bridges and both pans (when level) are all y = 0. */
export const L = {
  railY: -1.2, trackZ: 60, stopX: -52,
  beamY: 88, arm: 240, swing: 38,
  panR: 50, panX: 240,
  well: 13, plazaR: 40,
  stackX: 352, stackR: 48,
} as const;

/** Porcelain, brass, teal, indigo. Vermilion is rare and only ever means weight. */
export const C = {
  porcelain: '#eadfc8', bone: '#d8c7a6', clay: '#c39a78', slate: '#5f7f84', teal: '#2f7078', deep: '#1d3a55', indigo: '#232a5a',
  brass: '#c08a3a', oldBrass: '#8a6a38', wood: '#7a5238', darkWood: '#4b3530', moss: '#6f8c52', leaf: '#8fa85a', cloth: '#d9b98a', rose: '#c97f74',
  vermilion: '#e2391f', lamp: '#ffc46a', cool: '#9fe0dc',
} as const;

/** Uniforms shared by all of Tare's materials. */
export const U = { uGust: { value: 0 }, uTilt: { value: 0 }, uFest: { value: 0 } };

/** Height is the hour: 0 in daylight, 1 in the night at the bottom of the city. */
export const duskAt = (y: number) => { const t = Math.min(1, Math.max(0, (12 - y) / 125)); return t * t * (3 - 2 * t); };

const NOISE = /* glsl */ `
float tH(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float tN(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(tH(i),tH(i+vec3(1,0,0)),f.x),mix(tH(i+vec3(0,1,0)),tH(i+vec3(1,1,0)),f.x),f.y),mix(mix(tH(i+vec3(0,0,1)),tH(i+vec3(1,0,1)),f.x),mix(tH(i+vec3(0,1,1)),tH(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export interface HourOpts { windows?: boolean; flutter?: boolean; lamp?: boolean; plain?: boolean; grow?: number }
/** Teach a built-in material the hour: darker and bluer with depth, windows that light up as evening falls. */
export function hour<M extends Material>(m: M, o: HourOpts = {}): M {
  const lit = !o.lamp;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vTW; varying vec3 vTL; varying vec3 vTN; varying float vTS; uniform float uGust, uTilt; uniform float ltTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vTL = position; vTN = normal; vTS = 0.;
      #ifdef USE_INSTANCING
        vec3 tSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vTL *= tSc; vTS = fract(dot(instanceMatrix[3].xyz, vec3(.137,.271,.319)));
      #endif
      ${o.flutter ? `{ vec4 fw = modelMatrix * vec4(position,1.); float fa = sin(ltTime*2.3 + fw.x*.35 + fw.z*.28 + fw.y*.5) + .5*sin(ltTime*4.1 + fw.x*.9 - fw.z*.7); transformed += normal * fa * .09 * (1. + uGust); }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 tw = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        tw = instanceMatrix * tw;
      #endif
      vTW = (modelMatrix * tw).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vTW; varying vec3 vTL; varying vec3 vTN; varying float vTS; uniform float uTilt, uFest; vec3 tGlow; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      tGlow = vec3(0.);
      float tDusk = smoothstep(12., -113., vTW.y);
      ${o.plain ? '' : `{ float far = smoothstep(260., 60., length(vTW - cameraPosition));
        float mo = tN(vTL*vec3(.55,.16,.55)) * .6 + tN(vTL*2.3) * .4 * far + .2 * (1.-far);
        diffuseColor.rgb *= .84 + .3 * mo;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.72,.8,.78), smoothstep(.55,.9, tN(vTL*vec3(1.3,.07,1.3))) * .55 * step(abs(vTN.y), .5));
        if (vTN.y > .9 && far > .01 && diffuseColor.g < max(diffuseColor.r, diffuseColor.b) * 1.04) { vec2 g = vTL.xz / 1.7; g.x += .5 * floor(mod(g.y, 2.)); vec2 gi = floor(g), gf = abs(fract(g) - .5), gw = fwidth(g); float ga = clamp(1. - max(gw.x, gw.y) * 2.5, 0., 1.) * far;
          float jo = max(smoothstep(.5 - .018 - gw.x, .5 - .005, gf.x), smoothstep(.5 - .018 - gw.y, .5 - .005, gf.y)); diffuseColor.rgb *= 1. + ga * ((tH(vec3(gi, 3.)) - .5) * .15 - jo * .26); } }`}
      ${o.windows ? `if (abs(vTN.y) < .55) {
        vec2 tn = normalize(vTN.xz + 1e-5); float u = dot(vTL.xz, vec2(-tn.y, tn.x)), v = vTL.y; float face = floor(atan(tn.y, tn.x) * 4. + 20.);
        vec2 cell = vec2(2.6, 3.6), q = vec2(u, v) / cell, id = floor(q), f = fract(q) - .5; vec2 px = fwidth(q); float aa = clamp(1.4 - max(px.x, px.y) * 2.2, 0., 1.);
        vec2 e = px * .8 + .012; 
        // Every eight windows or so another household built their own: arched, square, round, or bricked up.
        float hs = tH(vec3(floor((id.x + floor(id.y / 3.) * 2.) / 4.), floor(id.y / 3.), face + vTS * 57.)); float kind = floor(hs * 5.); vec2 fq = f;
        float top = length(vec2(f.x, max(f.y - .08, 0.)) * vec2(1., cell.y/cell.x)); if (kind > 2.5 && kind < 3.5) top = max(abs(f.x) * 1.25, max(f.y - .1, 0.) * 1.6); if (kind > 3.5) { top = length(vec2(f.x, f.y * cell.y / cell.x) ) * 1.12; }
        if (kind < .5) top = length(vec2(f.x * 1.75, max(f.y - .16, 0.) * cell.y/cell.x));
        float win = smoothstep(.27 + e.x, .27 - e.x, top) * smoothstep(-.36 - e.y, -.36 + e.y, f.y);
        float rim = smoothstep(.345 + e.x, .345 - e.x, top) * smoothstep(-.42 - e.y, -.42 + e.y, f.y) - win;
        float mull = smoothstep(.02, .035 + e.x, abs(f.x)) * smoothstep(.02, .035 + e.y, abs(f.y + .1));
        float r = tH(vec3(id, face + vTS * 91.)); float shop = tH(vec3(id.y, face, 7. + vTS * 13.));
        float on = step(r, mix(.05, .78, tDusk) * mix(.55, 1.2, shop)); float wa = mix(.17, win, aa);
        float band = smoothstep(.45, .485, abs(f.y)) * aa; diffuseColor.rgb *= 1. - .34 * band; diffuseColor.rgb *= 1. + .12 * rim * aa; diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.06,.93,.80), vec3(.80,.94,.96), fract(hs * 13.)), .75 * step(.45, fract(hs * 29.)));
        float shut = step(.7, fract(hs * 41.)) * step(kind, 3.5) * step(abs(abs(f.x) - .385), .075) * step(abs(f.y + .1), .25) * aa; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.12,.33,.36), vec3(.55,.24,.17), step(.5, fract(hs * 71.))), shut);
        vec3 pane = mix(vec3(.10,.23,.27), vec3(.20,.36,.38), f.y + .5);
        diffuseColor.rgb = mix(diffuseColor.rgb, pane, wa * .92);
        vec3 lampc = mix(vec3(1.,.46,.13), vec3(1.,.66,.28), fract(r * 37.)); lampc = mix(lampc, vec3(.45,.95,.9), step(.93, fract(r * 91.)));
        float fl = .8 + .2 * sin(ltTime * (.4 + r) + r * 60.);
        tGlow += lampc * on * mix(win * mix(1., mull, .75), .16, 1. - aa) * mix(.5, 1.15, tDusk) * fl * (.75 + .5 * (f.y + .5));
      }` : ''}
      ${lit ? 'diffuseColor.rgb *= mix(vec3(1.), vec3(.40,.50,.86), tDusk);' : `diffuseColor.rgb *= mix(.55, 1.5, tDusk) * (.9 + .1 * sin(ltTime * 2.1 + vTW.x * 1.7 + vTW.z));`}`)
      .replace('#include <opaque_fragment>', `${lit ? 'outgoingLight += tGlow;' : ''}
      #include <opaque_fragment>`);
  };
  const key = 'tare' + JSON.stringify(o); m.customProgramCacheKey = () => key;
  return m;
}

export type MatName = 'stone' | 'window' | 'brass' | 'lamp' | 'cloth' | 'leaf' | 'glass';
export type Mats = Record<MatName, Material>;
/** On a phone every shape is cut from fewer faces. Set before anything is built. */
export const cut = { low: false };
const fewer = (n: number, k = 0.65, min = 5) => (cut.low ? Math.max(Math.min(n, min), Math.round(n * k)) : n);
export function makeMats(ctx: WorldContext): Mats {
  cut.low = ctx.quality === 'low';
  const s = <T extends { dispose(): void }>(m: T) => ctx.stream.share(m);
  return {
    /** Porcelain, plaster, timber, floors. Nearly everything. */
    stone: s(hour(new MeshLambertMaterial({ vertexColors: true }))),
    /** The same, with arched windows on every steep face. Give it faceted walls (facet()). 2.6 m wide by 3.6 m high cells. */
    window: s(hour(new MeshLambertMaterial({ vertexColors: true }), { windows: true })),
    /** Polished metal that mirrors the sky. For what you walk close to. */
    brass: s(hour(new MeshStandardMaterial({ vertexColors: true, metalness: 0.62, roughness: 0.46 }), { plain: true })),
    /** Lanterns: dim by day, blooming by night. */
    lamp: s(hour(new MeshBasicMaterial({ vertexColors: true, color: new Color(1.7, 1.7, 1.7) }), { lamp: true, plain: true })),
    /** Awnings, banners, sails: moves along its normals in the wind. */
    cloth: s(hour(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { flutter: true, plain: true })),
    leaf: s(hour(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { flutter: true, plain: true })),
    glass: s(hour(new MeshStandardMaterial({ color: '#bfe3df', transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0.3, side: DoubleSide, depthWrite: false, vertexColors: true }), { plain: true })),
  };
}

// ---------------------------------------------------------------- shapes
/** Hard-edged copy: every triangle gets its own normal. Needed for walls that carry windows. */
export function facet(g: BufferGeometry): BufferGeometry { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); return h; }
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0) => at(new BoxGeometry(w, h, d), x, y, z, ry);
/** Box with its edges cut, so nothing looks like a default cube. */
export function bevel(w: number, h: number, d: number, b = 0.12, x = 0, y = 0, z = 0, ry = 0): BufferGeometry {
  if (cut.low) return at(new BoxGeometry(w, h, d), x, y, z, ry);
  const W = w / 2, H = h / 2, D = d / 2, P: number[] = []; const V = (a: number[]) => P.push(...a);
  const v = (sx: number, sy: number, sz: number, k: number) => [sx * (W - (k === 0 ? 0 : b)), sy * (H - (k === 1 ? 0 : b)), sz * (D - (k === 2 ? 0 : b))];
  const tri = (a: number[], c: number[], e: number[], n: number[]) => { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2]; const d2 = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]; V(a); if (d2 > 0) { V(c); V(e); } else { V(e); V(c); } };
  const quad = (a: number[], c: number[], e: number[], f: number[], n: number[]) => { tri(a, c, e, n); tri(a, e, f, n); };
  for (const s of [-1, 1]) { quad(v(s, -1, -1, 0), v(s, 1, -1, 0), v(s, 1, 1, 0), v(s, -1, 1, 0), [s, 0, 0]); quad(v(-1, s, -1, 1), v(1, s, -1, 1), v(1, s, 1, 1), v(-1, s, 1, 1), [0, s, 0]); quad(v(-1, -1, s, 2), v(1, -1, s, 2), v(1, 1, s, 2), v(-1, 1, s, 2), [0, 0, s]); }
  for (const s of [-1, 1]) for (const t of [-1, 1]) { quad(v(s, t, -1, 0), v(s, t, 1, 0), v(s, t, 1, 1), v(s, t, -1, 1), [s, t, 0]); quad(v(-1, s, t, 1), v(1, s, t, 1), v(1, s, t, 2), v(-1, s, t, 2), [0, s, t]); quad(v(s, -1, t, 0), v(s, 1, t, 0), v(s, 1, t, 2), v(s, -1, t, 2), [s, 0, t]); for (const r of [-1, 1]) tri(v(s, t, r, 0), v(s, t, r, 1), v(s, t, r, 2), [s, t, r]); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return at(g, x, y, z, ry);
}
/** Turned form, the shape language of Tare: pendants, bobbins, plumb bobs. profile = [radius, y] from bottom to top. flute > 0 pinches every other side. */
export function turned(profile: [number, number][], sides = 12, flute = 0, smooth = false): BufferGeometry {
  sides = flute ? 2 * Math.round(fewer(sides, 0.65, 8) / 2) : fewer(sides, 0.65, 7);
  const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(Math.max(0.001, r), y)), sides);
  if (flute) { const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const k = Math.floor(i / profile.length) % 2 ? 1 - flute : 1; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } }
  if (smooth) { g.computeVertexNormals(); return g; } return facet(g);
}
export const cyl = (r0: number, r1: number, h: number, sides = 10, x = 0, y = 0, z = 0) => at(new CylinderGeometry(r1, r0, h, fewer(sides, 0.65, 6)), x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, d = 10) => at(new SphereGeometry(r, fewer(d, 0.7, 6), Math.max(4, Math.round(fewer(d, 0.6, 5) * 0.7))), x, y, z);
export const hoop = (r: number, t: number, x = 0, y = 0, z = 0, flat = true, seg = 28) => { const g = new TorusGeometry(r, t, cut.low ? 4 : 6, fewer(seg, 0.65, 12)); if (flat) g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
/** Rod between two points. */
export function rod(a: Vector3 | [number, number, number], b: Vector3 | [number, number, number], r = 0.08, sides = 5, r2 = r): BufferGeometry {
  const A = Array.isArray(a) ? new Vector3(...a) : a, B = Array.isArray(b) ? new Vector3(...b) : b, d = B.clone().sub(A), l = d.length(); sides = cut.low ? Math.min(sides, 3 + (r > 0.4 ? 2 : 0)) : sides; const g = new CylinderGeometry(r2, r, l, sides, 1);
  return g.applyMatrix4(new Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.divideScalar(l)), new Vector3(1, 1, 1)));
}
/** Rope that sags between two points. */
export function sagRope(a: Vector3, b: Vector3, sag: number, r = 0.05, n = 8): BufferGeometry[] {
  const out: BufferGeometry[] = [], p = (t: number) => a.clone().lerp(b, t).add(new Vector3(0, -sag * 4 * t * (1 - t), 0)); for (let i = 0; i < n; i++) out.push(rod(p(i / n), p((i + 1) / n), r, 4)); return out;
}
/** Curved floor or wall: part of a ring, radius r0..r1, from y (top) down by h, angle a0..a1 (0 = +X, toward +Z). Double as collider. */
export function arc(r0: number, r1: number, y: number, h: number, a0 = 0, a1 = Math.PI * 2, seg = 0): BufferGeometry {
  const n = seg || Math.max(3, Math.ceil(((a1 - a0) / (Math.PI * 2)) * 48)), P: number[] = [], full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-4, v = (r: number, Y: number, a: number) => [Math.cos(a) * r, Y, Math.sin(a) * r];
  const q = (a: number[], b: number[], c: number[], d: number[]) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); }; const t = y, b = y - h;
  for (let i = 0; i < n; i++) { const A = a0 + ((a1 - a0) * i) / n, B = a0 + ((a1 - a0) * (i + 1)) / n; q(v(r0, t, A), v(r0, t, B), v(r1, t, B), v(r1, t, A)); q(v(r0, b, B), v(r0, b, A), v(r1, b, A), v(r1, b, B)); q(v(r1, b, A), v(r1, t, A), v(r1, t, B), v(r1, b, B)); if (r0 > 0.01) q(v(r0, t, A), v(r0, b, A), v(r0, b, B), v(r0, t, B)); }
  if (!full) { q(v(r0, b, a0), v(r0, t, a0), v(r1, t, a0), v(r1, b, a0)); q(v(r1, b, a1), v(r1, t, a1), v(r0, t, a1), v(r0, b, a1)); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}
/** Winding ramp for feet to follow; put drawn steps over it. Rises y0..y1 between angles a0..a1. */
export function helix(r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, thick = 0.3, seg = 0): BufferGeometry {
  const n = seg || Math.ceil(Math.abs(a1 - a0) / 0.16), P: number[] = [], v = (r: number, Y: number, a: number) => [Math.cos(a) * r, Y, Math.sin(a) * r], flip = a1 < a0; const q = (a: number[], b: number[], c: number[], d: number[]) => { if (flip) P.push(...a, ...c, ...b, ...a, ...d, ...c); else P.push(...a, ...b, ...c, ...a, ...c, ...d); };
  for (let i = 0; i < n; i++) { const A = a0 + ((a1 - a0) * i) / n, B = a0 + ((a1 - a0) * (i + 1)) / n, ya = y0 + ((y1 - y0) * i) / n, yb = y0 + ((y1 - y0) * (i + 1)) / n; q(v(r0, ya, A), v(r0, yb, B), v(r1, yb, B), v(r1, ya, A)); q(v(r0, yb - thick, B), v(r0, ya - thick, A), v(r1, ya - thick, A), v(r1, yb - thick, B)); q(v(r1, ya - thick, A), v(r1, ya, A), v(r1, yb, B), v(r1, yb - thick, B)); q(v(r0, ya, A), v(r0, ya - thick, A), v(r0, yb - thick, B), v(r0, yb, B)); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- the kit
/**
 * Collects parts, then makes one mesh per material and one hidden collider per footstep tag.
 *   k.add(geo, colour, 'stone')          drawn only
 *   k.put(geo, colour, 'stone', 'stone') drawn and solid
 *   k.wall(geo, 'stone')                 solid only (simple stand-in)
 *   k.finish(group, solidFn)             build. solidFn defaults to nothing solid.
 * push(x,y,z,ry,s) / pop() set a local frame for what follows.
 */
export class Kit {
  private parts = new Map<MatName, BufferGeometry[]>(); private hard = new Map<string, BufferGeometry[]>(); private stack: Matrix4[] = [new Matrix4()];
  constructor(readonly mats: Mats) {}
  push(x: number, y: number, z: number, ry = 0, s = 1) { this.stack.push(this.top.clone().multiply(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry), new Vector3(s, s, s)))); return this; }
  pop() { this.stack.pop(); return this; }
  get top() { return this.stack[this.stack.length - 1]; }
  add(g: BufferGeometry | BufferGeometry[], c: ColorRepresentation | ((p: Vector3, n: Vector3, out: Color) => void), m: MatName = 'stone') { for (const x of Array.isArray(g) ? g : [g]) { paint(x, c); x.applyMatrix4(this.top); let l = this.parts.get(m); if (!l) this.parts.set(m, (l = [])); l.push(x); } return this; }
  wall(g: BufferGeometry | BufferGeometry[], tag = 'stone') { for (const x of Array.isArray(g) ? g : [g]) { let l = this.hard.get(tag); if (!l) this.hard.set(tag, (l = [])); l.push(x.applyMatrix4(this.top)); } return this; }
  put(g: BufferGeometry, c: ColorRepresentation | ((p: Vector3, n: Vector3, out: Color) => void), m: MatName = 'stone', tag = 'stone') { this.wall(g.clone(), tag); return this.add(g, c, m); }
  finish(group: Group, solid?: (o: Mesh, tag: string) => void, shadow = true): Group {
    for (const [name, l] of this.parts) { const m = new Mesh(merge(l), this.mats[name]); m.name = 'tare-' + name; m.castShadow = shadow && name !== 'lamp' && name !== 'glass'; m.receiveShadow = name !== 'lamp'; m.userData.noCollide = true; if (name === 'glass') m.renderOrder = 6; group.add(m); }
    for (const [tag, l] of this.hard) { const m = new Mesh(merge(l), this.mats.stone); m.visible = false; m.name = 'solid-' + tag; group.add(m); solid?.(m, tag); }
    this.parts.clear(); this.hard.clear(); return group;
  }
}

/** Mesh of copies that follows a moving pan or sits still: use inside groups. */
export function copies(g: BufferGeometry, m: Material, list: Matrix4[], shadow = true): InstancedMesh { const im = new InstancedMesh(g, m, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = im.receiveShadow = shadow; im.computeBoundingSphere(); im.userData.noCollide = true; return im; }
export const mat4 = (x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry), Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s));
/** Balustrade along a line of points. Posts, rail and a hidden wall. */
export function balustrade(k: Kit, pts: Vector3[], h = 1.05, color: string = C.brass, every = 1.6) {
  if (cut.low) every *= 2.2;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], up = new Vector3(0, h, 0), d = b.clone().sub(a), l = d.length(), n = Math.max(1, Math.round(l / every)); k.add(rod(a.clone().add(up), b.clone().add(up), 0.055, 5), color); k.add(rod(a.clone().add(new Vector3(0, h * 0.45, 0)), b.clone().add(new Vector3(0, h * 0.45, 0)), 0.025, 4), color);
    for (let j = 0; j < n; j++) { const p = a.clone().lerp(b, j / n); k.add(rod(p, p.clone().add(up), 0.05, 4, 0.035), color); }
    k.wall(at(new BoxGeometry(0.14, h + 0.15, Math.hypot(d.x, d.z) + 0.1), (a.x + b.x) / 2, (a.y + b.y) / 2 + (h + 0.15) / 2, (a.z + b.z) / 2, Math.atan2(d.x, d.z)), 'metal');
  }
}
/** Points round part of a circle. */
export const ringPts = (r: number, y: number, a0: number, a1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
