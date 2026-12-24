// The Unfinished Bridge: a viaduct strides out across a canyon and simply stops. The train does not.
import { Color, DoubleSide, ExtrudeGeometry, Shape as Shape2, Vector3 } from 'three';
import { bump, col, fbm, flock, lerp, motes, noise2, PassageDef, Puff, puffs, ridge, rng, Score, seam, Shape, smooth, Space, terrain, Track, sheet } from '../kit';

const BAY = 40, FLOOR = -190;

/** Crisp rock: beds of different colour and hardness, upright joints, and light that catches every edge. Vertex colour only tints it. */
const ROCK = /* glsl */ `
float rkW(vec3 p){ return kn(p * 0.03) * 9.0 + kn(p * 0.11 + 4.0) * 2.0; }
vec2 rkH(vec3 p){ float y = (p.y + rkW(p)) / 2.8, id = floor(y), f = y - id, a = kh(vec3(id, 3.0, 7.0)), b = kh(vec3(id + 1.0, 3.0, 7.0));
  vec3 q = vec3(p.x, p.y * 0.2, p.z) * 0.2 + a * 7.0; float c = smoothstep(0.0, 0.16, abs(kn(q) * 2.0 - 1.0)), c2 = smoothstep(0.0, 0.2, abs(kn(q * 3.1 + 5.0) * 2.0 - 1.0));
  return vec2(mix(a, b, smoothstep(0.8, 1.0, f)) * 1.5 + c * 0.9 + c2 * 0.35 + kn(p * 2.3) * 0.22, c * (0.75 + 0.25 * c2)); }
vec3 rkC(vec3 p){ float y = (p.y + rkW(p) * 1.5) / 17.0, id = floor(y), f = y - id, h = kh(vec3(id, 1.0, 2.0)), g = kh(vec3(id + 1.0, 1.0, 2.0)); h = mix(h, g, smoothstep(0.93, 1.0, f));
  vec3 c = mix(vec3(0.34, 0.075, 0.06), vec3(0.62, 0.17, 0.085), smoothstep(0.0, 0.4, h)); c = mix(c, vec3(0.74, 0.3, 0.14), smoothstep(0.4, 0.8, h)); c = mix(c, vec3(0.84, 0.53, 0.3), smoothstep(0.86, 0.95, h)); float t = kh(vec3(floor((p.y + rkW(p)) / 2.8), 8.0, 1.0)); return mix(c, c * mix(vec3(0.72, 0.62, 0.7), vec3(1.25, 1.2, 1.1), t), 0.75) + vec3(0.12, 0.07, 0.03) * step(0.9, t); }
vec3 rkShade(vec3 lit, vec3 p, vec3 n, vec3 ray, float grass){ float d = length(ray), k = smoothstep(520.0, 40.0, d); vec2 h = rkH(p); vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h.x) * r1 + dFdy(h.x) * r2); vec3 b = normalize(abs(det) * n - g * k * 0.8 + n * 1e-9); float l = (0.38 + max(dot(b, kSunDir), 0.0) + 0.25 * b.y) / (0.38 + max(dot(n, kSunDir), 0.0) + 0.25 * n.y);
  vec3 c = rkC(p) * mix(0.86, 1.12, kn(p * 0.6)); float gr = smoothstep(0.66, 0.86, n.y + (kn(p * 0.4) - 0.5) * 0.3) * grass; c = mix(c, mix(vec3(0.3, 0.27, 0.07), vec3(0.62, 0.42, 0.17), kn(p * 0.08)) * (0.75 + 0.5 * kn(p * 1.7)), gr);
  return lit * c * 1.5 * mix(clamp(l, 0.35, 1.9), 1.0, gr * 0.7) * mix(1.0, mix(0.42, 1.0, h.y), k * (1.0 - gr)); }`;
const ROCKF = (grass = 1) => `{ vec3 wn = normalize((vec4(normal, 0.0) * viewMatrix).xyz); gl_FragColor.rgb = rkShade(gl_FragColor.rgb, vKW, wn, vKRay, ${grass.toFixed(1)}); }`;
const LAMPF = 'if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb;';

