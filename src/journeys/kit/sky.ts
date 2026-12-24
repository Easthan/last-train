import {
  BackSide, Camera, Color, DirectionalLight, HemisphereLight, IUniform, Material, Mesh, MeshLambertMaterial,
  MeshLambertMaterialParameters, MeshStandardMaterial, MeshStandardMaterialParameters, Scene, ShaderMaterial, ShaderMaterialParameters, SphereGeometry, Vector3,
} from 'three';
import type { OutsideLight } from '../types';

/** One look of the sky at a moment in the ride. Everything left out keeps the previous key's value. */
export interface SkyKey {
  u: number;
  top?: string; horizon?: string; bottom?: string;
  /** Colour of the haze and glow around the sun. */
  glow?: string; glowSize?: number; glowAmount?: number;
  /** Towards the sun. */
  sun?: [number, number, number]; sunColor?: string; sunLight?: number; disc?: number;
  hemi?: number; hemiSky?: string; hemiGround?: string;
  /** Exp-squared fog: about 1.7 / visibility in metres. 0.03 hides everything past 60 m. */
  fog?: number;
  /** Extra fog that pools below fogY: density and height. */
  mist?: number; mistY?: number; mistFall?: number;
  stars?: number; aurora?: number; clouds?: number;
}
type Full = { [K in keyof Required<SkyKey>]: K extends 'top' | 'horizon' | 'bottom' | 'glow' | 'sunColor' | 'hemiSky' | 'hemiGround' ? Color : K extends 'sun' ? Vector3 : number };

const DEFAULTS: Required<Omit<SkyKey, 'u'>> = {
  top: '#3d6fb5', horizon: '#d8e6ef', bottom: '#b9c6cc', glow: '#ffe2b0', glowSize: 12, glowAmount: 0.5,
  sun: [0.4, 0.5, -0.6], sunColor: '#fff0d8', sunLight: 2.4, disc: 1,
  hemi: 1.5, hemiSky: '#cfe0f5', hemiGround: '#8a7f78', fog: 0.0012, mist: 0, mistY: 0, mistFall: 40, stars: 0, aurora: 0, clouds: 0,
};

/** GLSL shared by the dome and every material's fog, so far things melt into exactly the sky behind them. */
export const SKY_GLSL = /* glsl */ `
uniform vec3 kTop, kHorizon, kBottom, kGlow, kSunDir, kSunColor;
uniform float kGlowSize, kGlowAmount, kFog, kMist, kMistY, kMistFall, kTime;
vec3 kSky(vec3 d) {
  float h = d.y;
  vec3 c = h > 0.0 ? mix(kHorizon, kTop, 1.0 - pow(1.0 - min(h, 1.0), 2.6)) : mix(kHorizon, kBottom, 1.0 - pow(1.0 - min(-h, 1.0), 3.5));
  float s = max(dot(d, kSunDir), 0.0);
  c += kGlow * kGlowAmount * (pow(s, kGlowSize) * 0.75 + pow(s, kGlowSize * 0.22) * 0.25 * (1.0 - abs(h) * 0.6));
  return c;
}
// ray: camera to point. camY: the eye's height.
float kFogAmount(vec3 ray, float camY) {
  float dist = length(ray), a = kFog * dist;
  float f = 1.0 - exp(-a * a);
  if (kMist > 0.0) {
    float y0 = camY - kMistY, y1 = y0 + ray.y, k = 1.0 / kMistFall;
    float e0 = exp(-clamp(y0 * k, -3.0, 20.0)), e1 = exp(-clamp(y1 * k, -3.0, 20.0));
    float dy = (y1 - y0) * k;
    float avg = abs(dy) > 0.01 ? abs((e0 - e1) / dy) : e0;
    f = 1.0 - (1.0 - f) * exp(-kMist * dist * avg);
  }
  return clamp(f, 0.0, 1.0);
}
vec3 kApplyFog(vec3 c, vec3 ray, float camY) { return mix(c, kSky(normalize(ray)), kFogAmount(ray, camY)); }
`;

export const NOISE_GLSL = /* glsl */ `
float kh(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float kn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float kfbm(vec3 p){ return kn(p)*0.5 + kn(p*2.03+7.1)*0.25 + kn(p*4.1-3.7)*0.125 + kn(p*8.3+1.9)*0.0625; }
`;

