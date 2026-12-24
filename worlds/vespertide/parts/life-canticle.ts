/** The Canticle: one long, slow, lantern-sided creature with a head like a bell-flower. It has carried people before. */
import { CatmullRomCurve3, Color, DoubleSide, Mesh, MeshLambertMaterial, Sphere, Vector3, Vector4 } from 'three';
import { clamp, damp, midi, smooth, type V3 } from '../../../src/core';
import type { Kit, Part } from '../kit';
import { height, inRail } from '../layout';
import { inAir, seaU } from '../sea';
import { Sculpt, wetLife } from './life-wet';

/** Round Vesper, past the Listener's shoulders and crown, down the city, out over the edge of the shelf, and home. */
const WAY: V3[] = [[220, -36, -74], [264, -56, -26], [262, -64, 34], [222, -62, 62], [186, -56, 44], [176.5, -50, 2], [186, -44, -40], [236, -42, -110], [262, -26, -200], [270, -10, -310], [266, 16, -404], [222, 46, -440], [166, 40, -420], [128, 30, -350], [118, 26, -250], [116, 32, -130], [108, 34, -20], [92, 46, 80], [36, 84, 150], [-46, 134, 150], [-94, 146, 60], [-88, 142, -40], [-24, 114, -112], [70, 62, -100], [150, 0, -88]];
const N = 33, LEN = 140, SP = LEN / (N - 1), SEAT = 19;
export const canticleBody = (d: number) => d < 22 ? 2.5 + 2.1 * smooth(0, 22, d) : 4.6 * Math.pow(Math.max(0, 1 - (d - 22) / 88), 0.72);