type Pose1 = { p: Vector3; r?: [number, number, number]; s?: number };
const def: PassageDef = {
  id: 'unfinished-bridge', title: 'The Unfinished Bridge', from: ['land', 'sea', 'under', 'void', 'sky'], to: ['sky', 'land', 'sea'], seconds: 62,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 11), hand = r.sign();
    const tr = new Track().go(170).go(300, { yaw: -34 * hand, bank: -4 * hand })
      // the bridge bends, so the window on the inside sees it run out ahead; the train sinks a breath, then lifts
      .go(330, { yaw: 98 * hand, bank: 7 * hand }).go(150, { pitch: -9, yaw: -8 * hand }).go(250, { pitch: 19, yaw: 8 * hand, bank: 8 * hand })
      .go(900, { yaw: 232 * hand, bank: 24 * hand, pitch: 5 }).go(240, { pitch: 8, yaw: 14 * hand }).go(260, { pitch: -18 }).go(150, { pitch: -5 });
    const L = tr.length, END = 700; // metres where the masonry stops
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.13, top: '#4c78b8', horizon: '#ffd9ae', bottom: '#c98f74', glow: '#ffb469', glowSize: 9, glowAmount: 0.55, sun: [hand * -0.75, 0.2, -0.65], sunColor: '#ffc98f', sunLight: 3.4, disc: 1, hemi: 1.25, hemiSky: '#b7c8ee', hemiGround: '#a8694f', fog: 0.00075, mist: 0.0035, mistY: FLOOR + 14, mistFall: 26, clouds: 0.8, stars: 0 },
        { u: 0.6, top: '#3f73bd', horizon: '#ffe3c0', fog: 0.0006 },
        { u: 0.86, top: '#4d80c4', horizon: '#ffeeda', bottom: '#e9d2c8', fog: 0.0008 },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 40], [0.2, 34], [0.3, 42], [0.6, 48], [1, 46]],
      rails: [[0, 'rails'], [(END + 6) / L, 'none']],
      gate: { kind: 'cloud', radius: 9, color: '#dfe4e8' },
      weather: [{ u: 0 }, { u: 0.85 }, { u: 0.95, frost: 0.4, spray: 0.4 }, { u: 1, spray: 0.4 }],
    });
    const sky = sp.sky;

    // The canyon: strata terraces, with a silver river far down.
    const C = new Vector3(), out = hand;
    { let n = 0; for (let s = 1160; s < 1940; s += 40) { C.add(tr.at(s).p); n++; } C.multiplyScalar(1 / n); } // centre of the climbing spiral
    // Another line was coming to meet this one, from the far rim. Its train has been waiting ever since.
    const other = (() => { const S = 1330, f = tr.at(S), fl = new Vector3(f.fwd.x, 0, f.fwd.z).normalize(), rt = new Vector3(-fl.z, 0, fl.x).multiplyScalar(out), dir = fl.clone().addScaledVector(rt, 0.42).normalize(), p = tr.offFlat(S, 0, 0).addScaledVector(rt, 44); p.y += 1; return { S, p, dir, end: p.clone().addScaledVector(dir, 470) }; })();
    const height = (x: number, z: number, nr: { d: number }) => {
      const river = Math.abs(x * 0.55 + z * 0.12 + fbm(x * 0.0018, z * 0.0018, 3, 3) * 260);
      const d = Math.min(nr.d, 400), wall = smooth(130, 300, d + fbm(x * 0.006, z * 0.006, 1, 4) * 90);
      let h = lerp(0, 1, wall) * (185 + ridge(x * 0.0016, z * 0.0016, 4) * 190);
      const step = 34, t = h / step, k = Math.floor(t); h = (k + smooth(0.55, 1, t - k)) * step; // terraces
      h += fbm(x * 0.02, z * 0.02, 0, 3) * 5 + 8 * smooth(30, 110, river);
      const dc = Math.hypot(x - C.x, z - C.z); h *= smooth(190, 330, dc) * 0.9 + 0.1;
      const sh = smooth(170, 40, -z) * smooth(260, 90, Math.abs(x)); // the shelf where the line comes out of the mist
      h = lerp(h, Math.max(h, other.p.y - 1.5 - FLOOR), smooth(130, 50, Math.hypot(x - other.end.x, z - other.end.z)));
      return lerp(FLOOR + h, Math.max(FLOOR + h, -3.2 - nr.d * 0.03), sh);
    };
    const rock = sky.matte({}, { rim: 0.12, headFrag: ROCK, fragment: ROCKF() });
    await terrain(sp, ctx, {
      mat: rock,
      height, width: 800, cell: 11, reach: 2200,
      color: (g) => new Color(1, 1, 1).multiplyScalar(0.8 + 0.3 * noise2(g.x * 0.05, g.y * 0.1 + g.z * 0.05)),
    });

    // One bay of the viaduct: pier, arch and parapet, cut from a single block of stone.
    const stone = (p: Vector3) => col('#d8b58c', '#a2705a', noise2(Math.floor(p.y / 2.2) * 3.1 + 0.2, Math.floor((p.z + (Math.floor(p.y / 2.2) % 2) * 2) / 4)) * 0.9).multiplyScalar(0.72 + 0.32 * smooth(-60, 0, p.y));
    const bay = (() => {
      const f = new Shape2(); const w = BAY / 2, pr = 6.5, a = w - pr;
      f.moveTo(-w, -0.7); f.lineTo(w, -0.7); f.lineTo(w, -26); f.lineTo(a, -26);
      f.absarc(0, -26, a, 0, Math.PI, false); f.lineTo(-w, -26); f.lineTo(-w, -0.7);
      const g = new ExtrudeGeometry(f, { depth: 6.4, bevelEnabled: false, curveSegments: 18 }); g.translate(0, 0, -3.2); g.rotateY(Math.PI / 2);
      const s = new Shape().add(g, {}, stone);
      s.box(7.4, 1, BAY, { p: [0, -0.9, 0] }, '#e8cda0');
      for (const x of [-3.4, 3.4]) { s.box(0.5, 0.7, BAY, { p: [x, -0.1, 0] }, '#cfa67e'); for (let i = 0; i < 10; i++) s.box(0.62, 0.9, 0.6, { p: [x, 0.05, -BAY / 2 + 2 + i * 4] }, '#edd5ab'); }
      return s.build();
    })();
    const pier = (() => {
      const s = new Shape(), H = -FLOOR - 20;
      for (let i = 0; i < 5; i++) { const h = H / 5, y = -26 - h * (i + 0.5) + 0.5, k = 1 + i * 0.13; s.box(6.4 * k, h, 13 * k, { p: [0, y, 0] }, stone); s.box(6.4 * k + 1.2, 1.4, 13 * k + 1.2, { p: [0, y - h / 2, 0] }, '#e6c79a'); }
      return s.build();
    })();
    const mat = sky.matte({}, { rim: 0.2, grain: 0.35, grainSize: 3 }), bays = [], piers = [];
    for (let s = 30; s < END; s += BAY) {
      const f = tr.at(s), e = tr.at(s + BAY / 2); if (s + BAY / 2 > END) break;
      bays.push({ p: f.p, q: f.quat, at: s }); if (s > 60) piers.push({ p: e.p, q: e.quat, at: s });
    }
    sp.scatter(bay, mat, bays, { reach: 1500 }); sp.scatter(pier, mat, piers, { reach: 1500 });

    const people: (Pose1 & { color?: string })[] = [];
    // Where the builders stopped: lone piers, each shorter, wrapped in scaffold with lamps still lit.
    const wood = new Shape();
    { const h = -FLOOR; for (const x of [-9, -4.6, 4.6, 9]) for (const z of [-10, 0, 10]) wood.box(0.45, h, 0.45, { p: [x, -h / 2, z] }, '#6e4a30');
      for (let y = 4; y < h; y += 9) { for (const x of [-9, 9]) wood.box(0.35, 0.35, 21, { p: [x, -y, 0] }, '#8a5f3c'); for (const z of [-10, 10]) wood.box(19, 0.35, 0.35, { p: [0, -y, z] }, '#8a5f3c'); wood.box(3.4, 0.2, 20, { p: [-7.2, -y, 0] }, '#a67a4c'); wood.beam(new Vector3(-9, -y, -10), new Vector3(-9, -y - 9, 10), 0.3, '#6e4a30').beam(new Vector3(9, -y, 10), new Vector3(9, -y - 9, -10), 0.3, '#6e4a30'); } }
    const scaffold = wood.build(), lamps: Puff[] = [], lone = [];
    // They go on where the bridge would have gone, close past the inside window; the outside window gets the scaffolds.
    for (let i = 0; i < 7; i++) for (const k of [1, -1]) {
      const s = END + 28 + i * 40, x = k * hand * -1 * (k > 0 ? 17 + i * 3.4 : 19 + i * 4), f = tr.at(s), p = tr.offFlat(s, x, 0); if (k < 0 && i > 4) continue;
      const tall = k > 0 ? 9 - i * 5.5 : 3 - i * 8 + (i % 2) * 9; p.y += tall - 5; lone.push({ p, q: f.quat, at: s });
      if (k < 0 ? i < 4 && i % 2 === 1 : i === 3) sp.mesh(scaffold, mat, { p: p.clone().add(new Vector3(0, 7, 0)), q: f.quat }, s, 1100);
      for (let j = 0; j < 4; j++) lamps.push({ p: p.clone().addScaledVector(f.right, (j % 2 ? 9.6 : -9.6)).add(new Vector3(0, 8 - j * 14, j % 2 ? 6 : -6)), size: 2.6, a: 0.95, color: '#ffb45e' });
    }
    // The crane, its hook still holding the next stone.
    { const s = new Shape(), e = tr.at(END - 30); s.box(1.2, 46, 1.2, { p: [0, 20, 0] }, '#5d3b2a').beam(new Vector3(0, 40, 0), new Vector3(0, 56, -52), 0.9, '#5d3b2a').beam(new Vector3(0, 43, 0), new Vector3(0, 30, 20), 0.8, '#5d3b2a').box(3, 3, 3, { p: [0, 28, 21] }, '#7b7168').beam(new Vector3(0, 56, -52), new Vector3(0, 6, -52), 0.16, '#22180f').box(5, 4, 7, { p: [0, 3, -52] }, stone); 
      sp.mesh(s.build(), mat, { p: e.p.clone().addScaledVector(e.right, 5.5).add(new Vector3(0, -3, 0)), q: e.quat }, END, 1600); }
    // The last men on the job, on the broken edge, holding up their lamps.
    { const e = tr.at(END - 8), l = []; for (let i = 0; i < 6; i++) l.push({ p: e.p.clone().addScaledVector(e.right, (i % 2 ? 1 : -1) * 6.6).addScaledVector(e.fwd, i * 2.2 - 8).add(new Vector3(0, -0.9, 0)), s: 1.15 }); const pl = []; for (const x of [-6.7, 6.7]) pl.push({ p: e.p.clone().addScaledVector(e.right, x).addScaledVector(e.fwd, -5).add(new Vector3(0, -1.2, 0)), q: e.quat }); sp.scatter(new Shape().box(3, 0.4, 20, {}, '#a67a4c').build(), mat, pl, {}); people.push(...l); }
    puffs(sp, lamps, { add: true, halo: true, s: END, near: 0.1, drift: 0 });
    await ctx.breathe();

    // The needle: a mile of leaning rock the train winds around, hollowed into rooms by whoever came before.
    const low = ctx.quality === 'low', deg = Math.PI * 2;
    const nestG = (() => { const s = new Shape(); s.torus(1.5, 0.42, { p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0] }, '#6b4a2e', 9).torus(1.75, 0.2, { p: [0.1, 0.1, 0], r: [Math.PI / 2, 0, 0.3] }, '#a07a48', 9);
      const crane = (x: number, z: number, k: number, up: number) => { s.ball(0.62 * k, { p: [x, 1.5 * k, z], s: [1.6, 0.9, 0.8] }, (p) => (p.x > x + 0.45 * k ? '#23263a' : '#ffffff'), 1).tube([new Vector3(x - 0.7 * k, 1.6 * k, z), new Vector3(x - 1.2 * k, 2.1 * k, z), new Vector3(x - 0.9 * k, (2.6 + up) * k, z), new Vector3(x - 1.25 * k, (3.1 + up) * k, z)], (t) => 0.2 * k * (1 - t * 0.5), { seg: 8, ring: 5, color: (p) => (p.y > (2.2 + up * 0.5) * k ? '#ffffff' : '#23263a') }).ball(0.17 * k, { p: [x - 1.28 * k, (3.12 + up) * k, z] }, '#e8402c', 1).cone(0.07 * k, 0.7 * k, { p: [x - 1.65 * k, (3.05 + up) * k, z], r: [0, 0, 1.5] }, '#d9b04a', 4); for (const d of [-0.12, 0.14]) s.box(0.06 * k, 1.1 * k, 0.06 * k, { p: [x + d, 0.6 * k, z] }, '#3a3038'); };
      crane(0.2, 0, 1, 0.3); crane(2.4, 0.9, 0.85, 0.9); for (const [x, z] of [[-0.6, 0.6], [-0.2, -0.8]]) s.ball(0.26, { p: [x, 0.6, z] }, '#c99a62', 0); return s.build(); })();
    const pineG = (() => { const s = new Shape(); s.tube([new Vector3(0, -0.5, 0), new Vector3(0.5, 1.6, 0.1), new Vector3(0, 3.2, 0), new Vector3(0.7, 5, 0.2)], (t) => 0.32 * (1 - t * 0.7), { seg: 6, ring: 5, color: '#4a2f28' }); for (const [x, y, z, r2] of [[1.7, 2.7, 0.3, 1.7], [-1.3, 3.7, -0.3, 1.6], [0.8, 5.2, 0.2, 1.9]]) s.ball(r2, { p: [x, y, z], s: [1.2, 0.34, 1] }, (p, n) => col('#1f4a3a', '#7fa04e', n.y * 0.6 + 0.4), 1); return s.build(); })();
    const doorG = (() => { // one wide, two tall, looking along +x
      const arch = (w: number, h: number) => { const f = new Shape2(); f.moveTo(-w / 2, 0); f.lineTo(w / 2, 0); f.lineTo(w / 2, h - w / 2); f.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); f.lineTo(-w / 2, 0); return f; }, s = new Shape(), o = arch(1.5, 2.35); o.holes.push(arch(1, 2)); const q = [0, Math.PI / 2, 0] as [number, number, number];
      s.add(new ExtrudeGeometry(o, { depth: 0.55, bevelEnabled: false, curveSegments: 5 }), { r: q, p: [-0.3, 0, 0] }, (p, n) => (n.x > 0.5 ? '#ffe3b4' : '#8a4a3a')); s.add(new ExtrudeGeometry(arch(1, 2), { depth: 0.02, bevelEnabled: false, curveSegments: 5 }), { r: q, p: [-0.25, 0, 0] }, (p) => new Color(2.6, 1.3, 0.42).multiplyScalar(1.15 - p.y * 0.28));
      s.box(0.7, 0.14, 1.9, { p: [0.05, -0.07, 0] }, '#f3d3a0').box(0.06, 2, 0.07, { p: [-0.2, 1, 0] }, '#4a2a22').box(0.06, 0.07, 1, { p: [-0.2, 1.15, 0] }, '#4a2a22'); for (const z of [-0.98, 0.98]) s.cyl(0.11, 0.13, 1.9, { p: [0.2, 0.95, z] }, '#f0cf9d', 6).box(0.4, 0.14, 0.36, { p: [0.18, 1.95, z] }, '#ffe3b4'); s.box(0.66, 0.2, 2.4, { p: [0.1, 2.42, 0] }, '#ffdcae'); return s.build(); })();
    const monkG = (() => { const s = new Shape(); s.lathe([[0.42, 0], [0.34, 0.7], [0.22, 1.3], [0.1, 1.45]], {}, '#ffffff', 7).cone(0.2, 0.5, { p: [0, 1.68, 0] }, '#ffffff', 6); return s.build(); })(), lanternG = new Shape().beam(new Vector3(0.1, 1.1, 0), new Vector3(0.55, 1.35, 0.1), 0.1, '#8a4a5a').cyl(0.15, 0.15, 0.3, { p: [0.62, 1.12, 0.1] }, () => new Color(4, 2.4, 0.9), 5).build();
    const litM = sky.matte({ side: DoubleSide }, { rim: 0.2, grain: 0.3, grainSize: 1.6, fragment: LAMPF }), monkM = sky.matte({}, { rim: 0.4, vertex: 'transformed.y += 0.09 * abs(sin(kTime * 3.0 + instanceMatrix[3].x * 3.0));', fragment: LAMPF });
    const cragM = sky.matte({ side: DoubleSide }, { rim: 0.15, headFrag: ROCK, fragment: ROCKF() }), nests: Pose1[] = [], pines: Pose1[] = [], ROBE = ['#b8324a', '#e8a23c', '#2f6f8a', '#f0e2cc', '#7a3f7f'];
    /** Bedded rock: hard layers jut, soft ones are worn back, and the whole is split by buttresses. */
    const crag = (H: number, base: number, taper: number, lean: number, sd: number, bed: number) => { const ax = (v: number) => [Math.sin(v * 3.4 + sd) * lean, Math.cos(v * 2.6 + sd) * lean * 0.7], rad = (a: number, v: number) => { const c = Math.cos(a), s = Math.sin(a), y = v * H + fbm(c * 1.3, s * 1.3, sd, 2) * bed * 0.9, k = Math.floor(y / bed), f = y / bed - k;
      const j = lerp(noise2(k * 7.7, sd), noise2((k + 1) * 7.7, sd), smooth(0.84, 0.98, f)); return base * (1 - v * taper) * (0.74 + 0.34 * j + 0.3 * fbm(c * 1.3 + sd, s * 1.3, v * 2, 3) + 0.22 * ridge(c * 2.2 + 9 + sd, s * 2.2 + v * 0.8, 3)); }; return { H, ax, rad }; };
    const cragGeo = (c: ReturnType<typeof crag>, nu: number, nv: number, foot: number) => new Shape().add(sheet(nu, nv, (u, v, o) => { const a = u * deg, vv = Math.min(1, v * 1.02), w = (v > 0.985 ? (1 - v) / 0.015 : 1) * c.rad(a, vv) + foot * smooth(0.16, 0, v), [x, z] = c.ax(vv); o.set(Math.cos(a) * w + x, vv * c.H, Math.sin(a) * w + z); }), {}, '#ffffff').build();
    {
      const H = 560, c = crag(H, 80, 0.55, 24, 0, 15); sp.mesh(cragGeo(c, low ? 52 : 84, low ? 100 : 190, 70), cragM, { p: [C.x, FLOOR - 4, C.z] });
      await ctx.breathe();
      await ctx.breathe();
      // the stair: one long ramp cut around it, with a parapet, lamps, and pilgrims going up
      const N = 560, T1 = 54, vAt = (i: number) => 0.12 + (i / N) * 0.82, aAt = (i: number) => (i / N) * T1, raw = Array.from({ length: N + 1 }, (_, i) => c.rad(aAt(i), vAt(i))), rp = raw.map((_, i) => { let m = 0; for (let j = -5; j <= 5; j++) m = Math.max(m, raw[Math.min(N, Math.max(0, i + j))]); return m; }).map((_, i, A) => { let m = 0; for (let j = -6; j <= 6; j++) m += A[Math.min(N, Math.max(0, i + j))]; return m / 13 + 2.6; });
      const on = (i: number, dr: number, dy = 0) => { const k = Math.min(N, Math.max(0, Math.round(i))), v = vAt(i), a = aAt(i), [x, z] = c.ax(v), R = rp[k] + dr; return new Vector3(C.x + x + Math.cos(a) * R, FLOOR - 4 + v * H + dy, C.z + z + Math.sin(a) * R); };
      const q = sheet(N, 4, (u, v, o) => { const j = Math.round(v * 4); o.copy(on(u * N, [-16, 1.6, 1.6, 0.6, -16][j], [0, 0, -1.3, -1.6, -7][j])); });
      sp.mesh(new Shape().add(q, {}, (p, n) => (n.y > 0.5 ? '#ffe0b0' : '#c98a62')).build(), litM);
      const posts = [], halo: Puff[] = []; for (let i = 2; i < N; i += 2) posts.push({ p: on(i, 1.3, 0.6), r: [0, -aAt(i), 0] as [number, number, number], s: (i % 14 === 0 ? [1, 3.4, 1] : [1, 1, 1]) as [number, number, number] });
      sp.scatter(new Shape().box(0.4, 1.2, 0.4, {}, '#8a5236').box(0.16, 0.18, 5.2, { p: [0, 0.5, 0] }, '#f0cf9d').build(), litM, posts);
      for (let i = 14; i < N; i += 14) halo.push({ p: on(i, 1.3, 3.2), size: 3.2, a: 1, color: '#ffc36b' });
      // rooms behind the stair, and doors for something taller
      const doors: (Pose1 & { s: number })[] = []; for (let i = 6; i < N - 4; i += low ? 8 : 4) { const big = i % 60 < 4, k = big ? r.range(7, 10) : r.range(2.4, 4.4), a = aAt(i) + r.range(-0.03, 0.03), y0 = vAt(i) * H + (big || r() < 0.4 ? 0.1 : r.range(6, 30)), v = (y0 + k) / H; if (v > 0.93) continue; const [x, z] = c.ax(v); let R = 0; for (const d of [-0.4, 0, 1, 2]) for (const w of [-0.8, 0, 0.8]) R = Math.max(R, c.rad(a + (w * k) / 60, (y0 + d * k) / H)); R -= k * 0.12;
        const p = new Vector3(C.x + x + Math.cos(a) * R, FLOOR - 4 + y0, C.z + z + Math.sin(a) * R); doors.push({ p, r: [0, -a, 0], s: k }); if (big) halo.push({ p: p.clone().add(new Vector3(Math.cos(a) * 2, k * 1.2, Math.sin(a) * 2)), size: k * 1.6, a: 0.5, color: '#ff9a48' }); }
      await ctx.breathe(); sp.scatter(doorG, litM, doors); puffs(sp, halo, { add: true, halo: true, near: 0.1, drift: 0 });
      const mk = []; for (let i = 8; i < N; i += low ? 10 : 6) { const j = i + r.range(-2, 2); mk.push({ p: on(j, r.range(-0.6, 0.6), 0), r: [0, -aAt(j) + r.range(-0.5, 0.5), 0] as [number, number, number], s: r.range(1.35, 1.7), color: r.pick(ROBE) }); }
      people.push(...mk);
      for (let i = 0; i < 30; i++) { const j = 60 + i * 16; if (i % 3 === 1 || (i % 3 && !low)) nests.push({ p: on(j, 1.2, -0.4).add(new Vector3(0, r.range(9, 26), 0)), r: [0, r() * 6, 0], s: 1.5 }); }
      const led = nests.map((n) => ({ p: n.p.clone().addScaledVector(new Vector3(n.p.x - C.x, 0, n.p.z - C.z).normalize(), -4).add(new Vector3(0, -1.6, 0)), r: [0, r() * 6, 0] as [number, number, number], s: [8, 1.9, 6.5] as [number, number, number] }));
      sp.scatter(new Shape().ball(1, {}, '#ffffff', 2).build(), cragM, led);
    }
    await ctx.breathe();
    // Sea stacks beside the outer window, where the cranes nest at the height of the train.
    for (const [i, [s0, d, w]] of ([[1545, 74, 30], [1690, 62, 24], [1835, 84, 34], [1985, 66, 26], [2130, -88, 32], [2230, 78, 28]] as number[][]).entries()) {
      const p = tr.offFlat(s0, out * d, 0), H = p.y - FLOOR + [34, 42, 30, 14, -3, 4][i], c = crag(H, w, 0.35, 5, i * 3.1 + 2, 11), top = c.rad(0, 1); p.y = FLOOR - 2; sp.mesh(cragGeo(c, low ? 22 : 34, low ? 36 : 64, 24), cragM, { p }, s0, 900); await ctx.breathe();
      const [ax, az] = c.ax(1); for (let j = 0; j < (low ? 5 : 9); j++) { const a = j * 0.7 + i, R = c.rad(a, 1) * (0.35 + 0.5 * ((j * 0.618) % 1)), q = new Vector3(p.x + ax + Math.cos(a) * R, p.y + H - 0.4, p.z + az + Math.sin(a) * R); if (j % 3 === 0) pines.push({ p: q, r: [0, r() * 6, 0], s: r.range(1.6, 2.6) }); else nests.push({ p: q, r: [0, r() * 6, 0], s: r.range(1.7, 2.3) }); } void top;
    }
    sp.scatter(nestG, litM, nests); sp.scatter(pineG, litM, pines);
    // The other bridge, and its waiting train.
    { const { p, dir, S } = other, yaw = Math.atan2(-dir.x, -dir.z), at = (d: number, x = 0, y = 0) => p.clone().addScaledVector(dir, d).add(new Vector3(-dir.z * x, y, dir.x * x)), b = [], ps = []; for (let i = 0; i < 12; i++) { b.push({ p: at(22 + i * BAY), r: [0, yaw, 0] as [number, number, number] }); const y = at(42 + i * BAY); ps.push({ p: y.add(new Vector3(0, 26 * ((y.y - FLOOR) / 190 - 1), 0)), r: [0, yaw, 0] as [number, number, number], s: [1, (y.y - FLOOR) / 190, 1] as [number, number, number] }); }
      sp.scatter(bay, mat, b.map((x) => ({ ...x, at: S })), { reach: 900 }); sp.scatter(pier, mat, ps.map((x) => ({ ...x, at: S })), { reach: 900 });
      const s = new Shape(), glow = () => new Color(3, 1.9, 0.8); for (let i = 0; i < 6; i++) { const z = -14 - i * 19.4, c = i % 2 ? '#1f6a6a' : '#2a7f78'; s.box(2.9, 2.7, 18.4, { p: [0, 2.35, z] }, c).box(3.1, 0.4, 18.8, { p: [0, 3.95, z] }, '#f0dcb0').box(2.2, 0.3, 18.6, { p: [0, 4.25, z] }, '#7a3a3a').box(2.4, 0.7, 15, { p: [0, 0.6, z] }, '#2a2024').box(3, 0.16, 18.5, { p: [0, 1.7, z] }, '#e8b95a'); for (let j = 0; j < 7; j++) s.box(3, 1.15, 1.7, { p: [0, 2.75, z - 7.6 + j * 2.53] }, glow); }
      s.sphere(1.45, { p: [0, 2.3, -4.6], s: [1, 1, 1.3] }, '#2a7f78', 10, 8).ball(0.45, { p: [0, 2.3, -2.7] }, () => new Color(6, 4.6, 2.8), 1); sp.mesh(s.build(), litM, { p: at(0, 0, 0.1), r: [0, yaw + Math.PI, 0] }, S, 900);
      for (let i = 0; i < 16; i++) people.push({ p: at(4 + i * (i > 6 ? 5 : 1.1), (i % 2 ? -1 : 1) * (i > 6 ? 2.6 : 0.6 + (i % 3) * 1), 0.3), r: [0, yaw + (i % 2) * 2, 0], s: 1.35 });
      puffs(sp, [{ p: at(0, 0, 2.6), size: 9, a: 1, color: '#ffe0a0' }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ p: at(14 + i * 19.4, 0, 3), size: 11, a: 0.35, color: '#ffa850' }))], { add: true, halo: true, near: 0.05, drift: 0, s: S });
    }
    sp.scatter(monkG, monkM, people.map((x, i) => ({ ...x, color: ROBE[(i * 7) % 5] }))); sp.scatter(lanternG, monkM, people);
    await ctx.breathe();

    // Falls that pour off the rim and turn to mist before they land.
    const fall = sheet(8, 26, (u, v, o) => { const x = u * 2 - 1; o.set(x * (9 + v * 16), -v * 215 + 3 * (1 - Math.abs(x)), Math.sqrt(v) * 26 + (1 - x * x) * (3 + v * 9)); });
    const fm = sky.shader({ transparent: true, depthWrite: false, side: 2, head: 'varying vec3 vF;', vertex: `vF = vec3(position.x / (9.0 + 16.0 * clamp(-position.y / 215.0, 0.0, 1.0)), position.y, instanceMatrix[3].x); wp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;`,
      fragment: `float v = clamp(-vF.y / 215.0, 0.0, 1.0), x = vF.x, fall = sqrt(v) * 9.0; float a = kn(vec3(x * 5.0, fall * 0.9 - kTime * 0.8, vF.z)), b = kn(vec3(x * 15.0, fall * 1.7 - kTime * 1.7, vF.z + 5.0)), c = kn(vec3(x * 34.0, fall * 3.0 - kTime * 2.6, 9.0)); float n = a * 0.5 + b * 0.32 + c * 0.18;
        float e = 1.0 - smoothstep(0.35, 0.95, abs(x) + (a - 0.5) * 0.7); float al = e * smoothstep(0.22 + v * 0.18, 0.72 + v * 0.1, n + 0.22) * smoothstep(1.0, 0.55, v) * smoothstep(0.0, 0.012, v); float l = 0.62 + 0.55 * n + 0.2 * (1.0 - abs(x)) - 0.25 * smoothstep(0.55, 0.3, b);
        col = vec4(mix(vec3(0.5, 0.62, 0.82), vec3(1.0, 0.97, 0.92), clamp(l, 0.0, 1.0)) * (0.6 + 0.5 * kSunColor), al * 0.95);` });
    const falls = [], spray: Puff[] = [];
    for (let s = 260; s < 1500; s += 115) for (const k of [-1, 1]) {
      if (r() < 0.35) continue; const f = tr.at(s), rt = new Vector3(-f.fwd.z, 0, f.fwd.x);
      let q = new Vector3(), ok = 0; for (let d = 120; d < 420; d += 8) { q = f.p.clone().addScaledVector(rt, k * d); const h = height(q.x, q.z, tr.near(q.x, q.z)); if (h > FLOOR + 150) { ok = h; break; } }
      if (!ok || Math.hypot(q.x - C.x, q.z - C.z) < 230) continue; q.y = ok - 6;
      falls.push({ p: q.addScaledVector(rt, -k * 14), r: [0, Math.atan2(-k * rt.x, -k * rt.z), 0] as [number, number, number], s: r.range(0.8, 1.3), at: s });
      for (let j = 0; j < 3; j++) spray.push({ p: q.clone().add(new Vector3(r.range(-10, 10), -190 + j * 26, r.range(-10, 10))).addScaledVector(rt, -k * (26 - j * 4)), size: 40 - j * 9, a: 0.62 - j * 0.14, color: '#fff4e4' });
    }
    if (falls.length) sp.scatter(fall, fm, falls, { reach: 1400 });
    puffs(sp, spray, {});

    // Clouds: a broken shelf at the height where the train levels out, thick at the door.
    const heap = (sd: number, det: number, n: number) => { const q = rng(sd), sh = new Shape(); for (let i = 0; i < n; i++) { const t = i / (n - 1), a = i * 2.4 + q(), d = Math.sqrt(t) * 1.05, k = (0.62 - 0.34 * t) * q.range(0.85, 1.2); sh.ball(k, { p: [Math.cos(a) * d * 1.35, (1 - t) * 0.5 + q() * 0.14 + (i % 4 === 1 ? 0.35 : 0), Math.sin(a) * d * 0.9] }, '#ffffff', det); } const g = sh.build(), P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) if (P.getY(i) < -0.05) P.setY(i, -0.05 + (P.getY(i) + 0.05) * 0.22); return g; };
    const cm = sky.shader({ head: 'varying vec3 vN; varying float vH;', vertex: 'mat4 im = instanceMatrix; vec3 q = position + normal * (abs(kn(position * 4.2 + im[3].xyz) * 2.0 - 1.0) - 0.4) * 0.24; wp = (modelMatrix * im * vec4(q, 1.0)).xyz; vN = normalize(mat3(im) * normal); vH = position.y;',
      fragment: `vec3 V = normalize(vKRay); float d = length(vKRay); vec3 q = vW * 0.11; vec3 dn = vec3(kn(q), kn(q + 17.0), kn(q + 41.0)) - 0.5 + 0.55 * (vec3(kn(q * 2.6), kn(q * 2.6 + 17.0), kn(q * 2.6 + 41.0)) - 0.5) + 0.25 * (vec3(kn(q * 6.5), kn(q * 6.5 + 17.0), kn(q * 6.5 + 41.0)) - 0.5); vec3 N = normalize(normalize(vN) + dn * 1.15 * smoothstep(900.0, 90.0, d)); float b0 = kn(q * 1.4 + 3.0); float l = smoothstep(-0.25, 0.85, dot(N, kSunDir)), h = smoothstep(-0.1, 0.95, vH);
        vec3 c = mix(vec3(0.25, 0.27, 0.52), vec3(0.5, 0.5, 0.76), h); c = mix(c, vec3(0.92, 0.58, 0.42), smoothstep(0.0, 0.55, l) * (0.35 + 0.4 * h)); c = mix(c, vec3(0.98, 0.84, 0.68), smoothstep(0.5, 1.0, l)); c *= mix(0.9, 1.04, b0); float e = 1.0 - max(dot(N, -V), 0.0); c += kSunColor * pow(max(dot(V, kSunDir), 0.0), 5.0) * pow(e, 3.0) * 0.8;  col = vec4(c, 1.0);` });
    const top = tr.end.y, puffy = (list: Pose1[], det: number, n: number, o = {}) => { for (const k of [0, 1]) sp.scatter(heap(ctx.seed * 3 + k + det, det, n), cm, list.filter((_, i) => i % 2 === k), o); };
    { const list: Pose1[] = []; for (let i = 0; i < (low ? 26 : 50); i++) { const s = r.range(900, L), a = r() * 6.28, d = r.range(150, 900), p = tr.at(s).p.clone().add(new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)); p.y = top + r.range(-80, 25) + d * 0.05; const z = r.range(30, 85); if (tr.dist(p) > z * 2.2 + 12) list.push({ p, s: z, r: [0, r() * 6, 0] }); } puffy(list, 1, 10); }
    { // Close to the glass at the end: piled, sunlit heads of cloud on both sides.
      const n = low ? 22 : 32, list: (Pose1 & { at: number })[] = []; for (let i = 0; i < n; i++) { const s = lerp(L * 0.78, L - 14, (i + r()) / n), z = r.range(8, 17) * (i % 6 ? 1 : 1.8), p = tr.offFlat(s, (i % 2 ? 1 : -1) * (z * 2.1 + r.range(8, 40)), r.range(-15, 3)); if (tr.dist(p) > z * 2 + 7) list.push({ p, s: z, r: [0, r() * 6, 0], at: s }); }
      for (const k of [0, 1]) sp.scatter(heap(ctx.seed * 5 + k, low ? 1 : 2, 12), cm, list.filter((_, i) => (i >> 1) % 2 === k), { reach: 260, group: 200 }); }
    const veil: Puff[] = [];
    for (let s = L * 0.84; s < L; s += 34) veil.push({ p: tr.off(s, r.sign() * r.range(22, 44), r.range(-18, 12)), size: r.range(12, 22), a: 0.3 });
    puffs(sp, veil, { s: L, reach: 900 });

    // Cranes that take off from the last pier and keep the train company.
    const bird = new Shape(); bird.add(sheet(8, 2, (u, v, o) => { const x = (u - 0.5) * 2; o.set(x * 2.6, 0, (v - 0.5) * (0.95 - Math.abs(x) * 0.6) + Math.abs(x) * 0.35); }), {}, (p) => col('#ffffff', '#2c2f3d', smooth(1.7, 2.3, Math.abs(p.x)))).cone(0.2, 2.6, { r: [-Math.PI / 2, 0, 0], p: [0, 0, -0.6] }, '#fff7ee', 5).cone(0.09, 1.3, { r: [-Math.PI / 2, 0, 0], p: [0, 0.05, -2.2] }, '#f05b3c', 4);
    const birdG = bird.build();
    flock(sp, { geo: birdG, count: ctx.quality === 'low' ? 26 : 44, spread: [26, 9, 40], flap: 0.55, beat: 4.2, seed: ctx.seed, s: [END - 260, L],
      at: (t, p, l) => { const lead = smooth(END - 60, END + 200, t.s), s = lerp(END + 40, t.s + 24, lead), f = tr.at(Math.min(L, s)); p.copy(f.p).addScaledVector(f.right, -hand * (34 + 12 * Math.sin(t.time * 0.2))); p.y += lerp(-46, 6 + 5 * Math.sin(t.time * 0.31), lead); l.copy(p).add(f.fwd); } });

    // A second flight, from the nests, takes the other window to the end.
    flock(sp, { geo: birdG, count: low ? 14 : 26, spread: [16, 7, 34], flap: 0.5, beat: 3.8, size: [1, 1.6], seed: ctx.seed + 3, s: [1500, L], at: (t, p, l) => { const k = smooth(1560, 1800, t.s), s = lerp(1690, t.s + 14, k), f = tr.at(Math.min(L, s)); p.copy(f.p).addScaledVector(f.right, out * (30 + 8 * Math.sin(t.time * 0.23))); p.y += lerp(-20, 3 + 4 * Math.sin(t.time * 0.27), k); l.copy(p).add(f.fwd); } });

    Score.for(sp, { root: 50, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 4, 1, 5, 3, 0], tempo: 84, tune: [[4, 2], [5, 1], [7, 3], [4, 2], [2, 4], [1, 2], [2, 1], [4, 5], [null, 4]],
      keys: [{ u: 0, wind: 0.2, pad: 0.4, bright: 0.3 }, { u: 0.12, pluck: 0.8, pad: 0.6, bass: 0.5, wind: 0.2, bright: 0.7 }, { u: 0.27, pluck: 0.9, drum: 0.5, bass: 0.6, pad: 0.5, bright: 0.8 }, { u: 0.3, wind: 0.7, bright: 0.5 }, { u: 0.36, lead: 0.9, choir: 0.5, pad: 0.8, bass: 0.6, wind: 0.4, bright: 0.9 }, { u: 0.8, lead: 0.9, choir: 0.8, pad: 0.8, pluck: 0.5, bass: 0.6, wind: 0.4, bright: 1 }, { u: 1, pad: 0.4, wind: 0.5, bright: 0.3 }] });
    motes(sp, { count: 300, size: 0.05, color: '#ffe2b0', box: 60, opacity: (u) => 0.7 * bump(0.05, 0.15, 0.8, 0.95, u), drift: [1, -0.2, 0.5] });
    return sp;
  },
};
export default def;
