// The Mirror Fold: a plain so still that everything on it has a twin. Then the twin has ideas of its own.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, BackSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Material, Matrix4, Mesh, PlaneGeometry, Quaternion, Sphere, TorusGeometry, Vector3 } from 'three';
import { bump, clamp, col, fbm, lerp, motes, noise2, PassageDef, Puff, puffs, rng, Score, seam, Shape, sheet, smooth, Space, Track } from '../kit';

const PL = -0.7; // height of the mirror
const D1 = 150, H1 = 172, D2 = 215; // where the paper creases, metres from the line

/** The land is drawn flat, then folded here. Its reflection goes through the same fold, y negated. */
const FOLD = /* glsl */ `
uniform vec4 uFold; uniform vec3 uWhere; uniform float uSlip, uRise;
float fK(float z, float p){ float ahead = uWhere.z - z; return smoothstep(0.0, 1.0, p * 1.7 - 0.7 * smoothstep(700.0, -500.0, ahead)) * smoothstep(uWhere.y, uWhere.y - 480.0, z); }
void foldIt(inout vec3 p, inout vec3 n){
  float A = uFold.w, x = (p.x - uWhere.x) * A, y = p.y - (${PL.toFixed(2)}), nx = n.x * A, a = 0.0; vec2 b;
  if (x > ${D1.toFixed(1)}) { float a1 = fK(p.z, uFold.x) * 1.45, a2 = a1 + fK(p.z, uFold.y) * 1.6, d = x - ${D1.toFixed(1)}, h = ${H1.toFixed(1)};
    if (d < h) { a = a1; b = vec2(${D1.toFixed(1)} + d * cos(a1), d * sin(a1)); } else { a = a2; b = vec2(${D1.toFixed(1)} + h * cos(a1) + (d - h) * cos(a2), h * sin(a1) + (d - h) * sin(a2)); }
  } else if (x < -${D2.toFixed(1)}) { a = -fK(p.z, uFold.z) * 1.25; float d = -x - ${D2.toFixed(1)}; b = vec2(-${D2.toFixed(1)} - d * cos(a), -d * sin(a)); }
  else b = vec2(x, 0.0);
  float c = cos(a), s = sin(a); vec2 up = vec2(-s, c), rt = vec2(c, s);
  vec2 q = b + up * y; p.x = uWhere.x + q.x * A; p.y = ${PL.toFixed(2)} + q.y;
  vec2 m = rt * nx + up * n.y; n = vec3(m.x * A, m.y, n.z);
}`;

type Put = { p: Vector3; r?: number; s: number | [number, number, number]; c?: string; at: number };

