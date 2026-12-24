/** Sky, sun, fog, weather and colour grade of one space. All of it can blend over time or by place. */
import {
  BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Fog, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, PerspectiveCamera, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer, WebGLRenderTarget,
  type ColorRepresentation,
} from 'three';
import { SKY_GLSL, styleUniforms } from './style';
import { clamp, smooth } from './rng';
import type { Quality } from './types';

export interface EnvPreset {
  zenith: ColorRepresentation; horizon: ColorRepresentation; ground: ColorRepresentation;
  /** Degrees. Elevation below 0 puts the sun out of sight. */
  sunAzimuth: number; sunElevation: number;
  sunColor: ColorRepresentation; sunIntensity: number;
  /** Disk size in degrees. Real sun 0.5; 6 is huge and strange. */
  sunSize: number; sunGlow: number;
  /** Fill light from the sky and the bounce from the ground. */
  ambient: number; skyLight: ColorRepresentation; groundLight: ColorRepresentation;
  /** 0.0005 crystal clear, 0.002 hazy, 0.01 thick. */
  fog: number;
  /** How fast fog thins with height (0.002 even, 0.05 hugs the ground), and where it sits. */
  fogFalloff: number; fogBase: number; fogMax: number;
  clouds: number; cloudColor: ColorRepresentation; cloudShade: ColorRepresentation; cloudScale: number; cloudSpeed: number;
  stars: number; aurora: number; auroraColor: ColorRepresentation;
  rain: number; snow: number; windX: number; windZ: number;
  rim: number;
  /** Light streaming round things that stand before the sun, 0..1. */
  shafts: number;
  /** Grade, applied to the final picture. */
  exposure: number; contrast: number; saturation: number; tint: ColorRepresentation; shadowTint: ColorRepresentation; bloom: number; vignette: number;
}
export const DEFAULT_ENV: EnvPreset = {
  zenith: '#3f6fb0', horizon: '#dfe6e2', ground: '#7d8a86',
  sunAzimuth: 40, sunElevation: 32, sunColor: '#fff0d2', sunIntensity: 3, sunSize: 1.6, sunGlow: 0.35,
  ambient: 1.1, skyLight: '#bcd4f0', groundLight: '#8d8371',
  fog: 0.0011, fogFalloff: 0.006, fogBase: 0, fogMax: 1,
  clouds: 0.35, cloudColor: '#ffffff', cloudShade: '#a9b7c9', cloudScale: 1, cloudSpeed: 1,
  stars: 0, aurora: 0, auroraColor: '#63f0c0', rain: 0, snow: 0, windX: 2, windZ: 0.6, rim: 0.4, shafts: 0.4,
  exposure: 1, contrast: 1.03, saturation: 0.95, tint: '#ffffff', shadowTint: '#8088a0', bloom: 0.5, vignette: 0.24,
};
const COLORS = ['zenith', 'horizon', 'ground', 'sunColor', 'skyLight', 'groundLight', 'cloudColor', 'cloudShade', 'auroraColor', 'tint', 'shadowTint'] as const;
const NUMS = (Object.keys(DEFAULT_ENV) as (keyof EnvPreset)[]).filter((k) => !(COLORS as readonly string[]).includes(k));
type Packed = Float32Array;
const _c = new Color();
function pack(p: Partial<EnvPreset>, base?: Packed): Packed {
  const out = base ? base.slice() : new Float32Array(COLORS.length * 3 + NUMS.length);
  COLORS.forEach((k, i) => { if (p[k] !== undefined) _c.set(p[k]!).toArray(out, i * 3); });
  NUMS.forEach((k, i) => { if (p[k] !== undefined) out[COLORS.length * 3 + i] = p[k] as number; });
  return out;
}
const CI = Object.fromEntries(COLORS.map((k, i) => [k, i * 3])) as Record<(typeof COLORS)[number], number>;
const NI = Object.fromEntries(NUMS.map((k, i) => [k, COLORS.length * 3 + i])) as Record<string, number>;
const mixInto = (a: Packed, b: Packed, t: number) => {
  for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * t;
};

export interface EnvZone { at: Vector3; radius: number; feather: number; preset: Partial<EnvPreset>; strength?: number }

