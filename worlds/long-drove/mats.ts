/** The three materials of the drove: hide, leaf, and light through leaf. Everything solid shares them. */
import { CanvasTexture, Color, DoubleSide, MeshLambertMaterial, ShaderMaterial, UniformsLib, UniformsUtils, type Texture } from 'three';
import { drawTexture, rng, SKY_GLSL } from '../../src/core';

/** 512 atlas, four cells of leaves, and an opaque patch where the four meet. */
export function leafAtlas(): CanvasTexture {
  const t = drawTexture(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512); const R = rng('atlas'); const leaf = (x: number, y: number, a: number, l: number, w: number, v: number) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.4, -w, l, 0); c.quadraticCurveTo(l * 0.4, w, 0, 0); c.fill(); c.restore(); };
    const ball = (ox: number, oy: number, n: number, f: (x: number, y: number, a: number, v: number) => void) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 98 * (1 - i / n / 3); const x = ox + Math.cos(a) * r, y = oy + Math.sin(a) * r; f(x, y, a + R.range(-0.9, 0.9), 165 + 90 * (i / n) * R.range(0.75, 1)); } };
    ball(128, 128, 120, (x, y, a, v) => leaf(x, y, a, R.range(18, 32), R.range(6, 11), v));
    for (let i = 0; i < 46; i++) { const a = R.range(-1.2, 1.2) - Math.PI / 2, x = 384 + R.range(-22, 22), y = 206 - R() * 60, L = R.range(50, 110); for (let k = 0; k < 14; k++) { const q = (k / 14) * L, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; for (const s of [-1, 1]) leaf(px, py, a + s * 0.7, R.range(13, 21), 2.6, R.range(170, 255)); } }
    ball(128, 384, 78, (x, y, _a, v) => { const q = R.range(8, 14); for (let k = 0; k < 5; k++) { const b = (k / 5) * 6.28 + x; c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(x + Math.cos(b) * q * 0.55, y + Math.sin(b) * q * 0.55, q * 0.62, q * 0.45, b, 0, 7); c.fill(); } });
    for (let i = 0; i < 17; i++) { const x = 290 + i * 11.5 + R.range(-3, 3), L = R.range(120, 235); for (let k = 0; k < L; k += 9) for (const s of [-1, 1]) leaf(x + Math.sin(k * 0.03 + i) * 5, 264 + k, Math.PI / 2 + s * 0.45, 17, 4, R.range(165, 255)); }
    c.fillStyle = '#fff'; c.fillRect(244, 244, 24, 24);
  }); t.anisotropy = 4; return t;
}
const GRAIN = `float dh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float dn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
type Uni = { value: number };
/** Leaves, bark, timber, cloth, lamps: one material. Lit as soft balls, with sun coming through. */
export function leafMaterial(map: Texture, o: { sway?: number } = {}) {
  const m = new MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.42, side: DoubleSide }), sway = (o.sway ?? 1).toFixed(2); m.name = 'leaf';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aLit; varying float vLit; varying vec3 vLP; uniform float ltTime;`).replace('#include <begin_vertex>', `vec3 transformed = position; vLit = aLit; vLP = position;
      #ifdef USE_INSTANCING
      { vec2 o = instanceMatrix[3].xz; float h = position.y; float w = h * h / (h + 14.) * .035 * ${sway}; float g = sin(ltTime * .7 + o.x * .021 + o.y * .017); transformed.x += w * (g + .35 * sin(ltTime * 2.1 + o.x + position.z * .6)); transformed.z += w * (.6 * g + .3 * sin(ltTime * 1.7 + o.y + position.x * .7)); }
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vLit; varying vec3 vLP; ${GRAIN}`).replace('#include <color_fragment>', `#include <color_fragment>
        float solidK = vMapUv.x > .47 && vMapUv.x < .53 && vMapUv.y > .47 && vMapUv.y < .53 ? 1. : 0.;
        if (solidK > .5) { float nk = exp(-gl_FragCoord.z / gl_FragCoord.w * .03); vec3 q = vLP; float a = dn(q * .55), b = dn(vec3(q.x * 5., q.y * 1.3, q.z * 5.)), c = dn(q * 13.); diffuseColor.rgb *= .84 + .24 * a + nk * (.3 * (b - .5) + .16 * (c - .5)); }`).replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal + vec3(0., 1e-4, 0.) ); vec3 nonPerturbedNormal = normal;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(gl_FragColor.r + gl_FragColor.g + gl_FragColor.b >= 0.)) gl_FragColor.rgb = ltHorizon * .4; gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., 24.);')
      .replace('#include <emissivemap_fragment>', `#ifdef USE_FOG
        { float thru = pow(max(dot(normalize(vLtRel), ltSunDir), 0.), 3.); float leafy = 1. - solidK; totalEmissiveRadiance += diffuseColor.rgb * ltSunColor * thru * .5 * leafy; }
        #endif
        totalEmissiveRadiance += diffuseColor.rgb * vLit;`);
  }; m.customProgramCacheKey = () => 'drove-leaf' + sway; return m;
}
export interface HideUniforms { uSing: Uni; uRow: Uni; uFlex: Uni; uBloom: Uni }
/** Living hide and the ground that grew on it: fine mottling, a rowing bend, and song lines that light when it sings. */
export function hideMaterial(line: string, o: { ground?: boolean } = {}) {
  const U: HideUniforms = { uSing: { value: 0 }, uRow: { value: 1 }, uFlex: { value: 0 }, uBloom: { value: 0 } }, m = new MeshLambertMaterial({ vertexColors: true }), col = new Color(line);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uLine: { value: col } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLit; attribute vec2 aBend; varying float vLit; varying vec3 vLP; varying float vLN; uniform float ltTime, uRow, uFlex;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vLit = aLit; vLP = position; vLN = normal.y; float bb = aBend.x * aBend.x;
        transformed.y += bb * (uFlex + uRow * sin(ltTime * .55 + aBend.y)); transformed.x += bb * .22 * uRow * sin(ltTime * .4 + aBend.y * 1.7);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vLit; varying vec3 vLP; varying float vLN; uniform float uSing, uBloom; uniform vec3 uLine;
      ${GRAIN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dA = dn(vLP * .22), dB = dn(vLP * 1.7), dC = dn(vLP * 7.); float nearK = exp(-gl_FragCoord.z / gl_FragCoord.w * .02);
        diffuseColor.rgb *= .78 + .22 * dA + .2 * dB * (.35 + .65 * nearK) + .16 * (dC - .3) * nearK;`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(gl_FragColor.r + gl_FragColor.g + gl_FragColor.b >= 0.)) gl_FragColor.rgb = ltHorizon * .4; gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., 24.);')
      .replace('#include <emissivemap_fragment>', `float side = smoothstep(.55, .1, vLN); float wv = vLP.y + 5. * dn(vLP * .045) * 2.; float ln = abs(fract(wv * .11) - .5) * 2.; ln = smoothstep(.86, .97, ln) * smoothstep(.36, .5, dn(vec3(vLP.x * .1, vLP.y * .3, vLP.z * .09)));
        float spots = smoothstep(.17, .1, length(fract(vLP.zy * .21 + dA) - .5)) * smoothstep(.55, .7, dn(vLP * .07 + 9.));
        float pulse = .55 + .45 * sin(vLP.z * .06 - ltTime * 3.2);
        totalEmissiveRadiance += diffuseColor.rgb * vLit + uLine * side * (ln + spots) * (.10 + uBloom * .8 + uSing * (.7 + 2.2 * pulse)) * ${o.ground ? '1.' : '1.'};`);
  }; m.customProgramCacheKey = () => 'drove-hide'; return { m, U };
}

const NOISE = `float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`;
/** The sea of cloud. Always sliding past, so the herd is always travelling. */
export function deckMaterial(speed: number, low: boolean) {
  const oct = low ? 4 : 5;
  return new ShaderMaterial({ fog: true, side: DoubleSide, uniforms: UniformsUtils.merge([UniformsLib.fog, { uGlow: { value: 0 }, uShade: { value: new Color('#9a8fc0') }, uLit: { value: new Color('#fff4ec') }, uLow: { value: new Color('#16323c') } }]),
    vertexShader: `#include <common>\n#include <fog_pars_vertex>\nuniform float ltTime; varying vec3 vW; ${NOISE}
      float hh(vec2 p){ float a = n2(p * .0046), b = abs(n2(p * .0105 + 7.) * 2. - 1.), c = abs(n2(p * .026 + 3.) * 2. - 1.); a = smoothstep(.15, .9, a); return a * 34. + b * (1.7 - .7 * b) * 17. * (.4 + .6 * a) + c * 7.; }
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vec2 p = w.xz + vec2(0., ltTime * ${speed.toFixed(1)}); float far = 1. - smoothstep(700., 2600., length(w.xz - cameraPosition.xz)); w.y += (hh(p) - 26.) * far; vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 vW; uniform vec3 uShade, uLit, uLow; uniform float uGlow; ${NOISE}
      float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < ${oct}; i++) { float n = abs(n2(p) * 2. - 1.); s += a * n * (1.6 - .6 * n); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
      float hh(vec2 p){ float a = n2(p * .0046), b = abs(n2(p * .0105 + 7.) * 2. - 1.), c = abs(n2(p * .026 + 3.) * 2. - 1.); a = smoothstep(.15, .9, a); return a * 34. + b * (1.7 - .7 * b) * 17. * (.4 + .6 * a) + c * 7.; }
      void main(){ vec2 p = vW.xz + vec2(0., ltTime * ${speed.toFixed(1)}); float dist = length(vLtRel); float fine = exp(-dist * .0016), far = 1. - smoothstep(600., 2400., dist);
        vec2 sd = normalize(ltSunDir.xz + 1e-4); float e = 9.; float h0 = mix(30., hh(p), far) + fb(p * .03) * 15. * fine, hs = mix(30., hh(p + sd * e), far) + fb((p + sd * e) * .03) * 15. * fine;
        bool under = !gl_FrontFacing; float lit = clamp(.6 + (h0 - hs) * .055, 0., 1.); float deep = smoothstep(8., 50., h0);
        vec3 V = normalize(vLtRel); vec3 sunC = ltSunColor * smoothstep(-.12, .12, ltSunDir.y);
        vec3 c = mix(uShade * (ltZenith * .75 + ltHorizon * .42), uLit * (ltHorizon * .52 + ltZenith * .22 + sunC * .42), lit * (.3 + .7 * deep)); c += sunC * pow(max(dot(V, ltSunDir), 0.), 6.) * .4 * deep; c += uGlow * vec3(.25, .5, .62) * (1. - deep) * .5;
        if (under) { float gaps = smoothstep(.62, .3, fb(p * .012)); c = mix(uLow * .55, uLow * 1.5 + ltHorizon * .22, gaps * .8); }
        if (!under) c = mix(c, ltSkyColor(normalize(vec3(V.x, max(V.y, .015), V.z))), smoothstep(500., 3300., dist) * .97); gl_FragColor = vec4(c, 1.);\n#include <fog_fragment>\n}`.replace('#include <fog_fragment>', '\n#include <fog_fragment>\n') });
}
/** Standing towers of cloud, soft at the rim. */
export function cumulusMaterial(speed: number) {
  return new ShaderMaterial({ fog: true, transparent: true, uniforms: UniformsUtils.merge([UniformsLib.fog, { uShade: { value: new Color('#9c90c2') }, uLit: { value: new Color('#fff4ec') } }]),
    vertexShader: `#include <common>\n#include <fog_pars_vertex>\nuniform float ltTime; varying vec3 vN, vW; varying float vY;
      void main(){ vec4 w = instanceMatrix * vec4(position, 1.); float oz = instanceMatrix[3].z; w.z += mod(oz - ltTime * ${speed.toFixed(1)} + 2600., 5200.) - 2600. - oz; vN = normalize(mat3(instanceMatrix) * normal); vY = position.y; vW = w.xyz + vec3(0., 0., ltTime * ${speed.toFixed(1)}); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 vN, vW; varying float vY; uniform vec3 uShade, uLit; ${NOISE}
      void main(){ vec3 V = normalize(vLtRel), N = normalize(vN); float n = n2(vW.xy * .03 + vW.z * .021) * .6 + n2(vW.zy * .07) * .4; N = normalize(N + (n - .5) * .5 + vec3(0., .25, 0.)); float l = smoothstep(-.7, 1., dot(N, ltSunDir)); vec3 sunC = ltSunColor * smoothstep(-.12, .12, ltSunDir.y);
        vec3 c = mix(uShade * (ltZenith * .7 + ltHorizon * .5), uLit * (ltHorizon * .55 + ltZenith * .15 + sunC * .6), l); float rim = 1. - abs(dot(V, normalize(vN + 1e-4))); c += sunC * pow(max(dot(V, ltSunDir), 0.), 5.) * rim * .9;
        float n3 = n2(vW.xy * .16 + vW.z * .1); float a = smoothstep(1.02, .3, rim + (n - .5) * .5 + (n3 - .5) * .3) * smoothstep(-.1, .55, vY + (n - .5) * .4); gl_FragColor = vec4(c, a);\n#include <fog_fragment>\n}` });
}
/** Loose wisps that slide over the cloud sea and break its outline. */
export function wispMaterial(speed: number) {
  return new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 1 }, uSpan: { value: 1800 } }, vertexShader: `attribute vec4 seed; uniform float ltTime, uSpan; varying vec2 vQ; varying float vA; varying float vS; void main(){ vec3 p = vec3((seed.x - .5) * uSpan, seed.y, seed.z * uSpan); vec2 c = cameraPosition.xz; p.x = mod(p.x - c.x + uSpan * .5, uSpan) + c.x - uSpan * .5; p.z = mod(p.z - ltTime * ${speed.toFixed(1)} - c.y + uSpan * .5, uSpan) + c.y - uSpan * .5; vec4 mv = viewMatrix * vec4(p, 1.); float d = length(mv.xyz); vec3 up = normalize(mat3(viewMatrix) * vec3(0., 1., 0.)), rt = normalize(cross(up, normalize(-mv.xyz))); float s = 60. + 130. * seed.w; mv.xyz += rt * position.x * s * 1.7 + up * position.y * s * .42; vQ = position.xy; vS = seed.w * 40.; vA = smoothstep(uSpan * .5, uSpan * .28, d) * smoothstep(25., 160., d); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `${SKY_GLSL}\n varying vec2 vQ; varying float vA, vS; uniform float uK; ${NOISE} void main(){ float r = length(vQ); float n = n2(vQ * 2.2 + vS) * .6 + n2(vQ * 5. + vS * 2.) * .4; float a = smoothstep(1., .1, r + (n - .5) * .9) * .5 * vA * uK; vec3 c = mix(ltHorizon, vec3(1.), .22) * .82 + ltSunColor * .16 * ltGlow.w + ltSunColor * .1; gl_FragColor = vec4(c * (.86 + .25 * vQ.y), clamp(a, 0., 1.)); }` });
}
/** Lake and falling water. */
export function waterMaterial() {
  return new ShaderMaterial({ fog: true, transparent: true, side: DoubleSide, depthWrite: false, uniforms: UniformsUtils.merge([UniformsLib.fog, { uDeep: { value: new Color('#0f5a66') }, uFoam: { value: new Color('#e9fbf6') } }]),
    vertexShader: `#include <common>\n#include <fog_pars_vertex>\nattribute vec3 aFlow; varying vec3 vF; varying vec3 vW, vL; void main(){ vF = aFlow; vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 vF, vW, vL; uniform vec3 uDeep, uFoam; ${NOISE}
      void main(){ vec3 V = normalize(vLtRel); vec3 c; float a;
        if (vF.z < .5) { vec2 p = vL.xz * .45; float t = ltTime * .6; vec2 g = vec2(n2(p + t) - n2(p - t + 4.), n2(p.yx + t * .8) - n2(p.yx - t + 9.)) + .5 * vec2(n2(p * 3.1 + t * 1.6) - .5, n2(p.yx * 3.3 - t) - .5); vec3 N = normalize(vec3(g.x * .06, 1., g.y * .06)); vec3 r = reflect(V, N); r.y = abs(r.y); float fr = .04 + .96 * pow(1. - max(dot(-V, N), 0.), 5.);
          c = mix(uDeep * (ltZenith * .7 + ltHorizon * .4), ltSkyColor(r), clamp(fr + .12, 0., 1.)); c += ltSunColor * pow(max(dot(r, ltSunDir), 0.), 260.) * 5.; float ring = smoothstep(.12, 0., abs(vF.y - .97 + .02 * sin(ltTime + vL.x))); c = mix(c, uFoam * ltHorizon, ring * .45); a = mix(.72, .95, fr); }
        else { float s = n2(vec2(vF.x * 26., vF.y * 9. - ltTime * 1.7)) * .6 + n2(vec2(vF.x * 70., vF.y * 22. - ltTime * 3.1)) * .4; float edge = smoothstep(0., .12, vF.x) * smoothstep(1., .88, vF.x); a = edge * smoothstep(.12 + vF.y * .3, .75, s + .25) * smoothstep(1., .55, vF.y); c = mix(uDeep * ltZenith + ltHorizon * .35, uFoam * (ltHorizon * .9 + ltSunColor * .35), s); }
        gl_FragColor = vec4(c, a);\n#include <fog_fragment>\n}` });
}
