// The Geode: a stone the size of a city, dark since the world was made, until a lit train comes in and it remembers its colours.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedMesh, Sphere, Vector3, Quaternion } from 'three';
import { bump, clamp, col, fbm, lerp, mat4, motes, noise2, noise3, PassageDef, Pose, rng, Score, seam, Shape, sheet, smooth, Space, Track } from '../kit';
import { endFade, halos } from './_lay';

type G = Pose & { v: number; k: number; z: number };
const TAU = Math.PI * 2, VOICE = 170; // metres between one colour's wave and the next
const CHORDS = [['#4a3dff', '#9a3dff', '#ff4a94', '#ffb066'], ['#12b8b0', '#2f7dff', '#7a4dff', '#ff7ab0'], ['#ff6a3d', '#ff3f7d', '#a03dff', '#3d8bff']];

/** A six-sided crystal, base at 0, tip at y 1, with face coordinates for bright edges. */
function crystal(sides: number, cut: number, skew: number) {
  const pos: number[] = [], e: number[] = [], P = (i: number, y: number, k = 1): [number, number, number] => { const a = (i / sides) * TAU, w = i % 2 ? 0.92 : 1.08; return [Math.cos(a) * w * k, y, Math.sin(a) * w * k]; };
  const tip: [number, number, number] = [skew, 1, -skew * 0.6];
  for (let i = 0; i < sides; i++) {
    const c0 = cut + (i % sides % 2 ? 0.04 : -0.03), c1 = cut + ((i + 1) % sides % 2 ? 0.04 : -0.03), a = P(i, 0, 0.82), b = P(i + 1, 0, 0.82), c = P(i, c0), d = P(i + 1, c1);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d, ...c, ...tip, ...d); e.push(0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0.5, 2, 1, 0);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aE', new BufferAttribute(new Float32Array(e), 2)); g.computeVertexNormals(); return g;
}

