/** Five curtains of aurora, one for each verse set free; and the winter sky, which can be ended. */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';
import type { EnvPreset, WorldContext } from '../../src/core';
import { BELL, EAR, LAKE, PIT } from './layout';
import type { Score, VerseId } from './score';
import { VERSES } from './score';

export const NIGHT: Partial<EnvPreset> = { zenith: '#0b1230', horizon: '#43618f', ground: '#33456a', sunAzimuth: 62, sunElevation: 27, sunColor: '#c4d4f4', sunIntensity: 2.1, sunSize: 1.3, sunGlow: 0.16, ambient: 1.3, skyLight: '#7f97c8', groundLight: '#4c5a86', fog: 0.00075, fogFalloff: 0.012, fogBase: 0, fogMax: 0.96, clouds: 0, stars: 1.1, aurora: 0.22, auroraColor: '#3fdcb8', rain: 0, snow: 0.16, windX: 1.4, windZ: 0.6, rim: 0.7, exposure: 1.2, contrast: 1.03, saturation: 0.84, tint: '#fbf8ff', shadowTint: '#7078a0', bloom: 0.75, vignette: 0.42 };
export const DAWN: Partial<EnvPreset> = { zenith: '#2c4a9c', horizon: '#ffab7a', ground: '#8a7aa8', sunAzimuth: 180, sunElevation: 5.5, sunColor: '#ffb070', sunIntensity: 4.2, sunSize: 3.4, sunGlow: 0.6, ambient: 1.25, skyLight: '#8fa0e8', groundLight: '#c08a90', fog: 0.0009, fogFalloff: 0.012, clouds: 0.28, cloudColor: '#ffc9a0', cloudShade: '#8a7cc0', stars: 0.16, aurora: 0.12, auroraColor: '#ffb8c8', snow: 0.1, exposure: 1.06, contrast: 1.04, saturation: 1.02, tint: '#fff4ea', shadowTint: '#6a5aa8', bloom: 0.7, rim: 0.8, vignette: 0.32 };
const HUES: Record<VerseId, string> = { hall: '#ff9a6a', shout: '#3df0c8', pit: '#9a6cff', organ: '#4fb0ff', ear: '#a2ff7c' };

