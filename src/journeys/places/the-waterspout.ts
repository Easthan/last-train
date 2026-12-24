// The Waterspout: a storm has stolen a lighthouse. The train rides down the inside of the storm while the pieces come home.
import { BufferGeometry, Color, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { bump, clamp, col, fbm, flock, lerp, motes, noise2, noise3, PassageDef, Pose, Puff, puffs, rng, Score, sea, seam, Shape, sheet, smooth, Space, Track, tube, warp } from '../kit';
import { shafts, shoals, Water, water } from './parts/deepwater';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

const def: PassageDef = {
  id: 'the-waterspout', title: 'The Waterspout', from: ['sky', 'sea', 'land'], to: ['sky', 'deep', 'under', 'sea', 'land'], seconds: 76,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 907), hand = r.sign(), low = ctx.quality === 'low', out = ends.exit, wet = ends.enter !== 'sky';
    const tr = new Track().go(110);
    // From the water the line climbs into the storm; from the sky it is already up there.
    if (wet) tr.go(260, { pitch: 24, yaw: -14 * hand }).go(260, { yaw: -10 * hand, bank: -6 * hand }).go(200, { pitch: -24 }); else tr.go(480, { yaw: -34 * hand, bank: -9 * hand });
    const c0 = tr.length; tr.go(300, { yaw: 30 * hand, bank: 8 * hand, pitch: -9 });
    const h0 = tr.length, HL = 1500; tr.go(HL, { yaw: 560 * hand, bank: 17 * hand }); const h1 = tr.length;
    let dive = 0;
    if (out === 'deep') { tr.go(120, { pitch: -5 }).go(200); dive = tr.length - 90; tr.go(260, { pitch: 14, yaw: 10 * hand }).go(200, { yaw: 14 * hand }).go(90); }
    else if (out === 'under') tr.go(150, { pitch: 9 }).go(430, { yaw: 38 * hand, bank: 7 * hand }).go(330);
    else tr.go(150, { pitch: 20 }).go(740, { yaw: 142 * hand, bank: 9 * hand }).go(170, { pitch: -11 }).go(80);
    const L = tr.length, u = (s: number) => clamp(s / L), Y = out === 'deep' ? tr.at(dive).p.y + 1 : Math.min(tr.at(h1 + 60).p.y, tr.at(h1 + 150).p.y) - 9;
    const C = V(); { let n = 0; const a = h0 + HL * 0.25, turn = HL * 0.75 * (360 / 560); for (let s = a; s < a + turn; s += 6) { C.add(tr.at(s).p); n++; } C.multiplyScalar(1 / n); }
    const R0 = 158, TOP = Math.max(tr.at(c0).p.y, 0) + 165, H = TOP - Y;
    const wallR = (y: number) => { const t = clamp((y - Y) / H); return R0 + 26 * Math.exp(-(y - Y) / 12) + 330 * smooth(0.72, 1.04, t) ** 2; };
    const rho = (s: number) => { const p = tr.at(s).p; return Math.hypot(p.x - C.x, p.z - C.z); };
    let sIn = h0, sOut = h1; while (rho(sIn) > wallR(tr.at(sIn).p.y)) sIn += 4; while (rho(sOut) > wallR(tr.at(sOut).p.y)) sOut -= 4;
    const span = sOut - sIn, IY = Y + 92, base = V(C.x, IY, C.z);
    // The light burns in the west, on the outer side of the canyon.
    const f0 = tr.at(c0 * 0.6).fwd, west: [number, number, number] = [f0.x * 0.5 + f0.z * hand * -0.85, 0.045, f0.z * 0.5 + f0.x * hand * 0.85], wv = V(...west).normalize();
    const lit = sIn + span * 0.68; // when the lamp comes on

    const above = [
      { u: u(130), top: '#1c2348', horizon: '#4c3654', bottom: '#1c2040', glow: '#ff6a24', glowSize: 6, glowAmount: 1.25, sun: west, sunColor: '#ffa066', sunLight: 2.6, disc: 1, hemi: 0.95, hemiSky: '#7d84c8', hemiGround: '#8a5a62', fog: 0.0011, mist: 0.003, mistY: Y, mistFall: 30, stars: 0, clouds: 0 },
      { u: u(sIn - 90), top: '#101a3a', horizon: '#45385c', bottom: '#1c2a42', fog: 0.0015 },
      { u: u(sIn), top: '#0e2440', horizon: '#3f6a78', bottom: '#17404e', fog: 0.011, glowAmount: 0.4, sunLight: 1.6 },
      { u: u(sIn + 110), top: '#070f2a', horizon: '#1d4a58', bottom: '#0f3a44', fog: 0.0011, glowAmount: 0.35, sunLight: 1.5, hemi: 1.25, hemiSky: '#8fc4dc', hemiGround: '#2f7a78', stars: 1, mist: 0.0022, mistFall: 16 },
      { u: u(lit), hemi: 1.2 },
      { u: u(sOut - 60), top: '#081230', horizon: '#245a66', fog: 0.0016 }, { u: u(sOut), top: '#1a3450', horizon: '#4a7484', bottom: '#1d4a58', fog: 0.011 },
      { u: u(sOut + 110), top: '#060d2c', horizon: '#2a3f70', bottom: '#0e1732', glow: '#ff7a48', glowSize: 14, glowAmount: 0.5, fog: 0.0009, stars: 1.2, sunLight: 1.1, sunColor: '#c8b4e8', hemi: 1.15, hemiSky: '#8fa8e8', hemiGround: '#33507a', mist: 0.002 },
    ];
    const last = out === 'deep' ? [{ u: 1 }] : out === 'under' ? [{ u: u(L - 330) }, { u: u(L - 250), ...DARK }, seam('under', 0.975), seam('under', 1)] : [{ u: u(L - 260), top: '#081238', horizon: '#40568e' }, seam('sky', 0.975), seam('sky', 1)];
    const sp = new Space(ctx, tr, {
      keys: [seam(ends.enter, 0), seam(ends.enter, 0.02), ...above, ...last],
      speed: [[0, wet ? 54 : 46], [u(c0), wet ? 54 : 47], [u(sIn), 50], [u(sIn + 200), 46], [u(lit), 45], [u(sOut), 52], [u(sOut + 200), 48], [1, 44]],
      rails: [[0, wet ? 'water' : 'none'], [u(150), 'none']],
      weather: [{ u: 0 }, { u: u(200), rain: 0.7 }, { u: u(sIn - 60), rain: 1, spray: 0.4 }, { u: u(sIn), rain: 1, spray: 1 }, { u: u(sIn + 120), spray: 0.15 }, { u: u(sOut - 60), spray: 0.3 }, { u: u(sOut), spray: 1, rain: 0.6 }, { u: u(sOut + 130), spray: 0.1 }, ...(out === 'deep' ? [{ u: u(dive - 40), spray: 0.4 }, { u: u(dive + 30), bubbles: 1 }, { u: 1, bubbles: 0.2 }] : [{ u: 1 }])],
    });
    const sky = sp.sky, along = (s: number) => V(-Math.sin(s), 0, Math.cos(s));
    let surf: Water | null = null; if (out === 'deep') surf = water(sp, { y: Y, a: dive - 130, b: dive + 160, cross: dive + 6, foam: 0.6, amp: 1.6, deep: '#0a2238', shallow: '#2f7f8a', bubbles: 1,
      below: [{ u: 0, top: '#1f7f92', horizon: '#0a4258', bottom: '#03141f', glow: '#7fe8e0', glowSize: 4, glowAmount: 0.3, sun: [0.2, 1, 0.1], sunColor: '#a8f0e8', sunLight: 1.1, disc: 0, hemi: 0.8, hemiSky: '#4fc0c8', hemiGround: '#0a2c3a', fog: 0.007, stars: 0, clouds: 0, mist: 0, aurora: 0 }, { u: u(dive + 260) }, seam('deep', 0.975), seam('deep', 1)] });
    else sea(sp, { y: Y, deep: '#0a1a34', shallow: '#2a6076', rough: 1.1, scale: 0.5, foam: 0 });
    await ctx.breathe();

    // Lightning inside the cloud: three hearts of light that wander through the walls near the train.
    const F = [V(), V(), V()], uF = { value: F }, uI = { value: V(0.3, 0.3, 0.3) }, calm = { value: 0 };
    const canyon: { p: Vector3; at: number }[] = [];
    const storm = sky.shader({
      uniforms: { uF, uI, uCalm: calm }, head: 'varying vec3 vN; varying float vH; uniform vec3 uF[3]; uniform vec3 uI; uniform float uCalm; float bil(vec3 p) { float n = abs(kn(p) * 2.0 - 1.0); return sqrt(n * n + 0.10); }',
      vertex: `mat4 im = mat4(1.0);
        #ifdef USE_INSTANCING
          im = instanceMatrix;
        #endif
        wp = (modelMatrix * im * vec4(position, 1.0)).xyz; vN = normalize(mat3(modelMatrix) * mat3(im) * normal); vH = position.y;`,
      fragment: `vec3 Q = normalize(vKRay); float dist = length(vKRay);
        vec3 q = vW * 0.021; float far = smoothstep(350.0, 900.0, dist), b1 = kn(q), b2 = kn(q * 2.7 + 5.0), b3 = 0.5;
        vec3 q1 = vW * 0.055 + (b1 - 0.5) * 1.2; float h0 = bil(q1), h1 = bil(q1 * 2.6 + 7.0); vec3 E = vec3(0.12, 0.0, 0.0);
        vec3 dn = vec3(bil(q1 + E.xyy) - h0, bil(q1 + E.yxy) - h0, bil(q1 + E.yyx) - h0) * 1.7 * (1.0 - far * 0.6); if (dist < 420.0) { vec3 q2 = q1 * 2.6 + 7.0; dn += vec3(bil(q2 + E.xyy) - h1, bil(q2 + E.yxy) - h1, bil(q2 + E.yyx) - h1) * 0.45 * (1.0 - smoothstep(200.0, 420.0, dist)); } b3 = h0;
        vec3 N = normalize(normalize(vN) - dn * 0.85); float e = 1.0 - clamp(dot(normalize(vN), -Q), 0.0, 1.0); e = clamp(e + (h0 - 0.6) * 0.35 + (h1 - 0.6) * 0.2, 0.0, 1.0);
        float l = smoothstep(0.0, 1.0, dot(N, normalize(kSunDir + vec3(0.0, -0.1, 0.0)))), up = 0.5 + 0.5 * N.y, puff = (0.45 + 0.6 * b2) * (0.55 + 0.7 * h0) * (0.85 + 0.25 * h1);
        vec3 c = mix(vec3(0.010, 0.014, 0.050), vec3(0.050, 0.066, 0.17), up); c = mix(c, vec3(0.17, 0.045, 0.10), l * 0.7); c += vec3(1.05, 0.28, 0.08) * pow(l, 5.0) * 0.42;
        c *= puff;
        for (int i = 0; i < 3; i++) { vec3 d = uF[i] - vW; float k = length(d); float g = exp(-k * k / 7000.0) * uI[i]; float vein = smoothstep(0.35, 0.9, b1 * 0.5 + h0 * 0.35 + (h1 - 0.5) * 0.25); c += mix(vec3(0.20, 0.13, 0.85), vec3(0.85, 0.80, 1.0), clamp(g * 0.55, 0.0, 1.0)) * g * (0.12 + 0.95 * vein) * (0.7 + 0.3 * dot(N, d / k)); }
        c = mix(c, kSky(Q), clamp(smoothstep(0.45, 1.0, e) * 0.8 + uCalm * 0.35, 0.0, 1.0)); col = vec4(c, 1.0);`,
    });
    // Canyon walls: towers of cloud shoulder to shoulder, with gaps where the last light comes in.
    { await ctx.breathe(); const tw = [tower(ctx.seed, low ? 7 : 9)]; await ctx.breathe(); tw.push(tower(ctx.seed + 3, low ? 7 : 9)); await ctx.breathe();
      const near: (Pose & { at?: number })[][] = [[], []], k0 = wet ? 330 : 95;
      for (let s = k0; s < sIn - 40; s += low ? 100 : 80) for (const k of [-1, 1]) {
        const gap = k === -hand ? noise2(s * 0.011, 4 + ctx.seed) > 0.52 : false, d = r.range(125, 185), f = tr.at(s).p.y; let y = f - r.range(130, 190);
        const n = gap ? 2 : 4;
        for (let i = 0; i < n; i++) { const z = r.range(48, 74) * (1 - i * 0.05), p = tr.offFlat(s + r.range(-20, 20), k * (d + r.range(-14, 26) + (i > 2 ? -26 : 0)), 0); p.y = y; y += z * 1.05; if (p.distanceTo(C) < 60 || Math.hypot(p.x - C.x, p.z - C.z) < R0 + 95 || tr.dist(p) < z * 1.5 + 14) continue; near[r() < 0.5 ? 0 : 1].push({ p, s: [z * 1.3, z * 1.15, z * 1.3], r: [0, r() * 6.3, 0], at: s }); canyon.push({ p, at: s }); }
      }
      for (let g = 0; g < 2; g++) sp.scatter(tw[g], storm, near[g], { group: 700, reach: 700 });
      await ctx.breathe();
      // far thunderheads that close the horizon
      const far: Pose[] = []; for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r.range(850, 1400), z = r.range(90, 170), p = V(C.x + Math.cos(a) * d, Y + r.range(150, 300), C.z + Math.sin(a) * d); if (V(Math.cos(a), 0, Math.sin(a)).dot(wv) > 0.55 || tr.dist(p) < z * 2 + 40) continue; far.push({ p, s: [z * 1.4, z * r.range(1.2, 1.9), z * 1.4], r: [0, r() * 6, 0] }); }
      sp.scatter(tower(ctx.seed + 9, low ? 5 : 7), storm, far);
    }
    await ctx.breathe();
    // The ceiling: mammatus, bellies of cloud hanging in rows, burning underneath. The spout hangs from a hole in it.
    { const g = sheet(low ? 72 : 110, low ? 26 : 40, (a, v, o) => { const t = a * 6.2832, d = wallR(TOP) - 4 + v * v * 1900, x = Math.cos(t) * d, z = Math.sin(t) * d; o.set(x, 18 * v + 46 * fbm(x * 0.003, z * 0.003, 2, 3) * smooth(0, 0.1, v), z); });
      const m = sky.shader({ side: 2, transparent: true, uniforms: { uF, uI, uCalm: calm }, head: 'uniform vec3 uF[3]; uniform vec3 uI; uniform float uCalm; varying float vD;', vertex: 'vD = length(position.xz);',
        fragment: `vec3 Q = normalize(vKRay); vec2 p = vW.xz * 0.011; float n = kn(vec3(p * 0.35, 1.0)); p += n * 1.6;
          vec2 g = vec2(0.0); float h = 0.0; { vec2 e = vec2(0.08, 0.0); 
          #define BEL(q) (sqrt(clamp(1.0 - abs(kn(vec3((q), 3.0)) * 2.0 - 1.0), 0.0, 1.0)) + 0.4 * kn(vec3((q) * 2.7, 8.0)) + 0.14 * kn(vec3((q) * 8.0, 2.0)))
          h = BEL(p); g = vec2(BEL(p + e.xy) - h, BEL(p + e.yx) - h) / 0.08; }
          vec3 N = normalize(vec3(g.x * 0.8, -1.0, g.y * 0.8)); float l = clamp(dot(N, normalize(kSunDir + vec3(0.0, -0.25, 0.0))) * 1.2 + 0.1, 0.0, 1.0);
          vec3 c = mix(vec3(0.05, 0.05, 0.11), vec3(0.20, 0.13, 0.26), h * 0.7) + vec3(1.0, 0.30, 0.11) * pow(l, 1.6) * (1.0 - uCalm);
          for (int i = 0; i < 3; i++) { float k = length(uF[i] - vW); c += vec3(0.6, 0.5, 1.0) * exp(-k / 110.0) * uI[i] * (0.3 + 0.5 * h); }
          col = vec4(c, smoothstep(2000.0, 1100.0, vD) * (1.0 - uCalm));` });
      const ce = sp.mesh(g, m, { p: [C.x, TOP, C.z] }); ce.renderOrder = -5; sp.onTick(() => { ce.visible = calm.value < 0.99; });
    }

    await ctx.breathe();
    // The spout itself.
    const SEG = 8.6, NP = 6, rad = (i: number) => 8.2 - i * 0.62, LAMP = 5 + NP * SEG + 5.2, KI = 1.4;
    const beam = { value: V(1, 0, 0) }, lamp = { value: 0 }, OM = 0.3 * -hand; // it turns the way the train does, a little slower
    { const g = sheet(low ? 90 : 140, low ? 50 : 80, (a, v, o) => { const t = a * 6.2832, y = Y - 6 + v ** 1.15 * (H + 14), k = wallR(y) + 5 * Math.sin(t * 5 + y * 0.035) + 6 * Math.sin(t * 2 - y * 0.02) - 3; o.set(Math.cos(t) * k, y, Math.sin(t) * k); });
      const m = sky.shader({ side: 2, transparent: true, uniforms: { uBeam: beam, uLamp: lamp, uCalm: calm, uF, uI, uC: { value: C } }, head: 'uniform vec3 uBeam, uC, uF[3], uI; uniform float uLamp, uCalm;',
        vertex: `{ float a = atan(position.z, position.x); float n = sin(a * 3.0 + position.y * 0.05 + kTime * ${(3 * -OM).toFixed(2)}) * 2.5; wp.xz += normalize(position.xz) * n; }`,
        fragment: `
          vec3 Q = normalize(vKRay); float dist = length(vKRay); vec3 d = vW - uC; float a = atan(d.z, d.x), y = vW.y - ${Y.toFixed(1)}, rr = length(d.xz);
          float hole = smoothstep(9.0, 34.0, dist + 14.0 * (kn(vW * 0.3 + vec3(0.0, kTime * 3.0, 0.0)) - 0.5)); if (hole < 0.01) discard;
          vec3 o = vec3(d.xz / rr, 0.0); vec3 inN = -o.xzy * vec3(1.0, 0.0, 1.0); inN = vec3(-o.x, 0.0, -o.y); bool inside = dot(inN, -Q) > 0.0; vec3 N = inside ? inN : -inN;
          float w = kTime * ${OM.toFixed(3)}; float ca = cos(a - w), sa = sin(a - w), cb = cos(a - w * 1.5), sb = sin(a - w * 1.5);
          float hel = y - ${(hand * 1).toFixed(1)} * 9.0 * sin(a * 2.0 - w * 2.0);
          float n1 = kn(vec3(ca * 5.0, sa * 5.0, hel * 0.040)), n2 = kn(vec3(cb * 5.0, sb * 5.0, hel * 0.13 + n1 * 2.0)), n3 = kn(vec3(ca * 13.0, sa * 13.0, hel * 0.42 + n2 * 2.5)), n4 = kn(vec3(cb * 46.0, sb * 46.0, hel * 1.5 + n3)) * smoothstep(260.0, 60.0, dist);
          float fil = 1.0 - abs(n2 * 2.0 - 1.0), fine = 1.0 - abs(n3 * 2.0 - 1.0);
          float foam = smoothstep(0.82, 1.08, fil * 0.62 + fine * 0.30 + n4 * 0.22) + 0.5 * smoothstep(0.84, 1.0, fine) * smoothstep(0.35, 0.8, n4) * smoothstep(0.35, 0.7, n1); foam = min(foam, 1.0);
          float thin = smoothstep(0.25, 0.9, n1 * 0.7 + n2 * 0.4);
          vec3 deep = mix(vec3(0.010, 0.060, 0.095), vec3(0.018, 0.16, 0.19), n2), jade = vec3(0.10, 0.62, 0.52);
          vec3 c = mix(deep, jade * 0.42, thin * (0.25 + 0.65 * smoothstep(0.0, ${H.toFixed(1)}, y)));
          float w0 = max(dot(-inN, normalize(vec3(kSunDir.x, 0.0, kSunDir.z))), 0.0); if (inside) c += vec3(0.95, 0.34, 0.09) * pow(w0, 5.0) * (0.05 + 0.7 * thin * thin) * 0.7 * (1.0 - 0.6 * uCalm); else c = mix(c, c * 0.55 + vec3(0.8, 0.34, 0.18) * pow(max(dot(N, kSunDir), 0.0), 1.5) * 0.7, 0.8);
          vec3 gN = normalize(N + vec3(n3 - 0.5, (n2 - 0.5) * 2.4 + (n3 - 0.5) * 1.6, n4 - 0.5) * 0.8); vec3 Rf = reflect(Q, gN); float fr = pow(1.0 - max(dot(gN, -Q), 0.0), 4.0);
          c += mix(vec3(0.20, 0.36, 0.46), kSky(vec3(Rf.x, abs(Rf.y), Rf.z)), 0.4) * (fr * 0.55 + 0.05);
          c = mix(c, vec3(0.34, 0.56, 0.60) * (0.4 + 0.5 * thin) + vec3(0.6, 0.22, 0.07) * pow(w0, 4.0) * 0.35, foam * 0.7);
          for (int i = 0; i < 3; i++) { float k = length(uF[i] - vW); c += vec3(0.45, 0.55, 1.0) * exp(-k / 90.0) * uI[i] * (0.25 + thin) * 0.8; }
          float bm = max(abs(dot(-inN, uBeam)), 0.0); float spot = pow(bm, 90.0) * exp(-pow((vW.y - ${(IY + LAMP * KI).toFixed(1)}) / 34.0, 2.0)); c += vec3(1.5, 1.05, 0.5) * uLamp * (spot * (0.35 + thin + foam) + pow(bm, 8.0) * 0.12 * (thin + 0.2));
          c += vec3(0.65, 0.42, 0.18) * uLamp * 0.10 * (0.4 + thin) * exp(-pow((vW.y - ${(IY + 40).toFixed(1)}) / 90.0, 2.0));
          c *= mix(0.55, 1.0, smoothstep(0.0, 140.0, y)); c = mix(c, vec3(0.30, 0.46, 0.52), 0.5 * exp(-y / 9.0)); if (!inside) c += vec3(1.0, 0.66, 0.28) * uLamp * (0.35 + 0.9 * thin) * exp(-pow((vW.y - ${(IY + 80).toFixed(1)}) / 60.0, 2.0)) * (0.35 + 0.9 * pow(bm, 6.0)) * pow(max(dot(N, -Q), 0.0), 1.5);
          if (inside) c *= 0.72; float al = 1.0 - smoothstep(0.95, 1.2, uCalm * 1.12 + y / ${H.toFixed(1)} + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.4); if (al < 0.01) discard;
          col = vec4(c, al * hole);` });
      const w = sp.mesh(g, m, { p: [C.x, 0, C.z] }); w.frustumCulled = false;
    }
    await ctx.breathe();

    // The still island in the eye.
    const paintM = sky.matte({}, { rim: 0.35, grain: 0.3, grainSize: 2.4, glowVertex: 0.12 }), lampOn: Puff[] = [], K = KI, add = (x: number, y: number, z: number) => V(C.x + x * K, IY + y * K, C.z + z * K);
    { const s = new Shape(), IR = 34, edge = (t: number) => IR * (1 + 0.16 * fbm(Math.cos(t) * 1.6, Math.sin(t) * 1.6, ctx.seed, 3)), hill = (x: number, z: number) => 2.4 * smooth(26, 4, Math.hypot(x, z)) + 0.7 * fbm(x * 0.08, z * 0.08, 5, 3);
      s.add(sheet(56, 12, (a, v, o) => { const t = -a * 6.2832, k = edge(t) * v; o.set(Math.cos(t) * k, hill(Math.cos(t) * k, Math.sin(t) * k) - 1.4 * smooth(0.9, 1, v), Math.sin(t) * k); }), {}, (p) => col('#5f9a4a', '#b6cf62', noise2(p.x * 0.2, p.z * 0.2)).lerp(new Color('#e8d79a'), smooth(IR * 0.86, IR, Math.hypot(p.x, p.z)) * 0.7));
      s.add(sheet(56, 16, (a, v, o) => { const t = a * 6.2832, k = edge(-t) * (1 - v) ** 0.62 * (1 + 0.24 * fbm(Math.cos(t) * 2.4, Math.sin(t) * 2.4, v * 3, 3)); o.set(Math.cos(t) * k, -1.2 - v * 44 * (0.85 + 0.3 * noise2(Math.cos(t) * 2 + 4, Math.sin(t) * 2)), Math.sin(t) * k); }), {}, (p) => { const b = p.y / 4 + noise2(p.x * 0.1, p.z * 0.1) * 2; return col('#5a4a58', '#c98f66', b - Math.floor(b)).multiplyScalar(0.8 + 0.3 * noise3(p.x * 0.4, p.y * 0.4, p.z * 0.4)); });
      await ctx.breathe();
      for (let i = 0; i < 26; i++) { const t = r() * 6.28, k = r.range(5, 24), y = -8 - (24 - k) * 1.2, p = V(Math.cos(t) * k, y, Math.sin(t) * k); s.add(tube([p, p.clone().add(V(r.range(-2, 2), -7, r.range(-2, 2))), p.clone().add(V(r.range(-4, 4), -r.range(12, 24), r.range(-4, 4)))], (q) => 0.45 * (1 - q * 0.9), { seg: 6, ring: 4 }), {}, '#6a4a3a'); }
      await ctx.breathe();
      // plinth of the lighthouse
      s.cyl(9.6, 11, 3.2, { p: [0, 3, 0] }, '#a79a94', 24).cyl(9.9, 9.9, 0.5, { p: [0, 4.7, 0] }, '#d8c9b4', 24);
      // keeper's cottage, chimney, garden wall, washing, table, blossom tree, jetty, sheep
      const cot = (x: number, z: number, ry: number) => { const q = new Quaternion().setFromAxisAngle(V(0, 1, 0), ry), at = (a: number, b: number, c: number) => ({ p: V(a, b, c).applyQuaternion(q).add(V(x, hill(x, z), z)), q }); s.box(9, 5, 6, at(0, 2.4, 0), '#f3e6cc'); s.add(sheet(1, 2, (a, v, o) => o.set((a - 0.5) * 10, v === 0.5 ? 4 : 0, (v - 0.5) * 7.6)), new Matrix4().compose(at(0, 4.7, 0).p, q, V(1, 1, 1)), '#a8433a'); s.add(sheet(1, 2, (a, v, o) => o.set((0.5 - a) * 10, v === 0.5 ? 3.9 : -0.1, (v - 0.5) * 7.6)), new Matrix4().compose(at(0, 4.7, 0).p, q, V(1, 1, 1)), '#7a2f30'); for (const e of [-1, 1]) s.cyl(0.02, 2.9, 3.6, { ...at(e * 4.45, 6.2, 0), s: [0.12, 1, 1] }, '#f3e6cc', 4); s.box(1.2, 4, 1.2, at(2.6, 8, 0), '#c0685a');
        const hot = () => new Color(3, 1.7, 0.7); for (const e of [-2.6, 2.6]) for (const k of [-1, 1]) { s.box(1.7, 1.8, 0.1, at(e, 2.7, k * 3.02), hot); s.box(2, 0.2, 0.3, at(e, 1.6, k * 3.05), '#5b7f86'); lampOn.push({ p: at(e, 2.7, k * 3.4).p.multiplyScalar(K).add(base), size: 5, a: 0.7, color: '#ffb35c' }); } s.box(1.5, 3, 0.14, at(0, 1.5, 3.03), '#3f7f86').box(1.5, 3, 0.14, at(0, 1.5, -3.03), '#3f7f86'); };
      cot(20, 9, 0.5);
      const tx = -19, tz = 9, ty = hill(tx, tz); s.add(tube([V(tx, ty - 0.5, tz), V(tx + 1, ty + 3.6, tz), V(tx - 0.6, ty + 7.5, tz + 0.8)], (q) => 0.9 * (1 - q * 0.5), { seg: 8, ring: 6 }), {}, '#5a3a34'); for (let i = 0; i < 13; i++) s.ball(r.range(1.7, 3), { p: [tx + r.range(-4.6, 4), ty + r.range(6.5, 11.5), tz + r.range(-4, 4)] }, (p) => col('#e8709a', '#ffe3e6', smooth(-1.5, 2, p.y - ty - 8.5) * 0.7 + 0.3 * noise3(p.x, p.y, p.z)), 1); for (let i = 0; i < 40; i++) s.box(0.35, 0.05, 0.35, { p: [tx + r.range(-6, 6), ty + 0.1 + r.range(-0.2, 0.2), tz + r.range(-6, 6)] }, '#ffc4d2');
      await ctx.breathe();
      for (const x of [-9, 2]) s.cyl(0.12, 0.12, 4, { p: [x, hill(x, 24) + 1.8, 24] }, '#6a4a36', 5); s.beam(V(-9, 5, 24), V(2, 5, 24), 0.05, '#e8e0d0'); ['#f4efe4', '#5fa3b8', '#f4efe4', '#d8563f', '#f0c24a'].forEach((c, i) => s.box(1.5, 1.9 - (i % 2) * 0.6, 0.06, { p: [-7.6 + i * 1.95, 4 + (i % 2) * 0.3, 24] }, c));
      s.cyl(1.2, 1.2, 0.12, { p: [-5, 2.7, -20] }, '#f4efe4', 12).cyl(0.12, 0.3, 1.1, { p: [-5, 2.1, -20] }, '#6a4a36', 6); for (const e of [-1, 1]) s.box(0.7, 0.12, 0.7, { p: [-5 + e * 2, 2.1, -20] }, '#8a5a3a').box(0.1, 1.2, 0.7, { p: [-5 + e * 2.35, 2.6, -20] }, '#8a5a3a'); s.ball(0.22, { p: [-5, 3, -20] }, '#5fa3b8', 1); s.ball(0.4, { p: [-3, 2.5, -20], s: [1, 0.8, 1.4] }, '#e88a3a', 1).ball(0.24, { p: [-3, 2.9, -20.5] }, '#e88a3a', 1); // the cat has the other chair
      for (let i = 0; i < 6; i++) { const t = 3.4 + i * 0.32, k = r.range(17, 27), x = Math.cos(t) * k, z = Math.sin(t) * k, y = hill(x, z), q = r() * 6; s.ball(0.95, { p: [x, y + 1.1, z], r: [0, q, 0], s: [1.45, 1, 1] }, '#f6f0e4', 1).ball(0.42, { p: [x + Math.cos(q) * 1.4, y + 1.5, z - Math.sin(q) * 1.4] }, '#3a3034', 1); for (const a of [-0.5, 0.5]) for (const b of [-0.3, 0.3]) s.box(0.16, 0.8, 0.16, { p: [x + a, y + 0.3, z + b] }, '#3a3034'); }
      for (let i = 0; i < 6; i++) s.box(3.4, 0.25, 1.7, { p: [0, 0.2, -IR + 2 - i * 2] }, i % 2 ? '#a67a4c' : '#8f6540'); for (const e of [-1, 1]) s.box(0.35, 4, 0.35, { p: [e * 1.7, -0.6, -IR - 8] }, '#6a4a36');
      s.ball(0.4, { p: [1.7, 1.9, -IR - 8] }, () => new Color(3, 1.7, 0.7), 1); lampOn.push({ p: add(1.7, 1.9, -IR - 8), size: 4, a: 0.9, color: '#ffb35c' });
      for (let i = 0; i < 30; i++) { const t = r() * 6.28, k = r.range(14, 30), x = Math.cos(t) * k, z = Math.sin(t) * k; s.cone(0.5, 1.2, { p: [x, hill(x, z) + 0.4, z] }, r.pick(['#4d8a44', '#7fb04e', '#e8b84a', '#d8688a']), 4); }
      await ctx.breathe(); sp.mesh(s.build(), paintM, { p: base, s: K });
    }
    puffs(sp, lampOn, { add: true, halo: true, near: 0.05, drift: 0 });
    await ctx.breathe();

    // The lighthouse, in seven pieces. Each comes out of the wind as the train goes by, turns itself the right way up, and sits down.
    { const orb = (i: number, t: { s: number; time: number }, p: Vector3) => { const a = i * 2.2 + t.time * 0.16 * -hand + ctx.seed, k = 62 + (i % 3) * 11; p.set(C.x + Math.cos(a) * k, IY + 50 + (i % 4) * 24 + 5 * Math.sin(t.time * 0.4 + i), C.z + Math.sin(a) * k); };
      for (let i = 0; i <= NP; i++) {
        const s = new Shape();
        if (i < NP) { const a = rad(i), b = rad(i + 1); s.cyl(b, a, SEG, { p: [0, SEG / 2, 0] }, (p) => (i % 2 ? col('#f6ead6', '#e2cdb0', noise3(p.x, p.y * 2, p.z)) : col('#c8372f', '#a02a2c', noise3(p.x, p.y * 2, p.z))), 28).cyl(a * 0.82, a * 0.82, 0.3, { p: [0, 0.1, 0] }, '#6a4a40', 20); s.torus(b + 0.08, 0.28, { p: [0, SEG, 0], r: [Math.PI / 2, 0, 0] }, '#d8c9b4', 28);
          for (let k = 0; k < 4; k++) { const q = k * 1.571 + i * 0.6, e = (a + b) / 2 + 0.05; s.box(1.5, 2.5, 0.5, { p: [Math.cos(q) * e, SEG * 0.5, Math.sin(q) * e], r: [0, -q + Math.PI / 2, 0] }, '#4a3a3e'); s.box(1, 1.9, 0.6, { p: [Math.cos(q) * e, SEG * 0.5, Math.sin(q) * e], r: [0, -q + Math.PI / 2, 0] }, () => new Color(2.6, 1.4, 0.55)); }
          for (let k = 0; k < 7; k++) { const q = k * 0.8; s.box(a * 0.7, 0.3, 1.2, { p: [Math.cos(q) * a * 0.42, -0.5 - k * 0.32, Math.sin(q) * a * 0.42], r: [0, -q, 0] }, '#8a5f4a'); } // its broken stairs
        } else { const a = rad(NP); s.cyl(a + 2, a + 0.5, 1, { p: [0, 0.5, 0] }, '#3a4a50', 28); s.torus(a + 1.8, 0.12, { p: [0, 2.3, 0], r: [Math.PI / 2, 0, 0] }, '#d8b06a', 32); for (let k = 0; k < 16; k++) s.cyl(0.07, 0.07, 1.6, { p: [Math.cos(k * 0.3927) * (a + 1.8), 1.6, Math.sin(k * 0.3927) * (a + 1.8)] }, '#d8b06a', 4); for (let k = 0; k < 10; k++) s.box(0.28, 7, 0.28, { p: [Math.cos(k * 0.6283) * 3.3, 4.3, Math.sin(k * 0.6283) * 3.3] }, '#3a4a50'); s.lathe([[1.1, 2.2], [1.9, 3.2], [2.1, 4.7], [1.9, 6.2], [1.1, 7.2]], {}, (p) => (Math.floor(p.y * 2) % 2 ? '#ffe9b4' : '#c9a565'), 14).lathe([[4.1, 7.6], [3.7, 8.6], [2.4, 10.4], [0.7, 11.6], [0.5, 12.4], [0.01, 14.4]], {}, '#a8322e', 20).ball(0.7, { p: [0, 12.6, 0] }, '#e8c06a', 1); }
        const m = sp.mesh(s.build(), paintM, { s: K }), dock = sIn + span * (0.13 + i * 0.085), home = add(0, 5 + i * SEG, 0), p = V(), q0 = new Quaternion(), q1 = new Quaternion(), ax = V(r.range(-1, 1), r.range(-0.4, 0.4), r.range(-1, 1)).normalize(); m.frustumCulled = false;
        sp.onTick((_, t) => { orb(i, t, p); const a = smooth(dock - 330, dock - 60, t.s), b = smooth(dock - 90, dock, t.s); p.lerp(home.clone().add(V(0, 16, 0)), a); p.y -= 16 * b * smooth(dock - 90, dock - 40, t.s); if (b >= 1) p.copy(home); q0.setFromAxisAngle(ax, t.time * 0.25 + i); m.quaternion.slerpQuaternions(q0, q1, smooth(dock - 260, dock - 80, t.s)); m.position.copy(p); m.visible = t.s > sIn - 60; });
      }
      // the light
      const bg = sheet(24, 6, (a, v, o) => { const t = a * 6.2832, k = 1.2 + v * 19; o.set(Math.cos(t) * k, Math.sin(t) * k, -4 - v * 210); }), bm = sky.shader({ transparent: true, depthWrite: false, side: 2, blending: 2, fog: 'none', uniforms: { uLamp: lamp }, head: 'uniform float uLamp; varying float vZ; varying vec3 vN;', vertex: 'vZ = -position.z / 214.0; vN = normalize(mat3(modelMatrix) * vec3(position.xy, 0.0));', fragment: 'float e = abs(dot(normalize(vN), normalize(vKRay))); float n = 0.7 + 0.5 * kn(vW * 0.08 + vec3(0.0, kTime * 0.7, 0.0)); col = vec4(vec3(1.0, 0.78, 0.42) * 0.75 * uLamp * n * pow(e, 1.6), pow(1.0 - vZ, 1.3));' });
      const bs = [0, 1].map((k) => { const m = new Mesh(bg, bm); m.position.copy(add(0, LAMP, 0)); m.rotation.y = k * Math.PI; m.renderOrder = 12; m.frustumCulled = false; return sp.add(m); });
      const hl = puffs(sp, [{ p: add(0, LAMP, 0), size: 52, a: 1, color: '#ffc874' }, { p: add(0, LAMP, 0), size: 15, a: 1, color: '#fff0c8' }], { add: true, halo: true, near: 0.02, drift: 0 });
      sp.onTick((_, t) => { const a = t.time * 0.55 * -hand + 0.6; lamp.value = smooth(lit, lit + 40, t.s) * (0.92 + 0.08 * Math.sin(t.time * 9)); calm.value = smooth(sOut + 30, sOut + 330, t.s); bs.forEach((m, k) => { m.rotation.y = a + k * Math.PI; m.visible = lamp.value > 0.01; }); hl.visible = lamp.value > 0.01; beam.value.set(-Math.sin(a), 0, -Math.cos(a)); });
    }
    await ctx.breathe();

    const things: BufferGeometry[] = []; let galleon!: BufferGeometry, trawler!: BufferGeometry;
    // Everything the storm took, sailing round and round on the wall as if the wall were the sea.
    const swirl = (g: ReturnType<Shape['build']>, list: { a: number; y: number; w?: number; s: number; k?: number; tilt?: number; bob?: number }[]) => {
      const m = new InstancedMesh(g, paintM, list.length), q = new Quaternion(), M4 = new Matrix4(), p = V(), up = V(), f = V(), rt = V(); m.frustumCulled = false; sp.add(m, [sIn, sOut], 30);
      sp.onTick((_, t) => { if (!m.visible) return; list.forEach((o, i) => { const a = o.a + (t.s / 46) * (o.w ?? 0.3) * -hand, c = Math.cos(a), s = Math.sin(a), y = o.y + 2.5 * Math.sin(t.time * 0.6 + i * 2), k = (o.k ?? wallR(y) - 5) + Math.sin(t.time * 0.9 + i) * 1.2; p.set(C.x + c * k, y, C.z + s * k); up.set(-c, o.tilt ?? 0.45, -s).normalize(); f.set(-s, 0, c).multiplyScalar(-hand); f.y = 0.16 * Math.sin(t.time * 0.8 + i * 1.7) * (o.bob ?? 1); rt.crossVectors(f, up).normalize(); f.crossVectors(up, rt); M4.makeBasis(rt, up, f.clone().negate()); q.setFromRotationMatrix(M4); m.setMatrixAt(i, M4.compose(p, q, rt.setScalar(o.s * smooth(11, 24, tr.dist(p))))); }); m.instanceMatrix.needsUpdate = true; });
      return m;
    };
    // angle and height of the train in the wall's frame, so that company is always at the window
    const T0 = (s: number) => s / 46;
    const byWin = (s: number, ahead: number, dy: number, w = 0.31) => { const p = tr.at(s).p; return { a: Math.atan2(p.z - C.z, p.x - C.x) - hand * ahead - T0(s) * w * -hand, y: Math.max(Y + 30, p.y + dy), w }; };
    const hull = (s: Shape, len: number, w: number, h: number, c: string, c2: string) => s.add(sheet(10, 14, (a, v, o) => { const t = (a - 0.5) * Math.PI, z = v * 2 - 1, k = Math.sqrt(Math.max(0, 1 - Math.abs(z) ** 2.6)); o.set(Math.sin(t) * w * k, -Math.cos(t) * h * (0.35 + 0.65 * k) + h * 0.55 * z * z, z * len); }), {}, (p) => (p.y > -h * 0.2 ? c2 : c)).add(sheet(6, 14, (a, v, o) => { const z = v * 2 - 1, k = Math.sqrt(Math.max(0, 1 - Math.abs(z) ** 2.6)); o.set((a - 0.5) * 2 * w * k * 0.97, h * 0.55 * z * z - 0.35, z * len); }), {}, '#b98a5a');
    { const s = new Shape(); hull(s, 15, 4.2, 5, '#5a3430', '#d8a04a'); hull(s, 14.4, 3.9, 4.2, '#5a3430', '#7a4436'); const sail = (z: number, y: number, w: number, h: number) => s.add(sheet(6, 5, (a, v, o) => o.set((a - 0.5) * w * (1 - v * 0.2), y + v * h, z - 2.2 * Math.sin(a * Math.PI) * Math.sin(v * 2.6 + 0.3))), {}, (p) => col('#fbeed2', '#e08a5a', smooth(y, y + h, p.y) * 0.4 + 0.25 * noise2(p.x, p.y))).add(sheet(6, 5, (a, v, o) => o.set((0.5 - a) * w * (1 - v * 0.2), y + v * h, z + 0.1 - 2.2 * Math.sin(a * Math.PI) * Math.sin(v * 2.6 + 0.3))), {}, '#d8b890');
      for (const [z, h] of [[-8, 15], [0, 18], [8, 13]]) { s.cyl(0.18, 0.4, h, { p: [0, h / 2, z] }, '#5a3a2c', 6); sail(z, h * 0.22, 9.5 - Math.abs(z) * 0.15, h * 0.34); sail(z, h * 0.6, 7.4, h * 0.28); } s.beam(V(0, 2.4, -14), V(0, 6, -21), 0.35, '#5a3a2c'); s.box(6.4, 3, 5, { p: [0, 2, 12] }, '#a8552f').ball(0.5, { p: [0, 5, 14.5] }, () => new Color(3, 1.7, 0.6), 1).box(4.8, 1, 0.2, { p: [0, 2.2, 14.6] }, () => new Color(2.4, 1.3, 0.5));
      galleon = s.build(); swirl(galleon, [{ ...byWin(sIn + span * 0.2, 0.2, -2), s: 0.9 }, { ...byWin(sIn + span * 0.47, 0.2, 2), s: 0.92 }, { ...byWin(sIn + span * 0.78, 0.2, 5), s: 0.85 }, { ...byWin(sIn + span * 0.4, 3, 30), s: 1.1 }]); }
    await ctx.breathe();
    { const s = new Shape(); hull(s, 11, 3.6, 4, '#a83a30', '#2f6a78'); s.box(4, 4, 5, { p: [0, 2.4, 3] }, '#f3e6cc').box(4.3, 1.1, 4, { p: [0, 3.2, 2.7] }, () => new Color(2.6, 1.5, 0.6)).box(5, 0.4, 6, { p: [0, 4.7, 3] }, '#2f6a78').cyl(0.8, 0.9, 4, { p: [0, 6, 5] }, '#e0a03a', 10).cyl(0.85, 0.85, 0.9, { p: [0, 7.4, 5] }, '#2a2a30', 10).cyl(0.14, 0.2, 9, { p: [0, 4, -5] }, '#4a3a34', 5).beam(V(0, 7, -5), V(0, 5, 1), 0.12, '#4a3a34').box(1.4, 0.9, 1.4, { p: [1, 0.8, -3] }, '#c8a04a').box(1.4, 0.9, 1.4, { p: [-0.9, 0.8, -2] }, '#7a9a5a');
      trawler = s.build(); swirl(trawler, [{ ...byWin(sIn + span * 0.33, 0.18, 3), s: 0.95 }, { ...byWin(sIn + span * 0.62, 0.2, 4), s: 0.95 }, { ...byWin(sIn + span * 0.1, 0.3, 5), s: 1 }, { ...byWin(sIn + span * 0.6, 2.6, 40), s: 1.1 }]); }
    { // small thefts: buoys, barrels, a wardrobe, bathtubs, a street lamp still lit, a piano
      const kit: Shape[] = [new Shape().cone(1.6, 3.6, { p: [0, 1.8, 0] }, '#e0503a', 10).cyl(1.7, 1.2, 1.2, {}, '#f3e6cc', 10).ball(0.5, { p: [0, 4, 0] }, () => new Color(3, 1.2, 0.5), 1), new Shape().box(2.6, 5, 1.6, {}, '#8a5638').box(1.1, 4.2, 0.1, { p: [-0.6, 0, 0.82] }, '#b87a4c').box(1.1, 4.2, 0.1, { p: [0.9, 0, 1.2], r: [0, 0.7, 0] }, '#b87a4c').box(0.6, 2.4, 0.4, { p: [0.4, 0, 1.6] }, '#5fa3b8'), new Shape().box(4.6, 1, 3.2, { p: [0, 0.4, 0] }, '#1c1c28').box(4.4, 0.2, 0.9, { p: [0, 0.6, 1.9] }, '#fbf6ea').box(4.6, 0.14, 3.2, { p: [-0.6, 2, -0.6], r: [0.7, 0, 0] }, '#2a2a3a').cyl(0.2, 0.2, 2, { p: [-1.8, -1, 1] }, '#1c1c28', 5).cyl(0.2, 0.2, 2, { p: [1.8, -1, 1] }, '#1c1c28', 5).cyl(0.2, 0.2, 2, { p: [0, -1, -1.2] }, '#1c1c28', 5)];
      kit.forEach((k, j) => swirl((things[j] = k.build()), Array.from({ length: j === 2 ? 1 : low ? 4 : 7 }, (_, i) => ({ ...byWin(sIn + span * (j === 2 ? 0.5 : 0.1 + ((i * 0.37 + j * 0.2) % 0.8)), r.range(0, 0.6), r.range(-14, 14), r.range(0.26, 0.36)), k: r.range(136, 146), s: r.range(0.9, 1.5), tilt: r.range(-0.5, 1.4), bob: 3 })))); }
    // Set down again: the ships sail home over a quiet sea with their lamps lit.
    if (out !== 'deep') { const from = sOut + 110, to = out === 'under' ? L - 420 : L - 120, g: Puff[] = [], bob: { m: Mesh; p: Vector3; q: number; s0: number; f: Vector3 }[] = [];
      for (let s = from, i = 0; s < to; s += 105, i++) { const k = i % 4 === 3 ? -hand : hand, d = r.range(48, 95) + tr.at(s).p.y * 0 + Math.max(0, tr.at(s).p.y - Y - 20) * 0.35, f = tr.at(s), p = tr.offFlat(s, k * d, 0); if (Math.hypot(p.x - C.x, p.z - C.z) < R0 + 40 || tr.dist(p.setY(Y + 6)) < 34) continue; p.y = Y + 1.2; const m = sp.mesh(i % 2 ? trawler : galleon, paintM, { s: 1.15 }, s, 420); bob.push({ m, p, q: Math.atan2(-f.fwd.x, -f.fwd.z) + r.range(-0.4, 0.4), s0: s, f: V(f.fwd.x, 0, f.fwd.z) }); g.push({ p: p.clone().add(V(0, 7, 0)), size: 13, a: 0.9, color: '#ffb35c' }, { p: p.clone().add(V(0, -2, 0)), size: 9, a: 0.5, color: '#ff9a4a', stretch: 1.6 }); }
      if (g.length) puffs(sp, g, { add: true, halo: true, near: 0.05, drift: 0, s: [from, to], reach: 200 });
      sp.onTick((_, t) => bob.forEach((b, i) => { if (!b.m.visible) return; b.m.position.copy(b.p).addScaledVector(b.f, (t.s - b.s0) * 0.03); b.m.position.y += 0.5 * Math.sin(t.time * 0.8 + i); b.m.rotation.set(0.05 * Math.sin(t.time * 0.7 + i), b.q, 0.07 * Math.sin(t.time * 0.9 + i * 2)); })); }
    // The gulls the storm scattered fall in beside the outer windows, each with the last light under its wings.
    { const g = new Shape().add(sheet(8, 2, (a, v, o) => { const x = (a - 0.5) * 2; o.set(x * 2.4, 0.1 * Math.abs(x), (v - 0.5) * (0.85 - Math.abs(x) * 0.6) + 0.5 * x * x); }), {}, (p) => col('#fff6ea', '#39406a', smooth(1.7, 2.3, Math.abs(p.x)))).add(tube([V(0, 0, -1), V(0, 0.05, -0.3), V(0, 0, 0.9)], (t) => 0.05 + 0.24 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)), { seg: 8, ring: 6 }), {}, '#fff6ea').cone(0.06, 0.4, { p: [0, 0, -1.15], r: [-Math.PI / 2, 0, 0] }, '#ff9a3a', 4).build(), to = out === 'deep' ? dive : L;
      flock(sp, { geo: g, count: low ? 26 : 46, spread: [15, 7, 46], flap: 0.5, beat: 5, size: [0.8, 1.35], seed: ctx.seed, glow: 0.28, s: [sOut + 50, to - 90], at: (t, p, l) => { const f = tr.at(clamp(t.s - 24 + 14 * Math.sin(t.time * 0.17), 0, L)), a = smooth(sOut + 50, sOut + 210, t.s), z = smooth(to - 260, to - 90, t.s); p.copy(f.p).addScaledVector(V(-f.fwd.z, 0, f.fwd.x).normalize(), hand * (34 + 90 * (1 - a) + 160 * z)); p.y = Math.max(Y + 12, p.y + 3 + 40 * (1 - a) + 40 * z); l.copy(p).add(f.fwd); } }); }
    // Rivers of fish in the wall.
    { const s = new Shape(); s.add(sheet(6, 6, (a, v, o) => { const t = a * 6.2832, w = Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.05)) ** 0.8; o.set(Math.cos(t) * 0.45 * w, Math.sin(t) * 0.95 * w, (v - 0.5) * 4.6); }), {}, (p) => col('#f6fbf4', '#3f8f9a', smooth(-0.5, 0.6, p.y))).add(sheet(1, 1, (a, v, o) => o.set(0, (a - 0.5) * (0.4 + v * 2.2), 1.9 + v * 1.3 + Math.abs(a - 0.5) * 0.6)), {}, '#ff9a5a').add(sheet(1, 1, (a, v, o) => o.set(0, 0.8 + v * 0.8 * (1 - a), -0.8 + a * 1.8)), {}, '#ff9a5a');
      const N = low ? 220 : 480, shoalS = { value: 0 }, near0 = V(), g = s.build(), A = new Float32Array(N * 4), im = new InstancedMesh(g, sky.matte({ side: 2 }, { rim: 0.5, glowVertex: 0.1, uniforms: { uS: shoalS, uT: { value: near0 } }, head: 'attribute vec4 aO; uniform float uS; uniform vec3 uT;', vertex: `{ float t = kTime * 5.0 * aO.w + aO.x * 40.0; vec3 q = transformed * (0.6 + 0.7 * fract(aO.x * 7.7)); q.x += sin(t + q.z * 0.9) * 0.28 * (q.z + 2.4) * 0.5; float a = aO.x + uS * ${(0.32 * -hand).toFixed(3)}; float y = aO.y + 5.0 * sin(a * 3.0 + aO.w * 9.0) + sin(t * 0.2) * 1.5; float k = aO.z; vec3 c = vec3(cos(a), 0.0, sin(a)); vec3 f = vec3(-c.z, 0.0, c.x) * ${(-hand).toFixed(1)}; transformed = c * k + vec3(0.0, y, 0.0); float ds = distance((modelMatrix * vec4(transformed, 1.0)).xz, uT.xz); q *= smoothstep(9.0, 20.0, ds); transformed += c * q.x + f * -q.z + vec3(0.0, q.y, 0.0); }` }), N), I4 = new Matrix4();
      for (let i = 0; i < N; i++) { const b = byWin(sIn + span * (0.12 + 0.76 * ((i % 7) / 6)), r.range(-0.1, 0.45), 0, 0.32); A.set([b.a + r.range(-0.05, 0.05), b.y + r.range(-9, 11) + (i % 3) * 3, r.range(132, 150), r.range(0.95, 1.05)], i * 4); im.setMatrixAt(i, I4); }
      g.setAttribute('aO', new InstancedBufferAttribute(A, 4)); im.position.set(C.x, 0, C.z); im.frustumCulled = false; sp.add(im, [sIn, sOut], 20); sp.onTick((_, t) => { shoalS.value = t.s / 46; near0.copy(tr.at(t.s - 35).p); }); }
    await ctx.breathe();
    // The keeper rows home. Look for the lantern in the bow.
    { const s = new Shape(); hull(s, 3.6, 1.3, 1.3, '#3f7f86', '#f3e6cc'); s.cyl(0.35, 0.6, 1.5, { p: [0, 0.9, 0.4] }, '#e8b83a', 8).ball(0.36, { p: [0, 1.95, 0.4] }, '#e8b894', 1).cone(0.62, 0.7, { p: [0, 2.35, 0.4] }, '#e8b83a', 10).beam(V(0.4, 1, 0.2), V(3.6, -0.3, -0.6), 0.12, '#b98a5a').beam(V(-0.4, 1, 0.2), V(-3.6, -0.3, -0.6), 0.12, '#b98a5a').cyl(0.05, 0.05, 2, { p: [0, 1, -3] }, '#5a3a2c', 4).ball(0.4, { p: [0, 2.1, -3] }, () => new Color(3.4, 1.9, 0.7), 1);
      const m = sp.mesh(s.build(), paintM, { s: 1.9 }), a0 = -Math.PI / 2, p = V(), n = V(), at = (t: { s: number }, o: Vector3) => { const k = smooth(sIn + span * 0.1, lit - 60, t.s), d = lerp(100, 62, k), a = a0 + (1 - k) * 5.2 * hand; return o.set(C.x + Math.cos(a) * d, lerp(IY + 62, IY - 1, k), C.z + Math.sin(a) * d); };
      m.frustumCulled = false; const gl = puffs(sp, [{ p: V(0, 3.2, -4.5), size: 7, a: 1, color: '#ffb35c' }], { add: true, halo: true, near: 0.05, drift: 0 }); sp.onTick((_, t) => { at(t, p); at({ s: t.s + 8 }, n); if (n.distanceTo(p) < 0.05) n.copy(p).add(V(-1, 0, 0.4)); m.position.copy(p); m.position.y += 0.4 * Math.sin(t.time * 1.4); m.lookAt(p.clone().multiplyScalar(2).sub(n)); (gl as Mesh).geometry.getAttribute('aP').setXYZ(0, p.x, p.y + 3, p.z); (gl as Mesh).geometry.getAttribute('aP').needsUpdate = true; m.visible = gl.visible = t.s > sIn; }); }

    // Forks of lightning in the canyon, each struck as the train comes past.
    { const fork = (seed: number) => { const q = rng(seed), s = new Shape(), arm = (a: Vector3, d: Vector3, n: number, w: number) => { let p = a.clone(); for (let i = 0; i < n; i++) { const e = p.clone().add(d.clone().add(V(q.range(-0.55, 0.55), q.range(-0.3, 0.3), q.range(-0.55, 0.55))).multiplyScalar(17)); s.beam(p, e, w * (1 - (i / n) * 0.6), '#ffffff'); if (w > 0.6 && q() < 0.45) arm(e, d.clone().add(V(q.range(-0.9, 0.9), 0.25, q.range(-0.9, 0.9))).normalize(), 5, w * 0.45); p = e; } }; arm(V(), V(0, -1, 0), 17, 1.15); return s.build(); };
      const m = sky.shader({ vertex: '', fragment: 'col = vec4(2.6, 2.3, 4.2, 1.0);', fog: 'none' }), when = [c0 - 190, c0 - 20, c0 + 130, c0 + 240].filter((s) => s > 180 && s < sIn - 50);
      const bolts = when.map((s, i) => { const k = i % 2 ? hand : -hand, p = tr.offFlat(s, k * 84, 0); p.y = tr.at(s).p.y + 120; const o = sp.mesh(fork(ctx.seed + i), m, { p }); o.visible = false; return { o, s: s - 45, p: p.clone().add(V(0, -90, 0)) }; });
      const cur = [0, 0, 0], tmp = V(0.3, 0.3, 0.3); let cd = 0;
      sp.onTick((dt, t) => { const time = t.time; let hit = -1; bolts.forEach((b, i) => { const d = (t.s - b.s) / 26; b.o.visible = d > 0 && d < 1 && (Math.sin(d * 34) > -0.35 || d < 0.2); if (d > 0 && d < 1.2) hit = i; });
        for (let i = 0; i < 3; i++) { const k = noise2(time * (2.1 + i * 0.4), i * 9.1), beat = 0.38 + 6 * Math.max(0, k - 0.56) * (0.7 + 0.6 * Math.sin(time * 31 + i)); if (canyon.length && (cd <= 0 || F[i].y === 0) && beat < 0.55) { let best = 0, bd = 1e9; for (let q = 0; q < 14; q++) { const j = Math.floor(noise3(time * 7 + q, i * 3, q * 1.7) * 9973) % canyon.length, d = Math.abs(canyon[j].at - (t.s + 60 + i * 50)); if (d < bd) { bd = d; best = j; } } if (cur[i] !== best) { cur[i] = best; F[i].copy(canyon[best].p); F[i].lerp(t.pos, 0.12); } } tmp.setComponent(i, beat); }
        if (cd <= 0) cd = 1.3; cd -= dt; if (hit >= 0) { F[0].copy(bolts[hit].p); tmp.x = bolts[hit].o.visible ? 2.6 : 0.9; } uI.value.copy(tmp).multiplyScalar(1 - calm.value * 0.85); }); }

    // Torn water where the train goes through the wall, the boiling foot, and rags of scud in the canyon.
    { const list: Puff[] = []; for (const s0 of [sIn, sOut]) for (let i = 0; i < 26; i++) list.push({ p: tr.off(s0 + r.range(-55, 45), r.sign() * r.range(7, 26), r.range(-8, 16)), size: r.range(7, 15), a: 0.5, color: '#a8ccd0' });
      const nf = low ? 16 : 28; for (let i = 0; i < nf; i++) { const a = (i / nf) * 6.2832, d = R0 + r.range(34, 74), p = V(C.x + Math.cos(a) * d, Y + r.range(8, 24), C.z + Math.sin(a) * d); if (tr.dist(p) > 40) list.push({ p, size: r.range(24, 44), a: 0.5, color: '#9ab8c4' }); }
      puffs(sp, list, { shade: '#4a6a80' }); 
      const scud: Puff[] = []; for (let s = 110; s < sIn; s += 22) scud.push({ p: tr.off(s, r.sign() * r.range(20, 42), r.range(-16, 14)), size: r.range(14, 28), a: 0.36, stretch: 1.7, color: '#8a84b0' }); puffs(sp, scud, { shade: '#2c2c50', s: [0, sIn], reach: 200 }); }

    if (out === 'deep' && surf) { // what the storm dropped comes down quietly, lamps still burning
      const g: Puff[] = [], fall = (geo: BufferGeometry, s0: number, x: number, y: number, z: number, big: boolean) => { const p = tr.offFlat(s0, x, y), m = sp.mesh(geo, paintM, { s: z }, [dive, L], 60), q = r.range(0, 6); p.y = Math.min(p.y, Y - 16); if (big) g.push({ p: p.clone().add(V(0, 5, 0)), size: 20, a: 0.9, color: '#ffb35c' }); sp.onTick((_, t) => { m.position.copy(p); m.position.y -= (t.s - s0) * 0.03; m.rotation.set(0.16 * Math.sin(t.time * 0.4 + q) - (big ? 0.12 : 0.5), q + t.time * (big ? 0.02 : 0.12), 0.2 * Math.sin(t.time * 0.3 + q * 2)); }); };
      fall(galleon, dive + 250, hand * 48, 6, 1.5, true); fall(trawler, dive + 330, -hand * 44, 4, 1.5, true); fall(things[2], dive + 230, -hand * 17, 5, 1.6, false); fall(things[1], dive + 390, hand * 19, 6, 1.3, false); fall(things[0], dive + 440, -hand * 20, 3, 1.5, false); fall(galleon, dive + 520, -hand * 80, -6, 1.6, true);
      puffs(sp, g, { add: true, halo: true, near: 0.05, drift: 0, s: [dive, L], reach: 60 });
      const fish = new Shape().add(sheet(4, 3, (a, v, q) => { const t = a * 6.2832, w = Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.03)) ** 0.8; q.set(Math.cos(t) * 0.14 * w, Math.sin(t) * 0.34 * w, v * 2 - 1); })).add(sheet(1, 1, (a, v, q) => q.set(0, (a - 0.5) * (0.2 + v * 0.95), 0.85 + v * 0.5 + Math.abs(a - 0.5) * 0.3))).build();
      shoals(sp, { geo: fish, a: '#e8fbf4', b: '#2d8f98', s: [dive, L], speed: 10, glow: 0.12, schools: Array.from({ length: 6 }, (_, i) => ({ p: tr.offFlat(dive + 170 + i * 75, (i % 2 ? 1 : -1) * 34, i % 3 * 5), r: 15, h: 9, n: low ? 70 : 150, dir: i % 2 ? 1 : -1, size: 1.3 })) });
      shafts(sp, surf, Array.from({ length: 16 }, (_, i) => ({ p: tr.offFlat(dive + 90 + i * 32, (i % 2 ? 1 : -1) * r.range(26, 70), 0).setY(Y - 1), len: r.range(60, 110), wide: r.range(3, 8), a: r.range(0.3, 0.7) })), { dir: [0.25, -1, 0.15], color: '#7fe8dc', s: [dive, L], opacity: (x) => 0.5 * bump(u(dive + 20), u(dive + 120), 0.93, 0.985, x) });
    }
    if (out === 'under') { // a sea cave in a black headland
      const m0 = L - 300, f = tr.at(m0), rock = sky.matte({ side: 2 }, { rim: 0.2, grain: 0.7, grainSize: 6, grainY: 0.4 }), rc = (p: Vector3) => col('#3a3444', '#8a7080', noise3(p.x * 0.05, p.y * 0.12, p.z * 0.05)).multiplyScalar(0.8 + 0.3 * noise3(p.x * 0.3, p.y * 0.3, p.z * 0.3));
      sp.mesh(paintG(sheet(64, 30, (a, v, o) => { const t = a * 6.2832, k = 8.5 + v ** 1.7 * 330, x = Math.cos(t) * k, y = 3 + Math.sin(t) * k * (0.72 - 0.25 * v), n = fbm(x * 0.02, y * 0.03, 3, 4); o.set(x, y, 14 - v * 150 * (0.4 + 0.6 * v) * 0.0 + n * 42 * smooth(0, 0.25, v) - 12 * v + 95 * smooth(0.45, 1, v) * -1); }), rc), rock, { p: f.p, q: f.quat });
      const pts: Vector3[] = []; for (let s = m0 - 12; s <= L; s += 8) pts.push(tr.off(s, 0, 3)); sp.mesh(paintG(tube(pts, (t, a) => 9.5 + 3.4 * fbm(Math.cos(a) * 1.5, Math.sin(a) * 1.5, t * 26, 3), { seg: 90, ring: 16, inside: true }), rc), rock);
      const gl: Puff[] = []; for (let i = 0; i < 80; i++) { const s = r.range(m0 + 20, L - 100), a = r() * 6.28; gl.push({ p: tr.off(s, Math.cos(a) * 8.2, 3 + Math.sin(a) * 8.2), size: r.range(0.8, 2), a: 0.9, color: r.pick(['#4fe8d0', '#5fa8ff', '#9affc8']) }); } puffs(sp, gl, { add: true, halo: true, near: 0.05, drift: 0, s: L, reach: 500 });
    }
    motes(sp, { count: low ? 400 : 900, size: 0.05, color: '#bfe4ea', color2: '#7fb0c8', box: 46, drift: [6 * -hand, -9, 4], wobble: 1.2, opacity: (x) => 0.75 * bump(u(150), u(300), u(sOut), u(sOut + 90), x) * (1 - 0.6 * bump(u(sIn), u(sIn + 80), u(sOut - 80), u(sOut), x)) });
    Score.for(sp, { root: 45, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 4, 0, 2, 5, 4], tempo: 88, tune: [[7, 2], [6, 1], [4, 3], [2, 2], [3, 1], [4, 3], [null, 2], [4, 1], [6, 1], [7, 2], [9, 4]],
      keys: [{ u: 0, wind: 0.4, pad: 0.3, bright: 0.3 }, { u: u(200), wind: 0.8, rumble: 0.8, drum: 0.6, bass: 0.8, pad: 0.5, hiss: 0.5, bright: 0.5 }, { u: u(sIn - 40), wind: 1, rumble: 1, drum: 0.9, bass: 0.9, hiss: 0.9, bright: 0.7 }, { u: u(sIn + 60), water: 0.5, pad: 0.8, bell: 0.6, wind: 0.2, bright: 0.6 }, { u: u(sIn + span * 0.4), pad: 0.8, bell: 0.7, lead: 0.7, pluck: 0.4, water: 0.4, bass: 0.4, bright: 0.7 }, { u: u(lit + 30), pad: 0.9, choir: 1, lead: 0.9, pluck: 0.7, bass: 0.8, bell: 0.8, bright: 1 }, { u: u(sOut), wind: 0.9, rumble: 0.5, choir: 0.6, bass: 0.6, hiss: 0.7, bright: 0.6 }, { u: u(sOut + 200), choir: 0.6, pad: 0.7, bell: 0.7, lead: 0.4, bright: 0.8 }, { u: 1, pad: 0.4, wind: 0.3, bright: 0.3 }] });
    void along;
    return sp;
  },
};
const DARK = { top: '#0c0a10', horizon: '#0f0c12', bottom: '#080709', glowAmount: 0, disc: 0, mist: 0, stars: 0, clouds: 0, fog: 0.012, hemi: 1.7, hemiSky: '#6fb0b8', hemiGround: '#4a4060', sunLight: 0.2 };
const paintG = (g: ReturnType<typeof sheet>, c: (p: Vector3, n: Vector3) => Color) => new Shape().add(g, {}, c).build();
/** A thunderhead: lumps grown on lumps, so every edge is a round billow and every crease is dark. */
function tower(seed: number, det: number) {
  const q = rng(seed * 31 + 5), B: [number, number, number, number][] = [[0, 0, 0, 0.62]], g = new IcosahedronGeometry(1, det), P = g.getAttribute('position'), v = V();
  const ball = (o: [number, number, number, number], k: number) => { const z = q.range(-0.7, 1), a = q() * 6.283, w = Math.sqrt(1 - z * z); B.push([o[0] + Math.cos(a) * w * o[3] * 0.86, o[1] + z * o[3] * 0.86, o[2] + Math.sin(a) * w * o[3] * 0.86, o[3] * k]); };
  for (let i = 0; i < 11; i++) ball(B[0], q.range(0.5, 0.68)); for (let i = 0; i < 60; i++) ball(B[1 + (i % 11)], q.range(0.3, 0.46));
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let m = 0.4; for (const b of B) { const t = v.x * b[0] + v.y * b[1] + v.z * b[2], c = b[0] * b[0] + b[1] * b[1] + b[2] * b[2] - b[3] * b[3], D = t * t - c; if (D > 0) m = Math.max(m, t + Math.sqrt(D)); } P.setXYZ(i, v.x * m, v.y * m * (v.y < 0 ? 0.75 : 1.08), v.z * m); }
  return warp(g, () => undefined);
}
export default def;
