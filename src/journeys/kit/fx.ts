import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Mesh, NormalBlending, PlaneGeometry, Points, Sphere, Vector3 } from 'three';
import { noise3, rng, Rng } from './rand';
import { mat4, warp } from './geo';
import type { Space } from './space';

/**
 * Specks that fill the air around the eye forever: snow, dust, plankton, embers, spray, stars at warp.
 * They hang in the world, so they stream past the windows at train speed. One draw call.
 */
export function motes(sp: Space, o: { count: number; box?: number; size: number; color: string; color2?: string; drift?: [number, number, number]; wobble?: number; add?: boolean; opacity?: number | ((u: number) => number); streak?: number; twinkle?: number }) {
  const n = o.count, g = new BufferGeometry(), p = new Float32Array(n * 3), r = new Float32Array(n);
  let h = 12345; const R = () => ((h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < n; i++) { p[i * 3] = R(); p[i * 3 + 1] = R(); p[i * 3 + 2] = R(); r[i] = R(); }
  g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('aR', new BufferAttribute(r, 1));
  g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const op = { value: typeof o.opacity === 'number' ? o.opacity : 1 };
  const m = sp.sky.shader({
    head: 'varying vec4 vC;',
    uniforms: { uBox: { value: o.box ?? 70 }, uSize: { value: o.size }, uA: { value: new Color(o.color) }, uB: { value: new Color(o.color2 ?? o.color) }, uDrift: { value: new Vector3(...(o.drift ?? [0, 0, 0])) }, uOp: op },
    vertex: `VERT`, fragment: 'FRAG', fog: 'none', transparent: true, depthWrite: false, blending: o.add ? AdditiveBlending : NormalBlending,
  });
  m.vertexShader = `attribute float aR; varying vec4 vC; uniform float kTime, uBox, uSize, uOp; uniform vec3 uA, uB, uDrift;
    void main(){ vec3 q = position * uBox + uDrift * kTime * (0.6 + aR * 0.8) + vec3(sin(kTime * 0.7 + aR * 60.0), cos(kTime * 0.5 + aR * 90.0), sin(kTime * 0.6 + aR * 40.0)) * ${(o.wobble ?? 0.5).toFixed(2)};
      vec3 w = mod(q - cameraPosition, uBox) - uBox * 0.5; float d = length(w);
      vec4 mv = viewMatrix * vec4(w + cameraPosition, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uSize * (0.5 + aR) * projectionMatrix[1][1] * 400.0 / max(0.5, -mv.z), 1.0, 64.0);
      float tw = ${o.twinkle ? `mix(1.0, 0.5 + 0.5 * sin(kTime * (2.0 + aR * 5.0) + aR * 300.0), ${o.twinkle.toFixed(2)})` : '1.0'};
      vC = vec4(mix(uA, uB, fract(aR * 13.0)), uOp * tw * smoothstep(uBox * 0.5, uBox * 0.3, d) * smoothstep(1.2, 4.0, d)); }`;
  m.fragmentShader = `varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d); gl_FragColor = vec4(vC.rgb, vC.a * a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
  const pts = new Points(g, m); pts.frustumCulled = false; pts.renderOrder = 20;
  sp.add(pts);
  if (typeof o.opacity === 'function') { const f = o.opacity; sp.onTick((_, t) => { op.value = f(t.u); pts.visible = op.value > 0.01; }); }
  return pts;
}

export interface Puff { p: Vector3; size: number; a?: number; color?: string; stretch?: number }
/** Soft billboards lit by the sun, for steam, spray and thin cloud the train flies through. Overdraw is costly: keep big ones few. */
export function puffs(sp: Space, list: Puff[], o: { color?: string; shade?: string; add?: boolean; s?: number | [number, number]; reach?: number; drift?: number; near?: number; /** A clean round glow for lamps, instead of cloud. */ halo?: boolean } = {}) {
  const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
  const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3), c = new Float32Array(list.length * 3), C = new Color();
  list.forEach((l, i) => { a.set([l.p.x, l.p.y, l.p.z, l.size], i * 4); b.set([l.a ?? 0.6, (i * 0.618) % 1, l.stretch ?? 1], i * 3); C.set(l.color ?? o.color ?? '#ffffff').toArray(c, i * 3); });
  g.setAttribute('aP', new InstancedBufferAttribute(a, 4)); g.setAttribute('aI', new InstancedBufferAttribute(b, 3)); g.setAttribute('aC', new InstancedBufferAttribute(c, 3));
  g.instanceCount = list.length; g.boundingSphere = new Sphere(new Vector3(), Infinity);
  const m = sp.sky.shader({ vertex: '', fragment: '', transparent: true, depthWrite: false, blending: o.add ? AdditiveBlending : NormalBlending, uniforms: { uShade: { value: new Color(o.shade ?? '#8f9ab5') } } });
  m.vertexShader = `attribute vec4 aP; attribute vec3 aI, aC; varying vec2 vU; varying vec3 vKRay, vI, vC, vR, vUp; uniform float kTime;
    void main(){ vec3 c = aP.xyz + vec3(sin(kTime*0.1+aI.y*6.3), 0.3*sin(kTime*0.13+aI.y*9.0), cos(kTime*0.09+aI.y*6.3)) * ${(o.drift ?? 1).toFixed(2)};
      vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vR = r; vUp = u; vU = position.xy; vI = aI; vC = aC; float d = length(c - cameraPosition);
      vI.x *= smoothstep(aP.w * ${(o.near ?? 0.35).toFixed(2)}, aP.w * ${((o.near ?? 0.35) * 3.4).toFixed(2)}, d);
      vec3 w = c + (r * position.x * aI.z + u * position.y) * aP.w; vKRay = w - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
  m.fragmentShader = `varying vec2 vU; varying vec3 vKRay, vI, vC, vR, vUp; uniform vec3 uShade; ${SKY_NOISE()}
    void main(){ float r = length(vU); if (r > 1.0) discard; float n = kn(vec3(vU * 2.2 + vI.y * 40.0, vI.y * 9.0 + kTime * 0.05)) * 0.6 + kn(vec3(vU * 5.1 - vI.y * 20.0, kTime * 0.08)) * 0.4;
      float a = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.9) * vI.x; if (a < 0.004) discard;
      vec3 N = normalize(vR * vU.x + vUp * vU.y - normalize(vKRay) * sqrt(max(0.0, 1.0 - r * r)) + (n - 0.5) * 0.7);
      float l = 0.5 + 0.5 * dot(N, kSunDir); float back = pow(max(dot(normalize(vKRay), kSunDir), 0.0), 6.0) * (1.0 - a * 0.6);
      vec3 col = mix(uShade * vC, vC * (0.75 + 0.35 * kSunColor), l) + kSunColor * back * 0.45;
      col = kApplyFog(col, vKRay, cameraPosition.y); gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  if (o.halo) m.fragmentShader = `varying vec2 vU; varying vec3 vKRay, vI, vC, vR, vUp; ${SKY_GLSL}
    void main(){ float r = length(vU); float a = pow(max(0.0, 1.0 - r), 2.6) * vI.x * (1.0 - kFogAmount(vKRay, cameraPosition.y)); if (a < 0.003) discard; gl_FragColor = vec4(vC * 1.3, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const me = new Mesh(g, m); me.frustumCulled = false; me.renderOrder = 10;
  return sp.add(me, o.s, o.reach);
}
import { NOISE_GLSL, SKY_GLSL } from './sky';
function SKY_NOISE() { return SKY_GLSL + NOISE_GLSL; }

/** A billowing cumulus shape about 1 unit across, with a flat base. Scatter it at any size with cloudMat(). */
export function cloudGeo(seed: number, detail = 10, flat = 0.35) {
  const g = new IcosahedronGeometry(1, detail);
  return warp(g, (p) => {
    const n = p.clone(); let b = 0;
    for (let i = 0; i < 3; i++) { const f = 1.7 * 2 ** i; const k = noise3(n.x * f + seed * 9.1, n.y * f + i * 5, n.z * f - seed * 3.7); b += (1 - Math.abs(k * 2 - 1)) ** 1.5 * 0.55 ** i; }
    p.multiplyScalar(0.55 + b * 0.38); p.x *= 1.35; if (p.y < 0) p.y *= flat; 
  });
}
/** Solid, sunlit cloud whose edges melt into the sky. Opaque, so it is cheap on phones. Works on meshes and instances. */
export function cloudMat(sp: Space, o: { lit?: string; shade?: string; glow?: number; soft?: number } = {}) {
  return sp.sky.shader({
    head: 'varying vec3 vN; varying float vH; uniform vec3 uLit, uSh; uniform float uG, uSoft;',
    uniforms: { uLit: { value: new Color(o.lit ?? '#fff6ea') }, uSh: { value: new Color(o.shade ?? '#8fa0c4') }, uG: { value: o.glow ?? 0.6 }, uSoft: { value: o.soft ?? 0.85 } },
    vertex: `
      mat4 im = mat4(1.0);
      #ifdef USE_INSTANCING
        im = instanceMatrix;
      #endif
      wp = (modelMatrix * im * vec4(position, 1.0)).xyz; vN = normalize(mat3(modelMatrix) * mat3(im) * normal); vH = position.y;`,
    fragment: `
      vec3 V = normalize(vKRay); float dist = length(vKRay);
      vec3 q = vW * 0.035; vec3 dn = vec3(kn(q), kn(q + 17.0), kn(q + 41.0)) + 0.5 * vec3(kn(q * 3.1), kn(q * 3.1 + 9.0), kn(q * 3.1 + 23.0)) - 0.75;
      vec3 N = normalize(normalize(vN) + dn * 0.8);
      float l = smoothstep(-0.55, 0.95, dot(N, kSunDir)); float e = 1.0 - clamp(dot(N, -V), 0.0, 1.0);
      vec3 c = mix(uSh, uLit * mix(vec3(1.0), kSunColor, 0.6), l) * mix(0.78, 1.0, smoothstep(-0.35, 0.5, vH));
      c = mix(c, kSky(V), pow(e, 2.2) * uSoft);
      c += kSunColor * pow(max(dot(V, kSunDir), 0.0), 7.0) * (0.15 + e) * uG;
      col = vec4(c, 1.0);`,
  });
}
export type { Rng };

/** A flight of winged things that beat and wander around a moving centre. geo faces -Z with wings along X. */
export function flock(sp: Space, o: { geo: BufferGeometry; count: number; spread: [number, number, number]; flap?: number; beat?: number; size?: [number, number]; seed?: number; wander?: number; at(t: { u: number; s: number; time: number }, out: Vector3, look: Vector3): void; color?: string; rim?: number; glow?: number; s?: [number, number] }) {
  const mat = sp.sky.matte({ side: DoubleSide }, {
    rim: o.rim ?? 0.4, glowVertex: o.glow ?? 0, head: 'attribute vec4 aF;',
    vertex: `{ float ph = aF.x * 6.283 + kTime * ${(o.beat ?? 5).toFixed(2)} * (0.8 + aF.y * 0.4); float g = 0.45 + 0.55 * smoothstep(-0.6, 0.4, sin(kTime * 0.35 + aF.x * 20.0));
      float x = abs(transformed.x); float an = sin(ph - x * 0.5) * ${(o.flap ?? 0.6).toFixed(2)} * g + 0.12; transformed.y += x * sin(an) + sin(ph + 1.5) * -0.08; transformed.x *= cos(an);
      transformed.xyz *= aF.z;
      float w = ${(o.wander ?? 1).toFixed(2)}; transformed += vec3(sin(kTime * 0.31 + aF.x * 50.0), sin(kTime * 0.43 + aF.y * 50.0) * 0.6, sin(kTime * 0.27 + aF.w * 50.0)) * 6.0 * w; }`,
  });
  const g = new InstancedBufferGeometry(); g.index = o.geo.index; for (const k of Object.keys(o.geo.attributes)) g.setAttribute(k, o.geo.attributes[k]);
  const r = rng(o.seed ?? 5), f = new Float32Array(o.count * 4), im = new InstancedMesh(g, mat, o.count), v = new Vector3();
  for (let i = 0; i < o.count; i++) {
    f.set([r(), r(), r.range(...(o.size ?? [0.7, 1.3])), r()], i * 4);
    const a = r() * Math.PI * 2, d = Math.sqrt(r()); v.set(Math.cos(a) * d * o.spread[0], r.range(-1, 1) * o.spread[1], Math.sin(a) * d * o.spread[2]);
    im.setMatrixAt(i, mat4({ p: v, r: [0, r.range(-0.15, 0.15), 0] }));
  }
  g.setAttribute('aF', new InstancedBufferAttribute(f, 4)); im.frustumCulled = false;
  const p = new Vector3(), l = new Vector3();
  sp.onTick((_, t) => { im.visible = !o.s || (t.s > o.s[0] && t.s < o.s[1]); if (!im.visible) return; o.at(t, p, l); im.position.copy(p); im.lookAt(p.clone().multiplyScalar(2).sub(l)); });
  return sp.add(im);
}
