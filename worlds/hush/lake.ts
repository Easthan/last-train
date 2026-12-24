/** The Listening Lake: black ice where frost gathers into the figure of whatever note is sounding. And the organ on its shore. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, Vector3, Vector4, DoubleSide } from 'three';
import { at, merge, paint, rng, SKY_GLSL, smooth, styleUniforms, type WorldContext } from '../../src/core';
import type { Caller } from './call';
import { LAKE, ORGAN, height } from './layout';
import { iceMat, plainMat, PULSE_GLSL, pulseU } from './ice';
import { Kit, ribbon } from './parts';
import { sing } from './sound';
import { midi } from '../../src/core';
import type { Lamp } from './town';
import type { Voices } from './voices';

const MODES: [number, number, number, number][] = [[3, 5, 6, 2], [2, 7, 5, 3], [4, 7, 8, 3], [5, 6, 3, 4], [3, 8, 10, 3], [6, 9, 12, 4], [5, 9, 7, 5]];
export function buildLake(ctx: WorldContext, caller: Caller, voices: Voices, lamps: Lamp[], level: () => number, onVerse: () => void) {
  const mat = new ShaderMaterial({ fog: true, uniforms: { ...UniformsUtils.clone(UniformsLib.fog), a: { value: new Vector4(...MODES[0]) }, b: { value: new Vector4(...MODES[1]) }, k: { value: new Vector4(0, 0.4, 0, 0) }, cen: { value: new Vector2(LAKE.x, LAKE.z) }, aur: { value: new Color() } },
    vertexShader: `#include <common>\n#include <fog_pars_vertex>\nvarying vec3 vH; void main(){ vec4 w = modelMatrix * vec4(position,1.); vH = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; \n#include <fog_vertex>\n }`,
    fragmentShader: `#include <common>\n#define USE_FOG_X\n#include <fog_pars_fragment>\n${SKY_GLSL}\n${PULSE_GLSL}
    varying vec3 vH; uniform vec4 a, b, k; uniform vec2 cen; uniform vec3 aur;
    float fig(vec2 p, vec4 m){ float r = length(p), t = atan(p.y, p.x), P = 3.14159; float q = cos(m.x*P*p.x*.5)*cos(m.y*P*p.y*.5) - cos(m.y*P*p.x*.5)*cos(m.x*P*p.y*.5); float c = cos(m.z*t)*sin(m.w*P*r + .4); return q*.62 + c*.75*smoothstep(0.,.18,r); }
    float lines(vec2 p, vec4 m, float w){ float f = fig(p, m), g = length(vec2(dFdx(f), dFdy(f))); return smoothstep(w + g*1.2, w*.15, abs(f)) * (1. - smoothstep(.35, .9, g)); }
    void main(){
      vec2 p = (vH.xz - cen) / ${LAKE.r.toFixed(1)}; vec3 V = normalize(cameraPosition - vH); float dist = distance(cameraPosition, vH);
      float n = hNoise(vec3(vH.xz * .9, 1.)), n2 = hNoise(vec3(vH.xz * 6., 3.)), big = hNoise(vec3(vH.xz * .035, 5.));
      float la = lines(p, a, .13), lb = lines(p, b, .13); float f = mix(la, lb, smoothstep(0., 1., k.x)) + .5 * la * lb * k.x; float grain = .55 + .45 * n2 * step(.2, n); f *= grain * smoothstep(1.12, .92, length(p));
      vec3 N = normalize(vec3((n - .5) * .05, 1., (hNoise(vec3(vH.zx * .8, 9.)) - .5) * .05)), R = reflect(-V, N); R.y = abs(R.y);
      vec3 sky = ltSkyColor(R); vec2 q = R.xz / (R.y + .25); float w = hNoise(vec3(q * 1.6, ltTime * .03)); float cur = smoothstep(.42, 0., abs(sin(q.x * 2.1 + w * 4.5))) * smoothstep(.02, .3, R.y) * smoothstep(1., .4, R.y); sky += aur * cur * .9;
      float st = step(.9965, hHash(floor(R * 120.))) * smoothstep(.05, .3, R.y); sky += st * .5;
      float fr = .08 + .92 * pow(1. - max(dot(V, N), 0.), 4.);
      float cr = smoothstep(.022, 0., abs(hNoise(vec3(vH.xz * .11, 2.)) - .5)) + .6 * smoothstep(.03, 0., abs(hNoise(vec3(vH.xz * .37 + n * .3, 8.)) - .5)); float bub = smoothstep(.78, .95, hNoise(vec3(vH.xz * 2.3, 4.))) * .5;
      vec3 deep = mix(vec3(.006,.018,.05), vec3(.012,.06,.11), big) + vec3(.05,.13,.2) * (cr * .8 + bub * .5) * smoothstep(120., 10., dist);
      vec3 c = mix(deep, sky, fr * .85); float glowk = k.y; vec3 frost = mix(vec3(.24,.38,.62), vec3(.9,.62,.5), hDawn);
      c = mix(c, frost, f * .72); c += mix(vec3(.12,.75,1.), vec3(1.,.55,.25), hDawn) * f * glowk * 1.5; float pul = hushPulse(vH); c += vec3(.12,.6,1.) * pul * (.35 + f * 1.8);
      gl_FragColor = vec4(c, 1.);
      #include <fog_fragment>
    }`.replace('#define USE_FOG_X\n', '') });
  Object.assign(mat.uniforms, styleUniforms, pulseU);
  const disc = new Mesh(new CircleGeometry(LAKE.r + 34, 72).rotateX(-Math.PI / 2), mat); disc.position.set(LAKE.x, LAKE.y, LAKE.z); ctx.solid(disc, { tag: 'glass' });
  const wood = ctx.stream.share(plainMat()), ice = ctx.stream.share(iceMat({ inner: 0.3, rim: 1.5, seam: 0.7 }));
  // Where the lake has pushed against its own shore.
  { const r = rng('ridge'), l: BufferGeometry[] = []; for (let i = 0; i < 150; i++) { const a = r() * 6.283; let rr = LAKE.r - 14 + r.range(-10, 14); if (i > 105) rr = 74 + r.range(0, 4) + (i % 9); const aa = i > 105 ? 2.1 + (i - 105) * 0.028 : a, x = LAKE.x + Math.cos(aa) * rr, z = LAKE.z + Math.sin(aa) * rr; if (Math.abs(x) < 9 || Math.hypot(x - ORGAN.x, z - ORGAN.z) < 34) continue; const s = r.range(1.2, 4.2); l.push(paint(at(new BoxGeometry(s, 0.22, s * r.range(0.5, 1), 2, 1, 2), x, LAKE.y + s * 0.2, z, aa, 1, r.range(-0.9, 0.9), r.range(-0.8, 0.8)), i % 3 ? '#2f78ac' : '#6fb6d6')); } const m = new Mesh(merge(l), ice); m.castShadow = true; ctx.solid(m, { tag: 'glass' }); }
  // A fishing hut on the ice, with its door open and its line still down.
  { const k = new Kit(), x = 118, z = -92; k.box(3.4, 0.14, 3.4, 0, 0, 0, '#5d4433').box(0.14, 2.6, 3.4, -1.7, 0, 0, '#6b2f2f').box(3.4, 2.6, 0.14, 0, 0, -1.7, '#6b2f2f').box(0.14, 2.6, 3.4, 1.7, 0, 0, '#6b2f2f').box(1.0, 2.6, 0.14, -1.2, 0, 1.7, '#6b2f2f').box(1.0, 2.6, 0.14, 1.2, 0, 1.7, '#6b2f2f').box(2.4, 0.16, 4.2, -1.0, 2.95, 0, '#b7cdee', { rz: 0.42 }).box(2.4, 0.16, 4.2, 1.0, 2.95, 0, '#b7cdee', { rz: -0.42 }).box(0.6, 0.45, 0.6, 0.9, 0.1, -0.9, '#7a5a40').cyl(0.4, 0.4, 0.04, -0.5, 0.14, -0.4, '#0a1a30', { seg: 14, loose: true }).cyl(0.03, 0.02, 1.7, -0.9, 0.2, -0.4, '#8a6a4c', { rz: -0.4, loose: true }).box(0.22, 0.3, 0.22, 1.2, 1.7, -1.4, '#ffb45e', { lit: true }); k.move(x, LAKE.y + 0.02, z, 0.6); const m = new Mesh(merge([...k.solid, ...k.lit]), wood); m.castShadow = true; ctx.solid(m, { tag: 'wood' }); ctx.add(new Mesh(merge(k.loose), wood)); lamps.push({ p: new Vector3(x, LAKE.y + 1.9, z), c: '#ffb464' }); }
  // The organ: pipes of ice, the way a lake would build one.
  const base = height(ORGAN.x, ORGAN.z), H = 58, IR = 5.2; const toLake = Math.atan2(LAKE.z - ORGAN.z, LAKE.x - ORGAN.x);
  const pipe = (r: number, h: number, seg: number, mouth: boolean) => { // A tube with a lip cut in it, open at the top.
    const P: number[] = [], C: number[] = [], add = (a: number[], b: number[], c: number[], d: number[], col: Color) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); C.push(col.r, col.g, col.b); } }, rows = Math.max(6, Math.round(h / 3)), c0 = new Color('#2a78b8'), c1 = new Color('#c2f0fb'), col = new Color(); const doorH = mouth ? 5.4 : h * 0.1, half = mouth ? 0.5 : 0.42, y0 = mouth ? 0 : h * 0.12; const ys = [0, y0, y0 + doorH, ...Array.from({ length: rows }, (_, i) => y0 + doorH + ((h - y0 - doorH) * (i + 1)) / rows)].filter((y, i, l) => !i || y > l[i - 1]);
    for (let i = 0; i < ys.length - 1; i++) for (let j = 0; j < seg; j++) { const a0 = (j / seg) * Math.PI * 2 - Math.PI, a1 = ((j + 1) / seg) * Math.PI * 2 - Math.PI, m = (a0 + a1) / 2; if (ys[i] >= y0 - 0.01 && ys[i + 1] <= y0 + doorH + 0.01 && Math.abs(m) < half) continue; const rr = (y: number) => r * (1 + 0.035 * Math.sin(y * 1.1) + (y > h - 2 ? 0.08 : 0)), v = (a: number, y: number, q: number) => [Math.cos(a) * q * rr(y), y, Math.sin(a) * q * rr(y)]; col.copy(c0).lerp(c1, Math.pow(ys[i + 1] / h, 1.5) * 0.85 + (j % 2) * 0.12); add(v(a0, ys[i], 1.09), v(a0, ys[i + 1], 1.09), v(a1, ys[i + 1], 1.09), v(a1, ys[i], 1.09), col); add(v(a1, ys[i], 1), v(a1, ys[i + 1], 1), v(a0, ys[i + 1], 1), v(a0, ys[i], 1), col); if (i === ys.length - 2) add(v(a0, h, 1), v(a1, h, 1), v(a1, h, 1.09), v(a0, h, 1.09), c1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals(); return g; };
  const pm = ctx.track(iceMat({ inner: 0.42, rim: 1.4, seam: 0.8, side: DoubleSide })), parts: BufferGeometry[] = [at(pipe(IR, H, 28, true), ORGAN.x, base - 0.1, ORGAN.z, -toLake)]; const row: [number, number, number][] = [[-1, 44, 3.5], [1, 47, 3.7], [-2, 33, 2.9], [2, 36, 3.1], [-3, 24, 2.4], [3, 27, 2.6], [-4, 17, 1.9], [4, 19.5, 2.1], [-5, 11.5, 1.5], [5, 13.5, 1.6]];
  row.forEach(([i, h, r]) => { const off = Math.sign(i) * (Math.abs(i) * 7.6 + 2.5), back = Math.abs(i) ** 1.6 * 1.9, x = ORGAN.x - Math.sin(toLake) * off + Math.cos(toLake) * back, z = ORGAN.z + Math.cos(toLake) * off + Math.sin(toLake) * back; parts.push(at(pipe(r, h, 16, false), x, Math.min(height(x, z), base) - 0.6, z, -toLake)); });
  const pipes = new Mesh(merge(parts), pm); pipes.castShadow = true; ctx.solid(pipes, { tag: 'glass' });
  // A walk round the top of the great pipe.
  const topY = base + H; { const ring: Vector3[] = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; ring.push(new Vector3(ORGAN.x + Math.cos(a) * (IR + 1.6), topY - 0.5, ORGAN.z + Math.sin(a) * (IR + 1.6))); } const m = new Mesh(ribbon(ring, { width: 2.9, thick: 0.9, color: '#6fb4d4', every: 1.5, crown: 0.16, ripple: 0.12 }), ice); ctx.solid(m, { tag: 'glass' }); }
  const lidG = new CylinderGeometry(IR + 0.3, IR + 0.3, 0.35, 24), lid = new Mesh(paint(lidG, '#bfeefa'), ice); lid.position.set(ORGAN.x, topY + 0.1, ORGAN.z); const lidC = ctx.physics.add(ctx.add(lid), { tag: 'glass' }); lidC.colliders[0].enabled = false; lid.scale.setScalar(0.001);
  let lift = 0, mode = 0, next = 1, k = 1, energy = 0.4, centre = false; const c = new Vector3(ORGAN.x, 0, ORGAN.z), inside = (p: Vector3) => Math.hypot(p.x - c.x, p.z - c.z) < IR && p.y > base - 2 && p.y < topY;
  caller.claims.push((p) => { if (!inside(p)) return false; lift = 7; const a = ctx.audio, t = a.now; [38, 50, 57, 62, 66, 69].forEach((n, i) => { a.note(midi(n), { at: t + i * 0.09, dur: 4.6, type: 'sine', gain: 0.16, attack: 0.5, release: 1.2, to: a.sfx, reverb: 0.8 }); a.note(midi(n) * 2, { at: t + i * 0.09, dur: 4.4, type: 'triangle', gain: 0.04, attack: 0.7, release: 1.2, to: a.sfx, reverb: 0.8 }); }); a.hit({ dur: 5, attack: 0.8, cutoff: 900, gain: 0.3 }); return true; });
  caller.onCall.push((cl) => { const d = Math.hypot(cl.at.x - LAKE.x, cl.at.z - LAKE.z); if (d < LAKE.r + 40) { mode = k > 0.5 ? next : mode; next = Math.abs(caller.lastNote) % MODES.length; if (next === mode) next = (next + 1) % MODES.length; k = 0; energy = 1.9; if (d < 22 && !centre) { centre = true; const a = ctx.audio, t = a.now; [62, 65, 69, 74, 77].forEach((n, i) => sing(a, midi(n), { at: t + 1.6 + i * 0.35, dur: 2.6 - i * 0.35, vowel: 'oo', to2: 'ah', gain: 0.13, reverb: 0.95, to: a.sfx, pan: (i % 2 ? 1 : -1) * 0.6 })); ctx.hud.note('You sang one note. The lake has given back five.', 7); ctx.secret('lake', 'The lake knows your voice'); } } });
  voices.verse('organ', new Vector3(ORGAN.x, topY + 5.6, ORGAN.z), '#62b8ff', 'The fourth verse. From up here the lake is a page, and you can read it.', onVerse);
  ([['l1', 118, -92, 'whisper', '“They only bite if you don’t want them to.”'], ['l2', 96, -190, 'child', '“I can see my own feet from underneath!”'], ['l3', 210, -96, 'laugh', 'Somebody falling over on the ice, not hurt.'], ['l4', 236, -232, 'glass', 'The lake itself, in the first hard week of the year.'], ['l5', 290, -190, 'accordion', 'Somebody trying to play along with the organ.']] as const).forEach(([id, x, z, s, t]) => voices.add(id, [x, LAKE.y + (id === 'l1' ? 1.75 : 1.9), z], s, t, { s: id === 'l1' ? 0.6 : 1 }));
  return { base, topY, lid, liftNow: () => lift, update(dt: number) {
    k = Math.min(1, k + dt / 1.8); energy += (0.12 + level() * 0.55 - energy) * Math.min(1, dt * 0.9); mat.uniforms.a.value.set(...MODES[mode]); mat.uniforms.b.value.set(...MODES[next]); mat.uniforms.k.value.set(smooth(0, 1, k), energy, 0, 0); ctx.env.color('auroraColor', mat.uniforms.aur.value).multiplyScalar(ctx.env.value('aurora'));
    pm.u.hI.value.x = 0.34 + level() * 0.35 + (lift > 0 ? 0.9 : 0); const p = ctx.player, q = p.position, on = lidC.colliders[0].enabled; if (lift > 0) { lift -= dt; if (!ctx.game.inTrain && inside(q) || (Math.hypot(q.x - c.x, q.z - c.z) < IR + 0.5 && q.y >= topY && q.y < topY + 4 && !on)) { if (q.y < topY + 1.1) { p.grounded = false; p.velocity.y += (15 - p.velocity.y) * Math.min(1, dt * 4); p.velocity.x += (c.x - q.x) * dt * 5; p.velocity.z += (c.z - q.z) * dt * 5; if (p.grounded || q.y < base + 1.4) p.launch(new Vector3(0, 7, 0)); lift = Math.max(lift, 0.3); } else { lidC.colliders[0].enabled = true; p.velocity.y = Math.min(p.velocity.y, 3.5); lift = 0; } } }
    if (on && q.y < topY - 3) lidC.colliders[0].enabled = false; const s = lid.scale.x; lid.scale.setScalar(Math.max(0.001, s + ((on ? 1 : 0.001) - s) * Math.min(1, dt * 7)));
  } };
}
