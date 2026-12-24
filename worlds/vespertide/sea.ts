/**
 * The sea, and the air the bells open in it.
 * Every material here is told where the spheres of air are. Colour is lost along the length of WATER a ray crosses,
 * not along distance, so what stands in air keeps its colour, and lamps burn only where it is dry.
 */
import { Color, DoubleSide, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, Vector4, type BufferGeometry, type Material, type MeshLambertMaterialParameters, type MeshStandardMaterialParameters } from 'three';
import { SKY_GLSL, styleUniforms, type WorldContext } from '../../src/core';
import { SEA } from './layout';

/** 0 Vesper's Long Breath, 1 the station, 2..6 the great bells, 7 the handbell. */
export const SLOTS = 8;
export const seaU = {
  vtDome: { value: Array.from({ length: SLOTS }, () => new Vector4(0, -9999, 0, 0)) },
  /** Amber light in each dome: position, strength. */
  vtLamp: { value: Array.from({ length: SLOTS }, () => new Vector4(0, -9999, 0, 0)) },
  /** x water thickness, y caustics, z unused, w sea level */
  vtSea: { value: new Vector4(0.0027, 1, 0, SEA) },
  vtTime: { value: 0 },
  /** Player's feet, for grass and shoals that part. */
  vtMe: { value: new Vector3() },
};
/** Shared by vertex and fragment: vtDry(world position) is 1 in air, 0 in water. */
export const SEA_GLSL = /* glsl */ `
#ifndef VT_SEA
#define VT_SEA
uniform vec4 vtDome[${SLOTS}]; uniform vec4 vtLamp[${SLOTS}]; uniform vec4 vtSea; uniform float vtTime; uniform vec3 vtMe;
float vtShell(vec3 p){ float m = 1e5; for (int i = 0; i < ${SLOTS}; i++) if (vtDome[i].w > 0.2) m = min(m, distance(p, vtDome[i].xyz) - vtDome[i].w); return m; }
float vtDry(vec3 p){ return max(1.0 - smoothstep(-0.25, 0.25, vtShell(p)), step(vtSea.w, p.y)); }
float vtCaustic(vec2 p){ float t = vtTime * 0.7; p *= 1.6; vec2 q = p + 0.75 * vec2(sin(p.y * 1.15 + t), cos(p.x * 1.05 - t * 0.8)); q += 0.4 * vec2(sin(q.y * 2.3 - t * 1.2 + 1.7), cos(q.x * 2.1 + t)); float a = abs(sin(q.x) + sin(q.y * 1.13)), b = abs(sin(q.x * 0.71 + q.y * 0.83 + t * 0.4) + cos(q.y * 0.67 - q.x * 0.52)); return clamp(pow(max(1.0 - a * 0.8, 0.0), 3.0) + 0.7 * pow(max(1.0 - b * 0.8, 0.0), 4.0), 0.0, 1.5); }
float vtH(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vtN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(vtH(i), vtH(i + vec3(1,0,0)), f.x), mix(vtH(i + vec3(0,1,0)), vtH(i + vec3(1,1,0)), f.x), f.y), mix(mix(vtH(i + vec3(0,0,1)), vtH(i + vec3(1,0,1)), f.x), mix(vtH(i + vec3(0,1,1)), vtH(i + vec3(1,1,1)), f.x), f.y), f.z); }
/** Metres of water between the eye and a point d metres along dir. */
float vtWaterLen(vec3 eye, vec3 dir, float d){
  float a = 0.0, b = d; float over = eye.y - vtSea.w;
  if (over > 0.0) { if (dir.y >= -1e-4) return 0.0; a = min(d, over / -dir.y); } else if (dir.y > 1e-4) b = min(d, -over / dir.y);
  float big = 0.0, sum = 0.0;
  for (int i = 0; i < ${SLOTS}; i++) { vec4 D = vtDome[i]; if (D.w < 0.2) continue; vec3 o = eye - D.xyz; float q = dot(o, dir), h = q * q - dot(o, o) + D.w * D.w; if (h <= 0.0) continue; h = sqrt(h); float l = max(0.0, min(-q + h, b) - max(-q - h, a)); if (i == 0) big = l; else sum += l; }
  return max(0.0, b - a - max(big, sum));
}
#endif
`;
const FOG = /* glsl */ `
#ifdef USE_FOG
{
  float d = length(vLtRel); vec3 dir = vLtRel / max(d, 1e-4); vec3 W = cameraPosition + vLtRel;
  float shell = vtShell(W); float dry = max(1.0 - smoothstep(-0.25, 0.25, shell), step(vtSea.w, W.y));
  #ifdef VT_LIT
    vec3 wn = normalize(transpose(mat3(viewMatrix)) * normal);
    float shallow = smoothstep(-170.0, 150.0, W.y);
    float ca = vtSea.y * vtCaustic(W.xz * 0.13 + W.y * 0.03) * (0.35 + 0.95 * smoothstep(0.3, 0.75, vtN(vec3(W.xz * 0.018, vtTime * 0.05)))) * exp(-d * 0.004) * (0.25 + 0.75 * max(wn.y, 0.0)) * (0.12 + shallow);
    vec3 wetC = gl_FragColor.rgb * vec3(0.5, 0.92, 1.0) * (0.88 + 1.15 * ca) + diffuseColor.rgb * vec3(0.04, 0.12, 0.14) * ca;
    vec3 dryC = gl_FragColor.rgb;
    for (int i = 0; i < ${SLOTS}; i++) { vec4 L = vtLamp[i]; if (L.w < 0.01) continue; vec3 l = L.xyz - W; float r2 = dot(l, l), R = max(vtDome[i].w, 4.0); float at = L.w / (1.0 + r2 / (R * R * 0.07)) * smoothstep(R * 1.6, R * 0.6, sqrt(r2)); dryC += diffuseColor.rgb * vec3(1.0, 0.56, 0.24) * at * (0.35 + 0.65 * max(dot(wn, l) / sqrt(max(r2, 1e-3)), 0.0)); }
    gl_FragColor.rgb = mix(wetC, dryC, dry);
    gl_FragColor.rgb += vec3(0.55, 0.95, 0.9) * exp(-abs(shell) * 3.0) * 0.55 * (0.6 + 0.4 * sin(dot(W, vec3(1.3, 0.9, 1.1)) + vtTime * 3.0)) * step(W.y, vtSea.w);
  #endif
  float len = vtWaterLen(cameraPosition, dir, d);
  #ifdef VT_LIGHT
    float k = vtSea.x * 0.42;
  #else
    float k = vtSea.x;
  #endif
  vec3 keep = exp(-len * k * vec3(4.2, 1.35, 1.0)); float f = 1.0 - exp(-len * k * 1.25);
  if (cameraPosition.y > vtSea.w) { float g = 1.0 - exp(-ltFog.x * d); f = max(f, g); keep = min(keep, vec3(1.0 - g)); }
  #ifdef VT_ADD
    gl_FragColor.rgb *= keep;
  #else
    gl_FragColor.rgb = gl_FragColor.rgb * keep + ltSkyColor(dir) * f;
  #endif
}
#endif`;

