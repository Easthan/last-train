/** The Old Light: a whale made of soft light, who never noticed that the sea had stopped. It swims through ground as through water. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CustomBlending, DoubleSide, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, Points, Quaternion, ShaderMaterial, Sphere, SphereGeometry, UniformsLib, UniformsUtils, Vector3 } from 'three';
import { clamp, damp, rng, smooth } from '../../src/core';
import { CROWN, trackAt } from './layout';
import type { Kit } from './parts';

const LONG = 46;
/** Half width, half height and drop of the body at t, 0 nose … 1 root of the flukes. */
const body = (t: number): [number, number, number] => { const head = Math.pow(Math.sin(clamp(t / 0.34) * Math.PI / 2), 0.62), taper = Math.pow(1 - smooth(0.36, 1.04, t), 0.9); const k = head * (0.13 + 0.87 * taper); return [4.0 * k * (0.86 + 0.14 * smooth(0, 0.3, t)), 4.1 * k, -0.7 * Math.sin(clamp(t * 1.25) * Math.PI) * 0.8 + 0.9 * smooth(0.5, 1, t)]; };
/** aK: x part (0 body, 1 fin, 2 fluke, 3 eye), y along 0..1, z round 0..1 (0 back, .5 belly), w how far out on a fin. */
function whaleGeo(high: boolean): BufferGeometry {
  const P: number[] = [], K: number[] = [], I: number[] = [], U = high ? 56 : 34, V = high ? 28 : 18;
  for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const t = Math.pow(i / U, 1.18), a = (j / V) * Math.PI * 2, [w, h, y] = body(t), c = Math.cos(a), s = Math.sin(a), belly = c < 0 ? 1 + 0.16 * smooth(0.55, 0.12, t) * -c : 1; P.push(s * w * (1 - 0.12 * Math.max(0, c)), c * h * belly + y, (t - 0.42) * LONG); K.push(0, t, j / V, 0); }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  /** A curved leaf: root, reach vector, chord, how it sweeps back. */
  const fin = (part: number, root: [number, number, number], reach: [number, number, number], chord: number, sweep: number, droop: number) => { const n0 = P.length / 3, N = 12, M = 5; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const o = i / N, full = part === 2 ? 0.5 + 0.62 * Math.sin(Math.min(1, o * 2.1) * 1.57) : 1, c = (j / M - (part === 2 ? 0.2 : 0.35)) * chord * full * (1 - 0.72 * o) * Math.pow(Math.max(0.001, 1 - o ** 4), 0.7) * (part === 2 && j === M ? 1 - 0.32 * Math.exp(-((o / 0.12) ** 2)) + 0.05 * Math.sin(o * 22) : 1), th = 0; P.push(root[0] + reach[0] * o, root[1] + reach[1] * o - droop * o * o + th, root[2] + reach[2] * o + sweep * o * o + c); K.push(part, j / M, 0.25, o); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = n0 + i * (M + 1) + j, b = a + M + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } };
  const z = (t: number) => (t - 0.42) * LONG; for (const s of [-1, 1]) { fin(1, [s * 3.1, -1.9, z(0.27)], [s * 9.5, -3.2, 3], 4.2, 5, 1.2); fin(2, [0, body(0.98)[2], z(0.965)], [s * 8.2, 0.3, -0.4], 5.6, 5.2, 0.7); }
  fin(1, [0, 3.1, z(0.66)], [0, 1.9, 1.6], 3.4, 1.4, 0);
  for (const s of [-1, 1]) { const e = new SphereGeometry(0.46, 14, 10), p = e.getAttribute('position'), n0 = P.length / 3, [w, , y] = body(0.165); for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + s * (w * 0.93), p.getY(i) + y - 0.75, p.getZ(i) + z(0.165)); K.push(3, 0.165, s, 0); } for (const i of Array.from(e.index!.array)) I.push(n0 + i); e.dispose(); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aK', new BufferAttribute(new Float32Array(K), 4)); g.setIndex(I); g.computeVertexNormals(); g.boundingSphere = new Sphere(new Vector3(), 40); return g;
}
/** The swim: a slow wave that grows toward the tail, a bend into the turn, and fins that row a little late. */
const SWIM = /* glsl */ `
uniform float ltTime, uBend, uFade, uPh; uniform vec4 uClimb;
vec3 swim(vec3 p, vec4 k){ float s = (p.z + 19.) / 46., a = uPh - s * 3.4, amp = .25 + 2.9 * s * s; float dy = sin(a) * amp, sl = cos(a) * -3.4 / 46. * amp;
  if (k.x > .5 && k.x < 1.5 && abs(p.x) > .1) { float f = sin(uPh * .5 - k.w * 1.3); p.y += f * 3.4 * k.w * k.w; p.z += cos(uPh * .5) * 1.4 * k.w; }
  if (k.x > 1.5 && k.x < 2.5) p.y += cos(a) * -2.1 * k.y + sin(a - .8) * .9 * k.w * k.w;
  p.y += dy; p.z += -sl * (p.y - dy) * 0.; p.x += uBend * p.z * p.z; return p; }`;
