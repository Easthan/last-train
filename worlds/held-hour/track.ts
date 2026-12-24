/** The line itself: blued rails on a brass viaduct that assembles ahead of the engine, and the gap the pendulum swings through. */
import { BoxGeometry, CylinderGeometry, Matrix4, Vector2, Vector3, type BufferGeometry } from 'three';
import { at, merge, paint, Rail, smooth, sweep, matte, shiny, type Physics } from '../../src/core';
import { InstancedMesh, Mesh, MeshLambertMaterial, MeshDepthMaterial, RGBADepthPacking, BufferAttribute, type Material } from 'three';
import { arrival, departure, GAP_HALF, GAP_S, ground, HALL } from './layout';
import type { HH } from './kit';
import { BRASS, brassMat, DARKBRASS, IVORY, ROSE } from './parts';

/** How far along each line the viaduct has been built. The hour of the arrival sets it. */
export const built = { arrival: { value: 1e5 }, departure: { value: 1e5 } };
function buildPatch<T extends Material>(m: T, u: { value: number }, depth = false): T {
  m.onBeforeCompile = (s) => { s.uniforms.uBuilt = u; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
    attribute vec4 aAt; uniform float uBuilt; void raise(inout vec3 p){ float k = 1. - smoothstep(-90., 0., uBuilt - aAt.w + fract(sin(aAt.w*7.31+aAt.y)*431.)*40.); vec3 q = p - aAt.xyz; float a = k*k*6., c = cos(a), n = sin(a); q.xz = mat2(c,n,-n,c)*q.xz; q.yz = mat2(c,-n,n,c)*q.yz; p = aAt.xyz + q*(1.-k*k) + vec3(sin(aAt.w)*22., 26.*sin(k*3.1416) - 30.*k, cos(aAt.w*1.7)*22.)*k; }`).replace('#include <begin_vertex>', '#include <begin_vertex>\n raise(transformed);'); };
  m.customProgramCacheKey = () => 'hh-raise' + depth; return m;
}
const block = (g: BufferGeometry, s: number) => { g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new Vector3()), n = g.getAttribute('position').count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([c.x, c.y, c.z, s], i * 4); g.setAttribute('aAt', new BufferAttribute(a, 4)); return g; };
const join = (l: BufferGeometry[]) => { const parts = l.map((g) => { const h = g.index ? g.toNonIndexed() : g; if (h !== g) g.dispose(); return h; }); let n = 0; for (const g of parts) n += g.getAttribute('position').count; const out = parts[0].clone(); for (const [k, z] of [['position', 3], ['normal', 3], ['color', 3], ['aAt', 4]] as const) { const a = new Float32Array(n * z); let o = 0; for (const g of parts) { a.set(g.getAttribute(k).array as Float32Array, o); o += g.getAttribute(k).count * z; } out.setAttribute(k, new BufferAttribute(a, z)); } parts.forEach((g) => g.dispose()); out.computeBoundingSphere(); out.boundingSphere!.radius += 60; return out; };

export async function buildLine(w: HH) {
  const { ctx } = w, railM = shiny('#4866b8', { metalness: 0.8, roughness: 0.3 }), sleeperM = matte('#6b4632'), bedM = matte('#b98a68');
  const R = (x: number) => [[-0.04, -0.13], [0.04, -0.13], [0.04, 0], [-0.04, 0]].map(([a, b]) => new Vector2(a + x, b)), B = [[-1.35, -0.2], [-2.1, -0.72], [2.1, -0.72], [1.35, -0.2]].map(([a, b]) => new Vector2(a, b)), box = new BoxGeometry(2.5, 0.12, 0.26); box.translate(0, -0.2, 0);
  const M = new Matrix4(), p = new Vector3();
  for (const [r, u, name] of [[arrival, built.arrival, 'a'], [departure, built.departure, 'd']] as [Rail, { value: number }, string][]) {
    const stone = buildPatch(new MeshLambertMaterial({ vertexColors: true, flatShading: true }), u), depth = buildPatch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), u, true);
    for (let s0 = 0; s0 < r.length; s0 += 120) {
      const s1 = Math.min(r.length, s0 + 120), cuts: [number, number][] = name === 'd' && s0 < GAP_S + GAP_HALF && s1 > GAP_S - GAP_HALF ? [[s0, GAP_S - GAP_HALF], [GAP_S + GAP_HALF, s1]] : [[s0, s1]]; const rails: BufferGeometry[] = [], beds: BufferGeometry[] = [];
      for (const [a, b] of cuts) if (b - a > 1) { const fr: Matrix4[] = []; const n = Math.ceil((b - a) / 5); for (let i = 0; i <= n; i++) fr.push(r.pose(a + ((b - a) * i) / n)); rails.push(sweep(R(-0.72), fr), sweep(R(0.72), fr)); beds.push(sweep(B, fr)); }
      if (rails.length) { const m = new Mesh(merge(rails), railM), b = new Mesh(merge(beds), bedM); m.receiveShadow = b.receiveShadow = true; ctx.add(m); ctx.add(b); }
      const at0: number[] = []; for (let s = s0 + 0.45; s < s1; s += 0.9) if (name === 'a' || Math.abs(s - GAP_S) > GAP_HALF) at0.push(s); const im = new InstancedMesh(box, sleeperM, at0.length); at0.forEach((s, i) => im.setMatrixAt(i, r.pose(s, M))); im.receiveShadow = true; im.computeBoundingSphere(); ctx.add(im);
      // Viaduct wherever the ground is well below: paired piers, a pointed arch between, a brass parapet.
      const parts: BufferGeometry[] = [], span = 20;
      for (let s = Math.ceil(s0 / span) * span; s < s1; s += span) {
        r.point(s, p); const g = ground(p.x, p.z), h = p.y - g; if (name === 'd' && (Math.abs(s - GAP_S) < GAP_HALF + 4 || p.z < HALL.z1 + 8)) continue; if (h < 3.5) continue;
        const F = r.pose(s, new Matrix4()), bowlSpan = name === 'd' && s > GAP_S - 170 && Math.hypot(p.x + 170, p.z + 360) < 178;
        const add = (geo: BufferGeometry, local = true, sk = s) => { if (local) geo.applyMatrix4(F); parts.push(block(geo, sk)); };
        // Deck and parapet for this span.
        const next = r.pose(s + span / 2, new Matrix4()), prev = r.pose(s - span / 2, new Matrix4()), mid = [prev, F, next];
        add(paint(sweep([[-2.5, -0.7], [-2.7, -1.7], [2.7, -1.7], [2.5, -0.7]].map(([a, b]) => new Vector2(a, b)), mid), IVORY), false);
        for (const x of [-2.55, 2.55]) add(paint(sweep([[x - 0.08, 0.34], [x - 0.08, 0.2], [x + 0.08, 0.2], [x + 0.08, 0.34]].map(([a, b]) => new Vector2(a, b)), mid), BRASS), false);
        if (bowlSpan) { // Slender blades instead of piers: the pendulum needs the room.
          const k = Math.min(1, Math.abs(s - GAP_S) / 170), dep = 2 + 26 * k * k; for (const x of [-2.2, 2.2]) add(paint(at(new BoxGeometry(0.5, dep, 1.4), x, -1.7 - dep / 2, 0), BRASS)); add(paint(at(new BoxGeometry(5.2, 0.7, span), 0, -1.7 - dep, 0, 0, 1, 0), DARKBRASS)); for (const x of [-2.2, 2.2]) add(paint(at(new BoxGeometry(0.35, 0.5, Math.hypot(span, dep)), x, -1.7 - dep / 2, 0, 0, 1, Math.atan2(dep, span) * (s < GAP_S ? 1 : -1)), DARKBRASS)); continue; }
        const lean = 0.035, H1 = h - 1.7, seg = Math.max(1, Math.round(H1 / 14));
        for (const x of [-1.9, 1.9]) for (let i = 0; i < seg; i++) { const y0 = -1.7 - (H1 * i) / seg, y1 = -1.7 - (H1 * (i + 1)) / seg - (i === seg - 1 ? 3 : 0), wd = 1.25 + ((i + 0.5) / seg) * H1 * 0.03; add(paint(at(new CylinderGeometry(wd * 0.62, wd * 0.72, y0 - y1 - 0.25, 6), x + Math.sign(x) * (H1 * (i + 0.5) / seg) * lean, (y0 + y1) / 2, 0), i % 2 ? '#d98f6c' : ROSE)); add(paint(at(new CylinderGeometry(wd * 0.95, wd * 0.95, 0.35, 6), x + Math.sign(x) * (H1 * i / seg) * lean, y0 - 0.1, 0), BRASS)); }
        for (let i = 1; i < seg; i++) add(paint(at(new BoxGeometry(4.6 + H1 * 0.07 * i / seg, 0.8, 0.9), 0, -1.7 - (H1 * i) / seg, 0), IVORY));
        if (h > 7) for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const a0 = (i / 4) * 1.35, a1 = ((i + 1) / 4) * 1.35, rad = Math.min(9.6, h * 0.8), z0 = d * (10 - Math.cos(a0) * 9.3 - 0), y0 = -1.9 - rad * (1 - Math.sin(a0) / 0.976), z1 = d * (10 - Math.cos(a1) * 9.3), y1 = -1.9 - rad * (1 - Math.sin(a1) / 0.976), len = Math.hypot(z1 - z0, y1 - y0); add(paint(at(new BoxGeometry(3.4, 0.8, len * 1.08), 0, (y0 + y1) / 2, (z0 + z1) / 2, 0, 1, -Math.atan2(y1 - y0, z1 - z0)), i % 2 ? IVORY : '#e2a883')); }
      }
      if (parts.length) { const m = new Mesh(join(parts), stone); m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; ctx.add(m); }
      await ctx.breathe();
    }
  }
  void brassMat; void smooth; void (null as unknown as Physics);
}