const def: PassageDef = {
  id: 'mirror-fold', title: 'The Mirror Fold', from: ['land', 'sea', 'sky', 'space', 'void', 'deep', 'under'], to: ['void'], seconds: 62,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 23), A = r.sign(), low = ctx.quality === 'low';
    const tr = new Track().go(150).go(300, { yaw: -15 * A, bank: -3 * A }).go(380, { yaw: 30 * A, bank: 4 * A }).go(300, { yaw: -15 * A, bank: -3 * A }).go(1360, { bank: 12 * A }).go(60);
    const L = tr.length, X0 = tr.end.x, ZF = tr.at(960).p.z;
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.1, top: '#4f8fd0', horizon: '#ffd3bd', bottom: '#5c97d2', glow: '#ffb089', glowSize: 7, glowAmount: 0.5, sun: [-A * 0.8, 0.27, -0.5], sunColor: '#ffd2a8', sunLight: 3.1, disc: 1, hemi: 1.35, hemiSky: '#a9c6f2', hemiGround: '#e9a994', fog: 0.0009, mist: 0, stars: 0, clouds: 0.75 },
        { u: 0.3, top: '#4a86cc', horizon: '#ffc9b4', bottom: '#4a78c0' },
        { u: 0.46, top: '#5f86cf', horizon: '#ffbfa6', bottom: '#241f5c', hemiGround: '#c993b8' },
        { u: 0.7, top: '#6f7fcb', horizon: '#ffc3a0', bottom: '#201a58', glowAmount: 0.7, sunLight: 3, hemi: 1.7, hemiGround: '#f0a9a0', fog: 0.0011 },
        { u: 0.88, top: '#c4b8e6', horizon: '#ffe0c6', bottom: '#8f86cc', hemi: 2, fog: 0.0022, clouds: 0 },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      dome: /* glsl */ `if (d.y < 0.0) { vec3 m = vec3(d.x, -d.y, d.z); float ms = max(dot(m, kSunDir), 0.0), nt = smoothstep(0.3, 0.46, kU) * smoothstep(0.93, 0.8, kU), day = smoothstep(0.03, 0.09, kU) * smoothstep(0.94, 0.88, kU);
        c += kSunColor * day * (1.0 - nt) * smoothstep(0.99955, 0.9997, ms) * 5.0; 
        float mo = smoothstep(0.9988, 0.9990, ms); c = mix(c, vec3(1.0, 0.97, 0.85) * (0.95 + 0.25 * kn(m * 60.0)), mo * nt); c += vec3(0.5, 0.5, 0.9) * pow(ms, 60.0) * 0.4 * nt;
        for (int i = 0; i < 2; i++) { float sc = i == 0 ? 80.0 : 170.0; vec3 g = d * sc, id = floor(g); float r = kh(id + float(i) * 13.0); c += vec3(0.95, 0.93, 1.0) * smoothstep(0.42, 0.0, length(fract(g) - 0.5)) * step(0.95, r) * nt * 1.5 * smoothstep(0.0, 0.12, -d.y); } }`,
      speed: [[0, 40], [0.12, 36], [0.4, 42], [0.7, 40], [0.86, 36], [1, 44]],
      gate: { kind: 'mirror', radius: 9, color: '#ffffff' },
    });
    const sky = sp.sky, uFold = { value: [0, 0, 0, A] as unknown as Float32Array }, fold = new Float32Array([0, 0, 0, A]); uFold.value = fold;
    const uWhere = { value: new Vector3(X0, ZF, 0) }, uSlip = { value: 0 }, uRise = { value: ends.enter === 'space' ? 0 : 1 }, uLine = { value: 0 }, uTwin = { value: new Vector3(0, -99, 0) }, uSplash = { value: 0 };
    const U = { uFold, uWhere, uSlip, uRise };

    // One look for the land and one for its reflection: the reflection turns to night and wanders.
    const HEAD = 'attribute vec4 aP; attribute vec4 aS; attribute vec3 aC;' + FOLD + 'varying float vA;';
    const put = (mir: boolean) => `{ float cr = cos(aP.w), sr = sin(aP.w); mat3 R = mat3(cr, 0.0, -sr, 0.0, 1.0, 0.0, sr, 0.0, cr);
      vec3 q = R * (transformed * aS.xyz * vec3(1.0, uRise, 1.0)), n = R * normalize(normal / aS.xyz); vec3 fl = vec3(0.0, 1.0, 0.0), fp = aP.xyz;
      ${mir ? `float w = aS.w * 6.283, k = uSlip; q.y = -q.y; n.y = -n.y; q.x += sin(w + kTime * 0.35) * q.y * 0.22 * k; q.z += cos(w * 3.0 + kTime * 0.27) * q.y * 0.2 * k; vec3 P = aP.xyz; P.y = 2.0 * (${PL.toFixed(2)}) - P.y; P.z += k * (22.0 + 26.0 * sin(w * 2.0)); P.x += k * 14.0 * sin(w * 5.0); q += P; q.y = min(q.y, ${PL.toFixed(2)});` : 'q += aP.xyz;'}
      foldIt(q, n); foldIt(fp, fl); vA = acos(clamp(fl.y, -1.0, 1.0)); transformed = q; vNormal = normalize((viewMatrix * vec4(n, 0.0)).xyz); vColor.rgb *= aC; }`;
    const LAMP = 'if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb * ';
    const landM = sky.matte({}, { rim: 0.22, grain: 0.35, grainSize: 5, grainY: 0.4, head: HEAD, vertex: put(false), fragment: LAMP + '0.75; gl_FragColor.rgb = mix(kSky(-kV), gl_FragColor.rgb, uRise);', uniforms: U });
    const mirM = sky.matte({ side: BackSide }, { rim: 0.3, head: HEAD, vertex: put(true), fragment: `if (vA > 0.3) discard; gl_FragColor.rgb = mix(gl_FragColor.rgb * vec3(0.93, 0.96, 1.0), gl_FragColor.rgb * vec3(0.36, 0.4, 0.95), uSlip * 0.9); ` + LAMP + '(0.5 + uSlip * 0.8); gl_FragColor.rgb = mix(kSky(-kV), gl_FragColor.rgb, uRise);', uniforms: U });

    const place = (g: BufferGeometry, list: Put[], size = 900, reach = 850, mirror = true) => {
      const by = new Map<number, Put[]>(); for (const p of list) { const k = Math.floor(p.at / size); by.get(k)?.push(p) ?? by.set(k, [p]); }
      const c = new Color();
      for (const [k, a] of by) {
        const ig = new InstancedBufferGeometry(); ig.index = g.index; for (const n of Object.keys(g.attributes)) ig.setAttribute(n, g.attributes[n]);
        const P = new Float32Array(a.length * 4), S = new Float32Array(a.length * 4), C = new Float32Array(a.length * 3);
        a.forEach((x, i) => { P.set([x.p.x, x.p.y, x.p.z, x.r ?? 0], i * 4); const s = Array.isArray(x.s) ? x.s : [x.s, x.s, x.s]; S.set([...s, noise2(x.p.x * 0.37, x.p.z * 0.31)], i * 4); c.set(x.c ?? '#ffffff').toArray(C, i * 3); });
        ig.setAttribute('aP', new InstancedBufferAttribute(P, 4)); ig.setAttribute('aS', new InstancedBufferAttribute(S, 4)); ig.setAttribute('aC', new InstancedBufferAttribute(C, 3));
        ig.instanceCount = a.length; ig.boundingSphere = new Sphere(new Vector3(), Infinity);
        for (const m of mirror ? [landM, mirM] : [landM]) { const o = new Mesh(ig, m as Material); o.frustumCulled = false; sp.add(o, [k * size, (k + 1) * size], reach); }
      }
    };

    // Peaks that stand straight up out of the glass, blue at the foot and lit rose at the head.
    const peaks = [0, 1, 2].map((v) => {
      const g = sheet(low ? 14 : 20, low ? 10 : 14, (u, t, o) => {
        const a = u * Math.PI * 2, rid = 1 - Math.abs(fbm(Math.cos(a) * 1.5 + v * 9, Math.sin(a) * 1.5, t * 1.1, 3)) * 1.5;
        const w = (1 - t) ** (0.55 + v * 0.18) * 0.42 * (0.72 + 0.45 * rid) + (t < 0.999 ? 0.012 : 0);
        o.set(Math.cos(a) * w + 0.1 * Math.sin(t * 2.6 + v), t * (1 + 0.0 * v), Math.sin(a) * w * 0.8 + 0.06 * Math.cos(t * 3 + v * 2));
      });
      return new Shape().add(g, {}, (p, n) => {
        const h = p.y + 0.1 * fbm(p.x * 7, p.y * 3, p.z * 7 + v, 2), c = col('#2d5a8c', '#c9688a', smooth(0.05, 0.5, h)).lerp(new Color('#ffb48f'), smooth(0.45, 0.75, h));
        c.lerp(new Color('#fff6ea'), smooth(0.66, 0.8, h + n.y * 0.16)); if (n.y > 0.42 && h < 0.5) c.lerp(new Color('#3f8f86'), 0.75);
        return c.multiplyScalar(0.7 + 0.4 * smooth(0, 0.35, p.y) + 0.16 * Math.sin(h * 60));
      }).build();
    });
    await ctx.breathe();
    // Half hoops. Only with their reflections are they whole.
    const hoop = (() => { const s = new Shape(); s.add(new TorusGeometry(1, 0.035, 8, low ? 30 : 48, Math.PI), {}, (p) => col('#fff3e2', '#ef6f5a', (Math.floor((Math.atan2(p.y, p.x) / Math.PI) * 14 + 0.001) % 2) ? 0.95 : 0)); for (const x of [-1, 1]) s.box(0.16, 0.03, 0.16, { p: [x, 0.015, 0] }, '#f6d9c4'); return s.build(); })();
    const tree = (() => { const s = new Shape(); s.cyl(0.035, 0.06, 0.5, { p: [0, 0.25, 0] }, '#5a3550', 5); s.ball(0.32, { p: [0, 0.72, 0], s: [1, 1.15, 1] }, (p) => col('#a83a5e', '#ff9d86', smooth(0.45, 1, p.y)), 1).ball(0.2, { p: [0.22, 0.5, 0.05] }, (p) => col('#a83a5e', '#ff9d86', smooth(0.45, 1, p.y)), 1); return s.build(); })();
    const cyp = (() => new Shape().lathe([[0.001, 0], [0.09, 0.03], [0.13, 0.25], [0.1, 0.6], [0.001, 1]], {}, (p) => col('#1f4a5e', '#5fae9b', p.y), 7).build())();
    await ctx.breathe();
    // A town of tall houses, lamps already lit in every window.
    const lampC = new Color(3.2, 1.75, 0.7), towns = [0, 1].map((v) => {
      const s = new Shape(), q = rng(90 + v);
      for (let i = 0; i < 17; i++) {
        const a = q() * 6.28, d = Math.sqrt(q()) * 34, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8, w = q.range(5, 8), h = q.range(8, 17) + Math.max(0, 14 - d * 0.6), wall = q.pick(['#fff1df', '#ffd9bf', '#e9d5e8', '#f7c3b0']), roof = q.pick(['#d9534f', '#38698f', '#7d4a86', '#e58a4e']), ry = q.range(-0.5, 0.5);
        const base = new Matrix4().makeRotationY(ry).setPosition(x, 0, z);
        s.add(boxG(w, h, w), base.clone().multiply(new Matrix4().makeTranslation(0, h / 2, 0)), (p) => new Color(wall).multiplyScalar(0.75 + 0.25 * smooth(0, h, p.y)));
        s.add(roofG(w * 0.82, w * 0.9), base.clone().multiply(new Matrix4().makeTranslation(0, h, 0)), roof);
        for (let f = 0; f < Math.floor(h / 4); f++) for (const k of [-1, 1]) { if (q() < 0.25) continue; s.add(boxG(1, 1.7, w + 0.24), base.clone().multiply(new Matrix4().makeTranslation(k * w * 0.23, 3 + f * 4, 0)), () => lampC); s.add(boxG(w + 0.24, 1.7, 1), base.clone().multiply(new Matrix4().makeTranslation(0, 3 + f * 4, k * w * 0.23)), () => lampC); }
      }
      s.lathe([[3.4, 0], [3, 30], [4.2, 31], [4.2, 33], [2.6, 34], [2.4, 40], [4, 41], [0.001, 54]], {}, (p) => (p.y > 34 && p.y < 40.5 ? lampC : col('#ffe9d6', '#d9534f', p.y > 40 ? 1 : 0)), 10);
      return s.build();
    });
    await ctx.breathe();

    // Where everything stands. `far` is metres from the line; the same place on the paper lands overhead once folded.
    const P: Put[][] = [[], [], []], hoops: Put[] = [], trees: Put[] = [], cyps: Put[] = [], tw: Put[][] = [[], []];
    const spot = (s: number, d: number) => { const p = tr.offFlat(clamp(s, 1, L - 1), d, 0); if (s > L) p.z -= s - L; p.y = PL - 0.3; return p; };
    const N = low ? 44 : 72;
    for (let i = 0; i < N; i++) {
      const s = lerp(170, L + 500, (i + r() * 0.8) / N), side = i % 2 ? 1 : -1, big = i % 5 === 0;
      let d = big ? r.range(230, 420) : r.range(75, 560); const inFold = s > 760;
      if (inFold && side === A) { const z = [r.range(D1 + 60, D1 + H1 - 50), r.range(D1 + H1 + 95, 900), r.range(D1 + H1 + 95, 640)][i % 3]; d = z; }
      const p = spot(s, side * d); if (tr.dist(p) < 55 || (s > L - 220 && Math.abs(d) < 170)) continue;
      const over = inFold && side === A, h = over ? r.range(42, d < D1 + H1 ? 62 : 104) : big ? r.range(150, 230) : r.range(45, 120) * (0.6 + d / 500);
      const fat = r.range(0.8, 1.25); P[i % 3].push({ p, r: r() * 6.28, s: [h * fat, h, h * fat], at: s }); p.y -= 2.5;
    }
    peaks.forEach((g, i) => place(g, P[i]));
    // The hoops the train rides through, then ones beside it.
    for (const [s, R] of [[250, 34], [330, 46], [430, 30], [545, 58], [640, 38], [1010, 66], [1120, 50]]) { const f = tr.at(s); hoops.push({ p: new Vector3(f.p.x, PL, f.p.z), r: Math.atan2(-f.fwd.x, -f.fwd.z), s: R, at: s }); }
    for (let i = 0; i < 12; i++) { const s = 280 + i * 62 + r() * 20, k = i % 2 ? 1 : -1, R = r.range(16, 34); hoops.push({ p: spot(s, k * (R + r.range(26, 90))), r: r() * 3.1, s: R, at: s }); }
    for (let i = 0; i < 16; i++) { const s = 1050 + i * 95; hoops.push({ p: spot(s, A * r.range(D1 + H1 + 30, 760)), r: r() * 3.1, s: r.range(24, 44), at: s }); }
    place(hoop, hoops, 700, 700);
    for (let i = 0; i < (low ? 160 : 300); i++) {
      const c = i % 25, s = lerp(150, L + 300, (Math.floor(i / 25) * 25 + 12) / 300 * (low ? 1.875 : 1)) + (c - 12) * r() * 9, k = Math.floor(i / 25) % 2 ? 1 : -1;
      const d = k * (Math.floor(i / 25) % 3 === 0 ? r.range(16, 60) : r.range(24, 120) + 0); const p = spot(s, d); if (tr.dist(p) < 15 || (s > L - 190 && Math.abs(d) < 140)) continue;
      (i % 3 ? trees : cyps).push({ p, r: r() * 6, s: i % 3 ? r.range(5, 12) : r.range(12, 24), at: s });
    }
    for (let i = 0; i < (low ? 100 : 200); i++) { const g = Math.floor(i / 10), s = 900 + g * (low ? 190 : 92) + r.range(-26, 26), c = [D1 + 60, D1 + H1 + 90, D1 + 120, 85][g % 4]; if (s > L - 190 && c < D1) continue; (i % 4 ? trees : cyps).push({ p: spot(s, A * (c + r.range(-34, 34))), r: r() * 6, s: i % 4 ? r.range(8, 17) : r.range(18, 34), at: s }); }
    place(tree, trees, 400, 620); place(cyp, cyps, 1100, 700);
    [[390, -95 * A], [700, 100 * A], [1250, A * 560], [1420, A * 470], [1560, A * 640], [1720, A * 540], [1880, A * 480], [2060, A * 590], [1650, A * 285], [1980, -A * 120], [2250, A * 520]].forEach(([s, d], i) => tw[i % 2].push({ p: spot(s, d), r: r() * 6, s: i > 1 && Math.abs(d) > 400 ? 1.15 : 0.9, at: s }));
    towns.forEach((g, i) => place(g, tw[i], 1100));
    await ctx.breathe();

    // The mirror itself: thin as breath, with salt lines drawn on it, and creases that light before they bend.
    {
      const xs: number[] = []; for (let x = -900; x < -D2; x += 60) xs.push(x); xs.push(-D2, -140, -70, 0, 60, 120); for (let i = 0; i <= 5; i++) xs.push(D1 + (H1 * i) / 5); for (let x = D1 + H1 + 60; x < 1100; x += 60) xs.push(x);
      const zs: number[] = []; for (let z = 700; z > -L - 900; z -= 20) zs.push(z);
      const pos = new Float32Array(xs.length * zs.length * 3), idx: number[] = [];
      zs.forEach((z, j) => xs.forEach((x, i) => { pos.set([X0 + x * A, PL, z], (j * xs.length + i) * 3); if (i && j) { const a = (j - 1) * xs.length + i - 1; idx.push(a, a + xs.length, a + 1, a + 1, a + xs.length, a + xs.length + 1); } }));
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(idx);
      const m = sky.shader({
        transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...U, uLine, uTwin, uSplash }, head: FOLD + 'varying vec3 vF; varying float vA; uniform float uLine, uSplash; uniform vec3 uTwin;',
        vertex: 'vF = wp; { vec3 n = vec3(0.0, 1.0, 0.0); foldIt(wp, n); vA = acos(clamp(n.y, -1.0, 1.0)); }',
        fragment: /* glsl */ `
          vec3 V = normalize(vKRay); float dist = length(vKRay); vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, V) > 0.0) N = -N;
          float gone = smoothstep(0.03, 0.3, vA); float x = (vF.x - uWhere.x) * uFold.w;
          // salt polygons
          vec2 q = vF.xz / 4.5; q += 0.35 * vec2(kn(vec3(q * 0.7, 1.0)), kn(vec3(q * 0.7, 8.0))); vec2 c = floor(q), f = fract(q); float a1 = 9.0, a2 = 9.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)); float h = kh(vec3(c + o, 3.0)); vec2 e = o + vec2(h, fract(h * 37.0)) * 0.8 + 0.1 - f; float l = dot(e, e); if (l < a1) { a2 = a1; a1 = l; } else if (l < a2) a2 = l; }
          float edge = sqrt(a2) - sqrt(a1), salt = smoothstep(0.09, 0.02, edge) * smoothstep(240.0, 30.0, dist);
          col = vec4(mix(kHorizon, vec3(1.0), 0.55), 0.05 + salt * 0.26);
          float shade = 0.62 + 0.42 * max(dot(N, kSunDir), 0.0) + 0.12 * sin(vF.z * 0.05);
          float t1 = fract(vF.z / 160.0 + x / 470.0), t2 = fract(vF.z / 160.0 - x / 470.0); float facet = (t1 < 0.5 ? 0.0 : 1.0) + (t2 < 0.5 ? 0.0 : 2.0);
          float fv = facet < 0.5 ? 0.0 : facet < 1.5 ? 0.62 : facet < 2.5 ? 0.3 : 1.0; fv = fv * 0.8 + 0.2 * smoothstep(0.0, 0.5, abs(t1 - 0.5));
          vec3 sheetC = mix(vec3(0.13, 0.1, 0.36), vec3(0.8, 0.24, 0.22), fv * 0.8 + 0.2 * shade); sheetC = mix(sheetC, vec3(1.0, 0.62, 0.42), smoothstep(0.5, 1.0, fv) * 0.75) * (0.8 + 0.25 * shade);
          sheetC *= 0.94 + 0.12 * kn(vec3(vF.xz * 0.6, 2.0)); col = mix(col, vec4(sheetC + salt * 0.12, 0.96), gone);
          // creases
          float L1 = abs(x - ${D1.toFixed(1)}), L2 = abs(x - ${(D1 + H1).toFixed(1)}), L3 = abs(x + ${D2.toFixed(1)});
          float dz = abs(fract(vF.z / 160.0 + x / 470.0) - 0.5) * 160.0, dz2 = abs(fract(vF.z / 160.0 - x / 470.0) - 0.5) * 160.0;
          float w = 0.5 + dist * 0.0035, ln = max(max(smoothstep(w, 0.0, L1), smoothstep(w, 0.0, L2)), max(smoothstep(w, 0.0, L3), step(${D1.toFixed(1)}, x) * 0.55 * max(smoothstep(w, 0.0, dz * 0.95), smoothstep(w, 0.0, dz2 * 0.95))));
          float run = smoothstep(-300.0, 200.0, (uWhere.z - vF.z) * -1.0 + uLine * 2600.0 - 300.0) * smoothstep(uWhere.y + 200.0, uWhere.y, vF.z);
          col = mix(col, vec4(1.0, 0.93, 0.78, 1.0), ln * run * step(0.001, uLine));
          // rings where the other train came through
          float rd = length((vF.xz - uTwin.xz) * vec2(1.0, 0.35)); float rp = pow(0.5 + 0.5 * sin(rd * 0.9 - kTime * 6.0), 6.0) * exp(-rd * 0.035) * uSplash; col = mix(col, vec4(1.0, 0.95, 0.9, 1.0), clamp(rp, 0.0, 0.9) * (1.0 - gone)); col.a *= uRise;`,
      });
      const o = sp.add(new Mesh(g, m)); o.frustumCulled = false; o.renderOrder = 5;
    }

    await ctx.breathe();
    // The other train.
    const twin = new Group(), CARS = low ? 6 : 8, uPale = { value: 0 };
    {
      const s = new Shape(), body = '#b8455a', trim = '#f0c27a', W = 1.5, LEN = 19.2;
      s.box(2.9, 0.24, LEN, { p: [0, 1.06, 0] }, '#5b3a3a').box(2.5, 0.5, LEN - 1, { p: [0, 0.72, 0] }, '#2a1f33');
      const roof = sheet(10, 1, (u, v, o) => { const a = Math.PI * u; o.set(-Math.cos(a) * 1.62, 3.72 + Math.sin(a) * 0.62, (v - 0.5) * (LEN + 0.3)); }); s.add(roof, {}, '#3b4a7a');
      for (const x of [-W, W]) {
        s.box(0.1, 0.95, LEN, { p: [x, 1.6, 0] }, body).box(0.12, 0.07, LEN, { p: [x, 2.09, 0] }, trim).box(0.12, 0.05, LEN, { p: [x, 1.3, 0] }, trim).box(0.1, 0.36, LEN, { p: [x, 3.58, 0] }, body).box(0.14, 0.06, LEN, { p: [x, 3.4, 0] }, trim);
        for (let i = 0; i <= 7; i++) s.box(0.12, 1.4, 0.34, { p: [x, 2.75, -LEN / 2 + 0.2 + (i * (LEN - 0.4)) / 7] }, body);
      }
      for (const z of [-1, 1]) { s.box(3, 2.7, 0.12, { p: [0, 2.4, (z * LEN) / 2] }, body).box(2.2, 0.6, 3.2, { p: [0, 0.4, z * 6.3] }, '#1c1626'); for (const x of [-0.9, 0.9]) for (const w of [-0.9, 0.9]) s.cyl(0.46, 0.46, 0.16, { p: [x, 0.42, z * 6.3 + w], r: [0, 0, Math.PI / 2] }, '#c9a06a', 12); }
      // seats, tables, and a lamp on each table
      const glow = new Color(3, 1.9, 0.85);
      for (let i = 0; i < 7; i++) { const z = -LEN / 2 + 0.2 + ((i + 0.5) * (LEN - 0.4)) / 7; s.box(2.6, 0.75, 0.16, { p: [0, 1.75, z - 1.2] }, '#a8433f'); for (const x of [-1.05, 1.05]) { s.box(0.7, 0.07, 0.9, { p: [x, 2.0, z] }, '#e8b98a').cyl(0.03, 0.03, 0.3, { p: [x, 2.18, z] }, trim, 5).cone(0.17, 0.2, { p: [x, 2.4, z] }, () => glow, 8); } }
      s.box(0.7, 0.05, LEN - 1, { p: [0, 3.95, 0] }, () => new Color(2.6, 1.7, 0.9));
      const cg = s.build(), gs = new Shape(); for (let i = 0; i < 7; i++) gs.add(new PlaneGeometry(2.7, 1.5), { p: [0, 2.72, -LEN / 2 + 0.2 + ((i + 0.5) * (LEN - 0.4)) / 7], r: [0, Math.PI / 2, 0] });
      const gg = gs.build(), gm = sky.shader({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uPale }, head: 'varying vec3 vP; uniform float uPale;', vertex: 'vP = position;', fragment: `float z = abs(fract((vP.z + ${(LEN / 2 - 0.2).toFixed(2)}) / ${((LEN - 0.4) / 7).toFixed(4)}) - 0.5) * 2.0; float d = length(vec2(z * 0.8, (vP.y - 2.45) * 0.9)); col = vec4(1.0, 0.5 + 0.2 * smoothstep(0.8, 0.0, d), 0.2, (0.28 + 0.6 * smoothstep(1.1, 0.0, d)) * (1.0 - uPale));` });
      const n = new Shape(); n.sphere(1.5, { p: [0, 2.4, -LEN / 2], s: [1, 0.95, 1.6] }, (p) => (p.y > 2.6 && p.y < 3.3 ? '#ffe9c0' : body), 16, 12).ball(0.42, { p: [0, 2.2, -LEN / 2 - 2.35] }, () => new Color(5, 4, 2.6), 2).torus(0.5, 0.09, { p: [0, 2.2, -LEN / 2 - 2.2] }, trim, 20);
      const ng = n.build();
      const m = sky.matte({ side: DoubleSide, transparent: true }, { rim: 0.3, uniforms: { uPale }, head: 'uniform float uPale;', fragment: 'if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb * 0.8; gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.97, 0.92), uPale); gl_FragColor.a = 1.0 - smoothstep(0.45, 0.95, uPale);' });
      for (let i = 0; i < CARS; i++) { const c = new Group(); c.add(new Mesh(cg, m), new Mesh(gg, gm)); if (!i) c.add(new Mesh(ng, m)); twin.add(c); }
      // The passenger. Always at the window across from yours, wherever you walk; and waves first.
      const who = new Shape(), ink = '#2a1838';
      who.lathe([[0.3, 0], [0.34, 0.25], [0.27, 0.6], [0.24, 0.78], [0.09, 0.9]], { s: [1, 1, 0.75] }, ink, 14).ball(0.17, { p: [0, 1.07, 0], s: [1, 1.18, 1] }, ink, 2).cyl(0.29, 0.31, 0.035, { p: [0, 1.17, 0] }, ink, 16).cyl(0.16, 0.18, 0.17, { p: [0, 1.26, 0] }, ink, 12);
      const arm = new Shape(); arm.beam(new Vector3(0, 0, 0), new Vector3(0, 0.3, 0.2), 0.1, ink).beam(new Vector3(0, 0.3, 0.2), new Vector3(0, 0.66, 0.14), 0.085, ink).ball(0.085, { p: [0, 0.72, 0.13], s: [0.6, 1.2, 1] }, ink, 1);
      const pm = sky.matte({}, { rim: 0.9, rimColor: '#ffbf7a', uniforms: { uPale }, head: 'uniform float uPale;', fragment: 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.97, 0.92), uPale);' });
      const man = new Group(), body2 = new Mesh(who.build(), pm), armM = new Mesh(arm.build(), pm); armM.position.set(0, 0.72, 0.26); man.add(body2, armM);
      const halo = new Mesh(new PlaneGeometry(3.4, 1.35), sky.shader({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uPale }, head: 'varying vec2 vP; uniform float uPale;', vertex: 'vP = position.xy;', fragment: 'float d = length(vP * vec2(0.62, 1.0)); col = vec4(1.0, 0.72, 0.36, smoothstep(1.1, 0.0, d) * 0.85 * (1.0 - uPale));' }));
      man.add(halo); halo.rotation.y = Math.PI / 2; halo.position.set(A * -0.55, 0.75, 0); twin.add(man);
      sp.add(twin);
      const roll = new Quaternion(), ax = new Vector3(0, 0, 1), off = new Vector3(), v = new Vector3(), B = -A;
      const pose = (g: { position: Vector3; quaternion: Quaternion }, s: number, u: number, time: number) => {
        // s: metres along the line; u: progress, a little later for each carriage behind
        const f = tr.at(clamp(s, 0, L)); if (s > L) f.p.addScaledVector(f.fwd, s - L); if (s < 0) f.p.addScaledVector(f.fwd, s);
        const own = smooth(0.27, 0.42, u) * (1 - smooth(0.6, 0.7, u)), up = smooth(0.585, 0.665, u), joined = smooth(0.915, 0.965, u);
        const x = B * (lerp(own * 16, 7.6, up) * (1 - joined) + own * 5 * Math.sin(u * 60)), dive = Math.sin(Math.PI * clamp(up)) * -9 - own * 6 * (1 - up);
        const y = lerp(2 * PL, 0, up) + dive * (1 - up) + smooth(0.6, 0.68, u) * (1 - joined) * 0.12 * Math.sin(time * 1.7 + s * 0.02) + 5 * bump(0.625, 0.65, 0.665, 0.7, u);
        const a = Math.PI * (1 - smooth(0.1, 0.95, up)) * -B + own * 0.25 * Math.sin(time * 0.5 + s * 0.012);
        g.quaternion.copy(f.quat).multiply(roll.setFromAxisAngle(ax, a)); g.position.copy(f.p).addScaledVector(f.right, x).addScaledVector(f.up, y);
      };
      sp.onTick((_, t) => {
        const slip = -70 * bump(0.27, 0.42, 0.55, 0.66, t.u); const lead = 40 * smooth(0.3, 0.5, t.u); twin.visible = t.u > 0.05 && t.u < 0.931;
        for (let i = 0; i < CARS; i++) { const c = twin.children[i], s = t.s + slip - (i + 0.5) * 20 + lead; pose(c, s, t.u + 0.012 - i * 0.0055, t.time); if (s < 60) c.visible = false; else c.visible = true; }
        // the passenger stands in the car that is level with the eye
        const back = v.copy(t.eye).sub(t.pos).dot(tr.at(t.s).fwd), sMan = t.s + clamp(back, -100, 0), k = Math.round((sMan - t.s - lead) / -20 - 0.5), car = twin.children[clamp(k, 0, CARS - 1)];
        const inCar = clamp(-(sMan - (t.s - (k + 0.5) * 20 + lead)), -8.6, 8.6); off.set(A * 0.95, 2.02, clamp(inCar - 2.6, -8.6, 8.6)); man.position.copy(off).applyQuaternion(car.quaternion).add(car.position); man.quaternion.copy(car.quaternion);
        man.visible = t.u > 0.3; armM.rotation.x = -0.1 + 0.42 * Math.sin(t.time * 6.5) * smooth(0.64, 0.7, t.u); 
        if (ends.enter === 'space') uRise.value = smooth(0.01, 0.085, t.u);
        uPale.value = smooth(0.89, 0.93, t.u);
        uTwin.value.copy(twin.children[clamp(Math.round((t.u - 0.62) * 180), 0, CARS - 1)].position); uSplash.value = bump(0.605, 0.62, 0.66, 0.73, t.u);
        fold[0] = smooth(0.41, 0.63, t.u); fold[1] = smooth(0.47, 0.74, t.u); fold[2] = smooth(0.76, 0.93, t.u); uWhere.value.z = t.pos.z; uSlip.value = smooth(0.25, 0.45, t.u); uLine.value = smooth(0.34, 0.46, t.u);
      });
    }

    // Quicksilver thrown up as it breaks the surface, and light in the white at the end.
    const veil: Puff[] = []; for (let s = L * 0.86; s < L; s += 18) for (const k of [-1, 1]) veil.push({ p: tr.off(s, k * r.range(16, 34), r.range(-10, 16)), size: r.range(14, 24), a: 0.5 * smooth(L * 0.85, L * 0.95, s), color: '#fff6ee' });
    puffs(sp, veil, { s: L, reach: 700, shade: '#f0dcd8' });
    motes(sp, { count: low ? 160 : 300, size: 0.05, color: '#fff2dd', color2: '#ffc2a8', box: 60, twinkle: 0.7, opacity: (u) => 0.8 * bump(0.05, 0.15, 0.85, 0.95, u), drift: [0.3, 0.25, 0.2] });
    Score.for(sp, { root: 49, scale: [0, 2, 4, 7, 9, 11], chords: [0, 3, 1, 4, 0, 2], tempo: 72, echo: 0.62, tune: [[4, 3], [6, 1], [5, 2], [3, 2], [null, 2], [3, 1], [5, 1], [7, 4]],
      keys: [{ u: 0, pad: 0.4, bright: 0.3 }, { u: 0.1, bell: 0.8, pad: 0.5, bright: 0.8 }, { u: 0.28, bell: 0.9, pad: 0.6, lead: 0.5, bright: 0.8 }, { u: 0.42, bell: 0.5, bass: 0.7, choir: 0.3, rumble: 0.3, bright: 0.5 }, { u: 0.6, choir: 0.8, bass: 0.8, rumble: 0.6, pad: 0.8, bright: 0.6 }, { u: 0.7, lead: 0.9, pluck: 0.7, pad: 0.8, choir: 0.5, bright: 0.9 }, { u: 0.9, lead: 0.7, choir: 0.9, bell: 0.8, pad: 0.8, bright: 1 }, { u: 1, pad: 0.4, bright: 0.4 }] });
    return sp;
  },
};
import { BoxGeometry, ConeGeometry } from 'three';
function boxG(w: number, h: number, d: number) { return new BoxGeometry(w, h, d); }
function roofG(rad: number, h: number) { return new ConeGeometry(rad, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0); }
export default def;