const skinV = `#include <common>\n#include <fog_pars_vertex>\nattribute vec4 aK; varying vec4 vK; varying vec3 vN, vW, vL; ${SWIM}
void main(){ vec3 p = swim(position, aK); vK = aK; vL = position; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`;
const skinF = `#include <common>\n#include <fog_pars_fragment>\nvarying vec4 vK; varying vec3 vN, vW, vL; uniform float uFade, uPh, uLit; uniform vec3 uCool, uWarm;
void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float nv = abs(dot(N, V)), rim = pow(1. - nv, 2.2); float t = vK.y, belly = smoothstep(.3, .46, abs(vK.z < .5 ? vK.z : 1. - vK.z)); vec3 c; float a;
  if (vK.x > 2.5) { float look = dot(N, V), iris = smoothstep(.62, .7, look), pupil = smoothstep(.87, .9, look), gl = smoothstep(.972, .985, dot(normalize(V + vec3(.18, .28, .0)), N)); c = mix(vec3(.05, .16, .17), uWarm * 1.9 * (.7 + .3 * sin(look * 70.)), iris); c = mix(c, vec3(.0, .02, .03), pupil) + gl * 4.; a = .96; }
  else {
    float pulse = .5 + .5 * sin(t * 9. - uPh * 1.0); c = mix(uCool, uWarm, .25 + .5 * belly) * (.10 + .10 * pulse) + mix(uCool, vec3(1.), .25) * rim * 1.15; a = .16 + rim * .42;
    if (vK.x < .5) {
      // Throat grooves, the long mouth, and barnacles that have become stars.
      float g = belly * smoothstep(.5, .36, t) * smoothstep(.03, .1, t); float gr = pow(.5 + .5 * cos(vK.z * 6.2832 * 28.), 5.) * g; c += uWarm * gr * .42;
      float side = abs(vK.z < .5 ? vK.z : 1. - vK.z), my = .285 - .055 * sin(clamp(t / .2, 0., 1.) * 3.1416) + .05 * smoothstep(.13, .21, t); float mouth = smoothstep(.009, .002, abs(side - my)) * smoothstep(.215, .19, t); c = mix(c, vec3(.01, .06, .07), mouth * .75); c += uWarm * smoothstep(.02, .008, abs(side - my - .016)) * smoothstep(.215, .19, t) * .35; a = max(a, mouth * .7);
      float ribs = pow(.5 + .5 * cos(t * 150.), 12.) * smoothstep(.24, .3, t) * smoothstep(.62, .5, t) * (1. - belly); c += uCool * ribs * .16;
    } else { float e = max(smoothstep(.18, 0., vK.y), max(smoothstep(.86, 1., vK.y), smoothstep(.93, 1., vK.w))); c = mix(uCool, uWarm, .3) * (.13 + .55 * e) + uCool * pow(.5 + .5 * cos(vK.y * 30. + vK.w * 4.), 5.) * .20 * (1. - vK.w * .4); a = .14 + .34 * e; }
  }
  c *= uLit; gl_FragColor = vec4(c * uFade, a * uFade); float was = gl_FragColor.g + 1e-4;
  #include <fog_fragment>
  gl_FragColor.a *= gl_FragColor.g / was;
}`;
const starV = `#include <common>\n#include <fog_pars_vertex>\nattribute vec4 aK; varying float vB, vH; uniform float uPx; ${SWIM}
void main(){ vec3 d = vec3(sin(ltTime * .21 + aK.w * 40.), sin(ltTime * .17 + aK.w * 70.), sin(ltTime * .13 + aK.w * 20.)) * .5; vec3 p = swim(position + d, vec4(0., aK.y, 0., 0.)); vec4 w = modelMatrix * vec4(p, 1.), mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; float dd = max(1., -mvPosition.z);
  vB = (.56 + .44 * sin(ltTime * (.6 + aK.w * 2.) + aK.w * 90.)) * uFade; vB *= .8 + 1.8 * pow(max(0., sin(aK.y * 7. - ltTime * .8)), 10.); vH = aK.z; gl_PointSize = clamp(uPx * aK.x / dd, 1.6, 90.);\n#include <fog_vertex>\n}`;
