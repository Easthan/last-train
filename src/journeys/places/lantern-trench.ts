// Lantern Trench: no light but what lives here. The walls wake as the train goes by, and one of the walls is not a wall.
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Quaternion, Sphere, SphereGeometry, Vector3 } from 'three';
import { bump, clamp, col, fbm, lerp, motes, noise2, noise3, PassageDef, Pose, ridge, rng, Score, seam, Shape, sheet, smooth, Space, terrain, Track, tube } from '../kit';
import { AVOID, shoals, trainUniforms } from './parts/deepwater';

const def: PassageDef = {
  id: 'lantern-trench', title: 'Lantern Trench', from: ['deep', 'under'], to: ['deep'], seconds: 64,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 97), hand = r.sign(), low = ctx.quality === 'low', V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
    const tr = new Track().go(130).go(400, { yaw: 58 * hand, pitch: -6, bank: 6 * hand }).go(400, { yaw: -66 * hand, bank: -8 * hand }).go(120, { pitch: 6 });
    const ribs = tr.length + 30; tr.go(420); const mouth = tr.length - 40;
    tr.go(560, { yaw: 78 * hand, bank: 9 * hand }); const body1 = tr.length; tr.go(130).go(130, { yaw: -12 * hand }).go(60);
    const L = tr.length, u = (s: number) => s / L, eyeS = body1 - 130, at = (s: number, x: number, y: number) => tr.offFlat(s, x, y);
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.085, top: '#03101c', horizon: '#010710', bottom: '#010205', glow: '#0a3a5a', glowAmount: 0.1, glowSize: 3, sun: [0.1, 1, 0.1], sunColor: '#3a6a90', sunLight: 0.12, disc: 0, hemi: 0.3, hemiSky: '#3f7fae', hemiGround: '#0b1420', fog: 0.0052, mist: 0, stars: 0 },
        { u: 0.26, horizon: '#02080f' }, { u: 0.34, horizon: '#1a0a06', bottom: '#2a0e05', fog: 0.0058 }, { u: 0.44, horizon: '#0c0508', bottom: '#120503' }, { u: 0.5, horizon: '#010710', bottom: '#010205', fog: 0.0056 },
        { u: 0.9, top: '#041a28', horizon: '#020c16', fog: 0.0062 }, seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 42], [0.1, 36], [u(ribs) - 0.03, 38], [u(mouth), 36], [u(eyeS) - 0.12, 34], [u(eyeS) - 0.02, 25], [u(eyeS) + 0.06, 27], [0.93, 40], [1, 42]],
      rails: [[0, 'none']], gate: { kind: 'water', radius: 9, color: '#07323f' }, weather: [{ u: 0, bubbles: 0.2 }, { u: 0.34, bubbles: 0.35, heat: 0.5 }, { u: 0.5, bubbles: 0.15 }, { u: 1, bubbles: 0.2 }],
    });
    const sky = sp.sky, U = { ...trainUniforms(sp), uEye: { value: 0 }, uMouth: { value: 0 }, uLure: { value: V() } };
    const HEAD = `${AVOID} uniform float uEye, uMouth; uniform vec3 uLure; float trainD(vec3 p){ return min(distance(p, segNear(uA, uB, p)), distance(p, segNear(uB, uE, p))); }`;
    /** Everything down here is lit by the train's windows and by itself. */
    const lit = (extra = '', warm = 1) => `{ vec3 Nw = normalize(normal * mat3(viewMatrix)); vec3 tp = distance(vKW, segNear(uA, uB, vKW)) < distance(vKW, segNear(uB, uE, vKW)) ? segNear(uA, uB, vKW) : segNear(uB, uE, vKW); vec3 tl = tp - vKW; float td = length(tl); float wk = smoothstep(190.0, 60.0, td);
      gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.70, 0.40) * ${(1.5 * warm).toFixed(2)} * exp(-td / 17.0) * (0.25 + 0.75 * max(dot(Nw, tl / td), 0.0)); ${extra} }`;
    // Living sparks and veins on rock. They come on in rings that run out from the train.
    const LIVE = /* glsl */ `
      float big = kn(vKW * 0.013 + 3.0), ringT = 0.45 + 0.75 * pow(0.5 + 0.5 * sin(td * 0.075 - kTime * 2.2), 4.0);
      vec3 tone = mix(vec3(0.02, 0.75, 0.95), vec3(0.45, 0.22, 1.0), smoothstep(0.45, 0.7, big)); tone = mix(tone, vec3(0.1, 1.0, 0.45), smoothstep(0.38, 0.2, big));
      float s = 0.0; for (int i = 0; i < 2; i++) { vec3 g = vKW / (i == 0 ? 4.2 : 1.7), id = floor(g); float h = kh(id + float(i) * 17.0); vec3 o = vec3(h, fract(h * 13.7), fract(h * 71.3)) * 0.5 + 0.25; s += smoothstep(i == 0 ? 0.20 : 0.26, 0.02, length(fract(g) - o)) * step(0.45, h) * (i == 0 ? 1.6 : 0.8); }
      float patch0 = smoothstep(0.38, 0.62, kn(vKW * 0.045)); float wv = kn(vKW * 0.21) * 0.22 + kn(vKW * 0.6) * 0.07; float v1 = kn(vKW * vec3(0.05, 0.03, 0.05) + wv) , v2 = kn(vKW * vec3(0.15, 0.10, 0.15) + wv * 2.0 + 5.0); float msk = smoothstep(0.42, 0.62, kn(vKW * 0.022 + 9.0)); float vein = (smoothstep(0.035, 0.0, abs(v1 - 0.5)) * 0.8 + smoothstep(0.045, 0.0, abs(v2 - 0.5)) * 0.5 * smoothstep(0.16, 0.0, abs(v1 - 0.5))) * msk * (0.35 + 0.65 * kn(vKW * 0.3)); float sh = 0.25 + 0.75 * max(0.0, dot(Nw, normalize(tl + vec3(0.0, 40.0, 0.0)))); gl_FragColor.rgb += vColor.rgb * mix(tone, vec3(0.4, 0.8, 1.0), 0.45) * sh * wk * ringT * (0.55 + 0.7 * patch0);
      gl_FragColor.rgb += tone * (s * (0.15 + patch0) * 2.2 + vein * 0.75) * wk * ringT;`;

    // The trench. Its right and left walls swap closeness; past the ribs, one side is left empty for what lies there.
    const vent0 = 520, vent1 = 950, floorOf = (s: number) => 24 + 12 * bump(vent0, vent0 + 100, vent1 - 60, vent1 + 60, s);
    await terrain(sp, ctx, {
      mat: sky.matte({}, { rim: 0.05, grain: 0.7, grainSize: 5, grainY: 1.6, head: HEAD, uniforms: U, fragment: lit(LIVE) }), width: 230, cell: 7.5, reach: 420,
      height: (x, z, n) => { const d = n.d, w = 38 + 22 * fbm(x * 0.008, z * 0.008, 2, 3) + 46 * bump(vent0 - 40, vent0 + 90, vent1 - 70, vent1 + 20, n.s) + 130 * smooth(mouth - 20, mouth + 120, n.s); return n.y - floorOf(n.s) + fbm(x * 0.03, z * 0.03, 1, 4) * 6 * smooth(6, 30, d) + smooth(w, w + 34, d) * (70 + 90 * ridge(x * 0.006, z * 0.006, 4)) + ridge(x * 0.028, z * 0.028, 3) * 12 * smooth(16, 60, d); },
      color: (g) => col('#33454c', '#5a4c44', noise2(g.x * 0.03, g.y * 0.05 + g.z * 0.03)).multiplyScalar(0.7 + 0.6 * noise2(g.x * 0.15, g.z * 0.15)),
    });
    await ctx.breathe();

    /** Soft halos that swell when the train is near. */
    const halos = (list: { p: Vector3; size: number; color: string; a?: number; always?: number }[], s: [number, number], reach = 150) => {
      const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); const c = new Color();
      g.setAttribute('aP', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => [l.p.x, l.p.y, l.p.z, l.size])), 4)); g.setAttribute('aC', new InstancedBufferAttribute(new Float32Array(list.flatMap((l) => { c.set(l.color).multiplyScalar(l.a ?? 0.5); return [c.r, c.g, c.b, l.always ?? 0]; })), 4)); g.instanceCount = list.length; g.boundingSphere = new Sphere(V(), Infinity);
      const m = sky.shader({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: 'fade', uniforms: U, head: `attribute vec4 aP, aC; varying vec2 vP; varying vec3 vC; ${HEAD}`, vertex: `vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); wp = aP.xyz + (rt * position.x + up * position.y) * aP.w; vP = position.xy; float wk = max(aC.w, smoothstep(${reach.toFixed(1)}, ${(reach * 0.35).toFixed(1)}, trainD(aP.xyz))); vC = aC.rgb * wk * (0.8 + 0.2 * sin(kTime * 1.7 + aP.x)) * smoothstep(aP.w * 0.3, aP.w * 1.2, distance(aP.xyz, cameraPosition));`, fragment: `float d = length(vP); float a = pow(max(0.0, 1.0 - d), 2.4) + 0.5 * pow(max(0.0, 1.0 - d * 2.2), 2.0); col = vec4(vC * a, 1.0); col.a = a;` });
      const me = new Mesh(g, m); me.frustumCulled = false; me.renderOrder = 12; return sp.add(me, s, 0);
    };

    // Lanterns: stalks that lean over the way, each with a bell that lights as it feels the train coming.
    {
      const s = new Shape(), glow: number[] = [], mark = (k: number) => { const n = s.parts[s.parts.length - 1].getAttribute('position').count; for (let i = 0; i < n; i++) glow.push(k); };
      s.add(tube([V(0, 0, 0), V(0.5, 5, 0), V(0, 11, 0), V(1.6, 15.6, 0), V(4.4, 16.4, 0), V(5.6, 14.6, 0)], (t) => 0.55 * (1 - t * 0.72), { seg: 16, ring: 5 }), {}, (p) => col('#5b4a5e', '#8f6f86', p.y / 16)); mark(0);
      s.add(sheet(21, 8, (a, v, o) => { const t = a * 6.2832, w = (Math.sin(0.2 + v * 1.75) * 1.55 + 0.75 * smooth(0.72, 1, v)) * (1 + (0.05 + 0.10 * smooth(0.7, 1, v)) * Math.cos(t * 7)); o.set(5.6 + Math.cos(t) * w, 14.7 - v * 3.7 + 0.25 * smooth(0.8, 1, v) * Math.cos(t * 7), Math.sin(t) * w); }), {}, '#6ff2ff'); mark(1);
      s.ball(0.62, { p: [5.6, 12.6, 0], s: [1, 1.5, 1] }, '#fff2c0', 1); mark(2.4);
      for (let i = 0; i < 7; i++) { const a = i * 0.898; s.add(sheet(1, 5, (x, v, o) => o.set(5.6 + Math.cos(a) * 1.3 * (1 - v * 0.3) + (x - 0.5) * 0.16, 11.2 - v * 4.2, Math.sin(a) * 1.3 * (1 - v * 0.3) + Math.sin(v * 7 + i) * 0.2)), {}, '#58c8ff'); mark(0.8); }
      const g = s.build(); g.setAttribute('aGlow', new BufferAttribute(new Float32Array(glow), 1));
      const m = sky.matte({ side: 2 }, { rim: 0.05, uniforms: U, head: `attribute float aGlow; varying float vG, vWk; varying vec3 vTone; ${HEAD}`, vertex: `vec3 o = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vWk = smoothstep(150.0, 45.0, trainD(o + vec3(0.0, 12.0, 0.0))); vG = aGlow; float ph = o.x * 0.3 + o.z * 0.2; float y = max(0.0, position.y) / 16.0; transformed.x += y * y * (sin(kTime * 0.7 + ph) * 0.9 - 1.2 * (1.0 - vWk)); transformed.y += y * y * -2.6 * (1.0 - vWk); transformed.z += y * y * cos(kTime * 0.6 + ph) * 0.8; float hh = kh(floor(o * 3.0)); vTone = hh < 0.55 ? vec3(1.0) : hh < 0.8 ? vec3(1.6, 0.55, 1.3) : vec3(1.9, 0.9, 0.35);`,
        fragment: `${lit()} { float e = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.5); vec2 bl = vKPos.xz - vec2(5.6, 0.0); float ribL = pow(abs(cos(atan(bl.y, bl.x) * 3.5)), 14.0), hb = clamp((14.7 - vKPos.y) / 3.7, 0.0, 1.0), core = exp(-pow((vKPos.y - 12.4) * 1.1, 2.0)); vec3 c = vG > 2.0 ? vec3(1.0, 0.95, 0.8) : vG > 0.9 ? vColor.rgb * vTone * (0.30 + 0.9 * ribL * (1.0 - hb * 0.5) + 0.8 * smoothstep(0.86, 1.0, hb)) + vec3(1.0, 0.85, 0.55) * core * (1.0 - e) * 0.9 : vColor.rgb * vTone; gl_FragColor.rgb = mix(gl_FragColor.rgb, c * (0.25 + 1.1 * e) * vG * (0.05 + vWk) * (0.85 + 0.15 * sin(kTime * 2.0 + vKW.x)), step(0.1, vG)); }` });
      const list: (Pose & { at: number })[] = [], hl: Parameters<typeof halos>[0] = [], place = (q: number, k: number, d: number, z: number) => { const f = tr.at(q), p = at(q, k * d, 0), inw = V(-f.fwd.z, 0, f.fwd.x).multiplyScalar(-k), a = Math.atan2(-inw.z, inw.x) + r.range(-0.6, 0.6); p.y -= floorOf(q) + 1.5; if (tr.dist(p.clone().add(V(Math.cos(a) * 6 * z, 13 * z, -Math.sin(a) * 6 * z))) < 8.5) return; list.push({ p, r: [0, a, 0], s: z, at: q }); const c = p.clone().add(V(Math.cos(a) * 5.8 * z, 12.6 * z, -Math.sin(a) * 5.8 * z)); hl.push({ p: c, size: 8 * z, a: 0.42, color: r.pick(['#35d6ff', '#35d6ff', '#3aa0ff', '#c050ff']) }); };
      const n = low ? 0.6 : 1;
      for (let i = 0; i < 74 * n; i++) place(lerp(75, vent0 + 40, i / (74 * n)), i % 2 ? 1 : -1, r.range(11, 32), r.range(0.9, 2));
      for (let i = 0; i < 12; i++) place(r.range(ribs - 120, ribs), i % 2 ? 1 : -1, r.range(16, 30), r.range(0.8, 1.3));
      for (let i = 0; i < 26 * n; i++) place(r.range(mouth + 60, L - 110), hand, r.range(12, 34), r.range(0.9, 1.7));
      sp.scatter(g, m, list, { reach: 260, group: 200 }); halos(hl.filter((_, i) => i < 74 * n), [0, vent0 + 220]); halos(hl.filter((_, i) => i >= 74 * n), [ribs - 260, L]);
    }
    await ctx.breathe();

    // A chain of lights three hundred metres long that drifts overhead: one animal, or a thousand holding hands.
    {
      const P = (t: number) => { const q = lerp(210, 640, t), a = t * 19; return at(q, Math.cos(a) * 20 * (0.7 + 0.3 * Math.sin(t * 5)) + 6 * Math.sin(t * 7), 31 + Math.sin(a) * 9); };
      const s = new Shape(), b = sheet(8, 5, (a, v, o) => { const w = Math.sin(0.3 + v * 1.7); o.set(Math.cos(a * 6.283) * w, 0.7 - v * 1.5, Math.sin(a * 6.283) * w); }), N = low ? 110 : 190;
      const pts = Array.from({ length: 80 }, (_, i) => P(i / 79)); s.add(tube(pts, () => 0.28, { seg: 260, ring: 4 }), {}, '#2a6ad0');
      for (let i = 0; i < N; i++) { const t = i / N, p = P(t), k = 1 + 0.8 * Math.sin(t * 40) ** 2; s.add(b, { p, r: [i, i * 0.7, 0], s: k }, i % 9 === 0 ? '#ff7ac0' : col('#2ad0ff', '#7a5cff', t)); for (let j = 0; j < 2; j++) s.add(sheet(1, 6, (x, v, o) => o.set(p.x + (x - 0.5) * 0.18 + Math.sin(v * 5 + i) * 0.7, p.y - v * (4 + (i % 5) * 1.6), p.z + (j - 0.5) * 1.2 + Math.cos(v * 4 + i) * 0.6)), {}, col('#1a6aff', '#c04aff', t)); }
      const m = sky.matte({ side: 2 }, { rim: 0, head: HEAD, uniforms: U, vertex: 'transformed += vec3(sin(kTime * 0.5 + position.x * 0.03), sin(kTime * 0.4 + position.z * 0.04) * 1.6, cos(kTime * 0.45 + position.x * 0.02)) * 1.2;', fragment: '{ float e = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.3); float run = pow(0.5 + 0.5 * sin(vKW.x * 0.07 + vKW.z * 0.06 - kTime * 2.6), 5.0); gl_FragColor.rgb = vColor.rgb * (0.12 + 0.9 * e) * (0.45 + 2.2 * run); }' });
      sp.mesh(s.build(), m, {}, [60, 900], 0);
    }
    await ctx.breathe();

    // The vents: chimneys taller than churches, cracked with fire, and gardens that shut like fists.
    {
      const VT: { p: Vector3; h: number; s: number; at: number }[] = [], tries: [number, number, number][] = [[570, -1, 34], [610, 1, 48], [655, -1, 58], [690, 1, 30], [735, -1, 33], [770, 1, 62], [800, -1, 64], [838, 1, 34], [880, -1, 40], [905, 1, 56]];
      const mk = (seed: number) => { const s = new Shape(); for (let c = 0; c < 4; c++) { const q = rng(seed * 7 + c), H = c ? q.range(0.35, 0.75) : 1, a = c * 2.1 + seed, off = c ? 0.13 : 0; s.add(sheet(16, 34, (x, v, o) => { const t = x * 6.2832, k = Math.floor(v * 9 * H), w = (c ? 0.055 : 0.085) * (1.15 - v * 0.62) * (0.8 + 0.45 * noise2(k * 3.3 + c, seed)) * (0.75 + 0.6 * noise3(Math.cos(t) * 1.8 + seed, v * 9, Math.sin(t) * 1.8 + c)) + 0.10 * smooth(0.16, 0, v) + 0.012 * smooth(0.93, 0.99, v); const top = v > 0.985 ? 0.55 : 1; o.set(Math.cos(a) * off * (1 - v * 0.4) + Math.cos(t) * w * top + 0.05 * Math.sin(v * 4 + seed), v * H, Math.sin(a) * off * (1 - v * 0.4) + Math.sin(t) * w * top); }), {}, (p) => col('#3a2a28', '#7a5a44', noise2(p.y * 14, p.x * 20))); } return s.build(); };
      const m = sky.matte({ side: 2 }, { rim: 0.05, grain: 0.8, grainSize: 3, head: HEAD, uniforms: U, fragment: lit(`float h = vKPos.y; float jw = kn(vKW * 0.55) * 0.5 + kn(vKW * 1.5) * 0.2; float cr = smoothstep(0.10, 0.0, abs(kn(vKW * vec3(0.20, 0.07, 0.20) + 2.0 + jw) - 0.5)) * (0.3 + kn(vKW * 0.4)) + 0.6 * smoothstep(0.09, 0.0, abs(kn(vKW * vec3(0.5, 0.2, 0.5) + jw * 1.6) - 0.5)) * smoothstep(0.35, 0.7, kn(vKW * 0.12)); float heat = smoothstep(0.55, 0.0, h) * 0.9 + smoothstep(0.75, 1.0, h) * 0.9 + 0.2; float pul = 0.75 + 0.25 * sin(kTime * 1.3 + vKW.x * 0.05 + vKW.y * 0.1);
        gl_FragColor.rgb += mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.62, 0.16), cr * heat) * cr * heat * 2.6 * pul; gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.3, 0.08) * (0.35 + 1.0 * smoothstep(0.3, 0.0, h) + 1.6 * smoothstep(0.8, 1.0, h)) * (0.4 + 0.6 * max(0.0, 0.4 + Nw.y));`) });
      tries.forEach(([q, k, d], i) => { const p = at(q, k * hand * d, 0); p.y -= floorOf(q) + 11; VT.push({ p, h: [66, 48, 86, 40, 58, 92, 74, 46, 62, 80][i] * r.range(0.9, 1.15), s: 1, at: q }); });
      for (let g = 0; g < 3; g++) sp.scatter(mk(g + 1), m, VT.filter((_, i) => i % 3 === g).map((v) => ({ p: v.p, r: [0, r() * 6, 0], s: [v.h * 0.85, v.h, v.h * 0.85] })), {}).forEach((o) => sp.onTick((_, t) => { o.visible = t.s > 250 && t.s < 1250; }));
      await ctx.breathe();
      // smoke that is lit from below
      const pg = sheet(12, 14, (a, v, o) => { const w = 0.05 + v * 0.26; o.set(Math.cos(a * 6.2832) * w + 0.12 * v * v, v, Math.sin(a * 6.2832) * w); }), pm = sky.shader({ side: 2, transparent: true, depthWrite: false, fog: 'fade', head: 'varying vec3 vN, vP;', vertex: `vP = position; vP.x += instanceMatrix[3][0]; vec3 q = position; float n = kn(vec3(position.xz * 9.0, position.y * 6.0 - kTime * 0.8)) - 0.5; q.xz *= 1.0 + n * 0.9; q.x += sin(position.y * 6.0 - kTime * 0.7) * 0.05 * position.y; wp = (modelMatrix * instanceMatrix * vec4(q, 1.0)).xyz; vN = normalize(mat3(instanceMatrix) * normal);`,
        fragment: `float h = fract(vP.y * 0.9999); float n = kfbm(vec3(vP.x * 3.0, vP.y * 5.0 - kTime * 0.55, vP.z * 7.0)); float e = abs(dot(normalize(vN), normalize(vKRay))); vec3 c = mix(vec3(1.0, 0.36, 0.08) * 1.6, vec3(0.10, 0.06, 0.07), smoothstep(0.0, 0.32, h)) * (0.4 + 1.2 * n); col = vec4(c, smoothstep(0.1, 0.75, e) * smoothstep(0.25, 0.6, n + 0.15) * smoothstep(1.0, 0.35, h) * 0.8);` });
      const [pl] = sp.scatter(pg, pm, VT.map((v) => ({ p: v.p.clone().add(V(0.05 * v.h * Math.sin(4), v.h * 0.97, 0)), s: v.h * 0.9 }))); pl.renderOrder = 8; pl.frustumCulled = false; sp.onTick((_, t) => { pl.visible = t.s > 250 && t.s < 1250; });
      halos(VT.flatMap((v) => [{ p: v.p.clone().add(V(0, v.h, 0)), size: v.h * 0.42, a: 0.55, color: '#ff5a18', always: 1 }, { p: v.p.clone().add(V(0, 5, 0)), size: v.h * 0.6, a: 0.3, color: '#ff3a10', always: 1 }]), [300, 1200]);
      // worms
      const w = new Shape(), q = rng(4); for (let i = 0; i < 15; i++) { const a = q() * 6.28, d = Math.sqrt(q()) * 3.4, h = q.range(2.2, 6.5) * (1.15 - d * 0.12), x = Math.cos(a) * d, z = Math.sin(a) * d, tx = x * 1.5, tz = z * 1.5; w.add(tube([V(x, 0, z), V((x + tx) / 2 + 0.2, h * 0.5, (z + tz) / 2), V(tx, h, tz)], () => 0.24, { seg: 4, ring: 5 }), {}, '#cbbfae'); w.cone(0.55, 1.7, { p: [tx, h + 0.7, tz], r: [Math.PI, 0, 0] }, '#ff2a30', 6); }
      const wm = sky.matte({}, { rim: 0.1, uniforms: U, head: `varying float vT; ${HEAD}`, vertex: `vec3 o = (instanceMatrix * vec4(position, 1.0)).xyz; float sh = smoothstep(58.0, 22.0, trainD(o)); vT = step(0.5, color.r - color.g * 1.2); transformed.y *= 1.0 - 0.45 * sh * smoothstep(0.0, 2.0, position.y); transformed.x += sin(kTime * 1.2 + o.x + position.y * 0.3) * 0.12 * position.y * (1.0 - sh);`, fragment: `${lit()} gl_FragColor.rgb += vColor.rgb * mix(vec3(0.20, 0.06, 0.03), vec3(0.8, 0.35, 0.35), vT);` });
      const wl: (Pose & { at: number })[] = []; for (let i = 0; i < (low ? 70 : 130); i++) { const x = r.range(vent0 + 20, vent1 - 10), near = r() < 0.5, k = r.sign(), v = r.pick(VT), a = r() * 6.28; const p = near ? at(x, k * r.range(11, 30), 0) : v.p.clone().add(V(Math.cos(a) * v.h * 0.26, 0, Math.sin(a) * v.h * 0.26)); const s0 = near ? x : v.at; if (near) p.y -= floorOf(x) + 0.5; else p.y += 1.5; if (tr.near(p.x, p.z).d < 9) continue; wl.push({ p, r: [r.range(-0.2, 0.2), r() * 6, r.range(-0.2, 0.2)], s: r.range(0.8, 1.9), at: s0 }); }
      sp.scatter(w.build(), wm, wl, { reach: 260, group: 250 });
      motes(sp, { count: 420, size: 0.16, color: '#ff8a3a', color2: '#ffd070', box: 80, drift: [0.6, 4, 0.3], wobble: 1.4, add: true, twinkle: 0.7, opacity: (x) => bump(u(vent0) - 0.03, u(vent0) + 0.04, u(vent1) - 0.05, u(vent1) + 0.02, x) });
    }
    await ctx.breathe();

    // The fisher: a small friendly light, and then what is holding it.
    {
      const q0 = ribs - 78, f = tr.at(q0), k = -hand, inw = V(-f.fwd.z, 0, f.fwd.x).multiplyScalar(-k), g = new Group(), O = at(q0, k * 44, -3); g.position.copy(O); g.quaternion.setFromUnitVectors(V(0, 0, 1), inw.clone().applyAxisAngle(V(0, 1, 0), hand * 0.35).normalize());
      const s = new Shape(), j = new Shape(), skin = (p: Vector3) => col('#1f3a48', '#7a4a66', smooth(0.35, 0.65, noise3(p.x * 0.35, p.y * 0.35, p.z * 0.35)));
      const head = (up: number) => sheet(26, 12, (a, v, o) => { const t = Math.PI * a, w = 1 - v * v * 0.55, lip = smooth(0.06, 0, v) * 1.1; o.set(-Math.cos(t) * (17 + lip) * w, up * (Math.sin(t) * (up > 0 ? 13 : 9.5) * w * (0.75 + v * 0.35) + lip * 0.6) + noise2(a * 13, v * 9) * 1.2, 9 * Math.sin(t) * (1 - v) - v * 32); });
      s.add(head(1), {}, skin); j.add(head(-1), {}, skin);
      for (let i = 0; i < 25; i++) { const a = (i + 0.5) / 25, t = Math.PI * a, x = -Math.cos(t) * 16.6, z = 8.4 * Math.sin(t), l = 3.4 + 4.6 * noise2(i * 3.7, 2) + (i % 4 === 0 ? 3 : 0); s.cone(0.42, l, { p: [x, Math.sin(t) * 9.6 - l * 0.45, z], r: [Math.PI + 0.12, 0, 0] }, '#dff2ea', 5); j.cone(0.42, l, { p: [x * 0.98, -Math.sin(t) * 7 + l * 0.45, z - 0.6], r: [-0.12, 0, 0] }, '#dff2ea', 5); }
      for (const e of [-1, 1]) { s.ball(1.5, { p: [e * 9.5, 12.5, 1.5] }, '#cfe8d8', 2).ball(0.6, { p: [e * 9.6, 12.7, 2.8] }, '#050608', 1).torus(1.9, 0.5, { p: [e * 9.5, 12.5, 1.6] }, skin, 16); }
      const LP = V(0, 7, 27); s.add(tube([V(0, 12, -4), V(0, 23, 4), V(0, 24, 17), V(0, 16, 26), LP], (t) => 0.75 * (1 - t * 0.7), { seg: 26, ring: 6 }), {}, skin);
      const m = sky.matte({ side: 2 }, { rim: 0, grain: 0.7, grainSize: 1.6, head: HEAD, uniforms: U, fragment: `{ vec3 l = uLure - vKW; float d = length(l); vec3 N = normalize(normal * mat3(viewMatrix)); gl_FragColor.rgb += vColor.rgb * vec3(0.55, 1.0, 0.75) * uMouth * 9.0 * (0.25 + 0.75 * max(dot(N, l / d), 0.0)) * exp(-d / 26.0); vec3 fg = vKPos * 0.42, fi = floor(fg); float fr = smoothstep(0.24, 0.04, length(fract(fg) - 0.5)) * step(0.6, kh(fi)) * 2.5; gl_FragColor.rgb += vec3(0.1, 0.8, 1.0) * fr * 0.5 * uMouth; }` });
      const bulb = new Shape().ball(1.5, { s: [1, 1.25, 1] }, '#c8ffd8', 2).torus(1.5, 0.22, { r: [Math.PI / 2, 0, 0] }, '#406050', 18); const bm = sky.matte({}, { rim: 0, glowVertex: 2, fogScale: 0.7 });
      const top = sp.mesh(s.build(), m), jaw = sp.mesh(j.build(), m), lb = sp.mesh(bulb.build(), bm, { p: LP }); [top, jaw, lb].forEach((o) => { sp.scene.remove(o); g.add(o); }); sp.add(g, [q0 - 330, q0 + 200], 0); g.scale.setScalar(1.18); g.updateMatrixWorld(true); U.uLure.value.copy(LP).applyMatrix4(g.matrixWorld);
      halos([{ p: U.uLure.value.clone(), size: 15, a: 0.75, color: '#6affb0', always: 1 }], [q0 - 330, q0 + 200]);
      sp.onTick((_, t) => { const x = smooth(q0 - 45, q0 + 15, t.s); U.uMouth.value = x; top.rotation.x = -0.05 - 0.34 * x; jaw.rotation.x = 0.05 + 0.42 * x; lb.rotation.z = Math.sin(t.time) * 0.1; });
    }
    await ctx.breathe();

    // The one that fell. In at the tail, down the long hall of ribs, out between the teeth.
    {
      const bone = (p: Vector3) => col('#d8ccb0', '#8f9a86', noise3(p.x * 0.35, p.y * 0.35, p.z * 0.12)), s = new Shape(), f = tr.at(ribs), hl: Parameters<typeof halos>[0] = [], span = mouth - 62 - ribs, N = 19;
      const add = (g: BufferGeometry, q: number, y = 0, z = 1) => { const e = tr.at(q); s.add(g, { p: e.p.clone().add(V(0, y, 0)), q: e.quat, s: z }, bone); }; void f;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1), q = ribs + t * span, R = 12.5 + 11 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.72), w = 1.25 + 0.5 * Math.sin(t * 3);
        for (const k of [-1, 1]) { if (i === 6 && k > 0) continue; const br = i === 11 && k < 0 ? 0.55 : 1; const pts = Array.from({ length: 9 }, (_, j) => { const a = (j / 8) * 2.55 * br; return V(k * (Math.sin(a) * R * 1.02 + 0.8), 4 + Math.cos(a) * R, 5 * Math.sin(a * 0.9)); }); add(tube(pts, (x) => w * (0.75 + 0.35 * Math.sin(x * 3.1)) * (1 - 0.72 * x ** 3), { seg: 22, ring: 7 }), q); for (let j = 2; j < 8; j += 2) if (noise2(i * 3 + j, k) > 0.42) hl.push({ p: tr.offFlat(q, pts[j].x * 0.95, pts[j].y).addScaledVector(tr.at(q).fwd, -pts[j].z), size: 5, a: 0.4, color: j % 4 ? '#30e0c0' : '#8a60ff' }); }
        add(new Shape().sphere(2.5, { p: [0, 5.2 + R, 0], s: [1, 0.85, 2.6] }, '#fff', 10, 7).box(0.9, 7, 3, { p: [0, 9.6 + R, 1.6], r: [0.4, 0, 0] }).box(9, 0.8, 2.2, { p: [0, 5.8 + R, 0.6] }).build(), q);
      }
      for (let i = 1; i < 9; i++) { const q = ribs - i * 13, R = 12.5 + 4.5 - i * 1.1; add(new Shape().sphere(2.3, { p: [0, 1 + R + i * 0.9, 0], s: [1, 0.85, 2.2] }, '#fff', 10, 7).box(0.7, 5, 2, { p: [0, 4.6 + R + i * 0.9, 1], r: [0.4, 0, 0] }).build(), q, 0); }
      await ctx.breathe();
      // the skull
      const cut = (g: BufferGeometry, hole: (p: Vector3) => boolean) => { const n = g.toNonIndexed(), P = n.getAttribute('position'), out: number[] = [], c = V(), e = V(); for (let i = 0; i < P.count; i += 3) { c.set(0, 0, 0); for (let j = 0; j < 3; j++) c.add(e.fromBufferAttribute(P, i + j)); if (hole(c.multiplyScalar(1 / 3))) continue; for (let j = 0; j < 3; j++) out.push(P.getX(i + j), P.getY(i + j), P.getZ(i + j)); } const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); return o; };
      const S0 = mouth - 45, top = sheet(44, 40, (a, v, o) => { const t = Math.PI * (a * 1.16 - 0.08), z = v * 86, w = lerp(17, 24, smooth(0, 0.3, v)) * (1 - 0.42 * smooth(0.45, 1, v)), h = lerp(19, 23, smooth(0, 0.25, v)) * (1 - 0.35 * smooth(0.4, 0.8, v)) + 9 * v * v; const brow = 2.6 * Math.exp(-(((v - 0.27) / 0.08) ** 2)); o.set(-Math.cos(t) * (w + brow), 3 + Math.sin(t) * (h + brow) + 6 * v * v + 0.7 * noise2(a * 14, v * 20), -z); });
      add(cut(top, (p) => { const z = -p.z; return (((z - 27) / 9.5) ** 2 + ((p.y - 13) / 6.5) ** 2 < 1) || (Math.abs(p.x) < 5.5 && Math.abs(p.x) > 1 && ((z - 73) / 5) ** 2 + ((Math.abs(p.x) - 3.4) / 2.2) ** 2 < 1); }), S0);
      const sk = new Shape(); for (const k of [-1, 1]) {
        sk.torus(8.4, 1.5, { p: [k * 23.4, 13, -27], r: [0, Math.PI / 2, 0], s: [1.12, 0.8, 1] }, '#fff', 26);
        const jaw = Array.from({ length: 8 }, (_, i) => { const v = i / 7; return V(k * lerp(21, 9, v ** 1.6), lerp(1, -17, smooth(0, 0.8, v)), -8 - v * 80); }); sk.add(tube(jaw, (t) => 2.6 - t * 0.9, { seg: 24, ring: 7 }));
        for (let i = 0; i < 11; i++) { const v = 0.42 + i * 0.053, w = lerp(17, 24, smooth(0, 0.3, v)) * (1 - 0.42 * smooth(0.45, 1, v)), l = 5.5 + 4.5 * noise2(i * 2.7, k + 3); sk.cone(1.15, l, { p: [k * w * 0.99, 2.5 + 6 * v * v - l * 0.4, -v * 86], r: [Math.PI, 0, k * 0.1] }, '#fff', 7); const jv = 0.3 + i * 0.062, jp = V(k * lerp(21, 9, jv ** 1.6), lerp(1, -17, smooth(0, 0.8, jv)), -8 - jv * 80); sk.cone(1.05, l * 0.9, { p: [jp.x, jp.y + 1.4 + l * 0.4, jp.z] }, '#fff', 7); }
        for (let i = 0; i < 5; i++) hl.push({ p: tr.offFlat(S0 + 27 + (i - 2) * 3.4, k * 23, 9 + (i % 2) * 4), size: 9, a: 0.5, color: i % 2 ? '#ffb040' : '#ff6a90' });
      }
      add(sk.build(), S0); await ctx.breathe();
      const m = sky.matte({ side: 2 }, { rim: 0.12, grain: 0.55, grainSize: 1.8, grainY: 1.5, head: HEAD, uniforms: U, fragment: lit(`float mo = smoothstep(0.5, 0.75, kn(vKW * 0.14 + 4.0) + 0.25 * Nw.y); float dots = 0.0; { vec3 g = vKW / 1.1, id = floor(g); float h = kh(id); dots = smoothstep(0.26, 0.04, length(fract(g) - 0.25 - 0.5 * vec3(h, fract(h * 13.7), fract(h * 71.3)))) * step(0.55, h); } vec3 tone = mix(vec3(0.05, 0.95, 0.75), vec3(0.5, 0.3, 1.0), smoothstep(0.4, 0.65, kn(vKW * 0.03))); float near = smoothstep(150.0, 40.0, td); gl_FragColor.rgb += tone * mo * (dots * 1.9 + 0.16) * near * (0.7 + 0.3 * sin(td * 0.12 - kTime * 2.0)); gl_FragColor.rgb += vColor.rgb * vec3(0.12, 0.34, 0.40) * near * (0.25 + 0.9 * max(Nw.y, 0.0)); float ck = kn(vKW * vec3(0.9, 0.9, 0.9)) * 0.6 + kn(vKW * 3.1) * 0.4; gl_FragColor.rgb *= 0.62 + 0.62 * ck;`, 1.0) });
      const me = sp.mesh(s.build(), m, {}, [ribs - 330, mouth + 320], 0); me.frustumCulled = false; halos(hl, [ribs - 200, mouth + 260], 130);
    }
    await ctx.breathe();

    // And the wall that is not a wall. It has been here the whole way round the bend.
    {
      const k = -hand, b0 = mouth + 120, b1 = eyeS + 150, gap = (s: number) => lerp(60, 30, smooth(b0, b0 + 200, s)), rad = (s: number) => 46 * Math.sqrt(smooth(b0 - 30, b0 + 230, s)) * (1 - 0.75 * smooth(eyeS + 70, b1 + 10, s) ** 2) + 2;
      const E = at(eyeS, k * 34, 5), C = (s: number) => at(clamp(s, 0, L), k * (gap(s) + 46), -4 + 6 * Math.sin((s - b0) * 0.012));
      const skin = sheet(48, 130, (a, v, o) => { const s = lerp(b0, b1, v), t = a * 6.2832, c = C(s), f = tr.at(s), R0 = rad(s), out = V(-f.fwd.z, 0, f.fwd.x).multiplyScalar(-k); let w = R0 * (1 + 0.05 * Math.sin(t * 9 + v * 6) * smooth(0, 0.1, v)) + fbm(s * 0.03, t * 2, 3, 3) * 3.4; const y = Math.sin(t) * w * 0.92, x = Math.cos(t) * w; o.copy(c).addScaledVector(out, x).add(V(0, y, 0)); const d = o.distanceTo(E); if (Math.cos(t) > 0) o.addScaledVector(out, -9 * smooth(17, 9, d) + 4.5 * Math.exp(-(((d - 19) / 5) ** 2))); void w; });
      await ctx.breathe();
      const m = sky.matte({ side: 2 }, { rim: 0.06, grain: 0.7, grainSize: 3.4, head: `${HEAD} uniform vec3 uEyeP;`, uniforms: { ...U, uEyeP: { value: E } }, fragment: lit(`float de = distance(vKW, uEyeP); float wave = uEye * exp(-pow((de - uEye * 330.0) / 38.0, 2.0)) * 3.0 + uEye * 0.75;
        float s = 0.0; for (int i = 0; i < 2; i++) { vec3 g = vKW / (i == 0 ? 7.5 : 2.6), id = floor(g); float h = kh(id + float(i) * 5.0); vec3 o = vec3(h, fract(h * 13.7), fract(h * 71.3)) * 0.4 + 0.3; s += smoothstep(i == 0 ? 0.17 : 0.2, 0.03, length(fract(g) - o)) * step(0.4, h) * (i == 0 ? 2.2 : 0.6); }
        float line = pow(1.0 - abs(fract(vKW.y * 0.052 + 0.25 * kn(vKW * 0.03)) * 2.0 - 1.0), 26.0) * step(18.0, de); vec3 tone = mix(vec3(0.08, 0.55, 1.0), vec3(0.2, 1.0, 0.85), kn(vKW * 0.02)); tone = mix(tone, vec3(1.0, 0.6, 0.2), smoothstep(40.0, 16.0, de) * 0.85);
        float wr = pow(1.0 - abs(kn(vKW * vec3(0.10, 0.5, 0.10)) * 2.0 - 1.0), 4.0); gl_FragColor.rgb *= 1.0 - 0.4 * wr;
        gl_FragColor.rgb += tone * (s * 1.3 + line * 1.4) * (0.10 * wk + wave); gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.62, 0.22) * uEye * exp(-de / 22.0) * 3.0 * (0.3 + 0.7 * max(0.0, dot(Nw, normalize(uEyeP + tl * 0.3 - vKW)) + 0.4));`, 0.9) });
      sp.mesh(new Shape().add(skin, {}, (p) => col('#33414a', '#5a4d58', noise3(p.x * 0.05, p.y * 0.05, p.z * 0.05))).build(), m, {}, [mouth - 60, L], 0).frustumCulled = false;
      await ctx.breathe();
      // the eye itself, as big as a carriage
      const f = tr.at(eyeS), out = V(-f.fwd.z, 0, f.fwd.x).multiplyScalar(-k).normalize(), g = new Group(), R0 = 11; g.position.copy(E); g.quaternion.setFromUnitVectors(V(0, 0, 1), out);
      const gaze = { value: V(0, 0, 1) }, pup = { value: 0.4 }, eu = { ...U, uGaze: gaze, uPup: pup };
      const em = sky.shader({ head: `varying vec3 vP, vNw; uniform vec3 uGaze; uniform float uPup, uEye; uniform vec3 uA, uB;`, uniforms: eu, vertex: 'vP = position; vNw = mat3(modelMatrix) * normal;', fragment: `
        vec3 d = normalize(vP), G = normalize(uGaze), X = normalize(cross(vec3(0.0, 1.0, 0.0), G)), Y = cross(G, X); vec2 q = vec2(dot(d, X), dot(d, Y)); float fr = step(0.0, dot(d, G)), rr = length(q), an = atan(q.y, q.x);
        float IR = 0.66; vec2 pq = q / vec2(uPup * 1.35 + 0.10, uPup * 0.75); float pd = pow(pow(abs(pq.x), 2.6) + pow(abs(pq.y), 2.6), 1.0 / 2.6);
        float fib = kn(vec3(an * 14.0, rr * 5.0, 1.0)) * 0.5 + kn(vec3(an * 34.0, rr * 9.0, 4.0)) * 0.35 + kn(vec3(an * 80.0, rr * 16.0, 7.0)) * 0.2; float k = clamp(rr / IR, 0.0, 1.0);
        vec3 iris = mix(vec3(1.0, 0.86, 0.32), vec3(0.95, 0.34, 0.05), smoothstep(0.35, 0.95, k)) * (0.25 + 1.35 * fib); iris = mix(iris, vec3(0.10, 0.75, 0.65) * (0.4 + fib), smoothstep(0.78, 0.92, k + 0.12 * fib)); iris += vec3(1.0, 0.8, 0.3) * smoothstep(1.35, 1.0, pd) * 0.55;
        iris *= smoothstep(1.0, 0.86, k); vec3 scl = vec3(0.10, 0.11, 0.15) + vec3(0.35, 0.05, 0.04) * pow(1.0 - abs(kn(d * 7.0) * 2.0 - 1.0), 8.0);
        vec3 c = mix(scl, iris * 1.5, smoothstep(IR, IR - 0.02, rr) * fr); c = mix(c, vec3(0.004, 0.006, 0.012), smoothstep(1.04, 0.96, pd) * fr);
        vec3 Vv = normalize(vKRay), N = normalize(vNw);
        // the lit windows of the train, mirrored in the wet of it
        vec2 w = vec2(d.x * 26.0, (d.y - 0.16 + d.x * d.x * 0.3) * 30.0); float win = smoothstep(0.42, 0.34, abs(fract(w.x) - 0.5)) * smoothstep(0.55, 0.4, abs(w.y)) * smoothstep(0.62, 0.45, abs(d.x)) * step(0.0, d.z); c += vec3(1.0, 0.72, 0.36) * win * 1.5;
        c += vec3(0.5, 0.8, 1.0) * pow(max(0.0, 1.0 + dot(Vv, N)), 4.0) * 0.35; col = vec4(c * (0.12 + 0.95 * uEye), 1.0);` });
      const ball = new Mesh(new SphereGeometry(R0, 48, 32), em); g.add(ball);
      const lid = (up: number) => { const s = new Shape().add(sheet(40, 14, (a, v, o) => { const t = Math.PI * a, e = v * Math.PI * 0.62, rr = R0 * (1.07 + 0.05 * Math.sin(v * 40) * smooth(0, 0.3, v) + 0.07 * smooth(0.12, 0, v)); o.set(-Math.cos(t) * rr * 1.02, up * Math.sin(t) * Math.sin(e) * rr, Math.sin(t) * Math.cos(e) * rr); }), {}, (p) => col('#54434e', '#2c333c', noise3(p.x * 0.6, p.y * 0.6, p.z * 0.6))); return sp.mesh(s.build(), lm); };
      const lm = sky.matte({ side: 2 }, { rim: 0.06, grain: 0.8, grainSize: 1.5, head: `${HEAD} uniform vec3 uEyeP;`, uniforms: { ...U, uEyeP: { value: E } }, fragment: lit(`gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.6, 0.2) * uEye * 1.1; float ed = smoothstep(0.7, 0.0, abs(vKPos.y)); gl_FragColor.rgb += vec3(0.2, 0.9, 1.0) * ed * (0.25 * wk + 0.5 * uEye) * (0.5 + 0.5 * kn(vKPos * 2.0));`, 1.1) });
      const l1 = lid(1), l2 = lid(-1), sock = sp.mesh(new Shape().add(sheet(60, 14, (a, v, o) => { const t = a * 6.2832, e = v * 6.2832, w = 2.5 + 0.7 * Math.sin(t * 2 + 1.6) + 0.5 * noise2(a * 40, v * 5), q = R0 * 1.14 + Math.cos(e) * w; o.set(Math.cos(t) * q * 1.06, Math.sin(t) * q * 0.94, Math.sin(e) * w * 1.1 + 0.5); }), {}, (p) => col('#4c4049', '#2c333c', noise3(p.x * 0.9, p.y * 0.9, 3))).build(), lm); [l1, l2, sock].forEach((o) => { sp.scene.remove(o); g.add(o); }); sp.add(g, [mouth + 40, L], 0); void BackSide;
      halos([{ p: E.clone().addScaledVector(out, 11), size: 40, a: 0.22, color: '#ff9a30', always: 1 }], [eyeS - 45, eyeS + 190]);
      const Qi = g.quaternion.clone().invert(), tmp = V();
      sp.onTick((_, t) => {
        const o = smooth(eyeS - 62, eyeS + 4, t.s) * (1 - 0.93 * bump(eyeS + 46, eyeS + 54, eyeS + 56, eyeS + 66, t.s)) * (1 - smooth(eyeS + 185, eyeS + 225, t.s)); U.uEye.value = o;
        l1.rotation.x = -0.70 * o; l2.rotation.x = 0.50 * o; pup.value = lerp(0.42, 0.17, smooth(eyeS - 25, eyeS + 35, t.s)) + 0.012 * Math.sin(t.time * 3.1);
        tmp.copy(tr.off(Math.max(0, t.s - 28), 0, 2)).sub(E).applyQuaternion(Qi).normalize(); tmp.x = clamp(tmp.x, -0.55, 0.55); tmp.y = clamp(tmp.y, -0.3, 0.3); gaze.value.set(tmp.x, tmp.y, 0.85);
      });
    }
    await ctx.breathe();

    // Bells the size of domes, far out in the dark opposite.
    {
      const s = new Shape(), rng0 = rng(8); s.add(sheet(36, 16, (a, v, o) => { const t = a * 6.2832, w = Math.sin(v * 1.95) / 0.93, sc = 1 + 0.045 * Math.cos(t * 12) * smooth(0.3, 1, v); o.set(Math.cos(t) * w * sc, 0.72 * Math.cos(v * 1.95), Math.sin(t) * w * sc); }), {}, (p) => col('#ff6ab0', '#3a5cff', smooth(0.8, -0.1, p.y)));
      for (let i = 0; i < 12; i++) { const a = i * 0.5236; s.add(sheet(1, 10, (x, v, o) => { const e = v * 1.8, w = Math.sin(e) * 1.02 / 0.93; o.set(Math.cos(a + (x - 0.5) * 0.05) * w, 0.74 * Math.cos(e), Math.sin(a + (x - 0.5) * 0.05) * w); }), {}, '#ffd0f0'); s.add(sheet(1, 12, (x, v, o) => o.set(Math.cos(a) * (0.95 - v * 0.4) + (x - 0.5) * 0.05 * (1 - v) + 0.09 * Math.sin(v * 8 + i), -0.25 - v * (2.2 + rng0() * 0.02), Math.sin(a) * (0.95 - v * 0.4) + 0.09 * Math.cos(v * 7 + i))), {}, col('#5a7cff', '#c04aff', i / 12)); }
      for (let i = 0; i < 6; i++) { const a = i * 1.047; s.add(sheet(2, 12, (x, v, o) => o.set(Math.cos(a) * 0.3 * (1 - v * 0.5) + (x - 0.5) * 0.26 * (1 - v * 0.8) + 0.06 * Math.sin(v * 10 + i), 0.2 - v * 1.9, Math.sin(a) * 0.3 * (1 - v * 0.5) + 0.08 * Math.cos(v * 11 + i))), {}, '#ff8ac0'); }
      const m = sky.matte({ side: 2, transparent: true, depthWrite: false }, { rim: 0, fogScale: 0.55, vertex: `{ float ph = instanceMatrix[3][0] * 0.1 + kTime * 0.9; transformed.xz *= 1.0 + 0.10 * sin(ph + position.y * 1.6); transformed.x += sin(kTime * 0.5 + position.y * 2.4 + ph) * 0.09 * max(0.0, -position.y); }`, fragment: '{ float e = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.7); float run = pow(0.5 + 0.5 * sin(vKPos.y * 7.0 + kTime * 2.0), 6.0); gl_FragColor.rgb = vColor.rgb * (0.10 + 1.1 * e + 0.8 * run * smoothstep(-0.3, 0.1, vKPos.y)); gl_FragColor.a = 0.10 + 0.8 * e + 0.3 * run; }' });
      const l: Pose[] = [[mouth + 150, 62, 14, 26], [mouth + 270, 92, 34, 38], [mouth + 380, 60, 4, 20], [mouth + 520, 88, 26, 34], [mouth + 650, 66, 10, 22], [180, 62, 44, 20], [vent1 + 70, 80, 40, 24]].map(([q, d, y, z], i) => ({ p: at(q, hand * (i === 5 ? -1 : 1) * d, y), s: z, r: [0.15 * Math.sin(i * 3), i, 0.15 * Math.cos(i * 2)] as [number, number, number], color: ['#ffffff', '#ffd9a0', '#8affe0', '#ffffff', '#ff9a8a', '#c0a0ff', '#90c8ff'][i] }));
      const [o] = sp.scatter(s.build(), m, l); o.frustumCulled = false; o.renderOrder = 6;
    }
    const fish = new Shape().add(sheet(4, 3, (a, v, q) => { const t = a * 6.2832, w = Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.03)) ** 0.8; q.set(Math.cos(t) * 0.12 * w, Math.sin(t) * 0.26 * w, v * 2 - 1); })).build(), n = low ? 0.6 : 1;
    shoals(sp, { geo: fish, a: '#30e8ff', b: '#0a3a80', glow: 0.9, s: [80, L], speed: 10, schools: [{ p: at(330, 0, 4), r: 24, h: 8, n: 300 * n | 0, size: 0.7 }, { p: at(ribs + 190, 0, 5), r: 13, h: 6, n: 220 * n | 0, size: 0.6, dir: -1 }, { p: at(mouth + 210, hand * 14, 4), r: 26, h: 10, n: 320 * n | 0, size: 0.8 }, { p: at(L - 190, 0, 6), r: 26, h: 9, n: 220 * n | 0, size: 0.7 }] });
    motes(sp, { count: 520, size: 0.06, color: '#7fd8ff', color2: '#b8a0ff', box: 64, drift: [0.1, -0.7, 0.1], twinkle: 0.6, opacity: (x) => 0.75 * bump(0.03, 0.1, 0.92, 0.98, x) });
    motes(sp, { count: 60, size: 0.22, color: '#3af0ff', color2: '#ff7ad0', box: 90, wobble: 2.5, add: true, twinkle: 1, opacity: (x) => 0.9 * bump(0.03, 0.1, 0.92, 0.98, x) });
    Score.for(sp, { root: 41, scale: [0, 1, 5, 7, 8], chords: [0, 0, 3, 1, 0, 2], tempo: 58, tune: [[5, 3], [6, 1], [5, 4], [3, 3], [4, 1], [2, 4], [null, 4]], echo: 0.65,
      keys: [{ u: 0, water: 0.7, pad: 0.3, bright: 0.15 }, { u: 0.08, water: 0.4, bell: 0.9, pad: 0.5, bass: 0.4, bright: 0.6 }, { u: u(vent0), bell: 0.7, pad: 0.5, bass: 0.6, bright: 0.5 }, { u: u(vent0) + 0.06, rumble: 0.9, drum: 0.6, bass: 0.8, hiss: 0.35, bright: 0.45 }, { u: u(ribs) - 0.05, rumble: 0.3, water: 0.6, bass: 0.7, bright: 0.2 }, { u: u(ribs) + 0.04, choir: 0.9, pluck: 0.4, bell: 0.4, bass: 0.6, bright: 0.55 }, { u: u(mouth) + 0.05, lead: 0.5, pad: 0.6, water: 0.5, bright: 0.4 }, { u: u(eyeS) - 0.05, water: 0.6, bass: 0.3, bright: 0.12 }, { u: u(eyeS) + 0.01, choir: 1, bass: 1, rumble: 0.7, lead: 0.7, bright: 0.75 }, { u: 0.92, pad: 0.7, bell: 0.4, water: 0.5, bright: 0.35 }, { u: 1, water: 0.7, pad: 0.3, bright: 0.15 }] });
    void Quaternion;
    return sp;
  },
};
export default def;