function sculpt(hi: boolean) {
  const body = new Sculpt(), veil = new Sculpt(), ink = new Color('#12303a'), pea = new Color('#1f6a68'), bone = new Color('#d8cbb0'), rose = new Color('#d98a6a'), c = new Color(), q = hi ? 1 : 0.55, n = (x: number) => Math.max(4, Math.round(x * q));
  // Body: ink above, peacock on the flanks, pleated bone below.
  body.grid(n(110), n(40), (u, v) => {
    const d = u * 109.5, a = v * Math.PI * 2, r = canticleBody(d), s = Math.sin(a), k = Math.cos(a), low = smooth(0.1, 0.75, -k), keel = Math.pow(Math.max(0, k), 7) * 0.1, pleat = low * 0.035 * Math.cos(a * 34) + 0.03 * Math.sin(d * 1.15) * (1 - low);
    c.copy(ink).lerp(pea, smooth(-0.5, 0.75, 0.6 - Math.abs(k)) * 0.8).lerp(bone, smooth(0.25, 0.7, -k)); const m = 1 + keel + pleat; return [s * r * m, k * r * 1.14 * m, -d, c, [0, 0, 0, 0]];
  });
  // Calyx: the bell of the head, ribbed, bronze-green at the root and bone at the lip.
  body.grid(n(20), n(54), (u, v) => { const a = v * Math.PI * 2, z = -1.5 + u * 10.5, r = 2.45 + 3.6 * Math.pow(u, 2.1) + 0.65 * Math.sin(u * Math.PI) , rib = 1 + 0.045 * Math.cos(a * 9) * smooth(0, 0.3, u); c.copy(ink).lerp(pea, smooth(0.05, 0.5, u)).lerp(bone, smooth(0.45, 1, u) * 0.85); return [Math.sin(a) * r * rib, Math.cos(a) * r * rib * 1.04, z, c, [4, u * 0.25, a, 0]]; });
  // Inside of the bell: a warm throat.
  body.grid(n(12), n(40), (u, v) => { const a = v * Math.PI * 2, z = 0.8 + u * 8.1, r = 0.3 + 5.5 * Math.pow(u, 1.25); c.set('#ffb27a').lerp(rose, smooth(0.1, 0.8, u)); return [Math.sin(a) * r, Math.cos(a) * r * 1.04, z, c, [4, u * 0.25, a, 0.62 * Math.pow(1 - u, 1.6) + 0.05]]; }, true);
  // Petals, two rows. They open when it sings.
  for (const [count, len, wide, z0, r0, tint, tw] of [[9, 9.5, 2.75, 8.6, 5.85, bone, 0], [9, 6.4, 1.75, 8.2, 4.5, rose, 0.35]] as const) for (let i = 0; i < count; i++) {
    const a0 = ((i + tw * 1.43) / count) * Math.PI * 2;
    body.grid(n(14), n(8), (u, v) => {
      const w = (v - 0.5) * 2, half = wide * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)), 0.75) * (u > 0.93 ? 0.55 : 1), ruf = 0.45 * u * w * w * Math.sin(u * 15 + i), out = r0 + (tw ? 1.5 : 3.4) * u * u + ruf * (tw ? 0.5 : 1) + (1 - w * w) * -0.55 * u, z = z0 + len * (u - 0.38 * Math.pow(u, 3)), a = a0 + (w * half) / (out + 0.6);
      c.copy(tint).lerp(i % 3 ? pea : rose, 0.5 * Math.pow(1 - u, 2)).lerp(ink, 0.45 * Math.pow(Math.abs(Math.sin(w * 6)), 12)); return [Math.sin(a) * out, Math.cos(a) * out, z, c, [4, 0.25 + 0.75 * u, a, 0.16 * smooth(0.75, 1, u) + (tw ? 0.1 : 0)]];
    });
  }
  // Stamens with lit tips.
  for (let i = 0; i < 17; i++) { const a = i * 2.4, rr = 0.5 + 1.5 * Math.sqrt(i / 17), L = 11 + 3.5 * Math.sin(i * 1.9); body.grid(n(9), 3, (u, v) => { const b = v * Math.PI * 2, t = 0.09 * (1 - u * 0.4), r = rr * (0.4 + 1.5 * u * u); return [Math.sin(a) * r + Math.sin(b) * t, Math.cos(a) * r + Math.cos(b) * t, 2 + u * L, '#e8b98a', [4, 0.1 + u * 0.5, a, 0.15]]; }); lamp(Math.sin(a) * rr * 1.9, Math.cos(a) * rr * 1.9, 2 + L, 0.34, 0.5, '#ffb468', [4, 0.6, a, 1]); }
  function lamp(x: number, y: number, z: number, r: number, h: number, color: string, e: number[]) { body.grid(hi ? 5 : 3, hi ? 7 : 5, (u, v) => { const b = v * Math.PI * 2, p = Math.sin(u * Math.PI) * (0.75 + 0.35 * u); return [x + Math.sin(b) * p * r, y + (0.5 - u) * 2 * h, z + Math.cos(b) * p * r, color, e, 0.7 + 0.6 * Math.sin(u * Math.PI)]; }); }
  // Lanterns: two rows a side, each a little bell-shaped sac hung under a dark lid.
  for (const side of [-1, 1]) for (let row = 0; row < 2; row++) { const m = Math.round((row ? 21 : 30) * (hi ? 1 : 0.7)); for (let i = 0; i < m; i++) { const d = 7 + (i + row * 0.5) * (92 / m), r = canticleBody(d), a = row ? 2.02 : 1.33, sz = (0.2 + 0.085 * r) * (row ? 0.72 : 1.1), x = side * Math.sin(a) * r * 1.05, y = Math.cos(a) * r * 1.2; lamp(x + side * sz * 0.35, y - sz * 0.5, -d, sz, sz * 1.25, row ? '#8fe6c0' : i % 5 === 2 ? '#ffe2a0' : '#ffb98a', [0, 0, 0, 1]); body.grid(2, hi ? 7 : 5, (u, v) => { const b = v * Math.PI * 2; return [x + side * sz * 0.35 + Math.sin(b) * u * sz * 1.35, y + sz * (0.95 - 0.75 * u * u), -d + Math.cos(b) * u * sz * 1.35, '#0f2a30', [0, 0, 0, 0]]; }); } }
  // Somebody made it a harness, long ago: two bands, a worn grip, five small bells.
  for (const d of [16.6, 20.6]) body.grid(n(50), 4, (u, v) => { const a = u * Math.PI * 2, r = canticleBody(d), k = Math.cos(a), h = [0, 0.1, 0.13, 0.1, 0][Math.round(v * 4)]; return [Math.sin(a) * (r + h), k * (r * 1.14 + h) + Math.pow(Math.max(0, k), 7) * 0.1 * r * 1.14, -d - (v - 0.5) * 0.5, v > 0.2 && v < 0.8 ? '#a8542e' : '#6b3a26', [0, 0, 0, 0.004]]; });
  for (const x of [-1, 1]) body.grid(hi ? 44 : 14, 6, (u, v) => { const b = v * Math.PI * 2, r = canticleBody(16.6 + u * 4), t = 0.036 * (1 + 0.16 * Math.cos(b * 3 + u * 60)), h = r * 1.235 + 0.02 + Math.pow(Math.sin(u * Math.PI), 0.6) * 0.3; return [x * (0.5 + 0.1 * Math.sin(u * Math.PI)) + Math.sin(b) * t, h + Math.cos(b) * t, -(16.6 + u * 4), Math.cos(b * 3 + u * 60) > 0 ? '#f0d2a4' : '#9a5c38', [0, 0, 0, 0.004]]; });
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.34, r = canticleBody(16.6), x = Math.sin(a) * (r + 0.2), y = Math.cos(a) * (r * 1.24 + 0.1) - Math.abs(i - 2) * 0.12; body.grid(7, 14, (u, v) => { const b = v * Math.PI * 2, q2 = 0.07 + 0.16 * Math.pow(u, 0.6) + 0.08 * u ** 6; return [x + Math.sin(b) * q2, y + 0.2 - u * 0.34, -16.05 + Math.cos(b) * q2, v > 0.45 && v < 0.6 ? '#ffc07a' : '#c9742f', [0, 0, 0, 0.004]]; }); }
  // Eyes: dark, wet, with a gold rim, deep under a heavy lid.
  for (const s of [-1, 1]) {
    body.grid(n(10), n(14), (u, v) => { const b = v * Math.PI * 2, p = u * Math.PI * 0.55, r = 0.82; c.set(u < 0.42 ? '#05080c' : u < 0.6 ? '#e0b050' : '#1a2b2c'); return [s * (2.75 + Math.cos(p) * r * 0.75), 1.05 + Math.sin(b) * Math.sin(p) * r, -3.2 + Math.cos(b) * Math.sin(p) * r * 1.2, c, [0, 0, 0, u > 0.42 && u < 0.6 ? 0.3 : 0]]; }, s > 0);
    body.grid(6, n(14), (u, v) => { const b = (v - 0.5) * 3.5, r = 0.86 + u * 0.75; return [s * (3.2 - u * u * 0.9 + (1 - u) * 0.12), 1.12 + Math.cos(b) * r * (0.75 + 0.2 * u), -3.2 + Math.sin(b) * r * 1.3, c.copy(ink).lerp(pea, u), [0, 0, 0, 0]]; });
    lampEye(s);
  }
  function lampEye(s: number) { body.grid(3, 6, (u, v) => { const b = v * Math.PI * 2, r = 0.12 * u; return [s * 3.39, 1.32 + Math.sin(b) * r, -2.98 + Math.cos(b) * r, '#ffffff', [0, 0, 0, 0.7]]; }); }
  // Veils. aL = across 0..1, width, side, kind (1 side veil, 2 crest, 3 streamer).
  const wide = (d: number) => (15.5 * Math.exp(-(((d - 25) / 12) ** 2)) + 8.5 * Math.exp(-(((d - 62) / 17) ** 2)) + 5 * Math.exp(-(((d - 92) / 12) ** 2))) * smooth(9, 17, d);
  for (const s of [-1, 1]) veil.grid(n(150), n(9), (u, v) => { const d = 9 + u * 100, w = wide(d), r = canticleBody(d) * 0.94, scal = 1 + 0.09 * Math.sin(d * 0.95) * v; c.copy(pea).lerp(rose, smooth(0.45, 1, v) * 0.75).lerp(bone, smooth(0.8, 1, v) * 0.6); return [s * (r + w * v * scal), 0.4 + r * 0.2, -(d + v * v * w * 0.8), c, [v, w, s, 1]]; });
  veil.grid(n(110), n(5), (u, v) => { const d = 27 + u * 82, w = (1.2 + 3.6 * Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.7) * smooth(0, 0.06, u) * (1 - 0.7 * u), r = canticleBody(d) * 1.2; c.copy(pea).lerp(rose, v * 0.8); return [0, r + w * v, -(d + v * v * w * 0.9), c, [v, w, 0, 2]]; });
  for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI * 2, L = 26 + 5 * Math.sin(i * 2.3); veil.grid(n(34), n(4), (u, v) => { const w = (v - 0.5) * (1 - u) * 3.4 * (0.5 + Math.sin(u * 2.6)), r = 0.5 + 3.6 * u; c.copy(pea).lerp(i % 2 ? rose : bone, 0.35 + 0.5 * u); return [Math.sin(a) * r + Math.cos(a) * w, Math.cos(a) * r - Math.sin(a) * w, -(103 + u * L), c, [u, 1.5, a, 3]]; }); }
  return [body.geometry(), veil.geometry()];
}

