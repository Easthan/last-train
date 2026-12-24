// Down the Throat: up a black cone in the ash, over the lip, and down the inside of a mountain to a lake of fire that is not empty.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CylinderGeometry, Matrix4, Points, Quaternion, Sphere, Vector3, Vector4 } from 'three';
import { bump, clamp, col, fbm, lerp, motes, noise2, noise3, PassageDef, Pose, Puff, puffs, ridge, rng, Score, seam, Shape, sheet, smooth, Space, terrain, tube, warp } from '../kit';
import { endFade, halos, lay, RELIEF } from './_lay';

const RIM = 262, LAKE = -190, TAU = Math.PI * 2;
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
    // Down the wall one way, across the open shaft on a viaduct in one great S, then down the opposite wall the other way.
    const A0 = 2.42, B0 = 5.0, B1 = B0 + Math.PI, A1 = 5.74, len1 = 606, lenS = 735, len2 = 600, all = len1 + lenS + len2;
    const yL = (l: number) => lerp(244, LAKE + 30, l / all), R1 = wallR(yL(len1)) - 15, R2 = wallR(yL(len1 + lenS)) - 15;
    const yt = (a: number): number => a < A0 ? yt(a + TAU) : a < B0 ? yL((len1 * (a - A0)) / (B0 - A0)) : a < A1 ? lerp(yL(len1 + R1 * (a - B0)), LAKE + 30, smooth(B0 + 0.3, A1, a)) : a < B1 ? yL(all - (len2 * (a - A1)) / (B1 - A1)) : lerp(yL(len1 + lenS - R2 * (a - B1)), 244, smooth(B1 + 0.27, A0 + TAU, a));
    for (let i = 0; i < 10; i++) { const y = yL((len1 * i) / 10); P.push(pol(lerp(A0, B0, i / 10), wallR(y) - 15, y)); }
    for (let i = 0; i < 9; i++) { const f = (i / 9) * Math.PI / 2; P.push(pol(B0 + f, R1 * Math.cos(f), yL(len1 + (lenS * i) / 18))); }
    for (let i = 9; i > 0; i--) { const f = (i / 9) * Math.PI / 2; P.push(pol(B1 + f, R2 * Math.cos(f), yL(len1 + lenS * (1 - i / 18)))); }
    for (let i = 0; i <= 10; i++) { const y = yL(len1 + lenS + (len2 * i) / 10); P.push(pol(lerp(B1, A1, i / 10), wallR(y) - 15, y)); }
    P.push(pol(A1 - 0.4, 222, LAKE + 25), pol(A1 - 0.85, 172, LAKE + 23), pol(A1 - 1.45, 140, LAKE + 22), pol(A1 - 2.05, 165, LAKE + 21), pol(A1 - 2.45, 222, LAKE + 20), pol(A1 - 2.68, 285, LAKE + 19));
    { const a = P[P.length - 2], d = P[P.length - 1].clone().sub(a).setY(0).normalize(), up = new Vector3(0, 1, 0); let q = P[P.length - 1].clone();
      for (let i = 0; i < 5; i++) { d.applyAxisAngle(up, (i < 3 ? -0.13 : 0) * h); q = q.clone().addScaledVector(d, 66).setY(LAKE + 19); P.push(q); } }
    const tr = lay(P, { max: 17 }), L = tr.length;
    const sAt = (p: Vector3) => { let b = 1e9, k = 0; tr.points.forEach((q, i) => { const d = q.distanceToSquared(p); if (d < b) { b = d; k = i; } }); return (k / (tr.points.length - 1)) * L; };
    const sRim = sAt(pol(2.08, 258, 254)), sIn = sAt(pol(A0, wallR(244) - 15, 244)), sOut = sAt(pol(A1, wallR(LAKE + 30) - 15, LAKE + 30)), sMid = sAt(pol(A1 - 1.45, 140, LAKE + 22)), sTube = sAt(pol(A1 - 2.6, 260, LAKE + 20)), U = (s: number) => s / L;
    const sA = sAt(pol(B0, R1, yL(len1))), sX = sAt(pol(B0 + 1.5, 10, yL(len1 + lenS / 2))), sB = sAt(pol(B1, R2, yL(len1 + lenS)));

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
    const sky = sp.sky, train = { value: new Vector3() }, crowd: [Pose[], [number, number]][] = [], inner: [number, number][] = []; sp.onTick((_, q) => { train.value.copy(q.pos); }); await ctx.breathe();

    // ---- The outside: a black cone combed by lava rivers.
    const ang = (x: number, z: number) => { const a = Math.atan2(-(z - C.z), h * (x - C.x)); return a < 0 ? a + TAU : a; };
    const river = (x: number, z: number, d: number) => { const a = ang(x, z); let m = -99; RIVERS.forEach(([b, w], i) => { let e = a - b - wob(d, i); e -= Math.round(e / TAU) * TAU; m = Math.max(m, w - Math.abs(e) * d); }); return m; }; // > 0 inside a river
    const height = (x: number, z: number, nr: { d: number; y: number; s: number }) => {
      const d = Math.hypot(x - C.x, z - C.z), a = ang(x, z), rv = river(x, z, d);
      let y = cone(Math.max(d, 250)) + 26 * smooth(400, 285, d);
      y += (ridge(a * 9 + 3, d * 0.004, 3) - 0.5) * 34 * smooth(1300, 500, d) * smooth(-6, -40, rv) + fbm(x * 0.03, z * 0.03, 0, 3) * 4;
      y += ridge(x * 0.004, z * 0.004, 4) * 60 * smooth(700, 1100, d);
      if (nr.s < sRim + 60) y = lerp(nr.y - 1.6, y, d > radAt(Math.max(-137, nr.y - 1)) ? smooth(10, 44, nr.d) : smooth(26, 74, nr.d));
      return y - 11 * smooth(-12, 4, rv);
    };
    const rock = sky.matte({}, { rim: 0.3, headFrag: RELIEF, uniforms: { uC: { value: new Vector3(C.x, h, C.z) } }, head: `uniform vec3 uC; ${''}`, fragment: `
      { float kd = length(vKRay); gl_FragColor.rgb *= relief(vKW * vec3(1.0, 1.6, 1.0), 9.0, 2.0); if (kd < 130.0) gl_FragColor.rgb *= mix(1.0, relief(vKW, 1.5, 2.0), smoothstep(130.0, 20.0, kd)); }
      { vec2 e = vKW.xz - uC.xz; float d = length(e), a = atan(-e.y, e.x * uC.y); float g = -99.0;
        ${RIVERS.map(([b, w], i) => `{ float q = a - ${b.toFixed(3)} - 0.13 * sin(d * 0.011 + ${(i * 2).toFixed(1)}) - 0.045 * sin(d * 0.031 + ${(i * 5).toFixed(1)}); q -= floor(q / 6.28319 + 0.5) * 6.28319; g = max(g, ${w.toFixed(1)} - abs(q) * d); }`).join('\n')}
        if (d > 250.0) { float n = kn(vec3(a * 60.0, d * 0.10 + kTime * 1.6, 1.0)), n2 = kn(vec3(a * 170.0, d * 0.22 + kTime * 2.2, 4.0)); float in_ = smoothstep(-1.0, 3.0, g);
          float ht = 0.35 + 0.35 * smoothstep(2.0, 12.0, g) + (n - 0.35) * 0.75 - 0.3 * n2;
          { float nr = smoothstep(110.0, 15.0, length(vKRay)); ht += nr * (0.5 * (kn(vec3(vKW.xz * 0.9, vKW.y * 0.5 + kTime * 2.6)) - 0.5) - 0.55 * smoothstep(0.58, 0.68, kn(vec3(vKW.xz * 0.33 + 4.0, vKW.y * 0.2 + kTime * 1.1)))); }
          vec3 l = vec3(2.6, 0.0, 0.0) * smoothstep(0.02, 0.55, ht) + vec3(0.0, 1.25, 0.0) * smoothstep(0.28, 0.95, ht) + vec3(0.0, 0.0, 0.5) * smoothstep(0.65, 1.2, ht);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, l, in_) + vec3(3.2, 0.42, 0.03) * smoothstep(0.022, 0.0, abs(kn(vec3(vKW.xz * 0.035, 2.0)) - 0.5 + 0.08 * (kn(vec3(vKW.xz * 0.2, 5.0)) - 0.5))) * smoothstep(0.52, 0.7, kn(vec3(vKW.xz * 0.012, 6.0))) * smoothstep(5.0, 24.0, -g) * smoothstep(700.0, 200.0, length(vKRay)) + vec3(1.0, 0.24, 0.05) * exp(min(0.0, g) * 0.055) * (1.0 - in_) * 0.42 * (0.4 + gl_FragColor.rgb * 4.0); } } ${endFade(tr, 110)}` });
    await terrain(sp, ctx, {
      mat: rock, height, width: 620, cell: 9, reach: 700,
      hole: (g) => { const d = Math.hypot(g.x - C.x, g.z - C.z), a = ang(g.x, g.z); return d < 272 || (d < 290 + 82 * smooth(2.66, 2.8, a) && a > 2.66 && a < 5.35); },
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

    // The forge-folk's works on the way up: a flume that carries lava down beside the line, smelters, vents, people.
    { const s = new Shape(), lit: Puff[] = [], vent: Puff[] = [], who: Pose[] = [], a0 = 150, a1 = sRim - 96, N = Math.round((a1 - a0) / 7);
      const up = (q: number, x: number, y: number) => tr.offFlat(q, -h * x, y), facing = (q: number) => { const f = tr.at(q).fwd; return Math.atan2(f.z, -f.x) + (h > 0 ? 0 : Math.PI); };
      const top = (q: number) => 4.6 + 1.6 * Math.sin(q * 0.011), off = (q: number) => 19 + 3.5 * Math.sin(q * 0.017);
      const cut = (q: number) => { const p = tr.at(q).p; return river(p.x, p.z, Math.hypot(p.x - C.x, p.z - C.z)) > -26; };
      const flow: Vector3[] = [], runs: Vector3[][] = [];
      for (let i = 0; i <= N; i++) { if (i % 24 === 23) await ctx.breathe(); const q = lerp(a0, a1, i / N), a = up(q, off(q), top(q)); if (cut(q)) { if (flow.length > 2) runs.push(flow.splice(0)); flow.length = 0; continue; } flow.push(a);
        const q2 = lerp(a0, a1, (i + 1) / N); if (i < N && !cut(q2)) { const b = up(q2, off(q2), top(q2)), d = b.clone().sub(a).setY(0).normalize(), n = new Vector3(-d.z, 0, d.x); for (const k of [-1.7, 1.7]) s.beam(a.clone().addScaledVector(n, k), b.clone().addScaledVector(n, k), 0.5, '#4d3f47', 1.5); s.beam(a.clone().setY(a.y - 0.9), b.clone().setY(b.y - 0.9), 3.6, '#352c34', 0.5); }
        if (i % 2 === 0) { for (const k of [-1.3, 1.3]) s.beam(a.clone().setY(a.y - 1), a.clone().add(new Vector3(k * 1.3, -13, k)), 0.6, '#3d333b'); }
        if (i % 6 === 3) { vent.push({ p: up(q, 27, 7), size: 9, a: 0.5, color: '#b09ab8', stretch: 0.7 }, { p: up(q, 29, 18), size: 14, a: 0.32, color: '#a08cae' }); s.cone(3.4, 3.6, { p: up(q, 27, 0.6) }, '#3a313b', 7); lit.push({ p: up(q, 27, 3), size: 6, a: 0.8, color: '#ff6a24' }); }
        if (i % 7 === 1) { const q0 = facing(q), z = r.range(4, 5.5), w = up(q, 33, 1); // a smelter: beehive, chimney, open door
          s.lathe([[1.05, -0.4], [1, 0.5], [0.85, 1.05], [0.5, 1.4], [0.34, 1.5], [0.3, 2.5], [0.4, 2.6]].map(([x, y]) => [x * z, y * z]), { p: w }, (p) => col('#5b4650', '#2c2530', smooth(0, z * 2.4, p.y - w.y)), 11); const dv = new Vector3(Math.sin(q0), 0, Math.cos(q0)), door = w.clone().addScaledVector(dv, z * 0.98);
          s.box(z * 0.8, z * 0.95, 0.5, { p: door.clone().setY(w.y + z * 0.35), r: [0, q0, 0] }, '#ff9a3a'); lit.push({ p: door.clone().addScaledVector(dv, 0.8).setY(w.y + z * 0.4), size: z * 1.7, a: 0.8, color: '#ff7a2a' }, { p: w.clone().setY(w.y + z * 2.9), size: z * 1.5, a: 0.7, color: '#ff6a20' }); vent.push({ p: w.clone().setY(w.y + z * 4), size: z * 2, a: 0.42, color: '#7d6478' });
          who.push({ p: up(q + 5, 13.5, -1.3), r: [0, q0, 0], s: 1.25 }, { p: up(q + 9, 14.5, -1.4), r: [0, q0 + 0.8, 0], s: 1.05 }); }
        if (i % 5 === 2) { const z = r.range(2.2, 3), w = up(q, -r.range(12, 15), -1.6), q0 = facing(q) + Math.PI, dv = new Vector3(Math.sin(q0), 0, Math.cos(q0)); if (tr.dist(w) > 10) { s.sphere(z, { p: w, s: [1.2, 1.1, 1.2] }, (p) => col('#4a3238', '#5f5468', smooth(0, z, p.y - w.y)), 10, 7).cyl(0.35, 0.45, z, { p: w.clone().setY(w.y + z * 1.3) }, '#3a2f38', 6).box(0.9, 1.5, 0.3, { p: w.clone().addScaledVector(dv, z * 1.15).setY(w.y + 0.7), r: [0, q0, 0] }, '#ffb454'); lit.push({ p: w.clone().addScaledVector(dv, z * 1.4).setY(w.y + 1), size: 4.5, a: 0.7, color: '#ff8a34' }); vent.push({ p: w.clone().setY(w.y + z * 2.6), size: 3.4, a: 0.4, color: '#8a7a90' }); who.push({ p: up(q + 4, -9.5, -1.4), r: [0, q0, 0], s: 1.1 }); } }
        if (i % 7 === 5) { const w = up(q, 12.5, 0); s.box(0.3, 5, 0.3, { p: w.clone().setY(w.y + 1.5) }, '#241d26').box(1, 1.1, 1, { p: w.clone().setY(w.y + 4.2) }, '#bff4ff'); lit.push({ p: w.setY(w.y + 4.2), size: 2.4, color: '#59d4ff' }); } }
      if (flow.length > 2) runs.push(flow);
      sp.mesh(s.build(), sky.matte({ side: 2 }, { rim: 0.4, rimColor: '#ff6a30', glowVertex: 0.8, headFrag: RELIEF, fragment: 'gl_FragColor.rgb *= relief(vKW, 1.1, 1.4);' }), {}, [a0, a1], 350);
      const lv = new Shape(); for (const f of runs) for (let i = 0; i < f.length - 1; i++) { const a = f[i], b = f[i + 1], d = b.clone().sub(a).setY(0).normalize(), n = new Vector3(-d.z, 0, d.x); lv.add(sheet(1, 1, (u, v, o) => o.copy(a).lerp(b, v).addScaledVector(n, (u - 0.5) * 3).setY(lerp(a.y, b.y, v) + 0.35))); }
      sp.mesh(lv.build(), sky.shader({ side: 2, head: LAVA, vertex: '', fragment: 'col.rgb = hot(0.45 + 0.75 * kn(vec3(vW.xz * 0.5, vW.y * 0.6 + kTime * 1.6)) - 0.25 * kn(vW * 2.0 + kTime));' }), {}, [a0, a1], 350);
      halos(sp, lit, { s: [a0, a1], reach: 350, core: 0.05 }); puffs(sp, vent, { shade: '#5a4466', s: [a0, a1], reach: 250, drift: 1.5 });
      crowd.push([who, [a0, a1]]); }
    await ctx.breathe();
    // The rim gate: two leaning horns of rock with a beacon in each.
    { const s = new Shape(), lit: Puff[] = []; for (const k of [-1, 1]) { const b = tr.offFlat(sRim - 34, k * 15, -6), t = tr.offFlat(sRim - 30, k * 9.5, 27), m = b.clone().lerp(t, 0.55).add(tr.offFlat(sRim - 34, k * 5, 0).sub(tr.offFlat(sRim - 34, 0, 0))); s.tube([b, m, t], (q, a) => lerp(5, 0.9, q) * (1 + 0.12 * Math.sin(a * 5)), { seg: 12, ring: 9, color: (p) => col('#3a3038', '#8a6a70', smooth(b.y, t.y, p.y)) }); s.ball(1.5, { p: t.clone().setY(t.y + 1) }, '#ffd08a', 1); lit.push({ p: t.setY(t.y + 1), size: 13, a: 0.9, color: '#ff9a3a' }); }
      sp.mesh(s.build(), sky.matte({}, { rim: 0.5, glowVertex: 0.3, headFrag: RELIEF, fragment: 'gl_FragColor.rgb *= relief(vKW, 2.0, 2.0);' }), {}, sRim, 300); halos(sp, lit, { s: sRim, reach: 300, core: 0.05 }); }
    await ctx.breathe();


    // ---- The throat: strata, buttresses, and long galleries cut into the rock beside the line.
    const aNotch = 2.06, FALLS: [number, number, number][] = ([[2.95, 0, 11], [3.85, 0, 19], [4.6, 0, 12], [6.3, 0, 12], [7.0, 0, 10], [7.75, 0, 15]] as [number, number, number][]).map(([a, , w]) => [a, yt(a) - 30, w]); FALLS.push([5.36, 236, 25], [8.44, 196, 20]);
    const wrap = (a: number) => a - Math.round(a / TAU) * TAU;
    const tubeDoor = tr.at(sTube).p.clone().add(new Vector3(0, 4, 0));
    const un = (p: Vector3) => { const a = ang(p.x, p.z); return a < 2.05 ? a + TAU : a; };
    /** How deep the gallery beside the line is at an angle. */
    const dep = (a: number) => Math.max(smooth(2.64, 2.82, a) * smooth(5.29, 5.15, a) * (1 - bump(3.78, 3.83, 3.88, 3.93, a)), smooth(5.72, 5.84, a) * smooth(8.38, 8.26, a)) * (60 + 34 * noise2(a * 2.3 + ctx.seed, 3));
    const basalt = sky.matte({ side: 2 }, { rim: 0.35, head: `uniform vec4 uC; uniform vec3 uDoorA, uDoorB;`, uniforms: { uC: { value: new Vector4(C.x, h, C.z, yL(len1 + lenS * 0.6)) }, uDoorA: { value: tr.offFlat(sTube - 45, 0, 4) }, uDoorB: { value: tr.offFlat(sTube + 60, 0, 4) } }, headFrag: LAVA + RELIEF, fragment: `
      { vec2 e = vKW.xz - uC.xz; float a = atan(-e.y, e.x * uC.y), up = vKW.y - (${LAKE.toFixed(1)}), kd = length(vKRay); vec3 dA = vKW - uDoorA, dB = uDoorB - uDoorA; if (length(dA - dB * clamp(dot(dA, dB) / dot(dB, dB), 0.0, 1.0)) < 15.5) discard;
        float g = 0.0; ${FALLS.map(([b, y, w]) => `{ float q = a - ${wrap(b).toFixed(3)}; q -= floor(q / 6.28319 + 0.5) * 6.28319; g += exp(-abs(q) * ${(230 / (w * 1.8)).toFixed(2)}) * smoothstep(${(y + 40).toFixed(1)}, ${(y - 20).toFixed(1)}, vKW.y); }`).join(' ')}
        float inn = smoothstep(4.0, 14.0, length(e) - 268.0 + 42.0 * smoothstep(-60.0, 240.0, vKW.y)) * (1.0 - (1.0 - step(2.62, a) * 1.0) * step(-0.98, a) * step(170.0, vKW.y));
        float w = kn(vKW * 0.02) * 9.0, band = vKW.y * 0.16 + w; gl_FragColor.rgb *= mix(vec3(0.72, 0.7, 0.86), vec3(1.3, 1.04, 0.92), kh(vec3(floor(band), 2.0, 4.0)) * 0.6 + 0.4 * smoothstep(0.0, 1.0, fract(band)));
        gl_FragColor.rgb *= relief(vKW * vec3(1.0, 2.0, 1.0), 24.0, 2.0) * relief(vKW * vec3(1.0, 1.7, 1.0), 5.5, 1.8); if (kd < 120.0) gl_FragColor.rgb *= mix(1.0, relief(vKW, 1.1, 1.8), smoothstep(120.0, 20.0, kd));
        float ck = abs(kn(vKW * 0.05) - 0.5 + 0.09 * (kn(vKW * 0.33) - 0.5)); float ember = smoothstep(0.02, 0.0, ck) * smoothstep(0.45, 0.75, kn(vKW * 0.013 + 5.0) + 0.45 * exp(-up / 70.0) - 0.05);
        gl_FragColor.rgb += vec3(0.05, 0.085, 0.2) * smoothstep(0.0, 260.0, vKW.y) * (1.0 - inn) * (0.6 + gl_FragColor.rgb * 4.0);
        gl_FragColor.rgb += vec3(1.0, 0.27, 0.05) * (exp(-up / 60.0) * 0.8 * (1.0 - 0.5 * inn) + g * 0.55) * (0.05 + gl_FragColor.rgb * 5.0) + hot(ember * (0.42 + 0.15 * sin(kTime + w))) * (1.0 - 0.6 * inn);
        float deep = smoothstep(18.0, 85.0, length(e) - 268.0 + 42.0 * smoothstep(-60.0, 240.0, vKW.y)); float fl = max(0.0, normalize(normal).y); vec3 cool = vKW.y > uC.w ? vec3(0.62, 0.42, 0.62) : vec3(0.2, 0.62, 0.6);
        vec3 hall = mix(vec3(dot(gl_FragColor.rgb, vec3(0.5, 0.4, 0.1))), gl_FragColor.rgb, 0.45) * 1.5 * mix(vec3(1.25, 0.62, 0.34), cool * 0.62, clamp(deep * 0.75 + 0.45 * kn(vKW * 0.03) - 0.1, 0.0, 1.0)); gl_FragColor.rgb = mix(gl_FragColor.rgb, hall, inn); }` });
    const crest = (a: number) => { const e = wrap(a - aNotch) * 262; return lerp(252.2, RIM + 34 + 26 * fbm(Math.cos(a) * 3, Math.sin(a) * 3, 5, 3), smooth(40, 95, e < 0 ? -e * 0.55 : e)); };
    { const NU = low ? 192 : 300, up = low ? 15 : 22, dn = low ? 15 : 22, parts = 12, NG = 13, NV = 5 + up + NG + dn;
      const rockR = (a: number, y: number, y0: number) => { const ca = Math.cos(a), sa = Math.sin(a), n = 20 * fbm(ca * 5, sa * 5, y * 0.009, 3) + 9 * (ridge(ca * 7 + 20, sa * 7 + y * 0.02, 3) - 0.5) + 8 * (Math.abs(((y / 34 + noise2(ca * 4 + 9, sa * 4) * 3) % 1 + 1) % 1 - 0.5) * 2 - 0.5); return Math.max(wallR(y) - 4, wallR(y) + n * smooth(6, 40, Math.abs(y - y0))); };
      for (let q = 0; q < parts; q++) {
        const g = sheet(NU / parts, NV, (u, v, o) => {
          const a = 2.05 + ((q + u) / parts) * TAU, ca = Math.cos(a), sa = Math.sin(a), cr = crest(a), k = Math.round(v * NV), y0 = yt(a), D = dep(a), z = Math.min(1, D / 60), T = Math.min(cr - 10, y0 + 27 + 6 * noise2(ca * 8, sa * 8 + 2));
          let y: number, R: number;
          if (k < 5) { y = cr - [46, 22, 7, 0, 2.5][k]; R = [312, 296, 280, 266, 250][k] + 7 * fbm(ca * 6, sa * 6, k, 2); if (k < 4) R = lerp(R, 268 - k * 4, a > TAU ? bump(1.1, 1.4, 2.1, 2.2, a - TAU) : bump(1.1, 1.4, 2.1, 2.2, a)); }
          else if (k < 5 + up) { y = lerp(cr - 9, T, (k - 5) / up); R = lerp(rockR(a, y, y0), 246, smooth(cr - 40, cr - 9, y)); }
          else if (k < 5 + up + NG) { const i = k - 5 - up, X = [0, 6, D * 0.4, D * 0.75, D * 0.97, D, D * 0.99, D * 0.64, D * 0.6, 15, 14, 5, 4][i] * (i > 8 ? z : 1), Yp = [T - y0, T - y0 + 3, T - y0 + 9, T - y0 + 5, 21, 14, 7, 7, 0.4, -0.4, -4.5, -4.5, -2][i];
            y = y0 + lerp(lerp(T - y0, -2, i / (NG - 1)), Yp, z); R = wallR(y0) + X + (i > 1 && i < 8 ? 5 * fbm(a * 30, i * 1.3, 2, 2) * z : 0); if (T < y0 + 12) R = Math.max(R, 246); }
          else { const t = (k - 5 - up - NG + 1) / dn; y = lerp(y0 - 2, LAKE - 8, t); R = rockR(a, y, y0) - 12 * smooth(0.94, 1, t); }
          if (k >= 5 && a > 2.05 && a < 2.55) R = Math.max(R, 14 + Math.min(248, a < 2.24 ? lerp(258, 226, (a - 2.08) / 0.16) : lerp(226, 211, (a - 2.24) / 0.18)));
          o.copy(pol(a, R, y));
        });
        const s = new Shape().add(g, {}, (p) => { const b = noise3(p.x * 0.03, p.y * 0.03, p.z * 0.03); return col('#3f3946', '#7d6c7a', b).lerp(col('#8a5648', '#a06a4c', 0.5), 0.5 * smooth(0.55, 0.8, noise2(p.y * 0.03, 4))); });
        sp.mesh(s.build(), basalt, {}, [sRim - 60, sTube], 30); await ctx.breathe();
      } }

    // Two walls, two directions. `sd` is the side the rock is on, as a sign along `right`.
    const WALLS: { s0: number; s1: number; sd: number }[] = [{ s0: sIn, s1: sA + 46, sd: h }, { s0: sB - 46, s1: sOut, sd: -h }], inS: [number, number] = [sIn, sTube];
    const at = (s: number, x: number, y: number, sd: number) => tr.offFlat(s, sd * x, y), depS = (s: number) => dep(un(tr.at(s).p));
    /** Turns a thing so its +Z looks at the line. */
    const face = (s: number, sd: number) => { const f = tr.at(s).fwd, z = new Vector3(f.z, 0, -f.x).normalize().multiplyScalar(sd), y = new Vector3(0, 1, 0); return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z)); };
    const lamp: Puff[] = [], fire: Puff[] = [], smoke: Puff[] = [];
    for (const [w, W] of WALLS.entries()) {
      const { s0, s1, sd } = W, a = w ? s0 - 8 : s0 - 70, b = w ? s1 + 26 : s1 + 8, N = low ? 110 : 190, prof: [number, number][] = [[18.5, -1.7], [9, -0.7], [4.4, -1.1], [-4.6, -1.1], [-6.4, -2.6], [-3, -9], [10, -20], [30, -44]];
      const g = sheet(7, N, (u, v, o) => { const s = lerp(a, b, v), k = Math.round(u * 7), [x, y] = prof[k], n = k > 3 ? noise2(s * 0.09, k) : noise2(s * 0.12, k) * 0.35, fade = w ? smooth(b, b - 86, s) : 1; o.copy(at(s, x - (k >= 4 ? n * 4 * fade : 0) + (k > 4 ? (1 - fade) * 6 : 0), y - (k > 4 ? n * 9 : 0), sd)); });
      sp.mesh(new Shape().add(g, {}, (p, n) => col('#2a242d', '#6d5a5c', Math.abs(n.y) > 0.5 ? 0.8 * noise3(p.x * 0.1, 0, p.z * 0.1) + 0.2 : 0.1)).build(), sky.matte({ side: 2 }, { rim: 0.35, headFrag: RELIEF, fragment: `gl_FragColor.rgb *= relief(vKW, 1.4, 1.8) * relief(vKW, 6.0, 1.6); gl_FragColor.rgb += vec3(0.05, 0.085, 0.2) * smoothstep(0.0, 260.0, vKW.y) * (0.4 + gl_FragColor.rgb * 4.0); gl_FragColor.rgb += vec3(1.0, 0.27, 0.05) * exp(-(vKW.y - (${LAKE}.0)) / 60.0) * 0.8 * (0.05 + gl_FragColor.rgb * 4.0);` }), {}, [s0, sOut], 200);
      await ctx.breathe();

      // A river of fire runs along the gallery, between the line and the town.
      const can = new Shape(); for (let s = s0; s < s1; s += 8) { const z = Math.min(depS(s), depS(s + 8)); if (z > 40) can.add(sheet(1, 1, (u, v, o) => o.copy(at(s + v * 8, 19.5 + u * 10, -2.9, sd)))); }
      sp.mesh(can.build(), sky.shader({ side: 2, head: LAVA, vertex: '', fragment: 'float e = plates(vW.xz * 0.35 + vec2(kn(vec3(vW.xz * 0.1, kTime * 0.3)), kTime * 0.25)); col.rgb = hot(0.3 + 0.55 * smoothstep(0.35, 0.0, e) + 0.35 * kn(vec3(vW.xz * 0.12, kTime * 0.5)));' }), {}, [s0, s1], 120);
      const T: Shape[] = [new Shape(), new Shape(), new Shape(), new Shape()], who: Pose[] = [], bells: Pose[] = [];
      const part = (s: number) => T[Math.min(3, Math.max(0, Math.floor(((s - s0) / (s1 - s0)) * 4)))];
      const put = (s: number, x: number, y: number) => { const q = face(s, sd), o = at(s, x, y, sd); return { q, v: (dx: number, dy: number, dz: number) => new Vector3(dx, dy, dz).applyQuaternion(q).add(o) }; };
      const STONE = w ? ['#3f5058', '#4a6660', '#3a4456', '#6a6a58'] : ['#4a4250', '#6a5150', '#3c3a50', '#8a6a58'], ROOF = w ? ['#2f8a70', '#4fa07a', '#28607a', '#c8a050'] : ['#2f6a78', '#a8452e', '#4a3a70', '#c87a34'];
      const house = (s: number, x: number, y: number, z: number, floors: number) => { const { q, v } = put(s, x, y), S = part(s), W2 = z * r.range(1.1, 1.7), H = z * floors, c = r.pick(STONE), dome = r() < 0.35;
        S.box(W2, H, z, { p: v(0, H / 2, 0), q }, (p) => col(c, '#2a222c', smooth(0, H, p.y - v(0, 0, 0).y) * 0.6)).box(W2 * 1.12, z * 0.12, z * 1.15, { p: v(0, H, 0), q }, '#2b232c');
        if (dome) S.lathe([[0.62, 0], [0.55, 0.28], [0.3, 0.52], [0.05, 0.62], [0.01, 0.95]].map(([a, b]) => [a * z, b * z]), { p: v(0, H, 0) }, r.pick(ROOF), 9); else S.cone(W2 * 0.78, z * 0.8, { p: v(0, H + z * 0.4, 0), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 4)) }, r.pick(ROOF), 4);
        for (let f = 0; f < floors; f++) for (const dx of [-0.3, 0, 0.3]) if (r() < 0.72) S.box(z * 0.17, z * 0.34, 0.2, { p: v(dx * W2, (f + 0.5) * z, z / 2 + 0.05), q }, r() < 0.8 ? '#ffb454' : '#7fe8ff');
        lamp.push({ p: v(0, z * 0.5, z * 0.7), size: z * 1.5, a: 0.4, color: '#ff9a40' }); };
      for (let s = s0 + 20, i = 0; s < s1 - 12; s += w ? 19 : 12.5, i++) { const D = depS(s); if (D < 46) continue; const lx = 15 + D * 0.6, z = r.range(5, 7);
        if (lx > 43) house(s, r.range(35, lx - 5), 0.2, z, r.int(1, 2)); if (i % 3 < 2) house(s + 6, 15 + D * r.range(0.7, 0.85), 7, r.range(5, 7.5), r.int(1, 3)); }
      await ctx.breathe();
      // The gate town clings to the rim, where the rock comes close before the hall opens.
      if (!w) for (let s = s0 - 44, i = 0; s < s0 + 40; s += 7.5, i++) { const z = r.range(3, 3.9); if (depS(s) < 30 && tr.dist(at(s, 11.8 - z / 2, 1, sd)) > 7.5) { house(s, 11.8, -1.4, z, r.int(1, 3)); if (i % 2) house(s + 3, 14.6, 5 + r.range(0, 3), z, r.int(2, 3)); if (i % 3 === 0) who.push({ p: at(s + 4, 8.6, -1, sd), q: face(s, sd), s: 1 }); } }
      // Near things, quick past the glass: pillars, bridges over the fire, cranes with ladles, people.
      for (let s = s0 + 46, i = 0; s < s1 - 20; s += 23, i++) { const D = depS(s), S = part(s); if (D < 42) continue;
        if (i % 3 === 0) for (let k = 0; k < 4; k++) { const t = at(s + (k - 1.5) * 2.1, 14.6 + (k % 2) * 1.5, 0, sd), H = k % 3 ? 33 : 38; S.cyl(1.3, 1.3, H, { p: t.clone().setY(t.y + H / 2 - 4) }, (p) => col('#3a3140', '#8a6660', noise3(p.x, p.y * 0.12, p.z)), 6); }
        else if (i % 3 === 1) { const { q, v } = put(s, 24.5, -0.6); for (let k = -4; k <= 4; k++) { const y = 2.4 * (1 - (k / 4) ** 2); S.box(3.4, 0.6, 1.9, { p: v(0, y, k * 1.75), q }, '#6a5450'); for (const e of [-1.6, 1.6]) S.box(0.25, 1.3, 0.25, { p: v(e, y + 0.9, k * 1.75), q }, '#c98a4a'); } who.push({ p: v(0, 2.7, 0.4), q, s: 1.15 }); lamp.push({ p: v(1.6, 4.6, 0), size: 2.4, color: '#59d4ff' }); S.box(0.7, 0.8, 0.7, { p: v(1.6, 4.6, 0), q }, '#bff4ff').box(0.2, 2.4, 0.2, { p: v(1.6, 3.4, 0), q }, '#2a222c'); }
        else { const { q, v } = put(s, 31, 0); S.box(1.2, 19, 1.2, { p: v(0, 9, -1), q }, '#4a3a40').beam(v(0, 18, -4), v(0, 20, 16), 0.9, '#6a4c44').beam(v(0, 9, -1), v(0, 18.6, 8), 0.5, '#4a3a40').beam(v(0, 19, 10), v(0, 8.5, 10), 0.16, '#c98a4a').lathe([[0.01, -1.6], [1.6, -1.4], [2.1, 1.2], [2.4, 1.3]], { p: v(0, 6.6, 10) }, '#5a4648', 10).cyl(1.9, 1.9, 0.3, { p: v(0, 7.5, 10) }, '#ffcf6a', 10); fire.push({ p: v(0, 8, 10), size: 6, a: 0.7, color: '#ff8a2c' }); }
        for (let k = 0; k < 3; k++) { const q = s + r.range(-10, 10), x = k < 2 ? r.range(15.5, 17.6) : r.range(31, 33); who.push({ p: at(q, x, k < 2 ? -1.6 : 0.1, sd), q: face(q, sd).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r.range(-0.6, 0.6))), s: r.range(0.95, 1.35) }); } }
      await ctx.breathe();
      // Kilns as tall as the hall; and in the lower gallery, the bells they cast, and the giants the bells are for.
      for (let s = s0 + 70, i = 0; s < s1 - 60; s += w ? 118 : 84, i++) { const D = depS(s); if (D < 55) continue; const S = part(s), x = 15 + D * 0.52, { q, v } = put(s, x, 0);
        if (!w) { S.lathe([[9, -1], [9.4, 4], [8.6, 10], [6, 15], [3.4, 18], [3, 30], [3.4, 31]], { p: v(0, 0, 0) }, (p) => col('#7a5148', '#33283a', smooth(0, 20, p.y - v(0, 0, 0).y)), 16).torus(9.2, 0.4, { p: v(0, 5.5, 0), r: [Math.PI / 2, 0, 0] }, '#c98a4a', 18).torus(7.4, 0.4, { p: v(0, 12.6, 0), r: [Math.PI / 2, 0, 0] }, '#c98a4a', 18).cyl(3.4, 3.4, 1, { p: v(0, 3.4, 9), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)) }, '#ffd27a', 14); fire.push({ p: v(0, 3.6, 10.5), size: 16, a: 0.8, color: '#ff7a26' }); for (let k = 0; k < 6; k++) { const t = (k / 6) * TAU; S.box(1, 1.4, 0.4, { p: v(Math.sin(t) * 8.9, 8.6, Math.cos(t) * 8.9), q }, '#ffb454'); } }
        else { // a seated giant, hands on its knees, eyes shut until the train is close
          const R = '#6a7a70', K = '#4a5a5a'; S.box(17, 6, 12, { p: v(0, 2, -1), q }, K).lathe([[5.2, 0], [6.4, 6], [6.2, 10], [3, 13], [2.2, 14]], { p: v(0, 4, -3) }, R, 12).sphere(4, { p: v(0, 20.5, -2), s: [1, 1.15, 1], q }, R, 14, 10).box(3.6, 3.2, 10, { p: v(-4.4, 6.6, 3), q }, R).box(3.6, 3.2, 10, { p: v(4.4, 6.6, 3), q }, R).box(3.4, 8, 3.2, { p: v(-4.4, 2.4, 7), q }, R).box(3.4, 8, 3.2, { p: v(4.4, 2.4, 7), q }, R).beam(v(-6, 13, -2), v(-5, 8.6, 5), 2.2, R).beam(v(6, 13, -2), v(5, 8.6, 5), 2.2, R).cone(5.6, 5, { p: v(0, 26, -2) }, '#2f8f74', 8); for (const e of [-1.5, 1.5]) { S.box(1.3, 0.45, 0.4, { p: v(e, 21, 1.95), q }, '#c8fff0'); lamp.push({ p: v(e, 21, 2.6), size: 3.4, a: 0.8, color: '#6affd0' }); } } }
      if (w) for (let s = s0 + 26, i = 0; s < s1 - 20; s += 17, i++) { const D = depS(s); if (D < 45) continue; bells.push({ p: at(s, i % 2 ? 27 : 15 + D * 0.5, 27, sd), q: face(s, sd), s: i % 2 ? r.range(0.8, 1.05) : r.range(1.3, 1.9) }); }
      const tm = sky.matte({ side: 2 }, { rim: 0.4, rimColor: '#ff7a38', glowVertex: 0.55, headFrag: RELIEF, fragment: 'gl_FragColor.rgb *= relief(vKW, 0.9, 1.2); gl_FragColor.rgb *= mix(vec3(0.62, 0.6, 0.86), vec3(1.5, 0.95, 0.6), kn(vKW * 0.06));' });
      T.forEach((S, i) => { if (S.parts.length) sp.mesh(S.build(), tm, {}, [s0 + ((s1 - s0) * i) / 4, s0 + ((s1 - s0) * (i + 1)) / 4], 330); });
      crowd.push([who, [s0, s1]]); await ctx.breathe();
      if (bells.length) { const B = new Shape().lathe([[0.01, 0], [1.6, -0.3], [2.3, -1.6], [2.7, -4], [3.4, -5.8], [4.4, -6.8], [4.2, -7], [3, -5.6], [2.2, -2]], { p: [0, -4, 0] }, (p) => col('#ffcf80', '#a8642e', smooth(-11, -9.6, p.y) * 0.4 + 0.6 * Math.abs(Math.sin(p.y * 2.2))), 18).ball(0.8, { p: [0, -11.4, 0] }, '#ffd890', 1).box(0.3, 5, 0.3, { p: [0, -2, 0] }, '#3a2c30');
        const ring = sky.matte({ side: 2 }, { rim: 1.1, rimColor: '#ffb060', glowVertex: 0.16, head: 'uniform vec3 uBell;', uniforms: { uBell: train }, vertex: '{ vec3 b = instanceMatrix[3].xyz; float sw = 0.05 + 0.42 * exp(-distance(b, uBell) / 46.0), an = sw * sin(kTime * 2.3 + b.x * 0.1); transformed.yz = mat2(cos(an), sin(an), -sin(an), cos(an)) * transformed.yz; }' });
        for (const m of sp.scatter(B.build(), ring, bells)) sp.onTick((_, t) => { m.visible = t.s > s0 - 250 && t.s < s1 + 100; }); }
      // Falls inside the gallery drop into the river of fire, just beyond the glass.
      for (const t of w ? [0.2, 0.55, 0.86] : [0.3, 0.7]) { const s = lerp(s0, s1, t); if (depS(s) > 45) inner.push([s, sd]); }
      // Cold blue lanterns on the open side, so the eye can follow the line all the way round and down.
      const post = new Shape(); for (let s = s0 + 6; s < s1; s += 34) { const p = at(s, -7, -0.9, sd); if (tr.dist(p) < 6) continue; post.box(0.22, 1.5, 0.22, { p: p.clone().setY(p.y - 0.3) }, '#1c1a20').box(0.6, 0.6, 0.6, { p: p.clone().setY(p.y + 0.6) }, '#bff4ff'); lamp.push({ p: p.setY(p.y + 0.6), size: 1.3, color: '#59d4ff' }); }
      sp.mesh(post.build(), sky.matte({}, { glowVertex: 0.7 }), {}, inS, 200);
    }
    halos(sp, lamp, { s: inS, reach: 200, core: 0.08 }); halos(sp, fire, { s: inS, reach: 200, core: 0.02 }); void smoke;
    // Olivine: green glass that grew in the warm rock.
    { const gl: Puff[] = [], list: Pose[] = [], g = new Shape();
      for (let i = 0; i < 9; i++) { const H = i ? r.range(2, 6) : 9; g.add(warp(new CylinderGeometry(0.75, 0.95, H, 6, 2), (q) => { if (q.y > H * 0.4) { q.x *= 0.05; q.z *= 0.05; } else if (q.y > -0.2) q.y = H * 0.24; }), { p: [r.range(-5, 5) * (i ? 1 : 0), H * 0.35 - 1, r.range(-3, 3) * (i ? 1 : 0)], r: [r.range(-0.45, 0.45), r() * 6, r.range(-0.45, 0.45)] }, (q) => col('#0d5a3c', '#b6ff9a', smooth(0, 7, q.y))); }
      for (const [w, { s0, s1, sd }] of WALLS.entries()) for (let s = s0 + 30; s < s1 - 20; s += w ? r.range(12, 26) : r.range(50, 90)) { const D = depS(s), x = D > 45 ? r.range(32, 15 + D * 0.55) : 13, z = r.range(0.6, 1.3) * (w ? 1.3 : 0.8), b = at(s, x, D > 45 ? 0 : -1.4, sd); list.push({ p: b, r: [0, r() * 6, 0], s: z }); gl.push({ p: b.clone().setY(b.y + 2.5), size: 9 * z, a: 0.34, color: '#4dff9a' }); }
      for (const m of sp.scatter(g.build(), sky.matte({ flatShading: true }, { rim: 1.2, rimColor: '#9dffc0', glowVertex: 0.55 }), list)) sp.onTick((_, t) => { m.visible = t.s > sIn - 200 && t.s < sTube; });
      halos(sp, gl, { s: inS, reach: 200, core: 0.01 }); }
    // The forge-folk: squat, hooded, coal-eyed. Some hammer, some wave the train past.
    { const g = new Shape(); g.lathe([[0.62, 0], [0.7, 0.5], [0.55, 1.2], [0.3, 1.55]], {}, (p) => col('#7a3f2c', '#c98a50', smooth(0, 1.5, p.y)), 8).sphere(0.42, { p: [0, 1.75, 0] }, '#3a2c34', 8, 6).cone(0.55, 0.7, { p: [0, 2.15, -0.06], r: [-0.2, 0, 0] }, '#a8552e', 7); for (const e of [-0.15, 0.15]) g.ball(0.09, { p: [e, 1.78, 0.38] }, '#fff0a0', 0); g.box(0.2, 0.2, 1, { p: [0.62, 1.15, 0.5] }, '#c98a50').box(0.12, 1.1, 0.12, { p: [0.62, 1.55, 0.95] }, '#6a4a3a').box(0.42, 0.34, 0.7, { p: [0.62, 2.1, 0.95] }, '#8a8a96').box(0.2, 0.7, 0.2, { p: [-0.62, 1, 0.2], r: [-0.5, 0, 0] }, '#c98a50');
      const geo = g.build(), m = sky.matte({}, { rim: 0.7, rimColor: '#ff8a40', glowVertex: 0.4, vertex: '{ float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z, b = sin(kTime * 3.0 + ph); if (position.x > 0.4 && position.z > -0.1) { float an = -0.55 + 0.75 * b * b * b; vec2 q = transformed.yz - vec2(1.15, 0.0); transformed.yz = mat2(cos(an), sin(an), -sin(an), cos(an)) * q + vec2(1.15, 0.0); } transformed.y += 0.07 * abs(b); }' });
      crowd.forEach(([list, s], i) => { if (list.length) for (const im of sp.scatter(i ? geo.clone() : geo, m, list.filter((p) => tr.dist(p.p as Vector3) > 7))) sp.onTick((_, t) => { im.visible = t.s > s[0] - 150 && t.s < s[1] + 150; }); }); }
    await ctx.breathe();

    // ---- Lavafalls.

    const fallMat = sky.shader({ side: 2, head: `attribute vec2 aUV; varying vec2 vF; ${LAVA}`, vertex: 'vF = aUV;', fragment: `float x = vF.x, y = vF.y; float n = kn(vec3(x * 0.2, y * 0.035 + kTime * 0.9, 2.0)), m = kn(vec3(x * 0.6, y * 0.07 + kTime * 1.5, 9.0));
      float kd = length(vKRay), nr = smoothstep(90.0, 15.0, kd); float f = kn(vec3(x * 1.4 + n * 3.0, y * 0.3 + kTime * 4.0, 4.0)) - 0.5, crust = smoothstep(0.62, 0.7, kn(vec3(x * 0.35 + 3.0, y * 0.13 + kTime * 2.0, 6.0))) * nr;
      float ht = 0.8 - y * 0.0011 + (n - 0.5) * 0.95 - (m - 0.5) * 0.42 * smoothstep(420.0, 160.0, kd) - 0.21 + f * 0.4 * nr - crust * 0.5; float ed = abs(x - 50.0); if (ed > 36.0 + 13.0 * n - 10.0 * smoothstep(60.0, 300.0, y) * m) discard; col.rgb = hot(ht) * 1.1 + vec3(0.03, 0.02, 0.03) * crust;` });
    const curtain = (f: (u: number, y: number, o: Vector3) => void, H: number, nu: number, w: number) => { const nv = 26, g = sheet(nu, nv, (u, v, o) => f(u, v * H, o)), n = g.getAttribute('position').count, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = ((i % (nu + 1)) / nu) * 100 * (w > 30 ? 1 : 1); uv[i * 2 + 1] = (Math.floor(i / (nu + 1)) / nv) * H; } g.setAttribute('aUV', new BufferAttribute(uv, 2)); return g; };
    await ctx.breathe();
    const steam: Puff[] = [], glow: Puff[] = [];
    for (const [a, top, w] of FALLS) {
      const H = top - LAKE; sp.mesh(curtain((u, y, o) => { const R = wallR(top - y) - 6 - 9 * smooth(0, 24, y) - (1 - Math.abs(u - 0.5) * 2) * 3; o.copy(pol(a + ((u - 0.5) * 2 * w * (1 + y * 0.0012)) / R, R, top - y)); }, H, 6, w), fallMat, {}, [sIn, sTube], 30);
      glow.push({ p: pol(a, wallR(LAKE) - 24, LAKE + 10), size: w * 2.6, a: 0.7, color: '#ff8a34' }); steam.push({ p: pol(a, wallR(LAKE) - 30, LAKE + 26), size: w * 2.4, a: 0.35, color: '#c65a3a' });
    }
    for (const [s, sd] of inner) { const p0 = tr.at(s).p.y; sp.mesh(curtain((u, y, o) => { const b = 1 + y * 0.012; o.copy(at(s + (u - 0.5) * 8 * b, 25 - 1.5 * Math.cos((u - 0.5) * 3), 0, sd)).setY(p0 + 33 - y); }, 36, 5, 8), fallMat, {}, s, 330); glow.push({ p: at(s, 24, 0, sd), size: 11, a: 0.6, color: '#ff8a34' }); }

    // ---- The crossing. A viaduct on hexagonal piers, winding in one S round the hanging forge and the lamp spire.
    { const s = new Shape(), lit: Puff[] = [], a = sA + 40, b = sB - 40, wl = pol(A1 - 1.62, 62, LAKE), n = Math.round((b - a) / 5.5);
      for (let i = 0; i <= n; i++) { const q = lerp(a, b, i / n), f = tr.at(q), k = Math.abs(((q - a) / 92) % 1 - 0.5) * 2, hh = 1.4 + 13 * k ** 4 + 3 * k * k; s.box(6, 1, 5.8, { p: tr.off(q, 0, -1.3), q: f.quat }, '#5a4a52').box(3.4, hh, 5.7, { p: tr.off(q, 0, -1.8 - hh / 2), q: f.quat }, '#3c323c'); for (const x of [-3.3, 3.3]) s.box(0.35, 0.8, 5.7, { p: tr.off(q, x, -0.7), q: f.quat }, '#7a6468');
        if (i % 6 === 0) for (const x of [-6.5, 6.5]) { s.box(4, 0.3, 0.4, { p: tr.off(q, x * 0.7, -1.4), q: f.quat }, '#3c323c').box(0.2, 1.6, 0.2, { p: tr.off(q, x, -0.6), q: f.quat }, '#1b181d').box(0.5, 0.55, 0.5, { p: tr.off(q, x, 0.4) }, '#bff4ff'); lit.push({ p: tr.off(q, x, 0.4), size: 1.4, color: '#59d4ff' }); } }
      for (let q = a + 0; q <= b; q += 92) { const t = tr.offFlat(q, 0, -12), H = t.y - LAKE; let ok = Math.hypot(t.x - wl.x, t.z - wl.z) > 40; for (let y = 24; y < H; y += 12) if (tr.dist(t.clone().setY(t.y - y)) < 15) ok = false; if (!ok) continue;
        for (let k = 0; k < 3; k++) { const o = (k / 3) * TAU; s.cyl(2.6, 4.2, H + 8 - k * 9, { p: [t.x + Math.cos(o) * 2.6, LAKE + (H - 8 - k * 9) / 2, t.z + Math.sin(o) * 2.6] }, (p) => col('#7a3a2c', '#453a48', smooth(LAKE, LAKE + 110, p.y)), 6); } }
      await ctx.breathe();
      // The hanging forge: an island on chains, burning at the heart and spilling over.
      const c1 = pol(B0, R1 / 2, yL(len1 + lenS * 0.25) + 2), c2 = pol(B1, R2 / 2, LAKE), y2 = yL(len1 + lenS * 0.75);
      s.add(sheet(30, 14, (u, v, o) => { const an = u * TAU, ca = Math.cos(an), sa = Math.sin(an), t = v < 0.3 ? v / 0.3 : 1, d = v < 0.3 ? 0 : (v - 0.3) / 0.7, R = 45 * t * (1 - d ** 1.4 * 0.96) * (1 + 0.22 * fbm(ca * 2, sa * 2, d * 4, 3)); o.set(c1.x + ca * R, c1.y + (v < 0.3 ? 2 * (1 - t) : -d * 74 - 8 * ridge(an * 3, d * 3, 2) * smooth(0, 0.3, d)), c1.z + sa * R); }), {}, (p) => col('#3a303c', '#7d6058', noise3(p.x * 0.06, p.y * 0.1, p.z * 0.06)));
      s.lathe([[17, -1], [17.5, 6], [15, 17], [9.5, 25], [6, 30], [5, 52], [6, 54]], { p: c1 }, (p) => col('#8a5a4c', '#33283a', smooth(0, 40, p.y - c1.y)), 20); for (const [y, R] of [[7, 17.6], [18, 14.8], [30.5, 6.4]]) s.torus(R, 0.7, { p: [c1.x, c1.y + y, c1.z], r: [Math.PI / 2, 0, 0] }, '#d08a48', 28);
      for (let i = 0; i < 5; i++) { const o = (i / 5) * TAU + 0.3, p = c1.clone().add(new Vector3(Math.cos(o) * 17, 5, Math.sin(o) * 17)); s.sphere(3.9, { p, s: [1, 1.2, 1] }, '#ffd27a', 10, 8); lit.push({ p: p.clone().add(new Vector3(Math.cos(o) * 5, 0, Math.sin(o) * 5)), size: 17, a: 0.75, color: '#ff7a26' }); }
      for (let i = 0; i < 17; i++) { const o = (i / 17) * TAU + 0.15, R = 29 + (i % 3) * 3, z = 4 + (i % 4), p = new Vector3(c1.x + Math.cos(o) * R, c1.y, c1.z + Math.sin(o) * R), H = z * (1.3 + (i * 7 % 3) * 0.7); s.box(z, H, z, { p: p.clone().setY(p.y + H / 2), r: [0, -o, 0] }, '#5a4850').cone(z * 0.8, z * 0.8, { p: p.clone().setY(p.y + H + z * 0.4), r: [0, -o + 0.785, 0] }, ['#8a3a2c', '#a8552e', '#5a3040'][i % 3], 4); for (let k = 0; k < 2; k++) s.box(0.3, 1.5, 1, { p: [c1.x + Math.cos(o) * (R + z / 2), p.y + H * (0.35 + k * 0.35), c1.z + Math.sin(o) * (R + z / 2)], r: [0, -o, 0] }, '#ffb454'); lit.push({ p: new Vector3(c1.x + Math.cos(o) * (R + z * 0.8), p.y + 3, c1.z + Math.sin(o) * (R + z * 0.8)), size: 6, a: 0.5, color: '#ff9a40' }); }
      lit.push({ p: c1.clone().setY(c1.y + 58), size: 34, a: 0.8, color: '#ff6a20' });
      await ctx.breathe(); for (let i = 0; i < 6; i++) { const o = (i / 6) * TAU + 0.4, p = c1.clone().add(new Vector3(Math.cos(o) * 40, 0, Math.sin(o) * 40)), dir = new Vector3(Math.cos(o), 0, Math.sin(o)); let w = p.clone(); for (let k = 0; k < 90; k++) { w = p.clone().addScaledVector(dir, k * 4); if (Math.hypot(w.x - C.x, w.z - C.z) > 236) break; } w.y = Math.min(c1.y + 40 + p.distanceTo(w) * 0.62, 235); const N = Math.floor(p.distanceTo(w) / 5.2); for (let k = 0; k < N; k++) { const t = (k + 0.5) / N, e = p.clone().lerp(w, t).add(new Vector3(0, -34 * t * (1 - t), 0)); if (tr.dist(e) < 12) continue; const e2 = p.clone().lerp(w, t + 0.01).add(new Vector3(0, -34 * (t + 0.01) * (0.99 - t), 0)), q = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), e2.sub(e).normalize()); s.torus(2.1, 0.55, { p: e, q: q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), k % 2 ? Math.PI / 2 : 0)), s: [1.6, 0.8, 1] }, '#6a5258', 8); } }
      await ctx.breathe();
      // The lamp spire: homes wound round a needle of rock that stands in the lake.
      const rs = (y: number) => 10 + 26 * Math.exp(-(y - LAKE) / 70), top = y2 + 66;
      s.add(sheet(24, 26, (u, v, o) => { const an = u * TAU, y = lerp(LAKE - 6, top, v), R = rs(y) * (1 - 0.85 * smooth(0.82, 1, v)) * (1 + 0.25 * fbm(Math.cos(an) * 2, Math.sin(an) * 2, y * 0.04, 3)); o.set(c2.x + Math.cos(an) * R, y, c2.z + Math.sin(an) * R); }), {}, (p) => col('#7a4a40', '#4a3e4e', smooth(LAKE, y2, p.y) * 0.7 + 0.3 * noise3(p.x * 0.1, p.y * 0.1, p.z * 0.1)));
      for (let i = 0; i < 46; i++) { const o = i * 0.62, y = lerp(LAKE + 26, top - 16, i / 46), R = rs(y) + 1.6, z = 2.6 + (i % 3) * 0.7, p = new Vector3(c2.x + Math.cos(o) * R, y, c2.z + Math.sin(o) * R); s.box(z * 1.3, z * 1.4, z, { p, r: [0, -o, 0] }, '#6a5058').cone(z * 1.05, z, { p: p.clone().setY(y + z * 1.2), r: [0, -o + 0.785, 0] }, ['#2f6a5c', '#3f7f6a', '#28505a'][i % 3], 4).box(0.3, z * 0.7, z * 0.45, { p: [c2.x + Math.cos(o) * (R + z * 0.66), y, c2.z + Math.sin(o) * (R + z * 0.66)], r: [0, -o, 0] }, i % 4 ? '#ffb454' : '#7fe8ff').box(5, 0.5, 6, { p: p.clone().setY(y - z * 0.8), r: [0, -o, 0] }, '#3a2f38'); lit.push({ p: new Vector3(c2.x + Math.cos(o) * (R + z), y, c2.z + Math.sin(o) * (R + z)), size: 4.6, a: 0.6, color: i % 4 ? '#ff9a40' : '#59d4ff' }); }
      s.ball(3, { p: [c2.x, top + 1, c2.z] }, '#d8fbff', 2); lit.push({ p: new Vector3(c2.x, top + 1, c2.z), size: 40, a: 0.75, color: '#59d4ff' });
      sp.mesh(s.build(), sky.matte({ side: 2 }, { rim: 0.4, rimColor: '#ff7030', glowVertex: 0.5, headFrag: RELIEF, fragment: `float kd = length(vKRay); gl_FragColor.rgb *= relief(vKW * vec3(1.0, 1.4, 1.0), 6.0, 2.0); if (kd < 90.0) gl_FragColor.rgb *= mix(1.0, relief(vKW, 1.0, 1.3), smoothstep(90.0, 20.0, kd)); gl_FragColor.rgb += vec3(1.0, 0.27, 0.05) * exp(-(vKW.y - (${LAKE}.0)) / 70.0) * (0.06 + gl_FragColor.rgb * 3.0);` }), {}, inS, 60);
      halos(sp, lit, { s: inS, reach: 60, core: 0.05 }); await ctx.breathe();
      const spill = (c: Vector3, o: number, R: number, y0: number, w: number, wide = 0) => { const H = y0 - LAKE; sp.mesh(curtain((u, y, p) => { const an = o + ((u - 0.5) * w) / R, d = (wide ? rs(y0 - y) + 1.5 : R + 5 * smooth(0, 20, y)) + (1 - Math.abs(u - 0.5) * 2) * 2; p.set(c.x + Math.cos(an) * d, y0 - y, c.z + Math.sin(an) * d); }, H, 6, w), fallMat, {}, inS, 30); glow.push({ p: new Vector3(c.x + Math.cos(o) * R, LAKE + 8, c.z + Math.sin(o) * R), size: 24, a: 0.6, color: '#ff8a34' }); };
      for (const o of [0.7, 2.9, 5]) spill(c1, o, 44, c1.y - 1, 11); spill(c2, 1.2, 14, y2 + 24, 9, 1); spill(c2, 4.2, 14, y2 - 12, 8, 1); }
    await ctx.breathe();
    // The Founder: a face as high as a cathedral, cut where the line comes back to the rock, with a town's lights in its beard.
    { const s = new Shape(), lit: Puff[] = [], fa = B1 + 0.62, fy = yL(len1 + lenS - R2 * 0.62) + 16, o = pol(fa, wallR(fy) - 9, fy), n = pol(fa - 0.12, 0, fy).sub(o).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n), v = (a: number, b: number, c: number) => new Vector3(a, b, c).applyQuaternion(q).add(o), K = '#8a6a6c', D2 = '#5a4654';
      s.sphere(25, { p: v(0, 6, -10), s: [1, 1.25, 0.85], q }, K, 26, 20).sphere(8, { p: v(-14, -3, 6), s: [0.9, 1.2, 0.6], q }, K, 14, 10).sphere(8, { p: v(14, -3, 6), s: [0.9, 1.2, 0.6], q }, K, 14, 10).box(40, 6, 12, { p: v(0, 14.5, 9), q }, D2).box(7.5, 22, 8, { p: v(0, 4, 13), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.22)) }, K).sphere(5.6, { p: v(0, -5.5, 16.5), s: [1.1, 0.8, 0.9], q }, K, 12, 9);
      for (const e of [-1, 1]) { s.sphere(4.6, { p: v(e * 10, 7.5, 9.4), s: [1.25, 0.62, 0.8], q }, '#ffd27a', 14, 8).box(13, 2.6, 5, { p: v(e * 10, 11, 12), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), e * 0.16)) }, D2).cyl(4, 5.4, 34, { p: v(e * 25, -2, -1) }, D2, 6); lit.push({ p: v(e * 10, 7.5, 16), size: 17, a: 0.75, color: '#ff8a30' }); }
      for (let i = -6; i <= 6; i++) { const H = 40 - Math.abs(i) * 3.6; s.cyl(2.5, 1.7, H, { p: v(i * 3.9, -15 - H / 2 + Math.abs(i) * 1.1, 9 - Math.abs(i) * 0.9) }, i % 2 ? K : D2, 6); for (let k = 0; k < 3; k++) { const w = v(i * 3.9, -21 - k * 7 + Math.abs(i), 11.5 - Math.abs(i) * 0.9); s.box(1, 1.5, 0.6, { p: w, q }, '#ffc060'); if ((i + k) % 2 === 0) lit.push({ p: w, size: 4, a: 0.5, color: '#ff9a40' }); } }
      for (let i = -4; i <= 4; i++) s.cone(3.6, 15 + (4 - Math.abs(i)) * 3, { p: v(i * 6.4, 36 + (4 - Math.abs(i)) * 1.6, -5) }, i % 2 ? '#c87a34' : '#a8552e', 6);
      s.box(17, 2.4, 3, { p: v(0, -12.6, 13), q }, '#ff9a3a'); lit.push({ p: v(0, -13, 17), size: 14, a: 0.5, color: '#ff6a20' });
      sp.mesh(s.build(), sky.matte({}, { rim: 0.6, rimColor: '#ff8a48', glowVertex: 0.42, headFrag: RELIEF, fragment: 'gl_FragColor.rgb *= relief(vKW * vec3(1.0, 1.7, 1.0), 6.0, 2.0) * relief(vKW, 1.3, 1.3);' }), {}, inS, 40); halos(sp, lit, { s: inS, reach: 40, core: 0.04 }); }
    // Homes let into the cliff at every height, for the eye to measure the mountain by.
    { const s = new Shape(), lit: Puff[] = []; for (let i = 0; i < (low ? 60 : 120); i++) { const o = i % 3 ? r.range(4.95, 5.8) + (i % 2 ? Math.PI * 0.98 : 0) : r() * TAU, y = r.range(LAKE + 24, 225), z = r.range(2.6, 4.4), y0 = yt(o < 2.05 ? o + TAU : o > TAU + 2.05 ? o - TAU : o); if (Math.abs(y - y0) < 34) continue; const p = pol(o, wallR(y) + 3, y), n = pol(o, 0, y).sub(p).normalize(); if (tr.dist(p) < 17) continue; const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n), v = (a: number, b: number, c: number) => new Vector3(a, b, c).multiplyScalar(z).applyQuaternion(q).add(p);
        s.box(2.2 * z, 1.8 * z, 5 * z, { p: v(0, 0, 0), q }, '#6a5058').cone(1.9 * z, 1 * z, { p: v(0, 1.4, 1), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 4)) }, r.pick(['#2f6a78', '#a8452e', '#4a3a70', '#c87a34']), 4).box(3.4 * z, 0.3 * z, 2.4 * z, { p: v(0, -1, 3), q }, '#4a3a40'); for (const a of [-0.6, 0.6]) s.box(0.5 * z, 0.8 * z, 0.2, { p: v(a, 0, 2.55), q }, '#ffc060'); lit.push({ p: v(0, 0, 3.2), size: z * 2.4, a: 0.6, color: '#ff9a40' }); }
      sp.mesh(s.build(), sky.matte({}, { rim: 0.4, glowVertex: 0.5, headFrag: RELIEF, fragment: 'gl_FragColor.rgb *= relief(vKW, 1.2, 1.4);' }), {}, inS, 60); halos(sp, lit, { s: inS, reach: 60, core: 0.06 }); }
    await ctx.breathe();
    // The fall the train goes behind, in front of the bell halls.
    const sVeil = lerp(sB, sOut, 0.5), vTop = tr.at(sVeil).p.y + 21, sv = -h;
    { sp.mesh(curtain((u, y, o) => o.copy(at(sVeil + (u - 0.5) * 92, -15 - 9 * smooth(0, 90, y), 0, sv)).setY(vTop - y - 1), vTop - LAKE, 16, 46), fallMat, {}, sVeil, 700);
      const hood = sheet(9, 26, (u, v, o) => { const s = sVeil + (v - 0.5) * 128, e = Math.sin(Math.PI * v) ** 0.5, k = Math.round(u * 9), px = [22, 12, 3, -6, -14, -17.5, -14, -4, 12, 24][k], py = [30, 25, 21, 19, 19, 23, 28, 36, 46, 60][k], n = noise2(s * 0.08, k * 1.7) * 6; o.copy(at(s, lerp(24, px, e) - (k > 4 ? n : 0), lerp(44, py, e) + (k > 4 ? n : 0), sv)); });
      sp.mesh(new Shape().add(hood, {}, (p) => col('#3b323c', '#6b5560', noise3(p.x * 0.08, p.y * 0.08, p.z * 0.08))).build(), basalt, {}, sVeil, 700);
      glow.push({ p: at(sVeil, -24, -10, sv), size: 60, a: 0.16, color: '#ff7a2c' }); }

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
    const wake = { value: 0 }, bases: [Vector3, number][] = [[pol(A1 - 1.9, 40, LAKE), 105], [pol(A1 - 0.35, 150, LAKE), 60], [pol(A1 - 3.4, 150, LAKE), 80], [pol(A1 - 4.6, 185, LAKE), 55], [pol(A1 - 1.35, 226, LAKE), 46]];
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
    const hide = sky.matte({ side: 2, flatShading: true }, { rim: 0.6, rimColor: '#ff7a30', grain: 0.8, grainSize: 4, vertex: 'transformed.x += sin(kTime * 0.9 + position.z * 0.03) * smoothstep(-10.0, 80.0, position.z) * 7.0;', headFrag: LAVA, fragment: '{ float c = plates(vec2(atan(vKPos.x, vKPos.y + 1.0) * 3.2, vKPos.z * 0.11)); gl_FragColor.rgb += hot(smoothstep(0.1, 0.0, c) * smoothstep(9.0, -9.0, vKPos.y + 9.0 * kn(vKPos * 0.12)) * 0.8) + vec3(0.8, 0.17, 0.03) * smoothstep(2.0, -14.0, vKPos.y) * 0.6; for (int i = -1; i < 2; i += 2) gl_FragColor.rgb += vec3(2.0, 3.0, 3.2) * smoothstep(1.7, 0.9, distance(vKPos, vec3(float(i) * 11.5, 2.0, -47.0))); }' });
    const whale = sp.mesh(beast, hide, {}, [sOut - 200, sTube], 10), wc = pol(A1 - 1.62, 62, LAKE), wd = tr.at(sMid).fwd.clone().setY(0).normalize();
    const calf = sp.mesh(beast.clone(), hide, { s: 0.36 }, [sOut - 200, sTube], 10);
    const splashP: Puff[] = []; for (let i = 0; i < 12; i++) splashP.push({ p: wc.clone().addScaledVector(wd, (i % 2 ? 72 : -72) + r.range(-14, 14)).add(new Vector3(r.range(-14, 14), r.range(0, 14), r.range(-14, 14))), size: r.range(10, 20), a: 0.6, color: '#ff8a30' });
    const splash = puffs(sp, splashP, { add: true, s: [sOut - 100, sTube], reach: 10 });
    const look = new Vector3();
    sp.onTick((_, t) => {
      wake.value = smooth(sX, sOut + 60, t.s) * 0.85 + 0.15; lakeU.uT.value.copy(t.pos).setY(t.pos.y < LAKE + 60 ? 0 : 1); if (t.pos.y > LAKE + 60) lakeU.uT.value.x = 1e5;
      const leap = (m: typeof whale, k: number, off: number, sc: number) => { m.position.copy(wc).addScaledVector(wd, lerp(-95, 95, k) * lerp(1, 0.6, 1 - sc)).add(new Vector3(-wd.z * off, 0, wd.x * off)); m.position.y = LAKE - 34 * sc + 62 * sc * Math.sin(Math.PI * clamp(k)) ; const vy = 62 * sc * Math.PI * Math.cos(Math.PI * clamp(k)); look.copy(m.position).addScaledVector(wd, -190).add(new Vector3(0, -vy, 0)); m.lookAt(look); };
      const k = (t.s - (sMid - 115)) / 260; leap(whale, k, 0, 1); leap(calf, k - 0.18, 34 * h, 0.4); whale.visible = whale.visible && k > -0.05 && k < 1.1; calf.visible = whale.visible;
      splash.visible = splash.visible && k > 0; lakeU.uW.value.set(wc.x + wd.x * lerp(-70, 70, smooth(0.4, 0.6, k)), wc.z + wd.z * lerp(-70, 70, smooth(0.4, 0.6, k)), bump(-0.05, 0.1, 0.95, 1.4, k));
    });

    // Causeway: hexagonal stacks standing in the lake, and on one of them somebody fishing.
    { const s = new Shape(), at: Puff[] = [], f0 = (q: number) => tr.at(q).fwd, p0 = (g: Vector3, y: number) => g.clone().setY(y - 4); const hex = (p: Vector3, w: number, top: number) => s.cyl(w, w * 1.1, top - LAKE + 6, { p: [p.x, (top + LAKE - 6) / 2, p.z], r: [0, noise2(p.x, p.z) * 2, 0] }, (q) => col('#6b3a30', '#3a3038', smooth(LAKE, LAKE + 14, q.y)), 6);
      for (let q = sOut + 8; q < sTube + 10; q += 9) { const f = tr.at(q); hex(f.p.clone().addScaledVector(f.right, -0.4 + Math.sin(q)), 6.2, f.p.y - 1); for (let j = 0; j < 2; j++) { const x = r.sign() * r.range(9, 26); hex(f.p.clone().addScaledVector(f.right, x).setY(0), r.range(2.4, 5), LAKE + r.range(2, 15)); } }
      for (let i = 0; i < (low ? 60 : 130); i++) { const a = r() * TAU, d = r.range(200, 256), p = pol(a, d, 0), k = Math.min(...[10, 25, 40, 55, 70].map((y) => tr.dist(p.clone().setY(LAKE + y)))); if (k > 20) hex(p, r.range(3, 7), LAKE + (d > 236 ? r.range(18, 62) : r.range(4, 34) * r())); }
      // Where the gallery ends, a shore of organ pipes: steps of basalt with homes on the low ones and fire in the gaps.
      for (let q = sOut - 62, i = 0; q < sOut + 190; q += 6.5, i++) for (const x of [15, 24, 33]) { const g = tr.offFlat(q + r.range(-2, 2), -h * (x + r.range(-2, 2)), 0), w = x < 20 ? r.range(2.4, 3.4) : r.range(3, 4.6), top = g.y + (x < 20 ? r.range(-7, 3) + (i % 6 === 0 ? 12 : 0) : x < 30 ? r.range(-5, 9) : r.range(4, 26)); if (Math.hypot(g.x - C.x, g.z - C.z) > 272 || tr.dist(g) < w + 8) continue; hex(g, w, top);
        if (i % 4 === (x / 9 | 0) % 4 && top < g.y + 9) { const z = w * 0.8, yaw = Math.atan2(f0(q).z * -h, f0(q).x * h), dv = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), p = g.clone().setY(top); s.box(z * 1.2, z * 1.5, z * 1.2, { p: p.clone().setY(top + z * 0.75), r: [0, yaw, 0] }, '#5a4658').cone(z * 1.15, z, { p: p.clone().setY(top + z * 2), r: [0, yaw + 0.785, 0] }, i % 8 < 4 ? '#2f8a70' : '#c87a34', 4); for (const e of [-0.3, 0.3]) s.box(z * 0.26, z * 0.45, 0.2, { p: p.clone().addScaledVector(dv, z * 0.62).add(new Vector3(dv.z * e * z, z * 0.8, -dv.x * e * z)), r: [0, yaw, 0] }, '#ffe0a0'); at.push({ p: p.clone().addScaledVector(dv, z).setY(top + z * 0.8), size: z * 1.9, a: 0.6, color: '#ff9a40' }); } else if (i % 5 === 2 && x < 30) at.push({ p: p0(g, top), size: 8, a: 0.35, color: '#ff6a24' }); }
      const f = tr.at(sMid + 62), b = f.p.clone().addScaledVector(f.right, -h * 21); b.y = LAKE + 17; hex(b, 6, b.y); const H = (x: number, y: number, z: number) => new Vector3(b.x + x, b.y + y, b.z + z);
      s.box(3, 2.4, 3, { p: H(2, 1.2, 1.5) }, '#7a5b45').cone(2.9, 1.7, { p: H(2, 3.2, 1.5), r: [0, 0.78, 0] }, '#3a2c2c', 4).cyl(0.3, 0.55, 1.2, { p: H(-3, 1, -1) }, '#d8c7a0').ball(0.34, { p: H(-3, 1.9, -1) }, '#e9c39a', 1).cone(0.75, 0.45, { p: H(-3, 2.25, -1) }, '#e0d2a4', 9).beam(H(-3.2, 1.2, -1.2), H(-8.5, 4.6, -4), 0.12, '#d8c7a0').beam(H(-8.5, 4.6, -4), H(-9.2, -17, -4.4), 0.05, '#fff2d0');
      at.push({ p: H(0.3, 1.6, 1.2), size: 1.6, a: 1, color: '#8fe8ff' }, { p: H(-9.2, -14, -4.4), size: 3, a: 0.8, color: '#ffd08a' });
      sp.mesh(s.build(), sky.matte({}, { rim: 0.4, rimColor: '#ff6a28', glowVertex: 0.2, headFrag: RELIEF, fragment: 'gl_FragColor.rgb *= relief(vKW * vec3(1.0, 0.6, 1.0), 2.0, 1.8);' }), {}, [sIn, sTube], 100); puffs(sp, at, { add: true, near: 0.05, drift: 0, s: [sOut, sTube], reach: 60 }); }
    await ctx.breathe();

    // ---- The lava tube, still bright at the door, black by the end.
    { const n = 80, s0 = sTube - 12, g = sheet(26, n, (u, v, o) => { const s = lerp(s0, L - 1, v), a = u * TAU, f = tr.at(s), flare = 9 * Math.exp(-(s - s0) / 38), rib = 1.1 * Math.pow(Math.abs(Math.sin(s * 0.17)), 6), R = 10.5 + flare - rib + 2.4 * fbm(Math.cos(a) * 2, Math.sin(a) * 2, s * 0.045, 3); const y = Math.sin(a) * R + 4; o.copy(f.p).addScaledVector(f.right, Math.cos(a) * R * 1.08); o.y += Math.max(y, -1.4 - (Math.abs(Math.cos(a)) > 0.45 ? 2.6 : 0)); });
      const m = sky.matte({ side: 2, flatShading: true }, { rim: 0, grain: 0.8, grainSize: 2.4, head: 'uniform vec3 uDoor;', uniforms: { uDoor: { value: tubeDoor } }, headFrag: LAVA, fragment: '{ float far = distance(vKW, uDoor); float life = smoothstep(330.0, 20.0, far); gl_FragColor.rgb += vec3(1.0, 0.3, 0.1) * 0.4 * pow(1.0 - abs(dot(normalize(normal), kV)), 3.0) * life; float c = plates(vKW.xz * 0.3 + vKW.y * 0.21); gl_FragColor.rgb += hot(smoothstep(0.07, 0.0, c) * smoothstep(0.5, 0.95, kn(vKW * 0.09) * 0.85 + life * 0.3) * life * 0.8) + vec3(1.0, 0.22, 0.04) * exp(-far * 0.02) * (0.1 + gl_FragColor.rgb * 3.0); }' + endFade(tr) });
      sp.mesh(new Shape().add(g, {}, '#453a40').build(), m, {}, [sMid, L], 200);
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