function curtain(i: number): BufferGeometry {
  const n = 90, P: number[] = [], U: number[] = [], I: number[] = [], a = i * 1.17 + 0.3, base = 330 + (i % 3) * 90, dx = Math.cos(a), dz = Math.sin(a); for (let j = 0; j <= n; j++) { const u = j / n, s = (u - 0.5) * 3000, w = 150 * Math.sin(u * 7 + i) + 70 * Math.sin(u * 17 + i * 2.3) + 30 * Math.sin(u * 41 + i), off = (i - 2) * 210 + w, x = dx * s - dz * off, z = dz * s + dx * off, y = base + 40 * Math.sin(u * 5 + i); for (const h of [0, 1]) { P.push(x + h * 60 * dz, y + h * (300 + 60 * Math.sin(u * 9 + i)), z - 100 - h * 60 * dx); U.push(u * 30, h); } if (j < n) { const q = j * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2)); g.setIndex(I); return g;
}
export class Sky {
  private mats: ShaderMaterial[] = []; private ember: ShaderMaterial; private on = VERSES.map(() => 0); dawn = 0;
  constructor(private ctx: WorldContext, private score: Score) {
    VERSES.forEach((v, i) => { const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { c: { value: new Color(HUES[v]) }, t: { value: 0 }, k: { value: 0 }, s: { value: 0 } },
      vertexShader: 'varying vec2 u; varying float d; uniform float t; void main(){ u = uv; vec3 p = position; p.x += sin(uv.x*.9 + t*.11)*34.; p.z += cos(uv.x*.7 - t*.09)*34.; vec4 m = modelViewMatrix*vec4(p,1.); d = -m.z; gl_Position = projectionMatrix*m; }',
      fragmentShader: `varying vec2 u; varying float d; uniform vec3 c; uniform float t,k,s; float h(float x){ return fract(sin(x*127.1)*43758.5); } float n(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); }
      void main(){ float r = n(u.x*9.+t*.5)*.5 + n(u.x*31.-t*.8)*.3 + n(u.x*3.+t*.13)*.6; float foot = smoothstep(0.,.05,u.y), top = pow(1.-u.y, 1.5+r*2.); float sweep = exp(-pow(fract(u.x/30.-t*.05)*6.-2.,2.)); float e = smoothstep(0.,3.,u.x)*smoothstep(30.,27.,u.x);
      vec3 col = mix(c, vec3(.75,.35,.95), smoothstep(.35,1.,u.y)*.6) ; gl_FragColor = vec4(col * foot * top * r * e * k * (.42 + s*.7*sweep + s*.25), 1.); }` });
      this.mats.push(m); const mesh = new Mesh(curtain(i), m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; mesh.name = 'curtain'; ctx.add(mesh); });
    // The sun has been just under the southern edge of the world for a very long time.
    const band = new CylinderGeometry(6000, 6000, 6400, 48, 1, true, 0, Math.PI); band.rotateY(-Math.PI / 2); this.ember = new ShaderMaterial({ transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ p = position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = q; gl_Position.z = q.w * .99999; }', fragmentShader: 'varying vec3 p; uniform float k; void main(){ float h = p.y / 3200., a = pow(max(normalize(p.xz).y, 0.), 2.4); float g = exp(-max(h, 0.) * 5.) * smoothstep(-.16, .05, h); vec3 c = mix(vec3(.16,.10,.42), vec3(1.05,.36,.20), exp(-max(h, 0.) * 7.)); gl_FragColor = vec4(c * g * a * k * .5, 1.); }' }); const em = new Mesh(band, this.ember); em.frustumCulled = false; em.renderOrder = 4; ctx.add(em);
    ctx.env.set(NIGHT);
    const Z = (x: number, y: number, z: number, r: number, f: number, p: Partial<EnvPreset>) => this.zones.push(ctx.env.zone([x, y, z], r, f, p));
    Z(-80, 18, 40, 170, 110, { groundLight: '#6a4a5a', skyLight: '#6a80c8', snow: 0.34, fog: 0.0014 }); Z(0, 90, 440, 330, 190, { horizon: '#1f6a8c', skyLight: '#4aa4c8', zenith: '#061630', auroraColor: '#3df0c8', aurora: 0.45 }); Z(PIT.x, PIT.rim - 62, PIT.z, 150, 90, { horizon: '#5a3a78', zenith: '#120a30', groundLight: '#a0486a', skyLight: '#7a62c0', fog: 0.0042, fogBase: PIT.rim - PIT.depth, fogFalloff: 0.03, snow: 0, sunIntensity: 0.8 }); Z(LAKE.x, 0, LAKE.z, 240, 110, { stars: 1.7, aurora: 0.85, auroraColor: '#4fc0ff', horizon: '#1d3f86', snow: 0.02, fog: 0.0005 }); Z(BELL.x, BELL.top + 10, BELL.z, 190, 110, { horizon: '#4a3f92', zenith: '#0a0726', skyLight: '#7f7ce0', snow: 0.6, windX: 6, windZ: 2, auroraColor: '#a88cff', aurora: 0.4 }); Z(EAR.x, EAR.top + 8, EAR.z, 130, 80, { horizon: '#2b5a5e', skyLight: '#6fa8a4', auroraColor: '#a2ff7c', aurora: 0.35, fog: 0.0011 });
  }
  private zones: { strength?: number }[] = [];
  setDawn(on: boolean, seconds: number) { this.goal = on ? 1 : 0; this.rate = 1 / Math.max(0.01, seconds); if (seconds < 0.1) { this.dawn = this.goal; this.ctx.env.set(on ? DAWN : NIGHT); } else this.ctx.env.to(on ? DAWN : NIGHT, seconds); }
  private goal = 0; private rate = 1;
  update(dt: number, t: number) { this.dawn += Math.max(-dt * this.rate, Math.min(dt * this.rate, this.goal - this.dawn)); this.ember.uniforms.k.value = 1 - this.dawn; for (const z of this.zones) z.strength = 1 - this.dawn * 0.82; VERSES.forEach((v, i) => { const want = this.score.have.has(v) ? 1 : 0; this.on[i] += (want - this.on[i]) * Math.min(1, dt * 0.35); const m = this.mats[i], k = this.on[i] * (1 - this.dawn * 0.72); m.uniforms.t.value = t; m.uniforms.k.value = k; m.uniforms.s.value = this.score.now === v ? this.score.level : 0; const mesh = this.meshes[i]; mesh.visible = k > 0.01; }); }
  private get meshes() { return (this._m ??= this.ctx.scene.children.filter((c) => c.name === 'curtain') as Mesh[]); } private _m?: Mesh[];
}
void Vector3;
