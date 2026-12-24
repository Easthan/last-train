/** Light inside the Movement. No lamp in the hall is a real light: the great dial is a rose window, and one shader works out
 *  what comes through it (rays, soft glow, reflections in the brass) for every surface, from the hour. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, Mesh, ShaderMaterial, Vector2, type MeshStandardMaterial } from 'three';
import { clamp, lerp, smooth } from '../../src/core';
import { FACE } from './layout';
import type { Hours } from './hours';

/** Sideways and downward metres that a ray moves for each metre it goes into the hall. */
export const shearX = (h: number) => (h > 4.75 && h < 20.05 ? clamp(Math.tan(clamp(((h - 12) * Math.PI) / 12, -1.3, 1.3)), -1.15, 1.15) : clamp(Math.tan(clamp((((h + 12) % 24 - 12) * Math.PI) / 12, -1.3, 1.3)), -1.15, 1.15));
export const shearY = (h: number) => (h > 4.75 && h < 20.05 ? 0.14 + 0.35 * Math.sin((Math.PI * (h - 5.2)) / 14.4) : 0.2 + 0.24 * Math.sin((Math.PI * ((h - 20.05 + 24) % 24)) / 8.7));

type K = [number, string, number, string, number];
/** hour, colour and strength of the rays, colour and strength of the glow */
const K: K[] = [[0, '#9db4ff', 1.25, '#6478d8', 0.85], [4, '#9db4ff', 1.2, '#6478d8', 0.8], [5.6, '#ff9c80', 1.1, '#e88a8c', 0.8], [8, '#ffd9a0', 1.7, '#f0cba8', 1.0], [12, '#fff0cc', 1.9, '#f3e2c0', 1.15], [16, '#ffd090', 1.8, '#f4c890', 1.15], [18.83, '#ff9a48', 1.7, '#ffa45e', 1.1], [19.8, '#ff5a48', 1.0, '#d8566a', 0.8], [21.4, '#9db4ff', 1.2, '#6478d8', 0.8], [24, '#9db4ff', 1.25, '#6478d8', 0.85]];
const cols = K.map(([h, a, b, c, d]) => ({ h, sun: new Color(a).multiplyScalar(b), win: new Color(c).multiplyScalar(d) }));

