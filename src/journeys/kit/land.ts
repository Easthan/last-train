import { BufferAttribute, BufferGeometry, Color, ColorRepresentation, Material, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { Space } from './space';
import type { SpaceCtx } from '../types';

export interface Ground { x: number; z: number; y: number; nx: number; ny: number; nz: number; /** metres from the track in plan, its height and s */ d: number; ty: number; s: number }

/**
 * Hilly ground around a path, in 320 m tiles that get coarser away from the track.
 * height() decides everything, so carve valleys, shelves and cuttings with d (distance to the
 * track) and ty (track height). Only for paths that do not cross above themselves.
 */
export async function terrain(sp: Space, ctx: SpaceCtx, o: {
  height(x: number, z: number, near: { d: number; y: number; s: number }): number;
  color(g: Ground): ColorRepresentation;
  mat?: Material; width?: number; cell?: number; reach?: number; hole?: (g: { x: number; z: number; d: number; s: number }) => boolean;
}) {
  const T = 320, W = o.width ?? 900, cell = (o.cell ?? 8) * (ctx.quality === 'low' ? 1.35 : 1), tiles = new Map<string, { d: number; s: number }>();
  const mat = o.mat ?? sp.sky.matte();
  const P = sp.track.points;
  for (let i = 0; i < P.length; i += 10) for (let a = -Math.ceil(W / T); a <= Math.ceil(W / T); a++) for (let b = -Math.ceil(W / T); b <= Math.ceil(W / T); b++) {
    const tx = Math.floor(P[i].x / T) + a, tz = Math.floor(P[i].z / T) + b, k = `${tx},${tz}`;
    const dx = Math.max(0, Math.abs((tx + 0.5) * T - P[i].x) - T / 2), dz = Math.max(0, Math.abs((tz + 0.5) * T - P[i].z) - T / 2), d = Math.hypot(dx, dz);
    if (d > W) continue;
    const e = tiles.get(k); if (!e || d < e.d) tiles.set(k, { d, s: (i / (P.length - 1)) * sp.length });
  }
  const c = new Color(), n = new Vector3();
  let count = 0;
  for (const [k, info] of tiles) {
    const [tx, tz] = k.split(',').map(Number), N = Math.max(5, Math.round(T / cell / (info.d < 60 ? 1 : info.d < 420 ? 2 : 4))), h = T / N, w = N + 3;
    const H = new Float32Array(w * w), D: { d: number; y: number; s: number }[] = [];
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = tx * T + (i - 1) * h, z = tz * T + (j - 1) * h, q = sp.track.near(x, z); D.push(q); H[j * w + i] = o.height(x, z, q); }
    const pos: number[] = [], nor: number[] = [], cols: number[] = [], idx: number[] = [], id = (i: number, j: number) => j * w + i;
    // The border ring hangs down as a skirt that hides cracks between levels of detail.
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const ci = Math.min(w - 2, Math.max(1, i)), cj = Math.min(w - 2, Math.max(1, j)), skirt = ci !== i || cj !== j, q = id(ci, cj);
      const x = tx * T + (ci - 1) * h, z = tz * T + (cj - 1) * h, y = H[q];
      n.set(H[id(ci - 1, cj)] - H[id(ci + 1, cj)], 2 * h, H[id(ci, cj - 1)] - H[id(ci, cj + 1)]).normalize();
      pos.push(x, skirt ? y - h * 1.6 : y, z); nor.push(n.x, n.y, n.z);
      c.set(o.color({ x, z, y, nx: n.x, ny: n.y, nz: n.z, d: D[q].d, ty: D[q].y, s: D[q].s })); cols.push(c.r, c.g, c.b);
      if (i < w - 1 && j < w - 1) {
        if (o.hole?.({ x: x + h / 2, z: z + h / 2, d: D[q].d, s: D[q].s })) continue;
        const a = id(i, j), b = id(i + 1, j), e = id(i, j + 1), f = id(i + 1, j + 1);
        if ((i + j) & 1) idx.push(a, e, b, b, e, f); else idx.push(a, e, f, a, f, b);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(cols), 3)); g.setIndex(idx);
    sp.add(new Mesh(g, mat), info.s, o.reach ?? 1600);
    if (++count % 3 === 0) await ctx.breathe();
  }
}

