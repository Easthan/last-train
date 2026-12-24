/** The moon, the fire that follows it, and the light the fire throws on everything. */
import { Color, Material, Vector2, Vector3, Vector4 } from 'three';
import { clamp, smooth } from '../../src/core';
import { MOORINGS, PIT, type MooringId } from './layout';

export const LOW = -60, RANGE = 50, REACH = 200, SLACK_LEVEL = -39;
/** GLSL twin of Tide.level(). mmTide: xz centre, y low, w range. mmMore: x reach, y pit filling 0..1, z slack 0..1, w overall fire 0..1 */
export const TIDE_GLSL = /* glsl */ `
#ifndef MM_TIDE
#define MM_TIDE
uniform vec4 mmTide, mmMore; uniform vec3 mmFire, mmMoon; uniform float mmTime;
float mmBulge(vec2 p){ vec2 d = p - mmTide.xz; return exp(-dot(d,d) / (mmMore.x*mmMore.x)); }
float mmLevel(vec2 p){
  float b = mmBulge(p), l = mix(mmTide.y + mmTide.w * b, ${SLACK_LEVEL.toFixed(1)}, mmMore.z);
  float r = distance(p, vec2(${PIT.x.toFixed(1)}, ${PIT.z.toFixed(1)}));
  if (r < ${PIT.r.toFixed(1)}) l = min(l, mix(-126.0, ${(PIT.top - 6).toFixed(1)} - (${PIT.r.toFixed(1)} - r) * 1.84, mmMore.y));
  return l;
}
float mmHeat(vec2 p){ return clamp(0.12 + 1.05 * mmBulge(p), 0.0, 1.0) * mmMore.w; }
/** Light from the fire below on a surface at world point w with world normal n. */
vec3 mmGlow(vec3 w, vec3 n){
  float lv = mmLevel(w.xz), up = max(w.y - lv, 0.0), ht = mmHeat(w.xz);
  float under = 0.30 + 0.70 * clamp(0.5 - 0.5 * n.y, 0.0, 1.0);
  float flick = 0.94 + 0.06 * sin(mmTime * 2.3 + w.x * 0.11 + w.z * 0.07);
  return mmFire * flick * ( under * (0.12 + ht) * (0.85 * exp(-up / 17.0) + 0.42 * exp(-up / 78.0)) + (0.35 + ht) * 1.1 * exp(-up / 1.5) );
}
#endif`;

