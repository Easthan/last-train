// The Ring Crossing: a point of light becomes a giant, the rail threads its rings, and then the giant takes the sun away.
import { BackSide, CustomBlending, DoubleSide, IcosahedronGeometry, Mesh, Quaternion, RingGeometry, SphereGeometry, Vector3 } from 'three';
import { bump, col, fbm, lerp, motes, noise3, PassageDef, Pose, Puff, puffs, ridge, rng, Score, seam, Shape, SkyKey, smooth, Space, Track, warp } from '../kit';

const GIANT = 60000, AWAY = 1.56, R0 = 172, HOLLOW = 128, CUT = 21;

const HEAD = /* glsl */ `
uniform vec3 uEye, uTint; uniform float uShow, uNight, uFlash;
float dens(float r, float foot) {
  float n = kn(vec3(r * 21.0, 1.0, 4.0)) * 0.55 + kn(vec3(r * 67.0, 3.0, 9.0)) * 0.35;
  float a = smoothstep(0.011, 0.002, foot), b = smoothstep(0.0022, 0.0004, foot);
  n += (kn(vec3(r * 260.0, 7.0, 2.0)) - 0.5) * 0.42 * a + (kn(vec3(r * 1300.0, 5.0, 6.0)) - 0.5) * 0.4 * b;
  float gap = smoothstep(0.004, 0.012, abs(r - 1.93)) * smoothstep(0.002, 0.006, abs(r - 1.42)) * smoothstep(0.002, 0.008, abs(r - 2.21));
  return clamp((n - 0.18) * 1.7, 0.03, 1.4) * gap * smoothstep(1.17, 1.24, r) * smoothstep(2.42, 2.36, r);
}
float shade(vec3 p) { float b = dot(p, kSunDir), q = dot(p, p) - b * b; return b > 0.0 ? 1.0 : smoothstep(0.985, 1.012, sqrt(q)); }
vec3 bands(float y) {
  float n = kn(vec3(y * 9.0, 2.0, 1.0)), m = kn(vec3(y * 27.0, 8.0, 3.0));
  vec3 c = mix(vec3(0.05, 0.27, 0.33), vec3(0.42, 0.78, 0.72), smoothstep(0.2, 0.6, n));
  c = mix(c, vec3(1.0, 0.86, 0.66), smoothstep(0.45, 0.72, m) * 0.9); c = mix(c, vec3(0.93, 0.42, 0.27), smoothstep(0.6, 0.85, kn(vec3(y * 14.0, 5.0, 7.0))) * 0.9);
  return mix(c, vec3(0.13, 0.12, 0.38), smoothstep(0.55, 0.95, abs(y)));
}`;
const MAIN = /* glsl */ `
  vec3 d = normalize(vKRay), acc = vec3(0.0); float left = 1.0;
  float b = -dot(uEye, d), c = dot(uEye, uEye) - 1.0, disc = b * b - c, tP = 1e9; if (disc > 0.0 && b > 0.0) tP = b - sqrt(disc);
  float tR = -uEye.y / d.y; float toSun = max(dot(d, kSunDir), 0.0);
  // rings: their near side can cover the giant
  vec4 ring = vec4(0.0);
  if (tR > 0.0) { vec3 p = uEye + d * tR; float r = length(p.xz), foot = tR * 0.0022 / max(abs(d.y), 0.004);
    if (r < 2.45 && r > 1.15) { float k = dens(r, foot), op = 1.0 - exp(-k * 2.2 / max(abs(d.y) * 2.0, 0.16)); op *= smoothstep(0.004, 0.016, tR) * mix(0.3, 1.0, smoothstep(0.0002, 0.002, abs(uEye.y)));
      float sameSide = step(0.0, uEye.y * kSunDir.y), lit = shade(p); vec3 ice = mix(vec3(0.95, 0.80, 0.66), vec3(0.62, 0.72, 0.86), kn(vec3(r * 12.0, 3.0, 3.0)));
      ice = mix(ice, vec3(0.86, 0.55, 0.45), smoothstep(0.6, 0.8, kn(vec3(r * 33.0, 1.0, 8.0))) * 0.6);
      float grain = 0.75 + 0.5 * kn(vec3(p.x, 1.0, p.z) * 5200.0) * smoothstep(0.08, 0.02, tR);
      float glint = 0.55 * pow(toSun, 3.0) + 2.6 * pow(toSun, 26.0); 
      ring = vec4(ice * grain * (kSunColor * (mix(0.22 + exp(-k * 1.6) * 0.8, 1.0, sameSide) + glint) * lit * uTint.x + vec3(0.02, 0.035, 0.05)), op); } }
  if (tP < 1e8) {
    vec3 p = uEye + d * tP, n = p; float mu = max(dot(n, -d), 0.0), day = dot(n, kSunDir), L = smoothstep(-0.08, 0.5, day), foot = tP * 0.0022 / max(mu, 0.15);
    float w = kTime * 0.004, lon = atan(n.z, n.x); 
    vec3 q = n; float ca = cos(w), sa = sin(w); q.xz = mat2(ca, -sa, sa, ca) * q.xz;
    // storms that roll between the bands
    float sw = 0.0; vec3 eyeC = vec3(0.0);
    for (int i = 0; i < STORMS; i++) { float fi = float(i); vec3 s = normalize(vec3(uTint.y * cos(fi * 0.62 - 0.9) , 0.0, uTint.z * 1.0)); s = normalize(-uEye * 1.0 / length(uEye) * -1.0 + vec3(0.0, -0.36 + 0.31 * fi, 0.0) + vec3(-uEye.z, 0.0, uEye.x) * (0.34 * sin(fi * 2.4 + 0.6)));
      vec3 e = n - s; float x = dot(e, normalize(vec3(-s.z, 0.0, s.x))), y = e.y, R = 0.10 + 0.045 * sin(fi * 5.0 + 1.0); float r = length(vec2(x * 0.62, y)) / R; float k = smoothstep(1.5, 0.2, r); float an = (4.0 - r * 1.5) * k * (i == 1 ? -1.0 : 1.0);
      vec2 z = mat2(cos(an), -sin(an), sin(an), cos(an)) * vec2(x, y); q.y += (z.y - y) * k; q.x += (z.x - x) * k * 0.7; sw = max(sw, k * (0.55 + 0.45 * sin(r * 11.0 - an * 1.5))); }
    float tu = kn(q * vec3(5.0, 16.0, 5.0)) - 0.5, tv = (kn(q * vec3(13.0, 40.0, 13.0) + tu * 2.0) - 0.5), tw = FINE(kn(q * vec3(38.0, 110.0, 38.0) + tv * 3.0) - 0.5) * smoothstep(0.02, 0.004, foot);
    vec3 g = bands(q.y + tu * 0.055 + tv * 0.03 + tw * 0.012) * (0.86 + tv * 0.55 + tw * 0.6); g = mix(g, vec3(1.0, 0.9, 0.78), sw * 0.55);
    // the rings lay their shadow on the clouds
    float ts = -p.y / kSunDir.y; float rs = 1.0; if (ts > 0.0) { vec3 h = p + kSunDir * ts; rs = exp(-dens(length(h.xz), 0.004) * 1.5); }
    float ed = exp(-(day - 0.05) * (day - 0.05) * 60.0); vec3 o = g * kSunColor * (L * 1.25 * rs) * mix(vec3(1.0), vec3(1.0, 0.5, 0.35), ed * 0.8) * uTint.x;
    float nt = 1.0 - smoothstep(-0.2, 0.06, day);
    if (nt * uNight > 0.01) {
      // lightning that spreads like the streets of a city seen from the air
      float lig = 0.0, fil = 0.0; vec3 fc = normalize(uEye), sd = normalize(vec3(-fc.z, 0.0, fc.x));
      for (int i = 0; i < 6; i++) { float fi = float(i), T = kTime * (0.42 + fi * 0.05) + fi * 0.37, ep = floor(T), f = fract(T), a = kh(vec3(ep, fi, 1.0)), e = kh(vec3(fi, ep, 5.0)), g2 = kh(vec3(ep, 9.0, fi));
        vec3 ce = normalize(fc * 1.25 + sd * (a - 0.5) * 2.3 + vec3(0.0, (e - 0.5) * 2.0, 0.0)); float dd = length(n - ce), on = exp(-f * 4.5) * (0.4 + 0.6 * step(0.45, kh(vec3(floor(kTime * 20.0), fi, 2.0)))) * (0.5 + g2);
        lig += on * exp(-dd * dd * 60.0); fil += on * smoothstep(0.34, 0.0, dd + (kn(n * 16.0) - 0.5) * 0.18) * smoothstep(0.0, 0.2, f * 1.6 + 0.25 - dd); }
      float net = pow(1.0 - abs(kn(n * 26.0 + tu * 3.0) * 2.0 - 1.0), 16.0) + 0.7 * pow(1.0 - abs(kn(n * 61.0 + 9.0) * 2.0 - 1.0), 12.0);
      float town = smoothstep(0.58, 0.8, kn(n * 7.0 + 4.0) * 0.6 + kn(n * 23.0) * 0.4), street = town * (0.25 + pow(1.0 - abs(kn(n * vec3(150.0, 190.0, 150.0)) * 2.0 - 1.0), 6.0)) * step(0.5, kn(n * 330.0));
      o += nt * uNight * (vec3(0.52, 0.6, 1.0) * lig * (0.45 + tv * 1.6 + g * 0.6) * 1.7 + mix(vec3(1.0, 0.75, 0.5), vec3(0.8, 0.8, 1.0), lig) * fil * net * 2.6 + vec3(1.0, 0.52, 0.2) * street * 1.3 + g * vec3(0.02, 0.028, 0.075));
    }
    // air: a lit rim by day, a ring of every sunset at once by night
    float rim = pow(1.0 - mu, 4.0), lim = pow(1.0 - mu, 14.0); o += vec3(0.35, 0.75, 0.9) * rim * L * 0.7 * uTint.x + vec3(1.0, 0.42, 0.16) * lim * uNight * (0.6 + 2.6 * pow(toSun, 6.0));
    o *= 1.0 - 0.45 * rim * (1.0 - uNight);
    acc = o; left = 0.0;
  } else {
    float a = b > 0.0 ? sqrt(max(0.0, dot(uEye, uEye) - b * b)) - 1.0 : 9.0; vec3 n = normalize(uEye + d * max(b, 0.0)); float day = dot(n, kSunDir);
    float g = exp(-a / 0.012); vec3 o = vec3(0.35, 0.8, 1.0) * g * smoothstep(-0.2, 0.4, day) * 0.8 * uTint.x + (mix(vec3(1.0, 0.36, 0.12), vec3(1.0, 0.82, 0.6), g) * g * 1.7 + vec3(0.5, 0.2, 0.12) * exp(-a / 0.07) * 0.35) * uNight * (0.5 + 2.4 * pow(toSun, 5.0));
    o += vec3(1.0, 0.9, 0.75) * uFlash * (pow(toSun, 900.0) * 3.0 + pow(toSun, 60.0) * 0.6 + pow(toSun, 6.0) * 0.25);
    acc = o; left = 1.0 - clamp(max(o.r, max(o.g, o.b)), 0.0, 1.0);
  }
  float front = tR < tP || tP > 1e8 ? 1.0 : 0.0; if (ring.a > 0.0 && front > 0.5) { acc = mix(acc, ring.rgb, ring.a); left *= 1.0 - ring.a; }
  float al = 1.0 - left; col = vec4(tP < 1e8 || ring.a > 0.0 ? acc / max(al, 0.05) : acc / max(al, 0.02), al * uShow);`;