const SKY_FRAG = /* glsl */ `
${SKY_GLSL}
varying vec3 vDir;
uniform vec3 uCloudColor, uCloudShade, uAurora; uniform vec4 uCloud; uniform vec4 uSky; uniform vec2 uCloudOff;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<OCT;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float fbf(vec2 p){ float a=.5,s=0.; for(int i=0;i<OCT-1;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.55; } return s; }
void main(){
  vec3 d = normalize(vDir);
  vec3 c = ltSkyColor(d);
  float up = max(d.y, 0.0);
  float sd = dot(d, ltSunDir);
  if (uSky.x > 0.001) {
    vec3 q = d * 190.0; vec3 id = floor(q); vec3 f = fract(q) - 0.5;
    float r = h(id.xy + id.z * 17.17);
    float tw = 0.65 + 0.35 * sin(ltTime * (1.0 + r * 3.0) + r * 80.0);
    float star = step(0.987, r) * smoothstep(0.32, 0.0, length(f + (vec3(h(id.yz),h(id.zx),h(id.xy))-0.5)*0.4)) * tw;
    float band = fb(vec2(atan(d.z, d.x) * 2.0, d.y * 5.0)) * smoothstep(0.55, 0.0, abs(d.y - 0.35 * d.x));
    c += uSky.x * (vec3(1.0,0.95,0.88) * star * (1.0 + 5.0 * step(0.9985, r)) + ltZenith * band * 1.4) * smoothstep(-0.05, 0.12, d.y);
  }
  if (uSky.y > 0.001 && d.y > 0.02) {
    vec2 p = d.xz / (d.y + 0.25);
    float w = fb(p * 1.3 + vec2(ltTime * 0.02, 0.0));
    float l = smoothstep(0.35, 0.0, abs(sin(p.x * 2.2 + w * 5.0 + ltTime * 0.05)) * 0.8) * fb(vec2(p.x * 7.0, p.y * 0.6 + ltTime * 0.07));
    c += uAurora * l * uSky.y * 1.6 * smoothstep(0.02, 0.3, d.y) * smoothstep(1.0, 0.45, d.y);
  }
  float size = cos(radians(uSky.z * 0.5));
  float disk = smoothstep(size - 0.00025 - (1.0 - size) * 0.06, size, sd) * step(0.001, uSky.z);
  c += ltSunColor * disk * uSky.w;
  if (uCloud.x > 0.001 && d.y > 0.005) {
    vec2 p = d.xz / (d.y + 0.14) * 0.8 * uCloud.y + uCloudOff;
    // Billows: big slow shapes, warped, with their edges eaten away by finer ones.
    vec2 w = vec2(n(p * 0.9 + 7.3), n(p * 0.9 - 3.1)) - 0.5;
    vec2 q = p + w * 0.9; float big = fb(q * 0.85), fine = fbf(q * 5.2 + big * 1.5);
    float cov = 1.0 - uCloud.x, lo = cov * 0.66 + 0.13, raw = big + (fine - 0.5) * 0.26;
    float m = smoothstep(lo, lo + 0.075, raw), thick = smoothstep(lo, lo + 0.36, raw);
    vec2 toSun = normalize(ltSunDir.xz + 1e-4) * (0.10 + 0.14 * (1.0 - abs(ltSunDir.y)));
    float shade = fb((q + toSun) * 0.85) + (fine - 0.5) * 0.10;
    float lit = clamp(0.62 + (big - shade) * 3.4 - thick * 0.38 + (fine - 0.5) * 0.35, 0.0, 1.0);
    // Thin edges in front of the sun glow.
    float silver = pow(max(sd, 0.0), 10.0) * (1.0 - thick);
    vec3 cc = mix(uCloudShade, uCloudColor, lit) + ltSunColor * (ltGlow.x * silver * 1.5);
    // High wisps, combed by the wind.
    vec2 h1 = d.xz / (d.y + 0.3) * uCloud.y + uCloudOff * 0.45; h1 = mat2(0.86, 0.5, -0.5, 0.86) * h1; float ci = fb(vec2(h1.x * 0.9, h1.y * 4.6) + fb(h1 * 1.3) * 1.6);
    float cirrus = smoothstep(0.46, 1.0, ci) * min(uCloud.x * 1.2, 0.5) * smoothstep(0.06, 0.4, d.y); c = mix(c, uCloudColor + ltSunColor * silver * ltGlow.x, cirrus);
    c = mix(c, mix(ltSkyColor(normalize(vec3(d.x, 0.02, d.z))), cc, smoothstep(0.0, 0.28, d.y)), m * smoothstep(0.005, 0.12, d.y));
  }
  gl_FragColor = vec4(c, 1.0);
}`;

