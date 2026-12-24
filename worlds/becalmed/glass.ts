/** The materials of the world: the sea's skin, standing glass, and anything that can be seen through it. */
import { AdditiveBlending, BackSide, BufferGeometry, Color, DataTexture, DoubleSide, LinearMipmapLinearFilter, Material, MeshLambertMaterial, MeshStandardMaterial, RepeatWrapping, RGBAFormat, ShaderMaterial, UniformsLib, UniformsUtils, Vector4, type MeshLambertMaterialParameters } from 'three';
import { clamp, painted, rng, SKY_GLSL, styleUniforms, type WorldContext } from '../../src/core';
import { SLIP } from './layout';

export const MAX_POOLS = 5;
export const U = () => ({
  bcPools: { value: Array.from({ length: MAX_POOLS }, () => new Vector4(0, -999, 0, 0)) },
  /** 0 camera above the skin, 1 below. */ bcUnder: { value: 0 },
  /** Light that reaches the Under: 1 day, about 0.4 at night, up again when the star is awake. */ bcLight: { value: 1 },
  /** Light from the star: position and strength. */ bcStar: { value: new Vector4(-60, -76, -430, 0) },
  /** Rings of light that run through the glass: x radius, y strength, from the Crown. */ bcRing: { value: new Vector4(0, 0, 0, 0) },
  bcTex: { value: null as DataTexture | null }, /** Distance to the nearest of many points, tiling: two of them crossed make moving light. */ bcCau: { value: null as DataTexture | null },
});
export type Uniforms = ReturnType<typeof U>;

/** One tiling texture: xy surface tilt, z hairline cracks, w sparkle seeds. */
async function detail(ctx: WorldContext, n: number) {
  const r = rng('becalmed-glass'), cells = 9, pt: number[] = []; for (let i = 0; i < cells * cells; i++) pt.push(r(), r(), r() * 2 - 1, r() * 2 - 1);
  const d = new Uint8Array(n * n * 4), W = Math.PI * 2;
  const waves = Array.from({ length: 16 }, () => ({ a: r.int(-9, 9), b: r.int(-9, 9), p: r() * W })), wob = Array.from({ length: 6 }, () => ({ a: r.int(-3, 3), b: r.int(-3, 3), p: r() * W }));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n; let wx = 0, wy = 0; for (let i = 0; i < 6; i++) { const w = wob[i], s = Math.sin(W * (w.a * u + w.b * v) + w.p); if (i & 1) wx += s; else wy += s; }
      const cx = (u + wx * 0.008) * cells, cy = (v + wy * 0.008) * cells, ix = Math.floor(cx), iy = Math.floor(cy); let d1 = 9, d2 = 9, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((((iy + j) % cells) + cells) % cells) * cells + ((((ix + i) % cells) + cells) % cells), px = ix + i + pt[k * 4], py = iy + j + pt[k * 4 + 1], q = Math.hypot(px - cx, py - cy); if (q < d1) { d2 = d1; d1 = q; id = k; } else if (q < d2) d2 = q; }
      let gx = 0, gy = 0; for (const w of waves) { const c = Math.cos(W * (w.a * u + w.b * v) + w.p); gx += c * w.a; gy += c * w.b; }
      const crack = clamp(1 - (d2 - d1) * 26) * (pt[id * 4 + 2] > -0.2 ? 1 : 0.12), o = (y * n + x) * 4;
      d[o] = 127.5 + 127 * clamp(gx * 0.011 + pt[id * 4 + 2] * 0.55, -1, 1); d[o + 1] = 127.5 + 127 * clamp(gy * 0.011 + pt[id * 4 + 3] * 0.55, -1, 1); d[o + 2] = 255 * crack; d[o + 3] = r() * 255;
    }
    if (y % 12 === 0) await ctx.breathe();
  }
  const t = new DataTexture(d, n, n, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = 1006; t.anisotropy = 4; t.needsUpdate = true; return ctx.track(t);
}

async function caustics(ctx: WorldContext) {
  const n = 128, c = 7, r = rng('becalmed-light'), pt = Array.from({ length: c * c * 2 }, () => r()), d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { const u = (x / n) * c, v = (y / n) * c, ix = Math.floor(u), iy = Math.floor(v); let m = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((iy + j + c) % c) * c + ((ix + i + c) % c); m = Math.min(m, Math.hypot(ix + i + pt[k * 2] - u, iy + j + pt[k * 2 + 1] - v)); } d.fill(255 * clamp(m), (y * n + x) * 4, (y * n + x) * 4 + 4); } if (y % 24 === 0) await ctx.breathe(); }
  const t = new DataTexture(d, n, n, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = 1006; t.needsUpdate = true; return ctx.track(t);
}