export interface MatExtra {
  /** Light added where a surface turns away from the eye. */
  rim?: number; rimColor?: string;
  /** Vertex-colour-driven glow: emissive = vertex colour * glow. */
  glowVertex?: number;
  /** GLSL run in the vertex shader after `transformed` exists (may use kTime, position, normal, instanceMatrix). */
  vertex?: string;
  /** GLSL run before fog; may change `gl_FragColor`. vKRay = eye to point, vKPos = object-space position. */
  fragment?: string;
  /** Declarations for both. */
  head?: string;
  /** Declarations for the fragment shader alone; may use the noise functions. */
  headFrag?: string;
  uniforms?: Record<string, IUniform>;
  fogScale?: number;
  /** Fine painted texture so surfaces stay rich up close: strength (try 0.5), size in metres, and stretch along y (below 1 = horizontal bands, above 1 = vertical streaks). */
  grain?: number; grainSize?: number; grainY?: number;
}

/** The sky, sun, fog and lights of one place, animated by keys along the ride. */
export class Sky {
  uniforms: Record<string, IUniform>;
  now: Full;
  sun = new DirectionalLight();
  hemi = new HemisphereLight();
  dome: Mesh;
  light: OutsideLight;
  private list: Full[] = [];
  private mats: Material[] = [];

