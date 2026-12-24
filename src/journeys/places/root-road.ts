// The Root Road: from the dark, up through the roots of one tree, through its hollow heart, and out along a branch into morning.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, LineSegments, PlaneGeometry, Quaternion, Sphere, Vector3 } from 'three';
import { bump, clamp, cloudGeo, cloudMat, col, fbm, flock, lerp, motes, noise2, noise3, PassageDef, Pose, Puff, puffs, ridge, rng, Score, seam, Shape, sheet, smooth, Space, tube } from '../kit';
import { endFade, halos, lay } from './_lay';

const TAU = Math.PI * 2, FLOOR = -62, NECK = 172, INNER = 134, OUTER = 164, TOP = 492;
const CAPS = [['#ff8a4a', '#7a2f4a'], ['#5ad6d0', '#1d5a78'], ['#d06ae0', '#4a2f86'], ['#ffc766', '#94503a']];

const def: PassageDef = {
  id: 'root-road', title: 'The Root Road', from: ['under', 'deep'], to: ['land', 'sky'], seconds: 64,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 83), h = r.sign(), low = ctx.quality === 'low', F0 = -0.23, S1 = -160;
    const C = new Vector3(-470 * Math.cos(F0) * h, 0, S1 + 470 * Math.sin(F0));
    const pol = (a: number, rad: number, y: number) => new Vector3(C.x + h * rad * Math.cos(a), y, C.z - rad * Math.sin(a));
    const P = [new Vector3(), new Vector3(0, 0, -45), new Vector3(0, 0, -95)], F1 = 3.0, F2 = 12.9;
    for (let i = 0; i <= 14; i++) { const t = i / 14; P.push(pol(lerp(F0, F1, t), lerp(470, 112, Math.pow(t, 0.92)), 158 * Math.pow(t, 1.25))); }
    for (let i = 1; i <= 24; i++) { const t = i / 24; P.push(pol(lerp(F1, F2, t), 112, lerp(158, TOP - 4, t))); }
    { const q = P[P.length - 1].clone(), a = P[P.length - 2], d = q.clone().sub(a).setY(0).normalize(), up = new Vector3(0, 1, 0); d.applyAxisAngle(up, 0.14 * h);
      for (let i = 0; i < 9; i++) { d.applyAxisAngle(up, [0, 0, 0.1, 0.2, 0.2, 0.05, -0.05, 0, 0][i] * h); q.addScaledVector(d, 70); q.y = TOP + 6 * smooth(0, 5, i); P.push(q.clone()); } }
    const tr = lay(P, { max: 15 }), L = tr.length;
    const rad = (p: Vector3) => Math.hypot(p.x - C.x, p.z - C.z), first = (f: (p: Vector3) => boolean, s0 = 0) => { for (let s = s0; s < L; s += 4) if (f(tr.at(s).p)) return s; return L; };
    const sCave = first((p) => rad(p) < 446), sNeck = first((p) => p.y > NECK - 14), sWall = first((p) => rad(p) > INNER, sNeck + 300), sAir = first((p) => rad(p) > OUTER + 4, sNeck + 300), U = (s: number) => clamp(s / L);
    const sMoth = lerp(sNeck, sWall, 0.5), away = tr.at(sAir + 200).fwd;

    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: U(sCave) - 0.02, top: '#04090b', horizon: '#07100f', bottom: '#050807', fog: 0.008, hemi: 0.8, hemiSky: '#8fb6ae', hemiGround: '#5a4a3a', sunLight: 0, sun: [0, 1, 0.05], sunColor: '#d8ff9a', disc: 0, glow: '#c8ff8a', glowSize: 14, glowAmount: 0 },
        { u: U(sCave) + 0.04, top: '#0c2b2b', horizon: '#134a4c', bottom: '#10284a', fog: 0.0024, hemi: 2.1, hemiSky: '#8fe0cc', hemiGround: '#3f4f8a', sunLight: 0.5 },
        { u: U(sNeck) - 0.05, top: '#2a4a24', horizon: '#123a38', bottom: '#0a2434', fog: 0.0026, glowAmount: 0.1, sunLight: 1 },
        { u: U(sNeck) + 0.05, top: '#5a7a2c', horizon: '#223a1c', bottom: '#0c1d18', fog: 0.0022, hemi: 1.9, hemiSky: '#e0f0a0', hemiGround: '#5a6a4a', glowAmount: 0.25, sunLight: 1.6 },
        { u: U(sWall) - 0.03, top: '#a8a848', horizon: '#4a5a28', bottom: '#1a2c1c', fog: 0.0024, sunLight: 2 },
        { u: U(sAir) + 0.012, top: '#4f86c8', horizon: '#ffd9b0', bottom: '#f3b79a', glow: '#ffb469', glowSize: 8, glowAmount: 0.65, sun: [away.x * 0.8 + away.z * 0.75 * h, 0.17, away.z * 0.8 - away.x * 0.75 * h], sunColor: '#ffd09a', sunLight: 3.3, disc: 1, hemi: 1.6, hemiSky: '#c8d8f4', hemiGround: '#d09a78', fog: 0.0008, clouds: 0.7 },
        { u: 0.93, fog: 0.0012 }, seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 40], [U(sCave), 40], [U(sNeck) - 0.05, 46], [U(sMoth), 50], [U(sWall), 50], [U(sAir), 40], [1, 42]],
      gate: { kind: 'cloud', radius: 9, color: '#dfe4e8' },
      weather: [{ u: 0 }, { u: U(sCave) + 0.02 }, { u: U(sCave) + 0.07, rain: 0.8 }, { u: U(sNeck) - 0.09, rain: 0.7 }, { u: U(sNeck) - 0.03 }, { u: U(sAir) }, { u: 1, spray: 0.2 }],
    });
    await ctx.breathe();
    const sky = sp.sky, uT = { value: new Vector3() }, lamp = 'uniform vec3 uT;', LAMP = 'gl_FragColor.rgb += vec3(1.0, 0.72, 0.42) * exp(-distance(vKW, uT) / 24.0) * (0.03 + gl_FragColor.rgb * 1.1);';
    sp.onTick((_, t) => { uT.value.copy(t.pos).y += 2; });
    const inHole = (a: string, b: string, w: number) => `{ vec3 dA = vKW - ${a}, dB = ${b} - ${a}; if (length(dA - dB * clamp(dot(dA, dB) / dot(dB, dB), 0.0, 1.0)) < ${w.toFixed(1)}) discard; }`;
    const bark = (o: { moss?: number; wet?: number } = {}) => sky.matte({ side: 2 }, { rim: 0.5, grain: 1, grainSize: 3.2, grainY: 5, head: lamp, uniforms: { uT }, fragment: `gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.5, 1.5, 0.75) + vec3(0.0, 0.02, 0.012), smoothstep(0.5, 0.75, kn(vKW * 0.09)) * ${(o.moss ?? 0.8).toFixed(2)}); ${LAMP} ${endFade(tr)}` });
    const wood = (p: Vector3) => col('#3a2a20', '#8a6646', noise3(p.x * 0.05, p.y * 0.02, p.z * 0.05));

    // ---- The way in: a burrow, with pale roots feeling through the earth.
    { const n = 68, g = sheet(22, n, (u, v, o) => { const s = lerp(0, sCave + 66, v), a = u * TAU, f = tr.at(s), R = 7.6 + 5 * smooth(sCave + 36, sCave + 66, s) + 2.4 * noise3(Math.cos(a) * 2, Math.sin(a) * 2, s * 0.06); o.copy(f.p).addScaledVector(f.right, Math.cos(a) * R * 1.05).add(new Vector3(0, Math.max(-1.5, Math.sin(a) * R + 3.4), 0)); });
      sp.mesh(new Shape().add(g, {}, (p) => col('#2a1f1a', '#5c4636', noise3(p.x * 0.2, p.y * 0.2, p.z * 0.2))).build(), bark({ moss: 0.4 }), {}, [0, sCave], 260);
      const s = new Shape(), gl: Puff[] = []; for (let i = 0; i < 26; i++) { const q = lerp(66, sCave, r()), k = r.sign(), a = tr.offFlat(q, k * 9, r.range(4, 9)), b = tr.offFlat(q + r.range(8, 26), k * r.range(5.4, 7), r.range(5, 7)), c = tr.offFlat(q + r.range(28, 50), k * 9, r.range(-2, 5)); s.tube([a, b, c], (t) => 0.75 * (1 - t * 0.6), { seg: 10, ring: 5, color: '#a08a70' }); if (i % 2) gl.push({ p: b.clone().add(new Vector3(0, -0.9, 0)), size: 2.4, a: 0.8, color: i % 4 === 1 ? '#6affea' : '#ffb35c' }); }
      sp.mesh(s.build(), bark(), {}, [0, sCave], 60); halos(sp, gl, { s: [0, sCave], reach: 60 }); }
    await ctx.breathe();

    // ---- The cavern under the tree.
    const floorY = (x: number, z: number) => FLOOR + 16 * fbm(x * 0.008, z * 0.008, 2, 4) + 36 * smooth(330, 460, Math.hypot(x - C.x, z - C.z));
    { const prof: [number, number][] = [[INNER + 6, NECK + 40], [INNER + 4, NECK + 6], [INNER + 22, NECK - 16], [200, 146], [270, 132], [340, 104], [400, 62], [436, 14], [452, -34], [462, -80]], N = low ? 60 : 96, M = low ? 27 : 45;
      const g = sheet(N, M, (u, v, o) => { const a = u * TAU, x = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(x)), t = x - i, ca = Math.cos(a), sa = Math.sin(a), n = 20 * fbm(ca * 4, sa * 4, v * 5, 4) * smooth(0.1, 0.3, v); o.copy(pol(a, lerp(prof[i][0], prof[i + 1][0], t) + n, lerp(prof[i][1], prof[i + 1][1], t) + n * 0.7)); });
      sp.mesh(new Shape().add(g, {}, (p) => col('#3a3a44', '#7a665a', noise3(p.x * 0.03, p.y * 0.05, p.z * 0.03))).build(), sky.matte({ side: 2, flatShading: true }, { rim: 0.25, grain: 0.9, grainSize: 6, head: 'uniform vec3 uT, uA, uB;', uniforms: { uT, uA: { value: tr.offFlat(sCave - 40, 0, 3) }, uB: { value: tr.offFlat(sCave + 54, 0, 3) } }, fragment: `${inHole('uA', 'uB', 8.2)} { float t = kn(vKW * 0.05); gl_FragColor.rgb += vec3(0.05, 0.75, 0.62) * smoothstep(0.62, 0.9, t) * smoothstep(0.3, 0.9, kn(vKW * 0.5)) * 0.4; } ${LAMP}` }), {}, [sCave, sNeck], 60);
      await ctx.breathe();
      // Shelves of glowing fungus up the walls, tier over tier, with a light left on here and there.
      const br = new Shape(); br.lathe([[0.01, 0.5], [2.4, 0.4], [4.6, 0], [5, -0.5], [3.4, -1], [0.01, -2.2]], { s: [1, 1, 0.8] }, (p) => p.y < -0.45 ? col('#fff4d0', '#ffffff', 0.3) : col('#6a5a8a', '#d8c0e8', Math.abs(Math.sin(p.length() * 1.5))), 12);
      const bs: (Pose & { color: string })[] = [], bl: Puff[] = []; for (let i = 0; i < (low ? 40 : 76); i++) { const a = lerp(F0 + 0.35, F1 + 0.5, r()), v = r.range(0.42, 0.8), x = v * (prof.length - 1), j = Math.floor(x), t = x - j, c = r.pick(['#7affe0', '#ffb070', '#ff8ac8', '#8ab8ff']), z = r.range(0.8, 2.3); for (let k = 0; k < 4; k++) { const n = 20 * fbm(Math.cos(a) * 4, Math.sin(a) * 4, v * 5, 4), p = pol(a + r.range(-0.03, 0.03), lerp(prof[j][0], prof[j + 1][0], t) + n - 3, lerp(prof[j][1], prof[j + 1][1], t) + n * 0.7 - 2 - k * 3.4 * z); if (tr.dist(p) < 6 * z + 9) continue; bs.push({ p, r: [0, r() * 6, 0], s: z * (1 - k * 0.17), color: c }); if (k === 0) bl.push({ p: p.clone().setY(p.y - 3 * z), size: 15 * z, a: 0.4, color: c }); else if (k === 1 && i % 2) bl.push({ p: p.clone().lerp(pol(a, 0, p.y), 0.012 * z).setY(p.y + 1.6 * z), size: 3.4, a: 0.9, color: '#ffc05a' }); } }
      for (const m of sp.scatter(br.build(), sky.matte({ side: 2 }, { rim: 0.5, glowVertex: 0.35 }), bs)) sp.onTick((_, t) => { m.visible = t.s > sCave - 60 && t.s < sNeck + 40; });
      halos(sp, bl, { s: [sCave, sNeck], reach: 60, core: 0.02 });
      await ctx.breathe();
      const f = sheet(low ? 40 : 64, low ? 18 : 30, (u, v, o) => { const p = pol(u * TAU, v * 470, 0); o.set(p.x, floorY(p.x, p.z), p.z); });
      sp.mesh(new Shape().add(f, {}, (p) => col('#24413a', '#3a5a3a', noise2(p.x * 0.02, p.z * 0.02))).build(), sky.matte({ side: 2 }, { rim: 0.3, grain: 0.9, grainSize: 5, fragment: 'gl_FragColor.rgb += vec3(0.1, 0.9, 0.7) * smoothstep(0.66, 0.8, kn(vKW * 0.22)) * smoothstep(0.45, 0.7, kn(vKW * 0.02 + 4.0)) * 0.3;' }), {}, [sCave, sNeck + 360], 60);
      // Still water with rain on it.
      sp.mesh(new PlaneGeometry(820, 820).rotateX(-Math.PI / 2), sky.shader({ vertex: '', fragment: `vec3 V = normalize(vKRay); vec2 g = vec2(0.0); for (int i = 0; i < 2; i++) { vec2 p = vW.xz * (0.16 + 0.09 * float(i)) + float(i) * 7.3, c = floor(p), f = fract(p) - 0.5; float k = kh(vec3(c, float(i))), t = fract(kTime * 0.7 + k * 9.0), d = length(f); g += normalize(f + 0.001) * sin((d - t * 0.5) * 46.0) * smoothstep(0.09, 0.0, abs(d - t * 0.5)) * (1.0 - t); }
        vec3 R = reflect(V, normalize(vec3(g.x * 0.35, 1.0, g.y * 0.35))); float F = 0.06 + 0.94 * pow(1.0 - max(-V.y, 0.0), 4.0); col.rgb = mix(vec3(0.01, 0.05, 0.06), kSky(R) * 1.5 + vec3(0.3, 0.55, 0.3) * pow(max(R.y, 0.0), 8.0), F) + vec3(0.25, 0.7, 0.6) * length(g) * 0.12;` }), { p: [C.x, FLOOR - 1, C.z] }, [sCave, sNeck + 360], 60); }
    await ctx.breathe();

    // Great roots: from the foot of the trunk, over and down to the cavern floor. The line itself rides on one.
    const clear = (pts: Vector3[], rr: (t: number) => number) => { for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 3; k++) if (tr.dist(pts[i].clone().lerp(pts[i + 1], k / 3)) < rr((i + k / 3) / (pts.length - 1)) + 9) return false; return true; };
    { const mat = bark(), knot = (a: number, t: number) => 1 + 0.16 * Math.sin(a * 3 + t * 9) + 0.08 * Math.sin(a * 7 - t * 16);
      for (let part = 0; part < 3; part++) { const s = new Shape();
        for (let i = 0; i < 6; i++) for (let tries = 0; tries < 40; tries++) {
          const a = ((part * 6 + i + r.range(-0.4, 0.4)) / 18) * TAU, tw = r.range(-0.5, 0.5), out = r.range(230, 420), R0 = r.range(9, 17) * (i % 2 ? 1 : 0.7), top = r.range(0, 30);
          const pts = [pol(a, INNER + 34, NECK + 2), pol(a + tw * 0.15, INNER + 42, NECK - 26 + top * 0.3), pol(a + tw * 0.4, lerp(INNER, out, 0.42), 96 + top), pol(a + tw * 0.7, lerp(INNER, out, 0.72), 34 + top * 0.5), pol(a + tw, out, FLOOR + 8), pol(a + tw * 1.1, out + 30, FLOOR - 26)], rr = (t: number) => R0 * (1.5 - 0.95 * Math.sin(Math.PI * t * 0.75)) ;
          if (!clear(pts.slice(1), rr)) continue;
          s.tube(pts, (t, b) => rr(t) * knot(b, t), { seg: low ? 26 : 40, ring: low ? 9 : 14, color: wood });
          for (let k = 0; k < 4; k++) { const j = 1 + (k % 4), b0 = pts[j].clone().lerp(pts[Math.min(5, j + 1)], r()), da = r.range(-0.5, 0.5), b2 = pol(a + tw * 0.6 + da, clamp(rad(b0) + r.range(-50, 90), 60, 440), FLOOR - 6), b1 = b0.clone().lerp(b2, 0.4).add(new Vector3(0, 18, 0)), q = [b0, b1, b2]; if (clear(q, () => 4)) s.tube(q, (t, c) => (3.6 - 2 * t) * knot(c, t), { seg: 14, ring: 7, color: wood }); }
          break;
        }
        sp.mesh(s.build(), mat, {}, [sCave, sNeck], 80); await ctx.breathe(); }
      // The road: two roots wound round each other beneath the rails.
      for (const k of [0, 1]) { const pts: Vector3[] = []; for (let s = sCave - 6; s < sNeck + 40; s += 16) { const w = s * 0.045 + k * Math.PI; pts.push(tr.off(s, Math.cos(w) * 2.4, -4.4 + Math.sin(w) * 1.1)); }
        sp.mesh(new Shape().tube(pts, (t, a) => (2.7 + 0.5 * Math.sin(t * 60)) * (1 + 0.12 * Math.sin(a * 4 + t * 90)), { seg: low ? 120 : 200, ring: 9, color: wood }).build(), mat, {}, [sCave, sNeck], 160); }
      // Fine roots hang from the roof like a bead curtain.
      const g = new Shape(); for (let i = 0; i < 7; i++) { const x = r.range(-5, 5), z = r.range(-5, 5), H = r.range(18, 60); g.tube([new Vector3(x, 4, z), new Vector3(x * 1.3 + 1, -H * 0.5, z), new Vector3(x * 0.9, -H, z * 1.4)], (t) => 0.6 * (1 - t * 0.85), { seg: 6, ring: 4, color: '#a8957a' }); }
      const hang: Pose[] = []; for (let i = 0; i < (low ? 46 : 90); i++) { const a = r() * TAU, d = r.range(170, 400), p = pol(a, d, d < 270 ? lerp(150, 132, (d - 170) / 100) : lerp(132, 62, (d - 270) / 130)); if (tr.dist(p) > 26 && tr.dist(p.clone().setY(p.y - 40)) > 20) hang.push({ p, r: [0, r() * 6, 0], s: r.range(0.7, 1.4) }); }
      for (const m of sp.scatter(g.build(), mat, hang)) sp.onTick((_, t) => { m.visible = t.s > sCave - 60 && t.s < sNeck + 40; }); }
    await ctx.breathe();

    // ---- Mushroom towns: caps as wide as a square, houses on top, somebody always up.
    const lamps: Puff[] = [], glow: Puff[] = [];
    const shroom = (s: Shape, b: Vector3, H: number, w: number, c: string[], lean: Vector3, seg = 22, fine = true) => {
      const t = b.clone().add(lean).setY(b.y + H), mid = b.clone().lerp(t, 0.5).addScaledVector(lean, -0.35); s.tube([b, mid, t], (k) => w * (0.2 + 0.14 * (1 - k) ** 2 + 0.05 * k * k), { seg: fine ? 12 : 3, ring: fine ? 11 : 5, color: (p) => col('#2c3152', '#d8b894', smooth(b.y, t.y, p.y)).multiplyScalar(0.72 + 0.28 * Math.sin(Math.atan2(p.z - b.z, p.x - b.x) * 9 + p.y * 0.12)) });
      s.lathe([[0.01, 0.42], [0.3, 0.39], [0.62, 0.27], [0.88, 0.08], [1, -0.1], [0.96, -0.14]].map(([x, y]) => [x * w, y * w]), { p: t }, (p) => { const d = Math.hypot(p.x - t.x, p.z - t.z) / w, sp2 = noise3(p.x * 9 / w, 2, p.z * 9 / w); return col(c[0], c[1], smooth(0.25, 1, d)).lerp(new Color('#fff0d8'), smooth(0.66, 0.72, sp2) * 0.7); }, seg);
      s.lathe([[0.96, -0.14], [0.6, -0.02], [0.24, 0.02]].map(([x, y]) => [x * w, y * w]), { p: t }, (p) => { const a = Math.atan2(p.z - t.z, p.x - t.x), d = Math.hypot(p.x - t.x, p.z - t.z) / w; return new Color(c[0]).lerp(new Color('#fff2cf'), 0.6).multiplyScalar((0.75 + 0.35 * Math.sin(a * 26)) * lerp(1.7, 0.7, d)); }, fine ? seg * 2 : seg);
      return t; };
    { const towns: Shape[] = [new Shape(), new Shape(), new Shape()], span = sNeck - 60 - sCave - 40; let prev: Vector3 | null = null; const ropes = new Shape();
      const N = low ? 15 : 22;
      for (let i = 0; i < N; i++) { const s0 = sCave + 40 + (span * (i + r() * 0.6)) / N, part = Math.min(2, Math.floor((i / N) * 3)), k = i % 2 ? 1 : -1;
        for (let tries = 0; tries < 30; tries++) {
          const w = r.range(13, 30), d = w + r.range(12, 58), top = tr.offFlat(s0, k * d, r.range(-17, -3)), y0 = floorY(top.x, top.z) - 3, H = top.y - w * 0.3 - y0; if (rad(top) > 415 || H < 20 || tr.dist(top) < w + 11 || towns.some(() => false)) continue;
          const lean = new Vector3(r.range(-9, 9), 0, r.range(-9, 9)), b = new Vector3(top.x - lean.x, y0, top.z - lean.z), c = CAPS[r.int(0, 3)], t = shroom(towns[part], b, H, w, c, lean); glow.push({ p: t.clone().setY(t.y - w * 0.3), size: w * 1.5, a: 0.3, color: c[0] });
          const n = r.int(3, 6); for (let j = 0; j < n; j++) { const a = r() * TAU, e = w * r.range(0.15, 0.62), z = r.range(2.1, 3.6), q = new Vector3(t.x + Math.cos(a) * e, t.y + w * (0.4 - 0.36 * (e / w) ** 2) - 0.7, t.z + Math.sin(a) * e), hc = CAPS[r.int(0, 3)];
            towns[part].cyl(z * 0.72, z * 0.85, z * 1.5, { p: q.clone().setY(q.y + z * 0.7) }, '#ead9b8', 8).cone(z * 1.35, z * 1.25, { p: q.clone().setY(q.y + z * 2) }, hc[0], 9); const to = tr.at(s0).p.clone().sub(q).setY(0).normalize(); for (const o of [-0.5, 0.5]) { const dir = to.clone().applyAxisAngle(new Vector3(0, 1, 0), o), wq = q.clone().addScaledVector(dir, z * 0.8).setY(q.y + z * 0.85); towns[part].ball(z * 0.24, { p: wq }, '#ffdc8a', 0); lamps.push({ p: wq.addScaledVector(dir, 0.3), size: z * 0.9, a: 0.85, color: '#ffb350' }); } }
          // somebody at the edge, with a lantern
          { const to = tr.at(s0 + 20).p.clone().sub(t).setY(0).normalize(), q = t.clone().addScaledVector(to, w * 0.7).setY(t.y + w * 0.23); towns[part].cone(0.7, 2, { p: q.clone().setY(q.y + 1) }, c[1], 6).ball(0.42, { p: q.clone().setY(q.y + 2.2) }, '#f3d6b4', 1).cone(0.6, 0.6, { p: q.clone().setY(q.y + 2.7) }, c[0], 7); lamps.push({ p: q.clone().addScaledVector(to, 0.9).setY(q.y + 1.8), size: 2.6, a: 1, color: '#ffe08a', stretch: 1 }); }
          if (prev && prev.distanceTo(t) < 150) { const a = prev.clone().setY(prev.y + 3), e = t.clone().setY(t.y + 3), m = a.clone().lerp(e, 0.5); m.y -= 12; if (clear([a, m, e], () => -2)) { ropes.tube([a, m, e], () => 0.16, { seg: 14, ring: 3, color: '#cbb48a' }); for (let j = 1; j < 9; j++) { const u = j / 9, q = a.clone().lerp(e, u); q.y -= 12 * 4 * u * (1 - u) * 0.98 + 0.8; lamps.push({ p: q, size: 2, a: 0.9, color: ['#ffb350', '#6affea', '#ff8ad0'][j % 3] }); } } } prev = i % 2 ? t : prev ?? t; if (i % 2 === 0) prev = t; break; }
        if (i % 4 === 3) await ctx.breathe(); }
      const mat = sky.matte({ side: 2 }, { rim: 0.7, glowVertex: 0.22, grain: 0.35, grainSize: 2, head: lamp, uniforms: { uT }, fragment: LAMP });
      towns.forEach((s, i) => { if (s.parts.length) sp.mesh(s.build(), mat, {}, [sCave + (span * i) / 3, sCave + (span * (i + 1)) / 3], 420); }); if (ropes.parts.length) sp.mesh(ropes.build(), mat, {}, [sCave, sNeck], 40);
      await ctx.breathe();
      // the small ones everywhere underfoot
      const tiny = new Shape(); for (let i = 0; i < 4; i++) shroom(tiny, new Vector3(r.range(-7, 7), -1, r.range(-7, 7)), r.range(5, 17), r.range(2.4, 5.5), ['#f4fffa', '#79c8c8'], new Vector3(r.range(-2, 2), 0, r.range(-2, 2)), 7, false);
      const list: (Pose & { color: string })[] = []; for (let i = 0; i < (low ? 60 : 120); i++) { const a = r() * TAU, d = 440 * Math.sqrt(r()), p = pol(a, d, 0); p.y = floorY(p.x, p.z); if (tr.dist(p) < 30) continue; const c = r.pick(['#4affda', '#5ab8ff', '#ff8ac0', '#ffbe6a']); list.push({ p, r: [0, r() * 6, 0], s: r.range(0.7, 2), color: c }); if (i % 2) glow.push({ p: p.clone().setY(p.y + 9), size: 26, a: 0.34, color: c }); }
      for (const m of sp.scatter(tiny.build(), sky.matte({ side: 2 }, { rim: 0.6, glowVertex: 0.55 }), list)) sp.onTick((_, t) => { m.visible = t.s > sCave - 60 && t.s < sNeck + 420; });
      halos(sp, lamps, { s: [sCave, sNeck], reach: 60 }); halos(sp, glow, { s: [sCave, sNeck + 360], reach: 60, core: 0.01 }); }
    await ctx.breathe();

    // Rain that has come down through the whole tree.
    { const n = low ? 420 : 800, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; p.set([...a, ...a], i * 6); e[i * 2 + 1] = 1; }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('aEnd', new BufferAttribute(e, 1)); g.boundingSphere = new Sphere(new Vector3(), 1e6); const op = { value: 0 };
      const m = sky.shader({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: 'none', uniforms: { uOp: op }, head: 'attribute float aEnd; varying float vA; uniform float uOp;', vertex: 'vec3 q = position * vec3(80.0, 60.0, 80.0) - vec3(0.0, kTime * 34.0, 0.0); wp = mod(q - cameraPosition, vec3(80.0, 60.0, 80.0)) - vec3(40.0, 30.0, 40.0); float d = length(wp.xz); wp += cameraPosition; wp.y += aEnd * 2.2; vA = smoothstep(2.0, 5.0, d) * smoothstep(40.0, 24.0, d) * (1.0 - aEnd * 0.8);', fragment: 'col = vec4(0.6, 0.95, 0.9, vA * 0.4 * uOp);' });
      const o = new LineSegments(g, m); o.frustumCulled = false; sp.add(o); sp.onTick((_, t) => { op.value = bump(sCave + 60, sCave + 190, sNeck - 220, sNeck - 60, t.s); o.visible = op.value > 0.01; }); }

    // ---- Inside the trunk.
    const holes: { a: number; y: number; w: number }[] = []; for (let i = 0; i < 90 && holes.length < 15; i++) { const a = r() * TAU, y = lerp(NECK + 40, TOP + 150, (holes.length + r()) / 15), w = r.range(9, 19), p = pol(a, INNER, y); if (tr.dist(p) > w * 1.3 + 26) holes.push({ a, y, w }); }
    const holeGlsl = holes.map((q) => `{ float a = ang - ${(q.a - (q.a > Math.PI ? TAU : 0)).toFixed(3)}; a -= floor(a / 6.28319 + 0.5) * 6.28319; vec2 d = vec2(a * ${INNER}.0, (vKW.y - ${q.y.toFixed(1)}) * 0.62) / ${q.w.toFixed(1)}; float l = length(d) + 0.22 * (kn(vKW * 0.16) - 0.5); hl = max(hl, smoothstep(1.0, 0.9, l)); lip = max(lip, exp(-max(0.0, l - 1.0) * 2.6)); }`).join('\n');
    { const N = low ? 90 : 150, M = low ? 30 : 48, y1 = TOP + 250, g = sheet(N, M, (u, v, o) => { const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), y = lerp(NECK - 8, y1, v); o.copy(pol(a, INNER + 3 - 9 * ridge(a * 7 + 0.4 * Math.sin(y * 0.012), y * 0.004, 3) * smooth(0, 0.06, v) + 5 * fbm(ca * 3, sa * 3, y * 0.014, 3), y)); });
      const m = sky.matte({ side: 2 }, { rim: 0.35, grain: 1.1, grainSize: 3.6, grainY: 6, head: 'uniform vec3 uT, uC, uA, uB;', uniforms: { uT, uC: { value: new Vector3(C.x, h, C.z) }, uA: { value: tr.offFlat(sWall - 40, 0, 4) }, uB: { value: tr.offFlat(sAir + 20, 0, 4) } }, fragment: `${inHole('uA', 'uB', 10.5)} { float ang = atan(-(vKW.z - uC.z), (vKW.x - uC.x) * uC.y), hl = 0.0, lip = 0.0; ${holeGlsl}
          float up = smoothstep(${NECK}.0, ${TOP + 120}.0, vKW.y); gl_FragColor.rgb *= 0.75 + 1.0 * up; gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.55, 1.5, 0.5), smoothstep(0.5, 0.72, kn(vKW * 0.045)) * 0.8);
          gl_FragColor.rgb += vec3(0.75, 1.0, 0.28) * lip * 0.55 * (0.1 + gl_FragColor.rgb * 4.0);
          float lf = smoothstep(0.42, 0.62, kn(vec3(vKW.xy * 0.24, vKW.z * 0.24 + kTime * 0.2))); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(1.5, 1.45, 0.62), vec3(0.42, 0.85, 0.12), lf), hl); } ${LAMP}` });
      sp.mesh(new Shape().add(g, {}, (p) => col('#4a3424', '#a87e52', noise3(p.x * 0.06, p.y * 0.012, p.z * 0.06))).build(), m, {}, [sNeck - 120, sAir], 20); }
    await ctx.breathe();
    { // Green light falls through the knot-holes, right across the hollow and across the train.
      const beams = new Shape(); for (const q of holes) { const a = pol(q.a, INNER + 4, q.y), to = pol(q.a + Math.PI + r.range(-0.5, 0.5), r.range(60, 125), q.y - r.range(120, 190)), d = to.clone().sub(a), len = d.length(); const g = new CylinderGeometry(q.w * 1.25, q.w * 0.95, len, 14, 6, true); beams.add(g, { p: a.clone().addScaledVector(d, 0.5), q: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()) }, (p) => new Color(p.distanceTo(a) / len, 0, 0)); }
      sp.mesh(beams.build(), sky.shader({ transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, fog: 'fade', head: 'attribute vec3 color; varying float vT; varying vec3 vN;', vertex: 'vT = color.r; vN = normalize(normal);', fragment: 'float e = pow(abs(dot(normalize(vN), normalize(vKRay))), 1.8); col = vec4(mix(vec3(1.0, 1.0, 0.55), vec3(0.45, 0.9, 0.25), vT), e * (1.0 - vT) * 0.36 * (0.6 + 0.6 * kn(vW * vec3(0.06, 0.02, 0.06) + kTime * 0.05)) * smoothstep(3.0, 22.0, length(vKRay)));' }), {}, [sNeck - 200, sAir], 10).renderOrder = 12;
      // and the last of it reaches the cavern floor
      const fall = new Shape().add(new CylinderGeometry(70, 118, NECK + 90 - FLOOR, 28, 6, true), { p: [C.x, (NECK + 90 + FLOOR) / 2, C.z] }, (p) => new Color(clamp((NECK + 90 - p.y) / 330), 0, 0));
      sp.mesh(fall.build(), sky.shader({ transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, fog: 'fade', head: 'attribute vec3 color; varying float vT; varying vec3 vN;', vertex: 'vT = color.r; vN = normalize(normal);', fragment: 'float e = pow(abs(dot(normalize(vN), normalize(vKRay))), 1.5); col = vec4(0.62, 0.95, 0.42, e * (1.0 - vT * 0.8) * 0.17 * (0.5 + 0.8 * kn(vec3(atan(vN.z, vN.x) * 6.0, 1.0, kTime * 0.1))));' }), {}, [sCave, sNeck], 40);

      // Bracket fungi carry the rails up the wall; little balconies live between them.
      const shelf = new Shape(); shelf.lathe([[0.01, 0], [6, -0.1], [11, -0.5], [13, -1.3], [11, -2.3], [5, -3.6], [0.01, -5.6]], { s: [1, 1, 0.62] }, (p) => p.y < -1.4 ? col('#fff0c0', '#ffb060', smooth(-2, -5, p.y)) : col('#c98a4a', '#7a4428', Math.abs(Math.sin(Math.hypot(p.x, p.z / 0.62) * 1.1)) * 0.7), 18);
      const on: Pose[] = []; for (let s = sNeck - 30; s < sWall + 6; s += 15.5) { const f = tr.at(s), w = new Vector3(-f.fwd.z, 0, f.fwd.x).normalize(); on.push({ p: f.p.clone().addScaledVector(w, h * r.range(6, 9)).add(new Vector3(0, -0.8 - r() * 0.5, 0)), r: [0, r.range(-0.3, 0.3) + Math.atan2(f.fwd.x, f.fwd.z), 0], s: [r.range(0.8, 1.35), r.range(0.8, 1.3), r.range(1.1, 1.7)] }); }
      for (const g of sp.scatter(shelf.build(), sky.matte({ side: 2 }, { rim: 0.5, glowVertex: 0.18, grain: 0.4, grainSize: 1.6, head: lamp, uniforms: { uT }, fragment: LAMP }), on)) sp.onTick((_, t) => { g.visible = t.s > sNeck - 250 && t.s < sAir + 20; });
      const homes = new Shape(), lit: Puff[] = []; for (let i = 0; i < (low ? 48 : 84); i++) { const by = i % 7 < 2, ts = lerp(F1 + 0.3, F2 - 1.2, (i + r()) / 84), a = by ? ts : r() * TAU, y = by ? lerp(158, TOP - 4, (ts - F1) / (F2 - F1)) + r.range(1.5, 9) : r.range(NECK + 20, TOP + 90), p = pol(a, INNER - 5, y), n = pol(a, 0, y).sub(p).normalize(); if (tr.dist(p) < (by ? 13 : 17) || holes.some((q) => pol(q.a, INNER, q.y).distanceTo(p) < q.w * 1.8)) continue; const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n), z = r.range(1.6, 2.7), at = (x: number, yy: number, zz: number) => new Vector3(x, yy, zz).multiplyScalar(z).applyQuaternion(q).add(p);
        homes.cyl(1.05 * z, 1.05 * z, z, { p: at(0, 1.1, 0), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)) }, '#5a3a24', 12).cyl(0.8 * z, 0.8 * z, z * 1.08, { p: at(0, 1.1, 0), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)) }, '#ffc873', 12).box(3.6 * z, 0.25 * z, 2.2 * z, { p: at(0, -0.1, 1), q }, '#8a6240').box(3.6 * z, 0.12 * z, 0.12 * z, { p: at(0, 0.8, 2.05), q }, '#c79a62').cone(1.9 * z, 0.9 * z, { p: at(0, 2.7, 0.6) }, r.pick(['#c8553a', '#3f8a78', '#b08a3a']), 7); for (const x of [-1.7, -0.85, 0, 0.85, 1.7]) homes.box(0.1 * z, 0.9 * z, 0.1 * z, { p: at(x, 0.4, 2.05), q }, '#c79a62'); lit.push({ p: at(0, 1.2, 0.9), size: z * 2.6, a: 0.55, color: '#ffb04a' }); }
      sp.mesh(homes.build(), sky.matte({ side: 2 }, { rim: 0.4, glowVertex: 0.4 }), {}, [sNeck - 100, sAir], 10); halos(sp, lit, { s: [sNeck - 100, sAir], reach: 10, core: 0.05 }); }
    await ctx.breathe();

    // The moth that sleeps on the wall. It wakes when the train goes by, and comes along.
    { const wing = new Shape(); for (const k of [-1, 1]) { const f = (rows: number[][]) => sheet(44, 28, (u, v, o) => { const x = u, lead = rows[0][0] + (rows[0][1] - rows[0][0]) * x - rows[0][2] * Math.sin(Math.PI * x), tail = rows[1][0] + (rows[1][1] - rows[1][0]) * x + rows[1][2] * Math.sin(Math.PI * x); const X = k * (1.1 + x * rows[2][0]); o.set(X, 0.15 + rows[2][1], lerp(lead, tail, v)); });
          const pt = (p: Vector3) => { const x = Math.abs(p.x), d1 = Math.hypot(x - 15, (p.z + 6) * 1.1), d2 = Math.hypot(x - 10, (p.z - 10) * 1.1), e = Math.min(d1, d2 + 0.6); if (e < 1.3) return new Color('#fffbe0'); if (e < 2.3) return new Color('#1c2a4a'); if (e < 3.4) return new Color('#6affea'); if (e < 4.1) return new Color('#2a1c34'); const b = Math.sin(x * 0.75 + p.z * 0.22); return col('#c8743a', '#ffdca0', smooth(-0.3, 0.8, b)).lerp(new Color('#4a2440'), smooth(19, 25, x) * 0.8); };
          wing.add(f([[-3, -15, 2.5], [3, -3, 4], [25, 0.05]]), {}, pt).add(f([[1, 7, 1], [6, 17, 7], [17, -0.05]]), {}, pt); }
      wing.sphere(1, { s: [1.7, 1.6, 6.5], p: [0, 0, 1.5] }, (p) => col('#8a5230', '#ffe6bc', Math.abs(Math.sin(p.z * 1.2))), 12, 10).sphere(1.5, { p: [0, 0.3, -5.4] }, '#ffe9c4', 10, 8); for (const k of [-1, 1]) wing.beam(new Vector3(k * 0.6, 0.6, -6), new Vector3(k * 4.4, 2.6, -11.5), 0.28, '#ffe2a8').ball(0.55, { p: [k * 0.9, 0.7, -6.5] }, '#141018', 1);
      const flap = { value: 0 }, m = sky.matte({ side: 2 }, { rim: 0.6, glowVertex: 0.42, head: 'uniform float uFlap;', uniforms: { uFlap: flap }, vertex: '{ float x = max(0.0, abs(transformed.x) - 1.0); float an = uFlap; transformed.x = sign(transformed.x) * (1.0 + x * cos(an)); transformed.y += x * sin(an) + x * x * 0.006 * sin(kTime * 2.0); }' });
      const moth = sp.mesh(wing.build(), m, { s: 1.25 }, [sNeck, L], 40); moth.frustumCulled = false; const f0 = tr.at(sMoth), rest = pol(F1 + (F2 - F1) * 0.5 + 1.35, INNER - 12, f0.p.y + 26), look = new Vector3(), p2 = new Vector3(), qa = new Quaternion(), qb = new Quaternion(); let beat = 0;
      const n0 = pol(0, 0, rest.y).sub(rest).normalize(); moth.position.copy(rest); // on the wall: back to the bark, head up
      moth.up.copy(n0); moth.lookAt(rest.clone().add(new Vector3(0, -10, 0))); qa.copy(moth.quaternion); moth.up.set(0, 1, 0);
      sp.onTick((dt, t) => {
        const w = smooth(sMoth - 60, sMoth + 30, t.s), g = smooth(sMoth + 5, sMoth + 190, t.s), out = smooth(sWall - 90, sAir + 90, t.s); beat += dt * lerp(1.2, 3.4, g); flap.value = lerp(lerp(1.2, 0.16, w), 0.12 + 0.62 * Math.sin(beat), g);
        const s = Math.min(L, t.s + lerp(6, 14, out)), f = tr.at(s); p2.copy(f.p); const wx = -f.fwd.z * h, wz = f.fwd.x * h, x = lerp(-58, -(46 + 9 * Math.sin(t.time * 0.4)), out); p2.x += wx * x; p2.z += wz * x; p2.y += lerp(-7, -4, out) + 4 * Math.sin(t.time * 0.7) + 46 * Math.sin(Math.PI * out); moth.position.lerpVectors(rest, p2, g);
        look.copy(moth.position).sub(f.fwd); moth.lookAt(look.x, look.y + 0.05 * Math.cos(t.time * 0.7), look.z); qb.copy(moth.quaternion); moth.quaternion.slerpQuaternions(qa, qb, g); moth.rotateZ(h * 0.55 * g); }); }
    await ctx.breathe();

    // ---- Out: the knot-hole, the branch, the morning.
    const outside: [number, number] = [sWall - 20, L];
    { const n = 26, g = sheet(20, n, (u, v, o) => { const s = lerp(sWall - 15, sAir + 14, v), a = u * TAU, f = tr.at(s), R = 9.4 + 4.5 * (smooth(0.25, 0, v) + smooth(0.75, 1, v)) + 1.4 * noise3(Math.cos(a) * 2, Math.sin(a) * 2, s * 0.07); o.copy(f.p).addScaledVector(f.right, Math.cos(a) * R * 1.05).add(new Vector3(0, Math.max(-1.6, Math.sin(a) * R + 3.6), 0)); });
      sp.mesh(new Shape().add(g, {}, wood).build(), bark({ moss: 0.3 }), {}, [sWall, sAir], 260);
      const gain = { value: 0 }; halos(sp, [{ p: tr.offFlat(sAir + 14, 0, 4), size: 66, a: 0.9, color: '#ffe0a8' }, { p: tr.offFlat(sAir + 14, 0, 4), size: 24, a: 1, color: '#fffbe8' }], { s: [sNeck + 200, sAir], reach: 10, gain, core: 0.01 }); sp.onTick((_, t) => { gain.value = 1 - smooth(sWall - 130, sWall - 10, t.s); });
      // The outside of the trunk goes up until it is out of sight.
      const tk = sheet(low ? 70 : 120, 26, (u, v, o) => { const a = u * TAU, y = lerp(TOP - 260, TOP + 760, v); o.copy(pol(a, (OUTER + 26 - 17 * ridge(a * 8 + 0.3 * Math.sin(y * 0.01), y * 0.003, 4)) * lerp(1.12, 0.86, v), y)); });
      sp.mesh(new Shape().add(tk, {}, (p) => col('#4e3a30', '#b08a68', noise3(p.x * 0.05, p.y * 0.012, p.z * 0.05))).build(), sky.matte({ side: 2 }, { rim: 0.3, grain: 1.1, grainSize: 5, grainY: 5, head: 'uniform vec3 uA, uB;', uniforms: { uA: { value: tr.offFlat(sWall - 20, 0, 4) }, uB: { value: tr.offFlat(sAir + 60, 0, 4) } }, fragment: `${inHole('uA', 'uB', 10.5)} gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.7, 1.25, 0.6), smoothstep(0.48, 0.7, kn(vKW * 0.03)) * 0.8);` }), {}, outside, 60); }
    await ctx.breathe();
    { const limbs = new Shape(), leaf = new Shape(), at: (Pose & { color: string })[] = [], mass: (Pose & { color?: string })[] = [], road: Vector3[] = [];
      for (let s = sAir - 30; s <= L; s += 24) road.push(tr.off(s, Math.sin(s * 0.03) * 1.4, -8 - 1.2 * Math.sin(s * 0.021))); limbs.tube(road, (t, a) => lerp(8.6, 6, t) * (1 + 0.1 * Math.sin(a * 5 + t * 14)), { seg: 60, ring: 12, color: wood });
      const G = ['#5f9a3a', '#8fbf4a', '#c8d860', '#3f7a3c', '#f0c860'], tuft = (p: Vector3, z: number) => { if (tr.dist(p) < z * 5.2 + 6) return; at.push({ p, r: [r() * 6, r() * 6, r() * 6], s: z, color: r.pick(G) }); };
      for (let i = 0; i < 26; i++) { const s = lerp(sAir + 16, L - 62, (i + r()) / 26), k = i % 2 ? 1 : -1, a = tr.off(s, k * 5, -8), up = k === -h ? r.range(-14, 5) : r.range(8, 46), d = r.range(34, 90), b = tr.offFlat(Math.min(L, s + r.range(10, 50)), k * d * 0.55, up * 0.25 - 7), c = tr.offFlat(Math.min(L, s + r.range(30, 90)), k * d, up); if (!clear([a.clone().lerp(b, 0.6), b, c], () => -1)) continue; limbs.tube([a, b, c], (t) => 2.7 * (1 - t * 0.82), { seg: 12, ring: 6, color: wood }); for (let j = 0; j < 9; j++) { const q = b.clone().lerp(c, 0.2 + j * 0.11).add(new Vector3(r.range(-9, 9), r.range(-3, 9), r.range(-9, 9))); tuft(q, r.range(0.8, 1.9)); } }
      // other boughs of the same tree, above and beyond
      for (let i = 0; i < 13; i++) { const a = F2 + 0.4 + r.range(-0.7, 2.4), y = TOP + r.range(-50, 230), len = r.range(260, 620), a2 = a + r.range(-0.3, 0.5), q = [pol(a, OUTER - 10, y), pol(a + (a2 - a) * 0.4, OUTER + len * 0.45, y + r.range(10, 60)), pol(a2, OUTER + len, y + r.range(40, 130))]; if (!clear(q, () => 26)) continue; limbs.tube(q, (t, b) => 17 * (1 - t * 0.85) * (1 + 0.1 * Math.sin(b * 5)), { seg: 18, ring: 8, color: wood }); for (let j = 0; j < 9; j++) { const u = 0.3 + j * 0.085, p = q[1].clone().lerp(q[2], clamp(u * 2 - 1)).lerp(q[0].clone().lerp(q[1], clamp(u * 2)), u < 0.5 ? 1 : 0).add(new Vector3(r.range(-50, 50), r.range(4, 44), r.range(-50, 50))), z = r.range(24, 58); if (tr.dist(p) > z * 1.8 + 14) mass.push({ p, s: [z * 1.2, z * 0.62, z * 1.2], r: [0, r() * 6, 0] }); } }
      sp.mesh(limbs.build(), bark({ moss: 0.6 }), {}, outside, 60); await ctx.breathe();
      for (let i = 0; i < 34; i++) { const d = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), d), z = r.range(1, 1.7); leaf.add(sheet(2, 3, (u, v, o) => { const w = Math.sin(Math.PI * Math.pow(v, 0.8)) * 0.52; o.set((u - 0.5) * 2 * w, Math.abs(u - 0.5) * w * 0.7, v * 2); }), { p: d.clone().multiplyScalar(r.range(1.6, 3.6)), q, s: z }, (p) => col('#cfe0b0', '#ffffff', r())); }
      await ctx.breathe();
      sp.scatter(leaf.build(), sky.matte({ side: 2 }, { rim: 0.4, vertex: '{ vec4 w = instanceMatrix[3]; transformed += vec3(sin(kTime * 2.1 + w.x + position.y), cos(kTime * 1.7 + w.z), sin(kTime * 1.9 + position.x)) * 0.14; }', fragment: 'gl_FragColor.rgb += vec3(0.65, 0.75, 0.12) * pow(max(dot(normalize(vKRay), kSunDir), 0.0), 3.0) * 0.5;' + endFade(tr) }), low ? at.filter((_, i) => i % 5 < 3) : at).forEach((m) => sp.onTick((_, t) => { m.visible = t.s > sWall - 20; }));
      const crown = new Shape().add(cloudGeo(ctx.seed + 3, low ? 4 : 5), {}, (p, n) => col('#2f5f34', '#a9c247', smooth(-0.5, 0.9, n.y + 0.5 * (noise3(p.x * 6, p.y * 6, p.z * 6) - 0.5)))).build(), cm = sky.matte({}, { rim: 0.35, fragment: '{ float a = kn(vKW * 0.32), b = kn(vKW * 0.95 + 7.0), d = length(vKRay); float lf = smoothstep(0.42, 0.5, a * 0.6 + b * 0.4); gl_FragColor.rgb *= mix(1.0, 0.5 + 0.85 * lf, smoothstep(700.0, 60.0, d)); gl_FragColor.rgb += vec3(0.5, 0.55, 0.08) * lf * pow(max(dot(normalize(vKRay), kSunDir), 0.0), 3.0) * 0.5; }' });
      sp.scatter(crown, cm, mass).forEach((m) => sp.onTick((_, t) => { m.visible = t.s > sWall - 20; }));
      await ctx.breathe();
      // The sea of cloud below.
      const cl: Pose[] = []; const mid = tr.at(lerp(sAir, L, 0.6)).p; for (let i = 0; i < 62; i++) { const a = r() * TAU, d = 90 + 1500 * Math.sqrt(r()), z = r.range(70, 170) * (0.7 + d / 1500), p = mid.clone().add(new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)); p.y = TOP - 130 - r.range(0, 50); cl.push({ p, s: [z * 1.5, z * 0.55, z * 1.3], r: [0, r() * 6, 0] }); }
      sp.scatter(cloudGeo(ctx.seed, low ? 5 : 6), cloudMat(sp, { lit: '#fff0dc', shade: '#b09ac4' }), cl).forEach((m) => sp.onTick((_, t) => { m.visible = t.s > sWall - 20; }));
      const veil: Puff[] = []; for (let s = L * 0.93; s < L; s += 16) veil.push({ p: tr.off(s, r.sign() * r.range(16, 36), r.range(-12, 14)), size: r.range(15, 26), a: 0.5 }); puffs(sp, veil, { s: L, reach: 500 }); }
    // Birds keep to the sunny side.
    { const b = new Shape(); b.add(sheet(6, 2, (u, v, o) => { const x = (u - 0.5) * 2; o.set(x * 1.5, 0, (v - 0.5) * (0.8 - Math.abs(x) * 0.5) + Math.abs(x) * 0.3); }), {}, '#fff3d8').cone(0.16, 1.5, { r: [-Math.PI / 2, 0, 0], p: [0, 0, -0.3] }, '#e8794a', 5); flock(sp, { geo: b.build(), count: low ? 18 : 34, spread: [24, 9, 26], flap: 0.7, beat: 8, seed: ctx.seed, s: [sAir - 10, L * 0.985], at: (t, p, l) => { const f = tr.at(Math.min(L, t.s + 16)); p.copy(f.p).addScaledVector(f.right, h * 38); p.y += 8 + 4 * Math.sin(t.time * 0.5); l.copy(p).add(f.fwd); } }); }

    // Spores below, dust in the trunk, and leaves streaming past at the top.
    motes(sp, { count: low ? 260 : 460, size: 0.07, color: '#7affde', color2: '#ffc27a', add: true, box: 70, drift: [0.2, 0.5, 0.1], wobble: 1.6, twinkle: 0.7, opacity: (u) => bump(U(sCave) - 0.03, U(sCave) + 0.03, U(sWall) - 0.05, U(sWall), u) });
    { const leaves = motes(sp, { count: low ? 140 : 260, size: 0.3, color: '#a8cc48', color2: '#ffd070', box: 80, drift: [away.x * -9, -1.6, away.z * -9], wobble: 1.8, opacity: (u) => bump(U(sWall), U(sAir) + 0.01, 0.95, 0.975, u) }), m = leaves.material as unknown as { vertexShader: string; fragmentShader: string };
      m.vertexShader = m.vertexShader.replace('varying vec4 vC;', 'varying vec4 vC; varying float vR;').replace('vec3 q =', 'vR = aR * 40.0 + kTime * (1.0 + aR * 3.0); vec3 q ='); m.fragmentShader = m.fragmentShader.replace('varying vec4 vC;', 'varying vec4 vC; varying float vR;').replace('float d = length(gl_PointCoord - 0.5);', 'vec2 e = gl_PointCoord - 0.5; e = mat2(cos(vR), -sin(vR), sin(vR), cos(vR)) * e; e.y *= 2.3 + sin(vR * 0.7) * 0.9; float d = length(e) + abs(e.x) * 0.15;').replace('smoothstep(0.5, 0.1, d)', 'smoothstep(0.5, 0.42, d)'); }

    const n0 = U(sNeck), a0 = U(sAir);
    Score.for(sp, { root: 43, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 0, 6, 2, 3, 4, 0], tempo: 88, tune: [[0, 1], [2, 1], [4, 3], [3, 1], [4, 2], [6, 2], [7, 4], [4, 2], [2, 2], [3, 5], [null, 3]],
      keys: [{ u: 0, rumble: 0.4, bright: 0.15 }, { u: U(sCave), rumble: 0.3, bell: 0.3, pad: 0.3, bright: 0.3 }, { u: U(sCave) + 0.07, pluck: 0.7, bell: 0.5, hiss: 0.8, pad: 0.5, water: 0.3, bright: 0.55 }, { u: n0 - 0.08, pluck: 0.9, drum: 0.4, hiss: 0.6, bell: 0.4, pad: 0.6, bass: 0.4, bright: 0.65 }, { u: n0 + 0.03, choir: 0.6, pad: 0.7, pluck: 0.5, bass: 0.5, bright: 0.6 }, { u: U(sMoth) + 0.03, choir: 0.9, lead: 0.7, drum: 0.6, pluck: 0.7, bass: 0.7, pad: 0.7, bright: 0.8 }, { u: a0 - 0.03, choir: 0.7, wind: 0.3, pad: 0.7, bass: 0.7, bright: 0.7 }, { u: a0 + 0.02, lead: 1, choir: 1, pluck: 0.8, bass: 0.8, pad: 0.9, wind: 0.5, drum: 0.6, bright: 1 }, { u: 0.95, lead: 0.6, choir: 0.6, pad: 0.7, wind: 0.6, bright: 0.8 }, { u: 1, wind: 0.6, pad: 0.4, bright: 0.4 }] });
    return sp;
  },
};
export default def;
