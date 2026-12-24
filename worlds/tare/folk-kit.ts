/** Shader pieces shared by everything that moves in Tare by itself. All motion hangs on the world's own clock (ltTime). */
import { BufferAttribute, BufferGeometry, DoubleSide, FrontSide, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, type Material } from 'three';
import { merge, mergeGeometries } from '../../src/core';
import { hour, type HourOpts } from './shared';

type Shader = { vertexShader: string; fragmentShader: string; uniforms: Record<string, { value: unknown }> };
/** An hour() material with more of our own shader laid over it. */
export function lively(key: string, o: HourOpts & { double?: boolean }, vHead: string, vBody: string, uniforms: Record<string, { value: unknown }> = {}, fBody = ''): MeshLambertMaterial {
  const m = hour(new MeshLambertMaterial({ vertexColors: true, side: o.double ? DoubleSide : FrontSide }), o), first = (m as unknown as { _ltFn: (s: Shader, r: unknown) => void })._ltFn;
  m.onBeforeCompile = (s, r) => {
    first(s as unknown as Shader, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying float vGlowF;\n${vHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vGlowF = 0.;\n${vBody}`);
    // hour() has already added its begin_vertex block after ours is spliced in, so vTL is still the rest pose: the paint does not crawl.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlowF;').replace('#include <opaque_fragment>', `outgoingLight += vColor.rgb * vGlowF * mix(.7, 2.6, tDusk);\n${fBody}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'tare-life-' + key; return m;
}
/** Merge painted parts and stamp them with a vec2: what the vertex shader should do with them. */
export function stamped(groups: { g: BufferGeometry[]; a: number; b?: number; f?: (y: number) => number }[]): BufferGeometry {
  const list = groups.filter((x) => x.g.length).map(({ g, a, b = 0, f }) => { const m = merge(g), h = m.index ? m.toNonIndexed() : m, P = h.getAttribute('position'), d = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { d[i * 2] = f ? f(P.getY(i)) : a; d[i * 2 + 1] = b; } h.setAttribute('aPart', new BufferAttribute(d, 2)); return h; });
  const r = mergeGeometries(list)!; list.forEach((g) => g.dispose()); r.computeBoundingSphere(); return r;
}
export function attr(m: InstancedMesh, name: string, size: number, fill?: (i: number, out: number[]) => void): InstancedBufferAttribute {
  const n = m.instanceMatrix.count, d = new Float32Array(n * size); if (fill) for (let i = 0; i < n; i++) { const o: number[] = []; fill(i, o); d.set(o, i * size); } const a = new InstancedBufferAttribute(d, size); m.geometry.setAttribute(name, a); return a;
}
export const quiet = <T extends { userData: Record<string, unknown>; castShadow: boolean; receiveShadow: boolean; frustumCulled: boolean }>(m: T, shadow = false): T => { m.userData.noCollide = true; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; return m; };
export type { Material };