export class Light {
  readonly u = { uSun: { value: new Color() }, uWin: { value: new Color() }, uSh: { value: new Vector2() }, uHand: { value: 0 }, uDoor: { value: 0 }, uTime: { value: 0 } };
  update(H: Hours, time: number) {
    const h = H.h; let i = 0; while (i < cols.length - 2 && cols[i + 1].h <= h) i++; const a = cols[i], b = cols[i + 1], f = smooth(a.h, b.h, h);
    this.u.uSun.value.copy(a.sun).lerp(b.sun, f); this.u.uWin.value.copy(a.win).lerp(b.win, f);
    // As the sun hands over to the moon the rays fade out, swing round, and fade back in.
    const tw = Math.min(smooth(0, 0.7, Math.abs(h - 4.75)), smooth(0, 0.7, Math.abs(h - 20.05))); this.u.uSun.value.multiplyScalar(tw);
    this.u.uSh.value.set(shearX(h), shearY(h)); this.u.uHand.value = -((h - 12) / 24) * Math.PI * 2; this.u.uTime.value = time;
  }
}
const C = `vec3(${FACE.x.toFixed(1)}, ${FACE.y.toFixed(1)}, ${FACE.z.toFixed(1)})`;
/** The enamel as a stained rose: 24 cells for the hours, petals, a clear heart, leading, and the shadow of the hand outside. */
const ROSE = /* glsl */ `
uniform vec3 uSun, uWin; uniform vec2 uSh; uniform float uHand, uTime;
float hhR(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float hhV(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hhR(i),hhR(i+vec2(1,0)),f.x),mix(hhR(i+vec2(0,1)),hhR(i+vec2(1,1)),f.x),f.y); }
vec3 rose(vec2 p, float s) {
  float r = length(p) / 80.; if (r > 1.) return vec3(0.); float a = atan(p.x, p.y) / 6.2831853 + .5, c = a * 24., k = abs(fract(c) - .5), id = floor(c), w = .006 + s;
  vec3 amber = vec3(1.,.5,.13), red = vec3(.92,.2,.15), cream = vec3(1.,.9,.7), green = vec3(.2,.62,.52), plum = vec3(.42,.2,.45);
  vec3 o = r > .9 ? mix(cream, amber, step(.5, fract(a*72.))) : r > .64 ? (mod(id, 2.) < .5 ? amber : mix(cream, red, .55)) : cream;
  float line = 1.;
  #define LEAD(d, t) line *= smoothstep(t - w, t + w, d)
  LEAD(abs(r-.9), .006); LEAD(abs(r-.64), .009); LEAD(abs(r-.975), .004); LEAD(abs(r-.2), .008);
  if (r > .64 && r < .9) { LEAD((.5-k) * r * .26, .005); float g = length(vec2(k * r * .26 * 3.2, (r-.77)*3.4)); o = mix(o, cream, smoothstep(.2+s*4., .16-s*2., g)); LEAD(abs(g-.2)*.3, .004); }
  if (r < .64 && r > .2) { float t = (r-.2)/.44, q1 = abs(fract(a*12. + t*.5) - .5), q2 = abs(fract(a*12. - t*.5) - .5); float m = (q1-.25)*(q2-.25); o = m > 0. ? mix(green, cream, t*.6) : mix(red, amber, t); LEAD(abs(q1-.25)*r*.5, .005); LEAD(abs(q2-.25)*r*.5, .005); o = mix(o, plum, .35*(1.-t)); }
  if (r < .2) { o = mix(vec3(1.,.97,.88), amber, smoothstep(.09,.2,r)); if (r < .0625) return vec3(3.2); }
  float ch = cos(uHand), sh = sin(uHand); vec2 h = vec2(ch*p.x + sh*p.y, -sh*p.x + ch*p.y); float hw = h.y > -12. && h.y < 74. ? 2. + 3.4*smoothstep(47.,56.,h.y)*smoothstep(66.,60.,h.y) - 1.4*smoothstep(62.,74.,h.y) : -9.;
  line *= smoothstep(-.15, .15 + s*40., abs(h.x) - hw + (h.y > 74. || h.y < -12. ? 20. : 0.));
  if (abs(p.x) < 6.8 && p.y < -59.5 && p.y > -74.) return vec3(.1);
  return o * mix(.1, 1., line);
}`;
const VERT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_vertex>
#ifdef SPIRAL
attribute vec4 aSp; uniform vec4 uSpiral, uCoil;
#endif
varying vec3 vC, vW, vN;
void main(){
  #include <beginnormal_vertex>
  #include <begin_vertex>
  #ifdef SPIRAL
    float sr = mix(uSpiral.x, uSpiral.y, pow(aSp.x, uCoil.y)), sa = uSpiral.z * 6.2831853 * aSp.x + uCoil.x * (1. - aSp.x); vec2 sd = vec2(cos(sa), sin(sa));
    transformed = vec3(sd * (sr + aSp.y * uSpiral.w), aSp.z); objectNormal = aSp.w > .5 ? vec3(0., 0., sign(aSp.z)) : vec3(sd * sign(aSp.y), 0.);
  #endif
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vC = color; vW = (m * vec4(transformed, 1.)).xyz; vN = mat3(m) * objectNormal; vec4 mvPosition = viewMatrix * vec4(vW, 1.); gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;
const FRAG = /* glsl */ `
#include <common>
#include <clipping_planes_pars_fragment>
varying vec3 vC, vW, vN;
${ROSE}
float eng(float x, float w){ float d = abs(fract(x)-.5), a = fwidth(x); return smoothstep(w+a, w, d) * smoothstep(1., .25, a); }
void main(){
  #include <clipping_planes_fragment>
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - vW), c = vC; float up = N.y; vec2 q0 = vW.xz - vec2(-170., -672.);
  #if KIND == 0
    float steepy = 1. - abs(up); vec2 uv = vec2(abs(N.x) > .7 ? vW.z : vW.x, vW.y);
    if (vW.y < .4 && up > .8) { // The floor is a plate: stone rings round the rail's axle, brass inlay, a perlage of small circles.
      float r = length(q0), a = atan(q0.y, q0.x); vec2 pc = q0 / 2.6; pc.x += .5 * mod(floor(pc.y), 2.); float pl = length(fract(pc) - .5); c *= .84 + .3 * hhR(floor(pc)) * smoothstep(.55, .2, pl) + .1 * sin(pl * 40.) * smoothstep(120., 20., length(cameraPosition - vW));
      c = mix(c, vec3(.52,.24,.17), .8 * smoothstep(.5, .49, abs(fract(r / 24.) - .5) * 1.6)); c = mix(c, vec3(.8,.52,.2), max(max(eng(r / 24. + .19, .008), eng(r / 24. - .19, .008)), eng(a * 24. / 6.2831853, .006) * step(12., r)));
    } else { float cs = floor(uv.y / 3.1); c *= .9 + .16 * hhV(uv * .5) + .1 * hhR(vec2(cs, floor(uv.x / 6.2 + .5 * mod(cs, 2.)))); c *= 1. - .3 * steepy * max(eng(uv.y / 3.1, .02), eng(uv.x / 6.2 + .5 * mod(cs, 2.), .012)); }
    if (vW.y > 93. && abs(N.z) < .6) { // Night sky in gilt nails: the builders left the stars where nobody would look for them.
      vec2 g = vec2(atan(vW.y - 80., vW.x + 170.) * 34., vW.z * .42), id = floor(g); float r = hhR(id), k = length(fract(g) - .5 - .3 * (vec2(hhR(id + 3.1), hhR(id + 7.7)) - .5)); c = mix(c, vec3(1.6,1.15,.5), step(.55, r) * smoothstep(.05 + .1 * r * r, .02, k)); }
    const float metal = .14;
  #else
    // Brass: Geneva stripes on flat plates, turned rings elsewhere come from the vertex paint.
    float st = abs(N.z) > .7 ? (vW.x + vW.y) : abs(up) > .7 ? (vW.x - vW.z) : 0.; c *= abs(N.z) + abs(up) > .75 ? .86 + .22 * abs(fract(st / 1.9) - .5) * 2. : 1.; float metal = .8;
    if (up > .9) { float dd = length(cameraPosition - vW); vec2 pq = vW.xz / .62; pq.x += .5 * mod(floor(pq.y), 2.); vec2 pf = fract(pq) - .5; float pr = length(pf); c *= 1. + smoothstep(26., 6., dd) * (.1 * sin(pr * 34.) * smoothstep(.5, .3, pr) + .06 * sin(atan(pf.y, pf.x) * 2. + 1.) - .05); }
  #endif
  float d = max(0., -588. - vW.z); vec3 T = normalize(vec3(-uSh.x, uSh.y, 1.)), toW = ${C} - vW; float dw = length(toW); toW /= dw;
  // Rays: trace this point back along the light to the dial, and see which glass it came through.
  vec3 ray = rose(vW.xy - ${C}.xy + vec2(-uSh.x, uSh.y) * d, .002 + d * .00006) * uSun * max(0., dot(N, T) * .9 + .1) * exp(-d * .0035);
  vec3 soft = uWin * (max(0., dot(N, toW) * .8 + .2) * 1.05 / (1. + dw * dw / 7000.));
  // Lamps stand in a lattice along the walls and piers, so one distance finds the nearest.
  vec3 lp = vec3(abs(vW.x + 170.) - 76., mod(vW.y - 4.4 + 11.77, 23.55) - 11.77, mod(vW.z + 602., 20.) - 10.); if (vW.y > 100.) lp.y = vW.y - 98.6; if (vW.z < -753.) lp = vec3(abs(vW.x + 170.) - 6.7, vW.y - 24., mod(vW.z + 768., 12.) - 6.); float l2 = dot(lp, lp);
  vec3 lamp = vec3(1., .5, .2) * (1.5 / (1. + l2 / 9.) + .3 / (1. + l2 / 160.));
  vec3 amb = mix(vec3(.1,.062,.085), vec3(.075,.095,.15), up * .5 + .5) + vec3(.09,.045,.03) * exp(-vW.y * .03) + uWin * .055 + (uWin * .2 + vec3(.05,.03,.04)) * max(0., -up) * smoothstep(40., 110., vW.y);
  vec3 o = c * (ray * (1. - .35 * metal) + soft + lamp + amb);
  vec3 R = reflect(-V, N); float hit = 0.; vec3 rf = mix(vec3(.07,.035,.04), vec3(.1,.12,.17), R.y * .5 + .5);
  if (R.z > .02) { vec2 rp = vW.xy - ${C}.xy + R.xy / R.z * d; hit = smoothstep(86., 60., length(rp)); rf += rose(rp, .05) * uWin * hit * 1.5; } rf += vec3(1.,.5,.2) * .3 / (1. + l2 / 60.);
  float fr = pow(1. - max(0., dot(N, V)), 4.); o += mix(vec3(1.), c * 1.7, metal) * rf * (metal * .55 + fr * .4);
  float far = length(cameraPosition - vW), hz = 1. - exp(-far * .0032); o = mix(o, vec3(.05,.04,.07) + uWin * .13 * smoothstep(210., 0., d) * (.5 + .5 * smoothstep(0., 90., vW.y)), hz * .7);
  gl_FragColor = vec4(o, 1.);
}`;
export type Kind = 'stone' | 'brass';
/** The one material of the hall. Works with wheels() and InstancedMesh. */
export function hallMat(L: Light, kind: Kind, o: { spiral?: { value: [number, number, number, number]; coil: { value: { x: number; y: number; z: number; w: number } } }; side?: 0 | 2 } = {}): ShaderMaterial {
  const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, clipping: true, side: o.side ? DoubleSide : FrontSide, defines: { KIND: kind === 'stone' ? 0 : 1, ...(o.spiral ? { SPIRAL: '' } : {}) }, uniforms: { ...L.u, ...(o.spiral ? { uSpiral: { value: o.spiral.value }, uCoil: o.spiral.coil } : {}) } });
  return m;
}
export const forWheels = (m: ShaderMaterial) => m as unknown as MeshStandardMaterial;

