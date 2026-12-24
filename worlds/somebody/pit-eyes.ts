/** Glass eyes: one shader for all of them. The failures have the wrong pupils. */
import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { damp, type Rng, type WorldContext } from '../../src/core';
import type { P3 } from './layout';

export function eyeMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.12, metalness: 0.02, envMapIntensity: 1.5 }); m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aE; varying vec3 vL; varying vec2 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vE = aE;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec2 vE; float eh(float x){ return fract(sin(x * 91.7) * 4731.3); } float ev(float x){ float i = floor(x), f = x - i; return mix(eh(i), eh(i + 1.), f * f * (3. - 2. * f)); }').replace('#include <color_fragment>', `
      vec3 l = normalize(vL); float a = acos(clamp(l.z, -1., 1.)), th = atan(l.y, l.x), R = vE.y, k = vE.x; vec2 q = l.xy / R; float u = a / R, pu = u - .42;
      if (k > .5 && k < 1.5) pu = length(q * vec2(3.4, 1.05)) - .8; else if (k > 1.5 && k < 2.5) pu = u - .4 * (1. + .42 * cos(th * 5. + 1.57)); else if (k > 2.5 && k < 3.5) pu = max(abs(q.x), abs(q.y)) - .36;
      else if (k > 3.5 && k < 4.5) { vec2 p = q * 2.4 + vec2(0., .1); float d = dot(p, p) - 1.; pu = (d * d * d - p.x * p.x * p.y * p.y * p.y) * .3; } else if (k > 4.5 && k < 5.5) pu = .55 - abs(fract(u * 2.4 - th / 6.2832) - .5) * 2.; else if (k > 5.5 && k < 6.5) pu = min(length(q - vec2(.33, 0.)), length(q + vec2(.33, 0.))) - .24;
      float s1 = ev(th * 9. + 40.), s2 = ev(th * 34. + 200.), ray = .72 + .34 * s1 * smoothstep(.2, .9, u) + .22 * s2, w = fwidth(u) + .004;
      vec3 ir = vColor.rgb * ray * mix(1.25, .75, smoothstep(.4, 1., u)); vec2 fc = vec2(th * 7.16, u * 5.5 + ev(th * 7. + 9.)), fg = fract(fc) - .5; float fh = eh(floor(fc.x) * 3.1 + floor(fc.y) * 13.7); float fl = step(.5, fh) * smoothstep(.42, .16, length(fg * vec2(1.7, .95) + (fh - .75) * .5)) * smoothstep(.45, .55, u) * smoothstep(.95, .8, u); ir = mix(ir, vec3(1.35, .82, .2), fl * .85); ir = mix(ir, vColor.rgb * .22, smoothstep(.84, 1., u));
      vec3 wh = mix(vec3(.93, .88, .82), vec3(.88, .66, .62), smoothstep(1.2, 3.4, a) * .8); wh *= .93 + .07 * eh(floor(th * 22.)); vec3 c = mix(ir, wh, smoothstep(1. - w, 1. + w, u)); c = mix(vec3(.012, .012, .03), c, max(smoothstep(-w, w, pu), step(1., u)));
      vec2 hi = l.xy - vec2(-.16, .2) * (R / .5); c += 1.4 * (1. - smoothstep(.05, .075, length(hi) * .5 / R)) * step(0., l.z); diffuseColor.rgb = c;`); }; m.customProgramCacheKey = () => 'pit-eye'; return m;
}
export interface Eye { p: P3; r: number; kind: number; iris: string; /** Follows whoever is there. */ watch: boolean; dir: Vector3; flat?: number; R?: number }
const Zf = new Vector3(0, 0, 1);
export function eyes(list: Eye[], mat: MeshStandardMaterial, seg: [number, number] = [22, 14]): InstancedMesh {
  const g = new SphereGeometry(1, seg[0], seg[1]); g.rotateX(Math.PI / 2); g.deleteAttribute('uv'); const e = new Float32Array(list.length * 2); list.forEach((x, i) => e.set([x.kind, x.R ?? 0.5], i * 2)); g.setAttribute('aE', new InstancedBufferAttribute(e, 2));
  const im = new InstancedMesh(g, mat, list.length), M = new Matrix4(), Q = new Quaternion(), c = new Color(); list.forEach((x, i) => { im.setMatrixAt(i, M.compose(new Vector3(...x.p), Q.setFromUnitVectors(Zf, x.dir), new Vector3(x.r, x.r, x.r * (x.flat ?? 1)))); im.setColorAt(i, c.set(x.iris)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); return im;
}
export const IRIS = ['#5aa58c', '#4f86b8', '#c77a4a', '#9a6bb0', '#c4604f', '#7f9a4a', '#d29a3a'];
export const randomEye = (p: P3, r: number, g: Rng, watch = 0.4): Eye => ({ p, r, kind: g.pick([0, 0, 1, 2, 3, 4, 5, 6]), iris: g.pick(IRIS), watch: g() < watch, dir: new Vector3(g.range(-1, 1), g.range(-0.5, 0.9), g.range(-1, 1)).normalize(), R: g.range(0.34, 0.75) });
/** Turns the watchers towards the player; once Somebody can see, towards Somebody. */
export class Gaze {
  private d: Vector3[]; private M = new Matrix4(); private Q = new Quaternion(); private S = new Vector3(); private V = new Vector3(); private blink: number[];
  constructor(private im: InstancedMesh, private list: Eye[], private ctx: WorldContext) { this.d = list.map((x) => x.dir.clone()); this.blink = list.map((_x, i) => (i * 37) % 11); }
  update(dt: number, t: number, p: Vector3, all: Vector3 | null) { void this.ctx; const { im, list, d, M, Q, S, V } = this; for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.watch && !all) continue; V.set(...e.p); const far = V.distanceTo(p); if (all && !(i % 4 === 0 && far < 26)) V.subVectors(all, V).normalize(); else if (far < 48) { V.subVectors(p, V); V.y += 1.4; V.normalize(); if (Math.sin(t * 0.5 + this.blink[i]) > 0.93) V.copy(e.dir); } else V.copy(e.dir); const k = damp(0, 1, all ? 0.5 + (i % 5) * 0.15 : 2 + (i % 4), dt); d[i].lerp(V, k).normalize(); im.setMatrixAt(i, M.compose(V.set(...e.p), Q.setFromUnitVectors(Zf, d[i]), S.set(e.r, e.r, e.r * (e.flat ?? 1)))); } im.instanceMatrix.needsUpdate = true; }
}