export function buildCanticle(k: Kit): Part & { head: Vector3; info: () => object } {
  const { ctx } = k, hi = ctx.quality === 'high', P = ctx.player;
  const U = { cS: { value: Array.from({ length: N }, () => new Vector4()) }, cK: { value: new Vector4(0, 0, 0, 0) } }; // cK: song, bloom, veils furled, -
  const DECL = /* glsl */ `
    attribute vec4 aL; uniform vec4 cS[${N}]; uniform vec4 cK; varying vec3 vL; varying vec4 vE;
    vec3 cP(float d, out vec3 T, out float roll){ float x = clamp(d / ${SP.toFixed(4)}, 0.0, ${(N - 1.001).toFixed(3)}); int i = int(floor(x)); float f = x - float(i); vec4 a = cS[max(i - 1, 0)], b = cS[i], c = cS[min(i + 1, ${N - 1})], e = cS[min(i + 2, ${N - 1})];
      vec4 q = 0.5 * (2.0 * b + (c - a) * f + (2.0 * a - 5.0 * b + 4.0 * c - e) * f * f + (3.0 * b - a - 3.0 * c + e) * f * f * f); T = -normalize(0.5 * ((c - a) + 2.0 * (2.0 * a - 5.0 * b + 4.0 * c - e) * f + 3.0 * (3.0 * b - a - 3.0 * c + e) * f * f).xyz); roll = q.w; return q.xyz + T * max(-d, 0.0); }
    mat3 cF(vec3 T, float roll){ vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), T)), Y = cross(T, X); float c = cos(roll), s = sin(roll); return mat3(X * c + Y * s, Y * c - X * s, T); }`;
  const PLACE = /* glsl */ `vec3 T; float roll; vec3 c0 = cP(-q.z, T, roll); mat3 F = cF(T, roll); transformed = c0 + F * vec3(q.xy, 0.0); vNormal = normalize(mat3(viewMatrix) * (F * nn));`;
  const body = wetLife(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
    key: 'canticle', light: true, uniforms: U, vDecl: DECL, fDecl: 'varying vec3 vL; varying vec4 vE; uniform vec4 cK;',
    vertex: `vec3 q = position, nn = normal; vL = q; vE = aL; if (aL.x > 3.5) { float o = (cK.y - 0.35 + 0.06 * sin(vtTime * 0.8 + aL.z * 3.0)) * aL.y * aL.y; float r = length(q.xy); q.xy *= 1.0 + o * 0.62; q.z -= o * 4.2 * aL.y; q.xy += normalize(q.xy + 1e-4) * sin(vtTime * 1.4 + aL.z * 9.0 + aL.y * 4.0) * 0.22 * aL.y; } ${PLACE}`,
    fragment: /* glsl */ `float d = -vL.z; float an = atan(vL.x, vL.y); vec3 vv = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normalize(normal), vv)), 2.4);
      if (vE.x < 3.5 && vE.w < 0.002) { float dist = length(vViewPosition);
        vec2 sc = vec2(d * 4.6, an * 24.0); sc.x += 0.5 * mod(floor(sc.y), 2.0); vec2 sf = fract(sc) - vec2(0.5, 0.5); float lip = length(vec2(sf.x * 0.9 + 0.32, sf.y)); float plate = smoothstep(0.3, 0.62, lip) - 1.3 * smoothstep(0.6, 0.72, lip); gl_FragColor.rgb *= 1.0 + 0.45 * plate * (1.0 - smoothstep(6.0, 30.0, dist)) * smoothstep(-0.7, -0.2, cos(an));
        vec2 g = vec2(d * 1.7, an * 9.0); vec2 id = floor(g), f = fract(g) - 0.5; float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5); f += (vec2(fract(h * 17.0), fract(h * 31.0)) - 0.5) * 0.6; float star = (1.0 - smoothstep(0.01, 0.09 * h + 0.03, length(f))) * step(0.55, h) * step(-0.35, cos(an));
        gl_FragColor.rgb *= 0.82 + 0.3 * smoothstep(0.2, 0.9, abs(sin(d * 0.58 + sin(an * 3.0) * 1.2))) ; gl_FragColor.rgb += vec3(0.45, 1.0, 0.8) * star * (0.35 + 1.3 * pow(0.5 + 0.5 * sin(d * 0.11 + vtTime * 0.9), 3.0)); gl_FragColor.rgb += vec3(0.2, 0.55, 0.55) * fr * 0.5; }
      else { float wave = pow(0.5 + 0.5 * sin(d * 0.13 + vtTime * 1.25), 4.0); float I = vE.w * (0.75 + 0.45 * sin(vtTime * 0.5 + d) * 0.3 + wave * (0.9 + 1.5 * cK.x)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vColor.rgb * vColor.rgb * (0.55 + 1.5 * I), clamp(vE.w * 1.6, 0.0, 1.0)); gl_FragColor.rgb += vColor.rgb * fr * 0.25; }`,
  });
  const veil = wetLife(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, transparent: true, depthWrite: false }), {
    key: 'veil', light: true, uniforms: U, vDecl: DECL, fDecl: 'varying vec3 vL; varying vec4 vE; uniform vec4 cK;',
    vertex: /* glsl */ `vec3 q = position, nn = normal; vL = q; vE = aL; float d = -q.z, f = aL.x, w = aL.y, t = vtTime; if (aL.w < 1.5) { q.x -= aL.z * f * w * cK.z * 0.55; q.y -= f * w * cK.z * 0.35; }
      if (aL.w < 1.5) { float a = d * 0.17 - t * 0.95, b = d * 0.62 - t * 1.9; float A = w * 0.34 * pow(f, 1.4), B = 0.75 * f * f; q.y += sin(a) * A + sin(b + f * 2.0) * B - w * 0.10 * f * f; float dz = -(cos(a) * 0.17 * A + cos(b + f * 2.0) * 0.62 * B), dx = (sin(a) * 0.48 * pow(f, 0.4) + sin(b + f * 2.0) * 1.5 * f / max(w, 1.0)) * aL.z; nn = normalize(vec3(-dx, 1.0, -dz)); }
      else if (aL.w < 2.5) { float a = d * 0.3 - t * 1.3; q.x += sin(a) * w * 0.42 * f + sin(d * 0.9 - t * 2.1) * 0.3 * f * f; nn = normalize(vec3(1.0, -sin(a) * 0.42, cos(a) * 0.3 * w * 0.42 * f)); }
      else { float a = d * 0.2 - t * 1.05 + aL.z; q.x += sin(a) * 2.6 * f; q.y += cos(a * 0.83 + aL.z * 2.0) * 2.6 * f; nn = normalize(vec3(sin(aL.z), cos(aL.z), cos(a) * 0.5)); } ${PLACE}`,
    fragment: /* glsl */ `float d = -vL.z, f = vE.x; vec3 vv = normalize(vViewPosition); float fr = 1.0 - abs(dot(normalize(normal), vv)); float ray = vE.w < 2.5 ? pow(abs(sin((d - f * f * vE.y * 0.8) * 2.4)), 9.0) : pow(abs(sin(f * 40.0)), 8.0) * 0.4;
      float edge = smoothstep(0.86, 1.0, f) * step(vE.w, 2.5); float wave = pow(0.5 + 0.5 * sin(d * 0.13 + vtTime * 1.25), 4.0); gl_FragColor.rgb *= 0.85 + 0.5 * f; gl_FragColor.rgb += vColor.rgb * (ray * 0.22 + fr * 0.3) + vec3(1.0, 0.72, 0.5) * edge * (0.3 + wave * (0.5 + cK.x)) + vec3(0.5, 1.0, 0.8) * ray * wave * 0.35;
      gl_FragColor.a = clamp(0.36 + 0.3 * fr + 0.3 * ray + 0.35 * edge + 0.25 * (1.0 - smoothstep(0.0, 0.25, f)), 0.0, 0.94) * (vE.w > 2.5 ? 1.0 - 0.75 * f : 1.0);`,
  });
  const [gb, gv] = sculpt(hi), mb = new Mesh(gb, body), mv = new Mesh(gv, veil); mv.renderOrder = 12; mb.name = mv.name = 'canticle'; const ball = new Sphere(new Vector3(), 90); gb.boundingSphere = gv.boundingSphere = ball; for (const m of [mb, mv]) { m.userData.noCollide = true; ctx.add(m); }
  // The way, measured once.
  const curve = new CatmullRomCurve3(WAY.map((p) => new Vector3(...p)), true, 'centripetal'), T = 1100; curve.arcLengthDivisions = 1600; const L = curve.getLength(), tab = new Float32Array(T * 3); for (let i = 0; i < T; i++) curve.getPointAt(i / T).toArray(tab, i * 3);
  const laps = 3, D = seaU.vtDome.value;
  const place = (s: number, up: number, out: Vector3 | Vector4) => {
    s = ((s % L) + L) % L; const x = (s / L) * T, i = Math.floor(x) % T, j = (i + 1) % T, f = x - Math.floor(x); let a = tab[i * 3] + (tab[j * 3] - tab[i * 3]) * f, b = tab[i * 3 + 1] + (tab[j * 3 + 1] - tab[i * 3 + 1]) * f, c = tab[i * 3 + 2] + (tab[j * 3 + 2] - tab[i * 3 + 2]) * f;
    // When all the trench is air it swims on the roof of it.
    if (up > 0) { const g = (s / L) * laps * Math.PI * 2; a += (205 + Math.cos(g) * 118 - a) * up; b += (284 - b) * up; c += (-90 + Math.sin(g) * 118 - c) * up; }
    for (let n = 0; n < 2; n++) for (let q = 0; q < 8; q++) { const o = D[q]; if (o.w < 0.3) continue; const X = a - o.x, Y = b - o.y + (o.w > 200 ? 40 : 0), Z = c - o.z, l = Math.max(1, Math.hypot(X, Y, Z)), R = o.w + (q === 7 ? 6 : 16), S = 16; if (l < R + S) { const m = (R + S * Math.exp((l - R - S) / S)) / l; a = o.x + X * m; b = o.y + Y * m; c = o.z + Z * m; } }
    const h = height(a, c) + 13; if (b < h + 8) b = h + 8 * Math.exp((b - h - 8) / 8); out.x = a; out.y = b; out.z = c;
  };
  const zS = new Float32Array(90); { let r = 0; for (let i = 0; i < 90; i++) { while (r < inRail.length - 1 && inRail.point(r).z > 800 - i * 10) r += 1; zS[i] = r; } }
  const railAt = (z: number) => { const x = clamp((800 - z) / 10, 0, 88.99), i = Math.floor(x); return zS[i] + (zS[i + 1] - zS[i]) * (x - i); };
  const beside = (r: number, p: Vector4) => { inRail.point(clamp(r, 0, inRail.length), tmp); const x = tmp.x - 40, z = tmp.z, y = Math.min(302, Math.max(tmp.y + 4 + 34 * (1 - smooth(120, 300, z)), height(x, z) + 14)); p.x += (x - p.x) * meet; p.y += (y - p.y) * meet; p.z += (z - p.z) * meet; };
  let meet = 0, railS = 0, s = 300, speed = 9, up = 0, song = 0, next = 6, sung = 0; const head = new Vector3(), back = new Vector3(0, -9999, 0), seat = new Vector3(), seatUp = new Vector3(), from = new Vector3(), prev = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), tmp = new Vector3();
  const spot = ctx.audio.spot(() => head, { ref: 70, max: 800, gain: 0.9, reverb: 0.8 });
  const phrases = [[50, 57, 53], [45, 52, 57, 55], [50, 53, 60, 57, 50], [38, 45, 53]];
  const sing = () => { const ph = phrases[sung++ % phrases.length]; let t = ctx.audio.now + 0.1; ph.forEach((m, i) => { const d = 2.6 + (i === ph.length - 1 ? 2.4 : 0), f = midi(m), to = midi(m + (i % 2 ? -2 : 0)); for (const [h, g] of [[1, 0.3], [2, 0.12], [3.01, 0.05], [4.98, 0.018]]) ctx.audio.note(f * h, { at: t, type: 'sine', gain: g, attack: 0.9, dur: d, release: 2.8, glide: to * h, to: spot, detune: h * 2 }); ctx.audio.note(f * 0.5, { at: t, type: 'triangle', gain: 0.1, attack: 1.2, dur: d, release: 3, cutoff: 240, to: spot }); t += d * 0.92; }); return t - ctx.audio.now; };
  // ---- the ride
  let riding = false, rideT = 0, mount = 0; const eye = new Vector3(), at = new Vector3(0, -9999, 0); let near = 1e9;
  const letGo = () => { if (!riding) return; riding = false; rideT = 0; if (P.frozen) P.frozen = false; if (!P.aboard) { P.velocity.copy(v2).multiplyScalar(0.5); P.velocity.y += 2.5; } ctx.audio.hit({ filter: 'lowpass', cutoff: 420, dur: 1.4, gain: 0.25, attack: 0.2 }); };
  const act = ctx.interact({ at, radius: 5, label: () => (riding ? 'Let go' : 'Hold on'), enabled: () => riding || (near < 14 && !P.aboard && !P.frozen && !inAir(P.position)), use: () => { if (riding) return letGo(); riding = true; rideT = 0; mount = 0; from.copy(P.position); P.frozen = true; next = Math.min(next, 3); ctx.audio.hit({ filter: 'lowpass', cutoff: 300, dur: 2, gain: 0.3, attack: 0.4 }); } }); act.at = at;
  const update = (dt: number, t: number) => {
    // A train coming down through the roof of the sea is met, and paced, and handed on to Vesper.
    const f = ctx.focus; meet = 0; if (P.aboard && f.z > 50 && f.x > 180 && f.x < 250) { railS = railAt(f.z); inRail.point(railS, tmp); if (tmp.distanceTo(f) < 24) { meet = smooth(70, 270, f.z); if (meet > 0.4) { s = 190; if (f.z > 400) next = Math.min(next, 0.5); } } }
    const vesper = D[0].w; up = damp(up, smooth(20, 330, vesper), 1.4, dt); speed = damp(speed, riding ? 17 : 8.5, 0.5, dt); s = (s + speed * dt) % L;
    const S = U.cS.value; prev.set(S[0].x, S[0].y, S[0].z);
    for (let i = 0; i < N; i++) { const d = i * SP, p = S[i]; place(s - d, up, p); if (meet > 0) beside(railS + 52 - d, p); const g = 0.25 + d * 0.026, w = Math.sin(d * 0.062 - t * 0.62); p.y += w * g; const j = Math.max(0, i - 1), dx = S[j].x - p.x, dz = S[j].z - p.z, l = Math.hypot(dx, dz) || 1, side = Math.sin(d * 0.045 - t * 0.41 + 1) * g * 0.8; if (i) { p.x += (-dz / l) * side; p.z += (dx / l) * side; } }
    for (let i = 0; i < N; i++) { const a = S[Math.max(0, i - 2)], b = S[i], c = S[Math.min(N - 1, i + 2)], ax = a.x - b.x, az = a.z - b.z, bx = b.x - c.x, bz = b.z - c.z, turn = (ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz) + 0.01); b.w = clamp(turn * 2.2, -0.7, 0.7) + 0.08 * Math.sin(t * 0.37 - i * 0.2); }
    head.set(S[0].x, S[0].y, S[0].z); if (prev.y !== 0) v2.copy(head).sub(prev).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 22); ball.center.set(S[N >> 1].x, S[N >> 1].y, S[N >> 1].z); gb.boundingSphere = gv.boundingSphere = ball;
    // Song: a phrase, a long rest.
    next -= dt; if (next < 0) { if (head.distanceToSquared(f) < 640000) { song = sing(); next = song + 26 + 14 * Math.sin(sung * 1.7); } else next = 5; } song = Math.max(0, song - dt); U.cK.value.x = damp(U.cK.value.x, song > 0 ? 1 : 0, 0.8, dt); U.cK.value.y = 0.32 + 0.62 * U.cK.value.x;
    // It draws its veils in to pass between the bell and the roofs.
    const p0 = S[6]; U.cK.value.z = damp(U.cK.value.z, up < 0.2 && p0.x < 206 && p0.x > 160 && Math.abs(p0.z) < 62 && p0.y < -30 ? 1 : 0, 0.7, dt);
    // Where a hand could take hold.
    near = 1e9; if (!P.aboard && !riding) { for (let i = 1; i < 25; i++) { const p = S[i], r = canticleBody(i * SP), d = Math.hypot(p.x - P.position.x, p.y + r - P.position.y - 1, p.z - P.position.z); if (d < near) { near = d; back.set(p.x, p.y + r, p.z); } } eye.copy(P.position).y += 1.62; at.copy(back).sub(eye); if (near < 14) at.clampLength(0, 3); at.add(eye); }
    if (riding) {
      const x = SEAT / SP, i = Math.floor(x), q = x - i, a = S[i], b = S[i + 1]; seat.set(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q, a.z + (b.z - a.z) * q); v1.set(a.x - b.x, a.y - b.y, a.z - b.z).normalize(); tmp.set(0, 1, 0).cross(v1).normalize(); seatUp.copy(v1).cross(tmp); const c = Math.cos(a.w), n = Math.sin(a.w); seatUp.multiplyScalar(c).addScaledVector(tmp, -n); seat.addScaledVector(seatUp, 5.05);
      mount = Math.min(1, mount + dt / 1.3); const m = mount * mount * (3 - 2 * mount); P.frozen = true; P.position.lerpVectors(from, seat, m); rideT += dt; P.forward(tmp); at.copy(P.position).addScaledVector(tmp, 1).y += 1.62;
      if (rideT > 15) ctx.secret('canticle', 'It has carried people before');
      if (P.aboard || rideT > 47 || (mount >= 1 && inAir(P.position))) letGo();
    }
  };
  return { update, head, info: () => ({ s, L, head: head.toArray().map((x) => +x.toFixed(1)), near, riding, set: (x: number) => { s = x; }, at: (d: number) => { const p = U.cS.value[Math.round(d / SP)]; return [p.x, p.y, p.z]; } }) };
}
