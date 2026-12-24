// The Tilt: a ribbon of country, twisted once all the way round like a wrung cloth. The rails keep to it, so the plain becomes a
// cliff, the cliff becomes a ceiling, and the sea stands up beside the windows, hangs overhead, and at last lies down again.
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, IcosahedronGeometry, Mesh, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { bump, clamp, cloudGeo, cloudMat, col, fbm, flock, lerp, motes, noise2, noise3, PassageDef, Pose, Puff, puffs, ridge, rng, Score, seam, Shape, sheet, smooth, Space, Track, tube, warp } from '../kit';
import { halos } from './_lay';

const Y = new Vector3(0, 1, 0), v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
const soft = (t: number) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Metres along the line where each act begins. */
const A1 = 170, B1 = 600, FALL = 1075, C1 = 1370, D1 = 1800, END = 2230, F1 = 2690;
const turn = (s: number) => 90 * soft((s - A1) / (B1 - A1)) + 90 * soft((s - C1) / (D1 - C1)) + 180 * soft((s - END + 20) / (F1 - END + 20));

/** Paints whole facets one colour, so stripes stay crisp. */
const crisp = (g: BufferGeometry, f: (c: Vector3) => string | Color): BufferGeometry => {
  const h = g.index ? g.toNonIndexed() : g.clone(), P = h.getAttribute('position'), c = new Float32Array(P.count * 3), m = new Vector3(), q = new Vector3(), k = new Color();
  for (let i = 0; i < P.count; i += 3) { m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(q.fromBufferAttribute(P, i + j)); k.set(f(m.multiplyScalar(1 / 3))); for (let j = 0; j < 3; j++) k.toArray(c, (i + j) * 3); }
  h.setAttribute('color', new BufferAttribute(c, 3)); return h;
};