/** The dial from behind: glass with the day in it. */
export function windowMesh(L: Light): Mesh {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-80, -80, 0, -80, 80, 0, 80, 80, 0, 80, -80, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new Mesh(g, new ShaderMaterial({ clipping: true, uniforms: L.u, side: FrontSide, vertexShader: `#include <clipping_planes_pars_vertex>\nvarying vec2 vP; varying vec3 vR; void main(){ vP = position.xy; vec4 w = modelMatrix*vec4(position,1.); vR = w.xyz - cameraPosition; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>\nvarying vec2 vP; varying vec3 vR; ${ROSE} void main(){\n#include <clipping_planes_fragment>\n float r = length(vP); if (r > 79.9 || r < 5.02 || (abs(vP.x) < 6.6 && vP.y < -59. - max(0., abs(vP.x)-3.)*.3 && vP.y > -73.6)) discard;
      vec3 T = normalize(vec3(-uSh.x, uSh.y, 1.)); float s = pow(max(0., dot(normalize(vR), T)), 5.), n = hhV(vP*.35)*.5 + hhV(vP*1.7)*.25 + hhV(vP*7.)*.12; vec3 c = rose(vP, fwidth(r)*.012); gl_FragColor = vec4(c * (uWin*(.5 + .42*n) + uSun*s*.4), 1.); }` }));
  m.position.set(FACE.x, FACE.y, FACE.z - 0.12); return m;
}
/** Dusty rays: sheets hung along the light, coloured by the glass they start at. */
export function shafts(L: Light, n: number): Mesh {
  const P: number[] = [], A: number[] = [], I: number[] = []; for (let i = 0; i < n; i++) { const a = -0.9 + (i / n) * 6.283 + 0.13, r0 = i % 2 ? 22 : 12, r1 = 72; for (let j = 0; j <= 8; j++) for (const k of [0, 1]) { const r = k ? r1 : r0; P.push(Math.sin(a) * r, Math.cos(a) * r, j / 8); A.push(k, a); } for (let j = 0; j < 8; j++) { const b = i * 18 + j * 2; I.push(b, b + 1, b + 3, b, b + 3, b + 2); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aK', new BufferAttribute(new Float32Array(A), 2)); g.setIndex(I);
  const m = new Mesh(g, new ShaderMaterial({ clipping: true, uniforms: L.u, side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `#include <clipping_planes_pars_vertex>\nuniform vec2 uSh; attribute vec2 aK; varying vec3 vS; varying vec2 vK; varying float vD; void main(){ vK = aK; float d = position.z*158. + 2.; vec3 w = vec3(${FACE.x.toFixed(1)} + position.x + uSh.x*d, ${FACE.y.toFixed(1)} + position.y - uSh.y*d, -588. - d); vS = vec3(position.xy, d); vec4 mvPosition = viewMatrix*vec4(w,1.); vD = -mvPosition.z; gl_Position = projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>\nvarying vec3 vS; varying vec2 vK; varying float vD; ${ROSE} void main(){\n#include <clipping_planes_fragment>\n float e = smoothstep(0.,.3,vK.x)*smoothstep(1.,.75,vK.x), dust = .45 + .9*hhV(vec2(length(vS.xy)*.12, vS.z*.02 - uTime*.05))*hhV(vec2(length(vS.xy)*.6, vS.z*.06 + uTime*.03)); float r = length(vS.xy); vec3 c = rose(vS.xy, .05);
      gl_FragColor = vec4((c*.7+.3)*uSun*e*dust*.055*exp(-vS.z*.011)*smoothstep(3.,22.,vD), 1.); }` }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}
export { lerp };