/** An endless sea at height y that mirrors the sky, glints under the sun, and shows a bright window from below. */
export function sea(sp: Space, o: { y?: number; deep?: string; shallow?: string; rough?: number; scale?: number; foam?: number; size?: number; clear?: number; under?: string } = {}): Mesh {
  const m: ShaderMaterial = sp.sky.shader({
    side: 2, transparent: o.clear !== undefined,
    head: 'uniform vec3 uDeep, uShallow, uUnder, uTrain; uniform float uRough, uScale, uFoam, uClear;',
    uniforms: { uDeep: { value: new Color(o.deep ?? '#0b3a4a') }, uShallow: { value: new Color(o.shallow ?? '#2f8f96') }, uUnder: { value: new Color(o.under ?? '#0d5a68') }, uTrain: { value: new Vector3(0, 1e5, 0) }, uRough: { value: o.rough ?? 0.5 }, uScale: { value: o.scale ?? 1 }, uFoam: { value: o.foam ?? 0 }, uClear: { value: o.clear ?? 1 } },
    vertex: '',
    fragment: `
      vec3 V = normalize(vKRay); float dist = length(vKRay); vec2 p = vW.xz * 0.22 * uScale; float t = kTime * 0.5;
      vec2 g = vec2(0.0); float a = 1.0, fr = 1.0;
      for (int i = 0; i < 3; i++) { float fade = exp(-dist * 0.0035 * fr); vec3 q = vec3(p * fr + vec2(t, -t * 0.7) * (0.4 + 0.3 * float(i)), t * 0.35 + float(i) * 9.0); float n0 = kn(q);
        g += vec2(kn(q + vec3(0.12, 0, 0)) - n0, kn(q + vec3(0, 0.12, 0)) - n0) * a * fade * 5.0; a *= 0.6; fr *= 2.3; }
      vec2 dT = vW.xz - uTrain.xz; float rT = length(dT); g += normalize(dT + 0.001) * sin(rT * 1.1 - kTime * 5.0) * exp(-rT * 0.05) * 0.5 * step(abs(uTrain.y - vW.y), 14.0);
      vec3 N = normalize(vec3(-g.x * uRough, 1.0, -g.y * uRough));
      if (V.y < 0.0) {
        vec3 R = reflect(V, N); R.y = abs(R.y); float F = 0.03 + 0.97 * pow(1.0 - max(dot(N, -V), 0.0), 5.0);
        vec3 body = mix(uShallow, uDeep, clamp(-V.y * 1.4, 0.0, 1.0)) * (0.35 + 0.65 * kHorizon);
        col.rgb = mix(body, kSky(R), F);
        col.rgb += kSunColor * pow(max(dot(R, kSunDir), 0.0), 420.0) * 4.0 + kSunColor * pow(max(dot(R, kSunDir), 0.0), 40.0) * 0.12;
        if (uFoam > 0.0) { float f = kfbm(vec3(vW.xz * 0.05, kTime * 0.05)); col.rgb = mix(col.rgb, kHorizon * 1.1, smoothstep(0.62 - uFoam * 0.2, 0.7, f + length(g) * 0.12) * uFoam); }
        col.a = mix(uClear, 1.0, F);
      } else {
        vec3 T = refract(V, -N, 1.33); float w = length(T) > 0.0 ? 1.0 : 0.0; float win = smoothstep(0.62, 0.72, V.y + (g.x + g.y) * 0.1);
        col.rgb = mix(uUnder * (0.7 + 0.5 * kn(vec3(p * 1.4, t))), kSky(normalize(vec3(V.x, V.y, V.z))) * 0.6 + uShallow * 0.9, win) + kGlow * pow(abs(g.x + g.y) * 0.8, 3.0) * 0.4;
        col.a = 1.0;
      }`,
  });
  const S = o.size ?? 9000, me = new Mesh(new PlaneGeometry(S, S, 1, 1).rotateX(-Math.PI / 2), m);
  me.position.y = o.y ?? 0; me.frustumCulled = false;
  sp.onTick((_, t) => { me.position.x = t.eye.x; me.position.z = t.eye.z; m.uniforms.uTrain.value.copy(t.pos); });
  return sp.add(me);
}
