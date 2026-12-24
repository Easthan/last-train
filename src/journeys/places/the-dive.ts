// The Long Dive: past a drowned fairground whose wheel still turns, under the skin of the sea, and down into a cathedral of kelp.
import { BufferAttribute, Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { bump, col, fbm, flock, lerp, motes, noise2, PassageDef, Pose, rng, Score, seam, Shape, sheet, smooth, Space, terrain, Track, tube } from '../kit';
import { AVOID, caustic, glows, shafts, shoals, trainUniforms, water } from './parts/deepwater';

type Glow = { p: Vector3; size: number; a: number; color: string };

const def: PassageDef = {
  id: 'the-dive', title: 'The Long Dive', from: ['sea', 'land', 'sky'], to: ['deep'], seconds: 66,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 41), hand = r.sign(), low = ctx.quality === 'low', V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
    const tr = new Track().go(120).go(420, { yaw: 62 * hand, bank: 7 * hand }).go(110, { pitch: -2.6 }).go(40).go(60, { pitch: 2.2 });
    const A = tr.length; tr.go(80); const dip = tr.length; // awash: the waterline sits halfway up the windows
    tr.go(200, { pitch: -15 }).go(330, { yaw: -58 * hand, pitch: -3, bank: -12 * hand }).go(240, { pitch: 17.4 });
    const nave = tr.length; tr.go(330, { yaw: 40 * hand, bank: 8 * hand }).go(330, { yaw: -46 * hand, bank: -8 * hand });
    const out = tr.length; tr.go(200, { pitch: -9 }).go(180, { pitch: 10 }).go(70);
    const L = tr.length, Y = tr.at(A + 10).p.y + 2.35, u = (s: number) => s / L, aw = tr.at(A + 40);
    const lt = aw.right.clone().multiplyScalar(-hand).addScaledVector(aw.fwd, 1.1).normalize(); // the sun stands behind the wheel
    const sun: [number, number, number] = [lt.x * 0.97, 0.13, lt.z * 0.97], wetSun: [number, number, number] = [lt.x * 0.5, 0.8, lt.z * 0.5];
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.085, top: '#3c5f9e', horizon: '#ffc48a', bottom: '#8a5a5c', glow: '#ff8b3d', glowSize: 7, glowAmount: 0.75, sun, sunColor: '#ffb066', sunLight: 3.2, disc: 1, hemi: 1.15, hemiSky: '#c5b6da', hemiGround: '#5e6f7c', fog: 0.0009, mist: 0.0015, mistY: Y, mistFall: 14, clouds: 1, stars: 0 },
        { u: u(A), top: '#34508f', horizon: '#ffb274', glow: '#ff7a36', fog: 0.0007 }, { u: 1 },
      ],
      speed: [[0, 42], [u(A) - 0.06, 34], [u(A) + 0.005, 24], [u(dip), 24], [u(dip) + 0.06, 38], [u(nave), 40], [u(out), 40], [1, 42]],
      rails: [[0, 'water'], [u(A), 'none']], gate: { kind: 'water', radius: 9, color: '#3fae9f' },
      weather: [{ u: 0 }, { u: u(A) - 0.05, spray: 0.3 }, { u: u(A), spray: 1 }, { u: u(dip) + 0.01, bubbles: 1 }, { u: u(dip) + 0.12, bubbles: 0.25 }, { u: 1, bubbles: 0.2 }],
    });
    const sky = sp.sky;
    const sea = water(sp, {
      y: Y, a: A - 130, b: dip + 260, cross: dip + 24, foam: 0.8, veil: (x) => 1 - smooth(0.004, 0.05, x), deep: '#12455a', shallow: '#3fa394', reach: [0, u(nave) * L + 200],
      below: [
        { u: 0, top: '#48b89a', horizon: '#127a78', bottom: '#052f3c', glow: '#d8ffb0', glowSize: 6, glowAmount: 0.4, sun: wetSun, sunColor: '#e6ffc4', sunLight: 1.9, disc: 0, hemi: 0.95, hemiSky: '#9ff0d0', hemiGround: '#1c5a5c', fog: 0.0062, clouds: 0, stars: 0, mist: 0 },
        { u: u(dip) + 0.03 }, { u: u(nave), top: '#5fae62', horizon: '#0f5f56', bottom: '#052a30', fog: 0.0074, sunLight: 2.0, hemi: 0.75, glow: '#d8f088', glowAmount: 0.55 },
        { u: u(out) - 0.03, top: '#3f9a7c', horizon: '#0d5560', bottom: '#052430' },
        { u: u(out) + 0.09, top: '#2a78b0', horizon: '#0b3f70', bottom: '#030f26', fog: 0.007, glow: '#6fb8ff', glowAmount: 0.25, sunColor: '#8fd0ff', sunLight: 1, hemi: 0.8, hemiSky: '#5aa8d0', hemiGround: '#0d2a40' },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
    });

    // The seabed: fairground sand, then forest floor, then nothing.
    const floor = (x: number, z: number, n: { d: number; y: number; s: number }) => {
      const edge = smooth(out + 60, out + 210, n.s), y = Math.min(Y - 62, n.y - 23) + 14 * smooth(30, 200, Math.min(n.d, 400)) - edge * 260;
      return y + fbm(x * 0.012, z * 0.012, 3, 4) * 9 * smooth(8, 50, n.d) + fbm(x * 0.05, z * 0.05, 5, 2) * 1.6;
    };
    const wet = caustic(Y, 0.3, 120), rock = sky.matte({}, { rim: 0.1, grain: 0.5, grainSize: 5, fragment: wet });
    { // only the drowned part of the way has a floor
      const sub = Object.create(sp) as Space;
      const pts = tr.points.filter((_, i) => (i / (tr.points.length - 1)) * L > A - 200);
      Object.defineProperty(sub, 'track', { value: Object.assign(Object.create(tr), { points: pts, near: (x: number, z: number) => tr.near(x, z) }) });
      Object.defineProperty(sub, 'length', { value: L });
      sub.add = ((o: Parameters<Space['add']>[0]) => sp.add(o, [A - 60, L], 0)) as Space['add'];
      await terrain(sub, ctx, { mat: rock, height: floor, width: 330, cell: 9, color: (g) => col('#8d8360', '#3f5a44', smooth(0.35, 0.7, noise2(g.x * 0.02, g.z * 0.02))).lerp(col('#4a4038', '#2c443c', 0.4), smooth(0.93, 0.75, g.ny)).multiplyScalar(0.8 + 0.4 * noise2(g.x * 0.2, g.z * 0.2)) });
    }
    await ctx.breathe();

    // The wheel. Half in the evening, half in the sea, and it has never been told to stop.
    const iron = sky.matte({ side: 2 }, { rim: 0.35, grain: 0.7, grainSize: 2.2, fragment: `{ float dry = smoothstep(${(Y - 1).toFixed(1)}, ${(Y + 4).toFixed(1)}, vKW.y); gl_FragColor.rgb *= mix(vec3(0.62, 1.05, 0.9), vec3(1.0), dry); } ${wet}` });
    const lamp = sky.matte({}, { rim: 0, glowVertex: 1.0, fogScale: 0.85 });
    const R = 80, N = 22, hubS = dip + 45, wf = tr.at(hubS), side = V(-wf.fwd.z, 0, wf.fwd.x).multiplyScalar(-hand).normalize();
    const hub = wf.p.clone().addScaledVector(side, 104); hub.y = Y + 14;
    const wq = new Quaternion().setFromUnitVectors(V(0, 0, 1), side.clone().applyAxisAngle(V(0, 1, 0), hand * 0.22).negate());
    const wheel = new Group(); wheel.position.copy(hub); wheel.quaternion.copy(wq); sp.add(wheel, [0, nave], 0);
    const spin = new Group(); wheel.add(spin);
    const rust = (p: Vector3) => col('#c4523a', '#3f8f86', smooth(0.4, 0.62, noise2(p.x * 0.12 + 5, p.y * 0.12 + p.z))).lerp(new Color('#e8c9a0'), 0.25 * noise2(p.x * 0.6, p.y * 0.6));
    {
      const s = new Shape(), b = new Shape(), P = (a: number, d: number, z: number) => V(Math.cos(a) * d, Math.sin(a) * d, z);
      for (const z of [-3.4, 3.4]) { s.torus(R, 0.75, { p: [0, 0, z] }, rust, 90).torus(R * 0.86, 0.4, { p: [0, 0, z] }, rust, 70).torus(R * 0.36, 0.45, { p: [0, 0, z] }, rust, 40); }
      await ctx.breathe();
      for (let i = 0; i < N; i++) {
        if (i % 6 === 5) await ctx.breathe();
        const a = (i / N) * Math.PI * 2, c = ((i + 0.5) / N) * Math.PI * 2, e = ((i + 1) / N) * Math.PI * 2;
        for (const z of [-3.4, 3.4]) { s.beam(P(a, 4, z * 1.5), P(a, R, z), 0.42, rust); s.beam(P(a, R * 0.86, z), P(c, R, z), 0.34, rust).beam(P(c, R, z), P(e, R * 0.86, z), 0.34, rust); }
        s.beam(P(a, R, -3.4), P(a, R, 3.4), 0.5, rust); s.beam(P(a, R * 0.36, -3.4), P(a, R * 0.86, 3.4), 0.24, rust);
        for (let k = 0; k < 3; k++) { const q = ((i + k / 3) / N) * Math.PI * 2; if ((i * 7 + k * 3) % 11 < 9) for (const z of [-4.3, 4.3]) b.ball(0.62, { p: P(q, R, z) }, (i + k) % 3 ? '#ffb64a' : '#ff6e4e', 0); }
        for (let k = 1; k < 6; k++) if ((i * 3 + k) % 7 < 5) b.ball(0.42, { p: P(a, R * (0.36 + k * 0.1), 4.2) }, '#ffd58a', 0);
      }
      s.cyl(4.4, 4.4, 15, { r: [Math.PI / 2, 0, 0] }, rust, 20).torus(5.6, 0.6, { p: [0, 0, 7] }, '#e2b45c', 24); b.ball(2.2, { p: [0, 0, 8.4] }, '#ffc460', 1);
      await ctx.breathe(); spin.add(newMesh(s, iron), newMesh(b, lamp)); await ctx.breathe();
      const l = new Shape(); for (const z of [-9.5, 9.5]) for (const x of [-34, 34]) { l.beam(V(0, 0, z), V(x, -104, z * 1.9), 2.2, rust); for (let i = 1; i < 6; i++) l.beam(V(x * i / 6, -104 * i / 6, z * (1 + 0.15 * i)), V(-x * i / 6, -104 * i / 6, z * (1 + 0.15 * i)), 0.6, rust); }
      wheel.add(newMesh(l, iron));
    }
    function newMesh(s: Shape, m: typeof iron) { const o = sp.mesh(s.build(), m); sp.scene.remove(o); return o; }
    await ctx.breathe();
    { // gondolas stay upright and pour the sea out as they rise
      const s = new Shape(), t = (p: Vector3) => (Math.floor(Math.atan2(p.z, p.x) * 8 / Math.PI + 16) % 2 ? '#f4e6c8' : '#d9493c');
      s.lathe([[0.2, -7.2], [2.9, -6.8], [3.5, -5.6], [3.5, -4.4]], {}, t, 16).lathe([[4.2, -1.9], [2.6, -0.8], [0.2, 0.2]], {}, t, 16).torus(3.5, 0.2, { p: [0, -4.4, 0], r: [Math.PI / 2, 0, 0] }, '#e2b45c', 20);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.7; s.box(0.22, 2.8, 0.22, { p: [Math.cos(a) * 3.4, -3.1, Math.sin(a) * 3.4] }, '#e2b45c'); }
      for (let i = 0; i < 9; i++) { const a = i * 0.698; s.tube([V(Math.cos(a) * 3.1, -6.4, Math.sin(a) * 3.1), V(Math.cos(a) * 3.3, -8.4, Math.sin(a) * 3.2), V(Math.cos(a) * 2.9, -9 - (i % 4) * 1.1, Math.sin(a) * 3)], (k) => 0.26 * (1 - k * 0.8), { seg: 3, ring: 4, color: '#3f6b3a' }); }
      const g = new InstancedMesh(s.build(), iron, N); g.frustumCulled = false; wheel.add(g);
      const dg = sheet(4, 10, (a, v, o) => o.set((a - 0.5) * 4.6 * (1 - v * 0.35), -7 - v * 46, Math.sin(a * 5) * 1.2)), dm = sky.shader({ side: 2, transparent: true, depthWrite: false, head: 'varying vec3 vP; varying float vK;', vertex: 'vP = position; vK = instanceMatrix[3][0]; wp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;', fragment: `float n = kn(vec3(vP.x * 2.6, vP.y * 0.10 + kTime * 1.8, vK * 0.05)); float a = smoothstep(0.42, 0.8, n + 0.1 - (-vP.y - 7.0) * 0.004) * smoothstep(${Y.toFixed(1)}, ${(Y + 1).toFixed(1)}, vW.y) * smoothstep(50.0, 5.0, vW.y - ${Y.toFixed(1)}) * smoothstep(-20.0, -45.0, vK * ${(-hand).toFixed(1)}); col = vec4(mix(kHorizon, kSunColor, 0.4) * 1.1, a * 0.75);` });
      const drip = new InstancedMesh(dg, dm, N); drip.frustumCulled = false; wheel.add(drip);
      const pl = new Shape(); pl.box(1.1, 1.1, 1.1, { p: [0, -2.4, 0] }, '#ffcf70'); const lit = new InstancedMesh(pl.build(), lamp, N); lit.frustumCulled = false; wheel.add(lit);
      const mm = new Matrix4(), zero = new Matrix4().makeScale(0, 0, 0), keep = (3 + ctx.seed) % 5;
      sp.onTick((_, t) => { const w = hand * (t.s * 0.0011 + t.time * 0.035); spin.rotation.z = w; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + w; mm.makeRotationZ(Math.sin(t.time * 0.8 + i) * 0.06).setPosition(Math.cos(a) * R, Math.sin(a) * R, 0); g.setMatrixAt(i, mm); lit.setMatrixAt(i, i % 5 === keep || i % 7 === 2 ? mm : zero); mm.identity().setPosition(Math.cos(a) * R, Math.sin(a) * R, 0); drip.setMatrixAt(i, mm); } g.instanceMatrix.needsUpdate = lit.instanceMatrix.needsUpdate = drip.instanceMatrix.needsUpdate = true; });
    }
    await ctx.breathe();

    // The coaster: one long back rising out of the swell, then a loop, then gone again.
    {
      const s = new Shape(), b = new Shape(), f = tr.at(250), rt = V(-f.fwd.z, 0, f.fwd.x).multiplyScalar(hand), pts: Vector3[] = [], O = f.p.clone().addScaledVector(rt, 105).addScaledVector(f.fwd, 60);
      const dir = f.fwd.clone().applyAxisAngle(V(0, 1, 0), hand * 0.35), at = (a: number, y: number, k = 0) => O.clone().addScaledVector(dir, a).addScaledVector(rt, k).setY(Y + y);
      for (let i = 0; i <= 12; i++) { const a = -190 + i * 11; pts.push(at(a, -26 + 62 * Math.sin((i / 12) * Math.PI))); }
      for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2 - Math.PI / 2; pts.push(at(-28 + Math.cos(a) * 25 + i * 0.9, 14 + Math.sin(a) * 29, i * 0.8)); }
      for (let i = 1; i <= 12; i++) pts.push(at(-14 + i * 14, -15 + 24 * Math.sin((i / 12) * Math.PI * 2) * (1 - i / 26), 11));
      for (const k of [-1.6, 1.6]) s.add(tube(pts.map((p) => p.clone().addScaledVector(rt, k)), () => 0.42, { seg: 170, ring: 5 }), {}, rust);
      s.add(tube(pts.map((p) => p.clone().add(V(0, -1.5, 0))), () => 0.7, { seg: 150, ring: 5 }), {}, '#e8d6b4');
      for (let i = 1; i < 12; i++) { const p = pts[i]; for (const k of [-7, 7]) s.beam(p, p.clone().addScaledVector(rt, k).setY(Y - 40), 0.55, '#d8c8a8'); if (p.y > Y + 10) for (let y = Y + 4; y < p.y - 6; y += 11) s.beam(V(p.x, y, p.z).addScaledVector(rt, -5), V(p.x, y + 8, p.z).addScaledVector(rt, 4), 0.35, '#d8c8a8'); }
      for (let i = 0; i < pts.length; i += 2) if (pts[i].y > Y) b.ball(0.5, { p: pts[i].clone().add(V(0, 1, 0)) }, '#ffb64a', 0);
      // the tops of tents and a clock that still says ten to six
      for (let i = 0; i < 9; i++) { const q = at(-150 + i * 46 + r.range(-10, 10), r.range(-3, 3), r.range(-28, 60) + 24), R0 = r.range(5, 10); if (tr.dist(q) < 40) continue; s.cone(R0, R0 * 1.3, { p: q }, (p) => (Math.floor(Math.atan2(p.z - q.z, p.x - q.x) * 6 / Math.PI + 12) % 2 ? '#e9dcc0' : i % 2 ? '#3a8c8c' : '#cf4a3c'), 24); s.cyl(0.14, 0.14, 7, { p: q.clone().add(V(0, R0 * 0.65 + 3, 0)) }, '#5b4636', 5).box(0.1, 1.6, 3.2, { p: q.clone().add(V(0, R0 * 0.65 + 5.6, 1.7)), r: [0.2, 0.5, 0] }, '#ffcf70'); }
      const c = at(150, 0, -22); s.box(9, 40, 9, { p: c, r: [0, 0.4, 0.09] }, '#d9b48a').cone(8.4, 13, { p: c.clone().add(V(-2.3, 26, 0)), r: [0, 0.4 + Math.PI / 4, 0.09] }, '#3f8f86', 4);
      for (let k = 0; k < 4; k++) b.cyl(3, 3, 0.4, { p: c.clone().add(V(-1.2 + Math.sin(k * Math.PI / 2 + 0.4) * 4.6, 13.5, Math.cos(k * Math.PI / 2 + 0.4) * 4.6)), r: [Math.PI / 2, 0, -(k * Math.PI / 2 + 0.4)] }, '#ffe2a0', 16);
      sp.mesh(s.build(), iron, {}, [0, A + 60], 0); sp.mesh(b.build(), lamp, {}, [0, A + 60], 0);
      // lamp posts of the old promenade, up to their necks
      const post = new Shape().cyl(0.22, 0.3, 11, { p: [0, 0, 0] }, '#35524e', 6).torus(1.1, 0.12, { p: [0, 5.4, 0] }, '#35524e', 12), glow = new Shape().ball(0.85, { p: [-1.1, 4.6, 0] }, '#ffb64a', 1).ball(0.85, { p: [1.1, 4.6, 0] }, '#ffb64a', 1), pl: Pose[] = [];
      for (let q = 110; q < A + 130; q += 46) for (const k of [-1, 1]) { const p = tr.offFlat(q + (k > 0 ? 0 : 23), k * 17, 0); p.y = Y + 0.2 + noise2(q, k) * 2.4; pl.push({ p, r: [r.range(-0.1, 0.1), Math.atan2(tr.at(q).fwd.x, tr.at(q).fwd.z), r.range(-0.12, 0.12)] }); }
      const [m1] = sp.scatter(post.build(), iron, pl), [m2] = sp.scatter(glow.build(), lamp, pl); sp.onTick((_, t) => { m1.visible = m2.visible = t.s < dip + 150; });
      const halo: Glow[] = pl.map((p) => ({ p: (p.p as Vector3).clone().add(V(0, 4.8, 0)), size: 6, a: 0.45, color: '#ff8a2c' })); glows(sp, halo, [0, dip + 60]);
    }
    await ctx.breathe();

    // Below the wheel: a carousel that lights and turns while anyone is watching.
    {
      const cS = dip + 215, f = tr.at(cS), p = tr.offFlat(cS, -hand * 34, 0), s = new Shape(), b = new Shape(); void f; p.y = Math.max(floor(p.x, p.z, tr.near(p.x, p.z)) + 1, tr.at(cS).p.y - 17);
      const st = (a: string, c: string, k = 12) => (q: Vector3) => (Math.floor(Math.atan2(q.z, q.x) * k / Math.PI + k * 2) % 2 ? a : c);
      s.cyl(15, 16, 1.6, { p: [0, 0, 0] }, st('#c9a06a', '#8a4a3a'), 48).cyl(3, 3, 13, { p: [0, 7, 0] }, st('#f1ddae', '#c8503c', 6), 24).lathe([[17, 12.5], [16.6, 14.6], [9, 18], [2.4, 21], [2, 25], [0.1, 28]], {}, st('#d9493c', '#f4e6c8'), 48).cyl(14, 26, 40, { p: [0, -20.6, 0] }, '#7a6a52', 20);
      const horse = new Shape().add(tube([V(0, 0, 1.5), V(0, 0.15, 0.4), V(0, 0.1, -0.7), V(0, 0.9, -1.4), V(0, 1.7, -1.7), V(0, 1.55, -2.5)], (k) => (k < 0.55 ? 0.55 : 0.4 - k * 0.12), { seg: 12, ring: 7 }), {}, '#f3e8d2').box(0.5, 0.3, 0.9, { p: [0, 0.6, 0.1] }, '#c23a34').add(tube([V(0, 0.2, 1.5), V(0, 0, 2.3), V(0, -1, 2.5)], (k) => 0.25 * (1 - k * 0.7), { seg: 5, ring: 5 }), {}, '#d9a94e');
      for (const [x, z, a] of [[-0.35, -0.7, 0.9], [0.35, -0.9, 0.3], [-0.35, 1.1, -0.7], [0.35, 1.2, -0.2]]) horse.beam(V(x, -0.2, z), V(x, -1.6, z - a), 0.24, '#f3e8d2');
      const hg = horse.build();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, d = i % 2 ? 12.4 : 9, y = 5 + Math.sin(i * 2.2) * 1.3; s.add(hg, { p: [Math.cos(a) * d, y, Math.sin(a) * d], r: [0, -a, 0], s: 1.5 }); s.cyl(0.13, 0.13, 12, { p: [Math.cos(a) * d, 6.6, Math.sin(a) * d] }, '#e2b45c', 5); }
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283; b.ball(0.42, { p: [Math.cos(a) * 17, 13.2, Math.sin(a) * 17] }, i % 2 ? '#ffc45a' : '#ff7a52', 0); if (i % 4 === 0) for (let k = 0; k < 4; k++) b.ball(0.3, { p: [Math.cos(a) * (14 - k * 3), 15.8 + k * 1.3, Math.sin(a) * (14 - k * 3)] }, '#ffe09a', 0); }
      const wake = { value: 0 }, bm = sky.matte({}, { rim: 0, fogScale: 0.5, uniforms: { uWake: wake }, head: 'uniform float uWake;', fragment: 'gl_FragColor.rgb = vColor.rgb * mix(0.15, 3.0, uWake);' });
      const car = new Group(); car.position.copy(p); car.rotation.z = 0.07; const turn = new Group(); car.add(turn); turn.add(newMesh(s, iron), newMesh(b, bm)); sp.add(car, [A, nave + 60], 0);
      glows(sp, [{ p: p.clone().add(V(0, 9, 0)), size: 34, a: 0.6, color: '#ff9a4a' }], [cS - 170, nave], wake);
      sp.onTick((_, t) => { wake.value = smooth(cS - 170, cS - 95, t.s); turn.rotation.y = hand * (t.time * 0.25 + smooth(cS - 170, cS + 200, t.s) * 5); });
    }
    await ctx.breathe();

    // The nave: columns of kelp as tall as a cathedral, bent together overhead.
    const kelpM = sky.matte({ side: 2 }, {
      rim: 0.15, head: 'attribute float aLeaf; varying float vLeaf;' + AVOID, uniforms: trainUniforms(sp),
      vertex: `vLeaf = aLeaf; { vec3 o = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float hh = clamp(position.y / 100.0, 0.0, 1.3); float ph = o.x * 0.05 + o.z * 0.07; transformed.x += sin(kTime * 0.45 + ph + position.y * 0.035) * 3.2 * hh; transformed.z += cos(kTime * 0.38 + ph * 1.3 + position.y * 0.03) * 2.6 * hh;
        transformed += vec3(sin(kTime * 1.1 + position.y * 0.4 + ph), 0.4 * sin(kTime * 0.9 + position.x), cos(kTime * 1.0 + position.y * 0.5)) * aLeaf * 0.7;
        vec3 w = (instanceMatrix * vec4(transformed, 1.0)).xyz; vec3 av = avoid(w, 9.0) * aLeaf; transformed += transpose(mat3(instanceMatrix)) * av * 0.6; }`,
      fragment: `{ float back = pow(max(dot(-kV, kSunDir) * 0.5 + 0.5, 0.0), 2.0); gl_FragColor.rgb += vColor.rgb * mix(vec3(1.0, 0.75, 0.3), vec3(0.7, 0.9, 0.35), back) * kSunColor * (0.14 + 1.1 * back) * vLeaf * (0.35 + 0.65 * smoothstep(${(Y - 150).toFixed(1)}, ${(Y - 30).toFixed(1)}, vKW.y)); gl_FragColor.rgb *= 0.8 + 0.4 * kn(vec3(vKPos.x * 1.5, vKPos.y * 0.6, vKPos.z * 1.5)); }`,
    });
    const kelp = async (H: number, bend: number, stems: number, blades: number, len: number, seed: number) => {
      await ctx.breathe();
      const q = rng(seed), s = new Shape(), leafAt: number[] = [];
      const push = (g: Parameters<Shape['add']>[0], c: Parameters<Shape['add']>[2], leaf: boolean) => { s.add(g, {}, c); const n = s.parts[s.parts.length - 1].getAttribute('position').count; for (let i = 0; i < n; i++) leafAt.push(leaf ? 1 : 0); };
      for (let k = 0; k < stems; k++) {
        if (k) await ctx.breathe();
        const a0 = (k / stems) * 6.283, curve = (t: number) => { const y = t * H, b = smooth(0.55, 1, t) ** 1.3, w = (stems > 1 ? 2.5 : 0) * (1 - t * 0.4) + 0.8 * smooth(0.12, 0, t); return V(Math.cos(a0 + t * 9) * w + bend * b + Math.sin(t * 5 + seed) * 1.6, y - Math.abs(bend) * 0.35 * b * b, Math.sin(a0 + t * 9) * w + Math.cos(t * 4 + seed) * 1.6); };
        push(tube(Array.from({ length: 12 }, (_, i) => curve(i / 11)), (t) => (stems > 1 ? 1.05 : 0.7) * (1 - t * 0.65) + 0.9 * smooth(0.06, 0, t), { seg: 16, ring: 5 }), (p) => col('#6d5a24', '#a9a23c', p.y / H), false);
        for (let i = 0; i < blades; i++) {
          if (i % 24 === 23) await ctx.breathe();
          const t = 0.1 + 0.9 * ((i + q()) / blades) ** 0.85, c = curve(t), a = i * 2.4 + k, up = q.range(0.7, 2.6), l = len * q.range(0.6, 1.3) * (1.1 - 0.3 * t), w = l * q.range(0.055, 0.09), dx = Math.cos(a), dz = Math.sin(a), hue = q(), cl = col('#4f5a1c', hue > 0.7 ? '#b8752a' : '#7f8a30', q()).multiplyScalar(0.8 + 0.35 * t);
          push(sheet(1, stems > 1 && blades > 55 ? 5 : 3, (u0, v, o) => { const x = (u0 - 0.5) * 2, wd = w * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.06)) ** 0.7, d = l * v; o.set(c.x + dx * d * 0.62 - dz * x * wd, c.y + d * up - 0.28 * l * v * v * (up + 0.9) + Math.abs(x) * wd * 0.35 + Math.sin(v * 11 + i) * 0.18 * x, c.z + dz * d * 0.62 + dx * x * wd); }), () => cl, true);
        }
      }
      await ctx.breathe(); const g = s.build(); g.setAttribute('aLeaf', new BufferAttribute(new Float32Array(leafAt), 1)); return g;
    };
    const H = 118, NB = low ? 60 : 84; const arch = await kelp(H, 30, 3, NB, 11, 1); await ctx.breathe(); const arch2 = await kelp(H * 0.94, 32, 3, NB * 0.55 | 0, 14, 2); await ctx.breathe(); const lone = await kelp(H * 0.8, 3, 1, low ? 30 : 40, 11, 3); await ctx.breathe();
    const L1: (Pose & { at: number })[] = [], L2: typeof L1 = [], L3: typeof L1 = [], n0 = nave - 190;
    for (let s = n0, i = 0; s < out + 70; s += 46, i++) for (const k of [-1, 1]) for (const row of [0, 1, 2]) {
      const f = tr.at(s), p = tr.offFlat(s + row * 23, k * ([33, 74, 122][row] + 5 * noise2(i, k + row * 9)), 0); if (tr.near(p.x, p.z).d < 27) continue; p.y = floor(p.x, p.z, tr.near(p.x, p.z)) - 1; const inward = V(-f.fwd.z, 0, f.fwd.x).multiplyScalar(-k);
      (row ? L2 : L1).push({ p, r: [0, Math.atan2(-inward.z, inward.x), 0], s: 0.95 + 0.12 * noise2(i * 3, k + 5), at: s });
    }
    for (let i = 0; i < (low ? 40 : 70); i++) { const s = r.range(n0 - 90, out + 90), k = r.sign(), d = 44 + 110 * r(), p = tr.offFlat(s, k * d, 0); if (tr.near(p.x, p.z).d < 40) continue; p.y = floor(p.x, p.z, tr.near(p.x, p.z)) - 1; L3.push({ p, r: [0, r() * 6.283, 0], s: r.range(0.35, 1.1), at: s }); }
    const o = { reach: 230, group: 92 }; sp.scatter(arch, kelpM, L1, o); sp.scatter(arch2, kelpM, L2, o); sp.scatter(lone, kelpM, L3, { reach: 190, group: 100 });
    await ctx.breathe();

    // Light through the roof.
    const rays: { p: Vector3; len: number; wide: number; a: number }[] = [], down: [number, number, number] = [-wetSun[0], -wetSun[1], -wetSun[2]];
    for (let s = A; s < out + 120; s += low ? 30 : 20) { const k = r.sign(), p = tr.offFlat(s + 25, k * r.range(12, 75), 0), dd = Math.min(Y - p.y, 62); p.x += down[0] / down[1] * dd; p.z += down[2] / down[1] * dd; p.y += dd; rays.push({ p, len: Math.min(190, dd * 1.35 + 30), wide: r.range(4, 13), a: r.range(0.5, 1.1) }); }
    shafts(sp, sea, rays, { dir: down, color: '#d6ffb0', s: [A, L], opacity: (x) => 0.8 * bump(u(A), u(dip) + 0.02, u(out), u(out) + 0.12, x) });

    // Shoals that open like curtains.
    const fish = new Shape().add(sheet(4, 3, (a, v, q) => { const t = a * Math.PI * 2, w = Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.03)) ** 0.8; q.set(Math.cos(t) * 0.13 * w, Math.sin(t) * 0.36 * w, v * 2 - 1); })).add(sheet(1, 1, (a, v, q) => q.set(0, (a - 0.5) * (0.2 + v * 0.95), 0.85 + v * 0.5 + Math.abs(a - 0.5) * 0.3))).build();
    const at = (s: number, x: number, y: number) => tr.offFlat(s, x, y), m = low ? 0.55 : 1;
    shoals(sp, { geo: fish, a: '#fff0c0', b: '#2d8f98', s: [dip, L], speed: 9, schools: [
      { p: at(dip + 330, -hand * 18, 6), r: 30, h: 10, n: 420 * m | 0, size: 1.1 }, { p: at(nave + 90, 0, 6), r: 26, h: 9, n: 700 * m | 0, dir: hand }, { p: at(nave + 420, hand * 6, 8), r: 30, h: 14, n: 800 * m | 0, dir: -hand, size: 0.9 }, { p: at(out + 60, -hand * 10, 10), r: 34, h: 10, n: 420 * m | 0 }] });
    const gold = new Shape().add(fish, { s: [1.5, 1.3, 1.1] }).build();
    shoals(sp, { geo: gold, a: '#ffb347', b: '#c2452f', s: [nave - 100, L], speed: 4, schools: Array.from({ length: 7 }, (_, i) => ({ p: at(nave + 20 + i * 95, (i % 2 ? 1 : -1) * 15, -4 + (i % 3) * 7), r: 7, h: 4, n: 46 * m | 0, dir: i % 2 ? 1 : -1 })) });
    await ctx.breathe();

    // The old turtle, with a reef for a coat. She keeps pace through the nave, then climbs into the light.
    {
      const s = new Shape(), limb: number[] = [], mark = (k: number) => { const q = s.parts[s.parts.length - 1].getAttribute('position'); for (let i = 0; i < q.count; i++) limb.push(k ? k * Math.min(1, Math.max(0, (Math.abs(q.getX(i)) - 4.5) / 12)) : 0); };
      const shell = sheet(30, 20, (a, v, q) => { const t = a * Math.PI * 2, w = Math.sin(Math.PI * v), y = Math.sin(t), rid = 1 + 0.05 * Math.cos(t * 7) * w; q.set(Math.cos(t) * 7.4 * w * rid, (y > 0 ? 4.4 * y : 1.7 * y) * w * rid + 0.35 * noise2(v * 9, a * 9), (v - 0.5) * 21 + (v > 0.5 ? 0.6 : 0)); });
      s.add(shell, {}, (p) => { const c = Math.min(Math.abs(((p.x + 40) / 3.4) % 1 - 0.5), Math.abs(((p.z + 40) / 3.8) % 1 - 0.5)); return p.y < 0.2 ? new Color('#e6d29a') : col('#c98a3c', '#3f5a34', noise2(p.x * 0.4, p.z * 0.4)).multiplyScalar(0.55 + 0.9 * smooth(0, 0.16, c)); }); mark(0);
      s.add(tube([V(0, 0.4, -9), V(0, 1, -12.5), V(0, 1.5, -15), V(0, 1.1, -17.6)], (t) => (t < 0.6 ? 1.7 + t * 0.9 : 2.3 - (t - 0.6) * 3.4), { seg: 12, ring: 9 }), {}, (p) => col('#d9c47e', '#55704a', noise2(p.x * 1.3, p.z * 1.3))); mark(0);
      for (const k of [-1, 1]) {
        s.ball(0.42, { p: [k * 1.75, 2, -15.9] }, '#101a18', 1); mark(0);
        const flip = (L0: number, z: number, w: number, sw: number) => sheet(8, 3, (a, v, q) => { const x = 5 + a * L0; q.set(k * x, -0.4 + (v - 0.5) * 0.02 - a * 0.6, z + a * a * sw + (v - 0.5) * w * (1.05 - a * 0.8) * (0.6 + a * 1.4 * (1 - a) + 0.2)); });
        s.add(flip(14, -6.5, 6.4, 9), {}, (p) => col('#d9c47e', '#4d6a48', smooth(0.35, 0.6, noise2(p.x * 0.9, p.z * 0.9)))); mark(1); s.add(flip(6, 8, 4.4, 4.5), {}, (p) => col('#d9c47e', '#4d6a48', noise2(p.x, p.z))); mark(-0.6);
      }
      const q = rng(5); for (let i = 0; i < 46; i++) { const a = q() * 6.28, d = Math.sqrt(q()) * 0.82, x = Math.cos(a) * 6 * d, z = Math.sin(a) * 8.6 * d, y = 4.1 * Math.sqrt(Math.max(0, 1 - d * d)) * 0.95; const c = q.pick(['#ff6a5e', '#ff9e4a', '#e85aa0', '#8f6fe0', '#58c9a4', '#f4d35e']); if (i % 3) s.cone(q.range(0.25, 0.7), q.range(1, 3), { p: [x, y + 0.7, z], r: [q.range(-0.4, 0.4), 0, q.range(-0.4, 0.4)] }, c, 6); else s.ball(q.range(0.5, 1.1), { p: [x, y, z], s: [1, 0.7, 1] }, c, 1); mark(0); }
      // the secret: a tin beach hut stuck among the coral, its window lit
      s.box(1.9, 1.9, 1.9, { p: [1.6, 4.6, 3.4], r: [0, 0.3, -0.12] }, '#f1e2c0'); mark(0); s.cone(1.8, 1.3, { p: [1.8, 6.1, 3.4], r: [0, 0.3 + Math.PI / 4, -0.12] }, '#d9493c', 4); mark(0);
      const g = s.build(); g.setAttribute('aLimb', new BufferAttribute(new Float32Array(limb), 1));
      const tm = sky.matte({ side: 2 }, { rim: 0.3, grain: 0.35, grainSize: 1.6, head: 'attribute float aLimb;', vertex: 'transformed.y += sin(kTime * 1.3 - abs(position.x) * 0.10) * aLimb * 5.5; transformed.z += cos(kTime * 1.3) * aLimb * 1.6;', fragment: caustic(Y, 0.8, 150) });
      const me = sp.mesh(g, tm, { s: 1.25 }, [nave - 160, L], 0), win = sp.mesh(new Shape().box(0.7, 0.8, 2, { p: [1.6, 4.7, 3.4], r: [0, 0.3, -0.12] }, '#ffc45a').build(), lamp, { s: 1.25 }, [nave - 160, L], 0), P = (x: number) => { const k = smooth(nave + 60, nave + 200, x), g0 = smooth(out - 150, out + 160, x), p = at(Math.min(L, x + lerp(150, -45, smooth(nave - 60, out + 20, x))), hand * lerp(36, 30, k) * (1 + g0 * 1.2), lerp(16, 3.5, k) + g0 * 60); return p; };
      sp.onTick((_, t) => { const p = P(t.s), n = P(t.s + 3).sub(p).normalize(); me.position.copy(p); me.position.y += Math.sin(t.time * 0.7) * 0.7; me.lookAt(me.position.clone().sub(n)); me.rotateZ(hand * 0.22); win.position.copy(me.position); win.quaternion.copy(me.quaternion); });
    }

    // The promenade goes on along the seabed, lamps still lit, as far as the trees; tents lean where the tide left them.
    {
      const post = new Shape().cyl(0.3, 0.45, 15, { p: [0, 7.5, 0] }, '#35524e', 6).torus(1.2, 0.16, { p: [0, 15.2, 0] }, '#35524e', 12), glow = new Shape().ball(0.95, { p: [-1.2, 14.4, 0] }, '#ffb64a', 1).ball(0.95, { p: [1.2, 14.4, 0] }, '#ffb64a', 1), pl: Pose[] = [], halo: Glow[] = [], s = new Shape();
      for (let q = dip + 130, i = 0; q < out + 40; q += 41, i++) for (const k of [-1, 1]) { if (r() < (q > nave ? 0.45 : 0.15)) continue; const p = tr.offFlat(q, k * 21, 0); p.y = floor(p.x, p.z, tr.near(p.x, p.z)) - 0.5; pl.push({ p, r: [r.range(-0.12, 0.12), Math.atan2(tr.at(q).fwd.x, tr.at(q).fwd.z), r.range(-0.16, 0.16)] }); halo.push({ p: p.clone().add(V(0, 14.6, 0)), size: 9, a: 0.5, color: '#ff9a3c' }); }
      const range: [number, number] = [dip, out + 150]; sp.scatter(post.build(), iron, pl)[0].userData.k = 1; sp.scatter(glow.build(), lamp, pl); glows(sp, halo, range);
      for (let i = 0; i < 16; i++) { const q = lerp(dip + 90, nave - 160, i / 15), k = i % 2 ? 1 : -1, d = r.range(38, 90), p = tr.offFlat(q, k * d, 0), R0 = r.range(7, 14), th = i % 3 ? '#cf4a3c' : '#2f8c8c'; p.y = floor(p.x, p.z, tr.near(p.x, p.z)); const tilt: [number, number, number] = [r.range(-0.2, 0.2), r() * 6, r.range(-0.2, 0.2)], c = (w: Vector3) => (Math.floor(Math.atan2(w.z - p.z, w.x - p.x) * 7 / Math.PI + 14) % 2 ? '#e8dcbe' : th); if (tr.dist(p.clone().add(V(-hand * 0, 9, 0))) < 24) continue;
        s.cyl(R0, R0 * 1.04, 7, { p: p.clone().add(V(0, 3, 0)), r: tilt }, c, 28).cone(R0 * 1.12, R0 * 1.1, { p: p.clone().add(V(0, 6.4 + R0 * 0.55, 0)), r: tilt }, c, 28); }
      sp.mesh(s.build(), sky.matte({ side: 2 }, { rim: 0.25, grain: 0.3, grainSize: 5, fragment: `gl_FragColor.rgb *= vec3(0.8, 1.0, 0.92) * (0.75 + 0.35 * kn(vKW * vec3(0.7, 0.12, 0.7))); ${wet}` }), {}, [A, nave + 100], 0);
    }
    // Blue dusk: pale bells drift up out of the dark, the first lights of what lies below.
    {
      const bell = sheet(18, 9, (a, v, q) => { const t = a * Math.PI * 2, w = Math.sin(v * 1.9) / 0.947, sc = 1 + (v > 0.85 ? 0.05 * Math.cos(t * 9) : 0); q.set(Math.cos(t) * w * sc, Math.cos(v * 1.9) * 0.8, Math.sin(t) * w * sc); }), s = new Shape().add(bell, {}, (p) => col('#ffb0d8', '#5a7cff', smooth(0.9, 0, p.y))).ball(0.35, { p: [0, 0.2, 0], s: [1, 0.7, 1] }, '#ffd0a0', 1), q = rng(6);
      for (let i = 0; i < 11; i++) { const a = i * 0.571, d = i % 2 ? 0.85 : 0.3, l = i % 2 ? 4.5 : 2.6; s.add(sheet(1, 9, (x, v, o) => o.set(Math.cos(a) * d * (1 - v * 0.4) + (x - 0.5) * (i % 2 ? 0.07 : 0.34) * (1 - v * 0.7) + Math.sin(v * 8 + i) * 0.1, -v * l, Math.sin(a) * d * (1 - v * 0.4) + Math.cos(v * 7 + i) * 0.1)), {}, (p) => col('#ff9ad0', '#3a58e0', -p.y / l)); }
      const jm = sky.matte({ side: 2, transparent: true, depthWrite: false }, { rim: 0, vertex: `{ float ph = instanceMatrix[3][0] * 0.3 + kTime * 1.6; float k = 1.0 + 0.13 * sin(ph + position.y * 1.2); transformed.xz *= k; transformed.y += sin(ph) * 0.12; transformed.x += sin(kTime * 0.8 + position.y * 1.4 + ph) * 0.12 * max(0.0, -position.y); }`, fragment: '{ float e = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6); gl_FragColor.rgb = vColor.rgb * (0.35 + 1.5 * e); gl_FragColor.a = 0.25 + 0.7 * e; }' }), jl: Pose[] = [];
      for (let i = 0; i < 26; i++) { const x = r.range(out + 70, L - 95), k = i % 2 ? 1 : -1, z = r.range(2.5, 9); jl.push({ p: tr.offFlat(x, k * (z * 1.4 + r.range(12, 70)), r.range(-22, 26)), s: z, r: [r.range(-0.3, 0.3), q() * 6, r.range(-0.3, 0.3)] }); }
      const [j] = sp.scatter(s.build(), jm, jl); sp.onTick((_, t) => { j.visible = t.s > out - 150; });
    }

    { // coral has moved into the fairground
      const s = new Shape(), q = rng(12), tint = ['#e8604a', '#f0a04a', '#c8508a', '#e8d070', '#7a5ac0'];
      s.add(tube([V(-2.6, -0.6, 0), V(-1, 1, 0.4), V(1.2, 0.9, -0.3), V(2.8, -0.8, 0.2)], (t) => 1.5 - Math.abs(t - 0.5), { seg: 8, ring: 7 }), {}, '#5f5a4c');
      for (let i = 0; i < 16; i++) { const a = q() * 6.28, d = q() * 2.6, h = q.range(1.2, 4.2); s.cone(q.range(0.22, 0.5), h, { p: [Math.cos(a) * d, 0.8 + h * 0.4, Math.sin(a) * d * 0.6], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5] }, tint[i % 3], 5); }
      for (const [x, a] of [[-2, 0.3], [1.6, -0.5]]) s.add(sheet(8, 5, (u0, v, o) => { const t = (u0 - 0.5) * 2.3; o.set(x + Math.sin(t) * v * 3.4, 0.6 + Math.cos(t) * v * 3.8 * (0.9 + 0.1 * Math.cos(u0 * 25)), a + Math.sin(u0 * 9) * 0.25 * v); }), {}, x < 0 ? '#c8508a' : '#f0a04a');
      const cl: (Pose & { at: number })[] = []; for (let i = 0; i < (low ? 50 : 84); i++) { const x = r.range(dip + 40, out + 40), p = at(x, r.sign() * r.range(13, 95), 0); if (tr.near(p.x, p.z).d < 12) continue; p.y = floor(p.x, p.z, tr.near(p.x, p.z)) - 0.3; cl.push({ p, r: [0, r() * 6, 0], s: r.range(0.7, 2.1), at: x }); }
      sp.scatter(s.build(), sky.matte({ side: 2 }, { rim: 0.3, grain: 0.4, grainSize: 1.5, fragment: `gl_FragColor.rgb += vColor.rgb * 0.12; ${wet}` }), cl, { reach: 230, group: 160 });
    }

    // Gulls over the fair.
    const bird = new Shape().add(sheet(8, 2, (a, v, q) => { const x = (a - 0.5) * 2; q.set(x * 1.7, 0, (v - 0.5) * (0.6 - Math.abs(x) * 0.4) + Math.abs(x) * 0.3); }), {}, (p) => col('#ffffff', '#41465a', smooth(1.2, 1.5, Math.abs(p.x)))).cone(0.16, 1.5, { r: [-Math.PI / 2, 0, 0], p: [0, 0, -0.2] }, '#fff7ee', 5).build();
    flock(sp, { geo: bird, count: low ? 14 : 26, spread: [30, 10, 40], flap: 0.5, beat: 4, seed: ctx.seed, s: [60, dip + 60], at: (t, p, l) => { p.copy(at(t.s + 40, -hand * 36, 13)); l.copy(p).add(tr.at(t.s + 40).fwd); } });
    motes(sp, { count: 420, size: 0.07, color: '#eafff0', color2: '#9fe8c0', box: 60, drift: [0.2, 0.5, 0.1], opacity: (x) => 0.75 * smooth(u(dip), u(dip) + 0.03, x) });
    const fizz = motes(sp, { count: 260, size: 0.28, color: '#f2fff8', box: 36, drift: [0, 5, 0], wobble: 0.3, opacity: (x) => 0.8 * bump(u(dip) + 0.004, u(dip) + 0.015, u(dip) + 0.06, u(dip) + 0.14, x) });
    sp.onTick(() => { fizz.visible = fizz.visible && sea.under; });
    Score.for(sp, { root: 48, scale: [0, 2, 4, 7, 9, 11], chords: [0, 3, 4, 2, 0, 5], tempo: 72, beats: 3, tune: [[4, 2], [5, 1], [4, 1], [2, 2], [3, 3], [1, 2], [2, 1], [0, 4], [null, 2]],
      keys: [{ u: 0, wind: 0.3, pad: 0.3, bright: 0.4 }, { u: 0.08, pluck: 0.8, lead: 0.7, bass: 0.4, wind: 0.25, bright: 0.85 }, { u: u(A), pluck: 0.7, lead: 0.5, wind: 0.4, hiss: 0.4, bright: 0.8 }, { u: u(dip) + 0.012, water: 1, hiss: 0.9, bass: 0.7, bright: 0.15 }, { u: u(dip) + 0.07, water: 0.7, bell: 0.5, pad: 0.6, bright: 0.35 }, { u: u(nave), water: 0.35, choir: 0.9, bell: 0.7, pad: 0.7, bass: 0.6, bright: 0.65 }, { u: u(out), choir: 1, pad: 0.9, lead: 0.4, bass: 0.7, water: 0.4, bright: 0.6 }, { u: 1, water: 0.7, pad: 0.4, bass: 0.3, bright: 0.15 }] });
    return sp;
  },
};
export default def;