const def: PassageDef = {
  id: 'the-geode', title: 'The Geode', from: ['under'], to: ['under', 'void', 'deep'], seconds: 58,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 57), h = r.sign(), low = ctx.quality === 'low', chord = CHORDS[ctx.seed % CHORDS.length];
    const tr = new Track().go(70).go(200, { yaw: 22 * h, pitch: -5 }).go(200, { pitch: 5, yaw: -16 * h });
    const sLoop = tr.length + 420; tr.go(420)
      .go(440, { pitch: 180, yaw: -15 * h }).go(440, { pitch: 180, yaw: 15 * h }) // over the top, with a held breath upside down
      .go(620, { yaw: 172 * h, bank: 26 * h, pitch: 4 }).go(260, { yaw: -40 * h, bank: -12 * h, pitch: -4 }).go(300).go(100);
    const L = tr.length, at0 = tr.at(sLoop), R0 = new Vector3(620, 400, 620);
    const H = at0.p.clone().addScaledVector(at0.right, -h * 128).add(new Vector3(0, 140, 0)); // the heart
    const C = H.clone().add(new Vector3(0, 20, 0));
    const inside = (p: Vector3) => ((p.x - C.x) / R0.x) ** 2 + ((p.y - C.y) / R0.y) ** 2 + ((p.z - C.z) / R0.z) ** 2;
    let sIn = 0, sOut = L; for (let s = 0; s < L; s += 4) { if (!sIn && inside(tr.at(s).p) < 1) sIn = s; if (sIn && s > sLoop + 900 && sOut === L && inside(tr.at(s).p) > 1) sOut = s; }
    const U = (s: number) => clamp(s / L), door = tr.at(sIn).p.clone();

    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: U(sIn) - 0.03, top: '#05030b', horizon: '#080511', bottom: '#040208', fog: 0.006, hemi: 0.5, hemiSky: '#8a7fc0', hemiGround: '#3a2a55', sunLight: 0.1, sun: [0.3, 0.8, 0.2], sunColor: '#cdb8ff', mist: 0 },
        { u: U(sIn) + 0.03, top: '#060412', horizon: '#0b0718', bottom: '#05030d', fog: 0.0013 },
        { u: U(sLoop), top: '#080a24', horizon: '#1a1444', bottom: '#2a1236', fog: 0.0019, sunLight: 0.4, hemi: 0.9 },
        { u: U(sLoop + 440), top: '#0b1238', horizon: '#33256e', bottom: '#6a2c5e', fog: 0.0017, sunLight: 0.6, hemi: 1.1 },
        { u: U(sOut) - 0.08, top: '#0e1440', horizon: '#40306e', bottom: '#7a385a', fog: 0.0017 },
        { u: U(sOut) + 0.03, top: '#120a24', horizon: '#1a1030', bottom: '#0a0a1c', fog: 0.006, hemi: 0.8, sunLight: 0.3 },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 40], [U(sIn), 40], [U(sLoop), 50], [U(sLoop + 440), 42], [U(sLoop + 900), 56], [0.9, 54], [1, 44]],
      rails: [[0, 'rails'], [U(sIn + 30), 'light'], [U(sOut - 20), 'rails']],
      gate: { kind: 'tunnel', radius: 9, color: ends.exit === 'void' ? '#f3efe8' : '#0b0908' },
      weather: [{ u: 0 }, { u: 0.4, frost: 0.15 }, { u: 0.85, frost: 0.1 }, { u: 1 }],
    });
    const sky = sp.sky; await ctx.breathe();

    // One light for everything: the lamps of the train, and four waves of colour that leave it when it enters.
    const uT = { value: new Vector3() }, uWave = { value: -200 }, uE = { value: door }, uGlow = { value: 0 }, uExit = { value: 0 }, uV = { value: chord.map((c) => new Color(c)) }, uH = { value: H };
    const uniforms = { uT, uWave, uE, uGlow, uV, uH };
    const head = 'uniform vec3 uT, uE, uV[4], uH; uniform float uWave, uGlow;';
    // `front` is the crest of the wave, `on` what it leaves behind.
    const WAVE = `float wv = uWave - distance(vW, uE) - voice * ${VOICE}.0; float on = smoothstep(0.0, 160.0, wv) * (0.82 + 0.18 * sin(kTime * 0.8 + voice * 1.7 + vW.y * 0.01)); float front = smoothstep(-20.0, 0.0, wv) * exp(-max(wv, 0.0) / 60.0);`;
    const gem = sky.shader({
      head: `attribute vec2 aE; attribute vec3 aI; varying vec2 vE; varying vec3 vN, vI; varying float vY; ${head}`, uniforms, side: 2,
      vertex: 'wp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; mat3 m = mat3(instanceMatrix); vN = normalize(m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])))); vE = aE; vI = aI; vY = position.y;',
      fragment: `
        vec3 V = normalize(vKRay), N = normalize(vN); if (dot(N, V) > 0.0) N = -N; float voice = vI.x; ${WAVE}
        int k = int(voice + 0.5); vec3 c = uV[0], c2 = uV[1]; if (k == 1) { c = uV[1]; c2 = uV[2]; } if (k == 2) { c = uV[2]; c2 = uV[1]; } if (k == 3) { c = uV[3]; c2 = uV[0]; }
        c = mix(c, c2, vI.y * 0.45);
        vec3 T = refract(V, N, 0.62), Lh = normalize(uH - vW), warm = vec3(1.0, 0.84, 0.62); float dT = distance(vW, uT), dH = distance(vW, uH); vec3 Lt = normalize(uT - vW);
        // Hard inner planes that slide as you pass: the broken light inside a cut stone.
        vec3 q = T * 1.5 + vW * 0.006 / (0.15 + vI.z) + vI.y * 7.0; float a1 = abs(fract(dot(q, vec3(0.62, 0.31, 0.72))) - 0.5), a2 = abs(fract(dot(q, vec3(-0.71, 0.45, 0.33))) - 0.5), a3 = abs(fract(dot(q, vec3(0.15, 0.93, -0.55))) - 0.5);
        float inner = max(a1, a2) * a3 * 4.0, cut = smoothstep(0.3, 0.36, a1) * 0.6 + smoothstep(0.36, 0.4, a2) * 0.5; float glint = smoothstep(0.455, 0.49, max(a1, a3));
        // What a stone holds when you put your eye to it: veils, growth lines, bubbles with light in them, each at its own depth behind the face.
        float kd = length(vKRay), nr = smoothstep(190.0, 30.0, kd), vein = 0.0, veil = 0.0, bub = 0.0, grow = 0.0;
        if (nr > 0.01) { vec3 p1 = (vW + T * 3.0) * 0.16 + vI.y * 9.0, p2 = (vW + T * 9.0) * 0.07 + vI.y * 5.0; float n1 = kn(p1) * 0.6 + kn(p1 * 2.6) * 0.4, n2 = kn(p2) * 0.65 + kn(p2 * 3.1) * 0.35;
          veil = smoothstep(0.4, 0.75, n2);
          float c1 = dot(p1, vec3(0.42, 0.3, -0.61)) + n2 * 0.9, c3 = dot(p2, vec3(-0.9, 0.52, 0.7)) + n1 * 0.28, w1 = abs(fract(c1) - 0.5), w3 = abs(fract(c3) - 0.5); // healed cracks: sheets, bright on the edge and feathered to one side
          vein = smoothstep(0.012 + 0.03 * n1, 0.0, w1) * smoothstep(0.45, 0.62, n2) + smoothstep(0.02, 0.0, w3) * smoothstep(0.4, 0.6, n1) * 0.8 + smoothstep(0.3, 0.0, fract(c1) - 0.5) * step(0.5, fract(c1)) * n1 * n1 * 0.5;
          float gy = vY * 13.0 + T.y * 1.6 + abs(vE.x - 0.5) * 0.9; grow = smoothstep(0.1, 0.0, abs(fract(gy) - 0.5)) * (0.3 + 0.7 * kh(vec3(floor(gy), vI.y, 2.0)));
          for (int i = 0; i < 2; i++) { vec3 b = (vW + T * (2.0 + 6.0 * float(i))) * (0.75 - 0.35 * float(i)), id = floor(b); float r0 = kh(id + 3.0); bub += step(0.72, r0) * smoothstep(0.09 + 0.2 * fract(r0 * 9.0), 0.0, length(fract(b) - 0.5)) * (0.5 + 0.5 * sin(kTime * 1.5 + r0 * 90.0)); }
          vein *= nr; veil *= nr; bub *= nr; grow *= nr; }
        float F = pow(1.0 - abs(dot(N, V)), 3.0), ew = 0.018 + fwidth(vE.x) * 0.9; float eg = max(smoothstep(ew, 0.0, min(vE.x, 1.0 - vE.x)), smoothstep(0.02 + fwidth(vE.y) * 0.9, 0.0, abs(vE.y - 1.0)));
        float key = max(dot(N, Lh), 0.0), thru = pow(max(dot(-N, Lh), 0.0), 2.0) * 0.5 + pow(max(dot(V, Lh), 0.0), 5.0) * 0.9; // light on it, and light through it
        float hl = uGlow * (0.35 + 1.4 * exp(-dH / 330.0)), tip = smoothstep(0.05, 0.95, vY);
        vec3 deep = c * c, hi = mix(c, vec3(1.0), 0.26);
        col.rgb = deep * (0.03 + on * (0.10 + 0.5 * inner + 0.75 * cut * tip) * (0.3 + 1.3 * tip * tip)) + hi * glint * on * 0.35 * tip;
        col.rgb += hl * (hi * key * (0.22 + 0.5 * inner) + c * thru * (0.6 + 1.3 * cut + 0.5 * tip));
        col.rgb += hi * eg * (0.05 + 0.2 * on + 0.35 * hl * (key + thru)) + (kSky(reflect(V, N)) * 0.8 + c * 0.25 * on) * F * (0.4 + on);
        col.rgb += hi * front * (0.25 + 1.4 * inner + 0.9 * cut + eg) * 1.1;
        col.rgb *= 1.0 - nr * 0.62 * (1.0 - 0.75 * veil); col.rgb = mix(col.rgb, col.rgb * (0.35 + c2 * 2.2), veil * 0.7);
        float life = 0.12 + on * 0.5 + hl * 0.5; col.rgb += (hi * vein * 0.55 + mix(c2, vec3(1.0), 0.3) * grow * 0.3 + mix(hi, vec3(1.0), 0.5) * bub * 1.3) * life;
        float near = exp(-dT / 48.0); col.rgb += warm * hi * near * (0.03 + 0.22 * max(dot(N, Lt), 0.0) * (0.2 + inner + veil) + 0.5 * eg + 0.25 * cut + 0.5 * vein + 0.5 * bub) + warm * pow(max(dot(reflect(V, normalize(N + 0.05 * (vec3(kn(vW * 0.9), kn(vW * 0.9 + 7.0), kn(vW * 0.9 + 13.0)) - 0.5))), Lt), 0.0), 90.0) * exp(-dT / 160.0) * 0.7;`,
    });
    const plant = (g: BufferGeometry, list: (Pose & { v: number; k: number; z: number })[], s?: [number, number]) => {
      const m = new InstancedMesh(g, gem, list.length), a = new Float32Array(list.length * 3); list.forEach((p, i) => { m.setMatrixAt(i, mat4(p)); a.set([p.v, p.k, p.z], i * 3); });
      g.setAttribute('aI', new InstancedBufferAttribute(a, 3)); m.frustumCulled = false; return sp.add(m, s, 40);
    };

    // The shell of the stone, and what grows from it.
    const wallAt = (d: Vector3, o = new Vector3()) => { const k = 1 + 0.1 * fbm(d.x * 2.2 + ctx.seed, d.y * 2.2, d.z * 2.2, 4) + 0.02 * noise3(d.x * 14, d.y * 14, d.z * 14); return o.copy(d).multiply(R0).multiplyScalar(k).add(C); };
    const holes = { uA: { value: tr.offFlat(sIn - 70, 0, 3) }, uB: { value: tr.offFlat(sIn + 60, 0, 3) }, uCc: { value: tr.offFlat(sOut - 70, 0, 6) }, uD: { value: tr.offFlat(sOut + 80, 0, 6) } };
    { const g = sheet(low ? 72 : 96, low ? 38 : 50, (u, v, o) => { const a = u * TAU, b = (v - 0.5) * Math.PI; wallAt(new Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), o); });
      await ctx.breathe();
      const s = new Shape().add(g, {}, (p) => col('#1b1430', '#4a3a68', noise3(p.x * 0.012, p.y * 0.03, p.z * 0.012)));
      sp.mesh(s.build(), sky.matte({ side: 2, flatShading: true }, { rim: 0.2, grain: 0.7, grainSize: 14, head: `${head} uniform vec3 uA, uB, uCc, uD;`, uniforms: { ...uniforms, ...holes }, fragment: `{ vec3 vW = vKW;
          vec3 a = vW - uA, b = uB - uA; if (length(a - b * clamp(dot(a, b) / dot(b, b), 0.0, 1.0)) < 17.0) discard; a = vW - uCc; b = uD - uCc; if (length((a - b * clamp(dot(a, b) / dot(b, b), 0.0, 1.0)) * vec3(1.0, 0.5, 1.0)) < 22.0 && vW.y > uCc.y - 7.7) discard;
          float z = kn(vW * 0.004 + 3.0) * 3.99; float voice = floor(z); ${WAVE} int k = int(voice); vec3 c = k == 0 ? uV[0] : k == 1 ? uV[1] : k == 2 ? uV[2] : uV[3];
          vec3 q = vW * 0.022; float w1 = kn(q + vec3(0.0, kTime * 0.12, 0.0)), ca = pow(1.0 - abs(kn(q * 1.7 + w1 * 2.0 + kTime * 0.07) * 2.0 - 1.0), 7.0);
          vec3 prism = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + ca * 0.55 + w1 * 2.0));
          float hd = distance(vW, uH); gl_FragColor.rgb += c * c * on * 0.05 + mix(c, prism, 0.45) * ca * (on * 0.05 + uGlow * 0.3 * smoothstep(0.35, 0.75, kn(vW * 0.006))) + c * front * 0.45 + vec3(1.0, 0.8, 0.55) * exp(-distance(vW, uT) / 60.0) * (0.02 + gl_FragColor.rgb * 0.7); }` })); }
    await ctx.breathe();
    const Y = new Vector3(0, 1, 0), clear = (p: Vector3, d: Vector3, len: number) => { let m = 1e9; for (let i = 0; i <= 10; i++) m = Math.min(m, tr.dist(p.clone().addScaledVector(d, (len * i) / 10))); return m; };
    const grow = (g: BufferGeometry, n: number, size: [number, number], thick: [number, number], want: (m: number, w: number) => boolean, tilt: number, tries = 1) => {
      const list: (Pose & { v: number; k: number; z: number })[] = [];
      for (let i = 0, t = 0; i < n && t < n * tries; t++) {
        const y = r.range(-1, 1), a = r() * TAU, c = Math.sqrt(1 - y * y), d = new Vector3(Math.cos(a) * c, y, Math.sin(a) * c), p = wallAt(d); if (noise3(p.x * 0.007, p.y * 0.007, p.z * 0.007) < 0.36 && tries === 1) continue;
        const len = lerp(size[0], size[1], r() ** 2), w = len * r.range(...thick), dir = d.clone().multiply(new Vector3(-1 / R0.x, -1 / R0.y, -1 / R0.z)).normalize().add(new Vector3(r.range(-tilt, tilt), r.range(-tilt, tilt), r.range(-tilt, tilt))).normalize();
        if (!want(clear(p, dir, len), w)) continue;
        list.push({ p: p.addScaledVector(dir, -len * 0.04), q: new Quaternion().setFromUnitVectors(Y, dir), s: [w, len, w], v: Math.floor(noise3(p.x * 0.0042, p.y * 0.0042 + 5, p.z * 0.0042) * 5.2 + r() * 0.8) % 4, k: r(), z: len / 400 }); i++;
      }
      return plant(g, list);
    };
    // Towers that lean right into the train's way; then druses, each a fan of blades around a giant.
    for (let i = 0; i < 4; i++) { grow(crystal(6, 0.8, 0.3), low ? 4 : 6, [260, 520], [0.05, 0.09], (m, w) => m > w * 1.1 + 21 && m < w + 72, 0.35, 60); await ctx.breathe(); }
    const seeds = low ? 96 : 150, per = low ? 19 : 26, big: G[] = [], small: G[] = [];
    for (let i = 0; i < seeds; i++) {
      const y = 1 - (2 * (i + 0.5)) / seeds, a = i * 2.39996 + r() * 0.5, c = Math.sqrt(1 - y * y), d0 = new Vector3(Math.cos(a) * c, y, Math.sin(a) * c), size = r.range(0.55, 1.5), v0 = Math.floor(noise3(d0.x * 1.3 + 3, d0.y * 1.3 + ctx.seed, d0.z * 1.3) * 4.6) % 4;
      for (let k = 0; k < per; k++) {
        const f = k / per, off = k ? 0.03 + 0.17 * Math.sqrt(f) * size : 0, b = r() * TAU, d = d0.clone().add(new Vector3(Math.cos(b), Math.sin(b * 1.7), Math.sin(b)).multiplyScalar(off)).normalize(), p = wallAt(d);
        const len = (k ? lerp(135, 16, Math.pow(f, 0.6)) * r.range(0.65, 1.25) : 215) * size, w = len * r.range(0.075, 0.15), dir = d0.clone().multiply(new Vector3(-1 / R0.x, -1 / R0.y, -1 / R0.z)).normalize().addScaledVector(d.clone().sub(d0), 4.2 + r.range(-1, 1)).addScaledVector(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5), 0.35).normalize();
        if (clear(p, dir, len) < w * 1.1 + (k < 6 ? 23 : 15)) continue;
        (k < 6 ? big : small).push({ p: p.addScaledVector(dir, -len * 0.05), q: new Quaternion().setFromUnitVectors(Y, dir), s: [w, len, w], v: (v0 + (r() < 0.14 ? 1 : 0)) % 4, k: r(), z: len / 400 });
      }
      if (i % 5 === 4) await ctx.breathe();
    }
    await ctx.breathe(); plant(crystal(6, 0.76, 0.35), big); await ctx.breathe(); plant(crystal(5, 0.68, 0.4), small);
    await ctx.breathe();

    // Tunnels: banded agate, tall and split like a crack on the way out.
    for (const [s0, s1, crack] of [[0, sIn + 14, 0], [sOut - 14, L, 1]]) {
      const n = Math.round((s1 - s0) / 5), g = sheet(28, n, (u, v, o) => { const s = lerp(s0, s1, v), a = u * TAU, f = tr.at(s), k = crack ? smooth(s0 + 120, s0, s) : 0, m = crack ? smooth(s0 + 60, s0, s) : smooth(s1 - 50, s1, s), R = 8.6 + m * (crack ? 13 : 5) + 2.2 * noise3(Math.cos(a) * 2, Math.sin(a) * 2, s * 0.07); o.copy(f.p).addScaledVector(f.right, Math.cos(a) * R * (1 + k * 0.05)).add(new Vector3(0, Math.max(-1.6, Math.sin(a) * R * (1 + k * 1.9) + 3.4), 0)); });
      sp.mesh(new Shape().add(g, {}, '#ffffff').build(), sky.matte({ side: 2, flatShading: true }, { rim: 0.1, grain: 0.5, grainSize: 3, head, uniforms, fragment: `{ vec3 vW = vKW; float b = (vW.x + vW.z * 0.6 + vW.y * 0.35) * 0.34 + kn(vW * 0.05) * 5.0 + kn(vW * 0.21) * 0.8; float bi = fract(b), id = floor(b); float hh = kh(vec3(id, 2.0, 5.0)); int k = int(hh * 3.99); vec3 c = k == 0 ? uV[0] : k == 1 ? uV[1] : k == 2 ? uV[2] : uV[3]; c = mix(c, uV[1], 0.55); float line = smoothstep(0.1 + fwidth(b), 0.0, abs(bi - 0.5)) * (0.35 + 0.65 * kh(vec3(id, 9.0, 1.0))); hh = hh * 0.7 + 0.3 * abs(fract(b * 4.0) - 0.5);
        float dT = distance(vW, uT); float lamp = exp(-dT / 26.0); vec3 stone = mix(vec3(0.05, 0.035, 0.07), c * 0.4, 0.55 * hh * hh); gl_FragColor.rgb = gl_FragColor.rgb * stone * 0.8 + (stone * 1.1 + line * mix(c, vec3(1.0), 0.35) * 0.9) * lamp * vec3(1.0, 0.86, 0.68) + line * c * 0.5 * smoothstep(0.0, 200.0, uWave - 260.0) * exp(-distance(vW, ${crack ? 'uH' : 'uE'}) / ${crack ? '700.0' : '120.0'}); } ${endFade(tr)}` }), {}, [s0, s1], 160); }

    // The heart: hollow, lit from inside, and not empty. Somebody came this way before.
    { const g = new Shape(), old = new Shape(); const c1 = crystal(6, 0.72, 0.12), up: Pose = { s: [46, 150, 46] };
      void g; void up; const mk = (dir: number) => ({ p: H.clone().add(new Vector3(0, 0, 0)), q: new Quaternion().setFromUnitVectors(Y, new Vector3(0.12 * h, dir, 0.06).normalize()), s: [48, 155, 48] as [number, number, number] });
      const m = sky.shader({ transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, fog: 'fade', uniforms, head: `attribute vec2 aE; varying vec2 vE; varying vec3 vN; varying float vY; ${head}`, vertex: 'vE = aE; vN = normalize(mat3(modelMatrix) * (normal / vec3(1.0, 9.0, 1.0))); vY = position.y;', fragment: `
        vec3 V = normalize(vKRay), N = normalize(vN); float F = pow(1.0 - abs(dot(N, V)), 1.6); float ew = 0.02 + fwidth(vE.x); float eg = max(smoothstep(ew, 0.0, min(vE.x, 1.0 - vE.x)), smoothstep(0.02 + fwidth(vE.y), 0.0, abs(vE.y - 1.0)));
        vec3 T = refract(V, faceforward(N, V, N), 0.7); float v = kn(T * 3.0 + vW * 0.015 + kTime * 0.03); vec3 pr = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + v * 1.6 + vY * 0.4 + kTime * 0.02));
        float dT = distance(vW, uT); col.rgb = (pr * (0.03 + F * 0.3) + vec3(1.0, 0.93, 0.85) * eg * 0.8 + pr * smoothstep(0.6, 0.64, v) * 0.16) * (0.06 + uGlow) * mix(0.1, 0.8, smoothstep(90.0, 380.0, length(vKRay))) + vec3(1.0, 0.8, 0.55) * exp(-dT / 90.0) * (F * 0.12 + eg * 0.25); { vec3 p = (vW + T * 12.0) * 0.045; float n = kn(p) * 0.6 + kn(p * 2.7) * 0.4; col.rgb += pr * (smoothstep(0.022, 0.0, abs(n - 0.5)) * 0.35 + smoothstep(0.05, 0.0, abs(fract(vY * 11.0 + T.y) - 0.5)) * 0.12) * (0.15 + uGlow * 0.6); } col.a = 0.85;` });
      for (const d of [1, -1]) { const p = mk(d); const me = sp.mesh(c1.clone(), m, p); me.renderOrder = 5; }
      // a ring of splinters that drifts around it
      const ring: (Pose & { v: number; k: number; z: number })[] = []; for (let i = 0; i < 54; i++) { const a = (i / 54) * TAU, d = r.range(66, 84), len = r.range(5, 20), p = H.clone().add(new Vector3(Math.cos(a) * d, Math.sin(a * 2) * 12 + r.range(-7, 7), Math.sin(a) * d)); if (tr.dist(p) > 24) ring.push({ p, r: [r() * 6, r() * 6, r() * 6], s: [len * 0.2, len, len * 0.2], v: i % 4, k: r(), z: 0.1 }); }
      plant(crystal(6, 0.7, 0.2), ring);
      // the train that never left
      for (let c = 0; c < 2; c++) { const z = (c - 0.5) * 21; old.box(3, 2.6, 19.5, { p: [0, 2.4, z] }, '#150d1c').box(3.3, 0.5, 20, { p: [0, 3.9, z] }, '#0c0812'); for (let i = 0; i < 7; i++) old.box(3.08, 1, 1.6, { p: [0, 2.7, z - 8 + i * 2.66] }, c ? '#ffcf8a' : '#ffbf6e'); }
      sp.mesh(old.build(), sky.matte({}, { glowVertex: 0.9, rim: 0.5 }), { p: H.clone().add(new Vector3(0, -12, 0)), r: [0.3, 0.5, 0.22], s: 1.6 });
      halos(sp, [{ p: H, size: 190, color: '#c9a8ff', a: 0.2 }, { p: H, size: 60, color: '#fff0dc', a: 0.3 }], { gain: uGlow, core: 0.01 });
      halos(sp, [{ p: tr.offFlat(sOut + 26, 0, 6), size: 120, a: 0.7, color: { void: '#fff4e4', deep: '#4fd8e0' }[ends.exit as string] ?? '#ffb98a' }, { p: tr.offFlat(sOut + 26, 0, 10), size: 34, a: 0.8, color: '#fff6ea' }], { gain: uExit, core: 0.01 });
      // Light leaves the heart split into its colours.
      const fans = new Shape(); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + r(), b = r.range(-0.5, 0.6), w = r.range(0.09, 0.17); fans.add(sheet(1, 10, (u, v, o) => { const an = a + (u - 0.5) * w * 2, d = 40 + v * 560; o.set(Math.cos(an) * Math.cos(b) * d, Math.sin(b) * d + (u - 0.5) * d * 0.12, Math.sin(an) * Math.cos(b) * d); }), {}, (p) => { const an = Math.atan2(p.z, p.x); let q = (an - a) % TAU; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; return new Color(clamp(q / (w * 2) + 0.5), clamp(p.length() / 600), 0); }); }
      const fan = sp.mesh(fans.build(), sky.shader({ transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, fog: 'fade', uniforms, head: `attribute vec3 color; varying vec3 vC; ${head}`, vertex: 'vC = color;', fragment: 'vec3 s = clamp(1.5 - abs(vC.x * 4.6 - vec3(0.8, 2.2, 3.7)), 0.0, 1.0); float e = smoothstep(0.0, 0.12, vC.x) * smoothstep(1.0, 0.88, vC.x); col = vec4(s, e * (1.0 - vC.y) * (0.75 + 0.25 * kn(vec3(vC.x * 9.0, vC.y * 3.0, kTime * 0.4))) * smoothstep(20.0, 110.0, length(vKRay)) * uGlow * 0.95);' }), { p: H }); fan.renderOrder = 6; fan.frustumCulled = false;
      sp.onTick((_, t) => { fan.rotation.y = t.u * 5 * h; }); }

    // Four rings of light run ahead of the train through the dusk of the hollow.
    sp.onTick((_, t) => { uExit.value = uGlow.value * (1 - smooth(sOut - 190, sOut - 50, t.s)); uT.value.copy(t.pos); uWave.value = lerp(-60, 1900, clamp((t.s - sIn - 10) / 600) ** 1.25); uGlow.value = smooth(sLoop + 120, sLoop + 420, t.s) * (0.85 + 0.15 * Math.sin(t.time * 0.9)); });
    motes(sp, { count: low ? 380 : 700, size: 0.06, color: '#ffffff', color2: chord[0], add: true, box: 90, drift: [0.2, 0.35, 0.1], wobble: 1.5, twinkle: 0.95, opacity: (u) => bump(0.04, U(sLoop), U(sOut), 0.96, u) });
    void Sphere; void noise2;
    const uL = U(sLoop);
    Score.for(sp, { root: 48, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 4, 5, 2, 1], tempo: 72, tune: [[7, 2], [8, 1], [11, 3], [9, 2], [7, 4], [4, 2], [5, 2], [7, 5], [null, 3]], echo: 0.62,
      keys: [{ u: 0, rumble: 0.5, bright: 0.15 }, { u: U(sIn) - 0.02, rumble: 0.4, bell: 0.25, bright: 0.3 }, { u: U(sIn) + 0.02, bell: 0.6, bright: 0.45 }, { u: lerp(U(sIn), uL, 0.6), bell: 0.9, pad: 0.5, bright: 0.6 }, { u: uL + 0.05, bell: 1, pad: 0.8, choir: 0.5, hiss: 0.3, bright: 0.8 }, { u: uL + 0.17, bell: 0.9, choir: 1, pad: 0.9, bass: 0.7, lead: 0.7, hiss: 0.4, bright: 1 }, { u: U(sOut) - 0.06, bell: 0.7, choir: 0.7, lead: 0.8, pad: 0.8, pluck: 0.5, bass: 0.6, bright: 0.9 }, { u: U(sOut) + 0.03, pad: 0.4, bell: 0.3, rumble: 0.3, bright: 0.4 }, { u: 1, rumble: 0.3, bright: 0.2 }] });
    return sp;
  },
};
export default def;