/** Everything about a space that is neither ground nor object. */
/** The part of an Env that the final picture is graded by. */
export type Grade = Pick<Env, 'value' | 'color' | 'sunDir'>;

export class Env {
  /** True while the camera is under a roof, so rain does not fall indoors. */
  static sheltered = false;
  private cur: Packed; private goal: Packed; private base: Packed; private from: Packed;
  private t = 1; private dur = 1;
  readonly zones: EnvZone[] = [];
  private packedZones = new WeakMap<EnvZone, { src: Partial<EnvPreset>; data: Packed; keys: number[] }>();
  readonly sun = new DirectionalLight(0xffffff, 3);
  readonly hemi = new HemisphereLight(0xffffff, 0x888888, 1);
  readonly sky: Mesh;
  private weather: Mesh; private precip: Precip;
  readonly sunDir = new Vector3(0, 1, 0);
  readonly zenith = new Color(); readonly horizon = new Color(); readonly groundColor = new Color();
  readonly sunColor = new Color();
  time = 0;
  private cloudOff = [0, 0];
  private skyMat: ShaderMaterial;
  private pmrem: WebGLRenderTarget | null = null;
  private pmremAt = -99; private pmremSum = -1; private pmremLum = 1;
  constructor(private scene: Scene, private quality: Quality) {
    this.base = pack(DEFAULT_ENV); this.cur = this.base.slice(); this.goal = this.base.slice(); this.from = this.base.slice();
    scene.fog = new Fog(0xffffff, 1, 10);
    this.skyMat = new ShaderMaterial({
      side: BackSide, depthWrite: false, depthTest: true, fog: false, defines: { OCT: quality === 'high' ? 5 : 4 },
      uniforms: { uCloudColor: { value: new Color() }, uCloudShade: { value: new Color() }, uAurora: { value: new Color() }, uCloud: { value: [0, 1, 0, 0] }, uSky: { value: [0, 0, 1, 1] }, uCloudOff: { value: [0, 0] } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.999999; }`,
      fragmentShader: SKY_FRAG,
    });
    this.sky = new Mesh(new SphereGeometry(1, 32, 24), this.skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = 1000; this.sky.name = 'sky';
    scene.add(this.sky, this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = true;
    const S = quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(S, S);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    this.shadowRange = quality === 'high' ? 90 : 55;
    this.precip = new Precip(quality); this.weather = this.precip.mesh; scene.add(this.weather);
  }
  private _range = 90;
  /** Half-width in metres of the box around the player that gets sun shadows. */
  set shadowRange(r: number) {
    this._range = r; const c = this.sun.shadow.camera;
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = r * 6; c.updateProjectionMatrix();
  }
  get shadowRange() { return this._range; }

  /** Change at once. Anything left out keeps its value. */
  set(p: Partial<EnvPreset>) { this.base = pack(p, this.goal); this.goal = this.base; this.from = this.base.slice(); this.t = 1; this.refresh(new Vector3(1e9, 0, 0)); }
  /** Blend there over some seconds. */
  to(p: Partial<EnvPreset>, seconds: number) { this.from = this.current0(); this.goal = pack(p, this.goal); this.t = 0; this.dur = Math.max(0.01, seconds); }
  /** The sky, light and fog of one region: fades in as the player nears `at`. */
  zone(at: Vector3 | [number, number, number], radius: number, feather: number, preset: Partial<EnvPreset>): EnvZone {
    const z = { at: Array.isArray(at) ? new Vector3(...at) : at, radius, feather, preset, strength: 1 };
    this.zones.push(z); return z;
  }
  removeZone(z: EnvZone) { const i = this.zones.indexOf(z); if (i >= 0) this.zones.splice(i, 1); }
  /** Current blended value of a number in the preset, e.g. env.value('rain'). */
  value(k: Exclude<keyof EnvPreset, (typeof COLORS)[number]>): number { return this.cur[NI[k]]; }
  color(k: (typeof COLORS)[number], out = new Color()): Color { return out.fromArray(this.cur, CI[k]); }
  private current0() { const e = smooth(0, 1, this.t); const o = this.from.slice(); mixInto(o, this.goal, e); return o; }

  update(dt: number, focus: Vector3) {
    this.time += dt;
    if (this.t < 1) this.t = Math.min(1, this.t + dt / this.dur);
    this.refresh(focus);
    const w = this.value('cloudSpeed') * 0.0022 * dt;
    this.cloudOff[0] += this.value('windX') * w; this.cloudOff[1] += this.value('windZ') * w;
  }
  private refresh(focus: Vector3) {
    const c = this.current0();
    for (const z of this.zones) {
      const k = (1 - smooth(z.radius - z.feather, z.radius, z.at.distanceTo(focus))) * (z.strength ?? 1);
      if (k <= 0) continue;
      let pz = this.packedZones.get(z);
      if (!pz || pz.src !== z.preset) {
        const keys: number[] = [];
        for (const key of Object.keys(z.preset) as (keyof EnvPreset)[])
          if (key in CI) { const i = CI[key as 'tint']; keys.push(i, i + 1, i + 2); } else keys.push(NI[key]);
        pz = { src: z.preset, data: pack(z.preset, c), keys }; this.packedZones.set(z, pz);
      }
      for (const i of pz.keys) c[i] += (pz.data[i] - c[i]) * k;
    }
    this.cur = c;
    const az = (this.value('sunAzimuth') * Math.PI) / 180, el = (this.value('sunElevation') * Math.PI) / 180;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    this.color('zenith', this.zenith); this.color('horizon', this.horizon); this.color('ground', this.groundColor); this.color('sunColor', this.sunColor);
    this.sun.color.copy(this.sunColor);
    this.sun.intensity = this.value('sunIntensity') * smooth(-6, 4, this.value('sunElevation'));
    this.color('skyLight', this.hemi.color); this.color('groundLight', this.hemi.groundColor); this.hemi.intensity = this.value('ambient');
    // Keep shadows steady: move the shadow box in whole texels.
    if (Math.abs(focus.x) < 1e8) {
      const s = this.sun.shadow, texel = (this._range * 2) / s.mapSize.x * 8;
      const p = this.sun.target.position;
      p.set(Math.round(focus.x / texel) * texel, Math.round(focus.y / texel) * texel, Math.round(focus.z / texel) * texel);
      this.sun.position.copy(p).addScaledVector(this.sunDir, this._range * 3);
      this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld();
    }
  }
  /** Point the shared shader values at this space. Called before every render of it. */
  apply(camera?: PerspectiveCamera) {
    const u = styleUniforms;
    u.ltZenith.value.copy(this.zenith); u.ltHorizon.value.copy(this.horizon); u.ltGround.value.copy(this.groundColor);
    u.ltSunDir.value.copy(this.sunDir);
    u.ltSunColor.value.copy(this.sunColor).multiplyScalar(clamp((this.value('sunElevation') + 14) / 14));
    u.ltGlow.value.set(this.value('sunGlow'), 9, this.value('rim'), 1);
    u.ltFog.value.set(this.value('fog'), this.value('fogFalloff'), this.value('fogBase'), this.value('fogMax'));
    u.ltTime.value = this.time;
    u.ltWeather.value.set(this.value('windX'), this.value('windZ'), this.value('rain'), this.value('snow'));
    const s = this.skyMat.uniforms;
    Object.assign(s, u);
    this.color('cloudColor', s.uCloudColor.value); this.color('cloudShade', s.uCloudShade.value); this.color('auroraColor', s.uAurora.value);
    s.uCloud.value = [this.value('clouds'), this.value('cloudScale'), 0, 0];
    s.uSky.value = [this.value('stars'), this.value('aurora'), this.value('sunSize'), 6];
    s.uCloudOff.value = this.cloudOff;
    if (camera) this.precip.update(this, camera);
  }
  /** Soft reflections of the sky for shiny (Standard/Physical) materials; rebuilt when the light has changed. */
  updateReflections(renderer: WebGLRenderer, force = false) {
    // Rebuilding is dear, so between rebuilds only the strength follows the light.
    let sum = 0; for (let i = 0; i < 12; i++) sum += this.cur[i] * (i + 1); sum += this.value('sunElevation') * 0.03;
    const lum = 0.05 + (this.zenith.r + this.horizon.r) * 0.2126 + (this.zenith.g + this.horizon.g) * 0.7152 + (this.zenith.b + this.horizon.b) * 0.0722;
    if (this.pmrem) this.scene.environmentIntensity = 0.8 * clamp(lum / this.pmremLum, 0.1, 4);
    if (!force && (Math.abs(sum - this.pmremSum) < 0.35 || this.time - this.pmremAt < (this.quality === 'high' ? 8 : 20))) return;
    this.pmremLum = lum;
    this.pmremSum = sum; this.pmremAt = this.time;
    const gen = pmremFor(renderer); const old = this.pmrem;
    this.apply();
    const parent = this.sky.parent, tmp = new Scene(); tmp.add(this.sky);
    const auto = renderer.autoClear; renderer.autoClear = true;
    this.pmrem = gen.fromScene(tmp, 0, 0.1, 10, { size: this.quality === 'high' ? 64 : 32 });
    renderer.autoClear = auto;
    parent?.add(this.sky);
    this.scene.environment = this.pmrem.texture; this.scene.environmentIntensity = 0.8;
    old?.dispose();
  }
  dispose() { this.pmrem?.dispose(); this.sun.shadow.map?.dispose(); this.sun.dispose(); this.hemi.dispose(); this.scene.environment = null; }
}
let gen: PMREMGenerator | null = null;
const pmremFor = (r: WebGLRenderer) => (gen ??= new PMREMGenerator(r));

/** Rain and snow in a box that travels with the camera. One draw call. */
class Precip {
  mesh: Mesh; private mat: ShaderMaterial;
  constructor(q: Quality) {
    const n = q === 'high' ? 5000 : 1800, g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(n * 3); let s = 7; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; }
    g.setAttribute('seed', new InstancedBufferAttribute(a, 3)); g.instanceCount = n;
    this.mat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { uRain: { value: 0 }, uSnow: { value: 0 }, uWind: { value: [0, 0] }, uColor: { value: new Color() }, uT: { value: 0 }, uHide: { value: 0 } },
      vertexShader: `attribute vec3 seed; uniform float uRain,uSnow,uT,uHide; uniform vec2 uWind; varying float vA; varying vec2 vUv2;
      void main(){ float snow = step(uRain, uSnow); float amt = max(uRain,uSnow);
        vec3 box = vec3(36.,24.,36.); float sp = mix(17. + seed.x*6., 1.6 + seed.x, snow);
        vec3 vel = vec3(uWind.x, -sp, uWind.y);
        vec3 p = seed.zxy * box + vel * uT; p.x += snow * sin(uT*.8+seed.y*40.)*.8; p.z += snow*cos(uT*.7+seed.x*40.)*.8;
        p = mod(p - cameraPosition, box) - box*.5;
        vec3 dir = normalize(mix(vel, vec3(0,1,0), snow)); vec3 side = normalize(cross(dir, normalize(p + 1e-3)));
        vec3 w = p + cameraPosition + side*position.x*mix(.006,.03,snow) + dir*(position.y-.5)*mix(.75,.06,snow);
        vA = step(seed.y*.999, amt) * smoothstep(18.,8.,length(p)) * smoothstep(.3,2.,length(p)) * mix(.32,.85,snow) * (1.-uHide); vUv2 = position.xy;
        gl_Position = vA > 0. ? projectionMatrix*viewMatrix*vec4(w,1.) : vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; varying vec2 vUv2; void main(){ gl_FragColor = vec4(uColor, vA*(1.-abs(vUv2.x))); }`,
    });
    this.mesh = new Mesh(g as BufferGeometry, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 1001; this.mesh.name = 'weather';
  }
  update(e: Env, _c: PerspectiveCamera) {
    const r = e.value('rain'), s = e.value('snow'), u = this.mat.uniforms;
    this.mesh.visible = r + s > 0.01 && !Env.sheltered;
    u.uRain.value = r; u.uSnow.value = s; u.uT.value = e.time; u.uWind.value = [e.value('windX'), e.value('windZ')];
    u.uColor.value.copy(e.horizon).lerp(new Color(1, 1, 1), 0.35);
  }
}