export class Tide {
  /** Moon centre now. */
  readonly moon = new Vector3(); readonly target = new Vector3(); private from = new Vector3(); private t = 1; private dur = 1;
  at: MooringId = 'pourhouse'; from_: MooringId = 'pourhouse'; moving = false; slack = 0; slackGoal = 0; fill = 0;
  /** 0..1 how far the moon hides the sun from the listener's eye. Set by the sky. */
  eclipse = 0;
  private centre = new Vector2(); private vel = new Vector2(); private lift = 1;
  readonly onHaul: ((to: MooringId, from: MooringId) => void)[] = []; readonly onMoored: ((at: MooringId) => void)[] = []; readonly onSlack: ((on: boolean) => void)[] = [];
  readonly uniforms = { mmTide: { value: new Vector4(0, LOW, 0, RANGE) }, mmMore: { value: new Vector4(REACH, 0, 0, 1) }, mmFire: { value: new Color('#ff7a35').multiplyScalar(1.25) }, mmMoon: { value: this.moon }, mmTime: { value: 0 } };
  constructor() { this.set('pourhouse'); }
  /** Put the moon somewhere at once. */
  set(id: MooringId) { this.at = this.from_ = id; this.target.set(...MOORINGS[id].moon); this.moon.copy(this.target); this.centre.set(this.moon.x, this.moon.z); this.vel.set(0, 0); this.t = 1; this.moving = false; this.push(); }
  /** Drag the moon to a mooring. Takes 9 to 16 seconds. */
  haul(id: MooringId) { if (id === this.at || this.slackGoal) return false; this.from_ = this.at; this.at = id; this.from.copy(this.moon); this.target.set(...MOORINGS[id].moon); this.dur = 7 + this.from.distanceTo(this.target) / 45; this.t = 0; this.moving = true; this.onHaul.forEach((f) => f(id, this.from_)); return true; }
  /** Let the moon go (true), or bring it back (false). */
  release(on: boolean) { if ((this.slackGoal > 0) === on) return; this.slackGoal = on ? 1 : 0; this.onSlack.forEach((f) => f(on)); }
  update(dt: number, time: number) {
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.dur); const e = this.t * this.t * this.t * (this.t * (this.t * 6 - 15) + 10); this.moon.lerpVectors(this.from, this.target, e); this.moon.y += Math.sin(e * Math.PI) * 22; if (this.t >= 1) { this.moving = false; this.onMoored.forEach((f) => f(this.at)); } }
    else if (!this.slackGoal && this.slack <= 0) this.moon.copy(this.target);
    if (this.slack !== this.slackGoal) this.slack = this.slackGoal ? Math.min(1, this.slack + dt / 16) : Math.max(0, this.slack - dt / 12);
    if (this.slack > 0) { const e = this.slack * this.slack * (3 - 2 * this.slack); this.moon.copy(this.target); this.moon.y += e * 420; this.moon.x += e * 120; this.moon.z -= e * 160; }
    // the fire is heavy: it follows late, overshoots a little and settles
    const k = 0.9, c = 1.45; this.vel.x += ((this.moon.x - this.centre.x) * k - this.vel.x * c) * dt; this.vel.y += ((this.moon.z - this.centre.y) * k - this.vel.y * c) * dt; this.centre.addScaledVector(this.vel, dt);
    this.lift = 1 - 0.25 * clamp(this.vel.length() / 60); this.push(); this.uniforms.mmTime.value = time;
  }
  private push() { const u = this.uniforms; u.mmTide.value.set(this.centre.x, LOW, this.centre.y, RANGE * this.lift); const w = this.open(PIT.x, PIT.z); this.fill = smooth(-46, -26, w) * (1 - this.slack); u.mmMore.value.set(REACH, this.fill, smooth(0, 1, this.slack), 1 - 0.9 * smooth(0.2, 1, this.slack)); }
  bulge(x: number, z: number) { const dx = x - this.centre.x, dz = z - this.centre.y; return Math.exp(-(dx * dx + dz * dz) / (REACH * REACH)); }
  private open(x: number, z: number) { const s = smooth(0, 1, this.slack); return (LOW + RANGE * this.lift * this.bulge(x, z)) * (1 - s) + SLACK_LEVEL * s; }
  /** Height of the fire's surface at a point. */
  level(x: number, z: number) { const l = this.open(x, z), r = Math.hypot(x - PIT.x, z - PIT.z); if (r >= PIT.r) return l; return Math.min(l, -126 + (PIT.top - 6 - (PIT.r - r) * 1.84 + 126) * this.fill); }
  heat(x: number, z: number) { return clamp(0.12 + 1.05 * this.bulge(x, z)) * this.uniforms.mmMore.value.w; }
  /** Where the level would settle at a point if the moon were moored at `id`. */
  static settled(id: MooringId, x: number, z: number) { const m = MOORINGS[id].moon, dx = x - m[0], dz = z - m[2]; return LOW + RANGE * Math.exp(-(dx * dx + dz * dz) / (REACH * REACH)); }
  /** Make a built-in material (matte, painted, shiny) take light from the fire. Every solid thing here uses it. extra: GLSL run in the fragment with `mmW` (world point), `mmN` (world normal), `diffuseColor`, `totalEmissiveRadiance`. key must differ for each different `extra`. */
  lit<T extends Material>(m: T, extra = '', key = 'lit', uniforms: Record<string, { value: unknown }> = {}): T {
    const u = { ...this.uniforms, ...uniforms };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 mmW;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n mmW = (modelMatrix * q).xyz; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 mmW;\n' + TIDE_GLSL + Object.keys(uniforms).map((k) => { const v = uniforms[k].value as { isVector3?: boolean; isColor?: boolean; isVector4?: boolean; isVector2?: boolean; isTexture?: boolean }; return `\nuniform ${typeof v === 'number' ? 'float' : v.isTexture ? 'sampler2D' : v.isVector4 ? 'vec4' : v.isVector2 ? 'vec2' : 'vec3'} ${k};`; }).join(''))
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 mmN = normalize(transpose(mat3(viewMatrix)) * normal);\n${extra}\n totalEmissiveRadiance += diffuseColor.rgb * mmGlow(mmW, mmN); }`);
    };
    m.customProgramCacheKey = () => 'mm-' + key; return m;
  }
}