const HEAD = /* glsl */ `
uniform vec4 bcPools[${MAX_POOLS}]; uniform float bcUnder, bcLight; uniform vec4 bcStar, bcRing; uniform sampler2D bcTex, bcCau;
float bcSlip(vec2 p){ float t = clamp((${SLIP.az.toFixed(1)} - p.y) / ${(SLIP.az - SLIP.bz).toFixed(1)}, 0., 1.); return length(vec2(p.x, p.y - mix(${SLIP.az.toFixed(1)}, ${SLIP.bz.toFixed(1)}, t))); }
float bcCaustic(vec2 p, float t){ vec2 q = p * 2.; vec2 w = (texture2D(bcTex, p * .5 + t).xy - .5) * .05; float a = texture2D(bcCau, q + w + vec2(t, t * .6) * 2.).x, b = texture2D(bcCau, q * mat2(.8, .6, -.6, .8) * 1.27 - w - vec2(t * .7, -t) * 2.).x; float k = min(a, b); return min(pow(k * 1.42, 5.) * 1.6, 2.); }
`;
const LIVE = /* glsl */ `vec3 bcLive(vec2 p, float t){ float h = 0.; vec2 g = vec2(0.); vec3 w[4]; w[0]=vec3(.052,-.036,1.7); w[1]=vec3(.022,.094,1.0); w[2]=vec3(-.13,.11,.45); w[3]=vec3(.21,.17,.24); for(int i=0;i<4;i++){ float k = length(w[i].xy); float f = dot(p, w[i].xy) + t * sqrt(9.8 * k); h += sin(f) * w[i].z; g += cos(f) * w[i].z * w[i].xy; } return vec3(h, g); }`;

