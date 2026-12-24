/** The one material the whole terminus is painted with, and the sky the lamps pour. Waking, lamp light and window light all happen here, so they cost no draw calls. */
import { BackSide, Color, DoubleSide, Mesh, MeshLambertMaterial, ShaderMaterial, SphereGeometry, Vector4 } from 'three';
import { SKY_GLSL } from '../../src/core';
import { LAMP_COLORS, SKIES } from './skies';
import { PIVOTS } from './lamps';

const six = <T,>(f: (i: number) => T) => Array.from({ length: 6 }, (_, i) => f(i));
export const makeUniforms = () => ({
  /** x z of the lamp, radius the waking has reached, 0..1 strength */
  uWake: { value: six((i) => new Vector4(PIVOTS[i][0], PIVOTS[i][2], -40, 0)) },
  uLampA: { value: six((i) => new Vector4(PIVOTS[i][0], PIVOTS[i][1] + 1, PIVOTS[i][2], 0)) },
  uLampB: { value: six((i) => new Vector4(PIVOTS[i][0], PIVOTS[i][1] + 1, PIVOTS[i][2], 0)) },
  uLampC: { value: six((i) => new Color(LAMP_COLORS[i])) },
  uZen: { value: six((i) => new Color(SKIES[i].zenith)) }, uHor: { value: six((i) => new Color(SKIES[i].horizon)) },
  uPour: { value: six(() => 0) }, uDome: { value: 0.6 }, uDawn: { value: 0 }, uT: { value: 0 }, uAny: { value: 0 }, uShelter: { value: 0 }, /** the lamp on the front of our own train: x y z, strength */ uNose: { value: new Vector4(0, 0, 0, 0) },
});
export type U = ReturnType<typeof makeUniforms>;

const DOME = /* glsl */ `
uniform vec3 uZen[6], uHor[6]; uniform float uPour[6]; uniform float uDome;
float mn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
vec4 mDome(vec3 d){
  float az = atan(d.x, -d.z) * 0.95492966, e = clamp(d.y, 0.0, 1.0);
  float wob = (mn(vec2(az*2.6, e*2.2)) - .5) * .5 + (mn(vec2(az*7.0+9., e*5.0)) - .5) * .16;
  vec3 c = vec3(0.0); float W = 0.0;
  for (int i = 0; i < 6; i++) { if (uPour[i] <= 0.0) continue;
    float a = abs(mod(az - float(i) + 3.0, 6.0) - 3.0) + wob * (1.0 - .75*smoothstep(.85,1.,e));
    float w = smoothstep(0.74, 0.30, a);
    float fall = 1.02 - uPour[i] * 1.2 + (mn(vec2(az*9.0, 3.0+float(i))) - .5) * .22 + a * .12;
    float f = smoothstep(fall - .03, fall + .10, e), edge = f * (1.0 - smoothstep(fall + .08, fall + .26, e)) * (1.0 - smoothstep(.75, 1.0, uPour[i]));
    float streak = .82 + .36 * mn(vec2(az*14.0, e*2.0 + float(i)*7.));
    vec3 k = mix(uHor[i], uZen[i], 1.0 - pow(1.0 - e, 2.4)) * streak; c += (k + uHor[i] * edge * 1.5) * w * f; W += w * f; }
  float al = clamp(W, 0.0, 1.0); return vec4(W > 1e-4 ? c / max(W, .0001) : vec3(0.), al);
}`;

const VERT_PARS = `attribute vec2 kind; uniform float uT, uDawn; varying vec3 vWP, vLP, vWN; flat varying vec2 vK; flat varying float vIH;\n#include <common>`;
const VERT_POS = `#include <begin_vertex>
  vec4 mwp = vec4(transformed, 1.0); vec3 mwn = objectNormal; vIH = 0.0;
  #ifdef USE_INSTANCING
    vIH = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5);
    if (kind.x < 5.5) { transformed.y += max(0., transformed.y - .9) * .011 * sin(uT * .85 + vIH * 6.283) * (1. - uDawn); mwp.y = transformed.y; } // asleep, and breathing
    mwp = instanceMatrix * mwp; mwn = mat3(instanceMatrix) * mwn;
  #endif
  mwp = modelMatrix * mwp; vWP = mwp.xyz; vWN = normalize(mat3(modelMatrix) * mwn); vLP = position; vK = kind;`;