export interface WetOpts {
  /** Extra vertex GLSL after begin_vertex. May change \`transformed\` (local). In scope: \`vec3 vtBase\` (world position of the instance's origin), \`vec3 vtW\` (world position of this vertex), \`float vtD\` (1 if this vertex is in air), vtTime, vtMe. */
  vertex?: string;
  /** Extra fragment GLSL just before the water is applied. May change gl_FragColor. In scope: \`vec3 vtP\` world position, vtTime. */
  fragment?: string;
  /** Lamp: shines through water further. */
  light?: boolean;
  add?: boolean;
  /** Burns only in air (1), faint when drowned. */
  dryOnly?: boolean;
}
/** Make any built-in material belong to this sea. Every material in Vespertide goes through here. */
export function wet<M extends Material>(m: M, o: WetOpts = {}): M {
  const lit = !(m as unknown as MeshBasicMaterial).isMeshBasicMaterial, d = (m.defines ??= {}); if (lit) d.VT_LIT = ''; if (o.light) d.VT_LIGHT = ''; if (o.add) d.VT_ADD = '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, seaU);
    const v = o.vertex || o.dryOnly || o.fragment;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SEA_GLSL}\nvarying float vVtDry; varying vec3 vtP;`);
    if (v) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        mat4 vtM = modelMatrix * instanceMatrix;
      #else
        mat4 vtM = modelMatrix;
      #endif
      vec3 vtBase = vtM[3].xyz; vec3 vtW = (vtM * vec4(transformed, 1.0)).xyz; float vtD = vtDry(vtW); vVtDry = vtD;
      { ${o.vertex ?? ''} } vtP = (vtM * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SEA_GLSL}\nvarying float vVtDry; varying vec3 vtP;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.1));`).replace('#include <fog_fragment>', `${o.dryOnly ? 'gl_FragColor.rgb *= mix(0.05, 0.86 + 0.14 * sin(vtTime * 9.0 + vtP.x * 3.0 + sin(vtTime * 5.3 + vtP.z)), vVtDry);' : ''} { ${o.fragment ?? ''} } ${FOG}`);
  };
  const key = `vt|${o.vertex ?? ''}|${o.fragment ?? ''}|${!!o.dryOnly}`; m.customProgramCacheKey = () => key; return m;
}