/** The sea's skin. Vertex colour carries: r foam, g how thin and high the wave is, b how alive the water still is. */
export function skinMaterial(u: Uniforms, high: boolean): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, transparent: true, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\n${LIVE}\nuniform float ltTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 w = (modelMatrix * vec4(transformed, 1.)).xyz;
        if (color.b > .01) transformed.y += bcLive(w.xz, ltTime).x * color.b;
        for (int i = 0; i < ${MAX_POOLS}; i++) { vec4 q = bcPools[i]; if (q.w > .1) { float d = distance(w.xz, q.xz); transformed.y = mix(q.y, transformed.y, smoothstep(q.w, q.w * 1.9, d)); } }
        float sd = bcSlip(w.xz); transformed.y = mix(${SLIP.level.toFixed(2)}, transformed.y, smoothstep(${SLIP.r.toFixed(1)}, ${(SLIP.r * 1.8).toFixed(1)}, sd)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}\n${LIVE}`)
      .replace('#include <color_fragment>', `
      vec3 bcW = cameraPosition + vLtRel; float bcD = length(vLtRel); vec3 bcV = vLtRel / bcD; float bcMelt = 0., bcEdge = 1e3;
      for (int i = 0; i < ${MAX_POOLS}; i++) { vec4 q = bcPools[i]; if (q.w > .1) { float d = distance(bcW.xz, q.xz) + (texture2D(bcCau, bcW.xz * .055).x - .35) * 1.5; if (d < q.w) discard; bcMelt = max(bcMelt, smoothstep(q.w * 1.0 + 3.2, q.w, d)); } }
      { float d = bcSlip(bcW.xz) + (texture2D(bcCau, bcW.xz * .055).x - .35) * 1.3; if (d < ${SLIP.r.toFixed(1)}) discard; bcMelt = max(bcMelt, .35 * smoothstep(${(SLIP.r + 2.2).toFixed(1)}, ${SLIP.r.toFixed(1)}, d)); }
      vec4 bcA = texture2D(bcTex, bcW.xz * .021), bcB = texture2D(bcTex, bcW.zx * .137);
      float bcFar = smoothstep(40., 260., bcD), bcFoam = smoothstep(.35, .8, vColor.r + (bcB.x - .5) * .7 + (bcA.y - .5) * .5) * (1. - vColor.b * .4);
      float bcCrack = bcA.z * (1. - vColor.b) * (1. - bcFar * .7);
      vec3 bcBody = mix(vec3(.008, .085, .085), vec3(.07, .42, .32), vColor.g * vColor.g);
      diffuseColor.rgb = mix(bcBody, vec3(.80, .86, .78), bcFoam * .85 + bcCrack * .25);`)
      .replace('#include <opaque_fragment>', `
      { vec3 N = normalize(transpose(mat3(viewMatrix)) * normal); float back = gl_FrontFacing ? 0. : 1.; if (back > .5) N = -N;
        vec2 tilt = (bcA.xy - .5) * .30 * (1. - vColor.b) + (bcB.xy - .5) * .16 * (1. - bcFar); 
        if (vColor.b > .01) { vec3 l = bcLive(bcW.xz, ltTime); N = normalize(N - vec3(l.y, 0., l.z) * vColor.b * 1.2); tilt += (texture2D(bcTex, bcW.xz * .05 + ltTime * .02).xy - .5) * .5 * vColor.b; }
        N = normalize(N + vec3(tilt.x, 0., tilt.y)); vec3 col; float a;
        if (back < .5) {
          float ndv = max(dot(N, -bcV), 0.), F = .03 + .97 * pow(1. - ndv, 5.); F *= mix(.8, .58, bcFar);
          vec3 R = reflect(bcV, N); R.y = abs(R.y); vec3 sky = ltSkyColor(normalize(vec3(R.x, R.y * .8 + .34 * (1. - bcFar * .5), R.z))) * mix(vec3(.62, .92, .86), vec3(1.), bcFar * .6);
          float rs = max(dot(R, ltSunDir), 0.); vec3 sun = ltSunColor * (pow(rs, 420.) * 9. + pow(rs, 40.) * .35);
          float gl = step(.985, bcB.w) * pow(max(dot(normalize(R + (bcA.xyx - .5) * .5), ltSunDir), 0.), 14.) * (1. - smoothstep(20., 110., bcD)); sun += ltSunColor * gl * 7.;
          float thin = vColor.g * vColor.g; float into = pow(max(dot(bcV, ltSunDir), 0.) , 3.);
          vec3 glow = ltSunColor * vec3(.16, .62, .38) * thin * (into * 1.5 + .10) * smoothstep(-.02, .12, ltSunDir.y + .06) * (1. - bcFoam * .6);
          col = outgoingLight + glow; col = mix(col, sky, F) + sun * (1. - bcFoam * .8);
          float rd = length(bcW.xz - vec2(-60., -430.)); float rg = exp(-pow((rd - bcRing.x) / 9., 2.)) * bcRing.y; col += vec3(1.6, .75, .35) * rg * (.4 + thin + bcCrack);
          col += bcStar.w * vec3(1., .62, .36) * (.12 + bcFoam * .25 + thin * .5) * 60. / (60. + distance(bcW, bcStar.xyz));
          a = clamp(.26 + F * 1.1 + bcFoam * .7 + bcCrack * .35 + bcFar * .8 + vColor.b + thin * .22, 0., 1.);
        } else {
          float thin = mix(.35, 1., vColor.g); float up = max(bcV.y, 0.);
          vec3 S = normalize(vec3(ltSunDir.x * .55, .8, ltSunDir.z * .55)); float sd = max(dot(bcV, S), 0.);
          col = mix(vec3(.02, .16, .17), vec3(.16, .62, .50), thin * (.45 + .55 * up)) * (.35 + .9 * bcLight);
          col += vec3(1., .86, .55) * bcLight * (pow(sd, 90.) * 2.6 + pow(sd, 9.) * .35) * thin; 
          col += vec3(.5, .95, .75) * bcCaustic(bcW.xz * .012, ltTime * .004) * .30 * bcLight; col *= 1. - bcFoam * .5; col += vec3(.35,.7,.6) * bcCrack * .25 * bcLight;
          col += bcStar.w * vec3(1.2, .6, .3) * 26. / (18. + distance(bcW, bcStar.xyz)) * .5;
          a = .93;
        }
        col += vec3(5., 1.5, .28) * bcMelt * bcMelt * (.55 + .45 * sin(ltTime * 2.3 + bcA.x * 20.)); a = max(a, bcMelt);
        gl_FragColor = vec4(col, a); }`);
  };
  m.customProgramCacheKey = () => 'bc-skin' + (high ? 1 : 0); return m;
}

/** Give a material the light of this place: seen through the skin it sinks into green; in the Under it gets moving light. */
export function drown<T extends Material>(m: T, u: Uniforms): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <opaque_fragment>', `
      { vec3 w = cameraPosition + vLtRel; float dep = max(-1.2 - w.y, 0.); vec3 N = normalize(transpose(mat3(viewMatrix)) * normal);
        if (bcUnder < .5) { outgoingLight = mix(outgoingLight * mix(vec3(1.), vec3(.42, .86, .76), min(dep * .35, 1.)), vec3(.012, .085, .09), 1. - exp(-dep * .05)); }
        else if (dep > 0.) { outgoingLight += diffuseColor.rgb * vec3(1., .86, .68) * (.55 * exp(-length(vLtRel) * .075) + .10); float up = max(N.y, 0.); outgoingLight += diffuseColor.rgb * vec3(.75, 1., .8) * bcLight * (bcCaustic(w.xz * .045, ltTime * .009) * .9 + bcCaustic(w.xz * .017, ltTime * .005) * .5) * up; outgoingLight += diffuseColor.rgb * vec3(1.3, .62, .3) * bcStar.w * (.35 + .65 * max(dot(N, normalize(bcStar.xyz - w)), 0.)) * 420. / (90. + dot(bcStar.xyz - w, bcStar.xyz - w) * .35); } }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'bc-drown'; return m;
}