const FRAG_PARS = `#include <common>
varying vec3 vWP, vLP, vWN; flat varying vec2 vK; flat varying float vIH;
uniform vec4 uWake[6], uLampA[6], uLampB[6]; uniform vec3 uLampC[6]; uniform float uDawn, uT, uAny; uniform vec4 uNose;
const vec4 ROOM[5] = vec4[5](vec4(4., 67., -79., 26.), vec4(-154., 3.2, 262., 9.), vec4(-129., 66.6, 218., 13.), vec4(-1.2, 89.6, 73., 11.), vec4(-19., 66., -79.5, 20.));
float mh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float awake(vec2 p, float h){ float w = 0.0; for (int i = 0; i < 6; i++) if (uWake[i].w > 0.0) w = max(w, smoothstep(0.0, 5.0, uWake[i].z - distance(p, uWake[i].xy) - h * 34.0)); return w; }`;
const FRAG_COLOR = `#include <color_fragment>
  vec3 mGlow = vec3(0.0); float kd = vK.x + 0.5; vec3 wn = normalize(vWN);
  { vec2 q = abs(wn.y) > .7 ? vWP.xz : vec2(vWP.x + vWP.z, vWP.y); diffuseColor.rgb *= .78 + .28 * mn(q * .45) + .18 * mn(q * 2.3); }
  float wet = 0.0; if (kd < 1.0 && vK.y > .5 && wn.y > .9) { vec2 q = vec2(vWP.x * .72, vWP.z * .42); q.x += .5 * mod(floor(q.y), 2.); vec2 id = floor(q), f = fract(q), aa = fwidth(q) * 1.2; float j = smoothstep(.0, .02 + aa.x, min(f.x, 1. - f.x)) * smoothstep(.0, .012 + aa.y, min(f.y, 1. - f.y)), far = clamp(max(aa.x, aa.y) * 1.4, 0., 1.);
    diffuseColor.rgb *= mix(mix(.5, .86 + .26 * mh(id), j), .92, far); wet = smoothstep(.42, .72, mn(vWP.xz * .16) * .7 + mn(vWP.xz * .6) * .3) * .85 + .15; diffuseColor.rgb *= 1. - .35 * wet * (1. - uDawn * .6); }
  if (kd > 5.0 && kd < 6.0) { // a carriage side: its windows are drawn here
    if (abs(vLP.x) > 1.45 && vLP.y > 1.9 && vLP.y < 3.35) { float z = vLP.z / 1.62, cell = floor(z), f = fract(z), aa = clamp(fwidth(z) * 1.6, 0.0, 1.0);
      float mz = smoothstep(.12, .17, f) * smoothstep(.88, .83, f), my = smoothstep(2.05, 2.12, vLP.y) * smoothstep(3.2, 3.12, vLP.y), m = mix(mz, .68, aa) * my; if (abs(cell + .5) < 1.0) m = 0.0;
      float h = mh(vec2(cell + sign(vLP.x) * 9.0, vIH * 91.0)), on = awake(vWP.xz, mix(h, .5, aa)) * mix(step(.2, h), .8, aa);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .016, .03), m); mGlow += m * (1. - on) * ltHorizon * (.18 + .22 * h) * smoothstep(2.0, 3.2, vLP.y); mGlow += m * on * mix(vec3(1.5, .74, .26), vec3(1.55, 1.08, .6), h) * (1.0 - .72 * uDawn) * (.85 + .15 * sin(uT * (1. + h) + h * 40.)); } }
  else if (kd > 1.0 && kd < 2.0) { float on = awake(vWP.xz, vK.y) * step(.06, vK.y); mGlow += diffuseColor.rgb * on * 1.5 * (1.0 - .7 * uDawn); vec3 gl = ltHorizon * (.35 + .5 * mh(vec2(vK.y, 3.))) * (.6 + .4 * uDawn); mGlow += gl * (1. - on); diffuseColor.rgb = mix(vec3(.02, .024, .04), diffuseColor.rgb, on * .3); }
  else if (kd > 2.0 && kd < 3.0) { float on = awake(vWP.xz, fract(vIH + vK.y) * .4); float lid = smoothstep(on * 1.5 - .25, on * 1.5 - .35, abs(vLP.y - 1.75) / .3); mGlow += vec3(1.9, 1.45, .8) * lid * on * (1. - .4 * uDawn); diffuseColor.rgb = mix(diffuseColor.rgb * .4, vec3(.9, .8, .6), lid * on); }
  else if (kd > 6.0) { vec2 cp = vLP.xy - vec2(0., 3.7); float cr = length(cp) / .62, ca = atan(cp.x, cp.y), on = awake(vWP.xz, vIH * .6), run = uT * (.12 + 2.5 * smoothstep(.02, .3, uDawn) * (1. - smoothstep(.45, .6, uDawn))) * step(.001, uDawn);
      float mn_ = mix(vIH * 311., 5.236, smoothstep(.35, .6, uDawn)) + run * (1. - smoothstep(.35, .6, uDawn)), hr = mix(vIH * 97., 2.007, smoothstep(.35, .6, uDawn)); float dm = abs(mod(ca - mn_ + 3.14159, 6.28318) - 3.14159), dh = abs(mod(ca - hr + 3.14159, 6.28318) - 3.14159);
      float ink = max(step(dm * cr, .05) * step(cr, .82), step(dh * cr, .07) * step(cr, .55)); ink = max(ink, step(.8, cr) * step(cr, .92) * step(abs(fract(ca * 1.90986 + .5) - .5), .1)); ink = max(ink, step(.94, cr));
      vec3 paper = mix(ltHorizon * .9 + .02, vec3(1.35, 1.08, .74), on * (1. - .3 * uDawn)); mGlow += paper * (1. - ink * .93); diffuseColor.rgb *= .1; }
  else if (kd > 4.0 && kd < 5.0) mGlow += diffuseColor.rgb * vK.y;`;