/** The materials everyone shares. Colours come from vertices: use paint(), or merge() of painted parts. */
export function seaMaterials(ctx: WorldContext) {
  const keep = <T extends Material>(m: T) => ctx.stream.share(m), P = (o: MeshLambertMaterialParameters = {}) => new MeshLambertMaterial({ vertexColors: true, ...o }), S = (o: MeshStandardMaterialParameters) => new MeshStandardMaterial({ vertexColors: true, ...o });
  return {
    /** Stone, plaster, wood, silt, cloth. */
    stone: keep(wet(P())),
    /** Same, hard edges. */
    facet: keep(wet(P({ flatShading: true }))),
    /** Thin things seen from both sides. */
    leaf: keep(wet(P({ side: DoubleSide }))),
    /** Bronze, brass, glazed tile. Costs more: near things only. */
    bronze: keep(wet(S({ metalness: 0.75, roughness: 0.36 }))),
    tile: keep(wet(S({ metalness: 0.05, roughness: 0.3 }))),
    /** Flames, lit windows, lamps: vertex colour × its own strength (paint with bright colours; multiply past 1 for bloom). Burns only in air. */
    flame: keep(wet(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), { light: true, dryOnly: true })),
    /** Living light: glows in water too. */
    glow: keep(wet(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), { light: true })),
    /** Kelp and weed: y is height above the root. Sways in water, slumps in air. */
    kelp: keep(wet(P({ side: DoubleSide }), { vertex: `float hh = max(transformed.y, 0.0); float ph = vtBase.x * 0.13 + vtBase.z * 0.17; vec2 sw = vec2(sin(vtTime * 0.55 + ph + hh * 0.07), cos(vtTime * 0.43 + ph * 1.3 + hh * 0.06)); float amp = min(hh * 0.055, 3.6); transformed.xz += mix(sw * amp, vec2(sin(ph * 7.0), cos(ph * 7.0)) * hh * 0.16, vtD); transformed.y *= mix(1.0, 0.16, vtD); ` })),
  };
}
export type Mats = ReturnType<typeof seaMaterials>;

