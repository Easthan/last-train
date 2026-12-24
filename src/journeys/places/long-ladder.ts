// The Long Ladder: somebody moored the moon. The train climbs its anchor chain from the rain to the dark.
import { BackSide, CatmullRomCurve3, Color, CustomBlending, Mesh, Quaternion, Matrix4, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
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

const A = 62, B = 56, T = 20, PITCH = 2 * (A + B) - 2 * T, RAD = 150, MOON = 250, CAVE = 118;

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
    vec3 hc = mix(air * 0.8, dawn, tw * 0.8 + 0.2 * pow(toSun, 4.0)) * (0.10 + L * 0.8 + tw * 0.7) + vec3(0.30, 0.0, 0.22) * tw * (1.0 - tw) * 2.0 * (1.0 - smoothstep(0.004, 0.03, uH));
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
    const r = rng(ctx.seed + 31), hand = r.sign(), low = ctx.quality === 'low', K = hand / RAD;
    const tr = steer([[0, 0, 0, 0], [90, 0, 0, 0], [260, K, 19, 7 * hand], [2060, K, 21, 7 * hand], [2220, -K, 21, -5 * hand], [2700, -K, 21, 9 * hand], [3620, -K, 21, 9 * hand], [3800, 0, 21, 8 * hand], [4010, 0, 21, 8 * hand], [4230, 0, 0, 0], [5040, 0, 0, 0]]);
    const L = tr.length, cross = tr.at(2140), S_M = 4505, moon = tr.at(S_M), dir = moon.fwd.clone();
    const ctr = (s: number, k: number) => { const f = tr.at(s); return f.p.addScaledVector(new Vector3(-f.fwd.z, 0, f.fwd.x).normalize(), k * RAD).setY(0); };
    const C1 = ctr(1200, -hand), C2 = ctr(3000, hand), y1 = tr.at(3560).p.y, side = new Vector3(-dir.z, 0, dir.x);
    const v = (c: Vector3, y: number) => c.clone().setY(y), yc = cross.p.y + 2;
    const hitch = moon.p.clone().addScaledVector(dir, -MOON * 0.72).addScaledVector(side, hand * MOON * 0.5).add(new Vector3(0, -MOON * 0.42, 0));
    const axis = new CatmullRomCurve3([v(C1, -420), v(C1, -100), v(C1, yc - 330), cross.p.clone().setY(yc), v(C2, yc + 330), v(C2, y1 - 160), v(C2, y1 + 20).addScaledVector(dir, 70), hitch.clone().addScaledVector(dir, -170).add(new Vector3(0, -110, 0)), hitch.clone().addScaledVector(dir, 40).add(new Vector3(0, 30, 0))], false, 'centripetal');
    axis.arcLengthDivisions = 600;
    // The sun comes up on the outside of the last turn and rides beside the window to the moon.
    const late = tr.at(3760), sunTo = late.fwd.clone().multiplyScalar(0.45).addScaledVector(new Vector3(-late.fwd.z, 0, late.fwd.x), -hand * 0.9).setY(0).normalize();
    const sun = (e: number): [number, number, number] => { const a = e * Math.PI / 180; return [sunTo.x * Math.cos(a), Math.sin(a), sunTo.z * Math.cos(a)]; };
    const back: [number, number, number] = [-dir.x, 0.02, -dir.z], in0 = (S_M - MOON + 14) / L, out0 = (S_M + MOON - 10) / L;
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.075, top: '#a9b4d2', horizon: '#e9d3d2', bottom: '#b9bccb', fog: 0.0068, sun: sun(4), hemi: 1.4, hemiSky: '#d8dcf4', hemiGround: '#a98f9a', sunLight: 1.2, sunColor: '#ffb38a' },
        { u: 0.15, top: '#5a72b4', horizon: '#ffc3a4', bottom: '#8f8fb4', glow: '#ff9a62', glowSize: 5, glowAmount: 0.55, fog: 0.0013, mist: 0.004, mistY: 130, mistFall: 50, clouds: 0.4, stars: 0, disc: 0, sun: sun(3), sunLight: 2.3, sunColor: '#ffa878', hemi: 1.05, hemiSky: '#a9b8ea', hemiGround: '#8a6f8c' },
        { u: 0.3, top: '#2b4698', horizon: '#f7a58c', bottom: '#5b6498', fog: 0.0005, mist: 0.0015, clouds: 0.55, stars: 0.1, sunLight: 1.9, hemi: 0.95 },
        { u: 0.44, top: '#0d1c57', horizon: '#c9708a', bottom: '#2c3a78', glowAmount: 0.4, fog: 0.00016, mist: 0, clouds: 0.15, stars: 0.55, sun: sun(-4), sunLight: 1.0, sunColor: '#ff9a86', hemi: 0.85, hemiSky: '#7f93dd', hemiGround: '#5a4b7c' },
        { u: 0.57, top: '#03061c', horizon: '#1c2560', bottom: '#0a1238', glowAmount: 0.12, fog: 0.00002, clouds: 0, stars: 1, sun: sun(-15), sunLight: 0.5, sunColor: '#ff8a70', hemi: 0.75, hemiSky: '#6f86d8', hemiGround: '#3c4a8a' },
        { u: 0.665, top: '#02030c', horizon: '#050818', bottom: '#02030a', glowAmount: 0, fog: 0, sun: sun(-16.5), sunLight: 0.3, hemi: 0.75 },
        { u: 0.7, sun: sun(-14.2), sunLight: 1.2, sunColor: '#ff7a3a' },
        { u: 0.745, sun: sun(-12.4), sunLight: 5, sunColor: '#ffb066', disc: 1.2, hemi: 0.5, hemiSky: '#6a7cc0', hemiGround: '#5a5f96' },
        { u: in0 - 0.004, top: '#02030a', horizon: '#02030a', bottom: '#02030a', sun: sun(-7), sunLight: 5, sunColor: '#ffd9a8', hemi: 0.4 },
        { u: in0 + 0.012, sun: [side.x * hand * -0.6, 0.55, side.z * hand * -0.6] as [number, number, number], sunLight: 1.7, sunColor: '#ffb070', disc: 0, hemi: 0.6, hemiSky: '#a87a58', hemiGround: '#6a3c34', stars: 1 },
        { u: out0 - 0.012, sunLight: 0.6, hemi: 0.8 },
        { u: out0, sunLight: 1, hemi: 0.35, hemiSky: '#8ea0d0', hemiGround: '#30344a' },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ].map((k) => (k.u > 0.95 ? { ...k, sun: back } : k)),
      speed: [[0, 48], [0.1, 62], [0.3, 82], [0.62, 86], [0.8, 78], [0.86, 48], [0.92, 46], [1, 62]],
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
        const u = t.u, h = 0.0022 * Math.exp(2.7 * smooth(0.12, 0.72, u) + 0.3 * smooth(0.66, 0.84, u)); U.uH.value = h;
        U.uShow.value = smooth(0.13, 0.22, u) * (u < in0 + 0.03 ? 1 : 0); U.uGold.value = bump(0.675, 0.745, 0.95, 0.99, u); U.uAur.value = bump(0.52, 0.6, 0.7, 0.77, u);
        U.uEye2.value.set(t.pos.x * 3e-6 + u * 0.01, 0, t.pos.z * 3e-6); U.uStorm.value.set(st.x * (h * 1.9 + 0.01), 1, st.z * (h * 1.9 + 0.01)); o.visible = U.uShow.value > 0;
      });
    }

    // The chain. Iron with moss and rain below, then frost, then bare gold where the sun has never been stopped.
    const mid = axis.getLength(), pts: Vector3[] = [];
    for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(new Vector3(Math.cos(a) * B, Math.sin(a) * B + Math.sign(Math.sin(a)) * A * smooth(0, 0.2, Math.abs(Math.sin(a))), 0)); }
    pts.push(pts[0].clone());
    const linkGeo = await (async () => {
      const s = new Shape(); s.add(tube(pts, (t, a) => T * (1 + 0.05 * Math.cos(a * 4) + 0.03 * fbm(t * 30, a, 2, 2)), { seg: low ? 72 : 112, ring: low ? 12 : 18 }), {}, '#8b8f99');
      await ctx.breathe();
      // forged bands, rivets and a real ladder up each side: rungs a person could climb
      for (const x of [-B, B]) { for (const y of [-52, 0, 52]) { s.torus(T + 1.2, 2.2, { p: [x, y, 0], r: [Math.PI / 2, 0, 0] }, '#6e6a70', 22); for (let k = 0; k < 10; k++) { const a = k * 0.628; s.box(2, 1.6, 2, { p: [x + Math.cos(a) * (T + 2.6), y, Math.sin(a) * (T + 2.6)], r: [0, -a, 0] }, '#b9a684'); } }
        for (const z of [-1, 1]) { const X = x + Math.sign(x) * 3; for (const w of [-2.2, 2.2]) s.box(0.5, 124, 0.5, { p: [X + w, 0, z * (T + 3.4)] }, '#c79a5a'); for (let y = -60; y <= 60; y += 4) s.box(4.4, 0.45, 0.45, { p: [X, y, z * (T + 3.4)] }, '#e0b56c'); } }
      return s.build();
    })();
    await ctx.breathe();
    const metal = sky.matte({}, { rim: 0.5, grain: 0.75, grainSize: 5, grainY: 0.5, uniforms: { uY0: { value: tr.at(900).p.y }, uY1: { value: tr.at(2700).p.y }, uGold: U.uGold },
      head: 'uniform float uY0, uY1, uGold;', fragment: `{
        vec3 N = inverseTransformDirection(normalize(normal), viewMatrix); float n = kfbm(vKW * 0.03), n2 = kn(vKW * vec3(0.25, 0.04, 0.25));
        float hi = smoothstep(uY0, uY1, vKW.y + (n - 0.5) * 320.0); float lum = dot(gl_FragColor.rgb, vec3(0.33));
        vec3 rust = gl_FragColor.rgb * mix(vec3(1.0, 0.62, 0.42), vec3(0.62, 0.8, 0.86), smoothstep(0.38, 0.6, n)) * (0.75 + 0.6 * n2);
        rust = mix(rust, lum * vec3(0.55, 0.95, 0.35), smoothstep(0.15, 0.7, N.y + (n - 0.45) * 1.6) * 0.85 * (1.0 - hi));
        vec3 gold = lum * vec3(1.5, 1.05, 0.55); vec3 R = reflect(normalize(vKRay), N); gold += vec3(1.0, 0.62, 0.28) * kSunColor * pow(max(dot(R, kSunDir), 0.0), 9.0) * 0.9 * uGold + kSky(R) * 0.35;
        gl_FragColor.rgb = mix(rust, gold, hi);
        float fr = smoothstep(0.52, 0.66, kfbm(vKW * vec3(0.09, 0.05, 0.09)) + N.y * 0.16) * smoothstep(uY0 - 50.0, uY0 + 350.0, vKW.y) * smoothstep(uY1 + 500.0, uY1, vKW.y); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.62, 0.74, 0.95) * (0.3 + lum * 1.8), fr * 0.8); }` });
    await ctx.breathe();
    const links: (Pose & { q: Quaternion; p: Vector3; y: number })[] = [];
    { let best = 0, bd = 1e9; for (let i = 0; i <= 800; i++) { const d = axis.getPointAt(i / 800).distanceTo(v(cross.p, yc)); if (d < bd) { bd = d; best = i / 800; } }
      const i0 = -Math.floor((best * mid) / PITCH), i1 = Math.floor(((1 - best) * mid) / PITCH), flat = new Vector3(cross.fwd.x, 0, cross.fwd.z).normalize();
      for (let i = i0; i <= i1; i++) {
        if (axis.getPointAt(best + (i * PITCH) / mid).distanceTo(moon.p) < MOON * 0.92) continue;
        const t = best + (i * PITCH) / mid, y = axis.getTangentAt(t), z = flat.clone().addScaledVector(y, -flat.dot(y)).normalize(), x = new Vector3().crossVectors(y, z);
        const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)); if (i & 1) q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)); links.push({ p: axis.getPointAt(t), q, y: i });
      } }
    for (const m of sp.scatter(linkGeo, metal, links)) sp.onTick((_, t) => { m.visible = t.u < 0.955; });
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
    sp.mesh(town.build(), plain, {}, [200, 2100], 900); sp.mesh(win.build(), glow, {}, [200, 2100], 900);
    // lamps must die in the mist, not whiten it
    { const m = puffs(sp, lamps, { add: true, near: 0.1, drift: 0, s: [200, 2100], reach: 900 }).material as ShaderMaterial; m.fragmentShader = m.fragmentShader.replace('vec4(col, a)', 'vec4(col, a * (1.0 - kFogAmount(vKRay, cameraPosition.y)))'); }
    await ctx.breathe();

    // Two cloud decks with their tops in the dawn. The train comes up through both.
    const cm = cloudMat(sp, { lit: '#ffd9c8', shade: '#6d78b4', glow: 0.8 });
    const decks: Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const list: Pose[] = [], n = low ? 22 : 30;
      for (let i = 0; i < n; i++) { const deck = i % 3 ? 0 : 1, a = r() * 6.28, d = (deck ? 260 : 210) + Math.sqrt(r()) * 1900, z = r.range(50, 110) * (1 + d / 1500), p = new Vector3(C1.x + Math.cos(a) * d, (deck ? 520 : 165) + r.range(-30, 20), C1.z + Math.sin(a) * d); if (tr.dist(p) < z * 1.7 + 10) continue; list.push({ p, s: [z * 1.5, z * (deck ? 0.45 : 0.75), z * 1.2], r: [0, r() * 6, 0] }); }
      decks.push(...sp.scatter(cloudGeo(ctx.seed + k, low ? 5 : 8, 0.3), cm, list));
      await ctx.breathe();
    }
    // Past the second deck the world falls away faster than the train climbs: the clouds sink into the painted planet.
    sp.onTick((_, t) => { const k = smooth(0.38, 0.62, t.u), w = 1 + k * 2.2; for (const d of decks) { d.visible = k < 0.96; d.scale.set(w, 1 - k * 0.8, w); d.position.set(-C1.x * (w - 1), -k * k * 5200, -C1.z * (w - 1)); d.updateMatrixWorld(); } });
    const veil: Puff[] = [];
    for (let s = 60; s < 760; s += 26) veil.push({ p: tr.off(s, r.sign() * r.range(20, 60), r.range(-18, 16)), size: r.range(18, 34), a: 0.32 });
    for (let s = 1360; s < 1700; s += 26) veil.push({ p: tr.off(s, r.sign() * r.range(26, 70), r.range(-26, 6)), size: r.range(20, 40), a: 0.3 });
    puffs(sp, veil, { s: [0, 1700], reach: 300, color: '#ffe9e2', shade: '#8490c4' });

    // The moon, small enough to be owned: cratered, moored by an iron eye, hollow.
    {
      const first = sp.scene.children.length, M = moon.p.clone(), hole = `{ vec3 h = vKPos - uDir * dot(vKPos, uDir); if (length(h - vec3(0.0, 2.2, 0.0)) < 9.5) discard; }`, un = { uDir: { value: dir } }, craters: [Vector3, number][] = [];
      for (let i = 0; i < 46; i++) craters.push([new Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), r.range(0.05, 0.3) * r()]);
      const g = warp(new SphereGeometry(1, low ? 72 : 110, low ? 48 : 74), (p) => { const n = p.clone().normalize(); let h = 1 + 0.05 * fbm(n.x * 2.2, n.y * 2.2, n.z * 2.2 + ctx.seed, 5); for (const [c, w] of craters) { const d = n.distanceTo(c) / w; if (d < 1.6) h += w * 0.24 * (smooth(1.6, 1, d) * smooth(0.6, 1, d) * 0.6 - smooth(1, 0.3, d) * 0.75); } p.copy(n).multiplyScalar(MOON * h); });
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
      for (const o of [-MOON * 1.0, MOON * 1.0]) { s.torus(11.5, 2, { p: R(o), q: face }, '#d9a860', 36).torus(15, 1.4, { p: R(o * 0.985), q: face }, '#8a6f52', 36); }
      sp.mesh(s.build(), metal, {}, S_M, 3300);
      const body = new Shape(), light = new Shape(), lp: Puff[] = [];
      body.add(tube([R(-MOON * 1.06), R(-MOON * 0.6), R(-CAVE * 0.93)], () => 10, { seg: 10, ring: 14, inside: true }), {}, '#5c4a48').add(tube([R(CAVE * 0.93), R(MOON * 0.6), R(MOON * 1.06)], () => 10, { seg: 10, ring: 14, inside: true }), {}, '#3c3338');
      for (let o = -MOON; o < MOON * 0.72; o += 17) { if (Math.abs(o) < CAVE - 4) continue; body.torus(9.6, 0.5, { p: R(o), q: face }, '#c08e4e', 24); for (const k of [-1, 1]) light.ball(0.5, { p: R(o).addScaledVector(side, k * 7.6).add(new Vector3(0, 3.6, 0)) }, '#ffb558', 1); }
      // the cavern, ribbed like the inside of a bell
      const cave = warp(new SphereGeometry(1, 72, 44), (p) => { const n = p.clone().normalize(), a = Math.atan2(n.z, n.x); p.copy(n).multiplyScalar(CAVE * (1 + 0.05 * Math.pow(Math.abs(Math.cos(a * 8)), 6) + 0.09 * fbm(n.x * 4, n.y * 4, n.z * 4, 3))); if (p.y < -44) p.y = -44 + (p.y + 44) * 0.05; });
      await ctx.breathe();
      sp.mesh(new Shape().add(cave, {}, (p) => col('#6a4a46', '#c08a5e', smooth(60, -44, p.y) * 0.8 + 0.3 * noise3(p.x * 0.05, p.y * 0.05, p.z * 0.05))).build(), sky.matte({ side: BackSide }, { rim: 0, grain: 0.6, grainSize: 5, head: 'uniform vec3 uDir;', uniforms: un, fragment: `gl_FragColor.rgb += vColor.rgb * vec3(1.0, 0.6, 0.3) * (0.10 + 1.5 * exp(-length(vKPos - vec3(0.0, -24.0, 0.0)) * 0.02)); ${hole}` }), { p: M }, S_M, 700);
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
      for (let f = 0; f < 5; f++) for (let i = -9; i <= 9; i++) { const y = -34 + f * 17, R0 = Math.sqrt(CAVE * CAVE - y * y) * 0.95, a = i * 0.105, p = M.clone().addScaledVector(side, -hand * Math.cos(a) * R0).addScaledVector(dir, Math.sin(a) * R0).add(new Vector3(0, y, 0)), q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), M.clone().setY(p.y).sub(p).normalize()); body.box(11, 0.8, 7, { p: p.clone().add(new Vector3(0, -5, 0)), q }, '#c08e4e').box(0.7, 11, 0.7, { p, q }, '#8a5a34'); if (r() < 0.75) light.box(3.4, 6, 0.5, { p: p.clone().add(new Vector3(0, 0, 0)), q }, r.pick(['#ffb050', '#ff8a4a', '#ffd080'])); if (i % 4 === 0) lp.push({ p, size: 7, a: 0.22, color: '#ff8a3a' }); }
      for (let i = 0; i < 6; i++) lp.push({ p: cp.clone().add(new Vector3(Math.cos(i) * 52, 9, Math.sin(i) * 52)), size: 7, a: 0.3, color: '#ff8a3a' });
      await ctx.breathe();
      // lanterns let down on long cords, one for every link hauled in
      for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r.range(0.06, 0.8)) * CAVE, p = M.clone().add(new Vector3(Math.cos(a) * d, r.range(8, 46), Math.sin(a) * d)); if (tr.dist(p) < 9 || p.distanceTo(v(cp, p.y)) < 40) continue; const top = p.clone(); top.y = M.y + Math.sqrt(Math.max(0, CAVE * CAVE - d * d)); body.beam(p, top, 0.22, '#3a2622'); light.sphere(1.5, { p, s: [1, 1.35, 1] }, r.pick(['#ffb050', '#ff7a4a', '#ffd890']), 8, 6); if (i % 3 === 0) lp.push({ p, size: 7, a: 0.28, color: '#ff8a3a' }); }
      // the deck the train crosses on
      body.box(9, 1.2, CAVE * 1.96, { p: M.clone().add(new Vector3(0, -1, 0)), q: face }, '#6e4a3a'); for (let o = -90; o <= 90; o += 22) body.beam(R(o).add(new Vector3(0, -3.6, 0)), R(o).add(new Vector3(0, -46, 0)), 2, '#7a5238');
      sp.mesh(body.build(), warm, {}, S_M, 700); sp.mesh(light.build(), glow, {}, S_M, 700); puffs(sp, lp, { add: true, near: 0.1, drift: 0, s: S_M, reach: 260 });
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
