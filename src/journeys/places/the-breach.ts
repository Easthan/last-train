// The Breach: up from the blue dark in a slow spiral with a pod of singers, through the roof of the sea, and into the aurora beside them.
import { AdditiveBlending, BufferAttribute, IcosahedronGeometry, Mesh, Vector3 } from 'three';
import { bump, clamp, col, fbm, lerp, motes, noise2, noise3, PassageDef, Pose, Puff, puffs, ridge, rng, Score, seam, Shape, sheet, smooth, Space, Track, tube, warp } from '../kit';
import { burst, caustic, shafts, shoals, water } from './parts/deepwater';

/** A path given as points at moments of the ride, smooth through all of them. */
class Way {
  s: number[] = []; p: Vector3[] = [];
  add(s: number, p: Vector3) { this.s.push(s); this.p.push(p); return this; }
  at(x: number, out = new Vector3()): Vector3 {
    const S = this.s, P = this.p, n = S.length; let i = 0; while (i < n - 2 && x > S[i + 1]) i++;
    const h = S[i + 1] - S[i], t = clamp((x - S[i]) / h, -0.5, 1.5), T = (j: number) => { const a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1); return P[b].clone().sub(P[a]).multiplyScalar(h / (S[b] - S[a])); };
    const t2 = t * t, t3 = t2 * t; return out.copy(P[i]).multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(T(i), t3 - 2 * t2 + t).addScaledVector(P[i + 1], -2 * t3 + 3 * t2).addScaledVector(T(i + 1), t3 - t2);
  }
}

