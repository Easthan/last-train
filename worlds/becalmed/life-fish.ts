/** Glassfish: shoals of light that still swim inside the solid sea. One shoal keeps the walker company, the rest keep to their places. */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DataTexture, DoubleSide, DynamicDrawUsage, HalfFloatType, DataUtils, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, OneFactor, RedFormat, ShaderMaterial, Sphere, UniformsLib, UniformsUtils, Vector3, Vector4 } from 'three';
import { clamp, damp, rng, smooth } from '../../src/core';
import { surface } from './layout';
import type { Kit } from './parts';
import { skinNow } from './skin';

/** One fish, 1 m long, nose at -Z: a leaf of light with a forked tail and two trailing fins. y is height, x thickness. */
function fishGeo(): BufferGeometry {
  const P: number[] = [], I: number[] = [], prof = [[-0.5, 0.01, 0.01], [-0.36, 0.085, 0.05], [-0.12, 0.135, 0.075], [0.12, 0.1, 0.05], [0.3, 0.035, 0.018]];
  for (const [z, h, w] of prof) P.push(0, h, z, w, 0, z, 0, -h * 0.9, z, -w, 0, z);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4); I.push(a, b, a + 4, b, b + 4, a + 4); }
  const t = P.length / 3; P.push(0, 0, 0.28, 0, 0.19, 0.55, 0, 0.03, 0.42, 0, -0.17, 0.52, 0, 0.13, -0.1, 0, 0.23, 0.12, 0, 0.09, 0.14, 0.06, -0.04, -0.16, 0.2, -0.12, 0.08, 0.05, -0.05, 0, -0.06, -0.04, -0.16, -0.2, -0.12, 0.08, -0.05, -0.05, 0);
  I.push(t, t + 1, t + 2, t, t + 2, t + 3, t + 4, t + 5, t + 6, t + 7, t + 8, t + 9, t + 10, t + 11, t + 12);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); return g;
}
const VERT = (still: boolean) => /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float ltTime, uBig; varying vec3 vC, vP;
${still ? 'attribute vec4 aSeed, aWay; uniform sampler2D uH; uniform vec4 uAt; uniform float uSpan;' : 'attribute vec4 aPos, aDir;'}
uniform vec3 uA, uB;
${still ? `
vec3 way(float t){ // three slow rings that lean on each other, so the shoal turns itself inside out now and then
  float a = t * aWay.x + aSeed.x * 6.283, r = uAt.w * (.32 + .55 * aSeed.y) * (1. + .22 * sin(t * .11 + aSeed.x * 9.));
  vec2 c = vec2(sin(t * .05) , cos(t * .037)) * uAt.w * .3; vec2 p = c + vec2(cos(a) * r, sin(a) * r * .72 + sin(a * 2. + aSeed.z * 4.) * 1.4);
  float d = mix(.7, 3.6, aSeed.w) + .4 * sin(t * .5 + aSeed.z * 20.); float h = texture2D(uH, p / uSpan + .5).r; return vec3(uAt.x + p.x, h - d, uAt.z + p.y); }` : ''}
