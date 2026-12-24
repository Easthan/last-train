// The Unfinished Bridge: a viaduct strides out across a canyon and simply stops. The train does not.
import { ExtrudeGeometry, Shape as Shape2, Vector3 } from 'three';
import { bump, cloudGeo, cloudMat, col, fbm, flock, lerp, motes, noise2, PassageDef, Puff, puffs, ridge, rng, Score, seam, Shape, smooth, Space, terrain, Track, sheet } from '../kit';

const BAY = 40, FLOOR = -190;

const def: PassageDef = {
  id: 'unfinished-bridge', title: 'The Unfinished Bridge', from: ['land', 'sea', 'under', 'void', 'sky'], to: ['sky', 'land', 'sea'], seconds: 62,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 11), hand = r.sign();
    const tr = new Track().go(160).go(420, { yaw: 24 * hand }).go(200)
      // the bridge ends about here; the train sinks a breath, then lifts
      .go(130, { pitch: -4 }).go(260, { pitch: 14, yaw: 14 * hand, bank: 8 * hand })
      .go(900, { yaw: 250 * hand, bank: 24 * hand, pitch: 5 }).go(240, { pitch: 8, yaw: 20 * hand }).go(260, { pitch: -18 }).go(120, { pitch: -5 });
    const L = tr.length, END = 740; // metres where the masonry stops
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
    const needle = tr.at(tr.length * 0.62), C = new Vector3();
    { let n = 0; for (let s = 1120; s < 1900; s += 40) { C.add(tr.at(s).p); n++; } C.multiplyScalar(1 / n); } // centre of the climbing spiral
    void needle;
    const strata = ['#8f3f34', '#b9583d', '#d98a55', '#efc48a', '#c4694a', '#7f3a3a', '#e3a56c', '#f3d9ac'];
    const height = (x: number, z: number, nr: { d: number }) => {
      const river = Math.abs(x * 0.55 + z * 0.12 + fbm(x * 0.0018, z * 0.0018, 3, 3) * 260);
      const d = Math.min(nr.d, 400), wall = smooth(130, 300, d + fbm(x * 0.006, z * 0.006, 1, 4) * 90);
      let h = lerp(0, 1, wall) * (185 + ridge(x * 0.0016, z * 0.0016, 4) * 190);
      const step = 34, t = h / step, k = Math.floor(t); h = (k + smooth(0.55, 1, t - k)) * step; // terraces
      h += fbm(x * 0.02, z * 0.02, 0, 3) * 5 + 8 * smooth(30, 110, river);
      const dc = Math.hypot(x - C.x, z - C.z); h *= smooth(190, 330, dc) * 0.9 + 0.1;
      const sh = smooth(170, 40, -z) * smooth(260, 90, Math.abs(x)); // the shelf where the line comes out of the mist
      return lerp(FLOOR + h, Math.max(FLOOR + h, -3.2 - nr.d * 0.03), sh);
    };
    const rock = sky.matte({}, { rim: 0.2, grain: 0.75, grainSize: 9, grainY: 0.35 });
    await terrain(sp, ctx, {
      mat: rock,
      height, width: 800, cell: 9, reach: 2200,
      color: (g) => {
        const b = (g.y + fbm(g.x * 0.01, g.z * 0.01, 2, 2) * 9) / 13, i = Math.floor(b), c = col(strata[((i % 8) + 8) % 8], strata[(((i + 1) % 8) + 8) % 8], smooth(0.7, 1, b - i));
        if (g.ny > 0.82) c.lerp(col('#8c8a4e', '#d9b877', noise2(g.x * 0.03, g.z * 0.03)), 0.75 * smooth(0.82, 0.95, g.ny));
        return c.multiplyScalar(0.82 + 0.3 * noise2(g.x * 0.05, g.y * 0.2 + g.z * 0.05));
      },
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

    // Where the builders stopped: lone piers, each shorter, wrapped in scaffold with lamps still lit.
    const wood = new Shape();
    { const h = -FLOOR; for (const x of [-9, -4.6, 4.6, 9]) for (const z of [-10, 0, 10]) wood.box(0.45, h, 0.45, { p: [x, -h / 2, z] }, '#6e4a30');
      for (let y = 4; y < h; y += 9) { for (const x of [-9, 9]) wood.box(0.35, 0.35, 21, { p: [x, -y, 0] }, '#8a5f3c'); for (const z of [-10, 10]) wood.box(19, 0.35, 0.35, { p: [0, -y, z] }, '#8a5f3c'); wood.box(3.4, 0.2, 20, { p: [-7.2, -y, 0] }, '#a67a4c'); wood.beam(new Vector3(-9, -y, -10), new Vector3(-9, -y - 9, 10), 0.3, '#6e4a30').beam(new Vector3(9, -y, 10), new Vector3(9, -y - 9, -10), 0.3, '#6e4a30'); } }
    const scaffold = wood.build(), lamps: Puff[] = [], lone = [];
    for (let i = 0; i < 7; i++) {
      const s = END + 24 + i * 46, f = tr.at(Math.min(s, L)), drop = 14 + i * i * 4.2 + 8;
      const straight = tr.at(END); const p = straight.p.clone().addScaledVector(straight.fwd, 24 + i * 46); p.y = straight.p.y - drop;
      lone.push({ p, q: straight.quat, at: s }); void f;
      if (i < 4) sp.mesh(scaffold, mat, { p: p.clone().add(new Vector3(0, i ? -10 : 9, 0)), q: straight.quat }, s, 1300);
      for (let k = 0; k < 5; k++) lamps.push({ p: p.clone().addScaledVector(straight.right, k % 2 ? 9.6 : -9.6).add(new Vector3(0, -k * 18 - 6, 0)), size: 2.6, a: 0.95, color: '#ffb45e' });
    }
    sp.scatter(pier, mat, lone.map((l) => ({ ...l, p: l.p.clone().add(new Vector3(0, 26, 0)) })), { reach: 1500 });
    // The crane, its hook still holding the next stone.
    { const s = new Shape(), e = tr.at(END - 30); s.box(1.2, 46, 1.2, { p: [0, 20, 0] }, '#5d3b2a').beam(new Vector3(0, 40, 0), new Vector3(0, 56, -52), 0.9, '#5d3b2a').beam(new Vector3(0, 43, 0), new Vector3(0, 30, 20), 0.8, '#5d3b2a').box(3, 3, 3, { p: [0, 28, 21] }, '#7b7168').beam(new Vector3(0, 56, -52), new Vector3(0, 6, -52), 0.16, '#22180f').box(5, 4, 7, { p: [0, 3, -52] }, stone); 
      sp.mesh(s.build(), mat, { p: e.p.clone().addScaledVector(e.right, 5.5).add(new Vector3(0, -3, 0)), q: e.quat }, END, 1600); }
    puffs(sp, lamps, { add: true, halo: true, s: END, near: 0.1, drift: 0 });
    await ctx.breathe();

    // The needle: a mile of leaning rock the train winds around, hollowed into windows by whoever came before.
    {
      const H = 560, g = sheet(56, 120, (u, v, o) => {
        const a = u * Math.PI * 2, y = v * H, k = Math.floor(v * 17 + fbm(Math.cos(a), Math.sin(a), 4, 2) * 1.4), w = 78 * (1 - v * 0.6) * (1 + 0.3 * fbm(Math.cos(a) * 1.2, Math.sin(a) * 1.2, v * 2.2, 3)) * (0.86 + 0.26 * noise2(k * 7.7, 3)) * (0.9 + 0.22 * ridge(Math.cos(a) * 2.2 + 9, Math.sin(a) * 2.2 + v * 0.8, 3)) + 70 * smooth(0.16, 0, v);
        const c = v > 0.985 ? 0.02 : 1; o.set(Math.cos(a) * w * c + Math.sin(v * 3.4) * 26, y, Math.sin(a) * w * c + Math.cos(v * 2.6) * 18);
      });
      const s = new Shape().add(g, {}, (p, n) => { const b = p.y / 15 + fbm(p.x * 0.02, p.y * 0.01, p.z * 0.02, 2), i = Math.floor(b); return col(strata[i % 8 < 0 ? 0 : i % 8], strata[(i + 1) % 8], smooth(0.6, 1, b - i)).lerp(col('#7f8a4a', '#9aa05a', 0.5), n.y > 0.55 ? 0.8 : 0).multiplyScalar(0.95); });
      const m = sky.matte({ side: 2 }, { rim: 0.35, grain: 0.8, grainSize: 7, grainY: 0.3 });
      sp.mesh(s.build(), m, { p: [C.x, FLOOR - 4, C.z] });
      // stairs of lit windows around it
      const win: Puff[] = [], steps = new Shape();
      for (let i = 0; i < 150; i++) {
        const v = 0.12 + (i / 150) * 0.82, a = i * 0.27, rad = 78 * (1 - v * 0.55) * 1.06 + 6, p = new Vector3(C.x + Math.cos(a) * rad + Math.sin(v * 3.4) * 26, FLOOR + v * H, C.z + Math.sin(a) * rad + Math.cos(v * 2.6) * 18);
        steps.box(9, 1.1, 14, { p, r: [0, -a, 0.0] }, '#f0cf9d'); steps.box(0.5, 5, 0.5, { p: p.clone().add(new Vector3(Math.cos(a) * 4, 2.6, Math.sin(a) * 4)) }, '#6e4a30');
        if (i % 3 === 0) win.push({ p: p.clone().add(new Vector3(Math.cos(a) * 4, 5.6, Math.sin(a) * 4)), size: 3.4, a: 1, color: '#ffc36b' });
      }
      sp.mesh(steps.build(), mat); puffs(sp, win, { add: true, halo: true, near: 0.1, drift: 0 });
    }
    await ctx.breathe();

    // Falls that pour off the rim and turn to mist before they land.
    const fall = sheet(6, 40, (u, v, o) => o.set((u - 0.5) * (16 + v * 14), -v * 210, Math.sqrt(v) * 26));
    const fm = sky.shader({ transparent: true, depthWrite: false, side: 2, head: 'varying vec2 vF;', vertex: `vF = vec2(position.x, position.y); wp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;`, fragment: `float v = -vF.y / 210.0; float n = kn(vec3(vF.x * 0.7, vF.y * 0.045 + kTime * 1.5, 1.0)) * 0.6 + kn(vec3(vF.x * 1.9, vF.y * 0.1 + kTime * 2.4, 5.0)) * 0.4; float e = smoothstep(8.0 + v * 7.0, 3.0, abs(vF.x)); col = vec4(mix(vec3(0.78, 0.86, 0.95), vec3(1.0, 0.96, 0.9), n) * (0.7 + 0.4 * kSunColor), e * smoothstep(0.15, 0.7, n + 0.35 - v * 0.35) * (1.0 - v * v * 0.85)); ` });
    const falls = [], spray: Puff[] = [];
    for (let s = 260; s < 1500; s += 115) for (const k of [-1, 1]) {
      if (r() < 0.35) continue; const f = tr.at(s), rt = new Vector3(-f.fwd.z, 0, f.fwd.x);
      let q = new Vector3(), ok = 0; for (let d = 120; d < 420; d += 8) { q = f.p.clone().addScaledVector(rt, k * d); const h = height(q.x, q.z, tr.near(q.x, q.z)); if (h > FLOOR + 150) { ok = h; break; } }
      if (!ok || Math.hypot(q.x - C.x, q.z - C.z) < 230) continue; q.y = ok - 6;
      falls.push({ p: q.addScaledVector(rt, -k * 14), r: [0, Math.atan2(-k * rt.x, -k * rt.z), 0] as [number, number, number], s: r.range(0.8, 1.3), at: s });
      spray.push({ p: q.clone().add(new Vector3(0, -185, 0)).addScaledVector(rt, -k * 24), size: 46, a: 0.5 });
    }
    if (falls.length) sp.scatter(fall, fm, falls, { reach: 1400 });
    puffs(sp, spray, {});

    // Clouds: a broken shelf at the height where the train levels out, thick at the door.
    const cm = cloudMat(sp, { lit: '#fff1dc', shade: '#9a9cc6' }), top = tr.end.y;
    for (let k = 0; k < 2; k++) {
      const list = [];
      for (let i = 0; i < 46; i++) { const s = r.range(900, L), a = r() * 6.28, d = r.range(130, 900), p = tr.at(s).p.clone().add(new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)); p.y = top + r.range(-70, 30) + d * 0.05; const z = r.range(35, 100); if (tr.dist(p) > z * 1.7 + 12) list.push({ p, s: [z * 1.3, z * 0.8, z] as [number, number, number], r: [0, r() * 6, 0] as [number, number, number] }); }
      sp.scatter(cloudGeo(ctx.seed + k, ctx.quality === 'low' ? 6 : 9), cm, list);
    }
    const veil: Puff[] = [];
    for (let s = L * 0.8; s < L; s += 16) { const k = smooth(L * 0.78, L * 0.93, s); for (let j = 0; j < 2; j++) veil.push({ p: tr.off(s, r.sign() * r.range(16, 40), r.range(-16, 16)), size: r.range(16, 30), a: 0.25 + 0.4 * k }); }
    puffs(sp, veil, { s: L, reach: 900 });

    // Cranes that take off from the last pier and keep the train company.
    const bird = new Shape(); bird.add(sheet(8, 2, (u, v, o) => { const x = (u - 0.5) * 2; o.set(x * 2.6, 0, (v - 0.5) * (0.95 - Math.abs(x) * 0.6) + Math.abs(x) * 0.35); }), {}, (p) => col('#ffffff', '#2c2f3d', smooth(1.7, 2.3, Math.abs(p.x)))).cone(0.2, 2.6, { r: [-Math.PI / 2, 0, 0], p: [0, 0, -0.6] }, '#fff7ee', 5).cone(0.09, 1.3, { r: [-Math.PI / 2, 0, 0], p: [0, 0.05, -2.2] }, '#f05b3c', 4);
    flock(sp, { geo: bird.build(), count: ctx.quality === 'low' ? 26 : 44, spread: [26, 9, 40], flap: 0.55, beat: 4.2, seed: ctx.seed, s: [END - 260, L * 0.93],
      at: (t, p, l) => { const lead = smooth(END - 60, END + 200, t.s), s = lerp(END + 40, t.s + 24, lead), f = tr.at(Math.min(L, s)); p.copy(f.p).addScaledVector(f.right, -hand * (34 + 12 * Math.sin(t.time * 0.2))); p.y += lerp(-46, 6 + 5 * Math.sin(t.time * 0.31), lead); l.copy(p).add(f.fwd); } });

    Score.for(sp, { root: 50, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 4, 1, 5, 3, 0], tempo: 84, tune: [[4, 2], [5, 1], [7, 3], [4, 2], [2, 4], [1, 2], [2, 1], [4, 5], [null, 4]],
      keys: [{ u: 0, wind: 0.2, pad: 0.4, bright: 0.3 }, { u: 0.12, pluck: 0.8, pad: 0.6, bass: 0.5, wind: 0.2, bright: 0.7 }, { u: 0.27, pluck: 0.9, drum: 0.5, bass: 0.6, pad: 0.5, bright: 0.8 }, { u: 0.3, wind: 0.7, bright: 0.5 }, { u: 0.36, lead: 0.9, choir: 0.5, pad: 0.8, bass: 0.6, wind: 0.4, bright: 0.9 }, { u: 0.8, lead: 0.9, choir: 0.8, pad: 0.8, pluck: 0.5, bass: 0.6, wind: 0.4, bright: 1 }, { u: 1, pad: 0.4, wind: 0.5, bright: 0.3 }] });
    motes(sp, { count: 300, size: 0.05, color: '#ffe2b0', box: 60, opacity: (u) => 0.7 * bump(0.05, 0.15, 0.8, 0.95, u), drift: [1, -0.2, 0.5] });
    return sp;
  },
};
export default def;
