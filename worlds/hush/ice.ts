/** The stuff of Hush: snow and ice that light up when sound passes through them. */
import { Color, DoubleSide, MeshLambertMaterial, Vector4, type Material, type MeshLambertMaterialParameters } from 'three';

/** Rings of light from calls. xyz: where it began, w: how far it has got. Second: strength, colour mix. */
export const PULSES = 4;
export const pulseU = { hP: { value: Array.from({ length: PULSES }, () => new Vector4(0, 0, 0, -99)) }, hS: { value: Array.from({ length: PULSES }, () => 0) }, hDawn: { value: 0 }, hBeat: { value: 0 } };
export const PULSE_GLSL = /* glsl */ `
uniform vec4 hP[${PULSES}]; uniform float hS[${PULSES}]; uniform float hDawn, hBeat;
float hushPulse(vec3 p){ float s = 0.; for (int i = 0; i < ${PULSES}; i++) { if (hS[i] <= 0.) continue; float d = distance(p, hP[i].xyz) - hP[i].w; float w = 1.5 + hP[i].w * .022;
  s += hS[i] * (exp(-d * d / (w * w)) + step(d, 0.) * exp(d * .045) * .3 * pow(.5 + .5 * sin(d * 1.15), 5.)); } return s; }
float hHash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float hNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hHash(i), hHash(i + vec3(1,0,0)), f.x), mix(hHash(i + vec3(0,1,0)), hHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hHash(i + vec3(0,0,1)), hHash(i + vec3(1,0,1)), f.x), mix(hHash(i + vec3(0,1,1)), hHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };
/** Add a world position and the pulses to one of three's materials. `body` may change `outgoingLight`. */
export function hushed<T extends Material>(m: T, key: string, body: string, extra: Record<string, { value: unknown }> = {}, decl = '', vert = ''): T {
  m.onBeforeCompile = ((s: Shader) => {
    Object.assign(s.uniforms, pulseU, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vH;\n${decl.includes('//V') ? decl.split('//V')[1] : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`).replace('#include <project_vertex>', `#include <project_vertex>\n vec4 hw = vec4(transformed, 1.); \n#ifdef USE_INSTANCING\n hw = instanceMatrix * hw;\n#endif\n vH = (modelMatrix * hw).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vH;\n${PULSE_GLSL}\n${decl.split('//V')[0]}`).replace('#include <opaque_fragment>', `{ vec3 hV = normalize(vViewPosition); float hF = pow(1. - clamp(dot(normal, hV), 0., 1.), 2.4); float pul = hushPulse(vH);\n${body}\n}\n#include <opaque_fragment>`);
  }) as never;
  m.customProgramCacheKey = () => 'hush-' + key; return m;
}
/** Snow: cold sparkle, and the ring of a call running over it. */
export const snowMat = () => hushed(new MeshLambertMaterial({ vertexColors: true }), 'snow', `
  float gd = length(vViewPosition); vec3 cell = floor(vH * 9.); float sp = step(.9925, hHash(cell)) * smoothstep(46., 6., gd); float tw = pow(.5 + .5 * sin(ltTime * 1.7 + hHash(cell + 7.) * 60. + dot(hV, vec3(37., 11., 29.))), 7.);
  outgoingLight += vec3(.75, .92, 1.) * sp * tw * (1.1 + hDawn);
  outgoingLight += mix(vec3(.12, .62, .95), vec3(1., .55, .3), hDawn * .8) * pul * (.55 + .6 * diffuseColor.b);`);
/** Frozen sound: vertex colour is its tint. inner is its own light, seams run through it like a score. */
export function iceMat(o: { inner?: number; rim?: number; seam?: number; key?: string } & MeshLambertMaterialParameters = {}): MeshLambertMaterial & { u: { hI: { value: Vector4 } } } {
  const { inner = 0.35, rim = 1, seam = 0.5, key, ...rest } = o, u = { hI: { value: new Vector4(inner, rim, seam, 0) } }; void key;
  const m = hushed(new MeshLambertMaterial({ vertexColors: true, ...rest }), 'ice' + (rest.transparent ? 't' : ''), `
  float n = hNoise(vH * .33), n2 = hNoise(vH * vec3(1.9, .7, 1.9) + n * 3.); float crack = smoothstep(.06, .0, abs(n2 - .5)) * .8 + smoothstep(.02, .0, abs(n - .5)) * .7;
  float deep = pow(clamp(dot(normal, hV), 0., 1.), 1.4); vec3 base = diffuseColor.rgb;
  outgoingLight += base * hI.x * (.35 + .9 * deep * n) + mix(base, vec3(.8, .95, 1.), .55) * hF * hI.y * mix(vec3(.34, .5, .62), vec3(1., .62, .42), hDawn) + vec3(.55, .85, 1.) * crack * hI.z * .3 * (.4 + hI.x);
  outgoingLight += (mix(vec3(.35, .9, 1.), base * 2., .4)) * pul * 1.5;`, u) as MeshLambertMaterial & { u: typeof u };
  m.u = u; return m;
}
/** Everything else: wood, stone, cloth. Only the pulse is added. */
export const plainMat = (o: MeshLambertMaterialParameters = {}) => hushed(new MeshLambertMaterial({ vertexColors: true, ...o }), 'plain', `outgoingLight += vec3(.18, .6, .85) * pul * (.35 + hF);`);
export const both = DoubleSide;
export const C = { snow: new Color('#b4cbee'), snowShade: new Color('#6f8fc8'), ice: '#4fbad4', iceDeep: '#17559a', icePale: '#bdeaf5', timber: '#3a2a2c', timberWarm: '#5b3a30', rock: '#262c44', amber: '#ffb45e' };