void main(){
  ${still ? 'float T = ltTime + aSeed.z * 3.; vec3 at = way(T), f = way(T + .35) - at; float sp = 1., sz = aWay.y, ph = aSeed.z * 40.;' : 'vec3 at = aPos.xyz, f = aDir.xyz; float sp = aDir.w, ph = aPos.w * 40., sz = .42 + .5 * fract(aPos.w * 7.3);'}
  f = normalize(f + vec3(1e-4, 0., 0.)); vec3 r = normalize(cross(f, vec3(0., 1., 0.))), u = cross(r, f);
  vec3 q = position; float w = q.z + .5; q.x += sin(ltTime * (6. + sp * 5.) + ph - w * 4.2) * .13 * w * w; sz *= uBig;
  vec3 W = at + (r * q.x + u * q.y - f * q.z) * sz; vP = position;
  float tw = .55 + .45 * sin(ltTime * 1.7 + ph); vec3 V = normalize(cameraPosition - W); float flash = pow(max(dot(r, V) * .5 + .5, 0.), 6.) + pow(max(-dot(r, V) * .5 + .5, 0.), 6.);
  vC = mix(uA, uB, fract(ph * .37)) * (.5 + .35 * tw + .9 * flash) ;
  vec4 mvPosition = viewMatrix * vec4(W, 1.); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
varying vec3 vC, vP; uniform float uK;
void main(){ float z = vP.z, spine = exp(-pow((vP.y - .01) / .022, 2.)) * smoothstep(-.42, -.3, z), ribs = pow(.5 + .5 * cos((z + abs(vP.y) * .6) * 95.), 3.) * smoothstep(-.3, -.2, z) * smoothstep(.2, .05, z), fin = max(smoothstep(.27, .34, z), smoothstep(.07, .16, abs(vP.x)));
  float k = .34 + spine * 1.5 + ribs * .5 + .35 * fin * (.5 + .5 * cos(vP.y * 90.)) + smoothstep(-.34, -.5, z) * .5; k *= mix(1.15, .7, smoothstep(-.5, .5, z)); float eye = length(vec2(z + .385, vP.y - .025)); k = mix(k, .02, smoothstep(.026, .018, eye)) + smoothstep(.011, .006, eye) * 3.; if (vP.y > .15 && z < .2) k *= .6;
  gl_FragColor = vec4(vC * uK * k, 1.);
  #include <fog_fragment>
}`;
const mat = (still: boolean) => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, defines: { LT_ADDITIVE: '' }, vertexShader: VERT(still), fragmentShader: FRAG,
  uniforms: { ...UniformsUtils.clone(UniformsLib.fog), uA: { value: new Color('#ffc987') }, uB: { value: new Color('#8ff5d4') }, uK: { value: 1 }, uBig: { value: 1 }, ...(still ? { uH: { value: null }, uAt: { value: null }, uSpan: { value: 1 } } : {}) } });

/** Where the resident shoals live: x, z, reach in metres. */
const HOMES: [number, number, number][] = [[-34, -58, 15], [30, 40, 13], [78, -20, 17], [-20, -250, 18], [150, -150, 19], [55, 250, 16], [-150, -40, 18], [-150, 110, 17], [130, 90, 16], [205, -210, 17], [250, 230, 18], [-240, -200, 20], [-120, -350, 15], [60, -330, 16], [-60, 150, 14], [25, -140, 13]];

export async function buildFish(k: Kit) {
  const { ctx, state: st } = k, high = ctx.quality === 'high', base = fishGeo(), r = rng('glassfish'), per = high ? 105 : 48, N = 34;
  const shoals: { m: Mesh; at: Vector3 }[] = [], mats: ShaderMaterial[] = [];
  const inst = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', base.getAttribute('position').clone()); g.setIndex(base.index!.clone()); return g; };
  for (const [x, z, reach] of high ? HOMES : HOMES.slice(0, 12)) {
    const span = reach * 3.4, d = new Uint16Array(N * N); for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) d[j * N + i] = DataUtils.toHalfFloat(surface(x + ((i + 0.5) / N - 0.5) * span, z + ((j + 0.5) / N - 0.5) * span)); if (j % 6 === 0) await ctx.breathe(); }
    const t = new DataTexture(d, N, N, RedFormat, HalfFloatType); t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; ctx.track(t);
    const g = inst(), a = new Float32Array(per * 4), b = new Float32Array(per * 4); for (let i = 0; i < per; i++) { a.set([r(), Math.pow(r(), 0.7), r(), r()], i * 4); b.set([(0.13 + 0.1 * r()) * (i % 9 === 0 ? -1 : 1), 0.4 + 0.75 * r() * r() + (i % 23 === 0 ? 0.9 : 0), 0, 0], i * 4); }
    g.setAttribute('aSeed', new InstancedBufferAttribute(a, 4)); g.setAttribute('aWay', new InstancedBufferAttribute(b, 4)); g.instanceCount = per;
    const m = mat(true), at = new Vector3(x, surface(x, z) - 2, z); m.uniforms.uH.value = t; m.uniforms.uSpan.value = span; m.uniforms.uAt.value = new Vector4(x, 0, z, reach); mats.push(m);
    g.boundingSphere = new Sphere(at.clone(), reach * 1.8); const mesh = new Mesh(g, m); mesh.renderOrder = 4; ctx.add(mesh); shoals.push({ m: mesh, at }); await ctx.breathe();
  }
  // ---- the shoal that follows
  const n = high ? 130 : 56, g = inst(), pos = new Float32Array(n * 4), dir = new Float32Array(n * 4), vel = new Float32Array(n * 3), depth = new Float32Array(n), gy = new Float32Array(n), own = new Float32Array(n * 3);
  const aP = new InstancedBufferAttribute(pos, 4), aD = new InstancedBufferAttribute(dir, 4); aP.setUsage(DynamicDrawUsage); aD.setUsage(DynamicDrawUsage); g.setAttribute('aPos', aP); g.setAttribute('aDir', aD); g.instanceCount = n; g.boundingSphere = new Sphere(new Vector3(), 60);
  const fm = mat(false); mats.push(fm); const follow = new Mesh(g, fm); follow.renderOrder = 4; ctx.add(follow);
  const goal = new Vector3(10, 0, -40), last = new Vector3(), P = ctx.player.position; for (let i = 0; i < n; i++) { pos[i * 4] = 14 + r.range(-6, 6); pos[i * 4 + 2] = -40 + r.range(-6, 6); pos[i * 4 + 3] = r(); depth[i] = 0.7 + 2.9 * r() * r(); pos[i * 4 + 1] = gy[i] = surface(pos[i * 4], pos[i * 4 + 2]) - depth[i]; own.set([r() * 6.283, 0.35 + 0.65 * r(), 0.8 + 0.4 * r()], i * 3); }
  let fright = 0, still = 0, wasGround = true, lastVy = 0, frame = 0;
  return {
    update(dt: number, t: number) {
      const cam = ctx.camera.position, below = st.under > 0.5, order = below ? 7 : 4, big = below ? 1.9 : 1, K = (below ? 1.7 : 0.95) * (1 + 0.35 * st.dusk);
      for (const m of mats) { m.uniforms.uBig.value = big; m.uniforms.uK.value = K; }
      for (const s of shoals) { s.m.visible = Math.hypot(s.at.x - cam.x, s.at.z - cam.z) < (below ? (high ? 210 : 150) : high ? 135 : 95); s.m.renderOrder = order; }
      follow.renderOrder = order; frame++;
      const sp = dt > 0 ? Math.hypot(P.x - last.x, P.z - last.z) / dt : 0, on = !ctx.player.aboard; last.copy(P);
      if (on && ctx.player.grounded && !wasGround && lastVy < -6.5) fright = 1; wasGround = ctx.player.grounded; lastVy = ctx.player.velocity.y;
      if (on && sp > 6.6 && sp < 30) fright = Math.max(fright, 0.75); fright = damp(fright, 0, 0.55, dt); still = sp < 0.6 ? still + dt : 0;
      if (on) { const v = ctx.player.velocity; goal.set(P.x + v.x * 0.5, 0, P.z + v.z * 0.5); }
      const curl = smooth(0.8, 3, still), far = Math.hypot(goal.x - pos[0], goal.z - pos[2]) > 90; g.boundingSphere!.center.set(goal.x, cam.y - 3, goal.z);
      for (let i = 0; i < n; i++) {
        const a = i * 4, b = i * 3; if (far) { const w = own[b], q = 12 + 8 * own[b + 1]; pos[a] = goal.x + Math.cos(w) * q; pos[a + 2] = goal.z + Math.sin(w) * q; gy[i] = surface(pos[a], pos[a + 2]); pos[a + 1] = gy[i] - depth[i]; }
        // Each fish has its own place in a ring round the walker; the ring turns when they stand, and bursts when they run.
        const dx = goal.x - pos[a], dz = goal.z - pos[a + 2], d = Math.hypot(dx, dz) + 0.01, ring = 1.3 + own[b + 1] * own[b + 1] * (7.5 - curl * 4.3) + fright * 11 * (0.5 + own[b + 1]);
        const pull = clamp((d - ring) * 0.9, -3.5, 3.5 + d * 0.12), tw = (0.35 + curl * 1.9) * (i % 11 === 0 ? -0.7 : 1), wob = Math.sin(t * 0.9 + own[b]) * 0.8 * (1 - curl * 0.6), s = own[b + 2];
        const vx = (dx / d) * pull + (-dz / d) * tw + Math.cos(own[b] * 7 + t * 0.4) * wob, vz = (dz / d) * pull + (dx / d) * tw + Math.sin(own[b] * 7 + t * 0.4) * wob, e = 1 - Math.exp(-(2.4 + fright * 5) * s * dt);
        vel[b] += (vx * s - vel[b]) * e; vel[b + 2] += (vz * s - vel[b + 2]) * e; pos[a] += vel[b] * dt; pos[a + 2] += vel[b + 2] * dt;
        if ((i + frame) % 5 === 0) gy[i] = skinNow(st, pos[a], pos[a + 2]);
        const want = gy[i] - depth[i] * (1 + fright * 0.5), y = pos[a + 1], ny = Math.abs(want - y) > 9 ? want : damp(y, want, 7, dt); pos[a + 1] = ny;
        dir[a] = damp(dir[a], vel[b], 6, dt); dir[a + 1] = damp(dir[a + 1], dt > 0 ? (ny - y) / dt : 0, 5, dt); dir[a + 2] = damp(dir[a + 2], vel[b + 2], 6, dt); dir[a + 3] = Math.min(3, Math.hypot(vel[b], vel[b + 2]) * 0.4);
      }
      aP.needsUpdate = aD.needsUpdate = true; follow.visible = Math.hypot(goal.x - cam.x, goal.z - cam.z) < 120;
    },
  };
}
