/** Building tools for the Upper Glass and the plateau: masonry rings, winding stairs, falling sand. */
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, type ColorRepresentation, type MeshLambertMaterialParameters } from 'three';
import { paint, painted, smooth } from '../../src/core';
import type { HH } from './kit';

type P3 = [number, number, number];
/** Hides things too far off to matter, so that a view pays only for what it can show. Radii are level distances from the player or the train. */
export class Far {
  private l: { x: number; z: number; r: number; o: Object3D[] }[] = [];
  add(x: number, z: number, r: number, ...o: Object3D[]) { this.l.push({ x, z, r, o }); }
  tick(f: Vector3) { for (const e of this.l) { const d = Math.hypot(f.x - e.x, f.z - e.z), on = d < e.r; for (const o of e.o) o.visible = on; } }
}
export const hash1 = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Flat-shaded quads, each with its own colour. Corners run anticlockwise as seen from outside. */
export class Quads {
  private p: number[] = []; private c: number[] = []; private k = new Color();
  q(a: P3, b: P3, c: P3, d: P3, col: ColorRepresentation, mul = 1) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); this.k.set(col).multiplyScalar(mul); for (let i = 0; i < 6; i++) this.c.push(this.k.r, this.k.g, this.k.b); }
  done() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.computeVertexNormals(); return g; }
}
/** A round wall of stone blocks, axis at the origin, with openings left out. Cell k is centred on angle k/n turns; angle 0 is +x, growing towards +z. */
export function ringWall(n: number, ys: number[], rIn: (y: number) => number, rOut: (y: number) => number, open: (k: number, row: number) => boolean, col: (k: number, row: number, inside: boolean) => [ColorRepresentation, number]) {
  const Q = new Quads(), P = (k: number, r: number, y: number): P3 => { const a = ((k - 0.5) / n) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let j = 0; j < ys.length - 1; j++) for (let k = 0; k < n; k++) {
    if (open(k, j)) continue; const y0 = ys[j], y1 = ys[j + 1], o0 = rOut(y0), o1 = rOut(y1), i0 = rIn(y0), i1 = rIn(y1), [co, mo] = col(k, j, false), [ci, mi] = col(k, j, true);
    Q.q(P(k + 1, o0, y0), P(k, o0, y0), P(k, o1, y1), P(k + 1, o1, y1), co, mo); Q.q(P(k, i0, y0), P(k + 1, i0, y0), P(k + 1, i1, y1), P(k, i1, y1), ci, mi);
    const l = open((k + n - 1) % n, j), r = open((k + 1) % n, j); if (l) Q.q(P(k, o0, y0), P(k, i0, y0), P(k, i1, y1), P(k, o1, y1), '#efe4cc'); if (r) Q.q(P(k + 1, i0, y0), P(k + 1, o0, y0), P(k + 1, o1, y1), P(k + 1, i1, y1), '#efe4cc');
    if (j === ys.length - 2 || open(k, j + 1)) Q.q(P(k + 1, o1, y1), P(k, o1, y1), P(k, i1, y1), P(k + 1, i1, y1), '#efe4cc'); if (j > 0 && open(k, j - 1)) Q.q(P(k, o0, y0), P(k + 1, o0, y0), P(k + 1, i0, y0), P(k, i0, y0), '#efe4cc');
  } return Q.done();
}
/** A stair winding round an axis at the origin: drawn steps, a smooth ramp to walk on, and an outer (or inner) kerb. */
export function helix(r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, c: [string, string], kerb: 'out' | 'in' | 'none' = 'out', high = 1.05) {
  const rm = (r0 + r1) / 2, len = Math.abs(a1 - a0) * rm, n = Math.max(2, Math.round(len / 0.8)), S = new Quads(), R = new Quads(), s = Math.sign(a1 - a0), P = (a: number, r: number, y: number): P3 => [Math.cos(a) * r, y, Math.sin(a) * r];
  const add = (q: Quads, A: P3, B: P3, C: P3, D: P3, col: string, m = 1) => (s > 0 ? q.q(D, C, B, A, col, m) : q.q(A, B, C, D, col, m));
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, y = y0 + ((y1 - y0) * (i + 1)) / n, yb = y0 + ((y1 - y0) * i) / n, u = yb - 0.75, v = y - 0.75, col = c[i % 2], up = y1 > y0 ? y : yb;
    add(S, P(a, r0, up), P(a, r1, up), P(b, r1, up), P(b, r0, up), col); add(S, P(a, r1, up), P(a, r1, u), P(b, r1, v), P(b, r1, up), col, 0.8); add(S, P(b, r0, up), P(b, r0, v), P(a, r0, u), P(a, r0, up), col, 0.7); add(S, P(b, r0, v), P(b, r1, v), P(a, r1, u), P(a, r0, u), col, 0.6);
    const lo = y1 > y0 ? a : b, yl = Math.min(y, yb); S.q(P(lo, r0, up), P(lo, r0, yl), P(lo, r1, yl), P(lo, r1, up), col, 0.75);
    add(R, P(a, r0, yb), P(a, r1, yb), P(b, r1, y), P(b, r0, y), col);
    if (kerb !== 'none') { const q0 = kerb === 'out' ? r1 - 0.28 : r0, q1 = kerb === 'out' ? r1 : r0 + 0.28, h = high; for (const T of [S, R]) { add(T, P(a, q0, yb + h), P(a, q1, yb + h), P(b, q1, y + h), P(b, q0, y + h), '#efe4cc'); add(T, P(a, q1, yb + h), P(a, q1, u), P(b, q1, v), P(b, q1, y + h), '#d98f6c'); add(T, P(b, q0, y + h), P(b, q0, y - 0.3), P(a, q0, yb - 0.3), P(a, q0, yb + h), '#c67c5c'); } }
  } return { steps: S.done(), ramp: R.done() };
}
const up = new Vector3(0, 1, 0);
/** A tapering limb from a to b, with carved folds running along it. */
export function limb(a: P3, b: P3, ra: number, rb: number, c: ColorRepresentation | ((p: Vector3, n: Vector3, out: Color) => void), folds = 0, deep = 0.08, sides = 20, sx = 1, sz = 1) {
  const A = new Vector3(...a), d = new Vector3(...b).sub(A), L = d.length(), g = new CylinderGeometry(rb, ra, L, folds ? Math.max(sides, folds * 4) : sides, folds ? 8 : 1), p = g.getAttribute('position');
  if (folds) for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z), t = Math.atan2(z, x), y = p.getY(i) / L, w = smooth(0.37, 0.2, Math.abs(y)); if (q > 1e-3) { const k = 1 + w * deep * Math.sin(t * folds + y * 2.2) + w * deep * 0.5 * Math.sin(t * (folds + 2) - y * 4); p.setX(i, x * k); p.setZ(i, z * k); } }
  g.scale(sx, 1, sz); g.computeVertexNormals(); paint(g, c as never); g.applyQuaternion(new Quaternion().setFromUnitVectors(up, d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g;
}
/** Material for ribbons of falling sand. One per world; update with tickFalls. */
export function fallMaterial(w: HH) {
  const m = new ShaderMaterial({ transparent: true, side: DoubleSide, depthWrite: false, fog: true, uniforms: UniformsUtils.merge([UniformsLib.fog, { uFlow: { value: 0 }, uCol: { value: new Color() } }]),
    vertexShader: 'varying vec2 vUv;\n#include <fog_pars_vertex>\n void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n }',
    fragmentShader: `varying vec2 vUv; uniform float uFlow; uniform vec3 uCol;\n#include <common>\n#include <fog_pars_fragment>\n float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
     void main(){ float x = vUv.x, y = vUv.y*14. + uFlow; float s = n(vec2(x*9., y))*.55 + n(vec2(x*26., y*2.1))*.45, e = smoothstep(0.,.3,x)*smoothstep(1.,.7,x); gl_FragColor = vec4(uCol*(.6+.7*s), e*smoothstep(.12,.6,s+.3*e)*.85*smoothstep(0.,.05,vUv.y));\n#include <fog_fragment>\n }` });
  m.customProgramCacheKey = () => 'hh-trickle'; const tint = new Color('#e8b482').multiplyScalar(0.55), lum = (h: number) => (h > 5 && h < 20 ? 1 : 0.45); w.ctx.track(m);
  return { m, tick(dt: number) { const u = m.uniforms; u.uFlow.value += dt * (2.2 + Math.max(-9, Math.min(9, w.H.speed * 2.4))); w.ctx.env.color('horizon', u.uCol.value as Color); (u.uCol.value as Color).multiplyScalar(0.62).add(tint).multiplyScalar(0.62 * lum(w.H.h)); } };
}
/** Two crossed ribbons, top at y1. */
export function fallGeo(x: number, z: number, r: number, y1: number, y0: number, spread = 1.6) { const out: BufferGeometry[] = []; for (let i = 0; i < 3; i++) { const g = new PlaneGeometry(1, y1 - y0, 1, 8), p = g.getAttribute('position'); for (let j = 0; j < p.count; j++) { const v = 0.5 - p.getY(j) / (y1 - y0); p.setX(j, p.getX(j) * r * 2 * (1 + (spread - 1) * v)); } g.rotateY((i / 3) * Math.PI); g.translate(x, (y0 + y1) / 2, z); out.push(g); } return out; }
/** Carved stone: vertex colours, with grain, worn patches and fine courses that hold up close to. joint = metres between courses, 0 for none. */
export function stoneMat(joint = 1.3, o: MeshLambertMaterialParameters = {}) {
  const m = painted({ side: DoubleSide, ...o });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vec4 swp = vec4(position,1.);\n #ifdef USE_INSTANCING\n swp = instanceMatrix*swp;\n #endif\n vSw = (modelMatrix*swp).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSw; float swH(vec3 p){ p = fract(p*vec3(.1031,.1130,.1377)); p += dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); } float swN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1); return mix(mix(mix(swH(i),swH(i+e.yxx),f.x),mix(swH(i+e.xyx),swH(i+e.yyx),f.x),f.y),mix(mix(swH(i+e.xxy),swH(i+e.yxy),f.x),mix(swH(i+e.xyy),swH(i+e.yyy),f.x),f.y),f.z); }`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vSw, fn = normalize(cross(dFdx(q), dFdy(q)) + vec3(0.,1e-6,0.)); float st = smoothstep(.35,.7,1.-abs(fn.y)), big = swN(q*.35), mid = swN(q*1.7), fine = swN(q*7.), far = smoothstep(.9,.1,fwidth(q.x)+fwidth(q.y)+fwidth(q.z));
        diffuseColor.rgb *= .84 + .2*big + .12*(mid-.5) + .16*(fine-.5)*far; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.08,.97,.88), smoothstep(.5,.8,mid));
        ${joint > 0 ? `float jy = q.y/${joint.toFixed(2)}, w = fwidth(jy), row = floor(jy), jl = smoothstep(.04+w,.02,abs(fract(jy)-.5)*-1.+.5), ang = (abs(fn.x) > abs(fn.z)*1.07 ? q.z : q.x)/${(joint * 1.9).toFixed(2)} + row*.5, wa = fwidth(ang), jv = smoothstep(.022+wa,.01,.5-abs(fract(ang)-.5)); diffuseColor.rgb *= 1. - .3*st*max(jl*smoothstep(.5,.1,w), jv*smoothstep(.3,.05,wa)); diffuseColor.rgb *= 1. + .12*st*(swH(vec3(row,floor(ang),3.))-.5);` : ''} }`);
  }; m.customProgramCacheKey = () => 'hh-stone' + joint; return m;
}
