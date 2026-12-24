// The Long Ladder: somebody moored the moon. The train climbs its anchor chain from the rain to the dark.
import { BackSide, IcosahedronGeometry, CatmullRomCurve3, Color, CustomBlending, InstancedMesh, Mesh, Quaternion, Matrix4, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { bump, cloudGeo, cloudMat, col, fbm, lerp, motes, noise3, PassageDef, Pose, Puff, puffs, rng, Score, seam, sheet, Shape, smooth, Space, Track, tube, warp } from '../kit';

/** Lays the track from keys of [metres, turn per metre, climb in degrees, lean in degrees]: true circles, which go() cannot give. */
function steer(keys: [number, number, number, number][]): Track {
  const t = new Track(), P = [new Vector3()], U = [new Vector3(0, 1, 0)], L = keys[keys.length - 1][0], N = Math.round(L / 4), ds = L / N, R = Math.PI / 180;
  let h = 0, i = 0;
  for (let n = 1; n <= N; n++) {
    const s = (n - 0.5) * ds; while (i < keys.length - 2 && s > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], k = smooth(a[0], b[0], s), pi = lerp(a[2], b[2], k) * R, bk = lerp(a[3], b[3], k) * R; h += lerp(a[1], b[1], k) * ds;
    const f = new Vector3(-Math.sin(h) * Math.cos(pi), Math.sin(pi), -Math.cos(h) * Math.cos(pi));
    P.push(P[n - 1].clone().addScaledVector(f, ds)); const r = new Vector3().crossVectors(f, new Vector3(0, 1, 0)).normalize(); U.push(new Vector3().crossVectors(r, f).applyAxisAngle(f, -bk));
  }
  t.points = P; t.ups = U; t.length = L; return t;
}

const A = 62, B = 56, T = 20, PITCH = 2 * (A + B) - 2 * T, RAD = 150, WIDE = 716, MOON = 250, CAVE = 150, CROSS = 1960, SWING = 2640;

const PLANET = /* glsl */ `
uniform float uH, uShow, uGold, uAur; uniform vec3 uEye2, uStorm;
float zoomNoise(vec3 p, float foot) {
  float lod = log2(1.1 / uH), b = floor(lod), fr = lod - b, f = exp2(b), s = 0.0, a = 1.0 / pow(0.56, fr) ;
  for (int i = 0; i < OCT; i++) { float w = smoothstep(1.3, 0.4, foot * f) * (i == 0 ? 1.0 - fr : 1.0); if (i > 0 && w <= 0.0) break; s += a * w * (kn(p * f + float(i) * 7.7) - 0.5); a *= 0.56; f *= 2.0; }
  return s;
}`;
const PLANET_MAIN = /* glsl */ `
  vec3 d = normalize(vKRay), o = vec3(0.0, 1.0 + uH, 0.0); float b = -dot(o, d), q = (1.0 + uH) * (1.0 + uH) - b * b, H = 0.006 + 0.016 * smoothstep(0.0, 0.3, uH);
  float toSun = max(dot(d, kSunDir), 0.0);
  vec3 dawn = vec3(1.0, 0.42, 0.16), air = vec3(0.16, 0.46, 1.0);
  if (b > 0.0 && q < 1.0) {
    float t = b - sqrt(1.0 - q); vec3 p = o + d * t, n = p; float mu = max(dot(n, -d), 0.0), foot = t * 0.0022 / max(mu, 0.12);
    vec3 e = p + vec3(uEye2.x, 0.0, uEye2.z);
    // a hurricane, wound up around its eye
    vec3 c = p - uStorm; c.y = 0.0; float r = length(c.xz) / (uH * 0.9 + 0.012), arm = 0.0, eye = 1.0;
    float an = 4.6 * exp(-r * 1.3); vec2 z = mat2(cos(an), -sin(an), sin(an), cos(an)) * c.xz; e.xz += z - c.xz; arm = smoothstep(3.0, 0.4, r); eye = smoothstep(0.06, 0.16, r);
    float k = zoomNoise(e, foot), k2 = zoomNoise(e + vec3(kSunDir.x, 0.0, kSunDir.z) * uH * 0.045, foot);
    float cl = smoothstep(-0.12, 0.42, k + arm * 0.5) * eye, sh = clamp(0.5 + (k - k2) * 2.6, 0.0, 1.0);
    float day = dot(n, kSunDir), L = smoothstep(-0.16, 0.3, day), tw = exp(-(day - 0.02) * (day - 0.02) * 42.0);
    vec3 sun = mix(vec3(1.0, 0.95, 0.88), dawn * 1.25, tw) * (L + tw * 0.42);
    vec3 sea = vec3(0.012, 0.05, 0.12) + pow(max(dot(reflect(d, n), kSunDir), 0.0), 24.0) * sun * 0.35;
    vec3 g = mix(sea * (0.25 + L), (vec3(0.2, 0.25, 0.44) * 0.7 + sun * 1.15) * (0.35 + 0.85 * sh), cl);
    float fl = 0.0; { vec2 lc = e.xz * 1.3 / uH, li = floor(lc), lf = fract(lc) - 0.5; float T = kTime * 0.8 + kh(vec3(li, 4.0)) * 9.0; fl = step(0.86, kh(vec3(floor(T), li))) * exp(-fract(T) * 6.0) * exp(-dot(lf, lf) * 26.0) * cl * (1.0 - L) * smoothstep(0.02, 0.03, uH); }
    g += vec3(0.7, 0.75, 1.0) * fl * smoothstep(0.0, 0.3, k) * 1.3;
    float hz = 1.0 - exp(-0.09 * uShow / max(mu, 0.004) * (1.0 - 0.6 * smoothstep(0.0, 0.3, uH)));
    vec3 hc = mix(air * 0.8, dawn, tw * 0.8 + 0.2 * pow(toSun, 4.0)) * (0.10 + L * 0.8 + tw * 0.7) + vec3(0.34, 0.10, 0.0) * tw * (1.0 - tw) * 2.0 * (1.0 - smoothstep(0.004, 0.03, uH));
    g = mix(g, hc, hz); col = vec4(mix(g, kSky(d), exp(-uH * 60.0) * pow(1.0 - mu, mix(0.7, 3.0, smoothstep(0.0022, 0.008, uH))) * 0.9), uShow);
  } else {
    float a = b > 0.0 ? sqrt(q) - 1.0 : uH; vec3 n = b > 0.0 ? normalize(o + d * b) : vec3(0.0, 1.0, 0.0);
    float day = dot(n, kSunDir), L = smoothstep(-0.3, 0.25, day), x = a / H, g = exp(-x) * (b > 0.0 ? 1.0 : 0.6);
    vec3 cc = mix(mix(dawn * 1.5, vec3(1.0, 0.8, 0.6), 0.25), air * 1.3, smoothstep(0.1, 1.1, x + L * 0.7 - pow(toSun, 6.0) * 0.8)); cc = mix(cc, vec3(0.1, 0.12, 0.6), smoothstep(1.4, 3.6, x));
    cc *= 0.10 + L * 1.1 + pow(toSun, 5.0) * 2.4 * smoothstep(-0.35, 0.0, day);
    float band = exp(-x * x * 0.35) * pow(toSun, 9.0) * 0.9, star = (pow(toSun, 1500.0) * 1.3 + pow(toSun, 60.0) * 0.5 + band) * uGold;
    // northern lights, seen from beside instead of below
    float az = atan(d.z, d.x), cu = kn(vec3(az * 5.0, kTime * 0.05, 3.0)), ry = 0.35 + 0.65 * kn(vec3(az * 90.0 + cu * 14.0, x * 0.3, kTime * 0.5));
    float au = smoothstep(1.0, 1.7, x) * exp(-max(x - 1.6, 0.0) * 0.75) * smoothstep(0.3, 0.72, cu) * ry * (1.0 - smoothstep(-0.2, 0.05, day)) * smoothstep(0.22, -0.06, d.y) * uAur;
    col = vec4(cc * g + mix(vec3(1.0, 0.36, 0.1), vec3(1.0, 0.8, 0.55), smoothstep(0.4, 1.4, star)) * star * 1.3 + mix(vec3(0.02, 1.0, 0.42), vec3(0.6, 0.08, 1.0), smoothstep(1.8, 4.2, x)) * au * 1.5, 1.0); float al = clamp(max(max(g * 1.15 * smoothstep(0.002, 0.018, uH), star), au), 0.0, 1.0); col.rgb /= max(al, 0.02); col.a = al * uShow;
  }`;

const def: PassageDef = {
  id: 'long-ladder', title: 'The Long Ladder', from: ['land', 'sky', 'sea'], to: ['space'], seconds: 70,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 31), hand = r.sign(), low = ctx.quality === 'low', K = hand / RAD, W = hand / WIDE;
    const tr = steer([[0, 0, 0, 0], [90, 0, 0, 0], [260, K, 19, 7 * hand], [1880, K, 21, 7 * hand], [2040, -W, 17, -3 * hand], [3560, -W, 16, -5 * hand], [3760, 0, 16, 0], [3900, 0, 16, 0], [4060, 0, 0, 0], [4980, 0, 0, 0]]);
    const L = tr.length, cross = tr.at(CROSS), S_M = 4310, moon = tr.at(S_M), dir = moon.fwd.clone();
    const ctr = (s: number, k: number) => { const f = tr.at(s); return f.p.addScaledVector(new Vector3(-f.fwd.z, 0, f.fwd.x).normalize(), k * RAD).setY(0); };
    const C1 = ctr(1100, -hand), side = new Vector3(-dir.z, 0, dir.x);
    const v = (c: Vector3, y: number) => c.clone().setY(y), yc = cross.p.y + 2;
    const hitch = moon.p.clone().addScaledVector(dir, -MOON * 0.72).addScaledVector(side, hand * MOON * 0.5).add(new Vector3(0, -MOON * 0.42, 0));
    // Two views of one chain. The first is climbed; then a cloud closes, and when it opens the train is far out and sees all of it.
    const lean = cross.p.clone().sub(C1).setY(0).normalize(), out = tr.at(SWING), foot = tr.offFlat(SWING, hand * 830, -430).addScaledVector(new Vector3(out.fwd.x, 0, out.fwd.z), -40);
    const axis = new CatmullRomCurve3([v(C1, -420), v(C1, -100), v(C1, yc - 330), cross.p.clone().setY(yc), v(cross.p, yc + 330).addScaledVector(lean, 60), v(cross.p, yc + 700).addScaledVector(lean, 60)], false, 'centripetal');
    const far = new CatmullRomCurve3([foot.clone().add(new Vector3(0, -60, 0)), foot.clone().add(new Vector3(0, 90, 0)), foot.clone().lerp(hitch, 0.4).add(new Vector3(0, 40, 0)), foot.clone().lerp(hitch, 0.75).add(new Vector3(0, -30, 0)), hitch.clone().addScaledVector(dir, 40).add(new Vector3(0, 30, 0))], false, 'centripetal');
    axis.arcLengthDivisions = far.arcLengthDivisions = 600;
    // The sun comes up on the outside of the last turn and rides beside the window to the moon.
    const late = tr.at(3600), sunTo = late.fwd.clone().multiplyScalar(0.45).addScaledVector(new Vector3(-late.fwd.z, 0, late.fwd.x), -hand * 0.9).setY(0).normalize();
    const sun = (e: number): [number, number, number] => { const a = e * Math.PI / 180; return [sunTo.x * Math.cos(a), Math.sin(a), sunTo.z * Math.cos(a)]; };
    const back: [number, number, number] = [-dir.x, 0.02, -dir.z], in0 = (S_M - MOON + 14) / L, out0 = (S_M + MOON - 10) / L;
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.075, top: '#a9b0ba', horizon: '#ecd8bd', bottom: '#b9aea4', fog: 0.0062, sun: sun(4), hemi: 1.4, hemiSky: '#e4dfd8', hemiGround: '#a98f78', sunLight: 1.2, sunColor: '#ffc07a' },
        { u: 0.14, top: '#4d7488', horizon: '#ffcf86', bottom: '#a58a78', glow: '#ff9a3c', glowSize: 5, glowAmount: 0.55, fog: 0.0013, mist: 0.004, mistY: 130, mistFall: 50, clouds: 0.4, stars: 0, disc: 0, sun: sun(3), sunLight: 2.5, sunColor: '#ffb568', hemi: 1.05, hemiSky: '#a8c0cc', hemiGround: '#96705a' },
        { u: 0.3, top: '#274e6c', horizon: '#f6a65c', bottom: '#7a6260', fog: 0.0006, mist: 0.0015, clouds: 0.5, stars: 0.1, sunLight: 2.0, hemi: 0.95 },
        { u: 0.385, top: '#1b3a58', horizon: '#e88a48', bottom: '#5a4a52', fog: 0.0009, mist: 0, clouds: 0.3 },
        { u: 0.412, top: '#f0b878', horizon: '#ffcf94', bottom: '#d89a68', fog: 0.034, clouds: 0, stars: 0, glowAmount: 0.3, hemi: 1.4 },
        { u: 0.426, fog: 0.03 },
        { u: 0.45, top: '#0d2038', horizon: '#c46a34', bottom: '#2c2c40', glowAmount: 0.4, fog: 0.00016, stars: 0.6, sun: sun(-1), sunLight: 1.7, sunColor: '#ffa860', hemi: 0.9, hemiSky: '#8aa6c4', hemiGround: '#7a5444' },
        { u: 0.56, top: '#040a18', horizon: '#5a3222', bottom: '#0c1420', glowAmount: 0.15, fog: 0.00003, clouds: 0, stars: 1, sun: sun(-9), sunLight: 1.0, sunColor: '#ff9450', hemi: 0.8, hemiSky: '#7c98c0', hemiGround: '#5a463c' },
        { u: 0.63, top: '#02030a', horizon: '#0a0806', bottom: '#030306', glowAmount: 0, fog: 0, sun: sun(-16), sunLight: 0.4, hemi: 0.75 },
        { u: 0.675, sun: sun(-14.2), sunLight: 1.4, sunColor: '#ff7a3a' },
        { u: 0.715, sun: sun(-12.4), sunLight: 5, sunColor: '#ffb858', disc: 1.2, hemi: 0.5, hemiSky: '#7a84a8', hemiGround: '#6a5a50' },
        { u: in0 - 0.004, top: '#02030a', horizon: '#02030a', bottom: '#02030a', sun: sun(-7), sunLight: 5, sunColor: '#ffd9a8', hemi: 0.4 },
        { u: in0 + 0.012, sun: [side.x * hand * -0.6, 0.55, side.z * hand * -0.6] as [number, number, number], sunLight: 1.7, sunColor: '#ffb070', disc: 0, hemi: 0.6, hemiSky: '#a87a58', hemiGround: '#6a3c34', stars: 1 },
        { u: out0 - 0.012, sunLight: 0.6, hemi: 0.8 },
        { u: out0, sunLight: 1, hemi: 0.35, hemiSky: '#8ea0d0', hemiGround: '#30344a' },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ].map((k) => (k.u > 0.95 ? { ...k, sun: back } : k)),
      speed: [[0, 48], [0.1, 62], [0.3, 78], [0.45, 86], [0.72, 88], [0.8, 70], [0.832, 30], [0.84, 27], [0.888, 27], [0.91, 56], [1, 64]],
      rails: [[0, 'rails'], [0.03, 'light'], [in0, 'rails'], [out0, 'light']],
      gate: { kind: 'ring', radius: 9, color: '#ffcf8a' },
      weather: [{ u: 0, rain: 0.2, spray: 0.3 }, { u: 0.09, rain: 0.5, spray: 0.3 }, { u: 0.15 }, { u: 0.4, frost: 0.1 }, { u: 0.55, frost: 0.55 }, { u: 0.74, frost: 0.35 }, { u: 0.8 }, { u: 1 }],
    });
    const sky = sp.sky;

    // The planet, drawn behind everything: the climb is told here, from a floor of cloud to a curved, glowing edge.
    const U = { uH: { value: 0.003 }, uShow: { value: 0 }, uGold: { value: 0 }, uAur: { value: 0 }, uEye2: { value: new Vector3() }, uStorm: { value: new Vector3() } };
    {
      const m = sky.shader({ side: BackSide, depthTest: false, depthWrite: false, blending: CustomBlending, fog: 'none', uniforms: U, head: PLANET.replace('OCT', low ? '5' : '8'), vertex: '', fragment: PLANET_MAIN });
      m.vertexShader = 'varying vec3 vW, vKRay; void main(){ vKRay = position; vW = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); }';
      const o = new Mesh(new SphereGeometry(1, 32, 20), m); o.frustumCulled = false; o.renderOrder = -999; sp.add(o);
      const st = sunTo.clone().applyAxisAngle(new Vector3(0, 1, 0), 0.75 * hand);
      sp.onTick((_, t) => {
        const u = t.u, h = 0.0022 * Math.exp(2.7 * smooth(0.12, 0.7, u) + 0.3 * smooth(0.66, 0.82, u)); U.uH.value = h;
        U.uShow.value = smooth(0.13, 0.22, u) * (1 - bump(0.392, 0.41, 0.426, 0.446, u)) * (u < in0 + 0.03 ? 1 : 0); U.uGold.value = bump(0.65, 0.715, 0.95, 0.99, u); U.uAur.value = bump(0.5, 0.57, 0.66, 0.73, u);
        U.uEye2.value.set(t.pos.x * 3e-6 + u * 0.01, 0, t.pos.z * 3e-6); U.uStorm.value.set(st.x * (h * 1.9 + 0.01), 1, st.z * (h * 1.9 + 0.01)); o.visible = U.uShow.value > 0;
      });
    }

    // The chain. Iron with moss and rain below, then frost, then bare gold where the sun has never been stopped.
    const mid = axis.getLength(), pts: Vector3[] = [];
    for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new Vector3(Math.cos(a) * B, Math.sin(a) * B + Math.sign(Math.sin(a)) * A * smooth(0, 0.2, Math.abs(Math.sin(a))), 0)); }
    pts.push(pts[0].clone());
    const linkGeo = await (async () => {
      const s = new Shape(); s.add(tube(pts, (t, a) => T * (1 + 0.05 * Math.cos(a * 4) + 0.03 * fbm(t * 30, a, 2, 2)), { seg: low ? 64 : 96, ring: low ? 10 : 16 }), {}, '#8b8f99');
      await ctx.breathe();
      // forged bands, rivets and a real ladder up each side: rungs a person could climb
      for (const x of [-B, B]) { for (const y of [-52, 0, 52]) { s.cyl(T + 2.6, T + 2.6, 3.4, { p: [x, y, 0] }, '#6e6a70', 22); for (let k = 0; k < 10; k++) { const a = k * 0.628; s.box(2, 1.6, 2, { p: [x + Math.cos(a) * (T + 2.6), y, Math.sin(a) * (T + 2.6)], r: [0, -a, 0] }, '#b9a684'); } }
        for (const z of [-1, 1]) { const X = x + Math.sign(x) * 3; for (const w of [-2.2, 2.2]) s.box(0.5, 124, 0.5, { p: [X + w, 0, z * (T + 3.4)] }, '#c79a5a'); for (let y = -60; y <= 60; y += 4) s.box(4.4, 0.45, 0.45, { p: [X, y, z * (T + 3.4)] }, '#e0b56c'); } }
      return s.build();
    })();
    await ctx.breathe();
    const metal = sky.matte({}, { rim: 0.5, grain: 0.75, grainSize: 5, grainY: 0.5, uniforms: { uY0: { value: tr.at(900).p.y }, uY1: { value: tr.at(3000).p.y }, uGold: U.uGold },
      head: 'uniform float uY0, uY1, uGold;', fragment: `{
        vec3 N = inverseTransformDirection(normalize(normal), viewMatrix); float n = kfbm(vKW * 0.03), n2 = kn(vKW * vec3(0.25, 0.04, 0.25));
        float hi = smoothstep(uY0, uY1, vKW.y + (n - 0.5) * 320.0); float lum = dot(gl_FragColor.rgb, vec3(0.33));
        vec3 rust = gl_FragColor.rgb * mix(vec3(1.0, 0.62, 0.42), vec3(0.62, 0.8, 0.86), smoothstep(0.38, 0.6, n)) * (0.75 + 0.6 * n2);
        rust = mix(rust, lum * vec3(0.55, 0.95, 0.35), smoothstep(0.15, 0.7, N.y + (n - 0.45) * 1.6) * 0.85 * (1.0 - hi));
        vec3 gold = lum * vec3(1.5, 1.05, 0.55); vec3 R = reflect(normalize(vKRay), N); gold += vec3(1.0, 0.62, 0.28) * kSunColor * pow(max(dot(R, kSunDir), 0.0), 9.0) * 0.9 * uGold + kSky(R) * 0.35;
        gl_FragColor.rgb = mix(rust, gold, hi);
        float fr = smoothstep(0.52, 0.66, kfbm(vKW * vec3(0.09, 0.05, 0.09)) + N.y * 0.16) * smoothstep(uY0 - 50.0, uY0 + 350.0, vKW.y) * smoothstep(uY1 + 500.0, uY1, vKW.y); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.62, 0.74, 0.95) * (0.3 + lum * 1.8), fr * 0.8); }` });
    await ctx.breathe();
    type Link = Pose & { q: Quaternion; p: Vector3; y: number }; const links: Link[] = [], afar: Link[] = [];
    { const lay = (ax: CatmullRomCurve3, best: number, z0: Vector3, to: Link[]) => { const len = ax.getLength(), i0 = -Math.floor((best * len) / PITCH), i1 = Math.floor(((1 - best) * len) / PITCH);
        for (let i = i0; i <= i1; i++) {
          const t = best + (i * PITCH) / len, p = ax.getPointAt(t); if (p.distanceTo(moon.p) < MOON * 0.92) continue;
          const y = ax.getTangentAt(t), z = z0.clone().addScaledVector(y, -z0.dot(y)).normalize(), x = new Vector3().crossVectors(y, z);
          const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)); if (i & 1) q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)); to.push({ p, q, y: i });
        } };
      let best = 0, bd = 1e9; for (let i = 0; i <= 800; i++) { const d = axis.getPointAt(i / 800).distanceTo(v(cross.p, yc)); if (d < bd) { bd = d; best = i / 800; } }
      lay(axis, best, new Vector3(cross.fwd.x, 0, cross.fwd.z).normalize(), links); lay(far, 0, new Vector3(out.right.x, 0, out.right.z).normalize(), afar); }
    const HID = 0.419;
    for (const m of sp.scatter(linkGeo, metal, links)) sp.onTick((_, t) => { m.visible = t.u < HID; });
    for (const m of sp.scatter(linkGeo, metal, afar)) sp.onTick((_, t) => { m.visible = t.u >= HID && t.u < 0.955; });
    await ctx.breathe();

    // People live in the lower links: terraced houses in the curve of the iron, lanterns, and washing hung across the gap.
    const lamps: Puff[] = [], town = new Shape(), plain = sky.matte({}, { rim: 0.2, grain: 0.3, grainSize: 2, glowVertex: 0 }), glow = sky.matte({}, { rim: 0, glowVertex: 1.6 }), win = new Shape();
    const local = (l: { p: Vector3; q: Quaternion }, x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(l.q).add(l.p);
    links.forEach((l) => {
      const h = l.p.y; if (h < 40 || h > yc + 240) return; const n = h < yc - 100 ? 17 : 6;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.5, x = Math.cos(a) * (B - T + 1), y = Math.sin(a) * (B - T + 1) - A + 1, w = r.range(5, 8), H = r.range(6, 13), z = r.range(-7, 7); if (Math.abs(x) < 13 && (l.y & 1) === 0 && Math.abs(l.y) < 1) continue;
        // The next link's bar rests in the very bottom, so the houses climb the two sides.
        if (Math.abs(x) < 22) continue; const c = r.pick(['#c9614a', '#e2a35a', '#4f8a8c', '#d8c7a2', '#8a5a86', '#3f6a9a']);
        const up = new Vector3(0, 1, 0), q = l.q, p = local(l, x, y + H / 2 - 1, z); if (new Vector3(0, 1, 0).applyQuaternion(q).y < 0.75) continue; void up;
        town.box(w, H, w, { p, q }, c).add(sheet(1, 2, (u, t, o) => o.set((u - 0.5) * (w + 1.6), 3.6 - Math.abs(t - 0.5) * 7.2, (t - 0.5) * (w + 2))), { p: local(l, x, y + H - 1, z), q }, '#5a3a44');
        for (let f = 0; f < H - 3; f += 3) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (r() < 0.62) win.box(dx ? 0.3 : 1.3, 1.6, dz ? 0.3 : 1.3, { p: local(l, x + dx * (w / 2 + 0.05) + dz * r.range(-1.6, 1.6), y + f + 1.6, z + dz * (w / 2 + 0.05) + dx * r.range(-1.6, 1.6)), q }, '#ffb558');
        if (i % 2 === 0) lamps.push({ p: local(l, x * 0.86, y + H * 0.5, z + (r() < 0.5 ? -1 : 1) * (w / 2 + 2)), size: 6, a: 0.4, color: '#ff8a34' });
      }
      // a sagging line of lanterns from side to side
      for (let k = 0; k < 2; k++) { const y0 = -18 + k * 38, z = r.range(-8, 8); let last: Vector3 | null = null; for (let i = 0; i <= 12; i++) { const t = i / 12, p = local(l, lerp(-36, 36, t), y0 - 16 * 4 * t * (1 - t), z); if (Math.abs(l.y) < 1) break; if (last) town.beam(last, p, 0.25, '#3a2c30'); if (i % 2) { win.ball(0.9, { p: p.clone().add(new Vector3(0, -1, 0)) }, r.pick(['#ffb04a', '#ff7a5a', '#ffd98a']), 1); lamps.push({ p, size: 2.8, a: 0.4, color: '#ff8a34' }); } last = p; } }
    });
    await ctx.breathe();
    // Second-ride secret: in the link the train threads, a painter hangs in a cradle, halfway through gilding the moon's chain.
    { const l = links.find((x) => x.y === 0)!, p = local(l, hand * 33, 16, 14); town.box(3, 0.4, 7, { p }, '#8a5f3c'); for (const z of [-3, 3]) town.beam(p.clone().add(new Vector3(0, 0, z)), p.clone().add(new Vector3(0, 60, z)), 0.18, '#3a2c30');
      town.cyl(0.4, 0.8, 2.2, { p: p.clone().add(new Vector3(0, 1.3, 0)) }, '#d8483a').ball(0.5, { p: p.clone().add(new Vector3(0, 2.8, 0)) }, '#e8b890', 1).cyl(0.8, 0.8, 0.3, { p: p.clone().add(new Vector3(0, 3.2, 0)) }, '#e2c07a').cyl(0.6, 0.5, 1, { p: p.clone().add(new Vector3(0, 0.7, 2)) }, '#ffd070'); lamps.push({ p: p.clone().add(new Vector3(0, 2, -2.4)), size: 5, a: 1, color: '#ffc36b' }); }
    await ctx.breathe();
    sp.mesh(town.build(), plain, {}, [200, 1960], 90); sp.mesh(win.build(), glow, {}, [200, 1960], 90);
    // lamps must die in the mist, not whiten it
    { const m = puffs(sp, lamps, { add: true, near: 0.1, drift: 0, s: [200, 1960], reach: 90 }).material as ShaderMaterial; m.fragmentShader = m.fragmentShader.replace('vec4(col, a)', 'vec4(col, a * (1.0 - kFogAmount(vKRay, cameraPosition.y)))'); }
    await ctx.breathe();

    // Two cloud decks with their tops in the dawn. The train comes up through both.
    const cm = cloudMat(sp, { lit: '#ffe0ae', shade: '#80706e', glow: 0.8 });
    const decks: Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const list: Pose[] = [], n = low ? 14 : 21;
      for (let i = 0; i < n; i++) { const deck = i % 3 ? 0 : 1, a = r() * 6.28, d = (deck ? 260 : 210) + Math.sqrt(r()) * 1900, z = r.range(50, 110) * (1 + d / 1500), p = new Vector3(C1.x + Math.cos(a) * d, (deck ? 520 : 165) + r.range(-30, 20), C1.z + Math.sin(a) * d); if (tr.dist(p) < z * 1.7 + 10) continue; list.push({ p, s: [z * 1.5, z * (deck ? 0.45 : 0.75), z * 1.2], r: [0, r() * 6, 0] }); }
      decks.push(...sp.scatter(cloudGeo(ctx.seed + k, low ? 5 : 7, 0.3), cm, list));
      await ctx.breathe();
    }
    // Past the second deck the world falls away faster than the train climbs: the clouds sink into the painted planet.
    sp.onTick((_, t) => { const k = smooth(0.36, 0.5, t.u), w = 1 + k * 2.2; for (const d of decks) { d.visible = k < 0.96; d.scale.set(w, 1 - k * 0.8, w); d.position.set(-C1.x * (w - 1), -k * k * 5200, -C1.z * (w - 1)); d.updateMatrixWorld(); } });
    const veil: Puff[] = [];
    for (let s = 60; s < 760; s += 26) veil.push({ p: tr.off(s, r.sign() * r.range(20, 60), r.range(-18, 16)), size: r.range(18, 34), a: 0.32 });
    for (let s = 1980; s < 2160; s += 16) veil.push({ p: tr.off(s, r.sign() * r.range(26, 70), r.range(-26, 6)), size: r.range(20, 40), a: 0.3 });
    puffs(sp, veil, { s: [0, 2160], reach: 300, color: '#fff0dc', shade: '#a89a90' });

    // Outside the spiral hangs everything else the moon needs: a harbour for its slack, a town on the spare line, a herd, a storm.
    {
      const nearT = sky.matte({}, { rim: 0.3, grain: 0.35, grainSize: 2.5 }), Y = new Vector3(0, 1, 0), solid = new Shape(), lit = new Shape(), lp: Puff[] = [];
      // x runs along the line, z comes back towards the windows
      const spot = (s: number, d: number, y: number) => { const f = tr.at(s), x = new Vector3(f.fwd.x, 0, f.fwd.z).normalize(), z = new Vector3(-f.fwd.z, 0, f.fwd.x).normalize().multiplyScalar(-hand), p = tr.offFlat(s, hand * d, y); return new Matrix4().makeBasis(hand > 0 ? x.negate() : x, Y, z).setPosition(p); };
      const X = (m: Matrix4, x: number, y: number, z: number) => new Vector3(x, y, z).applyMatrix4(m), put = (g: Shape, m: Matrix4, into = solid) => into.add(g.build(), m);
      // harbour cranes standing in the rain cloud, swinging spare links
      for (const [s, d, h] of [[165, 26, 0], [290, 44, 6], [430, 34, 4]] as number[][]) {
        const g = new Shape(), k = r.range(0.9, 1.15), H = 30 * k + h; for (const x of [-4, 4]) for (const z of [-4, 4]) g.beam(new Vector3(x * 1.7, -60, z * 1.7), new Vector3(x * 0.5, H, z * 0.5), 1, '#7a3f2a'); for (let y = -50; y < H - 4; y += 9) { const q = lerp(6.8, 2, (y + 60) / (H + 60)), q2 = lerp(6.8, 2, (y + 69) / (H + 60)); for (const z of [-1, 1]) g.beam(new Vector3(-q, y, z * q), new Vector3(q2, y + 9, z * q2), 0.45, '#a65a36').beam(new Vector3(z * q, y, q), new Vector3(z * q2, y + 9, -q2), 0.45, '#a65a36'); }
        g.beam(new Vector3(-16, H, 0), new Vector3(34, H + 11, 0), 1.6, '#c9763f').beam(new Vector3(0, H + 14, 0), new Vector3(34, H + 11, 0), 0.3, '#3a2c28').beam(new Vector3(0, H, 0), new Vector3(0, H + 14, 0), 1, '#7a3f2a').box(7, 6, 6, { p: [-14, H - 2, 0] }, '#4a3a36').box(5, 4.4, 5, { p: [0, H + 3, 0] }, '#d8a24a').beam(new Vector3(33, H + 11, 0), new Vector3(33, H - 12, 0), 0.25, '#3a2c28').torus(5, 1.6, { p: [33, H - 19, 0], s: [0.75, 1.2, 1] }, '#c98a4a', 24).torus(5, 1.6, { p: [33, H - 29, 0], r: [0, 1.57, 0], s: [0.75, 1.2, 1] }, '#c98a4a', 24);
        const m = spot(s, d, -4); put(g, m); lit.add(new Shape().box(5.3, 1.8, 2.6, { p: [0, H + 3.2, 0] }, '#ffb558').box(2.6, 1.8, 5.3, { p: [0, H + 3.2, 0] }, '#ffb558').ball(0.9, { p: [34, H + 12.4, 0] }, '#ff6a3a', 1).build(), m); lp.push({ p: X(m, 34, H + 12.4, 0), size: 8, a: 0.6, color: '#ff7a3a' }, { p: X(m, 0, H + 3, 4), size: 8, a: 0.45, color: '#ffa040' });
      }
      await ctx.breathe();
      // the spare line, braided, with a town wound round it and little cars on a haul rope
      const T0 = 790, line = spot(T0, 98, 0);
      for (let i = 0; i < 3; i++) { const pts: Vector3[] = []; for (let k = 0; k <= 60; k++) { const y = -240 + k * 13, a = k * 0.42 + i * 2.094; pts.push(X(line, Math.cos(a) * 4.4, y, Math.sin(a) * 4.4)); } solid.tube(pts, () => 4.3, { seg: low ? 90 : 150, ring: 7, color: (p) => (Math.floor((p.y + p.x + p.z) * 0.45) & 1 ? '#c08a4c' : '#98622f') }); }
      await ctx.breathe();
      const ROOF = ['#b5492e', '#d8873a', '#8f3a2c', '#e0b04e', '#4f8a86'], WALL = ['#f0dcb4', '#e2b878', '#d89a64', '#c9d0be'];
      for (const [y0, n0, sc] of [[-30, 5, 1], [372, 4, 0.95]] as number[][]) for (let t = 0; t < n0; t++) {
        const g = new Shape(), w = new Shape(), R1 = (30 - t * 3.6) * sc, y = y0 + t * 21, m = line; g.lathe([[7, -7], [R1 * 0.7, -2], [R1, -0.6], [R1, 0.4], [7, 0.4]], { p: [0, y, 0] }, '#8a5634', 28);
        const n = Math.floor(R1 * 0.52); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + t, c = Math.cos(a), z = Math.sin(a), W1 = r.range(5, 7.5), H = r.range(6, 13), q = R1 * 0.72, yw: [number, number, number] = [0, -a, 0]; g.box(W1 * 0.9, H, W1, { p: [c * q, y + H / 2, z * q], r: yw }, r.pick(WALL)).cone(W1 * 0.86, r.range(4, 8), { p: [c * q, y + H + 2.6, z * q], r: [0, -a + 0.785, 0] }, r.pick(ROOF), 4); for (let f = 2.4; f < H - 1; f += 3.1) for (const e of [-1.4, 1.4]) if (r() < 0.75) w.box(0.3, 1.7, 1.2, { p: [c * (q + W1 * 0.46) - z * e, y + f, z * (q + W1 * 0.46) + c * e], r: yw }, '#ffb558'); if (i % 3 === 0) lp.push({ p: X(m, c * (R1 + 2), y + 4, z * (R1 + 2)), size: 6, a: 0.5, color: '#ff9a3a' }); }
        for (let i = 0; i < 28; i++) { const a = i * 0.2244; g.box(0.25, 1.8, 0.25, { p: [Math.cos(a) * R1, y + 1.2, Math.sin(a) * R1] }, '#e8c07a'); } g.torus(R1, 0.2, { p: [0, y + 2.1, 0], r: [1.571, 0, 0] }, '#e8c07a', 28); put(g, m); put(w, m, lit); await ctx.breathe();
      }
      // haul rope, pylons hung from the clouds, and cars
      const haul = (s: number) => tr.offFlat(s, hand * (44 + 8 * Math.sin(s * 0.011)), 9 + 5 * Math.cos(s * 0.0167)), hp: Vector3[] = []; for (let s = 520; s <= 1130; s += 24) hp.push(haul(s)); solid.tube(hp, () => 0.22, { seg: 120, ring: 4, color: '#4a3228' });
      const car = new Shape().beam(new Vector3(0, 0, 0), new Vector3(0, -3.4, 0), 0.25, '#4a3228').cyl(0.7, 0.7, 0.4, { p: [0, 0, 0], r: [1.571, 0, 0] }, '#e8c07a', 10).box(5.4, 3.2, 3, { p: [0, -5.4, 0] }, '#c4502e').box(5.8, 0.4, 3.4, { p: [0, -3.7, 0] }, '#f0dcb4').box(5.5, 0.4, 3.1, { p: [0, -6.4, 0] }, '#f0c070').box(4.6, 1.3, 3.1, { p: [0, -5, 0] }, () => new Color(3, 1.8, 0.8)).build();
      const cars = new InstancedMesh(car, nearT, 7); cars.frustumCulled = false; sp.add(cars, [500, 1130], 250);
      { const m = new Matrix4(), one = new Vector3(1, 1, 1), q = new Quaternion(), XX = new Vector3(1, 0, 0); sp.onTick((_, t) => { if (!cars.visible) return; for (let i = 0; i < 7; i++) { const s = 524 + ((i * 86 + t.time * 11) % 602), p = haul(s), d = haul(s + 3).sub(p).setY(0).normalize(); q.setFromUnitVectors(XX, d); cars.setMatrixAt(i, m.compose(p, q, one)); } cars.instanceMatrix.needsUpdate = true; }); }
      await ctx.breathe();
      // the herd: clouds that somebody bred for wool, belled, and gone shy at the noise of a train
      const beast = (() => { const g = new Shape(), curls = Array.from({ length: 46 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 46, a = i * 2.39996; return new Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)); }), wooly = (det: number) => warp(new IcosahedronGeometry(1, det), (p) => { let h = 0; for (const c of curls) h = Math.max(h, 0.13 - p.distanceToSquared(c)); p.multiplyScalar(0.68 + 0.95 * Math.sqrt(Math.max(0, h))); p.x *= 1.25; }), fleece = wooly(low ? 7 : 10); g.add(fleece, { s: [0.95, 0.95, 0.9] }, (p, n) => col('#c79a78', '#fff4dc', smooth(-0.6, 0.6, n.y + 0.3 * p.y)));
        const hx = 1.42; g.sphere(0.3, { p: [hx, 0.24, 0.12], s: [1.35, 0.95, 0.85], r: [0, 0, -0.3] }, '#6a4436', 16, 12).add(wooly(5), { p: [hx - 0.2, 0.52, 0.12], s: 0.27 }, '#fff0d4');
        for (const z of [-1, 1]) { const h: Vector3[] = []; for (let i = 0; i <= 12; i++) { const a = i * 0.42, q = 0.26 * (1 - i * 0.045); h.push(new Vector3(hx - 0.12 - Math.sin(a) * q, 0.42 + Math.cos(a) * q - 0.12, 0.12 + z * (0.26 + i * 0.022))); } g.tube(h, (t) => 0.075 * (1 - t * 0.75), { seg: 22, ring: 7, color: (p) => (Math.floor((p.x + p.y) * 16) & 1 ? '#e8b45c' : '#b87a34') }); g.sphere(0.045, { p: [hx + 0.17, 0.32, 0.12 + z * 0.23] }, '#140c0a', 8, 6).sphere(0.12, { p: [hx - 0.1, 0.14, 0.12 + z * 0.32], s: [0.7, 0.35, 1.4] }, '#7a5242', 8, 6); }
        g.sphere(0.13, { p: [hx - 0.12, -0.14, 0.12], s: [1, 1.1, 1] }, () => new Color(1.6, 1, 0.35), 10, 8);
        for (const [x, z] of [[0.7, 0.35], [0.7, -0.35], [-0.65, 0.4], [-0.65, -0.4]]) g.cyl(0.13, 0.05, 0.95, { p: [x, -0.72, z] }, (p) => col('#8a5a44', '#e0b890', smooth(-1.1, -0.4, p.y)), 8); return g.build(); })();
      await ctx.breathe();
      const wool = sky.matte({}, { rim: 0.8, rimColor: '#ffd08a', grain: 0.3, grainSize: 3, vertex: '{ float ph = instanceMatrix[3].x * 0.13; transformed.y += sin(kTime * 1.1 + ph + transformed.x * 1.2) * 0.05; if (transformed.y < -0.35) transformed.x += sin(kTime * 2.2 + ph + sign(transformed.x) * 1.5 + sign(transformed.z)) * (-0.35 - transformed.y) * 0.35; }' });
      const herd: { s: number; d: number; y: number; z: number; w: number }[] = []; for (let i = 0; i < (low ? 9 : 13); i++) herd.push({ s: 1150 + i * (low ? 32 : 22) + r.range(-8, 8), d: i % 3 === 0 ? r.range(32, 42) : r.range(52, 120), y: r.range(-6, 16), z: i % 3 === 0 ? r.range(8, 11) : r.range(10, 21), w: r() });
      const hm = new InstancedMesh(beast, wool, herd.length); hm.frustumCulled = false; sp.add(hm, [1000, 1500], 260);
      { const m = new Matrix4(), q = new Quaternion(), sc = new Vector3(); sp.onTick((_, t) => { if (!hm.visible) return; herd.forEach((h, i) => { const shy = smooth(120, -30, h.s - t.s), f = tr.at(h.s + t.time * 1.5 % 40), p = tr.offFlat(h.s, hand * (h.d + shy * 16), h.y + shy * 5 + Math.abs(Math.sin(t.time * 2.4 + h.w * 9)) * shy * 3); q.setFromAxisAngle(Y, Math.atan2(-f.fwd.z, f.fwd.x) + hand * lerp(0.55, -0.5, shy) + h.w * 0.4 - 0.2); hm.setMatrixAt(i, m.compose(p, q, sc.setScalar(h.z))); }); hm.instanceMatrix.needsUpdate = true; }); }
      // the herder, in a basket under a patched balloon
      { const m = spot(1262, 30, 7); put(new Shape().lathe([[0.1, 15], [3, 14.2], [4.7, 11], [4.2, 7.6], [1.6, 4.4], [1.2, 4]], {}, (p) => (Math.floor(Math.atan2(p.z, p.x) * 2.55 + 9) & 1 ? '#c4502e' : '#f0c878'), 20).cyl(1.3, 1, 1.6, { p: [0, 0, 0] }, '#9a6a3a', 12).beam(new Vector3(1, 0.8, 0), new Vector3(1.2, 4.2, 0), 0.08, '#3a2c28').beam(new Vector3(-1, 0.8, 0), new Vector3(-1.2, 4.2, 0), 0.08, '#3a2c28').cone(0.6, 1.8, { p: [0, 1.5, 0] }, '#4f8a86', 8).ball(0.4, { p: [0, 2.6, 0] }, '#e8b890', 1).beam(new Vector3(0.6, 0.6, 0.4), new Vector3(1.4, 4, 1.4), 0.12, '#e8c07a').torus(0.4, 0.07, { p: [1.6, 4.2, 1.5] }, '#e8c07a', 10, 4), m); lp.push({ p: X(m, -0.8, 1.2, 1), size: 5, a: 0.9, color: '#ffb050' }); }
      await ctx.breathe();
      // the city that lives in a thunderhead, for the power
      const S0 = 1640, storm = spot(S0, 128, 4), fl = { value: 0 }, bank: Pose[] = [];
      for (let i = 0; i < 18; i++) { const a = r() * 6.28, d = Math.sqrt(r()), k = i < 11; bank.push({ p: X(storm, Math.cos(a) * d * 105, k ? r.range(-52, -30) : r.range(60, 78), Math.sin(a) * d * 52 - 10), s: [r.range(44, 62), k ? r.range(30, 42) : r.range(14, 20), r.range(36, 48)], r: [0, r() * 6, 0] }); } bank.push({ p: X(storm, 0, 20, -48), s: [70, 74, 26], q: new Quaternion().setFromRotationMatrix(storm) });
      const sm = cloudMat(sp, { lit: '#c08a5e', shade: '#3a3238', glow: 0.5 }); { const g = sm as ShaderMaterial; g.uniforms.uFl = fl; g.fragmentShader = g.fragmentShader.replace('void main(){', 'uniform float uFl; void main(){').replace('col = vec4(c, 1.0);', 'c += vec3(1.0, 0.8, 0.5) * uFl * (0.25 + 1.2 * kn(vW * 0.03)); col = vec4(c, 1.0);'); }
      sp.scatter(cloudGeo(ctx.seed + 8, low ? 5 : 7, 0.7), sm, bank).forEach((m) => { sp.onTick((_, t) => { m.visible = t.s > 700 && t.u < HID; }); });
      { const g = new Shape(), w = new Shape(); for (let i = 0; i < 30; i++) { const x = (i - 14.5) * 5.6 + r.range(-1.5, 1.5), z = r.range(-16, 24), H = (18 + 42 * Math.exp(-((x / 34) ** 2))) * r.range(0.6, 1.1), W1 = r.range(4, 7.5), y = -22; g.cyl(W1 * 0.36, W1 * 0.62, H, { p: [x, y + H / 2, z] }, r.pick(['#5a3a34', '#7a4a38', '#8f5a3a', '#4a4048']), 8).cyl(W1 * 0.62, W1 * 0.4, 1.8, { p: [x, y + H, z] }, '#d89a4a', 8).cone(W1 * 0.42, H * 0.3 + 4, { p: [x, y + H * 1.15 + 2.8, z] }, '#c98a3e', 8).beam(new Vector3(x, y + H * 1.3 + 4, z), new Vector3(x, y + H * 1.3 + 13, z), 0.3, '#ffd98a');
          for (let f = 14; f < H - 2; f += 3.2) for (let k = 0; k < 4; k++) if (r() < 0.55) { const a = 0.4 + k * 0.78, q = lerp(W1 * 0.62, W1 * 0.36, f / H) + 0.05; w.box(0.8, 1.5, 0.3, { p: [x + Math.cos(a) * q, y + f, z + Math.sin(a) * q], r: [0, 1.571 - a, 0] }, r.pick(['#ffb050', '#ffd890', '#ff8a4a'])); } if (i % 4 === 0) lp.push({ p: X(storm, x, y + H + 1, z + 4), size: 11, a: 0.4, color: '#ffa040' }); if (i % 5 === 2) g.beam(new Vector3(x, y + H * 0.6, z), new Vector3(x + 14, y + H * 0.6 + 2, z + 4), 0.8, '#e0a858'); }
        put(g, storm); put(w, storm, lit); }
      await ctx.breathe();
      const bolts = [0, 1, 2, 3].map((k) => { const g = new Shape(); let p = new Vector3((k - 1.5) * 38, 70, 12); for (let i = 0; i < 9 && p.y > 14; i++) { const q = p.clone().add(new Vector3(r.range(-7, 7), -r.range(5, 9), r.range(-3, 3))); g.beam(p, q, 0.9 - i * 0.06, () => new Color(3, 2.3, 1.4)); if (r() < 0.45) g.beam(q, q.clone().add(new Vector3(r.sign() * r.range(5, 11), -r.range(3, 9), 0)), 0.35, () => new Color(2.4, 1.6, 0.9)); p = q; } const m = sp.mesh(g.build(), glow); m.applyMatrix4(storm); return m; });
      sp.onTick((_, t) => { const on = t.s > 1150 && t.u < HID, e = t.time * 1.5, k = Math.floor(e), f = e - k, a = on ? Math.exp(-f * 7) * (Math.sin(f * 60) > -0.4 ? 1 : 0.3) : 0; fl.value = a; bolts.forEach((b, i) => { b.visible = on && i === (k * 7 + (k >> 2)) % 4 && f < 0.24; }); });
      sp.mesh(solid.build(), nearT, {}, [60, 1960], 90); await ctx.breathe(); sp.mesh(lit.build(), glow, {}, [60, 1960], 90);
      { const m = puffs(sp, lp, { add: true, halo: true, near: 0.05, drift: 0, s: [60, 1960], reach: 90 }); void m; }
      await ctx.breathe();

      // Beyond the cloud: the wrights' barges, bringing the next link up to the moon.
      const hull = new Shape(); hull.add(sheet(14, 8, (u, w, o) => { const x = (u - 0.5) * 2, a = (w - 0.5) * Math.PI, b = Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.6)) + 0.05; o.set(x * 17, -Math.cos(a) * 4.4 * b + Math.abs(x) ** 3 * 3, Math.sin(a) * 4.6 * b); }), {}, (p) => (Math.floor(p.y * 1.4 + 20) & 1 ? '#a8623a' : '#8a4a2c')).box(29, 0.4, 7.6, { p: [0, 0, 0] }, '#d8a868').box(7, 4, 5, { p: [-9, 2.2, 0] }, '#f0dcb4').box(8, 0.6, 6, { p: [-9, 4.4, 0] }, '#b5492e').box(5.4, 1.4, 5.2, { p: [-9, 2.6, 0] }, () => new Color(2.8, 1.7, 0.7));
      for (const [x, y, q] of [[-11, 22, 6.5], [1, 26, 8.2], [12, 22, 6.3]]) { hull.sphere(q, { p: [x, y, 0], s: [1.15, 1, 0.95] }, (p) => (Math.floor(Math.atan2(p.z, p.y - y) * 2.55 + 9) & 1 ? '#f2c46a' : '#c4502e'), 24, 14); for (const z of [-3.4, 3.4]) for (const e of [-3, 3]) hull.beam(new Vector3(x + e, 0, z), new Vector3(x + e * 0.8, y - q * 0.7, z * 0.8), 0.14, '#4a3228'); }
      for (const x of [-5, 7]) for (const z of [-2, 2]) hull.beam(new Vector3(x, -3, z), new Vector3(1 + (x - 1) * 0.5, -11, z * 0.4), 0.2, '#4a3228'); hull.ball(0.9, { p: [16, 3.6, 0] }, () => new Color(3, 1.9, 0.8), 1);
      const hg = hull.build(); await ctx.breathe();
      const cargo = new Shape().add(tube(pts, () => T, { seg: 48, ring: 10 }), {}, '#f0b04a').build(), gold = sky.matte({}, { rim: 0.9, rimColor: '#ffd890', glowVertex: 0.18, grain: 0.3, grainSize: 2 }), boat = sky.matte({}, { rim: 0.5, rimColor: '#ffb868', grain: 0.3, grainSize: 1.5, glowVertex: 0.16 });
      const fleet = [[44, 5, 34, 0.6], [92, 18, 105, 1], [70, -20, 180, 1.4], [150, 34, 260, 0.9]].map(([d, y, lead, rate]) => ({ d, y, lead, rate, a: sp.mesh(hg, boat), b: sp.mesh(cargo, gold) }));
      sp.onTick((_, t) => { for (const b of fleet) { const on = t.u > HID && t.u < 0.76; b.a.visible = b.b.visible = on; if (!on) continue; const lag = (t.u - 0.44) * 460 * b.rate, f = tr.at(t.s + b.lead - lag), p = tr.offFlat(t.s + b.lead - lag, -hand * b.d, b.y + 2 * Math.sin(t.time * 0.6 + b.d)); b.a.position.copy(p); b.a.rotation.set(0.05 * Math.sin(t.time * 0.5 + b.d), Math.atan2(-f.fwd.z, f.fwd.x), 0.06 + 0.04 * Math.sin(t.time * 0.4 + b.y)); b.b.position.copy(p); b.b.rotation.set(0.1 * Math.sin(t.time * 0.7 + b.d), b.a.rotation.y + 0.3, 1.571); b.b.position.y -= 15; b.b.scale.setScalar(0.13); } });

      // The ground end of it all: a mountain with a cleat driven through.
      const mt = new Shape(); mt.add(warp(new SphereGeometry(1, low ? 48 : 72, 30, 0, 6.2832, 0, 1.571), (p) => { const a = Math.atan2(p.z, p.x), d = Math.min(1, Math.hypot(p.x, p.z)), rg = Math.abs(Math.sin(a * 4.5 + noise3(p.x * 3, 1, p.z * 3) * 4)); p.set(Math.cos(a) * d * 330, 250 * Math.pow(1 - d, 1.25) * (0.72 + 0.4 * rg) + 26 * fbm(p.x * 5, p.z * 5, 2, 4) * smooth(0, 0.3, d) - 130 * smooth(0.7, 1, d), Math.sin(a) * d * 330); }), {}, (p, n) => (p.y > 95 + 30 * noise3(p.x * 0.04, 1, p.z * 0.04) && n.y > 0.45 ? '#fff0d8' : col('#5a3a30', '#b8703f', noise3(p.x * 0.05, p.y * 0.08, p.z * 0.05))));
      mt.cyl(60, 74, 40, { p: [0, 168, 0] }, '#7a4a34', 20).torus(52, 13, { p: [0, 214, 0] }, '#d99a4c', 36); for (const x of [-1, 1]) mt.box(26, 60, 34, { p: [x * 54, 196, 0] }, '#8a5a3a');
      const mp = foot.clone().add(new Vector3(0, -215, 0)), mm = sp.mesh(mt.build(), nearT, { p: mp, q: new Quaternion().setFromAxisAngle(Y, Math.atan2(out.right.x, out.right.z)) }), sea: Pose[] = [], vp: Puff[] = [];
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + r.range(-0.1, 0.1), d = r.range(230, 390), z = r.range(60, 105); sea.push({ p: mp.clone().add(new Vector3(Math.cos(a) * d, r.range(-22, 20) - d * 0.1, Math.sin(a) * d)), s: [z * 1.5, z * 0.5, z * 1.3], r: [0, r() * 6, 0] }); }
      for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r.range(60, 190); vp.push({ p: mp.clone().add(new Vector3(Math.cos(a) * d, 235 * Math.pow(1 - d / 330, 1.25) * 0.95 + 8, Math.sin(a) * d)), size: 13, a: 0.8, color: '#ffa848' }); }
      const cloudF = sp.scatter(cloudGeo(ctx.seed + 11, low ? 5 : 7, 0.35), cm, sea), lampF = puffs(sp, vp, { add: true, halo: true, near: 0.05, drift: 0 });
      sp.onTick((_, t) => { const on = t.u > HID && t.u < 0.8; mm.visible = lampF.visible = on; for (const m of cloudF) m.visible = on; });
    }
    await ctx.breathe();

    // The moon, small enough to be owned: cratered, moored by an iron eye, hollow.
    {
      const first = sp.scene.children.length, M = moon.p.clone(), hole = `{ vec3 h = vKPos - uDir * dot(vKPos, uDir); if (length(h - vec3(0.0, 2.2, 0.0)) < 9.5) discard; }`, un = { uDir: { value: dir } }, craters: [Vector3, number][] = [];
      for (let i = 0; i < 46; i++) craters.push([new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), r.range(0.05, 0.3) * r()]);
      const g = warp(new SphereGeometry(1, low ? 64 : 100, low ? 42 : 66), (p) => { const n = p.clone().normalize(); let h = 1 + 0.05 * fbm(n.x * 2.2, n.y * 2.2, n.z * 2.2 + ctx.seed, 5); for (const [c, w] of craters) { const d = n.distanceTo(c) / w; if (d < 1.6) h += w * 0.24 * (smooth(1.6, 1, d) * smooth(0.6, 1, d) * 0.6 - smooth(1, 0.3, d) * 0.75); } const mouth = smooth(0.2, 0.09, Math.acos(Math.min(1, Math.abs(n.dot(dir))))); p.copy(n).multiplyScalar(MOON * lerp(h, 1, mouth)); });
      await ctx.breathe();
      sp.mesh(new Shape().add(g, {}, (p) => { const k = p.length() / MOON; return col('#7f7d92', '#f1e6d4', smooth(0.93, 1.05, k + 0.05 * fbm(p.x * 0.03, p.y * 0.03, p.z * 0.03, 3))); }).build(), sky.matte({}, { rim: 0, grain: 0.5, grainSize: 9, head: 'uniform vec3 uDir;', uniforms: un, fragment: hole }), { p: M }, S_M, 3300);
      await ctx.breathe();
      await ctx.breathe();
      // hitching ring and collar
      const s = new Shape(), n = hitch.clone().sub(M).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), n), at = M.clone().addScaledVector(n, MOON * 0.99);
      s.cyl(52, 70, 26, { p: at, q }, '#8a6f52', 20).torus(56, 8, { p: at.clone().addScaledVector(n, 12), q: q.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)) }, '#d9a860', 32);
      for (let i = 0; i < 10; i++) { const a = i * 0.628; s.sphere(6, { p: at.clone().addScaledVector(n, 10).add(new Vector3(Math.cos(a) * 64, 0, Math.sin(a) * 64).applyQuaternion(q)) }, '#e8c07a', 8, 6); }
      // tunnel mouths: brass portals with lamps, on both faces
      const R = (o: number) => M.clone().addScaledVector(dir, o).add(new Vector3(0, 2.2, 0)), face = moon.quat;
      for (const o of [-MOON * 1.0, MOON * 1.0]) { const k = Math.sign(o), q = face.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -k * Math.PI / 2)); s.lathe([[9.4, -14], [9.4, 3], [10.4, 5.5], [12.6, 6.4], [15, 5.2], [16.2, 2.4], [22, 0.6], [30, -5]], { p: R(o), q }, (p) => (Math.abs(p.clone().sub(R(o)).dot(dir)) > 2 ? '#d9a860' : '#8a6f52'), 64); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; s.sphere(1.1, { p: R(o + k * 3).addScaledVector(side, Math.cos(a) * 18.5).add(new Vector3(0, Math.sin(a) * 18.5, 0)) }, '#f0cc84', 8, 6); } }
      sp.mesh(s.build(), metal, {}, S_M, 3300);
      const body = new Shape(), light = new Shape(), lp: Puff[] = [];
      body.add(tube([R(-MOON * 1.06), R(-MOON * 0.6), R(-CAVE * 0.93)], () => 10, { seg: 8, ring: 36, inside: true }), {}, '#a87c54').add(tube([R(CAVE * 0.93), R(MOON * 0.6), R(MOON * 1.06)], () => 10, { seg: 8, ring: 36, inside: true }), {}, '#8a6244');
      for (let o = -MOON; o < MOON * 0.72; o += 17) { if (Math.abs(o) < CAVE - 4) continue; body.torus(9.6, 0.5, { p: R(o), q: face }, '#c08e4e', 28); for (const k of [-1, 1]) for (const [h, z] of [[-1.5, -5], [-1.5, 0], [-1.5, 5], [2.8, -3], [2.8, 3]]) { const p = R(o + 8.5 + z).addScaledVector(side, k * Math.sqrt(100 - h * h) * 0.985).add(new Vector3(0, h, 0)); light.box(0.3, 2.1, 1.5, { p, q: face }, r.pick(['#ffb050', '#ff8a4a', '#8ad0c0', '#ffd080'])); body.box(0.6, 0.25, 2.6, { p: p.clone().add(new Vector3(0, -1.3, 0)), q: face }, '#e0b56c'); } for (const k of [-1, 1]) light.ball(0.5, { p: R(o).addScaledVector(side, k * 7.6).add(new Vector3(0, 3.6, 0)) }, '#ffb558', 1); }
      // the cavern, ribbed like the inside of a bell
      const cave = warp(new SphereGeometry(1, 72, 44), (p) => { const n = p.clone().normalize(), a = Math.atan2(n.z, n.x); p.copy(n).multiplyScalar(CAVE * (1 + 0.05 * Math.pow(Math.abs(Math.cos(a * 8)), 6) + 0.09 * fbm(n.x * 4, n.y * 4, n.z * 4, 3))); if (p.y < -44) p.y = -44 + (p.y + 44) * 0.05; });
      await ctx.breathe();
      sp.mesh(new Shape().add(cave, {}, (p) => col('#6a4a46', '#c08a5e', smooth(60, -44, p.y) * 0.8 + 0.3 * noise3(p.x * 0.05, p.y * 0.05, p.z * 0.05))).build(), sky.matte({ side: BackSide }, { rim: 0, grain: 0.6, grainSize: 5, head: 'uniform vec3 uDir;', uniforms: un, fragment: `gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.6, 0.3) * (0.12 + 1.5 * exp(-length(vKPos - vec3(0.0, -24.0, 0.0)) * 0.016)); ${hole}` }), { p: M }, S_M, 700);
      await ctx.breathe();
      // The capstan: people with lanterns walk it round, one step at a time, bringing the moon closer.
      const cap = new Shape(), cl = new Shape(), Z = -CAVE * 0.36;
      cap.lathe([[0, 0], [34, 0], [34, 4], [22, 8], [19, 20], [18, 44], [22, 54], [30, 58], [30, 66], [8, 74], [0, 82]], {}, (p) => (Math.floor(Math.atan2(p.z, p.x) * 6.4) & 1 ? '#a8723f' : '#8a5a34'), 40);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 24; j++) { const a = (j / 24) * 6.283, tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2 - a).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), j & 1 ? 0.8 : -0.8)); cap.torus(2.9, 1, { p: [Math.cos(a) * 22.5, 14 + i * 6.4 + (j / 24) * 6.4, Math.sin(a) * 22.5], q: tilt, s: [1.6, 1, 1] }, '#c9964c', low ? 8 : 12); }
      await ctx.breathe();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, c = Math.cos(a), z = Math.sin(a); cap.beam(new Vector3(c * 20, 10, z * 20), new Vector3(c * 50, 10, z * 50), 1.3, '#d99e58'); for (const d of [38, 46]) { const x = c * d - z * 1.8, y = z * d + c * 1.8; cap.cone(1.5, 5.4, { p: [x, 4.6, y] }, r.pick(['#c9483a', '#3f6a9a', '#d8a24a', '#5a8a6a']), 8).ball(0.9, { p: [x, 8, y] }, '#e8b890', 1); } cl.ball(1.1, { p: [c * 51, 8, z * 51] }, '#ffc060', 1); }
      for (let i = 0; i < 36; i++) { const a = (i / 36) * 6.283; cap.box(3, 3, 3, { p: [Math.cos(a) * 35, 2, Math.sin(a) * 35], r: [0, -a, 0] }, '#e0b56c'); }
      const warm = sky.matte({}, { rim: 0.2, rimColor: '#ffb060', grain: 0.3, grainSize: 3, fragment: 'gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.62, 0.32) * 0.18;' });
      const cp = M.clone().addScaledVector(side, hand * 60).add(new Vector3(0, Z, 0)), c1 = sp.mesh(cap.build(), warm, { p: cp }, S_M, 700), c2 = sp.mesh(cl.build(), glow, { p: cp }, S_M, 700);
      sp.onTick((_, t) => { const x = t.time * 0.9, k = Math.floor(x), a = -hand * (k + smooth(0, 0.7, x - k)) * 0.1745; c1.rotation.y = a; c2.rotation.y = a; });
      await ctx.breathe();
      // chain up to the hawse-hole, galleries of windows on the other wall
      for (let i = 0; i < 9; i++) body.torus(5.5, 1.9, { p: cp.clone().lerp(M.clone().addScaledVector(n, CAVE), 0.16 + i * 0.105).add(new Vector3(0, 34 * (1 - i / 9), 0)), r: [0, i * 1.57, 0], s: [1, 1.5, 1] }, '#e2b05a', 14);
      for (const wall of [-hand, hand]) for (let f = 0; f < 5; f++) for (let i = -11; i <= 11; i++) { if (wall === hand && f < 1) continue; const y = -34 + f * 17, R0 = Math.sqrt(CAVE * CAVE - y * y) * 0.95, a = i * 0.09, p = M.clone().addScaledVector(side, wall * Math.cos(a) * R0).addScaledVector(dir, Math.sin(a) * R0).add(new Vector3(0, y, 0)), q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), M.clone().setY(p.y).sub(p).normalize()); body.box(11, 0.8, 7, { p: p.clone().add(new Vector3(0, -5, 0)), q }, '#c08e4e').box(0.7, 11, 0.7, { p, q }, '#8a5a34'); if (r() < 0.75) light.box(3.4, 6, 0.5, { p: p.clone().add(new Vector3(0, 0, 0)), q }, r.pick(['#ffb050', '#ff8a4a', '#ffd080'])); if (i % 4 === 0) lp.push({ p, size: 7, a: 0.22, color: '#ff8a3a' }); }
      for (let i = 0; i < 6; i++) lp.push({ p: cp.clone().add(new Vector3(Math.cos(i) * 52, 9, Math.sin(i) * 52)), size: 7, a: 0.3, color: '#ff8a3a' });
      await ctx.breathe();
      // the forge: tomorrow's link, white hot, and two hammers that take turns
      { const at = M.clone().addScaledVector(side, hand * 58).addScaledVector(dir, 84).add(new Vector3(0, -44, 0)), g = new Shape(), h = new Shape(), HOTC = () => new Color(3, 1.35, 0.35); g.box(26, 12, 16, { p: [0, 6, 0] }, '#5a4038').box(34, 5, 20, { p: [0, 14, 0] }, '#8a6a58').cyl(9, 13, 60, { p: [-34, 30, 0] }, '#7a4a38', 16).cone(16, 12, { p: [-34, 62, 0] }, '#a8623a', 16); for (const x of [-15, 15]) g.box(3, 66, 5, { p: [x, 33, -12] }, '#8a5a34'); g.box(38, 5, 7, { p: [0, 66, -12] }, '#d99e58');
        for (const [x, z] of [[-20, 14], [22, 12], [4, 18], [30, -4]]) g.cone(1.8, 6, { p: [x, 3, z] }, r.pick(['#c9483a', '#4f8a86', '#d8a24a']), 8).ball(1.1, { p: [x, 7, z] }, '#e8b890', 1); h.torus(9, 2.6, { p: [0, 20, 0], r: [1.571, 0, 0], s: [1.35, 1, 1] }, HOTC, 32).box(9, 11, 0.6, { p: [-34, 8, 12.4] }, HOTC);
        const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(dir.clone().multiplyScalar(hand), new Vector3(0, 1, 0), side.clone().multiplyScalar(-hand))); sp.mesh(g.build(), warm, { p: at, q }, S_M, 700); sp.mesh(h.build(), glow, { p: at, q }, S_M, 700); lp.push({ p: at.clone().add(new Vector3(0, 21, 0)), size: 40, a: 0.5, color: '#ff7a2a' });
        const ham = new Shape().box(7, 10, 8, { p: [0, 5, 0] }, '#6a5a54').cyl(1.2, 1.2, 40, { p: [0, 30, 0] }, '#d99e58', 8).build(), two = [-7, 7].map((x) => sp.mesh(ham, warm, { q }, S_M, 700)).map((m, i) => ({ m, o: new Vector3(i ? 8 : -8, 24, 0).applyQuaternion(q).add(at), i })); sp.onTick((_, t) => { for (const { m, o, i } of two) { const x = (t.time * 0.45 + i * 0.5) % 1; m.position.copy(o); m.position.y += 26 * (x < 0.12 ? 1 - (x / 0.12) ** 2 : smooth(0.2, 0.95, x)); } }); }
      await ctx.breathe();
      // the train of wheels between the capstan and the hawse: it turns with every step
      { const wheel = (R1: number, n: number) => { const g = new Shape().torus(R1, 1.6, {}, '#d99e58', 48).torus(R1 * 0.3, 1.8, {}, '#8a5a34', 20); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beam(new Vector3(Math.cos(a) * R1 * 0.3, Math.sin(a) * R1 * 0.3, 0), new Vector3(Math.cos(a) * R1, Math.sin(a) * R1, 0), 2.2, '#b87a44'); } for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.box(3.2, 2, 4, { p: [Math.cos(a) * (R1 + 2.2), Math.sin(a) * (R1 + 2.2), 0], r: [0, 0, a] }, '#f0c070'); } return g.build(); };
        const qw = face.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)), at = (a: number, y: number) => M.clone().addScaledVector(side, -hand * 74).addScaledVector(dir, a).add(new Vector3(0, y, 0)); const w: [Mesh, number][] = [[sp.mesh(wheel(30, 40), warm, { p: at(-34, 0), q: qw }, S_M, 700), 1], [sp.mesh(wheel(15, 20), warm, { p: at(15.5, 0), q: qw }, S_M, 700), -2], [sp.mesh(wheel(22, 30), warm, { p: at(47, 27), q: qw }, S_M, 700), 1.33]];
        sp.onTick((_, t) => { const x = t.time * 0.9, k = Math.floor(x), a = (k + smooth(0, 0.7, x - k)) * 0.157; for (const [m, z] of w) m.quaternion.copy(qw).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), a * z)); }); }
      await ctx.breathe();
      // lanterns let down on long cords, one for every link hauled in
      for (let i = 0; i < 84; i++) { const a = r() * 6.28, d = Math.sqrt(r.range(0.04, 0.8)) * CAVE, p = M.clone().add(new Vector3(Math.cos(a) * d, r.range(8, 46), Math.sin(a) * d)); if (tr.dist(p) < 9 || p.distanceTo(v(cp, p.y)) < 40) continue; const top = p.clone(); top.y = M.y + Math.sqrt(Math.max(0, CAVE * CAVE - d * d)); body.beam(p, top, 0.22, '#3a2622'); light.sphere(1.5, { p, s: [1, 1.35, 1] }, r.pick(['#ffb050', '#ff7a4a', '#ffd890']), 8, 6); if (i % 3 === 0) lp.push({ p, size: 7, a: 0.28, color: '#ff8a3a' }); }
      // the deck the train crosses on
      body.box(9, 1.2, CAVE * 1.96, { p: M.clone().add(new Vector3(0, -1, 0)), q: face }, '#6e4a3a'); for (let o = -132; o <= 132; o += 22) body.beam(R(o).add(new Vector3(0, -3.6, 0)), R(o).add(new Vector3(0, -46, 0)), 2, '#7a5238');
      sp.mesh(body.build(), warm, {}, S_M, 700); sp.mesh(light.build(), glow, {}, S_M, 700); puffs(sp, lp, { add: true, near: 0.1, drift: 0, s: S_M, reach: 260 });
      // links not yet needed, moored outside the back door
      { const im = sp.scatter(linkGeo, metal, Array.from({ length: 9 }, (_, i) => { const z = r.range(0.1, 0.24) * (i % 3 ? 1 : 1.7); return { p: tr.offFlat(4590 + i * 27, (i & 1 ? 1 : -1) * r.range(38, 95), r.range(-12, 24)), s: z, r: [r() * 6, r() * 6, r() * 6] as [number, number, number] }; })); for (const m of im) { m.frustumCulled = false; sp.onTick((_, t) => { m.visible = t.u > 0.8; }); } }
      // Behind the last carriage the moon dwindles to a lamp, and the lamp goes out.
      const all = sp.scene.children.slice(first).map((o) => ({ o, p: o.position.clone().sub(M) }));
      sp.onTick((_, t) => { const u = smooth(0.962, 0.996, t.u), k = Math.max(0.001, Math.exp(-5 * u) * (1 - smooth(0.9, 1, u))); for (const { o, p } of all) { o.scale.setScalar(k); o.position.copy(M).addScaledVector(p, k); } });
    }
    await ctx.breathe();

    motes(sp, { count: low ? 220 : 420, size: 0.05, color: '#ffe0d0', box: 60, opacity: (u) => 0.8 * bump(0.1, 0.2, 0.5, 0.62, u) + 0.8 * bump(in0, in0 + 0.02, out0 - 0.02, out0, u), drift: [0.4, -0.8, 0.2] });
    Score.for(sp, { root: 45, scale: [0, 2, 4, 7, 9, 11, 14].map((x) => x), chords: [0, 3, 1, 4, 0, 5], tempo: 72, tune: [[0, 3], [2, 1], [4, 4], [3, 2], [5, 2], [7, 6], [null, 2]],
      keys: [{ u: 0, wind: 0.4, pad: 0.3, hiss: 0.3, bright: 0.25 }, { u: 0.13, wind: 0.6, rumble: 0.35, bass: 0.6, pad: 0.6, bright: 0.45 }, { u: 0.2, pad: 0.7, pluck: 0.6, bass: 0.6, rumble: 0.3, wind: 0.4, bright: 0.75 }, { u: 0.45, pad: 0.7, pluck: 0.5, bell: 0.6, bass: 0.6, wind: 0.2, bright: 0.7 }, { u: 0.6, bell: 0.7, pad: 0.35, bright: 0.45 }, { u: 0.68, bell: 0.5, pad: 0.4, bright: 0.4 }, { u: 0.72, choir: 1, lead: 1, pad: 0.9, bass: 0.9, bell: 0.4, bright: 1 }, { u: 0.83, choir: 0.7, lead: 0.7, pad: 0.7, bass: 0.6, bright: 0.8 }, { u: 0.87, drum: 0.9, rumble: 0.5, pluck: 0.6, bass: 0.6, bright: 0.5 }, { u: 0.95, pad: 0.4, bell: 0.4, bright: 0.4 }, { u: 1, pad: 0.3, bright: 0.3 }] });
    return sp;
  },
};
export default def;