const def: PassageDef = {
  id: 'ring-crossing', title: 'The Ring Crossing', from: ['space'], to: ['space', 'void'], seconds: 68,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 53), hand = r.sign(), low = ctx.quality === 'low', toVoid = ends.exit === 'void';
    // The giant stands on side `hand`, then the turn after the moon swings it across the nose to the other windows.
    const tr = new Track().go(120).go(420, { pitch: -15, bank: 9 * -hand }).go(300, { bank: 12 * -hand }).go(300, { pitch: 15 })
      .go(240, { yaw: 28 * hand, bank: 10 * hand, pitch: 3 }).go(320, { yaw: -54 * hand, bank: -14 * hand, pitch: -6 }).go(320, { yaw: 50 * hand, bank: 14 * hand, pitch: 6 }).go(240, { yaw: -24 * hand, pitch: -3 }).go(420)
      .go(780, { yaw: -132 * hand, bank: -10 * hand, pitch: -9 }).go(260, { pitch: 9 }).go(620, { yaw: 16 * hand, bank: 8 * hand }).go(160);
    const L = tr.length, S_M = 2470, S_B = 1800, yR = tr.at(1700).p.y - 7, sweep = 2700;
    const ang = (66 * Math.PI) / 180, pd = new Vector3(Math.sin(ang) * hand, 0, -Math.cos(ang)), fw = new Vector3(0, 0, -1), up = new Vector3(0, 1, 0);
    const mix3 = (a: number, b: number, c: number): [number, number, number] => { const q = pd.clone().multiplyScalar(a).addScaledVector(fw, b).addScaledVector(up, c).normalize(); return [q.x, q.y, q.z]; };
    const night: SkyKey = { u: 0.63, sun: mix3(1, 0.06, 0.05), sunLight: 0.12, sunColor: '#ffcf9a', disc: 1, hemi: 0.5, hemiSky: '#7f74c4', hemiGround: '#4a4a86' };
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.06, sun: mix3(-0.75, 0.55, 0.42), sunLight: 2.6, sunColor: '#fff0dc', disc: 1, glowAmount: 0 },
        { u: 0.16, sun: mix3(-0.62, 0.66, 0.4), sunLight: 3.6, hemi: 0.7, hemiSky: '#8fb4c4', hemiGround: '#a08878' },
        { u: 0.42, sun: mix3(-0.5, 0.8, 0.3), sunColor: '#ffe6c4' },
        { u: 0.52, sun: mix3(-0.1, 0.95, 0.24), sunLight: 3.4, sunColor: '#ffd9a8' },
        { u: 0.58, sun: mix3(0.72, 0.66, 0.12), sunLight: 3.0, sunColor: '#ffc080', hemi: 0.55, hemiSky: '#8a8ac4', hemiGround: '#6a5a78' }, night,
        { u: 0.84, sun: mix3(1, 0.02, 0.06) },
        ...(toVoid ? [{ u: 0.872, sun: mix3(1, 0.01, 0.1), glow: '#ffe2bd', glowSize: 14, glowAmount: 0 }, { u: 0.905, sunLight: 3, hemi: 1, glowSize: 9, glowAmount: 3 }, { u: 0.932, top: '#cfc6bc', horizon: '#efe2d0', bottom: '#cfc4c0', glowSize: 7, glowAmount: 1.5, fog: 0.004, stars: 0, disc: 0, hemi: 1.6 } as SkyKey] : [{ u: 0.93, sunLight: 1, hemi: 0.4, hemiSky: '#8ea0d0', hemiGround: '#30344a', disc: 0 }]),
        { ...seam(ends.exit, 0.975), sun: mix3(1, 0.02, 0.06) }, { ...seam(ends.exit, 1), sun: mix3(1, 0.02, 0.06) },
      ],
      speed: [[0, 72], [0.12, 70], [0.27, 58], [0.45, 58], [0.51, 44], [0.58, 46], [0.64, 62], [0.85, 70], [1, 76]],
      rails: [[0, 'light']], gate: { kind: 'ring', radius: 9, color: '#a9d8ff' },
      weather: [{ u: 0 }, { u: 0.24 }, { u: 0.3, frost: 0.4 }, { u: 0.5, frost: 0.45 }, { u: 0.62, frost: 0.6 }, { u: 0.85, frost: 0.2 }, { u: 1 }],
    });
    const sky = sp.sky;

    const born = { value: 0 };
    // The giant and its rings are painted by tracing rays, so they turn, eclipse and shrink to a point without a single vertex.
    const U = { uEye: { value: new Vector3() }, uTint: { value: new Vector3(1, 1, 1) }, uShow: { value: 1 }, uNight: { value: 0 }, uFlash: { value: 0 } }, C = pd.clone().multiplyScalar(AWAY * GIANT).add(new Vector3(0, yR, 0));
    {
      const m = sky.shader({ side: BackSide, depthTest: false, depthWrite: false, blending: CustomBlending, fog: 'none', uniforms: U, head: HEAD, vertex: '', fragment: MAIN.replace('STORMS', low ? '2' : '4').replace('FINE', low ? '0.0*' : '') });
      m.vertexShader = 'varying vec3 vW, vKRay; void main(){ vKRay = position; vW = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); }';
      const o = new Mesh(new SphereGeometry(1, 32, 20), m); o.frustumCulled = false; o.renderOrder = -999; sp.add(o);
      const inD = pd.clone().multiplyScalar(-0.93).addScaledVector(up, 0.3).addScaledVector(fw, -0.1), outD = pd.clone().multiplyScalar(-1).addScaledVector(up, -0.09);
      sp.onTick((_, t) => {
        const e = U.uEye.value.copy(t.eye).sub(C).multiplyScalar(1 / GIANT);
        const a = Math.exp(7.2 * (1 - smooth(-0.03, 0.145, t.u))) - 1, z = Math.exp(7.2 * smooth(0.82, 0.985, t.u)) - 1; e.addScaledVector(inD, a * AWAY).addScaledVector(outD, z * AWAY).addScaledVector(up, -0.17 * smooth(0.62, 0.8, t.u)).addScaledVector(pd, -0.35 * smooth(0.64, 0.8, t.u));
        born.value = smooth(0.1, 0.2, t.u) * (1 - smooth(0.68, 0.8, t.u));
        U.uNight.value = smooth(0.575, 0.655, t.u); U.uTint.value.x = 1 - 0.25 * U.uNight.value; U.uFlash.value = toVoid ? 0 : 0.9 * bump(0.88, 0.915, 0.93, 0.965, t.u);
        U.uShow.value = smooth(0.005, 0.03, t.u) * (toVoid ? 1 - smooth(0.9, 0.918, t.u) : 1 - smooth(0.955, 0.975, t.u)); o.visible = U.uShow.value > 0;
      });
    }

    // Ice. Every block tumbles on its own; far ones are motes that grow, so none ever arrives.
    const axisS = tr.at(sweep), sw = { value: 0 };
    const tumble = `{ vec3 h = instanceMatrix[3].xyz; float a = fract(sin(dot(h, vec3(12.98, 78.23, 37.7))) * 4375.5), an = kTime * (0.12 + a * 0.5) * (a > 0.5 ? 1.0 : -1.0) + a * 40.0; vec3 k = normalize(vec3(a - 0.4, 0.8, fract(a * 13.0) - 0.5)); float c = cos(an), s = sin(an);
      transformed = transformed * c + cross(k, transformed) * s + k * dot(k, transformed) * (1.0 - c); vec3 on = normal * c + cross(k, normal) * s + k * dot(k, normal) * (1.0 - c); mat3 im = mat3(instanceMatrix); on /= vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])); vNormal = normalize(normalMatrix * im * on);
      float far = length((modelMatrix * vec4(h, 1.0)).xyz - cameraPosition); transformed *= smoothstep(1500.0, 700.0, far) * smoothstep(a * 0.6, a * 0.6 + 0.4, uBorn); vIce = a; }`;
    const iceLook = (v: string, teal = 0.5, cs = 2.3) => ({ rim: 0, grain: 0.45, grainSize: 4, head: 'varying float vIce; uniform float uSw, uBorn; uniform vec3 uSwP, uSwN;', uniforms: { uBorn: born, uSw: sw, uSwP: { value: axisS.p }, uSwN: { value: axisS.fwd } }, vertex: v,
      fragment: `{ vec3 N = inverseTransformDirection(normalize(normal), viewMatrix), V = normalize(vKRay); float lit = smoothstep(-30.0, 30.0, dot(vKW - uSwP, uSwN) - uSw);
        vec3 cq = vKPos * CS + vIce * 30.0; float crack = pow(1.0 - abs(kn(cq + kn(cq * 2.3) * 0.7) * 2.0 - 1.0), 22.0) * smoothstep(0.3, 0.6, kn(cq * 0.7 + 4.0)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.25, 0.75, 0.9) * (0.2 + gl_FragColor.g), crack * 0.7);
        float back = pow(max(dot(V, kSunDir), 0.0), 3.0), fr = pow(1.0 - max(dot(N, -V), 0.0), 3.0); gl_FragColor.rgb += (vec3(0.12, 0.5, 0.62) * back * TEAL * (0.15 + 0.85 * smoothstep(0.35, 0.75, kn(vKPos * CS * 0.74 + vIce * 9.0))) + vec3(1.0, 0.75, 0.5) * back * fr * 1.6 + pow(max(dot(reflect(V, N), kSunDir), 0.0), 60.0) * kSunColor * 1.5) * lit;
        gl_FragColor.rgb *= mix(vec3(0.16, 0.17, 0.34), vec3(1.0), lit); gl_FragColor.rgb += fr * vec3(0.10, 0.09, 0.24) * (1.0 - lit); }`.replace('TEAL', teal.toFixed(2)).replace(/CS/g, cs.toFixed(3)) });
    const ice = sky.matte({}, iceLook(tumble)), still = sky.matte({}, iceLook('vIce = 0.3;'));
    const iceCol = (p: Vector3, n: Vector3) => col('#b8c8d6', '#fff4e6', noise3(p.x * 2, p.y * 2 + n.y, p.z * 2)).lerp(col('#4f93a8', '#c79c86', noise3(p.z * 3, p.x, 5)), 0.35 * noise3(p.y * 4, p.z * 4, p.x));
    const block = (k: number, det: number) => { const f = new Vector3(r.range(0.8, 1.35), r.range(0.55, 0.9), r.range(0.75, 1.1)), cuts = Array.from({ length: 9 }, () => ({ n: new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), d: r.range(0.55, 0.86) }));
      const g = warp(new IcosahedronGeometry(1, det), (p) => { for (const c of cuts) { const x = p.dot(c.n); if (x > c.d) p.addScaledVector(c.n, c.d - x); } p.multiplyScalar(1 + 0.08 * fbm(p.x * 2 + k * 9, p.y * 2, p.z * 2, 3)); p.multiply(f); }); const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose(); return new Shape().add(flat, {}, iceCol).build(); };
    const N = low ? 950 : 1250, mp = tr.at(S_M).p, bp = tr.at(S_B).p;
    for (let k = 0; k < 4; k++) {
      const big = k === 0, list: (Pose & { at: number })[] = [], n = big ? N * 0.1 : N * 0.3;
      for (let i = 0; i < n * 1.5 && list.length < n; i++) {
        const s = r.range(900, 3500), f = tr.at(s), rt = new Vector3(-f.fwd.z, 0, f.fwd.x), near = r() < 0.4, x = r.sign() * (near ? r.range(9, 120) : 40 + 1000 * r() ** 1.6), z = big ? r.range(10, 34) : r.range(0.8, 5) * (r() < 0.2 ? 2 : 1);
        const p = f.p.clone().addScaledVector(rt, x); p.y = yR + (r() - 0.5) * (r() < 0.2 ? 130 : 44); if (tr.dist(p) < z * 1.5 + 6.5 || p.distanceTo(mp) < R0 + z * 2 + 30 || p.distanceTo(bp) < 120 + z) continue; list.push({ p, s: z, r: [r() * 6, r() * 6, r() * 6], at: s });
      }
      const ims = sp.scatter(block(k, big ? 4 : k === 1 ? 2 : 1), ice, list, { reach: 1500, group: 800 }); void ims;
      await ctx.breathe();
    }

    // Pilot lights: brass buoys moored to the ice in pairs mark the one safe thread through.
    { const b = new Shape(), lp: Puff[] = []; for (let s = 700; s < 2220; s += 76) for (const k of [-1, 1]) { if (Math.abs(s - S_B) < 120) continue; const p = tr.off(s, k * 10, 1.6), q = tr.at(s).quat; b.cyl(0.25, 0.5, 2.4, { p, q }, '#c9974a', 8).torus(0.75, 0.13, { p: p.clone().add(new Vector3(0, 1.6, 0)), q }, '#e8c07a', 14).cone(0.6, 1.2, { p: p.clone().add(new Vector3(0, -1.7, 0)), r: [Math.PI, 0, 0] }, '#8a5a34', 8); lp.push({ p: p.clone().add(new Vector3(0, 1.6, 0)), size: 2.6, a: 0.8, color: k > 0 ? '#5affc0' : '#ff6a4a' }); }
      sp.mesh(b.build(), sky.matte({}, { rim: 0.2, rimColor: '#ffd9a0' }), {}, [700, 2220], 1000); puffs(sp, lp, { add: true, near: 0.1, drift: 0, s: [700, 2220], reach: 700 }); }

    // The berg: whole until the train is almost on it, then it parts along a seam of blue light.
    { const f = tr.at(S_B), half = (k: number) => { const g = warp(new IcosahedronGeometry(1, low ? 10 : 15), (p) => { const n = p.clone(); p.multiplyScalar(0.8 + 0.26 * fbm(n.x * 1.7 + 4, n.y * 1.7, n.z * 1.7 + ctx.seed, 4) + 0.18 * ridge(n.x * 2 + 3, n.z * 2 + n.y, 3)); p.x *= 0.95; p.y *= 0.62; p.z *= 1.15; p.multiplyScalar(105); const j = (fbm(p.y * 0.03, p.z * 0.03, 3, 4)) * 15; if (p.x * k < j * k) p.x = j; }); return new Shape().add(g, {}, (p) => { const e = Math.abs(p.x - fbm(p.y * 0.03, p.z * 0.03, 3, 4) * 15); return e < 1 ? '#0a6f9c' : iceCol(p.clone().multiplyScalar(0.02), new Vector3()); }).build(); };
      const inner = sky.matte({}, { ...iceLook('vIce = 0.3;', 0.35, 0.035), fragment: iceLook('', 0.35, 0.035).fragment + `
        { float cutF = smoothstep(0.5, 0.42, vColor.r / max(vColor.b, 0.01)); float lay = kn(vec3(vKPos.z * 0.02, vKPos.y * 0.35 + kn(vKPos * 0.05) * 5.0, 2.0)), vein = pow(1.0 - abs(kn(vKPos * vec3(0.1, 0.07, 0.03) + 7.0) * 2.0 - 1.0), 12.0);
          vec3 deep = mix(vec3(0.0, 0.03, 0.10), vec3(0.01, 0.22, 0.34), lay) + vec3(0.6, 0.95, 1.0) * vein * 0.35 + vec3(0.04, 0.3, 0.36) * exp(-abs(vKPos.y) * 0.04) * 0.45; deep *= 0.65 + 0.7 * kn(vKPos * 0.9) + 0.5 * step(0.86, kn(vKPos * 3.1)); gl_FragColor.rgb = mix(gl_FragColor.rgb, deep, cutF * 0.92); }` });
      const hs: { k: number; m: Mesh }[] = []; for (const k of [-1, 1]) { hs.push({ k, m: sp.mesh(half(k), inner, { p: f.p, q: f.quat }, S_B, 1700) }); await ctx.breathe(); }
      sp.onTick((_, t) => { const o = 3 + 26 * smooth(S_B - 460, S_B - 60, t.s) + 34 * smooth(S_B - 60, S_B + 500, t.s), z = smooth(1700, 1000, S_B - t.s); for (const { k, m } of hs) { m.position.copy(f.p).addScaledVector(f.right, k * o); m.position.y = f.p.y - 4 + k * o * 0.12; m.quaternion.copy(f.quat); m.rotateZ(-k * o * 0.004); m.scale.setScalar(Math.max(0.001, z)); } });
    }
    await ctx.breathe();

    // The shepherd: a cracked moon, and in the crack, the clockwork it keeps the ring by.
    {
      const f = tr.at(S_M), M = f.p.clone(), cutG = `{ vec3 l = vKPos; float e = ${CUT.toFixed(1)} + (kn(l * 0.05) - 0.5) * 9.0; if (abs(l.x) < e) discard; }`;
      const cr: [Vector3, number][] = Array.from({ length: 30 }, () => [new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), r.range(0.06, 0.34)]);
      const g = warp(new SphereGeometry(1, low ? 60 : 96, low ? 40 : 64), (p) => { const n = p.clone().normalize(); let h = 1 + 0.09 * fbm(n.x * 1.6 + 7, n.y * 1.6, n.z * 1.6, 4); for (const [c, w] of cr) { const d = n.distanceTo(c) / w; if (d < 1.5) h += w * 0.2 * (smooth(1.5, 1, d) * smooth(0.65, 1, d) * 0.6 - smooth(1, 0.35, d) * 0.8); } p.copy(n).multiplyScalar(R0 * h); });
      await ctx.breathe();
      const o1 = sp.mesh(new Shape().add(g, {}, (p) => col('#8d8791', '#efe0cc', smooth(0.9, 1.06, p.length() / R0 + 0.05 * fbm(p.x * 0.05, p.y * 0.05, p.z * 0.05, 2)))).build(), sky.matte({}, { ...iceLook('vIce = 0.3;', 0, 0.03), fragment: iceLook('', 0, 0.03).fragment.replace('crack * 0.7', '0.0') + cutG }), { p: M, q: f.quat }, S_M, 3000);
      sp.onTick((_, t) => { const z = Math.max(0.001, smooth(2500, 1500, S_M - t.s) * smooth(1700, 900, t.s - S_M)); o1.scale.setScalar(z); });
      await ctx.breathe();
      // hollow: a geode, violet crystal over gold light
      const glowF = `gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.66, 0.36) * (0.12 + 2.2 * exp(-length(vKPos - uLamp) * 0.028));`, lamp = new Vector3(hand * 62, 4, 0), gu = { uLamp: { value: lamp } };
      const wall = warp(new SphereGeometry(1, 72, 48), (p) => { const n = p.clone().normalize(); p.copy(n).multiplyScalar(HOLLOW * (1 - 0.08 * ridge(n.x * 3 + 2, n.y * 3 + n.z * 3, 3))); });
      await ctx.breathe();
      sp.mesh(new Shape().add(wall, {}, (p) => col('#3a2358', '#9a5aa8', noise3(p.x * 0.06, p.y * 0.06, p.z * 0.06))).build(), sky.matte({ side: BackSide }, { rim: 0, grain: 0.7, grainSize: 5, head: 'uniform vec3 uLamp;', uniforms: gu, fragment: glowF + cutG }), { p: M, q: f.quat }, S_M, 900);
      const rough = new Shape(), brass = new Shape(), lit = new Shape(), lp: Puff[] = [];
      for (const k of [-1, 1]) rough.add(warp(new RingGeometry(HOLLOW - 12, R0 + 2, 72, 5), (p) => { p.z = 3 * fbm(p.x * 0.05, p.y * 0.05, k, 3); }), { p: [k * (CUT + 1), 0, 0], r: [0, k * -Math.PI / 2, 0] }, (p) => col('#5a4a66', '#d8c4c8', smooth(HOLLOW, R0, Math.hypot(p.y, p.z)) * 0.8 + 0.3 * noise3(p.x, p.y * 0.1, p.z * 0.1)));
      // the cut faces are inhabited too: rooms, ladders and violet seams go by at arm's length
      for (const k of [-1, 1]) for (const e of [-1, 1]) for (let i = 0; i < 7; i++) for (let j = -3; j <= 4; j++) { if (r() < 0.4) continue; const z = e * (134 + i * 5.4), y = j * 6.4 + 3; lit.box(0.6, 2.6, 1.7, { p: [k * (CUT + 1.6), y, z] }, r.pick(['#ffb45a', '#ff8a4a', '#ffd08a', '#8af0e0'])); brass.box(2, 0.35, 4.4, { p: [k * (CUT + 0.4), y - 1.9, z] }, '#c9974a').box(0.16, 0.16, 4.4, { p: [k * (CUT - 0.5), y - 0.6, z] }, '#e8c07a'); if (r() < 0.3) for (let q = 0; q < 12; q++) brass.box(0.14, 0.14, 0.9, { p: [k * (CUT + 0.6), y - 1.7 + q * 0.53, z + 2.6] }, '#e8c07a'); }
      const face = sky.matte({ side: DoubleSide }, { rim: 0, grain: 0.7, grainSize: 4, head: 'uniform vec3 uLamp;', uniforms: gu, fragment: `{ float v = pow(1.0 - abs(kn(vKPos * vec3(0.2, 0.09, 0.05) + kn(vKPos * 0.16) * 2.0) * 2.0 - 1.0), 34.0) * smoothstep(0.42, 0.7, kn(vKPos * 0.07 + 5.0)), st = kn(vec3(1.0, length(vKPos.yz) * 0.5, 3.0)); gl_FragColor.rgb *= 0.55 + 0.6 * st; gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.30, 0.10, 0.42), v * 0.8) + vec3(0.22, 0.09, 0.32) * v * 0.5; } ` + glowF }); sp.mesh(rough.build(), face, { p: M, q: f.quat }, S_M, 900);
      const cry = new Shape().cyl(0.62, 0.95, 1.5, { p: [0, 0.4, 0] }, (p) => col('#1c0c30', '#c878c8', smooth(-0.3, 1.2, p.y)), 6).cone(0.62, 0.7, { p: [0, 1.5, 0] }, (p) => col('#c878c8', '#ffd6f4', smooth(1.15, 1.8, p.y)), 6).cyl(0.3, 0.45, 1, { p: [0.75, 0.2, 0.2], r: [0, 0, -0.5] }, (p) => col('#1c0c30', '#d88ad0', smooth(-0.3, 0.7, p.y)), 5).cone(0.3, 0.4, { p: [1.08, 0.8, 0.2], r: [0, 0, -0.5] }, '#ffc8f0', 5).build(), cl: Pose[] = [];
      for (let i = 0; i < (low ? 70 : 140); i++) { const n = new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(); if (Math.abs(n.x) < 0.27) continue; const tight = n.clone().multiplyScalar(HOLLOW).distanceTo(lamp) < 112, size = tight ? r.range(4, 6.5) : r.range(6, 13), foot = n.clone().multiplyScalar(HOLLOW * 0.98);
        // a druse: one tall crystal and a ruff of leaning ones from the same root
        for (let k = 0; k < 5; k++) { const t = new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).cross(n).normalize(), z = size * (k ? r.range(0.4, 0.75) : 1), dirn = n.clone().negate().addScaledVector(t, k ? r.range(0.5, 1.1) : 0.12).normalize(); cl.push({ p: foot.clone().addScaledVector(t, k ? size * 0.5 : 0).applyQuaternion(f.quat).add(M), q: new Quaternion().setFromUnitVectors(up, dirn.applyQuaternion(f.quat)), s: [z * 0.6, z * 1.5, z * 0.6] }); } }
      sp.scatter(cry, sky.matte({ flatShading: true }, { rim: 0.6, rimColor: '#ffb0e0', glowVertex: 0.05, head: 'uniform vec3 uL2;', uniforms: { uL2: { value: lamp.clone().applyQuaternion(f.quat).add(M) } }, fragment: 'gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.7, 0.4) * 1.6 * exp(-length(vKW - uL2) * 0.02);' }), cl.map((c) => ({ ...c, at: S_M })), { reach: 900 });
      await ctx.breathe();
      // galleries, stairs and lit rooms cut in the far wall
      for (const k of [-1, 1]) for (let a = 0; a < 5; a++) { const y = -52 + a * 25, R1 = Math.sqrt(HOLLOW ** 2 - y * y) * 0.9; for (let i = -11; i <= 11; i++) { const t = i * 0.105, x = k * Math.cos(t) * R1, z = Math.sin(t) * R1; if (Math.abs(x) < CUT + 14) continue; brass.box(4, 0.9, R1 * 0.11, { p: [x, y - 5, z], r: [0, -t * k, 0] }, '#c9974a').box(0.5, 9, 0.5, { p: [x - k * 1.5, y - 1, z] }, '#8a5a34'); if (r() < 0.55) lit.box(0.6, 4.6, 3, { p: [x + k * 3, y - 1, z], r: [0, -t * k, 0] }, r.pick(['#ffb45a', '#ff8a4a', '#8af0e0'])); if (i % 5 === 0) lp.push({ p: new Vector3(x - k * 2, y + 1, z).applyQuaternion(f.quat).add(M), size: 4, a: 0.22, color: '#ff9a4a' }); } }
      await ctx.breathe();
      const X = lamp.x; brass.cyl(2.6, 7, 72, { p: [X, -46, 0] }, '#a8723f', 14).cyl(16, 20, 5, { p: [X, -84, 0] }, '#8a5a34', 20); for (let i = 0; i < 4; i++) brass.torus(5 - i * 0.5, 1, { p: [X, -74 + i * 17, 0], r: [Math.PI / 2, 0, 0] }, '#e8c07a', 20);
      const bm = sky.matte({}, { rim: 0.5, rimColor: '#ffd9a0', grain: 0.2, head: 'uniform vec3 uLamp;', uniforms: gu, fragment: glowF }), lm = sky.matte({}, { rim: 0, glowVertex: 1.8 });
      sp.mesh(brass.build(), bm, { p: M, q: f.quat }, S_M, 900); sp.mesh(lit.build(), lm, { p: M, q: f.quat }, S_M, 900);
      // the orrery itself: the giant outside, in glass and brass, with every moon on an arm
      const c0 = lamp.clone().applyQuaternion(f.quat).add(M), at = (o: Mesh) => { o.position.copy(c0); return o; };
      const core = at(sp.mesh(new Shape().add(new SphereGeometry(13, 32, 24), {}, (p) => { const b = noise3(p.y * 0.5, 1, 1); return b < 0.42 ? '#1f8a8c' : b < 0.6 ? '#ffe2b0' : '#f0723a'; }).build(), lm, {}, S_M, 900));
      const rs = new Shape(); for (const [a, b, c] of [[17, 21, '#ffd9a0'], [22, 24.4, '#c98a5a'], [26, 32, '#e8c8a0'], [33, 34, '#7fb8c4']] as [number, number, string][]) rs.add(new RingGeometry(a, b, 72, 1), { r: [-Math.PI / 2, 0, 0] }, c); for (let i = 0; i < 120; i++) { const a = r() * 6.28, d = r.range(24, 33); rs.box(0.6, 0.6, 0.6, { p: [Math.cos(a) * d, r.range(0, 0.8), Math.sin(a) * d], r: [a, a, 0] }, '#ffffff'); }
      const disc = at(sp.mesh(rs.build(), sky.matte({ side: DoubleSide }, { rim: 0, glowVertex: 0.75 }), {}, S_M, 900));
      const hoops = [0, 1, 2].map((i) => { const s = new Shape().torus(38 + i * 4.4, 0.8, {}, '#e0ac5c', 72); for (let k = 0; k < 24; k++) { const a = k * 0.2618, d = 38 + i * 4.4; s.box(0.7, 2.6, 1.8, { p: [Math.cos(a) * d, Math.sin(a) * d, 0], r: [0, 0, a - Math.PI / 2] }, '#ffd98a'); } const ma = i * 2, d = 38 + i * 4.4; s.ball(2.4 + i * 0.5, { p: [Math.cos(ma) * d, Math.sin(ma) * d, 0] }, ['#d8e6ff', '#ff9a6a', '#9af0d8'][i], 2); return at(sp.mesh(s.build(), sky.matte({}, { rim: 0.5, rimColor: '#ffd9a0', glowVertex: 0.45 }), {}, S_M, 900)); });
      // Second-ride secret: on the model's ring runs a model train, exactly as far along as you are.
      const tn = new Shape(); for (let i = 0; i < 5; i++) { const a = -i * 0.075; tn.box(0.9, 0.9, 1.6, { p: [Math.cos(a) * 25, 0.8, -Math.sin(a) * 25], r: [0, a, 0] }, i ? '#ffe9b0' : '#ff5a3a'); } const toy = at(sp.mesh(tn.build(), lm, {}, S_M, 900));
      lp.push({ p: c0, size: 44, a: 0.5, color: '#ff8a3a' }); puffs(sp, lp, { add: true, near: 0.05, drift: 0, s: S_M, reach: 700 });
      sp.onTick((_, t) => { const w = t.time; core.rotation.y = w * 0.4; disc.quaternion.copy(f.quat); disc.rotateX(0.3); disc.rotateY(w * 0.12); toy.quaternion.copy(f.quat); toy.rotateX(0.3); toy.rotateY(((t.s - S_M) / 170) * -hand); hoops.forEach((h, i) => { h.quaternion.copy(f.quat); h.rotateX(0.5 + i * 0.5 + w * (0.16 - i * 0.05)); h.rotateY(w * (0.22 + i * 0.08) * (i & 1 ? -1 : 1)); }); });
    }
    await ctx.breathe();
    sp.onTick((_, t) => { sw.value = lerp(-2600, 2600, smooth(0.555, 0.66, t.u)); });

    motes(sp, { count: low ? 260 : 520, size: 0.055, color: '#fff2e0', color2: '#a8e6ff', box: 80, twinkle: 0.8, opacity: (u) => bump(0.2, 0.28, 0.72, 0.84, u), drift: [0.2, 0.1, 0.1], add: true });
    Score.for(sp, { root: 43, scale: [0, 2, 3, 7, 9, 10, 12].map((x, i) => (i === 6 ? 14 : x)), chords: [0, 2, 5, 3, 0, 1], tempo: 66, tune: [[4, 3], [3, 1], [5, 4], [2, 2], [3, 2], [0, 5], [null, 3]], echo: 0.62,
      keys: [{ u: 0, pad: 0.3, bright: 0.3 }, { u: 0.08, bell: 0.4, pad: 0.4, bright: 0.45 }, { u: 0.16, choir: 0.9, bass: 1, pad: 0.8, rumble: 0.4, bright: 0.8 }, { u: 0.27, pluck: 0.7, bell: 0.8, bass: 0.5, hiss: 0.4, bright: 0.85 }, { u: 0.39, pluck: 0.8, bell: 0.7, drum: 0.7, rumble: 0.7, bass: 0.6, bright: 0.7 }, { u: 0.48, pluck: 0.5, bell: 0.8, pad: 0.5, bright: 0.7 }, { u: 0.54, bell: 1, pluck: 0.9, lead: 0.5, pad: 0.5, bright: 0.9 }, { u: 0.62, bass: 0.9, rumble: 0.5, pad: 0.3, bright: 0.25 }, { u: 0.7, choir: 0.9, lead: 0.9, bass: 0.8, rumble: 0.7, pad: 0.7, bright: 0.65 }, { u: 0.88, choir: 0.8, lead: 0.7, bell: 0.5, pad: 0.7, bright: 0.8 }, { u: 1, pad: 0.3, bright: 0.3 }] });
    return sp;
  },
};
export default def;
