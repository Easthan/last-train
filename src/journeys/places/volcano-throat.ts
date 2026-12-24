// Down the Throat: up a black cone in the ash, over the lip, and down the inside of a mountain to a lake of fire that is not empty.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CylinderGeometry, Points, Sphere, Vector3 } from 'three';
import { bump, clamp, col, fbm, lerp, motes, noise2, noise3, PassageDef, Puff, puffs, ridge, rng, Score, seam, Shape, sheet, smooth, Space, terrain, tube, warp } from '../kit';
import { endFade, halos, lay } from './_lay';

const COLS = 176, RIM = 262, LAKE = -190, TAU = Math.PI * 2;
/** GLSL: colour of rock at a heat of 0..1, and cooling plates with bright seams between them. */
const LAVA = /* glsl */ `
vec3 hot(float h){ h = clamp(h, 0.0, 1.2); return vec3(2.6, 0.0, 0.0) * smoothstep(0.02, 0.55, h) + vec3(0.0, 1.25, 0.0) * smoothstep(0.28, 0.95, h) + vec3(0.0, 0.0, 0.55) * smoothstep(0.65, 1.2, h); }
float plates(vec2 p){ vec2 i = floor(p), f = p - i; float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + vec2(kh(vec3(i + g, 1.0)), kh(vec3(i + g, 7.0))) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
`;
const RIVERS = [[0.42, 11], [1.02, 17], [1.62, 12], [2.9, 22], [4.1, 13], [5.3, 18]]; // angle, half width
const wob = (r: number, i: number) => 0.13 * Math.sin(r * 0.011 + i * 2) + 0.045 * Math.sin(r * 0.031 + i * 5);

