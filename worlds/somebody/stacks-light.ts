/** Lamplight without lamps: the few nearest lamps warm our own painted surfaces in the shader. Also steam, embers, walkways and solid stand-ins, shared by the Stacks and the Pit. */
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshBasicMaterial, NormalBlending, Quaternion, ShaderMaterial, Vector3, Vector4, type ColorRepresentation, type Material } from 'three';
import { clamp, styleUniforms, type Rng, type WorldContext } from '../../src/core';
import { beamGeo, bone } from './kit';
import type { P3 } from './layout';

const N = 6;
export class Lamps {
  readonly spots: Vector4[] = []; readonly uL = { value: Array.from({ length: N }, () => new Vector4(0, -999, 0, 1)) }; readonly uC = { value: new Color('#ff9f52').multiplyScalar(2.6) }; private best: number[] = new Array(N).fill(0); private bd: number[] = new Array(N).fill(1e9); private t = 0; private kd = new Vector3();
  /** Reach in metres. */
  add(x: number, y: number, z: number, reach = 9) { this.spots.push(new Vector4(x, y, z, reach)); }
  patch<T extends Material>(m: T): T {
    const uL = this.uL, uC = this.uC; m.onBeforeCompile = (s) => {
      s.uniforms.uL = uL; s.uniforms.uLC = uC; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uL[6]; uniform vec3 uLC;`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #ifdef USE_FOG
      { vec3 wp = cameraPosition + vLtRel, wn = normalize(transpose(mat3(viewMatrix)) * normal); float g = 0.0;
        for (int i = 0; i < 6; i++) { vec3 d = uL[i].xyz - wp; float l = length(d), a = clamp(1.0 - l / uL[i].w, 0.0, 1.0); g += a * a * (0.32 + 0.68 * clamp(dot(wn, d / max(l, 0.01)) * 0.8 + 0.2, 0.0, 1.0)); }
        reflectedLight.directDiffuse += diffuseColor.rgb * uLC * g / (1.0 + 0.75 * g); }
      #endif`);
    }; return m;
  }
  update(dt: number, p: Vector3) {
    if ((this.t -= dt) > 0) return; this.t = 0.25; const { best, bd, spots } = this; bd.fill(1e9); best.fill(-1);
    for (let i = 0; i < spots.length; i++) { const s = spots[i], d = Math.max(0, this.kd.set(s.x, s.y, s.z).distanceTo(p) - s.w); if (d >= bd[N - 1]) continue; let k = N - 1; while (k > 0 && bd[k - 1] > d) { bd[k] = bd[k - 1]; best[k] = best[k - 1]; k--; } bd[k] = d; best[k] = i; }
    for (let i = 0; i < N; i++) if (best[i] >= 0) this.uL.value[i].copy(spots[best[i]]);
  }
}
export interface PuffOpts { size?: [number, number]; rise?: number; life?: number; color?: ColorRepresentation; strength?: number; opacity?: number; drift?: number; add?: boolean; spread?: number; hard?: number }
/** Soft billboards that rise and fade: steam, smoke, embers, dust. One draw call, moved in the shader. */
export function puffs(from: P3[], each: number, o: PuffOpts, r: Rng): Mesh {
  const g = new InstancedBufferGeometry(), n = from.length * each, a = new Float32Array(n * 3), b = new Float32Array(n * 3), sp = o.spread ?? 0.1; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < n; i++) { const p = from[i % from.length]; a.set([p[0] + r.range(-sp, sp), p[1], p[2] + r.range(-sp, sp)], i * 3); b.set([r(), r(), r()], i * 3); } g.setAttribute('org', new InstancedBufferAttribute(a, 3)); g.setAttribute('rnd', new InstancedBufferAttribute(b, 3)); g.instanceCount = n;
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: o.add ? AdditiveBlending : NormalBlending,
    uniforms: { uS: { value: o.size ?? [0.1, 0.5] }, uM: { value: [o.rise ?? 1.5, o.life ?? 4, o.drift ?? 0.3, o.hard ?? 0] }, uC: { value: new Color(o.color ?? '#fff3e2').multiplyScalar(o.strength ?? 1) }, uO: { value: o.opacity ?? 0.25 }, ltTime: styleUniforms.ltTime },
    vertexShader: `attribute vec3 org, rnd; uniform vec2 uS; uniform vec4 uM; uniform float ltTime; varying vec2 vP; varying float vA;
      void main(){ float k = fract(ltTime / uM.y * (.7 + .6 * rnd.x) + rnd.y); vec3 p = org; p.y += k * uM.x * (.6 + .8 * rnd.z); float w = k * 6. + rnd.x * 40.; p.x += (sin(w) + k * 1.6) * uM.z * k; p.z += cos(w * 1.3) * uM.z * k;
      vec4 v = viewMatrix * vec4(p, 1.); float s = mix(uS.x, uS.y, k) * (.6 + .8 * rnd.z); v.xy += position.xy * s; vP = position.xy; vA = smoothstep(0., .12, k) * (1. - smoothstep(.45, 1., k)); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 uC; uniform float uO; uniform vec4 uM; varying vec2 vP; varying float vA; void main(){ float d = length(vP); float a = mix(pow(max(0., 1. - d), 1.6), 1. - smoothstep(.5, 1., d), uM.w); gl_FragColor = vec4(uC, a * vA * uO); }` });
  const me = new Mesh(g as BufferGeometry, m); me.frustumCulled = false; me.userData.noCollide = true; me.renderOrder = 5; return me;
}
const unit = new BoxGeometry(1, 1, 1), M = new Matrix4(), Q = new Quaternion(), UP = new Vector3(0, 1, 0);
/** Solid, unseen: a plain box standing in for something detailed. Centre of its base at (x, y, z). */
export function block(ctx: WorldContext, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, tag = 'metal') { ctx.physics.addGeometry(unit, M.compose(new Vector3(x, y + h / 2, z), Q.setFromAxisAngle(UP, ry), new Vector3(w, h, d)), { tag }); }
export interface DeckOpts { rail?: 0 | 1 | 2 | 3; plank?: readonly ColorRepresentation[]; railColor?: ColorRepresentation; under?: boolean; tag?: string; frame?: ColorRepresentation; h?: number; every?: number }
/** A walkway from a to b (points on its surface): planks, stringers, posts and handrails, all solid. rail: bit 1 the right hand, bit 2 the left, walking from a to b. */
export function deck(ctx: WorldContext, out: BufferGeometry[], a: P3, b: P3, w: number, r: Rng, o: DeckOpts = {}) {
  const A = new Vector3(...a), B = new Vector3(...b), l = A.distanceTo(B), m = bone(A, B, UP), cols = o.plank ?? ['#c9a98f', '#d8bfa4', '#b8968a', '#93c9b2'], rail = o.rail ?? 3, H = o.h ?? 1.05, rc = o.railColor ?? '#434a68', fr = o.frame ?? '#7b7488', p = (x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(m);
  const n = Math.max(1, Math.round(l / (ctx.quality === 'high' ? 0.62 : 1.15))); for (let i = 0; i < n; i++) { const z0 = (i / n) * l + 0.02, z1 = ((i + 1) / n) * l - 0.02, e = r.range(-0.08, 0.1), y = -0.05 - r() * 0.03; out.push(beamGeo(p(-w / 2 - e, y, (z0 + z1) / 2), p(w / 2 + e, y, (z0 + z1) / 2), z1 - z0, r.pick(cols), 0.1)); }
  if (o.under !== false) for (const s of [-1, 1]) out.push(beamGeo(p(s * w * 0.4, -0.28, 0), p(s * w * 0.4, -0.28, l), 0.18, fr, 0.32));
  const step = o.every ?? 2.4, k = Math.max(1, Math.round(l / step)); [-1, 1].forEach((s, i) => { if (!(rail & (1 << i))) return; const x = s * (w / 2 + 0.03); for (let j = 0; j <= k; j++) out.push(beamGeo(p(x, -0.25, (j / k) * l), p(x, H, (j / k) * l), 0.09, rc)); out.push(beamGeo(p(x, H, 0), p(x, H, l), 0.12, rc), beamGeo(p(x, H * 0.52, 0), p(x, H * 0.52, l), 0.06, rc)); ctx.physics.addGeometry(unit, M.copy(m).multiply(new Matrix4().compose(new Vector3(x, H / 2, l / 2), new Quaternion(), new Vector3(0.12, H, l))), { tag: 'metal' }); });
  ctx.physics.addGeometry(unit, M.copy(m).multiply(new Matrix4().compose(new Vector3(0, -0.15, l / 2), new Quaternion(), new Vector3(w, 0.3, l + 0.1))), { tag: o.tag ?? 'wood' });
}
/** Distance from a point to a polyline on the ground. */
export function off(pts: readonly (readonly [number, number])[], x: number, z: number) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return d; }
/** Points every `every` metres along a polyline, with the direction there. */
export function along(pts: readonly (readonly [number, number])[], every: number, fn: (x: number, z: number, dx: number, dz: number, i: number) => void) { let left = every / 2, n = 0; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; while (left < l) { fn(ax + ux * left, az + uz * left, ux, uz, n++); left += every; } left -= l; } }
/** A handrail on its own. */
export function rail(ctx: WorldContext, out: BufferGeometry[], a: P3, b: P3, col: ColorRepresentation, H = 1.05) { const A = new Vector3(...a), B = new Vector3(...b), l = A.distanceTo(B), m = bone(A, B, UP), k = Math.max(1, Math.round(l / 2.2)), p = (y: number, z: number) => new Vector3(0, y, z).applyMatrix4(m); for (let j = 0; j <= k; j++) out.push(beamGeo(p(-0.1, (j / k) * l), p(H, (j / k) * l), 0.09, col)); out.push(beamGeo(p(H, 0), p(H, l), 0.12, col), beamGeo(p(H * 0.5, 0), p(H * 0.5, l), 0.06, col)); ctx.physics.addGeometry(unit, M.copy(m).multiply(new Matrix4().compose(new Vector3(0, H / 2, l / 2), new Quaternion(), new Vector3(0.12, H, l))), { tag: 'metal' }); }
/** Light that adds to what is behind it and fades, not greys, with distance. (Basic materials ignore `defines` in the constructor.) */
export function rays(color: ColorRepresentation, opacity: number) { const m = new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false }); (m as unknown as { defines: object }).defines = { LT_ADDITIVE: '' }; return m; }