/** Glass that stands up: spikes, curls, pillars. Opaque to draw, but lit from behind and through. Vertex colour g = how thin it is there (1 glows most), r = frost. */
export function standingGlass(u: Uniforms, o: MeshLambertMaterialParameters = {}): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, ...o });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', `vec3 bcW = cameraPosition + vLtRel; float bcD = length(vLtRel); vec3 bcV = vLtRel / bcD;
      vec3 bcN0 = abs(normalize(cross(dFdx(vLtRel), dFdy(vLtRel)))); vec2 bcUV = bcN0.y > .6 ? bcW.xz : bcN0.x > bcN0.z ? bcW.zy : bcW.xy; vec4 bcA = texture2D(bcTex, bcUV * vec2(.024, .013)), bcB = texture2D(bcTex, bcUV * .11);
      float bcThin = vColor.g, bcFrost = smoothstep(.4, .85, vColor.r + (bcB.x - .5) * .6), bcCrack = bcA.z * (1. - smoothstep(60., 300., bcD));
      diffuseColor.rgb = mix(mix(vec3(.014, .10, .10), vec3(.13, .47, .38), bcThin), vec3(.82, .88, .80), bcFrost * .85 + bcCrack * .22);`)
      .replace('#include <opaque_fragment>', `
      { vec3 N = normalize(transpose(mat3(viewMatrix)) * normal); float bcSoft = mix(.12, 1., smoothstep(8., 60., bcD)); N = normalize(N + (bcA.xyx - .5) * .34 * bcSoft + (bcB.yxy - .5) * .14); float ndv = max(dot(N, -bcV), 0.), F = .04 + .96 * pow(1. - ndv, 5.);
        vec3 R = reflect(bcV, N), sky = ltSkyColor(R); float rs = max(dot(R, ltSunDir), 0.);
        float into = max(dot(bcV, ltSunDir), 0.); vec3 col = outgoingLight;
        col += ltSunColor * mix(vec3(.05, .40, .29), vec3(.22, .80, .56), bcThin) * bcThin * (.13 + 1.15 * pow(into, 2.5)) * (1. - bcFrost * .55) * mix(1., .55 + .9 * bcA.x, bcSoft);
        col = mix(col, sky, F * .75) + ltSunColor * (pow(rs, 260.) * 6. + pow(rs, 24.) * .22) * (1. - bcUnder);
        col += vec3(.4, 1., .8) * bcCaustic(bcUV * .02, ltTime * .005) * .16 * bcLight * (.3 + bcUnder);
        float ds = distance(bcW, bcStar.xyz); col += bcStar.w * mix(vec3(.5, .75, .6), vec3(1.5, .72, .34), bcThin) * (.12 + bcThin * .9) * 40. / (30. + ds);
        float rd = length(bcW.xz - vec2(-60., -430.)); col += vec3(1.8, .8, .35) * exp(-pow((rd - bcRing.x) / 9., 2.)) * bcRing.y * (.3 + bcThin);
        outgoingLight = col; }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'bc-stand'; return m;
}