const def: PassageDef = {
  id: 'the-tilt', title: 'The Tilt', from: ['land', 'sky'], to: ['land', 'sky', 'sea'], seconds: 69,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 71), hand = r.sign(), low = ctx.quality === 'low';
    const tr = new Track().go(A1).go(B1 - A1, { yaw: 14 * hand, pitch: -3 }).go(C1 - B1, { yaw: -18 * hand, pitch: -4 })
      .go(215, { pitch: -9 }).go(D1 - C1 - 215, { pitch: 16, yaw: 10 * hand }).go(END - D1, { yaw: -16 * hand }).go(230, { pitch: -20, yaw: -16 * hand }).go(230, { pitch: 20, yaw: -20 * hand }).go(180);
    // The roll is laid over the finished path so that it can run through hills and curves without a pause.
    const L = tr.length, N = tr.points.length - 1;
    for (let i = 0; i <= N; i++) { const f = tr.points[Math.min(N, i + 1)].clone().sub(tr.points[Math.max(0, i - 1)]).normalize(); tr.ups[i].copy(Y).addScaledVector(f, -f.y).normalize().applyAxisAngle(f, (-hand * turn((i / N) * L) * Math.PI) / 180); }
    const SEA = tr.end.y - 5.5, day = tr.at(850).up.clone(), dusk = tr.at(F1).right.clone().multiplyScalar(-hand);
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.075, top: '#2f77c8', horizon: '#fbe6c4', bottom: '#7fb5c4', glow: '#ffdca0', glowSize: 9, glowAmount: 0.4, sun: [day.x * 0.62, 0.62, day.z * 0.62 - 0.3], sunColor: '#ffe9c4', sunLight: 3.1, disc: 1, hemi: 1.35, hemiSky: '#c5dcfa', hemiGround: '#8f9a78', fog: 0.0006, mist: 0, clouds: 0.7, stars: 0 },
        { u: 0.45, top: '#2a6fc4', horizon: '#ffe7c6', fog: 0.0005 },
        { u: 0.63, top: '#28306f', horizon: '#ff9f78', bottom: '#5c4a7d', glow: '#ff8a52', glowAmount: 0.7, sun: [dusk.x, 0.1, dusk.z], sunColor: '#ffb07c', sunLight: 2.2, hemi: 1.5, hemiSky: '#8a90d8', hemiGround: '#5fc4c8', fog: 0.0007, clouds: 0.4, stars: 0.3 },
        { u: 0.8, stars: 0.35 },
        { u: 0.9, top: '#4a4d9e', horizon: '#ffc08a', bottom: '#8a6f94', glow: '#ff9c5c', sun: [dusk.x, 0.16, dusk.z], hemiSky: '#b0a8e4', hemiGround: '#7f8fa8', stars: 0.15 },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 46], [0.08, 42], [0.28, 38], [0.45, 40], [0.7, 38], [0.85, 50], [1, 48]],
      rails: [[0, 'rails'], [(END + 14) / L, 'none'], [(L - 110) / L, ends.exit === 'sky' ? 'none' : 'rails']],
      weather: [{ u: 0 }, { u: 0.33 }, { u: FALL / L, spray: 0.7 }, { u: 0.46 }, { u: 0.86 }, { u: 0.93, spray: 0.35 }, { u: 1 }],
    });
    const sky = sp.sky;

    // ---- The ribbon itself, laid out in the train's own frame: x across, y up from the sleepers.
    const RIV = 38, wide = (s: number, k: number) => {
      const alt = tr.at(s).p.y - SEA, cliff = smooth(330, 640, s) * (1 - smooth(1500, 1720, s));
      const w = lerp(230, k < 0 ? Math.max(200, alt + 50) : 235, cliff) * (1 - 0.2 * smooth(1650, 1850, s)) + 34 * fbm(s * 0.012, k * 7, 1, 3);
      return Math.max(5, w * smooth(END + 12, END - 190, s + 26 * fbm(s * 0.05, k * 3, 2, 2)) + 5);
    };
    const town = (s: number) => bump(790, 835, 975, 1005, s), night = (s: number) => smooth(1600, 1780, s);
    const ground = (s: number, x: number) => {
      const a = Math.abs(x), k = smooth(13, 60, a);
      let h = -0.95 + k * (fbm(s * 0.011, x * 0.013, 3, 3) * 13 * (1 - 0.6 * town(s)) + 3) + smooth(110, 230, a) * 16 * (0.5 + noise2(s * 0.01, 4)) * (1 - 0.5 * night(s));
      const st = 5.5, t = h / st, f = Math.floor(t); h = lerp(h, (f + smooth(0.7, 1, t - f)) * st, 0.65 * k); // farm terraces
      const d = Math.abs(s - FALL + 10 * Math.sin(x * 0.02)); return lerp(h, -9 + 2 * noise2(s * 0.2, x * 0.2), smooth(RIV + 5, RIV - 3, d));
    };
    const at = (s: number, x: number, dy = 0) => tr.off(s, x, ground(s, x) + dy);
    const pose = (s: number, x: number, yaw = 0, k: number | [number, number, number] = 1, dy = 0): Pose & { at: number } => ({ p: at(s, x, dy), q: tr.at(s).quat.multiply(new Quaternion().setFromAxisAngle(Y, yaw)), s: k, at: s });
        {
      const nx = low ? 32 : 64, ds = low ? 13 : 6.5, ns = Math.ceil((END + 14 + 60) / ds), pos = new Float32Array((nx + 1) * (ns + 1) * 3), cs = new Float32Array(pos.length), as = new Float32Array(pos.length), idx: number[] = [], c = new Color(), T = nx / 2;
      for (let j = 0; j <= ns; j++) {
        const s = Math.min(END + 14, -60 + j * ds), f = tr.at(s), wl = wide(s, -1), wr = wide(s, 1), dead = Math.min(0, s);
        for (let i = 0; i <= nx; i++) {
          const t = (i - T) / T, a = Math.abs(t), rim = smooth(0.9, 1, a), w = t < 0 ? wl : wr, e = Math.min(1, a / 0.93); let x = Math.sign(t) * (Math.min(e * 60, w * 0.5) * 0.9 + (w - Math.min(54, w * 0.45)) * e ** 2.2);
          let y = ground(s, x); if (a > 0.93) { const k = (a - 0.93) / 0.07; y -= 95 * k + 9 * noise2(s * 0.09, k * 5); x -= Math.sign(x) * k * k * w * 0.3; }
          const o = (j * (nx + 1) + i) * 3, p = f.p.clone().addScaledVector(f.right, x).addScaledVector(f.up, y).addScaledVector(f.fwd, dead); pos.set([p.x, p.y, p.z], o);
          // fields, lanes, chalk; and past the second turn, blue moss
          c.copy(col('#55803f', '#9ab85a', noise2(s * 0.05, x * 0.05)));
          c.lerp(col('#e6cfa6', '#cfae82', noise2(s * 0.1, x * 0.1)), town(s) * 0.85 * smooth(150, 90, Math.abs(x)));
          c.lerp(col('#143f4d', '#2f6a5f', noise2(s * 0.04, x * 0.05)), night(s) * 0.92);
          const steep = Math.abs(ground(s, x + 3) - ground(s, x - 3)) / 6 + Math.abs(ground(s + 3, x) - ground(s - 3, x)) / 6; c.lerp(col('#fbf1dc', '#d9c3a4', noise2(y * 0.7, 3)), smooth(0.45, 0.9, steep) * 0.9);
          as.set([s, x, (1 - smooth(0.4, 0.8, steep)) * (1 - rim) * (1 - night(s)) * (1 - town(s))], o);
          if (rim > 0) c.lerp(col('#fff6e2', '#c7ab8c', noise2(y * 0.16, 9)), rim);
          c.multiplyScalar(0.86 + 0.25 * noise2(s * 0.09, x * 0.09)); cs.set([c.r, c.g, c.b], o);
          if (i < nx && j < ns) { const p0 = j * (nx + 1) + i, q0 = p0 + nx + 1; idx.push(p0, p0 + 1, q0, p0 + 1, q0 + 1, q0); }
        }
        if (j % 24 === 23) await ctx.breathe();
      }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(cs, 3)); g.setAttribute('aS', new BufferAttribute(as, 3)); g.setIndex(idx); g.computeVertexNormals(); await ctx.breathe();
      // Light thrown up from the sea ripples over everything that faces it.
      const mat = sky.matte({ side: 2 }, { rim: 0.15, grain: 0.55, grainSize: 5, head: 'attribute vec3 aS; varying vec3 vS;', vertex: 'vS = aS;',
        headFrag: `vec3 plot(float h) { return h < 0.16 ? vec3(0.72, 0.42, 0.06) : h < 0.28 ? vec3(0.26, 0.16, 0.5) : h < 0.46 ? vec3(0.27, 0.42, 0.07) : h < 0.58 ? vec3(0.78, 0.56, 0.16) : h < 0.67 ? vec3(0.6, 0.09, 0.05) : h < 0.85 ? vec3(0.13, 0.3, 0.07) : vec3(0.8, 0.68, 0.36); }`,
        fragment: `{ float kd = length(vKRay), nf = smoothstep(260.0, 40.0, kd); vec2 q = vS.xy + 7.0 * vec2(kn(vec3(vS.xy * 0.03, 1.0)), kn(vec3(vS.xy * 0.03, 5.0)));
          vec2 g = q / vec2(46.0, 27.0), id = floor(g), e = min(fract(g), 1.0 - fract(g)) * vec2(46.0, 27.0); float h = kh(vec3(id, 3.0)), h2 = kh(vec3(id, 9.0)), hedge = min(e.x, e.y);
          vec3 f = plot(h); float dir = h2 < 0.5 ? q.x : q.y, row = 0.5 + 0.5 * sin(dir * 6.2832 / (1.4 + h2 * 1.6) + kn(vec3(q * 0.6, 2.0)) * 1.5);
          f *= mix(1.0, 0.62 + 0.62 * row, nf); f = mix(f, vec3(0.34, 0.5, 0.12), smoothstep(0.62, 0.8, h2) * 0.8); if (h < 0.16 || (h > 0.46 && h < 0.67)) f *= 0.8 + 0.5 * kn(vec3(q * 3.0, 1.0)) * nf;
          f = mix(vec3(0.07, 0.2, 0.05) * (0.7 + 0.8 * kn(vec3(q * 1.3, 4.0))), f, smoothstep(0.7, 1.5, hedge + (kn(vec3(q, 7.0)) - 0.5)));
          float flo = step(0.8, kh(vec3(floor(q * 2.6), 2.0))) * nf * smoothstep(90.0, 30.0, kd); f = mix(f, h2 < 0.4 ? vec3(1.0, 0.95, 0.85) : vec3(1.0, 0.35, 0.3), flo * step(0.67, h) * 0.85);
          float lane = smoothstep(2.2, 1.6, abs(abs(vS.y) - 11.5) + (kn(vec3(q * 0.9, 3.0)) - 0.5) * 1.3), verge = smoothstep(9.5, 8.6, abs(vS.y));
          f = mix(f, vec3(0.2, 0.36, 0.08) * (0.8 + 0.5 * kn(vec3(q * 4.0, 8.0))), smoothstep(17.0, 14.0, abs(vS.y))); f = mix(f, vec3(0.8, 0.62, 0.36) * (0.85 + 0.3 * kn(vec3(q * 5.0, 6.0))), lane); f = mix(f, vec3(0.42, 0.34, 0.26) * (0.6 + 0.8 * kn(vec3(q * 7.0, 2.0))), smoothstep(5.2, 4.4, abs(vS.y)));
          gl_FragColor.rgb *= mix(vec3(1.0), f / max(vColor.rgb, vec3(0.05)), vS.z);
          float tn = smoothstep(805.0, 825.0, vS.x) * smoothstep(1000.0, 985.0, vS.x) * smoothstep(120.0, 80.0, abs(vS.y)); if (tn > 0.0) { vec2 b = vec2(vS.x, vS.y) * vec2(0.75, 1.1); b.x += step(1.0, mod(b.y, 2.0)) * 0.5; vec2 j = fract(b); float st = kh(vec3(floor(b), 1.0)), jt = smoothstep(0.0, 0.09, min(min(j.x, 1.0 - j.x), min(j.y, 1.0 - j.y)));
            gl_FragColor.rgb *= mix(1.0, (0.78 + 0.34 * st) * mix(0.6, 1.0, jt), tn * smoothstep(110.0, 25.0, kd)); float band = smoothstep(0.35, 0.2, abs(abs(vS.y) - 14.4)) + smoothstep(0.35, 0.2, abs(abs(vS.y) - 9.4)); gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.85, 0.42, 0.32), band * tn); } }
        { vec3 wn = normalize(normal) * mat3(viewMatrix); float dn = smoothstep(0.25, 0.9, -wn.y); if (dn > 0.0) { vec2 q = vKW.xz * 0.085; float w = kn(vec3(q * 0.7, kTime * 0.3)) * 2.0; float a = 1.0 - abs(kn(vec3(q + w, kTime * 0.5)) * 2.0 - 1.0), b = 1.0 - abs(kn(vec3(q * 1.7 - w, kTime * 0.4 + 9.0)) * 2.0 - 1.0); gl_FragColor.rgb += vec3(0.18, 0.85, 0.8) * pow(a * b, 6.0) * 1.1 * dn; float tu = kn(vec3(vS.xy * 2.2, 1.0)); gl_FragColor.rgb *= 0.65 + 0.7 * tu; float ln = smoothstep(2.0, 1.4, abs(abs(vS.y) - 11.5)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.5, 0.42, 0.4) * (0.6 + 0.5 * kh(vec3(floor(vS.xy * vec2(1.0, 1.4)), 1.0))), ln * 0.75 * dn); } }` });
      const per = Math.floor(ns / 8) * nx * 6;
      for (let k = 0; k < 8; k++) { const h = new BufferGeometry(); h.setAttribute('position', g.getAttribute('position')); h.setAttribute('normal', g.getAttribute('normal')); h.setAttribute('color', g.getAttribute('color')); h.setAttribute('aS', g.getAttribute('aS')); h.setIndex(idx.slice(k * per, k === 7 ? undefined : (k + 1) * per)); const m = new Mesh(h, mat); m.frustumCulled = false; sp.add(m, [(k * END) / 8, ((k + 1) * END) / 8], k === 7 ? 1100 : 620); }
      g.dispose();
    }
    await ctx.breathe();

    // ---- The sea, that never moves, and everything afloat on it.
    {
      const shore = tr.at(980), n = shore.up.clone().setY(0).normalize(), al = v3(-n.z, 0, n.x), bow = [620, 1340].map((s) => { const d = tr.at(s).p.sub(shore.p), a = d.dot(al); return [a, d.dot(n)]; }), [[a0, b0], [a1, b1]] = bow, K2 = (b0 / a0 - b1 / a1) / (a0 - a1), K1 = b0 / a0 - K2 * a0;
      const m = sky.shader({ side: 2, vertex: '', fragment: `vec3 V = normalize(vKRay); float dist = length(vKRay), t = kTime; vec2 p = vW.xz; vec2 g = vec2(0.0); float a = 1.0, fr = 0.03;
        for (int i = 0; i < 4; i++) { float fd = 1.0 / (1.0 + dist * fr * 0.05); vec3 q = vec3(p * fr * vec2(1.0, 0.55) + vec2(t * 0.35, t * 0.12) * (1.0 + float(i) * 0.4), t * 0.12 + float(i) * 9.0); float n0 = kn(q); g += vec2(kn(q + vec3(0.15, 0.0, 0.0)) - n0, kn(q + vec3(0.0, 0.15, 0.0)) - n0) * a * fd * 3.4; a *= 0.72; fr *= 2.7; }
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y)); vec3 R = reflect(V, N); R.y = abs(R.y); float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, -V), 0.0), 5.0);
        float off = dot(p - vec2(${shore.p.x.toFixed(1)}, ${shore.p.z.toFixed(1)}), vec2(${n.x.toFixed(4)}, ${n.z.toFixed(4)})), al = dot(p, vec2(${(-n.z).toFixed(4)}, ${n.x.toFixed(4)}));
        off -= al * ${K1.toFixed(6)} + al * al * ${K2.toFixed(8)}; float reef = kn(vec3(p * 0.016, 3.0)) * 0.65 + kn(vec3(p * 0.045, 8.0)) * 0.35, sh = smoothstep(260.0, 0.0, off + (reef - 0.5) * 230.0) * smoothstep(0.62, 0.5, kU);
        vec3 body = mix(vec3(0.004, 0.09, 0.24), vec3(0.01, 0.2, 0.36), reef); body = mix(body, vec3(0.02, 0.5, 0.52), sh); body = mix(body, vec3(0.25, 0.8, 0.68), smoothstep(0.55, 1.0, sh) * smoothstep(0.35, 0.65, reef)); body += vec3(0.0, 0.05, 0.05) * pow(0.5 + 0.5 * sin(off * 0.16 + 5.0 * kn(vec3(p * 0.012, t * 0.05)) + t * 0.5), 4.0) * step(kU, 0.55); body *= 0.75 + 0.55 * clamp(g.x * 1.6 + 0.4, 0.0, 1.4); body *= mix(vec3(1.0), vec3(0.75, 1.0, 1.1) , smoothstep(0.55, 0.65, kU));
        col.rgb = mix(body, kSky(R), F); float sd = max(dot(R, kSunDir), 0.0); col.rgb += kSunColor * (pow(sd, 260.0) * 3.5 + pow(sd, 30.0) * 0.14);
        float cap = smoothstep(0.66, 0.8, kn(vec3(p * vec2(0.3, 0.07) + t * vec2(0.4, 0.1), t * 0.25)) * 0.6 + kn(vec3(p * vec2(0.9, 0.3), t * 0.3)) * 0.4) * smoothstep(0.52, 0.72, kn(vec3(p * 0.012, t * 0.03))); col.rgb = mix(col.rgb, vec3(0.95) * (0.4 + 0.5 * kSunColor), cap * 0.8 * smoothstep(1500.0, 300.0, dist));
        float surf = smoothstep(22.0, 4.0, off + (kn(vec3(p * 0.06, t * 0.3)) - 0.5) * 34.0) * (0.55 + 0.45 * sin(off * 0.5 + t * 1.2 + kn(vec3(p * 0.1, 1.0)) * 6.0)) * step(kU, 0.55); col.rgb = mix(col.rgb, vec3(1.0), surf * 0.8);` });
      const me = new Mesh(new PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), m); me.position.y = SEA; me.frustumCulled = false; sp.onTick((_, t) => { me.position.x = t.eye.x; me.position.z = t.eye.z; }); sp.add(me);
    }
    const wood = sky.matte({ side: 2 }, { rim: 0.3, glowVertex: 0.22, head: '', vertex: `{ float ph = dot(instanceMatrix[3].xyz, vec3(0.13, 0.07, 0.17)); float a = sin(kTime * 0.7 + ph) * 0.07, b = sin(kTime * 0.53 + ph * 2.0) * 0.05; transformed.x += transformed.y * a; transformed.y += -transformed.x * a - transformed.z * b * 0.4; transformed.z += sin(kTime * 0.05 + ph) * 9.0; }` });
    const boat = (sail: string, stripe: string) => {
      const s = new Shape();
      s.add(sheet(8, 5, (u, v, o) => { const z = (u - 0.5) * 2, a = (v - 0.5) * Math.PI, w = 1.9 * (1 - Math.abs(z) ** 2.6) * (z < 0 ? 1 : 0.85) + 0.05; o.set(Math.sin(a) * w, 1.7 + 0.9 * z * z - Math.cos(a) * (1.9 + 0.3 * z * z), z * 6); }), {}, (p) => (p.y > 1.35 + p.z * p.z * 0.02 ? stripe : '#f4ead6'));
      s.box(2.8, 0.15, 9, { p: [0, 1.35, 0] }, '#b98a5a').cyl(0.1, 0.16, 13, { p: [0, 7.5, -0.6] }, '#7a5236', 6).box(1.6, 1.2, 2.2, { p: [0, 2, 3] }, '#f7ecd6').box(1.9, 0.2, 2.6, { p: [0, 2.7, 3] }, stripe);
      s.add(crisp(sheet(4, 7, (u, v, o) => { const h = 1 - v, w = 6.4 * (1 - h * 0.93); o.set(Math.sin(u * Math.PI) * 1.1 * (1 - h * 0.6), 3 + h * 10.4, -0.3 + u * w); }), (p) => (Math.floor(((p.y - 3) / 10.4) * 7) % 2 ? sail : '#fff7e6')));
      s.add(sheet(5, 6, (u, v, o) => { const h = 1 - v; o.set(Math.sin(u * Math.PI) * 0.8, 2.6 + h * 9, -1 - u * 4.6 * (1 - h)); }), {}, '#fff3dc');
      s.ball(0.26, { p: [0, 14.2, -0.6] }, () => new Color(9, 5, 2), 0); for (const k of [-1, 1]) s.add(sheet(1, 6, (u, v, o) => { const q = v * 20; o.set(k * (1.1 + q * 0.3 + (u - 0.5) * (1.1 * (1 - v) + 0.1)), 0.35, -3.5 + q); }), { p: [0, 0.1, 0] }, '#ffffff'); return s.build();
    };
    {
      const kinds = [boat('#e4573a', '#c43f33'), boat('#f0b03c', '#2f7fa8'), boat('#3f8fb0', '#e8a13a')], lists: (Pose & { at: number })[][] = [[], [], []], seen: Vector3[] = [], lamps: { p: Vector3; size: number; color: string }[] = [];
      const put = (p: Vector3, k: number, s: number) => { if (seen.some((q) => q.distanceTo(p) < 20 * k + 10)) return; seen.push(p.clone()); p.y = SEA; lists[seen.length % 3].push({ p, r: [0, r() * 6.28, 0], s: k, at: s }); lamps.push({ p: p.clone().add(v3(0, 14.2 * k, 0)), size: 2.6, color: '#ffb868' }); };
      for (let i = 0; i < (low ? 16 : 36); i++) { const s = r.range(430, 1500), f = tr.at(s), out = f.up.clone().setY(0).normalize(); put(f.p.clone().addScaledVector(out, 14 + r() ** 1.4 * 330).setY(0), r.range(1.2, 2.6), s); }
      for (let i = 0; i < (low ? 16 : 40); i++) { const s = r.range(1690, 2330), f = tr.at(s), side = i % 2 ? 1 : -1; put(f.p.clone().addScaledVector(f.right, side * r.range(95, 330)), r.range(1.5, 2.9), s); }
      for (let i = 0; i < 26; i++) { const s = r.range(2400, L - 130), side = i % 2 ? 1 : -1; put(tr.offFlat(s, side * r.range(20, 170), 0), r.range(1, 1.9), s); }
      await ctx.breathe(); kinds.forEach((g, i) => sp.scatter(g, wood, lists[i], { reach: 620, group: 420 }));
      halos(sp, lamps, { core: 0.2 });
      await ctx.breathe();
      // The harbour at the foot of the wall: its jetties run out level, so from the windows they stand up like ladders.
      const jet = new Shape(); jet.box(4, 0.5, 74, { p: [0, 3, -37] }, '#c79a68'); for (let i = 0; i < 10; i++) for (const x of [-1.8, 1.8]) jet.cyl(0.25, 0.3, 9, { p: [x, 0.5, -3 - i * 7.6] }, '#7a5236', 5); for (let i = 0; i < 5; i++) jet.box(2.2, 1.6, 2.6, { p: [(i % 2) * 1.6 - 0.8, 4, -10 - i * 12] }, ['#d8603c', '#e9b24c', '#4d8fa8'][i % 3]); jet.box(6, 4, 7, { p: [0, 5, -70] }, '#fff3dc').cone(5.6, 3.4, { p: [0, 8.6, -70], r: [0, 0.78, 0] }, '#cf5a3a', 4);
      const js = []; for (let s = 800; s < 1010; s += 34) { const f = tr.at(s), out = f.up.clone().setY(0).normalize(), x = -hand * (f.p.y - SEA); js.push({ p: at(s, x * 0.985).setY(SEA), q: new Quaternion().setFromUnitVectors(v3(0, 0, -1), out), at: s }); }
      sp.scatter(jet.build(), sky.matte({}, { rim: 0.25 }), js);
    }
    await ctx.breathe();

    // ---- The river that stands on end.
    {
      const g = sheet(10, 90, (u, v, o) => { const x = -hand * lerp(tr.at(FALL).p.y - SEA + 4, -wide(FALL, hand) * 1.02, v), s = FALL + (u - 0.5) * (RIV * 2 + 6) - 10 * Math.sin(x * 0.02); o.copy(tr.off(s, x, -5 - 26 * smooth(0.94, 1, v) + Math.sin(u * 9 + x * 0.05) * 0.5 + 1.6 * (noise2(u * 7, x * 0.07) - 0.4))); });
      const f = tr.at(FALL).fwd;
      const m = sky.shader({ side: 2, vertex: '', fragment: `float a = vW.x * ${f.x.toFixed(3)} + vW.z * ${f.z.toFixed(3)}; float y = vW.y + kTime * 34.0; float w = kn(vec3(a * 0.05, vW.y * 0.02, 1.0)) * 9.0;
        float n = kn(vec3((a + w) * 0.2, y * 0.03, 1.0)) * 0.5 + kn(vec3((a + w) * 0.5, y * 0.07, 7.0)) * 0.5, f = kn(vec3((a - w) * 1.3, y * 0.2, 3.0)) * 0.6 + kn(vec3(a * 3.1, y * 0.5, 4.0)) * 0.4;
        vec3 c = mix(vec3(0.02, 0.24, 0.4), vec3(0.1, 0.55, 0.62), n); float side = smoothstep(26.0, 40.0, abs(a - ${(tr.at(FALL).p.dot(f)).toFixed(2)})) * 0.22; c = mix(c, vec3(0.62, 0.86, 0.92), smoothstep(0.42, 0.75, n + (f - 0.5) * 0.7 + side)); c = mix(c, vec3(1.0), smoothstep(0.66, 0.86, n + (f - 0.5) * 0.9 + side)); col = vec4(c * (0.72 + 0.35 * kSunColor), 1.0);` });
      sp.mesh(g, m, {}, FALL, 1000);
      const mist: Puff[] = [], fr = tr.at(FALL), foot = -hand * (fr.p.y - SEA - 6), top = hand * wide(FALL, hand);
      for (let i = 0; i < 26; i++) mist.push({ p: tr.off(FALL + r.range(-60, 60), foot, r.range(-4, 60)), size: r.range(16, 38), a: 0.55 }, { p: tr.off(FALL + r.range(-44, 44), top * r.range(0.96, 1.08), r.range(-20, 12)), size: r.range(12, 26), a: 0.45 });
      for (let i = 0; i < 16; i++) mist.push({ p: tr.off(FALL + r.sign() * r.range(RIV - 4, RIV + 6), r.sign() * r.range(16, 150), r.range(-5, 0)), size: r.range(3, 7), a: 0.4 });
      const boulder = new Shape().add(warp(new IcosahedronGeometry(1, 2), (p) => { p.multiplyScalar(0.65 + 0.6 * noise3(p.x * 1.7 + 3, p.y * 1.7, p.z * 1.7)); p.x *= 1.5; }), {}, (p, n) => col('#8a6f5e', '#f0dcc0', n.y * 0.5 + 0.5 * noise3(p.x * 3, p.y * 6, p.z * 3))).build(), bs = [];
      for (let i = 0; i < 26; i++) { const x = hand * (i % 2 ? r.range(17, 170) : -r.range(33, 170)), s = FALL + r.range(-RIV + 3, RIV - 3), k = r.range(1.6, 5.5); bs.push({ p: tr.off(s, x, -4.8), q: tr.at(s).quat, s: k, at: FALL }); mist.push({ p: tr.off(s, x + hand * k * 1.2, -4), size: k * 1.5, a: 0.6 }); }
      sp.scatter(boulder, sky.matte({}, { rim: 0.3, grain: 0.4, grainSize: 2 }), bs, { reach: 500 });
      puffs(sp, mist, { s: FALL, reach: 900, shade: '#a9c4dc' });
      // The bridge, the rocks, and a man in a rowing boat for whom all of this is a quiet afternoon.
      const s = new Shape(), stone = (p: Vector3) => col('#f3e2c2', '#c9a886', noise2(Math.floor(p.y * 0.8) * 3.3, Math.floor(p.z * 0.35 + (Math.floor(p.y * 0.8) % 2) * 0.5)));
      s.box(6.6, 1, RIV * 2 + 16, { p: [0, -1.35, 0] }, stone); for (const x of [-3.5, 3.5]) s.box(0.5, 0.9, RIV * 2 + 16, { p: [x, -0.7, 0] }, stone);
      for (let i = -2; i <= 2; i++) s.box(7, 9, 3.4, { p: [0, -6, i * 19] }, stone).cone(2.6, 3, { p: [hand * 4.4, -4, i * 19], r: [0, 0, -hand * 1.57] }, stone, 6);
      for (let i = -2; i < 2; i++) s.add(sheet(14, 1, (u, v, o) => { const a = u * Math.PI; o.set(v ? 3.4 : -3.4, -6.6 + Math.sin(a) * 4.9, i * 19 + 9.5 + Math.cos(a) * 7.8); }), {}, stone);
      sp.mesh(s.build(), sky.matte({ side: 2 }, { rim: 0.2, grain: 0.35, grainSize: 2 }), { p: fr.p, q: fr.quat }, FALL);
      const b = new Shape().add(sheet(8, 6, (u, v, o) => { const z = (u - 0.5) * 2, a = (v - 0.5) * Math.PI, w = 0.95 * (1 - Math.abs(z) ** 3) + 0.03; o.set(Math.sin(a) * w, 0.5 + 0.35 * z * z - Math.cos(a) * 0.75, z * 2.6); }), {}, '#d9553a').box(1.6, 0.12, 0.4, { p: [0, 0.35, 0.3] }, '#8a5f3c').cone(0.42, 1.2, { p: [0, 1, 0.3] }, '#2d4a6b', 8).ball(0.24, { p: [0, 1.75, 0.3] }, '#e8b48c', 1).cyl(0.5, 0.5, 0.05, { p: [0, 1.9, 0.3] }, '#f0d58a', 10).cone(0.3, 0.3, { p: [0, 2.05, 0.3] }, '#f0d58a', 8).beam(v3(-2.6, 0, 0), v3(2.6, 0, 0), 0.08, '#b98a5a');
      const row = sp.mesh(b.build(), sky.matte({ side: 2 }), {}, FALL); sp.onTick((_, t) => { const k = Math.sin(t.time * 0.12), z = FALL + 4 + k * 16, g = tr.at(z); row.position.copy(tr.off(z, -hand * 21, -4.3 + 0.2 * Math.sin(t.time * 2.1))); row.quaternion.copy(g.quat); row.rotateZ(0.08 * Math.sin(t.time * 1.4)); row.scale.setScalar(1.35); });
    }
    await ctx.breathe();

    // ---- People, houses, trees. Everything below is planted in the ribbon's own idea of up.
    const paintM = sky.matte({}, { rim: 0.25, grain: 0.16, grainSize: 1.6, glowVertex: 0.06 });
    const lit = () => new Color(5.5, 3.1, 1.1);
    const house = (w: number, h: number, d: number, wall: string, roof: string, blind: string, glow = false) => {
      const s = new Shape(), rh = w * 0.36; s.box(w, h + 2, d, { p: [0, h / 2 - 1, 0] }, (p) => col(wall, '#b99a7c', smooth(h * 0.5, -0.4, p.y) * 0.5));
      for (const k of [-1, 1]) s.box(w * 0.62, 0.35, d + 1, { p: [k * w * 0.27, h + rh * 0.5, 0], r: [0, 0, -k * 0.62] }, (p) => (Math.floor(p.z * 1.2) % 2 ? roof : col(roof, '#7a2f22', 0.25)));
      const f = sheet(1, 1, (u, v, o) => o.set((u - 0.5) * w * (1 - (1 - v) * 0.98), h + (1 - v) * rh, 0)); for (const k of [-1, 1]) s.add(f.clone(), { p: [0, 0, (k * d) / 2], r: [0, k > 0 ? 0 : Math.PI, 0] }, wall); f.dispose();
      s.box(0.9, 2, 0.9, { p: [w * 0.25, h + rh * 0.9, d * 0.2] }, '#d9b896');
      const pane = (x: number, y: number, z: number, ry: number) => { const n = v3(Math.sin(ry), 0, Math.cos(ry)); s.add(new PlaneGeometry(1.9, 1.5), { p: v3(x, y, z).addScaledVector(n, 0.05), r: [0, ry, 0] }, blind).add(new PlaneGeometry(0.95, 1.4), { p: v3(x, y, z).addScaledVector(n, 0.12), r: [0, ry, 0] }, glow ? lit : '#2b3a4a').add(new PlaneGeometry(2, 0.35), { p: v3(x, y - 0.9, z).addScaledVector(n, 0.25), r: [-0.6, ry, 0] }, y > 3 ? '#d8543a' : '#fff6e4'); };
      for (let y = 1.7; y < h; y += 2.9) for (const k of [-1, 1]) { for (let z = -d / 2 + 1.7; z < d / 2 - 1; z += 2.8) pane((k * w) / 2, y, z, k * 1.5708); for (const x of [-w * 0.27, w * 0.27]) pane(x, y, (k * d) / 2, k > 0 ? 0 : Math.PI); }
      s.box(1.2, 2.2, 0.2, { p: [0, 1, d / 2] }, blind); return s.build();
    };
    {
      const day = [house(8, 6.4, 9, '#fff4e0', '#d8643e', '#3f7fa0'), house(7, 9.6, 8, '#f6d9b0', '#c4502f', '#4c8a6a'), house(9.5, 5, 11, '#fbe9dc', '#e0774a', '#a84a4a')], lists: ReturnType<typeof pose>[][] = [[], [], []], used: [number, number][] = [], smoke: Puff[] = [];
      const put = (s: number, x: number) => { if (used.some((q) => Math.hypot(q[0] - s, q[1] - x) < 12.5)) return; used.push([s, x]); const k = r.range(0.9, 1.25), i = used.length % 3; lists[i].push(pose(s, x, (Math.floor(r() * 4) * Math.PI) / 2 + r.range(-0.15, 0.15), k)); if (used.length % 4 === 0) smoke.push({ p: at(s, x, 13 * k), size: 2.4, a: 0.5 }, { p: at(s, x, 16.5 * k).add(v3(0, 1.5, 0)), size: 3.6, a: 0.35 }, { p: at(s, x, 19 * k).add(v3(0, 5, 0)), size: 5, a: 0.22 }); };
      for (let i = 0; i < 260 && used.length < (low ? 52 : 96); i++) { const s = r.range(808, 995), a = 21 + r() ** 1.5 * 125; put(s, r.sign() * a); }
      for (const [s, x] of [[215, -34], [300, 40], [470, 46], [520, -38], [640, 30], [1180, -36], [1250, 32], [1330, -30], [1420, 30]] as const) { put(s, x); put(s + 15, x * 1.35); }
      await ctx.breathe(); day.forEach((g, i) => sp.scatter(g, paintM, lists[i], { group: 760, reach: low ? 200 : 400 })); puffs(sp, smoke, { s: 850, drift: 0.6 });
      await ctx.breathe();
      // the church, its bell tower, and a windmill whose sails do not care which way is down
      const c = new Shape(), W = '#fff6e6'; c.box(11, 12, 22, { p: [0, 5, 0] }, W).box(6, 30, 6, { p: [0, 14, -13] }, W).cone(5.2, 9, { p: [0, 33.4, -13], r: [0, 0.785, 0] }, '#3f7fa0', 4).sphere(5.4, { p: [0, 11.5, 4] }, '#3f8fb0', 20, 12).cyl(0.7, 0.9, 2, { p: [0, 17.5, 4] }, W, 8).box(6.4, 0.6, 6.4, { p: [0, 22, -13] }, '#e2b95c').box(6.4, 0.6, 6.4, { p: [0, 29, -13] }, '#e2b95c').torus(1.7, 0.4, { p: [0, 18.6, -9.9] }, '#e2b95c', 20).cyl(1.6, 1.6, 0.2, { p: [0, 18.6, -9.95], r: [1.57, 0, 0] }, '#fffdf4', 18);
      for (const k of [-1, 1]) { c.box(12.5, 0.5, 8.6, { p: [0, 13, k * 0], r: [0, 0, 0] }, '#d8643e'); for (let z = -8; z < 10; z += 5) c.box(0.2, 5, 1.6, { p: [k * 5.5, 6, z] }, '#3a5a78'); for (const q of [0, 1.57]) c.box(q ? 6.3 : 2.2, 4, q ? 2.2 : 6.3, { p: [0, 25.6, -13] }, '#46566a'); }
      sp.mesh(c.build(), paintM, pose(905, -hand * 52, 0.5, 1.25), 905);
      const sails = new Shape(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, R = (x: number, y: number) => v3(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0); sails.beam(R(0, 0), R(0, 13), 0.35, '#7a5236'); sails.add(crisp(sheet(1, 6, (u, v, o) => o.copy(R(0.2 + u * 2.8, 2.5 + (1 - v) * 10.4)).setZ(u * 0.6)), (p) => (Math.floor((v3(p.x * Math.cos(-a) - p.y * Math.sin(-a), p.x * Math.sin(-a) + p.y * Math.cos(-a), 0).y - 2.5) / 1.733) % 2 ? '#fff3dc' : '#e4573a'))); }
      const sg = sails.build(), sm = sky.matte({ side: 2 }), mill = new Shape().cyl(3.1, 4.8, 15, { p: [0, 6.5, 0] }, '#fff4e0', 12).cone(4, 4.4, { p: [0, 16, 0] }, '#b8452f', 12).box(1.4, 2.6, 0.4, { p: [0, 1.4, 4.7] }, '#3f7fa0').build();
      const mills = [[250, 29], [420, -33], [675, -30], [1300, 34]] as const; sp.scatter(mill, paintM, mills.map(([s, x]) => pose(s, x, x > 0 ? -1.57 : 1.57)));
      for (const [s, x] of mills) { const m = sp.mesh(sg, sm, pose(s, x, x > 0 ? -1.57 : 1.57, 1, 14.5), s, 700); m.translateZ(4.6); sp.onTick((d) => { m.rotateZ(d * 0.8); }); }
    }
    await ctx.breathe();
    {
      const blob = (a: string, b: string, y: number, rad: number, fruit = '') => { const s = new Shape().cyl(0.22, 0.4, y, { p: [0, y / 2 - 0.4, 0] }, '#7a5a3e', 6); for (const [x, h, z, k] of [[0, y + rad * 0.55, 0, 1], [rad * 0.55, y + 0.1, 0.3, 0.68], [-rad * 0.5, y + 0.3, -rad * 0.3, 0.7]]) s.ball(rad * k, { p: [x, h, z] }, (p) => col(b, a, smooth(y - rad * 0.5, y + rad * 1.4, p.y) + (noise3(p.x * 1.4, p.y * 1.4, p.z * 1.4) - 0.5) * 0.8), 1); if (fruit) for (let i = 0; i < 6; i++) { const a = i * 2.4, e = 0.3 + (i % 4) * 0.32; s.add(new OctahedronGeometry(0.24, 0), { p: [Math.cos(a) * rad * 1.02 * Math.cos(e - 0.5), y + rad * 0.45 + Math.sin(e - 0.5) * rad, Math.sin(a) * rad * 1.02 * Math.cos(e - 0.5)] }, fruit); } return s.build(); };
      const orange = blob('#8fc04e', '#2f6a35', 2, 2, '#ff8a1e'), pink = blob('#ffe3e6', '#e58aa4', 2.2, 2.1), cyp = new Shape().lathe([[0.02, 12], [0.7, 9.6], [1.25, 5], [1.05, 1.6], [0.3, 0.5], [0.25, -1]], {}, (p) => col('#1f4a35', '#4a7f45', p.y / 12 + 0.3 * noise3(p.x * 2, p.y * 2, p.z * 2)), 9).build();
      const o: ReturnType<typeof pose>[] = [], p: typeof o = [], cy: typeof o = [], ok = (s: number, x: number) => Math.abs(s - FALL) > RIV + 12 && Math.abs(x) > 14;
      for (let s = 555; s < 1480; s += low ? 14 : 9) for (let x = low ? -56 : -81; x <= 81; x += low ? 14 : 9) { const z = noise2(Math.floor(s / 46) * 3.3, Math.floor(x / 34) * 5.1); if (!ok(s, x) || town(s) > 0.1 || z < 0.42) continue; (z > 0.62 ? p : o).push(pose(s + r.range(-1, 1), x + r.range(-1, 1), r() * 6, r.range(0.8, 1.2))); }
      for (let i = 0; i < (low ? 56 : 130); i++) { const s = r.range(120, 1620), x = r.sign() * (15 + r() ** 1.4 * 150); if (ok(s, x)) cy.push(pose(s, x, 0, r.range(0.7, 1.4))); }
      for (let i = 0; i < 50; i++) { const s = r.range(110, 520); p.push(pose(s, r.sign() * r.range(15, 80), r() * 6, r.range(0.8, 1.3))); }
      const lm = sky.matte({}, { rim: 0.35, grain: 0.45, grainSize: 0.8, glowVertex: 0.14 }); sp.scatter(orange, lm, o, { reach: low ? 100 : 205, group: 110 }); sp.scatter(pink, lm, p, { reach: low ? 100 : 205, group: 110 }); sp.scatter(cyp, lm, cy, { reach: low ? 220 : 480, group: 300 });
      const sheep = new Shape().ball(0.72, { p: [0, 0.95, 0], s: [0.85, 0.8, 1.25] }, '#fff8ea', 1).ball(0.3, { p: [0, 1.15, -1.05] }, '#3a332f', 1); for (const x of [-0.3, 0.3]) for (const z of [-0.5, 0.5]) sheep.cyl(0.08, 0.08, 0.8, { p: [x, 0.35, z] }, '#3a332f', 4);
      const flockOf: typeof o = []; for (const [s0, x0] of [[205, 19], [380, -20], [560, 20], [1215, -19], [1390, 21]]) for (let i = 0; i < 13; i++) flockOf.push(pose(s0 + r.range(-15, 15), x0 + r.range(-4.5, 6) * Math.sign(x0), r() * 6, r.range(0.9, 1.2), 0.1)); sp.scatter(sheep.build(), lm, flockOf, { reach: 350, group: 400 });
    }
    await ctx.breathe();
    {
      const folk = (coat: string, hat: string, skirt: string, extra: number) => { const s = new Shape().cone(0.52, 1.25, { p: [0, 0.85, 0] }, skirt, 9).cyl(0.2, 0.36, 0.7, { p: [0, 1.25, 0] }, coat, 9).ball(0.23, { p: [0, 1.82, 0] }, '#e9b48c', 1).cyl(0.42, 0.42, 0.05, { p: [0, 1.95, 0] }, hat, 12).cyl(0.2, 0.24, 0.22, { p: [0, 2.05, 0] }, hat, 10); for (const k of [-1, 1]) s.beam(v3(k * 0.22, 1.5, 0), v3(k * 0.42, 1, -0.22), 0.13, coat);
        if (extra === 1) s.beam(v3(0.42, 1, -0.22), v3(0.3, 3, -0.1), 0.05, '#6e4a30').add(crisp(new ConeGeometry(1.05, 0.55, 10, 1, true), (p) => (Math.floor((Math.atan2(p.z, p.x) / Math.PI) * 5 + 5) % 2 ? '#e4573a' : '#fff3dc')), { p: [0.3, 2.9, -0.1] }); if (extra === 2) s.box(0.55, 0.35, 0.45, { p: [0.45, 0.85, -0.3] }, '#c79a58').ball(0.16, { p: [0.4, 1.08, -0.3] }, '#ff8a1e', 1).ball(0.16, { p: [0.55, 1.08, -0.25] }, '#ff8a1e', 1); return s.build(); };
      const walk = sky.matte({}, { rim: 0.4, vertex: `{ float ph = fract(dot(instanceMatrix[3].xyz, vec3(0.137, 0.171, 0.113))); float T = kTime * 0.045 + ph * 2.0, d = fract(T) < 0.5 ? 1.0 : -1.0; transformed.xz *= d; transformed.x += sin(kTime * 3.0 + ph * 30.0) * 0.05 * transformed.y; transformed.y += abs(sin(kTime * 3.0 + ph * 30.0)) * 0.08; transformed.z += (abs(fract(T) * 2.0 - 1.0) - 0.5) * 16.0; }` });
      const list: ReturnType<typeof pose>[][] = [[], [], []]; let n = 0; const put = (s: number, x: number) => { if (Math.abs(s - FALL) > RIV + 16) list[n++ % 3].push(pose(s, x, r.range(-0.12, 0.12) + (n % 2) * Math.PI, 1.2, 0)); };
      for (let i = 0; i < 40; i++) put(808 + i * 4.7, (i % 2 ? 1 : -1) * r.range(9.5, 13)); for (let s = 190; s < 1500; s += 27) put(s, r.sign() * r.range(10, 12.6)); for (let s = 1650; s < END - 60; s += 19) put(s, r.sign() * r.range(10, 13));
      [folk('#2f6f9a', '#f0d58a', '#f3e6d0', 1), folk('#d8543a', '#3a4a5c', '#33476b', 0), folk('#e9b24c', '#f7ecd6', '#8a4a5c', 2)].forEach((g, i) => sp.scatter(g, walk, list[i], { reach: low ? 180 : 300, group: 250 }));
      // Washing across the village street, and market awnings beside the line.
      const w = new Shape(), cloth = ['#fff7e8', '#e4573a', '#f0b03c', '#4d9ab0', '#f3c9c0']; w.beam(v3(-7, 0, 0), v3(-7, 6, 0), 0.2, '#7a5236').beam(v3(7, 0, 0), v3(7, 6, 0), 0.2, '#7a5236'); for (let i = 0; i < 9; i++) { const x = -6 + i * 1.5, y = 5.8 - 0.9 * (1 - (x / 7) ** 2); w.add(sheet(2, 3, (u, v, o) => o.set(x + (u - 0.5) * 1.15, y - v * (1.3 + (i % 3) * 0.35), Math.sin(v * 3) * 0.3)), {}, cloth[i % 5]); }
      const st = new Shape(); for (const x of [-1.6, 1.6]) for (const z of [-1, 1]) st.box(0.12, 2.6, 0.12, { p: [x, 1.3, z] }, '#7a5236'); st.add(crisp(sheet(8, 2, (u, v, o) => o.set((u - 0.5) * 4, 2.9 - (v - 0.5) ** 2 * 2.4, (v - 0.5) * 3)), (p) => (Math.floor(p.x * 2 + 10) % 2 ? '#fff3dc' : '#d8543a'))).box(3.4, 0.9, 1.6, { p: [0, 0.6, 0] }, '#b98a5a'); for (let i = 0; i < 14; i++) st.ball(0.22, { p: [-1.4 + (i % 7) * 0.45, 1.2, i < 7 ? -0.3 : 0.3] }, ['#ff8a1e', '#c8d84a', '#d8453a'][i % 3], 0);
      const dm = sky.matte({ side: 2 }, { rim: 0.3 }), a: ReturnType<typeof pose>[] = [], b: typeof a = []; for (let i = 0; i < 11; i++) { a.push(pose(815 + i * 17, (i % 2 ? 1 : -1) * 18.5, 1.57)); b.push(pose(822 + i * 16, (i % 2 ? -1 : 1) * 15.4, 1.57)); } sp.scatter(w.build(), dm, a, { reach: 400 }); sp.scatter(st.build(), dm, b, { reach: 400 });
    }
    await ctx.breathe();

    // ---- The ceiling: a lamplit garden city that hangs above the evening sea, and reaches for it.
    {
      const WH = [[1890, hand * 96, 2.1], [1985, -hand * 92, 2.5], [2110, hand * 118, 1.9]] as const, clear = (s: number, x: number) => WH.some((w) => Math.abs(w[0] - s) < 62 && Math.abs(w[1] - x) < 34);
      const alt = (s: number) => tr.at(s).p.y - SEA, halo: Puff[] = [], tw: ReturnType<typeof pose>[] = [], hs: typeof tw = [], used: [number, number][] = [];
      const tower = new Shape().lathe([[0.02, 50], [0.5, 47], [0.35, 44.5], [2.9, 40], [3.5, 39], [2.2, 38.4], [1.9, 28], [2.7, 27.4], [2.2, 26.8], [2.5, 12], [3.4, 11.4], [2.9, 10.8], [3.6, -3]], {}, (p) => (p.y > 38.8 ? '#e88a5a' : Math.abs(p.y - 27.3) < 0.5 || Math.abs(p.y - 11.3) < 0.5 ? '#e2b95c' : col('#cfe0dc', '#6f9ea6', smooth(30, 0, p.y))), 10);
      for (let i = 0; i < 22; i++) { const a = i * 1.35, y = 3 + i * 1.6, rad = lerp(3.45, 2, y / 38); tower.box(0.7, 1.3, 0.3, { p: [Math.cos(a) * rad, y, Math.sin(a) * rad], r: [0, -a + 1.57, 0] }, lit); } tower.ball(0.8, { p: [0, 45, 0] }, lit, 1);
      for (let i = 0; i < 120 && tw.length < 26; i++) { const s = r.range(1690, END - 90), x = r.sign() * (24 + r() ** 1.3 * 105); if (clear(s, x) || Math.abs(x) > wide(s, Math.sign(x)) * 0.8 || used.some((q) => Math.hypot(q[0] - s, q[1] - x) < 23)) continue; used.push([s, x]); const k = r.range(0.7, 1.25); tw.push(pose(s, x, r() * 6, [k, k * r.range(0.9, 1.2), k])); halo.push({ p: at(s, x, 45 * k), size: 10, a: 0.8, color: '#ffae60' }); }
      for (let i = 0; i < 260 && hs.length < 50; i++) { const s = r.range(1610, END - 70), x = r.sign() * (17 + r() ** 1.5 * 110); if (Math.abs(x) > wide(s, Math.sign(x)) * 0.85 || used.some((q) => Math.hypot(q[0] - s, q[1] - x) < 13)) continue; used.push([s, x]); hs.push(pose(s, x, r() * 6, r.range(0.8, 1.1))); halo.push({ p: at(s, x, 3), size: 7, a: 0.35, color: '#ff9c50' }); }
      const dome = new Shape().cyl(3.4, 3.8, 5, { p: [0, 1.5, 0] }, '#b9d2d0', 12).sphere(3.7, { p: [0, 4, 0], s: [1, 0.85, 1] }, (p) => (Math.floor((Math.atan2(p.z, p.x) / Math.PI) * 6 + 6) % 2 ? '#2f7f96' : '#58a8b0'), 24, 10).cone(0.5, 2, { p: [0, 7.8, 0] }, '#e2b95c', 6); for (let i = 0; i < 6; i++) dome.box(0.9, 1.5, 0.2, { p: [Math.cos(i * 1.047) * 3.5, 2.2, Math.sin(i * 1.047) * 3.5], r: [0, -i * 1.047 + 1.57, 0] }, lit);
      const nm = sky.matte({}, { rim: 0.5, glowVertex: 0.12 }); sp.scatter(tower.build(), nm, tw, { reach: 640, group: 260 }); sp.scatter(dome.build(), nm, hs, { reach: 520, group: 260 });
      // lamps on strings beside the line
      for (let s = 1600; s < END - 20; s += 9) for (const k of [-1, 1]) halo.push({ p: tr.off(s, k * 8.4, 3.4 + 0.5 * Math.sin(s)), size: 1.7, a: 0.9, color: '#ffc070' });
      const post = new Shape().cyl(0.07, 0.1, 4.4, { p: [0, 1.4, 0] }, '#2c4a50', 6).ball(0.26, { p: [0, 3.7, 0] }, lit, 1), ps = []; for (let s = 1600; s < END - 20; s += 18) for (const k of [-1, 1]) ps.push(pose(s, k * 8.4)); sp.scatter(post.build(), nm, ps, { reach: 500 });
      puffs(sp, halo, { add: true, halo: true, near: 0.05, drift: 0, s: 1900, reach: 900 });
      // night garden: lit flowers in drifts, clipped cones between them
      { const bell = new Shape(); for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.25 + (i % 3) * 0.45, h = 0.7 + (i % 4) * 0.35, x = Math.cos(a) * d, z = Math.sin(a) * d; bell.beam(v3(x * 0.6, -0.3, z * 0.6), v3(x, h, z), 0.06, '#2f7a68').cone(0.24, 0.36, { p: [x, h, z], r: [0.4 * Math.cos(i), 0, 0.4] }, i % 3 ? () => new Color(0.5, 2.4, 2.2) : () => new Color(2.8, 1.1, 1.7), 6); } bell.cone(0.9, 0.5, { p: [0, 0, 0] }, '#1f5a55', 7);
        const fl: ReturnType<typeof pose>[] = [], co: typeof fl = []; for (let i = 0; i < (low ? 170 : 480); i++) { const s = 1600 + r() * (END - 1650), q = Math.floor(s / 9), k = q % 2 ? 1 : -1, x = k * (14.5 + r() ** 1.7 * 26); fl.push(pose(s, x, r() * 6, r.range(0.7, 1.7))); }
        for (let i = 0; i < 90; i++) { const s = r.range(1500, END - 60), x = r.sign() * (15 + r() ** 1.3 * 80); if (!used.some((q) => Math.hypot(q[0] - s, q[1] - x) < 8)) co.push(pose(s, x, 0, r.range(0.7, 1.5))); }
        sp.scatter(bell.build(), nm, fl, { reach: low ? 200 : 330, group: 220 }); sp.scatter(new Shape().cone(1.1, 5, { p: [0, 2.6, 0] }, (p) => col('#0f4a4c', '#4f9a80', p.y / 5), 8).cyl(0.15, 0.15, 1, { p: [0, 0.2, 0] }, '#4a3a34', 5).build(), nm, co, { reach: 700 }); }
      // The lighthouse so tall that it goes into the sea, and foam where it does.
      { const s = END - 150, x = hand * 62, H = alt(s) + 14, g = new Shape().add(crisp(sheet(24, 48, (u, v, o) => { const a = -u * 6.2832, y = -6 + (1 - v) * H, k = 1 - v, w = 9 * (1 - k) ** 1.6 + 4.6; o.set(Math.cos(a) * w, y + 13 * u, Math.sin(a) * w); }), (p) => (Math.floor((p.y - (((Math.atan2(-p.z, p.x) / 6.2832) + 1) % 1) * 13 + 40) / ((H / 48) * 5)) % 2 ? '#e4604a' : '#fdf1dc')));
        for (let i = 0; i < 34; i++) { const k = i / 34, a = i * 0.8, w = 9 * (1 - k) ** 1.6 + 4.7; g.box(0.9, 1.5, 0.3, { p: [Math.cos(a) * w, -2 + k * H, Math.sin(a) * w], r: [0, -a + 1.57, 0] }, lit); } g.torus(8, 0.5, { p: [0, H * 0.72, 0], r: [1.57, 0, 0] }, '#e2b95c', 24).torus(8.6, 0.4, { p: [0, H * 0.45, 0], r: [1.57, 0, 0] }, '#e2b95c', 24);
        const b = pose(s, x); sp.mesh(g.build(), nm, b, s, 1200); const foam: Puff[] = []; for (let i = 0; i < 18; i++) { const a = i * 0.7; foam.push({ p: (b.p as Vector3).clone().setY(SEA + 0.5).add(v3(Math.cos(a) * 8, 0, Math.sin(a) * 8)), size: 4, a: 0.6 }); } puffs(sp, foam, { s, reach: 900 }); }
      // Secret: somebody on the ceiling is fishing. The line goes up and up.
      { const s = 1900, x = -hand * 15.5, b = pose(s, x, hand * 1.57, 1.35), f = tr.at(s), g = new Shape().cone(0.5, 1.3, { p: [0, 1.2, 0] }, '#d8543a', 9).ball(0.25, { p: [0, 2, 0] }, '#e9b48c', 1).cone(0.55, 0.4, { p: [0, 2.3, 0] }, '#f0d58a', 10).box(1.3, 0.7, 1.3, { p: [0, 0.35, 0] }, '#7a5236').beam(v3(0.2, 1.5, -0.3), v3(0.6, 3.6, -3.4), 0.07, '#e2b95c'); sp.mesh(g.build(), paintM, b, s, 300);
        const tip = v3(0.6, 3.6, -3.4).multiplyScalar(1.35).applyQuaternion(b.q!).add(b.p as Vector3), line = new Shape().beam(tip, v3(tip.x, SEA, tip.z), 0.035, () => new Color(1.6, 1.5, 1.2)); sp.mesh(line.build(), nm, {}, s, 300); void f; }
      // The whale: leaps out of the sea, which is to say down towards the train, thinks better of it, and falls back up.
      const w = new Shape(), body = (p: Vector3) => col('#f3ead9', '#1f3f63', smooth(-0.8, 0.4, p.y + 0.3 * Math.sin(p.z * 0.9))).lerp(new Color('#9fe0e0'), noise3(p.x * 2, p.y * 2, p.z * 2) > 0.78 ? 0.7 : 0);
      w.add(tube([v3(0, 0, -11), v3(0, 0.3, -6), v3(0, 0.2, 0), v3(0, 0.6, 6), v3(0, 1.6, 11.5)], (t) => 0.1 + 3.1 * Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.04) ** 0.62) ** 0.75, { seg: 30, ring: 16 }), {}, body);
      for (const k of [-1, 1]) w.add(sheet(8, 3, (u, v, o) => o.set(k * (2.4 + u * 8), -0.8 - u * u * 2.4 + u, -5 + u * 3.2 + (v - 0.5) * 2.6 * (1 - u * 0.75))), {}, (p) => (Math.abs(p.x) > 7 ? '#f3ead9' : '#24507a')).add(sheet(6, 3, (u, v, o) => o.set(k * u * 4.6, 1.6 + u * 0.5, 11.4 + u * 2.2 - Math.sin(u * 3) * 0.6 + (v - 0.5) * 2.8 * (1 - u * 0.8))), {}, '#24507a');
      const wg = w.build(), wm = sky.matte({ side: 2 }, { rim: 0.5, glowVertex: 0.12 }), sp1: Puff[] = [];
      for (const [s, x, k] of WH) {
        const f = tr.at(s), c = f.p.clone().addScaledVector(f.right, x).setY(SEA), go = f.fwd.clone().setY(0).normalize(), m = sp.mesh(wg, wm, { s: k }, s, 700), q0 = new Quaternion(), look = v3(0, 0, 0);
        sp.onTick((_, t) => { const a = clamp((t.s - 35 - (s - 118)) / 170), h = Math.sin(a * Math.PI), z = lerp(-34, 34, a); m.visible = a > 0 && a < 1; m.position.copy(c).addScaledVector(go, z); m.position.y = SEA - 34 + h * 92; look.copy(go).multiplyScalar(68).setY(Math.cos(a * Math.PI) * 92 * Math.PI).normalize(); q0.setFromUnitVectors(v3(0, 0, -1), look); m.quaternion.copy(q0); m.rotateZ(a * 2.6 - 0.6); });
        for (const e of [-24, 24]) for (let i = 0; i < 9; i++) sp1.push({ p: c.clone().addScaledVector(go, e + r.range(-9, 9)).add(v3(r.range(-9, 9), r.range(0, 12), r.range(-9, 9))), size: r.range(5, 11), a: 0.55 });
      }
      puffs(sp, sp1, { s: 1980, reach: 500, shade: '#7fb8c8' });
      // Later, as the sea comes down past the windows, the same whales are at the surface keeping pace.
      const pod = [[hand * 34, -14, 1.5], [hand * 62, -34, 1.9], [hand * 47, 38, 1.1], [hand * 90, 12, 1.7], [-hand * 48, 20, 1.3]].map(([x, z, k], i) => { const m = sp.mesh(wg, wm, { s: k }); const q = v3(0, 0, 0); sp.onTick((_, t) => { m.visible = t.s > 2300 && t.s < L - 60; if (!m.visible) return; const s = Math.min(L - 40, t.s + z), w = Math.sin(t.time * 0.8 + i * 1.7); m.position.copy(tr.offFlat(s, i ? x : lerp(hand * 7, x, smooth(2500, 2610, t.s)), 0)).setY(SEA - 1.6 * k + w * 2.2); q.copy(tr.at(s).fwd).setY(Math.cos(t.time * 0.8 + i * 1.7) * 0.22); m.quaternion.setFromUnitVectors(v3(0, 0, -1), q.normalize()); }); return m; }); void pod;
    }
    await ctx.breathe();

    // ---- Beyond the ribbon: crumbs of it, chalk stacks, cloud, and other ribbons far off that twist the same way.
    {
      const rock = (seed: number, tall: number) => new Shape().add(sheet(26, 20, (u, v, o) => { const a = -u * 6.2832, y = 1 - v, w = (0.3 + 0.75 * ridge(Math.cos(a) * 1.1 + seed, Math.sin(a) * 1.1 + y * 0.5, 3) + 0.22 * noise3(Math.cos(a) * 2 + seed, y * 5, Math.sin(a) * 2)) * (y > 0.8 ? Math.sqrt(Math.max(0, 1 - ((y - 0.8) / 0.2) ** 2)) : 1) * (0.62 + 0.75 * (1 - y) ** 2); o.set(Math.cos(a) * w, y * tall, Math.sin(a) * w); }), {}, (p, n) => (n.y > 0.42 && p.y > tall * 0.5 ? col('#5d8f4a', '#8fae58', noise2(p.x * 4, p.z * 4)) : col('#fff0da', '#c08f7a', noise2(p.y * 6, seed)))).build();
      const rm = sky.matte({ side: 2 }, { rim: 0.3, grain: 0.4, grainSize: 5, grainY: 0.3 }), a: (Pose & { at: number })[] = [], b: typeof a = [];
      for (let i = 0; i < 60 && a.length < 15; i++) { const s = r.range(2360, L + 300), x = (i % 2 ? 1 : -1) * r.range(75, 420), k = r.range(16, 44), p = tr.offFlat(Math.min(L, s), x, 0).setY(SEA - 6); if (tr.dist(p.clone().setY(tr.at(Math.min(L, s)).p.y)) > k * 1.8 + 30 && p.distanceTo(tr.end) > 190) a.push({ p, r: [0, r() * 6, 0], s: k, at: 2600 }); }
      for (let i = 0; i < 26; i++) { const s = END + r.range(-60, 210), f = tr.at(s), k = r.range(2, 9), x = r.sign() * r.range(14 + k, 110); b.push({ p: tr.off(s, x, r.range(-22, 14)), q: f.quat.multiply(new Quaternion().setFromAxisAngle(v3(r(), 1, r()).normalize(), r() * 6)), s: k, at: 2300 }); }
      sp.scatter(rock(ctx.seed + 2, 2.3), rm, a, { reach: 1100 }); { const crumb = warp(new IcosahedronGeometry(1, 2), (p) => { const k = 0.7 + 0.6 * noise3(p.x * 1.6 + 5, p.y * 1.6, p.z * 1.6 + ctx.seed); p.multiplyScalar(k); p.y = p.y > 0 ? p.y * 0.35 : p.y * 1.5; }); sp.scatter(new Shape().add(crumb, {}, (p, n) => (n.y > 0.5 ? col('#5d8f4a', '#a3bd62', noise2(p.x * 4, p.z * 4)) : col('#fff0da', '#c08f7a', noise2(p.y * 6, 3)))).build(), rm, b); }
      const cm = cloudMat(sp, { lit: '#fff4e2', shade: '#93a5d2', soft: 0.6 }), cl: Pose[] = []; for (let i = 0; i < 220 && cl.length < 14; i++) { const s = r.range(150, L - 100), f = tr.at(s), a = r() * 6.28, d = r.range(180, 1000), p = f.p.clone().add(v3(Math.cos(a) * d, 0, Math.sin(a) * d)).setY(r.range(60, 330) + d * 0.08), z = r.range(34, 90); const rel = p.clone().sub(f.p); if (tr.dist(p) < z * 1.8 + 60 || rel.dot(f.up) < 40) continue; cl.push({ p, r: [0, r() * 6, 0], s: [z * 1.4, z * 0.8, z] }); }
      // While the train lies on its other side one window looks straight up: towers of cloud, and small balloons come out for the evening.
      const bl: (Pose & { at: number })[] = []; for (let i = 0; i < 34; i++) { const s = r.range(2330, 2640), p = tr.offFlat(s, r.range(-70, 70), r.range(38, 150)); if (i < 9) cl.push({ p: tr.offFlat(s, r.range(-150, 150), r.range(120, 260)), r: [0, r() * 6, 0], s: [r.range(24, 48), r.range(16, 26), r.range(20, 40)] }); if (tr.dist(p) > 26) bl.push({ p, r: [0, r() * 6, 0], s: r.range(0.8, 1.6), at: 2500 }); }
      const ball = new Shape().add(crisp(sheet(12, 9, (u, v, o) => { const a = -u * 6.2832, t = 1 - v, w = t < 0.35 ? lerp(0.15, 0.86, (t / 0.35) ** 0.8) : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2)); o.set(Math.cos(a) * w * 4, 3 + t * 10, Math.sin(a) * w * 4); }), (c) => (Math.floor((Math.atan2(c.z, c.x) / 6.2832) * 12 + 12) % 2 ? new Color(1.5, 0.45, 0.2) : new Color(1.7, 1.2, 0.6)))).box(1.3, 1, 1.3, { p: [0, 0, 0] }, '#a8703f'); for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) ball.beam(v3(x, 0.4, z), v3(x, 3.2, z), 0.06, '#4a3a30'); ball.ball(0.3, { p: [0, 2.7, 0] }, lit, 0);
      sp.scatter(ball.build(), sky.matte({ side: 2 }, { rim: 0.3, glowVertex: 0.25, vertex: 'transformed += vec3(sin(kTime * 0.3 + instanceMatrix[3].x), sin(kTime * 0.4 + instanceMatrix[3].z) * 1.5, 0.0) * 1.5;' }), bl, { reach: 700 });
      sp.scatter(cloudGeo(ctx.seed + 3, low ? 4 : 8), cm, cl);
      const far = (seed: number) => new Shape().add(sheet(8, 60, (u, v, o) => { const s = (v - 0.5) * 2600, a = v * 6.2832 * 1.5 + seed, w = (u - 0.5) * 420 * Math.sin(v * Math.PI) ** 0.6 * (0.8 + 0.4 * noise2(v * 20, seed)); o.set(Math.cos(a) * w, Math.sin(a) * w + 90 * Math.sin(v * 7 + seed), s); }), {}, (p) => col('#8fb06a', '#f3e2c4', noise3(p.x * 0.02, p.y * 0.02, p.z * 0.02) * 1.4 - 0.2)).build();
      const mid = tr.at(850), m2 = tr.at(2450); sp.mesh(far(1), rm, { p: mid.p.clone().addScaledVector(mid.up, 1300).setY(120), r: [0, 0.5, 0] }); sp.mesh(far(4), rm, { p: m2.p.clone().addScaledVector(tr.at(F1).right, -hand * 1500).setY(SEA + 260), r: [0.1, -0.5, 0] });
      const causeway = new Shape(); if (ends.exit !== 'sky') { for (let s = L - 112; s < L; s += 8) { const f = tr.at(s); causeway.box(5, 1, 7.4, { p: tr.off(s, 0, -1.2), q: f.quat }, '#d9c3a4').box(3, 9, 2, { p: tr.off(s, 0, -6), q: f.quat }, '#b99a7c'); } sp.mesh(causeway.build(), rm); }
    }
    const gull = new Shape().add(sheet(8, 2, (u, v, o) => { const x = (u - 0.5) * 2; o.set(x * 1.9, 0, (v - 0.5) * (0.7 - Math.abs(x) * 0.45) + Math.abs(x) * 0.3); }), {}, (p) => col('#ffffff', '#48506a', smooth(1.3, 1.8, Math.abs(p.x)))).cone(0.18, 1.5, { r: [-1.57, 0, 0], p: [0, 0, -0.2] }, '#fffaf0', 6).build();
    for (const k of [-1, 1]) flock(sp, { geo: gull, count: low ? 7 : 11, spread: [16, 8, 40], flap: 0.5, beat: 4, seed: ctx.seed + k, wander: 0.6, s: [560, L - 170], at: (t, p, l) => { const s = Math.min(L, t.s + 6), f = tr.at(s); p.copy(tr.off(s, k * (36 + 10 * Math.sin(t.time * 0.2 + k)), 15 + 4 * Math.sin(t.time * 0.33 + k * 2))); l.copy(p).add(f.fwd); } });
    motes(sp, { count: 260, size: 0.07, color: '#ffd9df', color2: '#fff6dc', box: 60, drift: [0.8, -0.9, 0.5], opacity: (u) => 0.85 * bump(0.05, 0.12, 0.5, 0.6, u) });
    motes(sp, { count: 220, size: 0.06, color: '#ffc070', color2: '#7fe8e0', box: 60, add: true, wobble: 2, drift: [0.2, 0.3, 0.2], opacity: (u) => bump(0.55, 0.64, 0.76, 0.82, u) });

    // An easy country waltz; the harmony tips with the ground, turns to glass and voices on the ceiling, and comes home.
    Score.for(sp, { root: 55, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 3, 1, 4, 2, 5, 3, 4], tempo: 104, beats: 3, tune: [[4, 2], [5, 1], [7, 2], [6, 1], [4, 3], [2, 2], [3, 1], [5, 2], [4, 1], [1, 3], [null, 3]],
      keys: [{ u: 0, wind: 0.3, pad: 0.4, bright: 0.4 }, { u: 0.07, pluck: 0.8, pad: 0.4, lead: 0.5, bright: 0.7 }, { u: 0.15, pluck: 0.5, bass: 0.8, choir: 0.4, wind: 0.6, bright: 0.6 }, { u: 0.25, pluck: 0.9, lead: 0.9, bass: 0.6, drum: 0.4, pad: 0.4, bright: 0.9 }, { u: 0.35, pluck: 0.8, lead: 0.7, bass: 0.6, drum: 0.4, water: 0.3, bright: 0.9 }, { u: FALL / L, water: 1, rumble: 0.6, hiss: 0.8, choir: 0.8, bass: 0.6, bright: 1 }, { u: 0.45, pluck: 0.7, lead: 0.6, water: 0.2, bright: 0.8 }, { u: 0.56, choir: 0.7, bass: 0.8, wind: 0.6, bright: 0.4 }, { u: 0.65, bell: 0.9, choir: 0.8, pad: 0.8, water: 0.3, bright: 0.6 }, { u: 0.78, bell: 0.6, choir: 0.9, bass: 0.8, wind: 0.8, bright: 0.7 }, { u: 0.9, lead: 1, pluck: 0.8, pad: 0.8, choir: 0.4, water: 0.4, bright: 1 }, { u: 1, pad: 0.4, wind: 0.4, bright: 0.3 }] });
    return sp;
  },
};
export default def;