  constructor(private scene: Scene, keys: SkyKey[], domeGlsl = '', length = 0) {
    this.now = toFull({ ...DEFAULTS, u: 0 });
    this.setKeys(keys, length);
    const n = this.now;
    this.uniforms = {
      kTop: { value: n.top }, kHorizon: { value: n.horizon }, kBottom: { value: n.bottom }, kGlow: { value: n.glow },
      kSunDir: { value: new Vector3(0, 1, 0) }, kSunColor: { value: n.sunColor }, kGlowSize: { value: 12 }, kGlowAmount: { value: 0.5 },
      kFog: { value: 0 }, kMist: { value: 0 }, kMistY: { value: 0 }, kMistFall: { value: 40 }, kTime: { value: 0 },
      kDisc: { value: 1 }, kStars: { value: 0 }, kAurora: { value: 0 }, kClouds: { value: 0 }, kU: { value: 0 },
    };
    const mat = new ShaderMaterial({
      side: BackSide, depthTest: false, depthWrite: false, uniforms: this.uniforms,
      vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position * 10.0, 1.0); gl_Position = p; }`,
      fragmentShader: `varying vec3 vD; uniform float kDisc, kStars, kAurora, kClouds, kU; ${SKY_GLSL} ${NOISE_GLSL}
        void main(){
          vec3 d = normalize(vD); vec3 c = kSky(d);
          float sd = dot(d, kSunDir);
          c += kSunColor * kDisc * (smoothstep(0.99955, 0.9997, sd) * 6.0 + pow(max(sd, 0.0), 900.0) * 1.5);
          if (kStars > 0.0) {
            for (int i = 0; i < 2; i++) {
              float sc = i == 0 ? 90.0 : 210.0; vec3 g = d * sc, id = floor(g); float r = kh(id + float(i) * 31.0);
              float m = smoothstep(0.42, 0.0, length(fract(g) - 0.5)) * step(0.955, r);
              float tw = 0.7 + 0.3 * sin(kTime * (1.0 + r * 3.0) + r * 400.0);
              c += mix(vec3(1.0, 0.85, 0.7), vec3(0.7, 0.85, 1.0), fract(r * 77.0)) * m * tw * kStars * (i == 0 ? 1.5 : 0.7);
            }
          }
          if (kClouds > 0.0 && d.y > 0.01) {
            vec2 p = d.xz / (d.y + 0.12); float n = kfbm(vec3(p * vec2(1.1, 2.4) + kTime * 0.004, 2.0));
            float w = smoothstep(0.44, 0.72, n) * smoothstep(0.01, 0.16, d.y);
            c = mix(c, kHorizon * 1.02 + kGlow * kGlowAmount * pow(max(sd, 0.0), 3.0), w * kClouds * 0.75);
          }
          if (kAurora > 0.0 && d.y > 0.0) {
            vec2 p = d.xz / (d.y + 0.25); float n = kn(vec3(p * 1.4, kTime * 0.03)); 
            float b = pow(1.0 - abs(kn(vec3(p.x * 0.9 + n, p.y * 0.35, kTime * 0.02 + 4.0)) * 2.0 - 1.0), 9.0);
            float ray = 0.6 + 0.4 * kn(vec3(p.x * 22.0, p.y * 3.0, kTime * 0.3));
            c += mix(vec3(0.1, 0.95, 0.55), vec3(0.6, 0.25, 0.95), smoothstep(0.2, 0.75, d.y)) * b * ray * kAurora * smoothstep(0.02, 0.2, d.y);
          }
          ${domeGlsl}
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new Mesh(new SphereGeometry(1, 32, 20), mat);
    this.dome.frustumCulled = false; this.dome.renderOrder = -1000;
    this.light = {
      sky: this.hemi.color, ground: this.hemi.groundColor, sun: this.sun.color, sunDir: this.uniforms.kSunDir.value, sunIntensity: 1, ambient: 1,
      weather: { rain: 0, snow: 0, spray: 0, frost: 0, bubbles: 0, heat: 0 },
    };
    scene.add(this.dome, this.sun, this.sun.target, this.hemi);
    this.update(0, 0);
  }

  setKeys(keys: SkyKey[], length = 0) {
    let prev: SkyKey = { ...DEFAULTS, u: 0 };
    this.list = keys.map((k) => { prev = { ...prev, ...k }; return toFull(prev as Required<SkyKey>); });
    if (length) this.openSeams(length);
  }
  /**
   * The next place is drawn live through the doorway, so pale mist only has to soften the join,
   * never hide it: each misty end becomes a light veil that lifts within a second.
   */
  private openSeams(length: number) {
    const L = this.list, pale = (f: Full) => f.fog > 0.012 && f.horizon.g > 0.4;
    const fix = (end: Full, inner: Full, sign: 1 | -1) => {
      const at = (t: number, metres: number) => { const o = {} as Full; blend(o, end, inner, t, true); o.u = end.u + (sign * metres) / length; return o; };
      return [at(0.5, 0), at(0.62, 18), at(0.93, 80)];
    };
    let i = 0; while (i < L.length && pale(L[i])) i++;
    if (i > 0 && i < L.length && L[i].u * length > 90) L.splice(0, i, ...fix(L[0], L[i], 1));
    let j = L.length - 1; while (j > 0 && pale(L[j])) j--;
    if (j < L.length - 1 && j > 0 && (1 - L[j].u) * length > 90) L.splice(j + 1, L.length, ...fix(L[L.length - 1], L[j], -1).reverse());
  }

  update(dt: number, u: number) {
    const L = this.list, n = this.now;
    let i = 0;
    while (i < L.length - 2 && u > L[i + 1].u) i++;
    const a = L[i], b = L[Math.min(i + 1, L.length - 1)];
    let t = b.u > a.u ? Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u))) : 0;
    t = t * t * (3 - 2 * t);
    blend(n, a, b, t);
    const U = this.uniforms;
    U.kSunDir.value.copy(n.sun).normalize();
    U.kGlowSize.value = n.glowSize; U.kGlowAmount.value = n.glowAmount; U.kFog.value = Math.max(0, n.fog);
    U.kMist.value = n.mist; U.kMistY.value = n.mistY; U.kMistFall.value = n.mistFall;
    U.kDisc.value = n.disc; U.kStars.value = n.stars; U.kAurora.value = n.aurora; U.kClouds.value = n.clouds;
    U.kTime.value += dt; U.kU.value = u;
    this.sun.color.copy(n.sunColor); this.sun.intensity = n.sunLight; this.sun.position.copy(U.kSunDir.value).multiplyScalar(100);
    this.hemi.color.copy(n.hemiSky); this.hemi.groundColor.copy(n.hemiGround); this.hemi.intensity = n.hemi;
    this.light.sunIntensity = n.sunLight; this.light.ambient = n.hemi;
  }

  /** Matte painted surface: vertex colours, soft rim light and sky-matched fog. The default choice. */
  matte(p: MeshLambertMaterialParameters = {}, x: MatExtra = {}): MeshLambertMaterial {
    return this.patch(new MeshLambertMaterial({ vertexColors: true, ...p }), { rim: 0.25, ...x });
  }
  /** For metal, ice, crystal and wet stone. Costs more. */
  glossy(p: MeshStandardMaterialParameters = {}, x: MatExtra = {}): MeshStandardMaterial {
    return this.patch(new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.1, ...p }), { rim: 0.35, ...x });
  }

  patch<M extends Material>(m: M, x: MatExtra): M {
    const rim = new Color(x.rimColor ?? '#ffffff');
    const useSkyRim = !x.rimColor;
    (m as unknown as { fog: boolean }).fog = false;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms, x.uniforms);
      sh.uniforms.kRim = { value: rim }; sh.uniforms.kRimAmt = { value: x.rim ?? 0 };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vKRay; varying vec3 vKPos; varying vec3 vKW; varying float vKCamY; uniform float kTime, kU; ${x.vertex ? NOISE_GLSL : ''}\n${x.head ?? ''}`)
        .replace('#include <project_vertex>', `${x.vertex ?? ''}\n#include <project_vertex>\nvKRay = mvPosition.xyz * mat3(viewMatrix); vKPos = position; vKW = vKRay + cameraPosition; vKCamY = cameraPosition.y;`);
      const F = `
        vec3 kV = -normalize(vKRay);
        ${x.grain ? `{ vec3 w = vKW * vec3(1.0, ${(1 / (x.grainY ?? 1)).toFixed(3)}, 1.0) / ${(x.grainSize ?? 6).toFixed(3)}; float kd = length(vKRay);
          float n = (kn(w) - 0.5) + (kn(w * 3.7 + 5.0) - 0.5) * 0.7 * smoothstep(500.0, 120.0, kd) + (kn(w * 13.0 + 9.0) - 0.5) * 0.55 * smoothstep(140.0, 30.0, kd);
          gl_FragColor.rgb *= 1.0 + n * ${x.grain.toFixed(3)}; gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(1.12, 0.98, 0.86), clamp(n, 0.0, 1.0) * ${x.grain.toFixed(3)}); }` : ''}
        #ifdef USE_COLOR
          gl_FragColor.rgb += vColor.rgb * ${(x.glowVertex ?? 0).toFixed(3)};
        #endif
        ${x.rim ? `{ float r = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0); gl_FragColor.rgb += ${useSkyRim ? 'kSky(-kV) * (0.35 + gl_FragColor.rgb)' : 'kRim'} * r * kRimAmt; }` : ''}
        ${x.fragment ?? ''}
        ${x.fogScale === 0 ? '' : `gl_FragColor.rgb = kApplyFog(gl_FragColor.rgb, vKRay * ${(x.fogScale ?? 1).toFixed(3)}, vKCamY);`}`;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vKRay; varying vec3 vKPos; varying vec3 vKW; varying float vKCamY; uniform float kU; uniform vec3 kRim; uniform float kRimAmt; ${SKY_GLSL} ${x.fragment || x.headFrag || x.grain ? NOISE_GLSL : ''}\n${(x.head ?? '').replace(/attribute[^;]*;/g, '')}\n${x.headFrag ?? ''}`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${F}`);
    };
    const key = JSON.stringify([m.type, x.rim, x.rimColor, x.glowVertex, x.vertex, x.fragment, x.head, x.headFrag, x.fogScale, x.grain, x.grainSize, x.grainY]);
    m.customProgramCacheKey = () => key;
    this.mats.push(m);
    return m;
  }

  /**
   * A free-form shader. Vertex code must set `vec3 wp` (world position); fragment code must set `vec4 col`.
   * Fog, tone and the varyings vW (world position) and vKRay come for free.
   */
  shader(o: { head?: string; vertex: string; fragment: string; uniforms?: Record<string, IUniform>; fog?: 'mix' | 'fade' | 'none' } & Omit<ShaderMaterialParameters, 'uniforms' | 'vertexShader' | 'fragmentShader' | 'fog'>): ShaderMaterial {
    const { head = '', vertex, fragment, uniforms, fog = 'mix', ...rest } = o;
    const m = new ShaderMaterial({
      ...rest, uniforms: { ...this.uniforms, ...uniforms },
      vertexShader: `varying vec3 vW, vKRay; uniform float kTime, kU; ${NOISE_GLSL} ${head}\nvoid main(){ vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz; ${vertex}\n vW = wp; vKRay = wp - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`,
      fragmentShader: `varying vec3 vW, vKRay; uniform float kU, kStars; ${SKY_GLSL} ${NOISE_GLSL} ${head.replace(/attribute[^;]*;/g, '')}\nvoid main(){ vec4 col = vec4(1.0); ${fragment}\n
        ${fog === 'mix' ? 'col.rgb = kApplyFog(col.rgb, vKRay, cameraPosition.y);' : fog === 'fade' ? 'col.a *= 1.0 - kFogAmount(vKRay, cameraPosition.y);' : ''}
        gl_FragColor = col;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.mats.push(m);
    return m;
  }

  dispose() { this.mats.forEach((m) => m.dispose()); this.dome.geometry.dispose(); (this.dome.material as Material).dispose(); this.scene.clear(); }
}

function blend(n: Full, a: Full, b: Full, t: number, make = false) {
  for (const k in a) {
    const key = k as keyof Full, x = a[key] as never, y = b[key] as never;
    if (make) (n as Record<string, unknown>)[k] = (x as unknown) instanceof Color ? new Color() : (x as unknown) instanceof Vector3 ? new Vector3() : 0;
    const o = n[key] as unknown;
    if (o instanceof Color) o.lerpColors(x, y, t);
    else if (o instanceof Vector3) o.lerpVectors(x, y, t);
    else if (key === 'fog') (n as Record<string, unknown>)[k] = Math.exp(Math.log((x as number) + 1e-6) * (1 - t) + Math.log((y as number) + 1e-6) * t) - 1e-6;
    else (n as Record<string, unknown>)[k] = (x as number) + ((y as number) - (x as number)) * t;
  }
}
function toFull(k: Required<SkyKey>): Full {
  const o = {} as Record<string, unknown>;
  for (const [n, v] of Object.entries(k)) o[n] = typeof v === 'string' ? new Color(v) : Array.isArray(v) ? new Vector3(...(v as [number, number, number])) : v;
  return o as Full;
}
export type { Camera };