/** Water that has been woken: the top of a pool (uv from the centre) and the pillar under it. */
export function waterMaterial(u: Uniforms, kind: 'top' | 'pillar'): ShaderMaterial {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, fog: true, blending: kind === 'pillar' ? AdditiveBlending : 1, defines: kind === 'pillar' ? { LT_ADDITIVE: '' } : {},
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), uR: { value: 12 }, uK: { value: 1 } },
    vertexShader: `#include <common>\n#include <fog_pars_vertex>\nvarying vec2 vU; varying vec3 vW, vN; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\n${HEAD}\nvarying vec2 vU; varying vec3 vW, vN; uniform float uR, uK;
    void main(){ vec3 V = normalize(vW - cameraPosition); float t = ltTime;
    ${kind === 'top' ? `
      vec2 g = (texture2D(bcTex, vW.xz * .045 + t * .021).xy + texture2D(bcTex, vW.zx * .07 - t * .017).xy - 1.) ; vec3 N = normalize(vec3(g.x * .42, 1., g.y * .42)); if (cameraPosition.y < vW.y) N = -N;
      float F = .04 + .96 * pow(1. - max(dot(N, -V), 0.), 5.); vec3 R = reflect(V, N); vec3 c;
      if (cameraPosition.y > vW.y) { R.y = abs(R.y); c = mix(vec3(.03, .30, .30), ltSkyColor(R), F) + ltSunColor * pow(max(dot(R, ltSunDir), 0.), 180.) * 7. + vec3(.5,.9,.7) * bcCaustic(vW.xz * .03, t * .01) * .35 * (bcLight + .2); }
      else c = vec3(.35, .85, .72) * (.5 + bcLight) + vec3(1., .9, .6) * bcCaustic(vW.xz * .03, t * .01) * bcLight;
      gl_FragColor = vec4(c * uK, .72 + F * .28);` : `
      float f = 1. - abs(dot(normalize(vec3(vN.x, 0., vN.z)), normalize(vec3(V.x, 0.0001, V.z)))); float st = texture2D(bcTex, vec2(vU.x * 2., vW.y * .006 + t * .012)).x + texture2D(bcTex, vec2(vU.x * 5., vW.y * .012 - t * .02)).y - .55;
      float e = smoothstep(0., .75, 1. - f); vec3 c = vec3(.16, .60, .52) * (.42 + st * .9) * e * (.35 + .8 * bcLight) * mix(exp(min(vW.y, 0.) * .05), 1., bcUnder); c += vec3(1., .8, .45) * smoothstep(-14., 0., vW.y) * .2 * bcLight * e;
      gl_FragColor = vec4(c * uK * mix(1., .4, bcUnder * 0.) , .55 * smoothstep(0., .04, vU.y));`}
      #include <fog_fragment>
    }`,
  });
  const base = m.uniforms; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, styleUniforms, { uR: base.uR, uK: base.uK }); };
  m.customProgramCacheKey = () => 'bc-water-' + kind; return m;
}
void SKY_GLSL; void BackSide; void Color;

export interface Mats { u: Uniforms; skin: MeshLambertMaterial; /** Anything painted with vertex colours: ships, sand, rock, rope. */ ship: MeshLambertMaterial; /** Same, both sides drawn: sails, thin planks. */ cloth: MeshLambertMaterial; stand: MeshLambertMaterial; brass: MeshStandardMaterial }
/** One set for the whole world, so everything shares programs and textures. Never make your own copies of these. */
export async function makeMats(ctx: WorldContext): Promise<Mats> {
  const u = U(); u.bcTex.value = await detail(ctx, ctx.quality === 'high' ? 512 : 256); u.bcCau.value = await caustics(ctx); const S = <T>(x: T) => ctx.stream.share(x);
  return { u, skin: S(skinMaterial(u, ctx.quality === 'high')), ship: S(drown(painted(), u)), cloth: S(drown(painted({ side: DoubleSide }), u)), stand: S(standingGlass(u)), brass: S(new MeshStandardMaterial({ color: '#c89a4e', metalness: 0.85, roughness: 0.28 })) };
}
export type Geo = BufferGeometry;