const FRAG_EMIT = `#include <emissivemap_fragment>
  { vec3 mSun = vec3(0.); vec3 lamp = vec3(0.0), V = normalize(cameraPosition - vWP); float isRail = step(3.0, kd) * step(kd, 4.0);
    if (uAny > 0.0) for (int i = 0; i < 6; i++) { if (uLampA[i].w <= 0.0) continue; vec3 a = uLampA[i].xyz, ab = uLampB[i].xyz - a; float t = clamp(dot(vWP - a, ab) / max(dot(ab, ab), .01), 0.0, 1.0); vec3 L = a + ab * t - vWP; float d2 = dot(L, L); L /= sqrt(d2) + .001;
      vec3 A = a + vec3(0., 1.6, 0.) - vWP; float da = dot(A, A); A /= sqrt(da) + .001; float nl = max(dot(wn, L) * (gl_FrontFacing ? 1. : -1.), 0.0) * .8 + .2, na = max(dot(wn, A) * (gl_FrontFacing ? 1. : -1.), 0.0) * .85 + .15;
      vec3 H = normalize(A + V); float sp = isRail * pow(max(1.0 - abs(H.z), 0.0) * max(H.y, 0.0), 1.0) * 2.0;
      lamp += uLampC[i] * uLampA[i].w * ((nl * .55) / (1.0 + d2 * .10) + (na * 1.5 + sp * 3.) / (1.0 + da * .013)); }
    for (int i = 0; i < 5; i++) { vec3 A = ROOM[i].xyz - vWP; float da = length(A); if (da < ROOM[i].w) { A /= da + .001; bool inside = (i == 0 || i == 4) ? (vWP.z < -70.5 && vWP.z > -87.6) : i == 1 ? abs(vWP.x + 154.) < 1.58 : i == 2 ? true : abs(vWP.x + 1.2) < 1.62; if (inside) { float k = 1. - da / ROOM[i].w; lamp += vec3(1.25, .82, .48) * k * k * (.35 + 1.1 * max(dot(wn, A) * (gl_FrontFacing ? 1. : -1.), 0.)) * (.4 + .6 * awake(ROOM[i].xz, 0.)) * 1.5; } } }
    if (uNose.w > 0.) { vec3 A = uNose.xyz - vWP; float da = dot(A, A); A /= sqrt(da) + .001; lamp += vec3(1.0, .72, .42) * uNose.w * (max(dot(wn, A) * (gl_FrontFacing ? 1. : -1.), 0.) * .8 + .25) / (1. + da * .006); }
    if (uDawn > .3 && vWP.z > -69. && ltSunDir.z < -.1) { vec3 q = vWP + ltSunDir * ((-70. - vWP.z) / ltSunDir.z); vec2 c = q.xy - vec2(0., 50.); float r = length(c), g = atan(c.x, c.y) * 7.6394, k = 0.; vec3 L = vec3(0.); float soft = .02 + .0009 * (vWP.z + 70.);
      if (r < 33.) { L = vec3(1.5, 1.08, .62); k = 1. - .55 * smoothstep(soft * 26., 0., abs(r - 26.)) - .5 * smoothstep(soft * 26., 0., abs(r - 7.6)); k *= 1. - .35 * smoothstep(.12 + soft, .0, abs(fract(g * .25) - .5) * 2.) * step(26., r); k *= smoothstep(33., 32., r); }
      else if (r > 39. && r < 60.) { vec2 id = vec2(floor(g), step(48., r)); float h = mh(id + 3.); vec3 pc = h < .2 ? vec3(1.5, .5, .32) : h < .42 ? vec3(1.5, 1., .36) : h < .6 ? vec3(1.3, .42, .62) : h < .8 ? vec3(.35, .75, 1.4) : vec3(.75, .48, 1.4); L = pc * 1.25; k = smoothstep(.0, .1 + soft, fract(g)) * smoothstep(1., .9 - soft, fract(g)) * smoothstep(39., 40., r) * smoothstep(60., 59., r) * (1. - smoothstep(.9, .2, abs(r - 48.))); }
      if (q.y > 17.5) { float nl = max(dot(wn, ltSunDir) * (gl_FrontFacing ? 1. : -1.), 0.); mSun = L * k * smoothstep(.3, .85, uDawn) * (.25 + 1.9 * nl); } }
    totalEmissiveRadiance += diffuseColor.rgb * (lamp + mSun * ltSunColor * 1.5) + mGlow;
    if (wet > 0. && vWP.z > -68.) { vec3 n2 = normalize(vec3((mn(vWP.xz * 1.7) - .5) * .02, 1., (mn(vWP.xz * 1.3 + 7.) - .5) * .05)), R = reflect(-V, n2); float fr = .1 + .9 * pow(1. - max(dot(V, n2), 0.), 4.); vec3 rc = mix(ltHorizon, ltZenith, 1. - pow(1. - clamp(R.y, 0., 1.), 2.6)) * .55; vec4 dm = mDome(R); rc = mix(rc, dm.rgb * uDome * .6, dm.a);
      if (R.z < -.05) { float t = (-70. - vWP.z) / R.z; vec2 c = vWP.xy + R.xy * t - vec2(0., 50.); float r = length(c), sf = 1. + t * .035; if (c.y < -32.4) { rc *= smoothstep(-31., -34., c.y) * -.7 + 1.; } float a = mod(atan(c.x, c.y) * .95492966 + 6., 6.); vec3 dc = ltHorizon * 1.7 + vec3(.05, .055, .07); for (int i = 0; i < 6; i++) { float dd = abs(mod(a - float(i) - .5 + 3., 6.) - 3.); dc = mix(dc, uHor[i] * 1.05, smoothstep(.55 + sf * .03, .45 - sf * .03, dd) * smoothstep(0., .5, uPour[i])); } dc = mix(dc, vec3(1.7, 1.15, .7), uDawn); rc = mix(rc, dc, smoothstep(33. + sf, 32. - sf, r) * (1. - .3 * smoothstep(sf, 0., abs(r - 26.)))); }
      totalEmissiveRadiance += rc * fr * wet * 1.15; }
    if (isRail > .5) { float fr = pow(1.0 - max(dot(V, vec3(0., 1., 0.)), 0.0), 3.0); vec3 R = reflect(-V, vec3(0., 1., 0.)); totalEmissiveRadiance += (ltHorizon * (.18 + 1.0 * fr) * vK.y + ltSunColor * pow(max(dot(R, ltSunDir), 0.0), 24.0) * 1.6 + lamp * .22) * smoothstep(.2, .7, wn.y); } }`;
