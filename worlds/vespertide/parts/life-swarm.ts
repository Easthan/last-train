/** Bell jellies, shoals, sextons and tapers: everything that drifts, turns and glitters. All of it lives in vertex shaders. */
import { Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3, Vector4 } from 'three';
import { rng, damp, type V3 } from '../../../src/core';
import type { Kit, Part } from '../kit';
import { height, nearTrack } from '../layout';
import { inAir } from '../sea';
import { OUT_GLSL, Sculpt, identity, wetLife } from './life-wet';

const PEACH = '#ffb08a', GOLD = '#ffe0a0', SEAG = '#8ff0c8', ROSE = '#e878b8';
// ------------------------------------------------------------------ bell jellies
function jelly(hi: boolean, fine: boolean) {
  const s = new Sculpt(), n = fine ? 32 : hi ? 16 : 11, fq = fine ? 1 : 0.32, prof = (u: number) => [Math.pow(Math.sin(u * Math.PI * 0.5), 0.62) * (0.74 + 0.30 * Math.pow(u, 5)), 0.98 * Math.pow(Math.cos(u * Math.PI * 0.5), 0.8) + 0.16 * Math.exp(-((u / 0.16) ** 2))];
  s.grid(fine ? 13 : hi ? 7 : 6, n, (u, v) => { const a = v * Math.PI * 2, [r, y] = prof(u), rib = 1 + 0.05 * Math.cos(a * 8) * u, lip = u > 0.99 ? 0.05 * Math.cos(a * 8) : 0; return [Math.sin(a) * r * rib, y + lip, Math.cos(a) * r * rib, '#ffffff', [0, u, a, 0]]; });
  s.grid(fine ? 10 : 5, fine ? 20 : 6, (u, v) => { const a = v * Math.PI * 2, r = 0.3 * Math.sin(u * Math.PI) * (1 + 0.3 * Math.cos(a * 4)), y = 0.78 - u * 0.6; return [Math.sin(a) * r, y, Math.cos(a) * r, '#ffffff', [1, u, a, 0]]; });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; s.grid(fine ? 36 : hi ? 9 : 7, fine ? 4 : 2, (u, v) => { const w = (v - 0.5) * 2, fr = w * (0.30 * (1 - u * 0.55)) * (1 + 0.5 * Math.sin(u * 34 * fq + i)), k = 0.2 + 0.1 * Math.sin(u * 5); return [Math.sin(a) * k + Math.cos(a) * fr, 0.22 - u * 3.1, Math.cos(a) * k - Math.sin(a) * fr + 0.12 * Math.sin(u * 30 * fq + i * 2) * Math.abs(w), '#ffffff', [2, u, a, w]]; }); }
  const m = fine ? 16 : hi ? 11 : 6; for (let i = 0; i < m; i++) { const a = ((i + 0.5) / m) * Math.PI * 2; s.grid(fine ? 14 : 5, 1, (u, v) => { const w = (v - 0.5) * 0.045 * (1 - u * 0.6); return [Math.sin(a) * 1.0 + Math.cos(a) * w, -u * (2.3 + 0.8 * Math.sin(i * 2.7)), Math.cos(a) * 1.0 - Math.sin(a) * w, '#ffffff', [3, u, a, 0]]; }); }
  return s.geometry();
}
async function buildJellies(k: Kit) {
  const { ctx } = k, hi = ctx.quality === 'high', R = rng('vt-jellies'), cols: { x: number; z: number; y0: number; y1: number; n: number; big: number }[] = [];
  // Processions people will meet: over the station, down the city, round Vesper. The rest find open water themselves.
  const fixed: [number, number, number, number, number, number][] = [[58, -40, -20, 118, 9, 1], [74, -92, -18, 130, 7, 1.3], [40, 12, 2, 120, 6, 0.8], [98, 46, -40, 110, 9, 1.2], [262, 78, -170, 40, 8, 1.6], [168, -62, -76, 60, 7, 1.1], [184, 120, -165, 90, 9, 1.5], [150, -300, -150, 40, 7, 1.2], [-104, -8, 104, 230, 8, 0.9], [-60, -150, 100, 220, 6, 0.8]];
  for (const [x, z, y0, y1, n, big] of fixed) cols.push({ x, z, y0: Math.max(y0, height(x, z) + 3), y1, n, big });
  for (let t = 0; t < 70 && cols.length < 14; t++) { const x = 130 + R() * 160, z = -330 + R() * 640, y0 = height(x, z) + 4, y1 = y0 + 90 + R() * 90; let ok = Math.hypot(x - 220, z) > 42; for (let y = y0; ok && y < y1; y += 14) ok = !nearTrack([x, y, z], 17); if (ok) cols.push({ x, z, y0, y1, n: 7, big: 1.2 }); if (t % 4 === 0) await ctx.breathe(); }
  const A: number[] = [], B: number[] = [], C: number[] = [], pal = [PEACH, PEACH, GOLD, GOLD, SEAG, SEAG, SEAG, ROSE].map((c) => new Color(c));
  for (const c of cols) { const n = Math.max(2, Math.round(c.n * (hi ? 1 : 0.42))); for (let i = 0; i < n; i++) { const giant = i === 0 && c.big >= 1.2, sz = giant ? 3 + R() * 1.6 : 0.42 + Math.pow(R(), 2.0) * 2.3 * c.big, a = R() * 6.28, r = 2 + R() * 13; A.push(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, (i + R() * 0.6) / n, sz); B.push(c.y0, c.y1, (0.55 + R() * 0.5) / (c.y1 - c.y0), R() * 6.28); const col = pal[Math.min(7, Math.floor(R() * 8))]; C.push(col.r, col.g, col.b); } }
  const m = wetLife(new MeshLambertMaterial({ side: DoubleSide, transparent: true, depthWrite: false }), {
    key: 'jelly', light: true, vDecl: `attribute vec4 aL; attribute vec4 iA; attribute vec4 iB; attribute vec3 iC; varying vec4 vE; varying vec3 vC; varying float vK; ${OUT_GLSL}`, fDecl: 'varying vec4 vE; varying vec3 vC; varying float vK;',
    vertex: /* glsl */ `float S = iA.w, t = vtTime, ph = iB.w; float f = fract(iA.z + t * iB.z), beat = t * 2.3 / (0.55 + sqrt(S)) + ph; float k = pow(0.5 + 0.5 * sin(beat), 2.0), k2 = pow(0.5 + 0.5 * sin(beat - 0.9), 2.0);
      vec3 c = vec3(iA.x, mix(iB.x, iB.y, f), iA.y); c.x += sin(f * 9.0 + ph) * 4.0; c.z += cos(f * 7.0 + ph) * 4.0; c.y += k2 * 0.25 * S; S *= smoothstep(0.0, 0.06, f) * (1.0 - smoothstep(0.92, 1.0, f));
      vec3 c1 = lfOut(c, S * 1.25 + 0.6, 7.0); vec3 push = c1 - c; float pressed = clamp(length(push) * 0.12, 0.0, 1.0); c = c1; vec3 q = transformed, nn = normal; vE = aL; vC = iC; vK = k;
      if (aL.x < 0.5) { float u = aL.y; q.xz *= 1.0 - 0.24 * k * u * u + 0.07 * k2 * (1.0 - u); q.y *= 1.0 + 0.16 * k; }
      else if (aL.x < 1.5) { q *= 1.0 + 0.1 * k2; }
      else { float l = aL.y; if (aL.x > 2.5) q.xz *= 1.0 - 0.24 * k * (1.0 - l); q.y *= 1.0 + 0.1 * k2; float w = t * 1.1 - l * 4.2 + ph; q.x += (sin(w) * 0.34 + sin(w * 1.7 + aL.z) * 0.14) * l; q.z += (cos(w * 0.86) * 0.34 + cos(w * 1.5 + aL.z * 2.0) * 0.14) * l; nn = normalize(vec3(sin(aL.z), 0.2, cos(aL.z))); }
      float tl = 0.22 * sin(t * 0.21 + ph), ct = cos(tl), st = sin(tl); q.xy = mat2(ct, st, -st, ct) * q.xy; nn.xy = mat2(ct, st, -st, ct) * nn.xy; transformed = c + q * S; vNormal = normalize(mat3(viewMatrix) * nn); vtM = mat4(1.0);`,
    fragment: /* glsl */ `vec3 vv = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normalize(vNormal), vv)), 1.7); vec3 col = vC; float a = 0.0, e = 0.0;
      if (vE.x < 0.5) { float rib = pow(abs(cos(vE.z * 4.0)), 18.0), band = (1.0 - smoothstep(0.0, 0.05, abs(vE.y - 0.82))) + (1.0 - smoothstep(0.0, 0.03, abs(vE.y - 0.74))) * 0.6, dots = 1.0 - smoothstep(0.1, 0.35, length(vec2(fract(vE.z * 2.5465) - 0.5, (vE.y - 0.93) * 9.0))); a = 0.13 + 0.62 * fr + 0.3 * rib * vE.y + 0.4 * band; e = 0.34 + 0.75 * fr + 0.35 * rib + 0.5 * band + dots * (1.2 + vK * 1.6); a += dots * 0.6; col = mix(col, vec3(1.0, 0.95, 0.82), 0.35 * fr + 0.4 * dots); }
      else if (vE.x < 1.5) { float lobe = 0.5 + 0.5 * cos(vE.z * 4.0); a = 0.3 + 0.45 * fr; e = 0.35 + 0.5 * vK * lobe + 0.75 * fr; col = mix(col, vec3(1.0, 0.78, 0.45), 0.4); }
      else if (vE.x < 2.5) { float ed = smoothstep(0.55, 1.0, abs(vE.w)); a = (0.34 + 0.45 * ed) * (1.0 - 0.85 * vE.y); e = 0.5 + 0.7 * ed; }
      else { a = 0.55 * (1.0 - vE.y); e = 0.7; }
      gl_FragColor.rgb = gl_FragColor.rgb * col * 0.4 + mix(col, col * col, 0.4) * e * vec3(1.25, 0.95, 0.9); gl_FragColor.a = clamp(a, 0.0, 0.96);`,
  });
  // The dozen largest are cut finer: people swim right up to those.
  const N = A.length / 4, order = Array.from({ length: N }, (_, i) => i).sort((a, b) => A[b * 4 + 3] - A[a * 4 + 3]), big = hi ? 9 : 3;
  for (const [ids, fine] of [[order.slice(0, big), true], [order.slice(big), false]] as [number[], boolean][]) { const g = jelly(hi, fine && hi), pick = (a: number[], w: number) => new InstancedBufferAttribute(new Float32Array(ids.flatMap((i) => a.slice(i * w, i * w + w))), w); g.setAttribute('iA', pick(A, 4)); g.setAttribute('iB', pick(B, 4)); g.setAttribute('iC', pick(C, 3)); const im = identity(new InstancedMesh(g, m, ids.length)); im.renderOrder = 13; im.name = fine ? 'jellies-great' : 'jellies'; im.userData.noCollide = true; ctx.add(im); }
}
// ------------------------------------------------------------------ shoals
function buildShoals(k: Kit): Part {
  const { ctx } = k, hi = ctx.quality === 'high', R = rng('vt-shoals'), s = new Sculpt();
  // A willow leaf with a face: nose, shoulders, waist, forked tail.
  const v = (x: number, y: number, z: number, c = '#e6ecec', e = 0) => s.v(x, y, z, c, [z, e, 0, 0]);
  for (const x of [-1, 1]) { const a = v(0, 0, 0.5, '#b9c4c0'), t = v(0, 0.135, 0.12, '#5f8a8c'), b = v(0, -0.12, 0.1, '#fff4dc'), m = v(x * 0.052, 0.0, 0.14, '#ffffff', 1), w = v(0, 0.0, -0.32, '#cfe0dc'); const f = (p: number, q: number, r: number) => (x > 0 ? s.tri(p, q, r) : s.tri(p, r, q)); f(a, m, t); f(a, b, m); f(t, m, w); f(m, b, w); }
  { const w = v(0, 0, -0.28), u = v(0, 0.15, -0.52, '#e0b888'), d = v(0, -0.15, -0.52, '#e0b888'), c = v(0, 0, -0.41); s.tri(w, u, c); s.tri(w, c, d); }
  const g = s.geometry(), per = hi ? 960 : 330, K = 4, n = per * K, A = new Float32Array(n * 4), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { A.set([R(), Math.pow(R(), 0.6), R(), R()], i * 4); B.set([i % K, 0.62 + 0.5 * R()], i * 2); }
  g.setAttribute('iA', new InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new InstancedBufferAttribute(B, 2));
  const U = { shC: { value: Array.from({ length: K }, () => new Vector4()) }, shV: { value: Array.from({ length: K }, () => new Vector4()) } };
  const m = wetLife(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
    key: 'shoal', uniforms: U, fDecl: 'varying float vF;', vDecl: /* glsl */ `attribute vec4 aL; attribute vec4 iA; attribute vec2 iB; uniform vec4 shC[${K}]; uniform vec4 shV[${K}]; varying float vF; ${OUT_GLSL}
      vec3 shP(float dt, out float wave){ int i = int(iB.x + 0.5); vec4 C = shC[i], V = shV[i]; float t = vtTime + dt; float rad = mix(1.5, 10.0, iA.y) * C.w; float a = iA.x * 6.2832 + t * (5.2 / (rad + 5.0)) ; vec3 d = normalize(V.xyz + vec3(1e-3, 0.0, 0.0)), sd = normalize(vec3(-d.z, 0.0, d.x));
        float y = (iA.z - 0.5) * (3.0 + 6.0 * iA.w) * C.w; float fold = sin(a * 2.0 + t * 0.35) * 3.6 + sin(a - t * 0.5 + rad * 0.3) * 2.4; vec3 o = d * cos(a) * rad * 2.1 + sd * sin(a) * rad * (0.75 + 0.35 * sin(t * 0.27 + iB.x)) + vec3(0.0, y + fold * C.w, 0.0);
        o += 0.5 * sin(o.yzx * 0.7 + t * vec3(1.3, 1.1, 0.9)); float burst = pow(0.5 + 0.5 * sin(t * 0.31 + iB.x * 1.9), 24.0); o *= 1.0 + 0.75 * burst; vec3 p = C.xyz + V.xyz * dt + o; wave = sin(dot(o, vec3(0.22, 0.34, 0.17)) - t * 2.1 + iA.w * 0.9);
        p = lfOut(p, 0.7 + 0.8 * iA.w, 5.0); vec3 me = p - vtMe - vec3(0.0, 1.2, 0.0); float l = length(me); p += me / max(l, 0.2) * 5.0 * exp(-l * l / 18.0); return p; }`,
    vertex: /* glsl */ `float wv, w2; vec3 p = shP(0.0, wv), p2 = shP(0.12, w2), T = normalize(p2 - p + vec3(1e-4)); float sz = iB.y; vec3 q = transformed; float sp = 9.0 + iA.w * 4.0; q.x += sin(vtTime * sp - q.z * 5.0 + iA.x * 40.0) * 0.07 * (0.5 - q.z);
      vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), T)), Y = cross(T, X); float rl = wv * 0.9 + (iA.w - 0.5) * 0.5, c = cos(rl), s = sin(rl); mat3 F = mat3(X * c + Y * s, Y * c - X * s, T); transformed = p + F * q * sz; vec3 nw = F * normal; vNormal = normalize(mat3(viewMatrix) * nw); vtM = mat4(1.0);
      vF = pow(max(0.0, wv * 0.5 + 0.5), 10.0) * (0.35 + 0.65 * abs(nw.y)) + 0.12;`,
    fragment: `gl_FragColor.rgb = gl_FragColor.rgb * 1.15 + vColor.rgb * vF * vec3(1.6, 1.25, 1.05);`,
  });
  const im = identity(new InstancedMesh(g, m, n)); im.name = 'shoals'; im.userData.noCollide = true; ctx.add(im);
  // Each shoal's own round. The first streams past the station's air; the second round the first bells of the city.
  const way: ((t: number, o: Vector4) => void)[] = [
    (t, o) => { const a = t * 0.075 + 0.4; o.set(48 + 46 * Math.cos(a), 24 + 20 * Math.sin(a * 2 + 0.5), -44 + 74 * Math.sin(a), 1); },
    (t, o) => { const a = -t * 0.07; o.set(98 + 38 * Math.cos(a), -2 + 16 * Math.sin(a * 1.5), -20 + 78 * Math.sin(a), 0.95); },
    (t, o) => { const a = t * 0.06 + 2; o.set(214 + 36 * Math.cos(a), -160 + 10 * Math.sin(a * 0.7), 116 + 92 * Math.sin(a), 1.25); },
    (t, o) => { const a = -t * 0.065 + 1; o.set(-92 + 48 * Math.cos(a), 148 + 14 * Math.sin(a * 2), -26 + 88 * Math.sin(a), 1.1); },
  ];
  (ctx as unknown as { vtShoal: unknown }).vtShoal = U.shC.value; const b = new Vector4(); const swish = ctx.audio.bed({ type: 'bandpass', cutoff: 2600, q: 0.8, gain: 0 }); let hiss = 0;
  return { update(dt, t) { let near = 1e9; const f = ctx.focus; for (let i = 0; i < K; i++) { const c = U.shC.value[i]; way[i](t, c); way[i](t + 0.5, b); const w = U.shV.value[i]; w.set((b.x - c.x) * 2, (b.y - c.y) * 2, (b.z - c.z) * 2, 0); near = Math.min(near, Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z)); } hiss = damp(hiss, near < 45 ? 0.035 * (1 - near / 45) : 0, 2, dt); swish.gain.value = hiss; } };
}
// ------------------------------------------------------------------ sextons: slow cloaked rays that keep the hours
function buildSextons(k: Kit) {
  const { ctx } = k, hi = ctx.quality === 'high', s = new Sculpt(), ink = new Color('#1c2f3c'), pale = new Color('#d9cdb6'), gold = new Color('#e0b050'), c = new Color();
  const edge = (a: number) => { const f = Math.abs(a); return [0.62 - 0.5 * f - 0.25 * f * f, -0.55 - 0.16 * Math.sin(f * 9) * (1 - f) + 0.32 * f * f]; };
  for (const under of [0, 1]) s.grid(hi ? 22 : 14, hi ? 8 : 6, (u, v) => { const a = u * 2 - 1, [f, b] = edge(a), z = f + (b - f) * v, th = 0.13 * Math.pow(Math.max(0, 1 - a * a), 2) * Math.sin(Math.PI * Math.pow(v, 0.7)), y = under ? -th * 0.55 : th + 0.05 * Math.exp(-((a / 0.09) ** 2)) * Math.sin(Math.PI * v); if (under) c.copy(pale).lerp(ink, Math.pow(Math.abs(a), 3)); else c.copy(ink).lerp(gold, 0.55 * Math.exp(-(((v - 0.12) / 0.03) ** 2)) + 0.3 * Math.exp(-((Math.sin(a * 16 + v * 3) / 0.16) ** 2)) * v); return [a * 1.0, y, z, c, [a, v, under, 0]]; }, !under);
  s.grid(hi ? 14 : 8, 4, (u, v) => { const b = v * Math.PI * 2, r = 0.022 * (1 - u * 0.7); return [Math.sin(b) * r, Math.cos(b) * r, -0.5 - u * 1.7, ink, [0, 1 + u, 0, 0]]; });
  s.grid(5, 7, (u, v) => { const b = v * Math.PI * 2, p = Math.sin(u * Math.PI) * 0.034; return [Math.sin(b) * p, 0.02 - (u - 0.5) * 0.09, -2.2 + Math.cos(b) * p, '#ffd9a0', [0, 2, 0, 1]]; });
  for (const x of [-1, 1]) s.grid(5, 2, (u, v) => [x * (0.09 + 0.05 * u + (v - 0.5) * 0.05), 0.02 - 0.09 * u * u, 0.58 + 0.2 * u, c.copy(ink).lerp(gold, u * 0.6), [x * 0.1, 0, 0, 0]]);
  const g = s.geometry(), A: number[] = [], B: number[] = [], add = (x: number, y: number, z: number, r: number, sp: number, sz: number, ph: number) => { A.push(x, y, z, r); B.push(sp, sz, ph, 0); };
  for (let i = 0; i < 4; i++) add(220, -98 + i * 19, 0, 41 + i * 2.5, 0.055 * (i % 2 ? -1 : 1), 3.4 - i * 0.2, i * 1.7); add(150, -36, -40, 30, 0.07, 3, 1); add(150, -30, 60, 26, -0.075, 2.7, 2); add(72, 22, 110, 26, 0.08, 2.6, 0); if (hi) { add(-150, 160, 30, 34, 0.06, 3.1, 3); add(214, -150, 210, 46, -0.05, 3.8, 1); }
  const n = A.length / 4; g.setAttribute('iA', new InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new InstancedBufferAttribute(new Float32Array(B), 4));
  const m = wetLife(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
    key: 'sexton', light: true, vDecl: `attribute vec4 aL; attribute vec4 iA; attribute vec4 iB; varying vec4 vE; ${OUT_GLSL} vec3 sxP(float t){ float a = t * iB.x + iB.z; return lfOut(iA.xyz + vec3(cos(a) * iA.w, sin(t * 0.13 + iB.z) * 4.0, sin(a) * iA.w), iB.y * 1.2, 9.0); }`, fDecl: 'varying vec4 vE;',
    vertex: /* glsl */ `vec3 q = transformed, nn = normal; vE = aL; float a = abs(aL.x), w = vtTime * 0.95 + iB.z * 3.0 - a * 1.5; if (aL.y <= 1.0) { float A = 0.42 * a * a; q.y += sin(w) * A + 0.05 * sin(vtTime * 2.3 - aL.y * 6.0 + aL.x * 4.0) * aL.y * a; q.x *= 1.0 - 0.12 * a * a * sin(w) * sin(w); nn = normalize(nn + vec3(-sign(aL.x) * sin(w) * 0.84 * a, 0.0, 0.0) * sign(nn.y)); } else { float l = aL.y - 1.0; q.x += sin(vtTime * 0.9 - l * 3.5) * 0.24 * l; q.y += cos(vtTime * 0.7 - l * 3.0) * 0.16 * l; }
      vec3 p = sxP(vtTime), T = normalize(sxP(vtTime + 0.5) - p + vec3(1e-4)), X = normalize(cross(vec3(0.0, 1.0, 0.0), T)), Y = cross(T, X); float r = -0.42 * sign(iB.x), c = cos(r), s = sin(r); mat3 F = mat3(X * c + Y * s, Y * c - X * s, T); transformed = p + F * q * iB.y; vNormal = normalize(mat3(viewMatrix) * (F * nn)); vtM = mat4(1.0);`,
    fragment: `gl_FragColor.rgb = mix(gl_FragColor.rgb, vColor.rgb * (1.7 + 0.5 * sin(vtTime * 1.3 + vtP.x)), vE.w); gl_FragColor.rgb += vec3(0.3, 0.7, 0.65) * pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0) * 0.4;`,
  });
  const im = identity(new InstancedMesh(g, m, n)); im.name = 'sextons'; im.userData.noCollide = true; ctx.add(im);
}
// ------------------------------------------------------------------ tapers: small lamplighters, polite, always a little behind you
function buildTapers(k: Kit): Part {
  const { ctx } = k, hi = ctx.quality === 'high', s = new Sculpt(), c = new Color();
  s.grid(hi ? 22 : 10, hi ? 10 : 6, (u, v) => { const b = v * Math.PI * 2, r = (0.055 + 0.055 * Math.sin(Math.min(1, u * 1.35) * Math.PI)) * (1 - 0.75 * Math.max(0, u - 0.6) / 0.4) * Math.min(1, Math.sqrt(u * 14)), curl = Math.max(0, u - 0.62) / 0.38, a = curl * 4.6, cy = 0.37 - Math.min(u, 0.62) * 0.9 - Math.sin(a) * 0.11 * (1 - curl * 0.4), cz = (1 - Math.cos(a)) * 0.11 * (1 - curl * 0.4) + 0.04 * Math.sin(u * 6), rib = 1 + 0.1 * Math.cos(u * (hi ? 50 : 31)); c.set('#f0dcb4').lerp(new Color('#d9653a'), 0.5 + 0.5 * Math.sin(u * 30) > 0.72 ? 0.7 : u * 0.35); return [Math.sin(b) * r * rib, cy, cz + Math.cos(b) * r * rib, c, [0, u, b, 0]]; });
  s.grid(8, hi ? 10 : 6, (u, v) => { const b = v * Math.PI * 2, p = Math.sin(Math.pow(u, 0.75) * Math.PI) * 0.075; return [Math.sin(b) * p, 0.33 + Math.cos(b) * p * 0.8, -0.04 + u * 0.3, c.set('#f0dcb4').lerp(new Color('#d9653a'), u * 0.6), [0, 0, 0, 0]]; });
  for (const x of [-1, 1]) s.grid(3, 5, (u, v) => { const b = v * Math.PI * 2, r = 0.026 * Math.sin(u * 1.5); return [x * (0.055 + 0.026 * Math.cos(u * 1.5)), 0.35 + Math.sin(b) * r, 0.09 + Math.cos(b) * r, '#0a0d12', [0, 0, 0, 0]]; });
  for (const r of [0, Math.PI / 2]) s.grid(5, 2, (u, v) => { const w = (v - 0.5) * 0.17 * Math.sin(Math.PI * Math.pow(1 - u, 1.4)); return [Math.cos(r) * w, 0.355 + u * 0.4, 0.0 + Math.sin(r) * w, u < 0.4 ? '#ffe9b8' : '#ffb060', [1, u, 0, 1]]; });
  s.grid(4, 4, (u, v) => { const w = (v - 0.5); return [0, 0.12 - v * 0.24, -0.06 - u * 0.17 * (1 - w * w * 2), '#ffd9b0', [2, u, v, 0]]; });
  const site: V3[] = [[30, 6, 32], [78, -14, 62], [100, -40, 20], [-120, 112, -20], [150, -70, 30], [200, -170, 140], [60, -10, -70]], n = hi ? 7 + site.length * 2 : 5 + site.length, E = hi ? 7 : 5, g = s.geometry(), R = rng('vt-tapers');
  const m = wetLife(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), { key: 'taper', light: true, vDecl: 'attribute vec4 aL; varying vec4 vE;', fDecl: 'varying vec4 vE;', vertex: `vE = aL; float ph = vtBase.x * 0.7 + vtBase.z; if (aL.x > 1.5) transformed.x += sin(vtTime * 22.0 + aL.z * 5.0 + ph) * 0.05 * aL.y; else if (aL.x > 0.5) transformed.xz += vec2(sin(vtTime * 3.1 + aL.y * 4.0 + ph), cos(vtTime * 2.7 + aL.y * 3.0 + ph)) * 0.05 * aL.y;`, fragment: 'gl_FragColor.rgb = mix(gl_FragColor.rgb * 1.1, vColor.rgb * vColor.rgb * (1.9 + 0.35 * sin(vtTime * 4.0 + vtP.x * 5.0)), vE.w);' });
  const im = new InstancedMesh(g, m, n); im.frustumCulled = false; im.name = 'tapers'; im.userData.noCollide = true; ctx.add(im); const P = ctx.player, pos = Array.from({ length: n }, (_, i) => { const p = site[i % site.length]; return new Vector3(p[0] + R() * 6 - 3, Math.max(p[1], height(p[0], p[2]) + 2) + R() * 2, p[2] + R() * 6 - 3); }), home = pos.map((p) => p.clone()), vel = pos.map(() => new Vector3()), M = new Matrix4(), Q = new Quaternion(), UP = new Vector3(0, 1, 0), S = new Vector3(), f = new Vector3(), w = new Vector3(), old = new Vector3(), yaw = new Float32Array(n);
  for (let i = 0; i < n; i++) im.setMatrixAt(i, M.compose(pos[i], Q, S.setScalar(1)));
  return { update(dt, t) {
    P.forward(f); const swim = !P.aboard;
    for (let i = 0; i < n; i++) {
      const p = pos[i], v = vel[i], close = swim && p.distanceToSquared(P.position) < 260 * 260; if (i < E && swim && P.position.y < 320) { if (!close) { const h = home[i]; p.copy(P.position).addScaledVector(f, -14); p.x += Math.sin(i) * 6; p.y += 3 + i * 0.4; void h; } const a = -0.9 + (i / (E - 1)) * 1.8 + 0.2 * Math.sin(t * 0.3 + i), d = 4.8 + 1.4 * Math.sin(i * 2.4); w.set(f.x * Math.cos(a) - f.z * Math.sin(a), 0, f.z * Math.cos(a) + f.x * Math.sin(a)).normalize().multiplyScalar(d); w.x += P.position.x; w.z += P.position.z; w.y = P.position.y + 1.7 + 0.9 * Math.sin(t * 0.5 + i * 1.9); }
      else { if (!close) continue; const h = home[i], a = t * 0.25 + i * 2; w.set(h.x + Math.cos(a) * 3.5, h.y + Math.sin(t * 0.4 + i), h.z + Math.sin(a) * 3.5); }
      // They may not come into the air, so they wait along the skin of it.
      old.copy(p); w.sub(p); const l = w.length(); v.lerp(w.multiplyScalar(Math.min(1.6, 9 / Math.max(l, 0.01))), 1 - Math.exp(-2.2 * dt)); p.addScaledVector(v, dt); if (inAir(p, 0)) { for (const D of dome) if (D.w > 0.3) { const x = p.x - D.x, y = p.y - D.y, z = p.z - D.z, q = Math.hypot(x, y, z); if (q < D.w + 0.7 && q > 0.01) { const e = (D.w + 0.8) / q; p.set(D.x + x * e, D.y + y * e, D.z + z * e); } } }
      const h2 = Math.hypot(v.x, v.z), want = h2 > 0.7 ? Math.atan2(v.x, v.z) : Math.atan2(P.position.x - p.x, P.position.z - p.z); yaw[i] += Math.atan2(Math.sin(want - yaw[i]), Math.cos(want - yaw[i])) * (1 - Math.exp(-3 * dt)); im.setMatrixAt(i, M.compose(p, Q.setFromAxisAngle(UP, yaw[i]), S.setScalar(0.85 + 0.25 * Math.sin(i * 5)))); void old;
    }
    im.instanceMatrix.needsUpdate = true;
  } };
}
import { seaU } from '../sea';
const dome = seaU.vtDome.value;
void MeshBasicMaterial;
export async function buildSwarm(k: Kit): Promise<Part[]> { await buildJellies(k); await k.ctx.breathe(); const a = buildShoals(k); await k.ctx.breathe(); buildSextons(k); await k.ctx.breathe(); return [a, buildTapers(k)]; }