/** The skin of the sea round each sphere of air: silver from outside, a standing wall of water from inside. */
export function buildShells(ctx: WorldContext): Mesh {
  const src = new IcosahedronGeometry(1, ctx.quality === 'high' ? 15 : 8), g = new InstancedBufferGeometry(); g.setAttribute('position', src.getAttribute('position')); g.index = src.index; const ids = new Float32Array(SLOTS); for (let i = 0; i < SLOTS; i++) ids[i] = i; g.setAttribute('slot', new InstancedBufferAttribute(ids, 1)); g.instanceCount = SLOTS;
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...styleUniforms, ...seaU },
    vertexShader: `${SEA_GLSL} attribute float slot; varying vec3 vN; varying vec3 vW; varying float vSlot; varying float vR; void main(){ vec4 D = vtDome[int(slot + 0.5)]; vec3 n = normalize(position); vN = n; vSlot = slot; vR = D.w; float r = D.w + (D.w > 0.2 ? sin(n.x * 9. + vtTime * 1.3) * sin(n.z * 8. - vtTime) * min(0.25, D.w * 0.012) : 0.); vW = D.xyz + n * r; gl_Position = D.w > 0.2 ? projectionMatrix * viewMatrix * vec4(vW, 1.) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: `${SKY_GLSL}\n${SEA_GLSL} varying vec3 vN; varying vec3 vW; varying float vSlot; varying float vR;
    float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
    void main(){ int me = int(vSlot + 0.5); if (vW.y > vtSea.w) discard;
      for (int i = 0; i < ${SLOTS}; i++) if (i != me && vtDome[i].w > 0.2 && distance(vW, vtDome[i].xyz) < vtDome[i].w - 0.1) discard;
      vec3 rel = vW - cameraPosition; float d = length(rel); vec3 dir = rel / d; vec3 n = normalize(vN); bool inside = dot(dir, n) > 0.; vec3 nf = inside ? -n : n;
      float s = clamp(vR / 60., 0.12, 3.); vec2 q = vec2(atan(n.z, n.x) * max(length(n.xz), .15) * vR, vW.y); float w = n2(q * .22 / sqrt(s) + vec2(0., vtTime * .7)) * .6 + n2(q * vec2(.9, .3) / sqrt(s) + vec2(vtTime * .15, vtTime * 1.9)) * .4;
      vec3 nr = normalize(nf + (vec3(n2(q * .5 + 7.), w, n2(q * .5 - 3.)) - .5) * .5); float fr = pow(1. - abs(dot(dir, nr)), 2.6);
      float ca = vtCaustic(q * .13 / sqrt(s)); vec3 sky = ltSkyColor(reflect(dir, nr)); vec3 c; float a;
      if (inside) { float fall = n2(q * vec2(.55, .05) + vec2(vtTime * .05, vtTime * .55)) * n2(q * vec2(1.7, .12) + vec2(0., vtTime * 1.1)); float patchy = smoothstep(.35, .8, n2(q * .035 + vtTime * .04)); ca *= patchy; c = ltSkyColor(dir) * (.5 + .4 * w) + vec3(.35, .8, .8) * (ca * .3 + fall * .55) * (.35 + .65 * smoothstep(-150., 120., vW.y)); a = .14 + .4 * fr + .24 * ca + .3 * smoothstep(.2, .55, fall); }
      else { c = sky * (1.25 + .8 * w) + vec3(.7, 1., .95) * pow(fr, 1.6) * .55 + vec3(1., .62, .28) * .16 * (1. - fr); a = .16 + .74 * fr + .14 * smoothstep(.6, .85, w); }
      float len = vtWaterLen(cameraPosition, dir, d); float f = 1. - exp(-len * vtSea.x * .9); c = mix(c, ltSkyColor(dir), f); a *= smoothstep(.15, 2., d); if (vR > 200.) a *= .85;
      gl_FragColor = vec4(c, clamp(a, 0., .95)); }`,
  });
  const mesh = new Mesh(g as unknown as BufferGeometry, m); mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.name = 'shells'; ctx.add(mesh); src.dispose(); return mesh;
}
/** Marine snow and rising bubbles in a box that follows the eye; never drawn in air. */
export function buildSnow(ctx: WorldContext) {
  const n = ctx.quality === 'high' ? 1500 : 500, g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = ctx.rng(); g.setAttribute('seed', new InstancedBufferAttribute(a, 3)); g.instanceCount = n;
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...styleUniforms, ...seaU },
    vertexShader: `${SEA_GLSL} attribute vec3 seed; varying vec2 vq; varying float vA; varying float vB; void main(){ vB = step(.9, seed.x * .5 + seed.y * .5 + .02); vec3 box = vec3(52., 34., 52.); vec3 p = seed * box; p.y += vtTime * mix(-.35 - seed.x * .3, 2.6 + seed.z * 2., vB); p.x += sin(vtTime * .3 + seed.y * 40.) * 1.5; p.z += cos(vtTime * .27 + seed.x * 40.) * 1.5; p = mod(p - cameraPosition, box) - box * .5; vec3 w = p + cameraPosition; float l = length(p); vA = (1. - vtDry(w)) * smoothstep(25., 14., l) * smoothstep(.6, 3., l); vq = position.xy; vec4 v = viewMatrix * vec4(w, 1.); v.xy += position.xy * mix(.022 + .03 * seed.z * seed.z, .05 + .05 * seed.z, vB); gl_Position = vA > .01 ? projectionMatrix * v : vec4(2., 2., 2., 1.); }`,
    fragmentShader: `${SKY_GLSL}\nvarying vec2 vq; varying float vA; varying float vB; void main(){ float r = length(vq); if (r > 1.) discard; float ring = smoothstep(.55, .95, r) + .5 * smoothstep(.45, .1, length(vq - vec2(-.3, .35))); gl_FragColor = vec4(mix(ltHorizon, vec3(1.), .55) * .9, vA * mix(.55 * (1. - r), ring * .7, vB)); }`,
  });
  const mesh = new Mesh(g as unknown as BufferGeometry, m); mesh.frustumCulled = false; mesh.renderOrder = 21; mesh.name = 'snow'; ctx.add(mesh); return mesh;
}
/** The top of the sea, from above (evening swell) and from below (a bright, broken window). */
export function buildSurface(ctx: WorldContext) {
  const N = ctx.quality === 'high' ? 150 : 90, g = new PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2);
  // More cells near the middle.
  const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setX(i, Math.sign(x) * Math.pow(Math.abs(x), 2.2) * 5200); P.setZ(i, Math.sign(z) * Math.pow(Math.abs(z), 2.2) * 5200); }
  const m = new ShaderMaterial({
    side: DoubleSide, uniforms: { ...styleUniforms, ...seaU, uC: { value: new Vector3() } },
    vertexShader: `${SEA_GLSL} uniform vec3 uC; varying vec3 vW; varying vec3 vN2; varying float vH; void wave(vec2 d, float l, float a, float s, vec2 p, inout vec3 o, inout vec3 n){ float k = 6.2832 / l; float f = k * dot(d, p) - s * vtTime; float A = a; o.xz += d * A * .7 * cos(f); o.y += A * sin(f); n.xz -= d * k * A * cos(f); }
    void main(){ vec3 w = position + vec3(uC.x, 0., uC.z); vec2 p = w.xz; vec3 o = vec3(0.), n = vec3(0., 1., 0.); float fade = 1. - smoothstep(300., 1100., length(position.xz)); wave(normalize(vec2(1., .4)), 96., 3.1, .75, p, o, n); wave(normalize(vec2(.5, 1.)), 57., 1.7, 1.05, p, o, n); wave(normalize(vec2(-.6, 1.)), 31., .8, 1.4, p, o, n); wave(normalize(vec2(1., -.2)), 19., .42, 1.8, p, o, n); vH = o.y * fade; w += o * fade; w.y += vtSea.w; n.xz *= fade; vN2 = normalize(n); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `${SKY_GLSL}\n${SEA_GLSL} varying vec3 vW; varying vec3 vN2; varying float vH; float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
    void main(){ vec3 rel = vW - cameraPosition; float d = length(rel); vec3 dir = rel / d; float near = 1. - smoothstep(60., 700., d); vec2 r = vec2(n2(vW.xz * .55 + vtTime * .7) - n2(vW.xz * .55 + vec2(1.3, 0.) + vtTime * .7), n2(vW.xz * .5 - vtTime * .6) - n2(vW.xz * .5 + vec2(0., 1.3) - vtTime * .6)); vec3 n = normalize(vN2 + vec3(r.x, 0., r.y) * .55 * near); vec3 c;
      if (cameraPosition.y > vtSea.w - 1. && dot(dir, n) < 0.) { vec3 rf = reflect(dir, n); rf.y = abs(rf.y); float fr = .04 + .96 * pow(1. - max(dot(-dir, n), 0.), 5.); vec3 deep = vec3(.012, .06, .085) + vec3(.02, .16, .15) * smoothstep(-2., 4., vH); float gl = pow(max(dot(rf, ltSunDir), 0.), 160.); c = mix(deep, ltSkyColor(rf), fr) + ltSunColor * gl * 2.2; float foam = smoothstep(.62, .8, n2(vW.xz * .35 + vtTime * .15) * .6 + n2(vW.xz * 1.3) * .4) * smoothstep(1.6, 4.2, vH); c = mix(c, vec3(.75, .8, .78), foam * .7); float f = 1. - exp(-ltFog.x * d); c = mix(c, ltSkyColor(normalize(vec3(dir.x, max(dir.y, 0.01), dir.z))), f); }
      else { float up = max(dir.y, 0.); float soft = 1. - smoothstep(120., 420., d); float big = n2(vW.xz * .045 + vtTime * .12) * .6 + n2(vW.xz * .11 - vtTime * .17) * .4; float win = smoothstep(.5, .8, up + (r.x + r.y) * .4 * soft + (big - .5) * .5); float ca = vtCaustic(vW.xz * .035) * (.35 + .65 * soft); c = mix(ltSkyColor(dir) * .8, vec3(1.0, .93, .74) * 1.7, win * .8) + vec3(.6, .9, .8) * ca * .7; float len = vtWaterLen(cameraPosition, dir, d); c = mix(c, ltSkyColor(dir), 1. - exp(-len * vtSea.x * 1.1)); }
      gl_FragColor = vec4(c, 1.); }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'surface'; mesh.onBeforeRender = (_r, _s, cam) => { const c = m.uniforms.uC.value as Vector3, p = new Vector3().setFromMatrixPosition(cam.matrixWorld); c.set(Math.round(p.x / 8) * 8, 0, Math.round(p.z / 8) * 8); m.uniformsNeedUpdate = true; }; ctx.add(mesh); return mesh;
}
export const inAir = (p: { x: number; y: number; z: number }, lift = 0.9) => { const y = p.y + lift; if (y > SEA) return true; for (const D of seaU.vtDome.value) if (D.w > 0.2 && (p.x - D.x) ** 2 + (y - D.y) ** 2 + (p.z - D.z) ** 2 < D.w * D.w) return true; return false; };
void Color; void UniformsLib; void UniformsUtils;