const FRAG_FOG = `#ifdef USE_FOG
    { float d = length(vLtRel); vec3 dir = vLtRel / max(d, 1e-4); float k = max(ltFog.y, 1e-5), a = k * (cameraPosition.y - ltFog.z), b = k * vLtRel.y;
      float integ = exp(-clamp(a, -4.0, 40.0)) * (abs(b) > 1e-3 ? (1.0 - exp(-clamp(b, -30.0, 40.0))) / b : 1.0), f = min(1.0 - exp(-ltFog.x * d * min(integ, 30.0)), ltFog.w);
      vec3 sd = normalize(vec3(dir.x, max(dir.y, -0.02), dir.z)); vec3 sky = ltSkyColor(sd); vec4 dm = mDome(sd); sky = mix(sky, dm.rgb * uDome, dm.a * step(.001, uDome) * min(uDome * 1.6, 1.0));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, sky, f); }
  #endif`;
export function sleeping(u: U): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <begin_vertex>', VERT_POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_PARS + DOME).replace('#include <color_fragment>', FRAG_COLOR).replace('#include <emissivemap_fragment>', FRAG_EMIT).replace('#include <fog_fragment>', FRAG_FOG);
  };
  m.customProgramCacheKey = () => 'morning-sleeping'; return m;
}
/** The poured sky, behind everything. */
export function makeDome(u: U): Mesh {
  const m = new ShaderMaterial({
    side: BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { ...u },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.999998; }`,
    fragmentShader: `${SKY_GLSL}\nvarying vec3 vD; uniform float uT; ${DOME}\nvoid main(){ vec3 d = normalize(vD); vec4 c = mDome(vec3(d.x, max(d.y, 0.0), d.z)); float a = c.a * min(uDome * 1.6, 1.0) * smoothstep(-.12, .02, d.y); vec3 q = floor(d * 150.); float r = fract(sin(dot(q, vec3(12.98, 78.23, 37.7))) * 43758.5); c.rgb += vec3(1.,.95,.85) * step(.9975, r) * smoothstep(.45, .1, length(fract(d * 150.) - .5)) * (.6 + .4 * sin(uT * 2. + r * 9e3)) * smoothstep(.15, .5, d.y) * 1.4; gl_FragColor = vec4(c.rgb * uDome, a); }`,
  });
  const s = new Mesh(new SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10; s.name = 'poured sky'; return s;
}