const def: PassageDef = {
  id: 'volcano-throat', title: 'Down the Throat', from: ['land', 'sky', 'sea'], to: ['under'], seconds: 66,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 31), h = r.sign(), low = ctx.quality === 'low';
    const C = new Vector3(-596 * h, 0, -301);
    const pol = (a: number, rad: number, y: number) => new Vector3(C.x + h * rad * Math.cos(a), y, C.z - rad * Math.sin(a));
    const cone = (d: number) => 400 * Math.exp(-(d - 270) / 330) - 138, radAt = (y: number) => 270 - 330 * Math.log((y + 138) / 400);
    const wallR = (y: number) => 226 + 42 * smooth(240, -60, y);

    const P: Vector3[] = [new Vector3(), new Vector3(0, 0, -45), new Vector3(0, 0, -90)];
    for (let i = 0; i <= 12; i++) { const t = i / 12, y = 252 * (t * 0.85 + 0.15 * t * t); P.push(pol(-0.28 + 2.2 * t, radAt(y), y + 1)); }
    P.push(pol(2.08, 258, 254), pol(2.24, 226, 250));
    const A0 = 2.42, A1 = 9.5;
    for (let i = 0; i <= 26; i++) { const t = i / 26, y = lerp(244, LAKE + 30, t); P.push(pol(lerp(A0, A1, t), wallR(y) - 15, y)); }
    P.push(pol(A1 + 0.4, 222, LAKE + 25), pol(A1 + 0.85, 172, LAKE + 23), pol(A1 + 1.45, 140, LAKE + 22), pol(A1 + 2.05, 165, LAKE + 21), pol(A1 + 2.45, 222, LAKE + 20), pol(A1 + 2.68, 285, LAKE + 19));
    { const a = P[P.length - 2], d = P[P.length - 1].clone().sub(a).setY(0).normalize(), up = new Vector3(0, 1, 0); let q = P[P.length - 1].clone();
      for (let i = 0; i < 5; i++) { d.applyAxisAngle(up, (i < 3 ? 0.13 : 0) * h); q = q.clone().addScaledVector(d, 66).setY(LAKE + 19); P.push(q); } }
    const tr = lay(P, { max: 17 }), L = tr.length;
    const sAt = (p: Vector3) => { let b = 1e9, k = 0; tr.points.forEach((q, i) => { const d = q.distanceToSquared(p); if (d < b) { b = d; k = i; } }); return (k / (tr.points.length - 1)) * L; };
    const sRim = sAt(pol(2.08, 258, 254)), sIn = sAt(pol(A0, wallR(244) - 15, 244)), sOut = sAt(pol(A1, wallR(LAKE + 30) - 15, LAKE + 30)), sMid = sAt(pol(A1 + 1.45, 140, LAKE + 22)), sTube = sAt(pol(A1 + 2.6, 260, LAKE + 20)), U = (s: number) => s / L;

    const toFire = (u: number): [number, number, number] => { const v = new Vector3(C.x, RIM + 120, C.z).sub(tr.at(u * L).p).normalize(); return [v.x, v.y, v.z]; };
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.085, top: '#070b1f', horizon: '#33253f', bottom: '#1c1320', glow: '#ff4a16', glowSize: 7, glowAmount: 0.6, sun: toFire(0.085), sunColor: '#ff7a3c', sunLight: 2.2, disc: 0, hemi: 2.9, hemiSky: '#8ba4ea', hemiGround: '#8a4038', fog: 0.0009, mist: 0.003, mistY: -118, mistFall: 34, clouds: 0.5, stars: 0.1 },
        { u: 0.13, stars: 0.7, sun: toFire(0.13) }, { u: 0.2, sun: toFire(0.2) }, { u: U(sRim) - 0.03, stars: 1, sun: toFire(U(sRim) - 0.03) },
        { u: U(sRim) + 0.03, top: '#090c20', horizon: '#3d1a22', bottom: '#d8541a', glow: '#ff6a1e', glowSize: 3, glowAmount: 0.3, sun: [0, -1, 0.05], sunColor: '#ff8436', sunLight: 2.6, hemi: 2.7, hemiSky: '#7f9cf0', hemiGround: '#e0561f', fog: 0.001, mist: 0, clouds: 0 },
        { u: U(sOut), top: '#0d0c1c', horizon: '#54201a', fog: 0.0013, sunLight: 3, stars: 0.7 },
        { u: U(sTube) - 0.01, top: '#130c18', horizon: '#5a2018', fog: 0.0016 },
        { u: U(sTube) + 0.05, top: '#120807', horizon: '#2a0f0a', bottom: '#3a120a', glowAmount: 0, sunLight: 1, hemi: 1, hemiSky: '#7d5a4c', hemiGround: '#c0502c', fog: 0.006, stars: 0 },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 46], [0.12, 52], [U(sRim) - 0.02, 48], [U(sRim) + 0.05, 58], [0.6, 70], [U(sOut), 62], [U(sMid), 45], [0.93, 54], [1, 48]],
      gate: { kind: 'tunnel', radius: 9, color: '#0b0908' },
      weather: [{ u: 0 }, { u: 0.08, snow: 0.7 }, { u: U(sRim), snow: 0.5 }, { u: U(sRim) + 0.06, heat: 0.5 }, { u: U(sMid), heat: 1 }, { u: 0.96, heat: 0.2 }, { u: 1 }],
    });
    const sky = sp.sky; await ctx.breathe();

    // ---- The outside: a black cone combed by lava rivers.
    const ang = (x: number, z: number) => { const a = Math.atan2(-(z - C.z), h * (x - C.x)); return a < 0 ? a + TAU : a; };
    const river = (x: number, z: number, d: number) => { const a = ang(x, z); let m = -99; RIVERS.forEach(([b, w], i) => { let e = a - b - wob(d, i); e -= Math.round(e / TAU) * TAU; m = Math.max(m, w - Math.abs(e) * d); }); return m; }; // > 0 inside a river
    const height = (x: number, z: number, nr: { d: number; y: number; s: number }) => {
      const d = Math.hypot(x - C.x, z - C.z), a = ang(x, z), rv = river(x, z, d);
      let y = cone(Math.max(d, 250)) + 26 * smooth(400, 285, d);
      y += (ridge(a * 9 + 3, d * 0.004, 3) - 0.5) * 34 * smooth(1300, 500, d) * smooth(-6, -40, rv) + fbm(x * 0.03, z * 0.03, 0, 3) * 4;
      y += ridge(x * 0.004, z * 0.004, 4) * 60 * smooth(700, 1100, d);
      if (nr.s < sRim + 60) y = lerp(nr.y - 1.6, y, smooth(9, 46, nr.d));
      return y - 11 * smooth(-12, 4, rv);
    };
    const rock = sky.matte({}, { rim: 0.3, grain: 0.9, grainSize: 7, uniforms: { uC: { value: new Vector3(C.x, h, C.z) } }, head: `uniform vec3 uC; ${''}`, fragment: `
      { vec2 e = vKW.xz - uC.xz; float d = length(e), a = atan(-e.y, e.x * uC.y); float g = -99.0;
        ${RIVERS.map(([b, w], i) => `{ float q = a - ${b.toFixed(3)} - 0.13 * sin(d * 0.011 + ${(i * 2).toFixed(1)}) - 0.045 * sin(d * 0.031 + ${(i * 5).toFixed(1)}); q -= floor(q / 6.28319 + 0.5) * 6.28319; g = max(g, ${w.toFixed(1)} - abs(q) * d); }`).join('\n')}
        if (d > 250.0) { float n = kn(vec3(a * 60.0, d * 0.10 + kTime * 1.6, 1.0)), n2 = kn(vec3(a * 170.0, d * 0.22 + kTime * 2.2, 4.0)); float in_ = smoothstep(-1.0, 3.0, g);
          float ht = 0.35 + 0.35 * smoothstep(2.0, 12.0, g) + (n - 0.35) * 0.75 - 0.3 * n2;
          vec3 l = vec3(2.6, 0.0, 0.0) * smoothstep(0.02, 0.55, ht) + vec3(0.0, 1.25, 0.0) * smoothstep(0.28, 0.95, ht) + vec3(0.0, 0.0, 0.5) * smoothstep(0.65, 1.2, ht);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, l, in_) + vec3(3.2, 0.42, 0.03) * smoothstep(0.022, 0.0, abs(kn(vec3(vKW.xz * 0.035, 2.0)) - 0.5 + 0.08 * (kn(vec3(vKW.xz * 0.2, 5.0)) - 0.5))) * smoothstep(0.52, 0.7, kn(vec3(vKW.xz * 0.012, 6.0))) * smoothstep(5.0, 24.0, -g) * smoothstep(700.0, 200.0, length(vKRay)) + vec3(1.0, 0.24, 0.05) * exp(min(0.0, g) * 0.055) * (1.0 - in_) * 0.42 * (0.4 + gl_FragColor.rgb * 4.0); } } ${endFade(tr, 110)}` });
    await terrain(sp, ctx, {
      mat: rock, height, width: 620, cell: 9, reach: 700,
      hole: (g) => Math.hypot(g.x - C.x, g.z - C.z) < 272,
      color: (g) => col('#262631', '#4c414c', noise2(g.x * 0.02, g.z * 0.05)).lerp(col('#8d8a98', '#a59fae', 0.5), 0.8 * smooth(0.8, 0.97, g.ny) * noise2(g.x * 0.013, g.z * 0.013)),
    });
    // Far cones, each with its own small fire.
    { const s = new Shape(), tips: Puff[] = [];
      for (let i = 0; i < 9; i++) { const a = -1.1 + i * 0.42 + r.range(-0.1, 0.1), d = r.range(1300, 2300), H = r.range(170, 420), p = pol(a, d, -140);
        s.add(sheet(22, 7, (u, v, o) => { const w = lerp(H * 1.9, H * 0.16, Math.pow(v, 0.6)) * (1 + 0.16 * fbm(Math.cos(u * TAU) * 3, Math.sin(u * TAU) * 3, i, 2)); o.set(Math.cos(u * TAU) * w, v * H, Math.sin(u * TAU) * w); }), { p }, '#17131c');
        tips.push({ p: p.clone().setY(-140 + H + 14), size: H * 0.34, a: 0.8, color: '#ff5a20' }, { p: p.clone().setY(-140 + H + 90), size: H * 0.6, a: 0.25, color: '#b8391c', stretch: 0.6 }); }
      sp.mesh(s.build(), sky.matte({ side: 2 }, { rim: 0.2, fogScale: 0.55 }), {}, [0, sRim], 80); halos(sp, tips, { s: [0, sRim], reach: 60, core: 0.3 }); }
    { const pl: Puff[] = [], lean = r.range(-0.5, 0.5); for (let i = 0; i < 26; i++) { const t = i / 25, w = 60 + t * 190; pl.push({ p: new Vector3(C.x + r.range(-0.5, 0.5) * w + lean * t * 300, RIM + 10 + t * 620, C.z + r.range(-0.5, 0.5) * w + t * 160), size: 70 + t * 150, a: 0.75 - t * 0.35, color: ['#ff6a26', '#d8452a', '#8a3440', '#4b3348', '#3a3148'][Math.min(4, Math.floor(t * 5.5))] }); }
      puffs(sp, pl, { shade: '#4a3a5a', s: [0, sRim - 160], reach: 20, drift: 6 }); }
    await ctx.breathe();

    // Bridges where the line crosses the rivers.
    { const s = new Shape(), lampsAt: Puff[] = [];
      let was = -99; for (let q = 60; q < sRim - 30; q += 4) { const p = tr.at(q).p, d = Math.hypot(p.x - C.x, p.z - C.z), g = river(p.x, p.z, d);
        if (g > 0 && was <= 0) for (let k = -9; k <= 9; k++) { const f = tr.at(q + 16 + k * 4.4), a = Math.abs(k) / 9; s.box(5.4, 1.1, 4.8, { p: f.p.clone().add(new Vector3(0, -0.9, 0)), q: f.quat }, '#4a4148'); const hh = 1.5 + 15 * a * a; s.box(4.2, hh, 4.5, { p: f.p.clone().add(new Vector3(0, -1.3 - hh / 2, 0)), q: f.quat }, '#322b33'); for (const x of [-2.9, 2.9]) s.box(0.35, 0.9, 4.5, { p: f.p.clone().addScaledVector(f.right, x), q: f.quat }, '#5b5058');
          if (k % 6 === 0) for (const x of [-4.4, 4.4]) { const b = f.p.clone().addScaledVector(f.right, x); s.box(0.2, 3.4, 0.2, { p: b.clone().add(new Vector3(0, 1.6, 0)) }, '#1b181d'); lampsAt.push({ p: b.add(new Vector3(0, 3.5, 0)), size: 1.5, a: 1, color: '#59d4ff' }); } }
        was = g; }
      sp.mesh(s.build(), sky.matte({}, { rim: 0.4, grain: 0.5, grainSize: 2 }), {}, [0, sRim], 100); halos(sp, lampsAt, { s: [0, sRim], reach: 100 }); }

    // ---- The throat. Wall of basalt columns, notched where the line comes over.
    const aNotch = 2.06, aTube = A1 + 2.53, FALLS: [number, number, number][] = [[3.78, 0, 13], [4.62, 0, 24], [5.3, 0, 12], [6.9, 0, 19], [8.0, 0, 10]].map(([a, , w]) => { const t = (a - A0) / (A1 - A0); return [a, lerp(244, LAKE + 30, t) - 30, w]; });
    const wrap = (a: number) => a - Math.round(a / TAU) * TAU;
    const tubeDoor = tr.at(sTube).p.clone().add(new Vector3(0, 4, 0));
    const wallGlsl = `
      { vec2 e = vKW.xz - uC.xz; float a = atan(-e.y, e.x * uC.y), up = vKW.y - (${LAKE.toFixed(1)}); vec3 dA = vKW - uDoorA, dB = uDoorB - uDoorA; if (length(dA - dB * clamp(dot(dA, dB) / dot(dB, dB), 0.0, 1.0)) < 15.5) discard;
        float g = 0.0; ${FALLS.map(([b, y, w]) => `{ float q = a - ${wrap(b).toFixed(3)}; q -= floor(q / 6.28319 + 0.5) * 6.28319; g += exp(-abs(q) * ${(230 / (w * 1.8)).toFixed(2)}) * smoothstep(${(y + 40).toFixed(1)}, ${(y - 20).toFixed(1)}, vKW.y); }`).join(' ')}
        float cx = a * ${(COLS / TAU).toFixed(4)}, ci = floor(cx), cf = abs(fract(cx) - 0.5) * 2.0, far = smoothstep(260.0, 60.0, length(vKRay));
        float seamy = smoothstep(0.8, 1.0, cf) * smoothstep(0.45, 0.8, kn(vec3(ci * 0.37, vKW.y * 0.03, 3.0)) + 0.4 * exp(-up / 60.0) - 0.12) * mix(0.25, 1.0, far);
        float tr = kh(vec3(ci, 3.0, 8.0)); float drop = step(0.955, tr) * smoothstep(0.75, 0.2, cf + 0.5 * kn(vec3(cx * 3.0, vKW.y * 0.12, 1.0)) - 0.2) * smoothstep(${LAKE + 60}.0 + tr * 9000.0 - 8595.0, ${LAKE}.0 + tr * 9000.0 - 8595.0, vKW.y + 8.0 * kn(vec3(cx, 1.0, 2.0)));
        gl_FragColor.rgb += vec3(0.05, 0.085, 0.2) * smoothstep(0.0, 260.0, vKW.y) * (0.4 + cf) * (0.3 + gl_FragColor.rgb * 4.0); gl_FragColor.rgb *= 0.55 + 0.6 * (1.0 - cf * cf);
        gl_FragColor.rgb += vec3(1.0, 0.27, 0.05) * (exp(-up / 60.0) * 0.8 + g * 0.55) * (0.05 + gl_FragColor.rgb * 5.0) + hot(seamy * (0.45 + 0.2 * sin(kTime + ci))) * 0.9 + hot(drop * (0.55 + 0.5 * kn(vec3(cx * 2.0, vKW.y * 0.11 + kTime * 1.3, 5.0)))) ; }`;
    const basalt = sky.matte({ side: 2, flatShading: true }, { rim: 0.35, grain: 0.7, grainSize: 5, grainY: 2.6, head: `uniform vec3 uC, uDoorA, uDoorB;`, uniforms: { uC: { value: new Vector3(C.x, h, C.z) }, uDoorA: { value: tr.offFlat(sTube - 45, 0, 4) }, uDoorB: { value: tr.offFlat(sTube + 60, 0, 4) } }, fragment: wallGlsl });
    // `head` reaches the vertex shader before the noise it needs, so the lava helpers go in on the fragment side only.
    const lavaHead = (m: { onBeforeCompile: unknown; customProgramCacheKey: () => string }) => { const f = m.onBeforeCompile as (s: { fragmentShader: string }, r: unknown) => void, k = m.customProgramCacheKey(); m.onBeforeCompile = (s: { fragmentShader: string }, q: unknown) => { f(s, q); s.fragmentShader = s.fragmentShader.replace('void main()', `${LAVA}\nvoid main()`); }; m.customProgramCacheKey = () => k + 'lava'; };
    lavaHead(basalt);
    const crest = (a: number) => { const e = wrap(a - aNotch) * 262; return lerp(252.2, RIM + 34 + 26 * fbm(Math.cos(a) * 3, Math.sin(a) * 3, 5, 3), smooth(40, 95, Math.abs(e + 4))); };
    { const NU = COLS * 2, NV = low ? 34 : 60, parts = 11;
      for (let q = 0; q < parts; q++) {
        const g = sheet(NU / parts, NV, (u, v, o) => {
          const j = Math.round((q + u) * NU / parts), c = Math.floor((j + 1) / 2) - (j % 2 ? 1 : 0), a = ((j % 2 ? c + 1 - 0.06 : c + 0.06) / COLS) * TAU, ca = Math.cos(a), sa = Math.sin(a), cr = crest(a), k = v * NV;
          let y: number, R: number;
          if (k < 5) { y = cr - [46, 22, 7, 0, 2.5][k | 0]; R = [312, 296, 280, 266, 250][k | 0] + 7 * fbm(ca * 6, sa * 6, k, 2); }
          else { const t = (k - 5) / (NV - 5); y = lerp(cr - 9, LAKE - 8, t); const cc = c % COLS, ph = noise2(cc * 3.3, 9) * 60, hgt = noise2(cc * 7.7, Math.floor((y + ph) / 46) * 2.3);
            R = lerp(244, wallR(y), smooth(0, 0.07, t)) + (hgt - 0.5) * 13 + 11 * fbm(ca * 3, sa * 3, y * 0.012, 3) - 10 * smooth(0.95, 1, t); if (R < wallR(y) - 5) R = wallR(y) - 5; }
          const p = pol(a, R, y); o.copy(p);
        });
        const s = new Shape().add(g, {}, (p) => { const b = noise3(p.x * 0.03, p.y * 0.012, p.z * 0.03); return col('#3a3543', '#75687a', b).lerp(col('#7a5148', '#8a5a44', 0.5), 0.5 * smooth(0.55, 0.8, noise2(p.y * 0.03, 4))); });
        sp.mesh(s.build(), basalt, {}, [sRim - 60, sTube], 30); await ctx.breathe();
      } }
    // The ledge the line runs on.
    { const N = low ? 260 : 420, prof: [number, number][] = [[30, 3], [9, -0.7], [4.4, -1.1], [-4.6, -1.1], [-6.4, -2.6], [-3, -9], [10, -20], [30, -44]];
      const g = sheet(7, N, (u, v, o) => { const s = lerp(sIn - 70, sOut + 26, v), k = Math.round(u * 7), [x, y] = prof[k], f = tr.at(s), w = new Vector3(-f.fwd.z, 0, f.fwd.x).normalize(), n = k > 3 ? noise2(s * 0.09, k) : noise2(s * 0.12, k) * 0.35; const fade = smooth(sOut + 26, sOut - 60, s);
        o.copy(f.p).addScaledVector(w, h * (x - (k >= 4 ? n * 4 * fade : 0) + (k > 4 ? (1 - fade) * 6 : 0))); o.y += y - (k > 4 ? n * 9 : 0); });
      sp.mesh(new Shape().add(g, {}, (p, n) => col('#2a242d', '#6d5a5c', n.y > 0.5 ? 0.8 * noise3(p.x * 0.1, 0, p.z * 0.1) + 0.2 : 0.1)).build(), sky.matte({ side: 2 }, { rim: 0.35, grain: 0.8, grainSize: 4, fragment: `gl_FragColor.rgb += vec3(0.05, 0.085, 0.2) * smoothstep(0.0, 260.0, vKW.y) * (0.4 + gl_FragColor.rgb * 4.0); gl_FragColor.rgb += vec3(1.0, 0.27, 0.05) * exp(-(vKW.y - (${LAKE}.0)) / 60.0) * 0.8 * (0.05 + gl_FragColor.rgb * 4.0);` }), {}, [sIn, sOut], 200);
      // Cold blue lanterns, so the eye can follow the line all the way round and down.
      const post = new Shape(), lit: Puff[] = []; for (let s = sIn + 6; s < sOut; s += 34) { const f = tr.at(s), w = new Vector3(-f.fwd.z, 0, f.fwd.x).normalize(), b = f.p.clone().addScaledVector(w, h * 6.6); post.box(0.25, 4.6, 0.25, { p: b.clone().setY(b.y + 1.4) }, '#1c1a20').box(0.8, 0.9, 0.8, { p: b.clone().setY(b.y + 4.1) }, '#bff4ff'); lit.push({ p: b.clone().setY(b.y + 4.1), size: 1.9, color: '#59d4ff' }); }
      sp.mesh(post.build(), sky.matte({}, { glowVertex: 0.7 }), {}, [sIn, sOut], 200); halos(sp, lit, { s: [sIn, sOut], reach: 200 }); }
    // Olivine: green glass that grew in the warm wall.
    { const gl: Puff[] = [], at: { p: Vector3; r: [number, number, number]; s: number; at: number }[] = [], g = new Shape();
      for (let i = 0; i < 9; i++) { const H = i ? r.range(2, 6) : 9; g.add(warp(new CylinderGeometry(0.75, 0.95, H, 6, 2), (q) => { if (q.y > H * 0.4) { q.x *= 0.05; q.z *= 0.05; } else if (q.y > -0.2) q.y = H * 0.24; }), { p: [r.range(-5, 5) * (i ? 1 : 0), H * 0.35 - 1, r.range(-3, 3) * (i ? 1 : 0)], r: [r.range(-0.45, 0.45), r() * 6, r.range(-0.45, 0.45)] }, (q) => col('#0d5a3c', '#b6ff9a', smooth(0, 7, q.y))); }
      for (let s = sIn + 30; s < sOut - 30; s += r.range(24, 56)) { const f = tr.at(s), w = new Vector3(-f.fwd.z, 0, f.fwd.x).normalize(), b = f.p.clone().addScaledVector(w, h * r.range(13, 16)); at.push({ p: b, r: [0, r() * 6, 0], s: r.range(0.6, 1.3), at: s }); gl.push({ p: b.clone().setY(b.y + 2.5), size: 9, a: 0.34, color: '#4dff9a' }); }
      for (const m of sp.scatter(g.build(), sky.matte({ flatShading: true }, { rim: 1.2, rimColor: '#9dffc0', glowVertex: 0.55 }), at.map(({ at: _, ...q }) => q))) sp.onTick((_, t) => { m.visible = t.s > sIn - 200 && t.s < sTube; });
      halos(sp, gl, { s: [sIn, sOut], reach: 200, core: 0.01 }); }
    await ctx.breathe();

    // ---- Lavafalls, and the one the train goes behind.
    const fallMat = sky.shader({ side: 2, head: `attribute vec2 aUV; varying vec2 vF; ${LAVA}`, vertex: 'vF = aUV;', fragment: `float x = vF.x, y = vF.y; float n = kn(vec3(x * 0.2, y * 0.035 + kTime * 0.9, 2.0)), m = kn(vec3(x * 0.6, y * 0.07 + kTime * 1.5, 9.0));
      float ht = 0.86 - y * 0.0011 + (n - 0.5) * 0.95 - m * 0.42; float ed = abs(x - floor(x / 100.0) * 100.0 - 50.0); if (ed > 36.0 + 13.0 * n - 10.0 * smoothstep(60.0, 300.0, y) * m) discard; col.rgb = hot(ht) * 1.1;` });
    const curtain = (f: (u: number, y: number, o: Vector3) => void, H: number, nu: number, w: number) => { const nv = 26, g = sheet(nu, nv, (u, v, o) => f(u, v * H, o)), n = g.getAttribute('position').count, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = ((i % (nu + 1)) / nu) * 100 * (w > 30 ? 1 : 1); uv[i * 2 + 1] = (Math.floor(i / (nu + 1)) / nv) * H; } g.setAttribute('aUV', new BufferAttribute(uv, 2)); return g; };
    await ctx.breathe();
    const steam: Puff[] = [], glow: Puff[] = [];
    for (const [a, top, w] of FALLS) {
      const H = top - LAKE; sp.mesh(curtain((u, y, o) => { const R = wallR(top - y) - 6 - 9 * smooth(0, 24, y) - (1 - Math.abs(u - 0.5) * 2) * 3; o.copy(pol(a + ((u - 0.5) * 2 * w * (1 + y * 0.0012)) / R, R, top - y)); }, H, 6, w), fallMat, {}, [sIn, sTube], 30);
      glow.push({ p: pol(a, wallR(LAKE) - 24, LAKE + 10), size: w * 2.6, a: 0.7, color: '#ff8a34' }); steam.push({ p: pol(a, wallR(LAKE) - 30, LAKE + 26), size: w * 2.4, a: 0.35, color: '#c65a3a' });
    }
    const sVeil = lerp(sIn, sOut, 0.43), vTop = tr.at(sVeil).p.y + 17;
    { const at = (s: number, x: number, y: number, o: Vector3) => { const f = tr.at(s); o.copy(f.p).add(new Vector3(-f.fwd.z, 0, f.fwd.x).normalize().multiplyScalar(h * x)); o.y = y; };
      sp.mesh(curtain((u, y, o) => at(sVeil + (u - 0.5) * 92, -15 - 9 * smooth(0, 90, y), vTop - y - 1, o), vTop - LAKE, 16, 46), fallMat, {}, sVeil, 700);
      const hood = sheet(10, 26, (u, v, o) => { const s = sVeil + (v - 0.5) * 128, e = Math.sin(Math.PI * v) ** 0.5, k = Math.round(u * 10), px = [34, 24, 12, 2, -8, -16, -17.5, -14, -4, 12, 34][k], py = [8, 11, 12.5, 13, 14, 15, 19, 24, 31, 40, 52][k]; const n = noise2(s * 0.08, k * 1.7) * 6; at(s, lerp(34, px, e) - (k > 5 ? n : 0), tr.at(s).p.y + lerp(40, py, e) + (k > 5 ? n : k > 0 ? n * 0.4 : 0), o); });
      sp.mesh(new Shape().add(hood, {}, (p) => col('#2b242c', '#574650', noise3(p.x * 0.08, p.y * 0.08, p.z * 0.08))).build(), basalt, {}, sVeil, 700);
      glow.push({ p: tr.offFlat(sVeil, -h * 24, -10), size: 60, a: 0.16, color: '#ff7a2c' }); }
    await ctx.breathe();

    // ---- The lake.
    const lakeU = { uT: { value: new Vector3() }, uW: { value: new Vector3(0, 0, 0) } };
    const lake = sheet(48, 14, (u, v, o) => { o.copy(pol(u * TAU, 6 + v * 292, LAKE)); });
    sp.mesh(lake, sky.shader({ side: 2, uniforms: lakeU, head: `uniform vec3 uT, uW; ${LAVA}`, vertex: 'wp.y += sin(wp.x * 0.05 + kTime * 0.8) * sin(wp.z * 0.043 - kTime * 0.6) * 1.6;', fragment: `
      vec2 p = vW.xz; vec2 w = vec2(kn(vec3(p * 0.02, kTime * 0.05)), kn(vec3(p * 0.02 + 9.0, kTime * 0.05))) * 1.6; float near = exp(-distance(p, uT.xz) * 0.03);
      float e = plates(p * 0.034 + w + kTime * 0.012), e2 = plates(p * 0.11 + w * 2.0); float boil = smoothstep(0.7, 0.92, kn(vec3(p * 0.028, kTime * 0.22)));
      float ring = length(p - uW.xy); float rp = sin(ring * 0.22 - kTime * 4.0) * exp(-ring * 0.018) * uW.z;
      float big = kn(vec3(p * 0.011, kTime * 0.03)); float ht = smoothstep(0.02 + 0.2 * big, 0.0, e) * 0.7 + smoothstep(0.1, 0.0, e2) * 0.22 * big + boil * 0.8 + near * 0.12 + rp * 0.3 + 0.12 * big; col.rgb = hot(ht) + vec3(0.03, 0.022, 0.035) * (0.5 + kn(vec3(p * 0.4, 1.0)));` }), {}, [sRim, sTube], 60);
    puffs(sp, glow, { add: true, s: [sRim, sTube], reach: 40 }); puffs(sp, steam, { add: true, s: [sRim, sTube], reach: 40 });

    // Slow fire fountains. They stand up as the train comes down to them.
    const wake = { value: 0 }, bases: [Vector3, number][] = [[pol(A1 + 1.9, 40, LAKE), 105], [pol(A1 + 0.35, 150, LAKE), 60], [pol(A1 + 3.4, 150, LAKE), 80], [pol(A1 + 4.6, 185, LAKE), 55], [pol(A1 + 1.35, 226, LAKE), 46]];
    { const per = low ? 260 : 460, n = bases.length * per, p = new Float32Array(n * 3), v = new Float32Array(n * 4); bases.forEach(([b, H], k) => { for (let i = 0; i < per; i++) { const j = k * per + i, a = r() * TAU, sp2 = Math.pow(r(), 1.6) * H * 0.22; p.set([b.x, b.y, b.z], j * 3); v.set([Math.cos(a) * sp2, H * r.range(0.35, 1) * 4, Math.sin(a) * sp2, r()], j * 4); } });
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('aV', new BufferAttribute(v, 4)); g.boundingSphere = new Sphere(C.clone().setY(LAKE), 500);
      const m = sky.shader({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: 'none', uniforms: { uWake: wake }, head: `attribute vec4 aV; varying float vA; uniform float uWake; ${LAVA}`, vertex: 'float q = fract(kTime * 0.17 + aV.w); wp += vec3(aV.x * q, aV.y * uWake * q * (1.0 - q), aV.z * q); vA = q;', fragment: 'float d = length(gl_PointCoord - 0.5); col = vec4(hot(1.15 - vA * 0.85), smoothstep(0.5, 0.12, d) * smoothstep(1.0, 0.85, vA));' });
      m.vertexShader = m.vertexShader.replace(/}\s*$/, ' gl_PointSize = clamp((1.0 + fract(aV.w * 37.0) * 3.2) * projectionMatrix[1][1] * 420.0 / max(1.0, gl_Position.w), 1.0, 60.0); }');
      sp.add(new Points(g, m), [sRim, sTube], 40); }

    // What lives in the lake: a back like an island, seams of fire between its plates.
    const beast = (() => {
      const seg = 64, g = tube([0, 1, 2, 3, 4, 5, 6].map((i) => new Vector3(0, Math.sin(i * 0.5) * 3, -62 + i * 22)), (t, a) => { const w = 15 * Math.pow(Math.sin(Math.PI * clamp(t * 0.94 + 0.06)), 0.55) * (1 - smooth(0.45, 1, t) * 0.78); return w * (1 + 0.1 * Math.cos(a * 2)) * (1 + 0.05 * noise2(t * 40, a * 3)); }, { seg, ring: 22 });
      const s = new Shape().add(g, {}, '#3a3036'); // fins, flukes and a ridge of broken spires
      for (const k of [-1, 1]) { s.add(sheet(6, 4, (u, v, o) => o.set(k * (12 + u * 34), -6 - u * 12 + Math.sin(v * 3) * 1.6, -26 + v * (15 - u * 9) + u * 20)), {}, '#30272d'); s.add(sheet(6, 4, (u, v, o) => o.set(k * u * 24, 4 + u * 3, 64 + v * (15 - u * 8) + u * u * 12)), {}, '#30272d'); }
      for (let i = 0; i < 15; i++) { const t = i / 14, z = -38 + t * 88; s.cone(2.6 - t * 1.4, 9 - t * 5, { p: [Math.sin(i * 9) * 2.5, 15.5 - t * t * 10, z], r: [0.5, i, Math.sin(i * 5) * 0.2] }, '#4a3a40', 5); }
      return s.build(); })();
    const hide = sky.matte({ side: 2, flatShading: true }, { rim: 0.6, rimColor: '#ff7a30', grain: 0.8, grainSize: 4, vertex: 'transformed.x += sin(kTime * 0.9 + position.z * 0.03) * smoothstep(-10.0, 80.0, position.z) * 7.0;', fragment: '{ float c = plates(vec2(atan(vKPos.x, vKPos.y + 1.0) * 3.2, vKPos.z * 0.11)); gl_FragColor.rgb += hot(smoothstep(0.1, 0.0, c) * smoothstep(9.0, -9.0, vKPos.y + 9.0 * kn(vKPos * 0.12)) * 0.8) + vec3(0.8, 0.17, 0.03) * smoothstep(2.0, -14.0, vKPos.y) * 0.6; for (int i = -1; i < 2; i += 2) gl_FragColor.rgb += vec3(2.0, 3.0, 3.2) * smoothstep(1.7, 0.9, distance(vKPos, vec3(float(i) * 11.5, 2.0, -47.0))); }' });
    lavaHead(hide as never);
    const whale = sp.mesh(beast, hide, {}, [sOut - 200, sTube], 10), wc = pol(A1 + 1.62, 62, LAKE), wd = tr.at(sMid).fwd.clone().setY(0).normalize();
    const calf = sp.mesh(beast.clone(), hide, { s: 0.36 }, [sOut - 200, sTube], 10);
    const splashP: Puff[] = []; for (let i = 0; i < 12; i++) splashP.push({ p: wc.clone().addScaledVector(wd, (i % 2 ? 72 : -72) + r.range(-14, 14)).add(new Vector3(r.range(-14, 14), r.range(0, 14), r.range(-14, 14))), size: r.range(10, 20), a: 0.6, color: '#ff8a30' });
    const splash = puffs(sp, splashP, { add: true, s: [sOut - 100, sTube], reach: 10 });
    const look = new Vector3();
    sp.onTick((_, t) => {
      wake.value = smooth(sIn + (sOut - sIn) * 0.55, sOut + 60, t.s) * 0.85 + 0.15; lakeU.uT.value.copy(t.pos).setY(t.pos.y < LAKE + 60 ? 0 : 1); if (t.pos.y > LAKE + 60) lakeU.uT.value.x = 1e5;
      const leap = (m: typeof whale, k: number, off: number, sc: number) => { m.position.copy(wc).addScaledVector(wd, lerp(-95, 95, k) * lerp(1, 0.6, 1 - sc)).add(new Vector3(-wd.z * off, 0, wd.x * off)); m.position.y = LAKE - 34 * sc + 62 * sc * Math.sin(Math.PI * clamp(k)) ; const vy = 62 * sc * Math.PI * Math.cos(Math.PI * clamp(k)); look.copy(m.position).addScaledVector(wd, -190).add(new Vector3(0, -vy, 0)); m.lookAt(look); };
      const k = (t.s - (sMid - 115)) / 260; leap(whale, k, 0, 1); leap(calf, k - 0.18, 34 * h, 0.4); whale.visible = whale.visible && k > -0.05 && k < 1.1; calf.visible = whale.visible;
      splash.visible = splash.visible && k > 0; lakeU.uW.value.set(wc.x + wd.x * lerp(-70, 70, smooth(0.4, 0.6, k)), wc.z + wd.z * lerp(-70, 70, smooth(0.4, 0.6, k)), bump(-0.05, 0.1, 0.95, 1.4, k));
    });

    // Causeway: hexagonal stacks standing in the lake, and on one of them somebody fishing.
    { const s = new Shape(), at: Puff[] = []; const hex = (p: Vector3, w: number, top: number) => s.cyl(w, w * 1.1, top - LAKE + 6, { p: [p.x, (top + LAKE - 6) / 2, p.z], r: [0, noise2(p.x, p.z) * 2, 0] }, (q) => col('#6b3a30', '#3a3038', smooth(LAKE, LAKE + 14, q.y)), 6);
      for (let q = sOut + 8; q < sTube + 10; q += 9) { const f = tr.at(q); hex(f.p.clone().addScaledVector(f.right, -0.4 + Math.sin(q)), 6.2, f.p.y - 1); for (let j = 0; j < 2; j++) { const x = r.sign() * r.range(9, 26); hex(f.p.clone().addScaledVector(f.right, x).setY(0), r.range(2.4, 5), LAKE + r.range(2, 15)); } }
      for (let i = 0; i < 60; i++) { const a = r() * TAU, p = pol(a, r.range(200, 246), 0); if (tr.dist(p.clone().setY(LAKE + 20)) > 20) hex(p, r.range(4, 9), LAKE + r.range(4, 34) * r()); }
      const f = tr.at(sMid + 62), b = f.p.clone().addScaledVector(f.right, h * 21); b.y = LAKE + 17; hex(b, 6, b.y); const H = (x: number, y: number, z: number) => new Vector3(b.x + x, b.y + y, b.z + z);
      s.box(3, 2.4, 3, { p: H(2, 1.2, 1.5) }, '#7a5b45').cone(2.9, 1.7, { p: H(2, 3.2, 1.5), r: [0, 0.78, 0] }, '#3a2c2c', 4).cyl(0.3, 0.55, 1.2, { p: H(-3, 1, -1) }, '#d8c7a0').ball(0.34, { p: H(-3, 1.9, -1) }, '#e9c39a', 1).cone(0.75, 0.45, { p: H(-3, 2.25, -1) }, '#e0d2a4', 9).beam(H(-3.2, 1.2, -1.2), H(-8.5, 4.6, -4), 0.12, '#d8c7a0').beam(H(-8.5, 4.6, -4), H(-9.2, -17, -4.4), 0.05, '#fff2d0');
      at.push({ p: H(0.3, 1.6, 1.2), size: 1.6, a: 1, color: '#8fe8ff' }, { p: H(-9.2, -14, -4.4), size: 3, a: 0.8, color: '#ffd08a' });
      sp.mesh(s.build(), sky.matte({}, { rim: 0.4, rimColor: '#ff6a28', grain: 0.6, grainSize: 3 }), {}, [sIn, sTube], 100); puffs(sp, at, { add: true, near: 0.05, drift: 0, s: [sOut, sTube], reach: 60 }); }
    await ctx.breathe();

    // ---- The lava tube, still bright at the door, black by the end.
    { const n = 80, s0 = sTube - 12, g = sheet(26, n, (u, v, o) => { const s = lerp(s0, L - 1, v), a = u * TAU, f = tr.at(s), flare = 9 * Math.exp(-(s - s0) / 38), rib = 1.1 * Math.pow(Math.abs(Math.sin(s * 0.17)), 6), R = 10.5 + flare - rib + 2.4 * fbm(Math.cos(a) * 2, Math.sin(a) * 2, s * 0.045, 3); const y = Math.sin(a) * R + 4; o.copy(f.p).addScaledVector(f.right, Math.cos(a) * R * 1.08); o.y += Math.max(y, -1.4 - (Math.abs(Math.cos(a)) > 0.45 ? 2.6 : 0)); });
      const m = sky.matte({ side: 2, flatShading: true }, { rim: 0, grain: 0.8, grainSize: 2.4, head: 'uniform vec3 uDoor;', uniforms: { uDoor: { value: tubeDoor } }, fragment: '{ float far = distance(vKW, uDoor); float life = smoothstep(330.0, 20.0, far); gl_FragColor.rgb += vec3(1.0, 0.3, 0.1) * 0.4 * pow(1.0 - abs(dot(normalize(normal), kV)), 3.0) * life; float c = plates(vKW.xz * 0.3 + vKW.y * 0.21); gl_FragColor.rgb += hot(smoothstep(0.07, 0.0, c) * smoothstep(0.5, 0.95, kn(vKW * 0.09) * 0.85 + life * 0.3) * life * 0.8) + vec3(1.0, 0.22, 0.04) * exp(-far * 0.02) * (0.1 + gl_FragColor.rgb * 3.0); }' + endFade(tr) });
      lavaHead(m as never); sp.mesh(new Shape().add(g, {}, '#453a40').build(), m, {}, [sMid, L], 200);
      const st = new Shape(); for (let i = 0; i < 90; i++) { const s = lerp(sTube + 10, L - 70, r()), x = r.range(-7.5, 7.5), f = tr.at(s); if (Math.abs(x) < 3.5) continue; st.cone(r.range(0.4, 1), r.range(2, 4.4), { p: f.p.clone().addScaledVector(f.right, x).add(new Vector3(0, 11.2 - Math.abs(x) * 0.25, 0)), r: [Math.PI, 0, 0] }, '#5a4448', 5); }
      sp.mesh(st.build(), sky.matte({}, { rim: 0.15 }), {}, [sTube, L], 200); }

    motes(sp, { count: low ? 500 : 900, size: 0.075, color: '#b9b4bf', color2: '#6f6a78', box: 70, drift: [1.5, -2.6, 0.8], wobble: 1.2, opacity: (u) => 0.9 * bump(0.03, 0.09, U(sRim) + 0.02, U(sRim) + 0.09, u) });
    motes(sp, { count: low ? 220 : 420, size: 0.07, color: '#ffb04a', color2: '#ff5a1c', add: true, box: 80, drift: [0.6, 5, -0.4], wobble: 2, twinkle: 0.7, opacity: (u) => bump(U(sRim) - 0.12, U(sRim) + 0.05, U(sTube), U(sTube) + 0.08, u) });
    Score.for(sp, { root: 45, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 0, 5, 1, 0, 3, 4, 1], tempo: 96, tune: [[4, 3], [5, 1], [7, 2], [4, 2], [3, 1], [1, 3], [0, 4], [null, 4]],
      keys: [{ u: 0, wind: 0.5, pad: 0.3, bright: 0.25 }, { u: 0.1, wind: 0.5, pad: 0.5, pluck: 0.4, rumble: 0.4, bright: 0.45 }, { u: U(sRim) - 0.04, drum: 0.6, pluck: 0.6, bass: 0.6, rumble: 0.6, wind: 0.5, bright: 0.6 }, { u: U(sRim) + 0.02, rumble: 0.9, choir: 0.3, bright: 0.5 }, { u: U(sRim) + 0.08, choir: 0.9, drum: 0.9, bass: 0.8, pad: 0.7, rumble: 0.8, hiss: 0.4, bright: 0.8 }, { u: U(sMid), choir: 1, lead: 0.9, drum: 0.9, bass: 0.9, rumble: 1, hiss: 0.6, bright: 1 }, { u: U(sTube) + 0.03, rumble: 0.5, bass: 0.5, pad: 0.4, bell: 0.2, bright: 0.4 }, { u: 1, rumble: 0.25, pad: 0.2, bright: 0.15 }] });
    return sp;
  },
};
export default def;