const starF = `#include <common>\n#include <fog_pars_fragment>\nvarying float vB, vH; uniform vec3 uCool, uWarm; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); float k = smoothstep(.5, .0, d); k = k * k * k * 1.6 + smoothstep(.13, .05, d) * 1.6 + .5 * smoothstep(.5, .0, d) * (smoothstep(.05, .0, abs(q.x)) + smoothstep(.05, .0, abs(q.y))) ; gl_FragColor = vec4(mix(uCool, uWarm, vH) * k * vB * 1.4, 1.);\n#include <fog_fragment>\n}`;

/** Its round: through the Under, up into the glass, and once clean over the waves behind the Raft. Kept clear of the railway. */
export const ROUND: [number, number, number][] = [[62, -34, -95], [118, -27, -190], [112, -24, -310], [70, -20, -430], [10, -16, -560], [-120, -18, -590], [-215, -20, -480], [-250, -10, -350], [-205, -5, -225], [-150, -10, -110], [-172, 1, 5], [-150, 7, 90], [-105, -4, 165], [-40, -26, 215], [60, -34, 190], [140, -24, 110], [150, -26, 0], [96, -34, -50]];
export function buildWhale(k: Kit) {
  const { ctx, state: st } = k, high = ctx.quality === 'high', curve = new CatmullRomCurve3(ROUND.map((p) => new Vector3(...p)), true, 'centripetal'); curve.arcLengthDivisions = 400; const L = curve.getLength(), whale = curve.getPointAt(0);
  const u = { uBend: { value: 0 }, uFade: { value: 1 }, uPh: { value: 0 }, uLit: { value: 1 }, uPx: { value: 400 }, uCool: { value: new Color('#7fe8d6') }, uWarm: { value: new Color('#ffd9a0') } };
  const mk = (v: string, f: string) => { const m = new ShaderMaterial({ vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, fog: true, side: DoubleSide, defines: { LT_ADDITIVE: '' }, uniforms: { ...UniformsUtils.clone(UniformsLib.fog) } }); Object.assign(m.uniforms, u); return m; };
  const hide = mk(skinV, skinF); hide.blending = CustomBlending; hide.blendSrc = OneFactor; hide.blendDst = OneMinusSrcAlphaFactor; const sm = mk(starV, starF); sm.blending = AdditiveBlending;
  const mesh = new Mesh(whaleGeo(high), hide);
  // Constellations: strings of specks, bright ones at the joints.
  const r = rng('old light'), n = high ? 640 : 300, P = new Float32Array(n * 3), K = new Float32Array(n * 4); let px = 0, py = 0, pt = 0.4;
  for (let i = 0; i < n; i++) { const knot = i % 9 === 0; if (knot) { const a = r() * 6.283, q = 0.35 + 0.55 * Math.sqrt(r()); px = Math.cos(a) * q; py = Math.sin(a) * q; pt = 0.05 + 0.88 * r(); } else { px = clamp(px + r.range(-0.13, 0.13), -0.9, 0.9); py = clamp(py + r.range(-0.13, 0.13), -0.9, 0.9); pt = clamp(pt + r.range(-0.012, 0.022), 0.03, 0.97); }
    const [w, h, y] = body(pt); P.set([px * w * 0.8, py * h * 0.8 + y, (pt - 0.42) * LONG], i * 3); K.set([knot ? r.range(0.7, 1.15) : r.range(0.16, 0.42), pt, r() < 0.3 ? 0.9 : 0.15, r()], i * 4); }
  const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(P, 3)); sg.setAttribute('aK', new BufferAttribute(K, 4)); sg.boundingSphere = new Sphere(new Vector3(), 40); const pts = new Points(sg, sm); mesh.add(pts); ctx.add(mesh);
  const f = new Vector3(), up = new Vector3(), right = new Vector3(), Y = new Vector3(0, 1, 0), M = new Matrix4(), Q = new Quaternion(), ahead = new Vector3(), base = new Vector3(), v = new Vector3(), way = new Vector3(0, 0, -1); let s = L * 0.96, wait = 14, rise = -1, fade = 1, bend = 0, yaw = 0;
  const TIME = 26, api = { whale, /** 0 swimming its round; 0..1 through a breach. */ breach: 0, /** Send it up now, at a place. */ rise(at: Vector3) { if (rise < 0) { rise = 0; base.copy(at); } },
    update(dt: number, t: number) {
      if (!dt) return; const P0 = ctx.player.position; u.uPx.value = ctx.camera.projectionMatrix.elements[5] * innerHeight * 0.55;
      if (st.star > 0.5 && rise < 0 && (wait -= dt) < 0) { let at: Vector3 | null = null, bd = 260; for (const p of st.pools) { const d = Math.hypot(p.p.x - P0.x, p.p.z - P0.z); if (p.r > 5 && !p.moving && d < bd && d > p.r + 7) { bd = d; at = p.p; } } base.copy(at ?? CROWN);
        // From outside, the Crown's wall would hide it: then it comes up through the solid glass itself, between the player and the star.
        const far = Math.hypot(P0.x - CROWN.x, P0.z - CROWN.z); if (!at && far > 80) { const l = Math.min(105, far * 0.5); v.set((CROWN.x - P0.x) / far, 0, (CROWN.z - P0.z) / far); for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { base.set(P0.x + (v.x * Math.cos(turn) - v.z * Math.sin(turn)) * l, 0, P0.z + (v.x * Math.sin(turn) + v.z * Math.cos(turn)) * l); if (trackAt(base.x, base.z).d > 32) break; } base.y = 0; }
        rise = 0; wait = 70; way.set(P0.x - base.x, 0, P0.z - base.z).normalize(); if (way.lengthSq() < 0.5) way.set(0, 0, 1); }
      if (rise >= 0) {
        rise += dt / TIME; const q = rise; fade = q < 0.08 && whale.y > -25 && api.breach === 0 ? Math.max(0, fade - dt * 1.4) : damp(fade, q > 0.94 ? 0 : 1, 2, dt);
        if (q > 0.05 || fade <= 0) { api.breach = clamp(q, 0.01, 1); const k = clamp((q - 0.05) / 0.9), h = Math.sin(Math.pow(k, 0.86) * Math.PI), lean = smooth(0.42, 0.95, k); whale.set(base.x, -58 + h * 82, base.z).addScaledVector(way, lean * -1.5); f.copy(way).multiplyScalar(0.1 - 2.6 * lean * (1 - lean)).add(Y).normalize(); up.copy(way).negate(); right.crossVectors(f, up).normalize(); const roll = 0.6 * Math.sin(k * 3) ; up.crossVectors(right, f).applyAxisAngle(f, roll); u.uPh.value += dt * (0.5 + 1.1 * (1 - h)); bend = damp(bend, 0, 1, dt); }
        if (rise >= 1) { rise = -1; api.breach = 0; fade = 0; }
      } else {
        fade = Math.min(1, fade + dt * 0.35); const pace = 4.6 + 1.1 * Math.sin(t * 0.13); s = (s + pace * dt) % L; curve.getPointAt(s / L, whale); curve.getPointAt(((s + 14) % L) / L, ahead); f.subVectors(ahead, whale).normalize(); const y2 = Math.atan2(-f.x, -f.z); let dy = y2 - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw = y2; bend = damp(bend, clamp((dy / dt) * -0.055, -0.008, 0.008), 0.6, dt);
        right.crossVectors(f, Y).normalize(); up.crossVectors(right, f).applyAxisAngle(f, clamp(bend * 45, -0.35, 0.35)); u.uPh.value += dt * 1.25;
      }
      right.crossVectors(f, up).normalize(); up.crossVectors(right, f); M.makeBasis(right, up, ahead.copy(f).negate()); Q.setFromRotationMatrix(M); mesh.quaternion.slerp(Q, 1 - Math.exp(-(rise >= 0 && fade < 0.3 ? 30 : 1.6) * dt)); mesh.position.copy(whale);
      u.uBend.value = bend; u.uFade.value = fade; u.uLit.value = 0.8 + 0.4 * st.dusk + 0.35 * st.under; const o = st.under > 0.5 ? 7 : 4; mesh.renderOrder = whale.y > 6 ? 6 : o; pts.renderOrder = mesh.renderOrder; mesh.visible = fade > 0.01;
    } };
  return api;
}
