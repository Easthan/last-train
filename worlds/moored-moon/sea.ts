/** The sea of fire: one sheet that stands up in a hill under the moon, crusts over where the moon is not, and pours down the Gullet. */
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import type { WorldContext } from '../../src/core';
import { C, PIT } from './layout';
import { TIDE_GLSL, type Tide } from './tide';

const NOISE = /* glsl */ `
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))); return fract(sin(p) * 43758.5453); }
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return s; }
/** Plates: x distance to the nearest crack, y plate id. */
vec2 plates(vec2 p){ vec2 n = floor(p), f = fract(p), mr; float md = 8., id = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i,j), o = h2(n+g), r = g + .5 + .42 * sin(6.283 * o) - f; float d = dot(r,r); if (d < md) { md = d; mr = r; id = o.x; } }
  float e = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i,j), o = h2(n+g), r = g + .5 + .42 * sin(6.283 * o) - f; vec2 q = r - mr; if (dot(q,q) > .0001) e = min(e, dot(.5*(mr+r), normalize(q))); } return vec2(e, id); }`;

export function buildSea(ctx: WorldContext, tide: Tide): Mesh {
  // Rings: fine near the middle of the caldera and the pit, so the hill and the funnel are round.
  const N = ctx.quality === 'high' ? 200 : 120, S = 780, P = new Float32Array((N + 1) * (N + 1) * 3), I: number[] = [];
  for (let j = 0, v = 0; j <= N; j++) for (let i = 0; i <= N; i++, v++) { P[v * 3] = C.x - 20 - S / 2 + (i / N) * S; P[v * 3 + 2] = C.z - S / 2 + (j / N) * S; if (i < N && j < N) { const a = v, b = v + 1, c = v + N + 1, d = c + 1; I.push(a, c, b, b, c, d); } }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(P, 3)); geo.setIndex(I);
  const mat = new ShaderMaterial({
    fog: true, uniforms: { ...UniformsUtils.merge([UniformsLib.fog]) },
    vertexShader: /* glsl */ `${TIDE_GLSL}
    varying vec3 vW; varying float vB;
    #include <fog_pars_vertex>
    void main(){ vec3 p = position; float r = distance(p.xz, vec2(${PIT.x.toFixed(1)}, ${PIT.z.toFixed(1)})); vB = mmBulge(p.xz); p.y = mmLevel(p.xz);
      float w = (1.0 - mmMore.z) * smoothstep(60.0, 100.0, r); p.y += w * (0.25 + vB) * (0.5 * sin(p.x * 0.09 + mmTime * 0.7) + 0.45 * sin(p.z * 0.11 - mmTime * 0.55 + p.x * 0.03));
      vW = p; vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader: /* glsl */ `${TIDE_GLSL}
    #include <fog_pars_fragment>
    varying vec3 vW; varying float vB;
    ${NOISE}
    void main(){
      vec2 p = vW.xz; float slack = mmMore.z, heat = clamp(mmHeat(p), 0.0, 1.0);
      vec2 pc = vec2(${PIT.x.toFixed(1)}, ${PIT.z.toFixed(1)}), rp = p - pc; float r = length(rp), sw = smoothstep(150.0, 70.0, r) * mmMore.y;
      // the whole skin creeps towards the moon; inside the pit it turns
      vec2 dir = normalize(mmTide.xz - p + 0.01); float t = mmTime * (0.25 + 0.9 * vB) * (1.0 - slack);
      vec2 q = p - dir * 0.0; float ang = sw * (mmTime * 0.35 + 26.0 / max(r * 0.12, 2.0)); q = mix(q, pc + mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * rp, step(0.001, sw));
      vec2 warp = vec2(fb(q * 0.022 + t * 0.03), fb(q * 0.022 + 7.3 - t * 0.026)); vec2 u = q * 0.075 + warp * 2.6 + dir * 0.0;
      vec2 pl = plates(u + vec2(sin(t * 0.05), cos(t * 0.041)) * 0.6);
      float n = fb(q * 0.05 + warp * 1.7 + t * 0.02), fine = fb(q * 0.5 + warp * 6.0);
      float cover = clamp(1.2 - heat * 0.98 + (pl.y - 0.5) * 0.55 + (n - 0.5) * 0.9, 0.0, 1.0);      // 1 all crust, 0 open fire
      float width = mix(0.46, 0.022, smoothstep(0.1, 0.95, cover)); float crack = smoothstep(width + 0.05, width * 0.35, pl.x + (fine - 0.5) * 0.09);
      float open = max(crack, smoothstep(0.32, 0.08, cover)) * (1.0 - 0.94 * slack * (1.0 - 0.0));
      open = max(open, sw * smoothstep(0.35, 0.75, fb(vec2(atan(rp.y, rp.x) * 3.0 + r * 0.08 - mmTime * 0.6, r * 0.14 + mmTime * 0.9))));
      float body = clamp(heat * 0.6 + n * 0.75 - 0.22 + 0.25 * smoothstep(0.25, 0.0, pl.x), 0.0, 1.0);
      vec3 deep = vec3(0.62, 0.05, 0.035), mid = vec3(1.25, 0.2, 0.035), hot = vec3(1.9, 0.62, 0.13); vec3 fire = mix(mix(deep, mid, smoothstep(0.05, 0.55, body)), hot, smoothstep(0.62, 1.05, body + 0.22 * fine));
      fire *= 0.85 + 0.15 * sin(mmTime * 1.4 + pl.y * 30.0);
      vec3 V = normalize(cameraPosition - vW), nr = normalize(vec3((fine - 0.5) * 0.5 + (pl.y - 0.5) * 0.12, 1.0, (n - 0.5) * 0.5)); float fr = pow(1.0 - max(dot(V, nr), 0.0), 4.0);
      vec3 crust = mix(vec3(0.030, 0.020, 0.030), vec3(0.085, 0.060, 0.075), fine * (0.6 + 0.6 * pl.y)); crust += crust * ltSunColor * 1.2 * max(dot(nr, ltSunDir), 0.0); crust += ltSkyColor(reflect(-V, nr)) * fr * mix(0.35, 0.8, slack);
      crust += vec3(1.0, 0.2, 0.05) * heat * 0.12 * smoothstep(0.3, 0.0, pl.x);
      vec3 col = mix(crust, fire, open);
      gl_FragColor = vec4(col, 1.0);
      #include <fog_fragment>
    }`,
  });
  Object.assign(mat.uniforms, tide.uniforms);
  const m = new Mesh(geo, mat); m.frustumCulled = false; m.name = 'sea of fire'; ctx.add(m); return m;
}
