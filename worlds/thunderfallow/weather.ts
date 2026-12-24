/** Sky by place, the lightning that never quite stops, and the light it throws. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { clamp, rng, type EnvPreset } from '../../src/core';
import { edgeOf, FARM, farmPoint, PIT, STORM, waterOf, WAVE, WOOD, type Part, type TfKit } from './shared';

const SEGS = 90, ARMS = 9;
/** Dusk under a tethered storm: one long slit of pale light left at the edge of the world. */
export const STORMY: Partial<EnvPreset> = {
  zenith: '#20283f', horizon: '#7f9a98', ground: '#1b2c33', sunAzimuth: 248, sunElevation: 7, sunColor: '#f2e6b4', sunIntensity: 1.9, sunSize: 0, sunGlow: 0.5, ambient: 1.55, skyLight: '#9fb0c8', groundLight: '#3f5a5c',
  fog: 0.00105, fogFalloff: 0.008, fogBase: 0, clouds: 0.86, cloudColor: '#6d7a90', cloudShade: '#232a40', cloudScale: 0.7, cloudSpeed: 3, rain: 0.35, windX: 4, windZ: -1.5, rim: 0.55, exposure: 1.12, contrast: 1.05, saturation: 0.95, tint: '#f6faff', shadowTint: '#5c7a94', bloom: 0.62, vignette: 0.42, stars: 0,
};
/** After the storm is let go: the first dawn in two hundred years. */
export const FREED: Partial<EnvPreset> = {
  zenith: '#33508a', horizon: '#ffc99a', ground: '#5a5a66', sunAzimuth: 78, sunElevation: 9, sunColor: '#ffc27a', sunIntensity: 3, sunSize: 3.4, sunGlow: 0.55, ambient: 1.35, skyLight: '#b9c6ea', groundLight: '#8d7463', fog: 0.0008, clouds: 0.3, cloudColor: '#ffdcc0', cloudShade: '#8a7ea6', rain: 0, windX: 1, windZ: 0.4, exposure: 1.05, saturation: 0.98, tint: '#fff6ec', shadowTint: '#7a7aa0', stars: 0.35, cloudSpeed: 1,
};
export interface Weather extends Part {
  /** Bring lightning down here at once. from: where it starts (default high overhead). */
  strike(at: Vector3, power?: number, from?: Vector3): void;
  /** Where the next natural strike will land, and in how many seconds. The petrels gather there first. */
  next: { at: Vector3; in: number };
  /** Called at each strike with place, strength and distance from the player. */
  onStrike(fn: (at: Vector3, power: number, distance: number) => void): void;
  freed: boolean; free(seconds: number): void;
}
export async function buildWeather(k: TfKit): Promise<Weather> {
  const { ctx, U } = k, r = rng('strikes'), env = ctx.env; env.set(STORMY);
  env.zone([WAVE.toe + 95, 10, (WAVE.z0 + WAVE.z1) / 2], 150, 90, { horizon: '#6fb0ac', zenith: '#1d3a4c', skyLight: '#8fd0cc', rain: 0.1, fog: 0.0016 });
  env.zone([WOOD.x, 20, WOOD.z], 175, 90, { zenith: '#1b1838', horizon: '#6a5f96', skyLight: '#a99fdc', groundLight: '#3a3560', sunIntensity: 0.9, sunColor: '#d6c4ff', rain: 0.04, fog: 0.0032, fogFalloff: 0.03, saturation: 1.02 });
  env.zone([PIT.x, PIT.floor, PIT.z], 62, 26, { zenith: '#16424a', horizon: '#0f3138', ground: '#071a1f', skyLight: '#6fc0bc', groundLight: '#0f3a3c', ambient: 1.25, sunIntensity: 0.25, rain: 0, fog: 0.006, fogFalloff: 0.002, exposure: 1.2, clouds: 0.5 });
  // Inside the cloud, then above it.
  env.zone([STORM.x, 195, STORM.z], 120, 45, { zenith: '#57577f', horizon: '#8c8cb4', ground: '#3b3c5c', skyLight: '#c0c0ea', groundLight: '#5a5a88', ambient: 1.7, sunIntensity: 0.4, rain: 0.12, fog: 0.007, fogFalloff: 0.0005, clouds: 0 });
  env.zone([STORM.x, 640, STORM.z], 420, 60, { zenith: '#27407e', horizon: '#ffb777', ground: '#a98aa0', sunAzimuth: 250, sunElevation: 8, sunColor: '#ffb060', sunIntensity: 3.6, sunSize: 5, sunGlow: 0.7, ambient: 1.3, skyLight: '#b6c0f0', groundLight: '#c08a80', rain: 0, fog: 0.0006, fogFalloff: 0.001, clouds: 0.18, cloudColor: '#ffd9b8', cloudShade: '#b48fb4', stars: 0.5, exposure: 1.02, saturation: 1, tint: '#fff4e6', shadowTint: '#8878a8', windX: 1 });
  const flash = env.zone([0, 0, 0], 1e6, 10, { ambient: 4.2, skyLight: '#cfcaff', cloudColor: '#cfd0ff', cloudShade: '#6a6fa8' }); flash.strength = 0;

  // One dynamic bolt, redrawn from a uniform seed: a jagged ribbon with arms, always facing the eye.
  const g = new BufferGeometry(), P: number[] = [], I: number[] = []; const strip = (n: number, arm: number) => { const b = P.length / 3; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) P.push(i / n, s, arm); for (let i = 0; i < n; i++) { const a = b + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }; strip(SEGS, 0); for (let a = 1; a <= ARMS; a++) strip(16, a); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
  const bm = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2, uniforms: { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uS: { value: 1 }, uI: { value: 0 }, uW: { value: 1 } },
    vertexShader: `uniform vec3 uA,uB; uniform float uS,uW; varying float vE, vF; float h(float n){ return fract(sin(n*127.1+uS*311.7)*43758.5453); } float j(float x){ float i=floor(x), f=fract(x); return mix(h(i),h(i+1.),f)-.5; }
      vec3 path(float t){ float L=length(uB-uA); vec3 p=mix(uA,uB,t); float e=sin(t*3.1416); vec3 o=vec3(j(t*7.)+.5*j(t*19.+40.)+.25*j(t*47.+90.),0.,j(t*7.+200.)+.5*j(t*19.+240.)+.25*j(t*47.+290.)); return p+o*L*.22*min(1.,e*2.2); }
      vec3 arm(float t,float a){ float t0=.12+.7*h(a*3.3), L=length(uB-uA)*(.1+.22*h(a*5.1)); vec3 d=normalize(vec3(h(a)-.5,-.55-.5*h(a+9.),h(a+4.)-.5)); return path(t0)+d*L*t+vec3(j(t*6.+a*31.),j(t*6.+a*57.),j(t*6.+a*77.))*L*.3*t; }
      void main(){ float t=position.x, a=position.z; vec3 p=a<.5?path(t):arm(t,a), q=a<.5?path(t+.004):arm(t+.02,a); vec3 d=normalize(q-p+vec3(1e-4)), s=normalize(cross(d,cameraPosition-p)); float w=(a<.5?1.:.45*(1.-t))*uW*max(.35,length(cameraPosition-p)*.0036); vE=position.y; vF=a<.5?1.:.5*(1.-t); gl_Position=projectionMatrix*viewMatrix*vec4(p+s*w*position.y,1.); }`,
    fragmentShader: `uniform float uI; varying float vE,vF; void main(){ float k=pow(1.-abs(vE),1.5); gl_FragColor=vec4((vec3(.55,.5,1.)*k+vec3(1.)*pow(k,5.)*2.)*uI*vF*3.,1.); }` });
  const bolt = new Mesh(g, bm); bolt.frustumCulled = false; bolt.visible = false; bolt.renderOrder = 900; ctx.add(bolt);

  const fns: ((at: Vector3, p: number, d: number) => void)[] = []; let age = 9, pow = 0;
  const pickNext = () => { const f = ctx.focus; let at: Vector3; if (r() < 0.65) { let th = Math.atan2(f.z - FARM.z, f.x - FARM.x) + r.range(-0.9, 0.9); const lv = r.int(0, FARM.levels - 1); at = farmPoint(th, edgeOf(lv) - 11, waterOf(lv) + 3); } else at = new Vector3(f.x + r.range(-420, 420), -2, f.z + r.range(-420, 420)); return at; };
  const W: Weather = {
    next: { at: pickNext(), in: 4 }, freed: false,
    strike(at, power = 1, from) { bm.uniforms.uB.value.copy(at); bm.uniforms.uA.value.copy(from ?? new Vector3(at.x + (STORM.x - at.x) * 0.22 + r.range(-40, 40), Math.max(150, at.y + 130), at.z + (STORM.z - at.z) * 0.22 + r.range(-40, 40))); bm.uniforms.uS.value = r.range(1, 60); bm.uniforms.uW.value = 0.8 + power * 0.5; U.tfFlashAt.value.copy(at).lerp(bm.uniforms.uA.value, 0.35); age = 0; const d = at.distanceTo(ctx.focus); pow = power * clamp(1.15 - d / 900, 0.3, 1); bolt.visible = true; fns.forEach((f) => f(at, power, d)); },
    onStrike(fn) { fns.push(fn); },
    free(seconds) { W.freed = true; env.to(FREED, seconds); for (const z of env.zones) if (z !== flash && z.at.y < 60) z.strength = 0.55; },
    update(dt) {
      // One soft swell and a slower fall, never a strobe: easy on the eyes on purpose.
      age += dt; const e = age < 0.05 ? age / 0.05 : Math.exp(-(age - 0.05) * 5.2) * (1 + 0.25 * Math.sin(age * 26) * Math.exp(-age * 7)); const f = age < 1.4 ? e * pow : 0; U.tfFlash.value = f; flash.strength = f * 0.62; bm.uniforms.uI.value = age < 0.9 ? Math.exp(-age * 5.5) : 0; if (age > 0.9) bolt.visible = false;
      if (!W.freed && (W.next.in -= dt) < 0) { W.strike(W.next.at); W.next.at = pickNext(); W.next.in = r.range(6, 13); }
    },
  };
  return W;
}