const def: PassageDef = {
  id: 'the-breach', title: 'The Breach', from: ['deep'], to: ['sky', 'land', 'sea'], seconds: 68,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 131), hand = r.sign(), low = ctx.quality === 'low', V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
    const tr = new Track().go(120).go(240, { pitch: 10, yaw: 24 * hand }); const h0 = tr.length;
    tr.go(1060, { yaw: 455 * hand, bank: 13 * hand }); const h1 = tr.length;
    tr.go(170, { pitch: 17 }).go(70); const S0 = tr.length - 30; tr.go(200, { pitch: -26 }); const top = tr.length;
    tr.go(330, { pitch: -2, yaw: 12 * hand }).go(200, { pitch: 1 }).go(70);
    const L = tr.length, Y = tr.at(S0).p.y + 1, u = (s: number) => s / L, at = (s: number, x: number, y: number) => tr.offFlat(clamp(s, 0, L), x, y), f0 = tr.at(S0 + 40), fd = V(f0.fwd.x, 0, f0.fwd.z).normalize(), rd = V(-fd.z, 0, fd.x);
    const md = rd.clone().multiplyScalar(hand * 0.9).addScaledVector(fd, 0.55).normalize(), moon: [number, number, number] = [md.x, 0.42, md.z], wet: [number, number, number] = [md.x * 0.25, 1, md.z * 0.25];
    const sp = new Space(ctx, tr, {
      keys: [
        { u: 0, top: '#081434', horizon: '#1f4d70', bottom: '#0a1c30', glow: '#a8c8f0', glowSize: 14, glowAmount: 0.35, sun: moon, sunColor: '#d6e6ff', sunLight: 1.7, disc: 1, hemi: 0.85, hemiSky: '#8fd8d0', hemiGround: '#44689a', fog: 0.0007, mist: 0.004, mistY: Y, mistFall: 9, stars: 1, aurora: 1.5, clouds: 0 },
        { u: u(top + 170) }, { u: u(L - 230), top: '#1a2c5a', horizon: '#6f93ae', bottom: '#5a7890', fog: 0.0042, stars: 0.6, aurora: 0.8, mist: 0 }, seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 42], [u(h0), 40], [u(h1), 44], [u(S0), 44], [u(S0 + 130), 27], [u(top), 17], [u(top + 170), 18], [u(top + 330), 36], [1, 42]],
      rails: [[0, 'none']], gate: { kind: 'cloud', radius: 9, color: '#dfe4e8' },
      weather: [{ u: 0, bubbles: 0.2 }, { u: u(S0 - 90), bubbles: 0.4 }, { u: u(S0 - 10), bubbles: 1 }, { u: u(S0 + 20), spray: 1, rain: 0.8 }, { u: u(top), spray: 0.5, rain: 0.1 }, { u: u(top + 200), spray: 0.15, frost: 0.25 }, { u: 1, spray: 0.3 }],
    });
    const sky = sp.sky;
    const sea = water(sp, {
      y: Y, a: S0 - 130, b: S0 + 150, cross: S0 - 6, foam: 0.35, amp: 1.25, deep: '#0a2c48', shallow: '#2f8f9f',
      below: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.085, top: '#0b466e', horizon: '#04223c', bottom: '#010812', glow: '#6fd0e8', glowSize: 4, glowAmount: 0.18, sun: wet, sunColor: '#a8e4ff', sunLight: 1.0, disc: 0, hemi: 0.6, hemiSky: '#4fa8d8', hemiGround: '#0a2038', fog: 0.0056, stars: 0, aurora: 0, clouds: 0, mist: 0 },
        { u: u(h0 + 500), top: '#1a7a9c', horizon: '#07385a', bottom: '#02101f', sunLight: 1.6, hemi: 0.8 },
        { u: u(S0 - 60), top: '#3fc4a4', horizon: '#0f5f7a', bottom: '#052840', glow: '#a0ffd8', glowAmount: 0.4, sunLight: 2.1, hemi: 1.0, hemiSky: '#7ff0d0', fog: 0.005 }, { u: 1 },
      ],
    });
    // The middle of the spiral.
    const C = V(); { let n = 0; for (let s = h0 + 180; s < h1 - 180; s += 20) { C.add(tr.at(s).p); n++; } C.multiplyScalar(1 / n); }

    await ctx.breathe();
    // The singers. A head like a ship's bow, four wings, sails of light along the spine.
    const LEN = 27; // half length
    const beast = await (async () => {
      const s = new Shape(), limb: number[] = [], glow: number[] = [];
      const mark = (lf: (x: number, y: number, z: number) => number, gl: (x: number, y: number, z: number) => number) => { const q = s.parts[s.parts.length - 1].getAttribute('position'); for (let i = 0; i < q.count; i++) { limb.push(lf(q.getX(i), q.getY(i), q.getZ(i))); glow.push(gl(q.getX(i), q.getY(i), q.getZ(i))); } };
      const prof = (v: number) => 6.6 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.02 + v * 0.98) ** 0.62), 0.85) * (1 - 0.55 * smooth(0.45, 0.95, v)) + 0.5;
      const back = (p: Vector3) => { const w = prof((p.z + LEN) / (2 * LEN)); return p.y / w; };
      s.add(sheet(40, 64, (a, v, o) => {
        const t = a * 6.2832, w = prof(v) * Math.sqrt(Math.min(1, v / 0.07 + 0.0004)), y = Math.sin(t), x = Math.cos(t), jaw = smooth(0.42, 0.12, v) * smooth(0, 0.05, v);
        const groove = y < -0.1 ? 1 - 0.05 * Math.max(0, Math.sin(t * 22)) * smooth(0.6, 0.2, v) * smooth(0.02, 0.1, v) : 1, lip = 1 + 0.10 * Math.exp(-(((y + 0.12) / 0.09) ** 2)) * jaw;
        o.set(x * w * (1.12 + 0.18 * jaw) * groove * lip, (y > 0 ? y * w * (0.86 - 0.22 * jaw) : y * w * (0.8 + 0.28 * jaw) * groove) + 0.6 * smooth(0.8, 1, v), -LEN + v * 2 * LEN);
      }), {}, (p) => { const b = back(p) + 0.18 * fbm(p.x * 0.2, p.z * 0.14, 3, 3), c = col('#e9dcc4', '#24406e', smooth(-0.32, 0.02, b)); if (b > 0) c.lerp(col('#10224a', '#5a3f86', noise3(p.x * 0.18, p.y * 0.2, p.z * 0.12)), smooth(0.1, 0.8, b)); else { const st = Math.cos(Math.atan2(p.y / 0.95, p.x / 1.15) * 26); c.lerp(col('#7a6f9a', '#fff0d2', 0.5 + 0.5 * st), 0.75 * smooth(20, 4, p.z) * smooth(-0.15, -0.4, b)); } return c; });
      mark(() => 0, () => 0); await ctx.breathe();
      const wing = (k: number, z: number, y: number, span: number, ch: number, sweep: number, dr: number) => { s.add(sheet(14, 6, (a, v, o) => { const x = a * span, c = ch * (1 - a * 0.92) ** 0.7 * (1 + 0.5 * a * (1 - a)), sc = v > 0.75 ? 0.6 * Math.abs(Math.sin(a * 22)) * (1 - a) : 0; o.set(k * (3.6 + x), y + dr * a * a - 0.25 * Math.sin(v * Math.PI) * -1 * (1 - a), z + sweep * a ** 1.4 + (v - 0.35) * c + sc); }), {}, (p) => col('#2b4a80', '#8f7ad8', smooth(0.1, 1, (Math.abs(p.x) - 3.6) / span))); mark((x) => Math.max(0, Math.abs(x) - 4) / span, (x) => 0.35 * smooth(0.5, 1, (Math.abs(x) - 3.6) / span)); };
      for (const k of [-1, 1]) {
        wing(k, -9, -2.2, 25, 10, 15, -2); wing(k, 8, -0.6, 11, 5.5, 8, 0);
        s.add(sheet(10, 6, (a, v, o) => { const x = a * 11.5; o.set(k * x, 0.9 + 0.8 * a, LEN - 2.5 + 5.5 * a ** 1.3 + (v - 0.3) * 6.2 * (1 - a) ** 0.6 * (0.55 + a)); }), {}, (p) => col('#24406e', '#9a80e0', Math.abs(p.x) / 11)); mark((x) => 0.35 * Math.abs(x) / 11, (x) => 0.3 * smooth(4, 11, Math.abs(x)));
        // eye, and the bright brow over it
        s.ball(0.62, { p: [k * 6.75, 0.1, -LEN + 13.5] }, '#060a14', 1); mark(() => 0, () => 0); s.torus(0.85, 0.18, { p: [k * 6.85, 0.15, -LEN + 13.5], r: [0, Math.PI / 2, 0] }, '#ffcf80', 14); mark(() => 0, () => 1.4);
        // constellations down the flank
        for (let i = 0; i < 26; i++) { const v = 0.13 + i * 0.031, w = prof(v), a = 0.30 + 0.26 * Math.sin(i * 0.9), jaw = smooth(0.42, 0.12, v); s.ball(i % 5 === 0 ? 0.42 : 0.24, { p: [k * Math.cos(a) * w * (1.13 + 0.18 * jaw), Math.sin(a) * w * (0.86 - 0.22 * jaw), -LEN + v * 2 * LEN] }, i % 5 ? '#7af0ff' : '#ffd890', 0); mark(() => 0, () => 2.2); }
        s.add(tube([V(k * 2, -4.2, -LEN + 3), V(k * 5, -8, -LEN + 8), V(k * 6, -9, -LEN + 17), V(k * 4.6, -9.6, -LEN + 28)], (t) => 0.24 * (1 - t * 0.8), { seg: 14, ring: 4 }), {}, '#b9a0f0'); mark(() => 0, (_x, _y, z) => smooth(-LEN + 12, -LEN + 28, z) * 1.2);
      }
      await ctx.breathe();
      // sails
      for (let i = 0; i < 9; i++) { const v = 0.24 + i * 0.075, w = prof(v), h = (4.6 - Math.abs(i - 2.6) * 0.5) * 1.15; s.add(sheet(4, 5, (a, q, o) => o.set(0, w * 0.8 + q * h, -LEN + v * 2 * LEN + (a - 0.5) * 3.7 * (1 - q * 0.75) + q * q * 3.4)), {}, (p) => col('#3a5cc0', '#6ff5e0', smooth(w * 0.8, w * 0.8 + h, p.y))); mark(() => 0, (_x, y) => 0.25 + 0.9 * smooth(w * 0.8, w * 0.8 + h, y)); }
      // the long banner of the tail
      for (const k of [-1, 0, 1]) { s.add(sheet(1, 26, (a, v, o) => o.set(k * 1.6 + k * v * 3 + (a - 0.5) * 0.9 * (1 - v), 1.1 + (a - 0.5) * 0.7 * (1 - v), LEN + 1 + v * 24)), {}, (p) => col('#7a6ae0', '#7af0ff', (p.z - LEN) / 24)); mark(() => 0, () => 0.7); }
      await ctx.breathe(); const g = s.build(); g.setAttribute('aLimb', new BufferAttribute(new Float32Array(limb), 1)); g.setAttribute('aGlow', new BufferAttribute(new Float32Array(glow), 1)); return g;
    })();
    await ctx.breathe();
    const skinM = sky.matte({ side: 2 }, {
      rim: 0.5, grain: 0.3, grainSize: 1.4, head: 'attribute float aLimb, aGlow; varying float vGl;',
      vertex: `{ vGl = aGlow; float ph = kTime * 1.25 + modelMatrix[3][0] * 0.01, z = position.z; float am = 0.4 + 2.6 * smoothstep(-12.0, 32.0, z) + 0.05 * max(0.0, z - 27.0); transformed.y += sin(ph - z * 0.085) * am; transformed.y += sin(ph * 0.8 - abs(position.x) * 0.07 + 0.6) * aLimb * 8.5; transformed.z += cos(ph * 0.8) * aLimb * 2.0; transformed.x += step(27.5, z) * sin(ph * 1.3 - z * 0.25 + position.x) * (z - 27.0) * 0.07; }`,
      fragment: `${caustic(Y, 0.55, 60)} { float wetUp = smoothstep(${(Y - 1).toFixed(1)}, ${(Y + 2).toFixed(1)}, vKW.y); vec3 Nw = normalize(normal * mat3(viewMatrix)); vec3 H = normalize(kSunDir + kV); gl_FragColor.rgb += kSunColor * pow(max(dot(Nw, H), 0.0), 40.0) * (0.35 + 0.9 * wetUp); gl_FragColor.rgb += vec3(0.10, 0.55, 0.40) * vColor.rgb * wetUp * max(Nw.y, 0.0) * 1.6; gl_FragColor.rgb += vColor.rgb * vec3(0.30, 0.42, 0.62) * (1.0 - 0.5 * wetUp) * (0.35 + 0.5 * max(-Nw.y, 0.0)) * 0.9; float run = 0.55 + 0.75 * pow(0.5 + 0.5 * sin(vKPos.z * 0.16 + kTime * 2.4), 3.0); gl_FragColor.rgb += vColor.rgb * vGl * run * 1.25; }`,
    });
    // [size, along the track before the leap, sideways, height, leap start after the breach, leap length, sideways when leaping, how high]
    const I = -1, O = 1, pod: { z: number; ds: number; x: number; y: number; go: number; len: number; lx: number; h: number; ahead: number }[] = [
      { z: 0.95, ds: -45, x: O * 40, y: 12, go: 12, len: 175, lx: -34, h: 72, ahead: 34 },
      { z: 1.05, ds: 25, x: I * 42, y: 6, go: 50, len: 190, lx: 40, h: 92, ahead: 22 },
      { z: 1.15, ds: -75, x: O * 58, y: -14, go: 120, len: 175, lx: -66, h: 88, ahead: 12 },
      { z: 1.75, ds: 60, x: I * 66, y: -4, go: 185, len: 200, lx: 56, h: 112, ahead: 14 }, // the oldest, last of the grown ones
      { z: 0.9, ds: 110, x: O * 48, y: 20, go: 262, len: 160, lx: -52, h: 84, ahead: 22 },
      { z: 0.42, ds: 5, x: I * 26, y: 7, go: 330, len: 130, lx: 21, h: 82, ahead: 8 }, // the calf, late, and so pleased
    ];
    const secs = (s: number) => { let t = 0; const P = [[S0 - 60, 44], [S0, 44], [S0 + 130, 27], [top, 17], [top + 170, 18], [top + 330, 36], [L, 42]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (s <= a[0]) break; const e = Math.min(s, b[0]), v = lerp(a[1], b[1], (e - a[0]) / (b[0] - a[0])); t += (e - a[0]) / ((a[1] + v) / 2); } return t; };
    const tS = secs(S0), waterC = '#8fb8cc', K = -hand;
    for (let i = 0; i < pod.length; i++) { const b = pod[i]; await ctx.breathe();
      const w = new Way(), s1 = S0 + b.go, s2 = s1 + b.len, hop = (q: number) => { const k = (q - s1) / b.len; return at(S0 + 40, 0, 0).setY(Y).addScaledVector(rd, b.lx * hand * (1 + 0.12 * k)).addScaledVector(fd, b.go + b.ahead + k * (b.len * 0.72)).add(V(0, 4 * b.h * k * (1 - k) - 3, 0)); };
      for (let s = 0; s < h1 - 60; s += 50) { const q = s + b.ds * (1 + 0.35 * Math.sin(s * 0.006 + i)), rise = smooth(0, h0 + 260, s), p = at(Math.min(q, h1 + 60), K * b.x * lerp(1.9, 1, rise) * (1 + 0.14 * Math.sin(s * 0.009 + i * 2)), b.y + (1 - rise) * -46 + 7 * Math.sin(s * 0.008 + i * 1.7)); p.y = Math.min(p.y, Y - 12 * b.z - 4); w.add(s, p); }
      const l0 = hop(s1), dv = hop(s1 + 8).sub(l0).normalize(); w.add(s1 - 75, l0.clone().addScaledVector(dv, -72)); w.add(s1 - 35, l0.clone().addScaledVector(dv, -34));
      for (let k = 0; k <= 8; k++) w.add(s1 + (b.len * k) / 8, hop(s1 + (b.len * k) / 8));
      const l1 = hop(s2), de = l1.clone().sub(hop(s2 - 8)).normalize(); w.add(s2 + 40, l1.clone().addScaledVector(de, 38)); w.add(s2 + 110, l1.clone().addScaledVector(de, 80).addScaledVector(fd, 40));
      const m = sp.mesh(beast, skinM, { s: b.z }, [0, s2 + 100], 0); m.frustumCulled = false; const p = V(), n = V(), up = V(), pr = V();
      sp.onTick((_, t) => { w.at(t.s, p); w.at(t.s + 5, n); w.at(t.s - 5, pr); m.position.copy(p); up.copy(pr).add(n).multiplyScalar(0.5).sub(p); const air = smooth(s1, s1 + b.len * 0.5, t.s) * (1 - smooth(s2, s2 + 40, t.s)); m.up.set(0, 1, 0).addScaledVector(rd, Math.sin(air * Math.PI * 0.5) * hand * (b.lx > 0 ? -0.8 : 0.8) * (i % 2 ? 1 : 0.6)); m.lookAt(p.clone().multiplyScalar(2).sub(n)); });
      // water torn up, water pouring off, water thrown aside
      const t1 = secs(s1) - 0.15, t2 = secs(s2) - 0.2, dur = t2 - t1, q = low ? 0.5 : 1;
      burst(sp, { p: hop(s1).setY(Y), count: 1300 * q * Math.min(1.4, b.z) | 0, up: [6, 27 * Math.sqrt(b.z)], out: [2, 9 * b.z], ring: 7 * b.z, size: 0.9 * b.z + 0.45, color: waterC, lean: fd.clone().multiplyScalar(6), last: 6, seed: i, clock: (t) => secs(t.s) - t1 });
      burst(sp, { p: hop(s2).setY(Y), count: 1500 * q * Math.min(1.4, b.z) | 0, up: [5, 24 * Math.sqrt(b.z)], out: [6, 17 * b.z], ring: 9 * b.z, size: 1.0 * b.z + 0.5, color: waterC, last: 5.5, seed: i + 20, clock: (t) => secs(t.s) - t2 });
      const g1 = V(), g2 = V(); burst(sp, { p: hop(s1), floor: Y, count: 1100 * q * Math.min(1.4, b.z) | 0, up: [0, 0], out: [0, 0], size: 0.6 * b.z + 0.25, color: waterC, last: 3.4, seed: i + 40, clock: (t) => secs(t.s) - t1, emit: (rr, pp, vv) => { const k = rr() ** 1.8 * 0.8, sx = s1 + k * b.len; w.at(sx, g1); w.at(sx + 4, g2); const tan = g2.clone().sub(g1).normalize(), z = (rr() - 0.45) * 2 * LEN * b.z * 0.9, a = rr() * 6.28; pp.copy(g1).addScaledVector(tan, z).add(V(Math.cos(a) * 5 * b.z, Math.sin(a) * 3.5 * b.z - 2, Math.sin(a * 1.7) * 5 * b.z)); if (rr() < 0.4) { const sd = rr() < 0.5 ? -1 : 1; pp.addScaledVector(rd, sd * rr() * 20 * b.z); } vv.copy(tan).multiplyScalar(11).add(V((rr() - 0.5) * 4, (rr() - 0.5) * 3, (rr() - 0.5) * 4)); return k * dur; } });
    }
    await ctx.breathe();

    // Our own breach: a tower of water with a train inside it.
    {
      const o = V().copy(tr.at(S0).p).setY(Y), q = low ? 0.55 : 1, lean = fd.clone().multiplyScalar(17), clock = (t: { s: number }) => secs(t.s) - tS;
      burst(sp, { p: o, count: 3200 * q | 0, up: [8, 40], out: [2, 9], ring: 5, size: 1.5, color: '#9cc4d6', lean, last: 7.5, spread: 2.2, seed: 77, clock });
      burst(sp, { p: o, count: 500 * q | 0, up: [6, 26], out: [5, 16], ring: 9, size: 3.2, color: '#6f9fb4', lean, last: 5, spread: 1.5, seed: 78, clock });
      // a crown that opens where the nose came through
      const cg = sheet(72, 16, (a, v, p) => p.set(Math.cos(a * 6.2832), v, Math.sin(a * 6.2832))), T = { value: 0 }, cm = sky.shader({ side: 2, transparent: true, depthWrite: false, uniforms: { uT: T }, head: 'uniform float uT; varying vec2 vC;', vertex: `float a = atan(position.z, position.x), v = position.y; float n = kn(vec3(a * 3.0 + 20.0, 1.0, 2.0)) + 0.5 * kn(vec3(a * 11.0 + 50.0, 4.0, 1.0)); float H = max(0.0, 27.0 * uT - 7.5 * uT * uT) * (0.45 + 0.75 * n), rr = 5.0 + uT * 6.5 + v * v * (4.0 + uT * 4.0); vC = vec2(a, v); wp = (modelMatrix * vec4(cos(a) * rr, v * H - 0.6, sin(a) * rr, 1.0)).xyz + vec3(${(fd.x * 5).toFixed(2)}, 0.0, ${(fd.z * 5).toFixed(2)}) * uT * v;`,
        fragment: `float n = kn(vec3(vC.x * 14.0 + 60.0, vC.y * 1.6 - uT * 1.4, 1.0)) * 0.6 + kn(vec3(vC.x * 46.0 + 190.0, vC.y * 3.5 - uT * 3.0, 2.0)) * 0.4; float a = smoothstep(vC.y * 0.75, vC.y * 0.75 + 0.3, n + 0.12) * smoothstep(3.4, 1.8, uT) * smoothstep(3.0, 20.0, length(vKRay)); col = vec4(mix(vec3(0.25, 0.62, 0.66), vec3(0.85, 0.97, 1.0), n + vC.y * 0.4) * (0.35 + 0.65 * kSunColor), a * 0.85);` });
      const crown = sp.mesh(cg, cm, { p: o }); crown.renderOrder = 9; crown.frustumCulled = false; sp.onTick((_, t) => { T.value = clock(t); crown.visible = T.value > 0 && T.value < 3.4; });
      // what still pours from the sills
      const cu: number[] = []; void cu; const pour = burst(sp, { p: tr.at(S0).p, floor: Y, count: 2400 * q | 0, up: [0, 0], out: [0, 0], size: 0.42, color: '#a8ccdc', last: 2.6, seed: 79, clock, emit: (rr, p, v) => { const T0 = rr() ** 1.5 * 5.2; let s = S0; while (secs(s) - tS < T0 && s < L) s += 3; const f = tr.at(s - rr() * 100), k = rr() < 0.5 ? -1 : 1; p.copy(f.p).addScaledVector(f.right, k * (1.9 + rr() * 0.4)).add(V(0, rr() < 0.5 ? 0.4 : 4, 0)); v.copy(f.fwd).multiplyScalar(14).addScaledVector(f.right, k * (1 + rr() * 2.5)); return p.y < Y ? 99 : T0; } }); void pour;
    }
    await ctx.breathe();

    // A living column in the eye of the spiral, and light coming down it.
    const fish = new Shape().add(sheet(4, 3, (a, v, q) => { const t = a * 6.2832, w = Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.03)) ** 0.8; q.set(Math.cos(t) * 0.14 * w, Math.sin(t) * 0.34 * w, v * 2 - 1); })).add(sheet(1, 1, (a, v, q) => q.set(0, (a - 0.5) * (0.2 + v * 0.95), 0.85 + v * 0.5 + Math.abs(a - 0.5) * 0.3))).build(), yb = tr.at(h0).p.y - 40;
    shoals(sp, { geo: fish, a: '#c8f4ff', b: '#1f5f98', s: [60, S0 + 20], speed: 13, glow: 0.12, schools: Array.from({ length: 11 }, (_, i) => ({ p: V(C.x + 7 * Math.sin(i * 1.1), lerp(yb, Y - 14, i / 10), C.z + 7 * Math.cos(i * 1.3)), r: 25 + 12 * Math.sin(i * 0.8 + 1), h: 13, n: (low ? 110 : 210), dir: hand, size: 1.35 })) });
    const rays: { p: Vector3; len: number; wide: number; a: number }[] = [], dn: [number, number, number] = [-wet[0], -1, -wet[2]];
    for (let i = 0; i < (low ? 26 : 46); i++) { const a = r() * 6.28, d = i < 16 ? r.range(0, 34) : r.range(40, 260); rays.push({ p: V(C.x + Math.cos(a) * d, Y, C.z + Math.sin(a) * d), len: r.range(120, 230), wide: r.range(4, 13), a: r.range(0.4, 1) }); }
    shafts(sp, sea, rays, { dir: dn, color: '#7fffd8', s: [0, S0 + 60], opacity: (x) => 0.65 * smooth(0.08, 0.4, x) });

    // Ice: small above, vast below.
    {
      const ice = (seed: number) => { const g = warp(new IcosahedronGeometry(1, low ? 9 : 14), (p) => { const n = p.clone(), k = ridge(n.x * 1.7 + seed * 3, n.z * 1.7 + n.y * 1.1, 4), cr = fbm(n.x * 1.4 + seed, n.y * 1.4, n.z * 1.4, 4); p.multiplyScalar(0.72 + 0.42 * k + 0.32 * cr); if (p.y > 0) p.y = Math.min(p.y, 0.16 + 0.3 * k) * (0.7 + 0.5 * k); else { p.y *= 2.1; const t = 1 + p.y * 0.30; p.x *= Math.max(0.12, t); p.z *= Math.max(0.12, t); } }); return new Shape().add(g, {}, (p) => (p.y > 0 ? col('#eaf6ff', '#9fd0ea', noise2(p.x * 4, p.y * 12)) : col('#7fd8e0', '#1f6f98', smooth(0, -1.6, p.y)))).build(); };
      const im = sky.matte({}, { rim: 0.5, grain: 0.45, grainSize: 5, grainY: 0.4, fragment: `${caustic(Y, 0.5, 70)} { float ab = smoothstep(${(Y - 0.5).toFixed(1)}, ${(Y + 2).toFixed(1)}, vKW.y); gl_FragColor.rgb += vec3(0.06, 0.24, 0.22) * vColor.rgb * ab * max(0.2, kRimAmt); gl_FragColor.rgb += vec3(0.05, 0.35, 0.4) * vColor.rgb * (1.0 - ab) * exp((vKW.y - ${Y.toFixed(1)}) / 45.0); }` });
      const A: Pose[] = [], B: Pose[] = [], put = (p: Vector3, z: number) => { p.y = Y; (A.length <= B.length ? A : B).push({ p, r: [0, r() * 6, 0], s: z }); };
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, d = r.range(205, 270), p = V(C.x + Math.cos(a) * d, 0, C.z + Math.sin(a) * d), z = r.range(38, 62); if (tr.near(p.x, p.z).d < z * 1.45 + 30) continue; put(p, z); }
      for (let i = 0; i < 9; i++) { const k = i % 2 ? 1 : -1, p = at(S0, 0, 0).addScaledVector(fd, -40 + i * 120).addScaledVector(rd, k * r.range(190, 420)); const z = r.range(45, 105); if (tr.near(p.x, p.z).d < z * 1.45 + 95) continue; put(p, z); }
      if (A.length) sp.scatter(ice(ctx.seed), im, A); await ctx.breathe(); if (B.length) sp.scatter(ice(ctx.seed + 5), im, B);
    }
    await ctx.breathe();

    // The way out: a bank of moonlit cloud.
    const veil: Puff[] = [], bank: Puff[] = [];
    for (let i = 0; i < (low ? 26 : 44); i++) { const s = r.range(top + 330, L), k = r.sign(), z = r.range(38, 80), p = at(s, k * r.range(z + 25, 300), r.range(z - 58, 12)); if (tr.dist(p) > z + 14) bank.push({ p, size: z, a: r.range(0.35, 0.7), stretch: 1.5 }); }
    puffs(sp, bank, { s: [S0, L], reach: 0, color: '#b8cee4', shade: '#4f6f9c', near: 0.5 });
    for (let s = L - 420; s < L; s += 14) { const k = smooth(L - 430, L - 160, s); for (let j = 0; j < 2; j++) veil.push({ p: tr.off(s, r.sign() * r.range(15, 42), r.range(-16, 15)), size: r.range(15, 30), a: 0.2 + 0.4 * k }); }
    puffs(sp, veil, { s: [S0, L], reach: 0, color: '#cfe0f0', shade: '#5f7fa8' });
    void AdditiveBlending; void Mesh;
    motes(sp, { count: 460, size: 0.07, color: '#a8f0ff', color2: '#c8b8ff', box: 64, drift: [0.1, 0.8, 0.1], twinkle: 0.4, opacity: (x) => 0.8 * bump(0.03, 0.1, u(S0) - 0.01, u(S0), x) });
    const fizz = motes(sp, { count: 340, size: 0.3, color: '#e8fff8', box: 40, drift: [0, 6, 0], opacity: (x) => 0.85 * bump(u(h1), u(h1) + 0.05, u(S0) + 0.02, u(S0) + 0.05, x) }); sp.onTick(() => { fizz.visible = fizz.visible && sea.under; });
    Score.for(sp, { root: 45, scale: [0, 2, 3, 7, 9, 10], chords: [0, 2, 4, 1, 3, 5], tempo: 76, tune: [[0, 2], [3, 2], [5, 1], [6, 3], [4, 2], [3, 2], [7, 4], [6, 1], [4, 3], [null, 2]], echo: 0.6,
      keys: [{ u: 0, water: 0.7, pad: 0.3, bright: 0.12 }, { u: 0.09, water: 0.5, lead: 0.5, pad: 0.6, bright: 0.3 }, { u: u(h0 + 200), choir: 0.6, lead: 0.7, bass: 0.6, water: 0.4, bright: 0.4 }, { u: u(h1), choir: 0.9, drum: 0.7, bass: 0.9, pluck: 0.4, water: 0.4, bright: 0.6 }, { u: u(S0 - 25), choir: 1, drum: 1, bass: 1, rumble: 0.8, hiss: 0.7, bright: 0.35 }, { u: u(S0 + 12), hiss: 1, wind: 0.8, rumble: 0.5, bright: 1 }, { u: u(top - 40), wind: 0.3, bell: 0.9, choir: 0.9, pad: 0.8, bright: 0.9 }, { u: u(top + 150), lead: 0.9, choir: 0.8, bell: 0.6, pad: 0.8, bass: 0.6, bright: 0.9 }, { u: 1, pad: 0.4, wind: 0.5, bright: 0.3 }] });
    return sp;
  },
};
export default def;
