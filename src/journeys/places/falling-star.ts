// Falling Star: the train falls with a broken comet, burns, and comes out of the fire into silence over a country at dusk.
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, IcosahedronGeometry, Mesh, Quaternion, ShaderMaterial, SphereGeometry, Vector3, Vector4 } from 'three';
import { bump, cloudGeo, cloudMat, col, fbm, flock, lerp, motes, noise3, PassageDef, Pose, Puff, puffs, rng, Score, seam, sheet, Shape, smooth, Space, Track, warp } from '../kit';

// The country below, drawn by rays: a real distance down, with a horizon that curves while the train is still high.
const HEAD = /* glsl */ `
uniform vec3 uCam, uLand; uniform float uR, uAlt, uShow, uDawn, uFire, uWake; uniform vec4 uHit[4];
float bed(vec2 p) { return kn(vec3(p * 0.9, 1.0)) * 0.55 + kn(vec3(p * 2.3 + 5.0, 2.0)) * 0.28 + kn(vec3(p * 6.1, 3.0)) * 0.12; }
float river(vec2 p, float w) { vec2 q = p + (vec2(kn(vec3(p * 0.8, 5.0)), kn(vec3(p * 0.8 + 9.0, 6.0))) - 0.5) * 1.5 + (vec2(kn(vec3(p * 3.1, 7.0)), kn(vec3(p * 3.1 + 3.0, 8.0))) - 0.5) * 0.34; float n = kn(vec3(q * vec2(0.62, 1.25), 4.0)) * 2.0 - 1.0; return smoothstep(w, w * 0.45, abs(n)); }`;
const MAIN = /* glsl */ `
  vec3 d = normalize(vKRay); float R = uR, H = uAlt, toSun = max(dot(d, kSunDir), 0.0);
  float b = (R + H) * -d.y, c = 2.0 * R * H + H * H, disc = b * b - c;
  if (disc > 0.0 && d.y < 0.0) {
    float t = b - sqrt(disc); vec3 up = normalize(vec3(d.x * t, R + H + d.y * t, d.z * t)); vec2 g = d.xz * t; vec2 p = g * 0.16 + uCam.xz * 0.16 + uLand.xy;
    float mu = max(dot(up, -d), 0.0), foot = t * 0.0024 / max(mu, 0.06) * 0.16;
    float e = bed(p), e2 = bed(p + kSunDir.xz * 0.05), fine = (kn(vec3(p * 17.0, 3.0)) - 0.5) * smoothstep(0.12, 0.02, foot); e += fine * 0.07; float sea = smoothstep(0.468, 0.452, e);
    float r1 = river(p, 0.055 + 0.09 * smoothstep(0.58, 0.47, e)), r2 = river(p * 2.7 + 20.0, 0.10) * smoothstep(0.60, 0.50, e) * smoothstep(0.16, 0.04, foot), wet = max(sea, max(mix(r1, 0.45 * smoothstep(0.62, 0.5, e), smoothstep(0.05, 0.2, foot)), r2 * 0.9)); 
    vec3 sun = kSunColor * uDawn; float shade = clamp(0.55 + (e - e2) * 7.0, 0.0, 1.3), hill = smoothstep(0.56, 0.75, e);
    vec3 land = mix(vec3(0.012, 0.045, 0.055), vec3(0.06, 0.04, 0.11), hill) * (0.8 + fine * 1.6); land = mix(land, vec3(0.30, 0.20, 0.26), smoothstep(0.72, 0.84, e + fine * 0.2)); 
    float fields = kh(vec3(floor(p * 11.0 + kn(vec3(p * 5.0, 2.0))), 3.0)); land *= 0.88 + 0.3 * fields * smoothstep(0.09, 0.02, foot) * (1.0 - hill); land *= 0.55 + shade * sun * 1.1;
    vec3 N = normalize(up + vec3(kn(vec3(p * 60.0, kTime * 0.4)) - 0.5, 0.0, kn(vec3(p * 60.0 + 9.0, kTime * 0.4)) - 0.5) * 0.10 * smoothstep(0.05, 0.005, foot)), Rf = reflect(d, N); Rf.y = abs(Rf.y); float F = 0.34 + 0.66 * pow(1.0 - max(dot(N, -d), 0.0), 3.0);
    vec3 water = mix(vec3(0.012, 0.035, 0.07), kSky(Rf) * 1.05, F) + sun * (pow(max(dot(Rf, kSunDir), 0.0), 60.0) * 2.6 + pow(max(dot(Rf, kSunDir), 0.0), 7.0) * 0.30);
    vec3 o = mix(land, water, wet); o += vec3(1.0, 0.55, 0.3) * sun * smoothstep(0.0, 0.5, wet) * (1.0 - wet) * 0.10;
    // villages along the water; they light one after another as the star goes over
    float shore = smoothstep(0.62, 0.48, e) * (1.0 - wet), hood = smoothstep(0.50, 0.66, kn(vec3(p * 1.9 + 30.0, 5.0)) * 0.6 + kn(vec3(p * 5.0, 9.0)) * 0.4);
    vec2 cell = p * 105.0 + (kn(vec3(p * 20.0, 1.0)) - 0.5) * 6.0, ci = floor(cell); float h = kh(vec3(ci, 1.0)), awake = smoothstep(0.0, 0.06, uWake * 1.1 - 0.1 - kn(vec3(p * 2.4, 6.0)) * 0.85);
    float lamp = step(0.52, h) * smoothstep(0.34, 0.05, length(fract(cell) - 0.3 - 0.4 * vec2(h, fract(h * 9.0)))); float dusk = 1.0 - smoothstep(-0.2, 0.7, dot(normalize(vec3(d.x, 0.0, d.z)), kSunDir)); lamp = mix(0.045 + dusk * 0.5 * pow(kn(vec3(p * 34.0, 8.0)), 3.0), lamp, smoothstep(0.012, 0.003, foot));
    o += vec3(1.0, 0.58, 0.22) * hood * shore * awake * (lamp * 5.5 + 0.05 * kn(vec3(p * 30.0, 2.0)));
    for (int i = 0; i < 4; i++) { float q = length(p - uHit[i].xy), k = uHit[i].z; if (k > 0.0) o += (vec3(1.0, 0.85, 0.7) * exp(-q * q * 70.0) * exp(-k * 1.6) * 5.0 + vec3(1.0, 0.45, 0.25) * exp(-pow(max(abs(q - k * 0.16), 0.0) * 16.0, 2.0)) * exp(-k * 0.8) * 0.8); }
    // cloud wisps far beneath the wheels
    vec2 cp = p + d.xz / max(-d.y, 0.05) * -0.02; float w = kn(vec3(cp * vec2(1.3, 3.1), kTime * 0.01)) * 0.6 + kn(vec3(cp * vec2(4.0, 9.0), 4.0)) * 0.3; w = smoothstep(0.52, 0.8, w); o = mix(o, mix(vec3(0.20, 0.17, 0.36), vec3(1.0, 0.55, 0.42) * sun, 0.45), w * 0.42);
    float hz = 1.0 - exp(-t * 0.016 / (0.35 + H * 0.14)); hz = max(hz, pow(1.0 - mu, 5.0)); vec3 flat3 = normalize(vec3(d.x, max(d.y, -0.02), d.z)); vec3 air = mix(vec3(0.115, 0.11, 0.30), kSky(flat3), 0.22 + 0.78 * pow(max(dot(flat3, kSunDir), 0.0), 2.5)) * uDawn; air = mix(air, vec3(0.16, 0.36, 0.9) * uDawn * 0.55, smoothstep(7.0, 22.0, H) * 0.7);
    o = mix(o, air, hz); o = mix(o, kSky(d), smoothstep(0.035, 0.0, mu) * smoothstep(5.0, 2.0, H)); col = vec4(o * uDawn, uShow);
  } else {
    // the edge of the air: one drawn line of light, that thickens into sky
    float B = max(b, 0.0), a = sqrt(max((R + H) * (R + H) - B * B, 0.0)) - R; if (d.y >= 0.0) a = H - 0.0 + d.y * 40.0; float x = max(a, 0.0) / 2.6, g = exp(-x) * smoothstep(4.0, 14.0, H); float side = 0.12 + 1.7 * pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(kSunDir.x, 0.001, kSunDir.z))), 0.0), 2.0);
    vec3 cc = mix(vec3(1.0, 0.50, 0.24), vec3(0.22, 0.52, 1.0), smoothstep(0.25, 1.3, x)); cc = mix(cc, vec3(0.16, 0.10, 0.62), smoothstep(1.6, 4.5, x)); float s = pow(toSun, 500.0) * 1.2 * uDawn;
    float al = clamp(g * side * 1.2 * uDawn, 0.0, 1.0); col = vec4(cc * 1.3 * mix(0.6, 1.0, uDawn), al * uShow);
  }`;

const def: PassageDef = {
  id: 'falling-star', title: 'Falling Star', from: ['space'], to: ['sky', 'land', 'sea'], seconds: 66,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 71), hand = r.sign(), low = ctx.quality === 'low';
    const tr = new Track().go(140).go(520, { pitch: -13, yaw: 14 * hand, roll: 7 * -hand }).go(1500, { yaw: 20 * hand }).go(260, { pitch: 5, roll: 7 * hand, yaw: 6 * hand })
      .go(900, { yaw: -96 * hand, bank: -15 * hand }).go(700, { yaw: 78 * hand, bank: 14 * hand, pitch: 2 }).go(300, { pitch: 6 }).go(180);
    const L = tr.length, F0 = 560, F1 = 2080, HATCH = 2560;
    const face = tr.at(2900).fwd, az = Math.atan2(-face.z, face.x), sun = (e: number, da = 0): [number, number, number] => { const a = (e * Math.PI) / 180, b = az + da; return [Math.cos(b) * Math.cos(a), Math.sin(a), -Math.sin(b) * Math.cos(a)]; };
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), { ...seam(ends.enter, 0.02), sun: sun(-4) },
        { u: 0.1, sun: sun(-7), sunLight: 1.4, sunColor: '#ffb27a', hemi: 0.45, hemiSky: '#7d8fd0', hemiGround: '#3a4a86', glow: '#ff9a5a', glowSize: 8, glowAmount: 0 },
        { u: 0.17, top: '#02040f', horizon: '#0a1430', bottom: '#040a1c', sunLight: 1.5, hemi: 0.5 },
        { u: 0.24, sunLight: 0.7, sunColor: '#ff9a5a', hemi: 0.8, hemiSky: '#ff9a5e', hemiGround: '#d8502a', stars: 0.5 },
        { u: 0.36, top: '#1a1030', horizon: '#6a2a34', bottom: '#3a1a34', hemi: 1.15, hemiSky: '#c89aff', hemiGround: '#ff7a3a', stars: 0.2 },
        { u: 0.452, top: '#141c50', horizon: '#8a4a6e', bottom: '#2a2654', hemi: 1.2, hemiSky: '#fff0ff', hemiGround: '#ffb27a', sun: sun(3), disc: 1 },
        { u: 0.485, top: '#0e1a50', horizon: '#5f4d8c', bottom: '#2c2a60', glow: '#ff7a2c', glowSize: 9, glowAmount: 1.1, sunLight: 2.2, sunColor: '#ffa066', hemi: 0.85, hemiSky: '#8f96dc', hemiGround: '#8a5a72', stars: 0.35, sun: sun(5) },
        { u: 0.72, top: '#0f1f5c', horizon: '#7a5c94', bottom: '#3a3a72', fog: 0.00012, mist: 0, mistY: tr.end.y - 60, mistFall: 60, clouds: 0.35, sun: sun(3.4), stars: 0.25 },
        { u: 0.84, top: '#38457f', horizon: '#c98f96', bottom: '#8276a0', glowAmount: 0.8, fog: 0.0009, mist: 0.002, clouds: 0.3, hemi: 1.1, stars: 0.05 },
        { u: 0.92, top: '#9aa3c4', horizon: '#efcfc4', bottom: '#c7bccb', glowAmount: 0.3, fog: 0.006, mist: 0.004, disc: 0.4, stars: 0 },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 74], [0.12, 78], [0.3, 88], [0.45, 84], [0.5, 60], [0.8, 58], [1, 58]],
      rails: [[0, 'light'], [0.05, 'none']], gate: { kind: 'cloud', radius: 9, color: '#ffcfae' },
      weather: [{ u: 0, frost: 0.4 }, { u: 0.15, frost: 0.5 }, { u: 0.24, heat: 0.5 }, { u: 0.36, heat: 1 }, { u: 0.45, heat: 1 }, { u: 0.5, heat: 0.15 }, { u: 0.6 }, { u: 0.86 }, { u: 0.94, spray: 0.3 }, { u: 1, spray: 0.3 }],
    });
    const sky = sp.sky;

    const hits = Array.from({ length: 4 }, () => new Vector4());
    const U = { uCam: { value: new Vector3() }, uLand: { value: new Vector3(r.range(0, 60), r.range(0, 60), 0) }, uAlt: { value: 20 }, uR: { value: 160 }, uShow: { value: 1 }, uDawn: { value: 0 }, uFire: { value: 0 }, uWake: { value: 0 }, uHit: { value: hits } };
    {
      const m = sky.shader({ side: BackSide, depthTest: false, depthWrite: false, blending: CustomBlending, fog: 'none', uniforms: U, head: HEAD, vertex: '', fragment: MAIN });
      m.vertexShader = 'varying vec3 vW, vKRay; void main(){ vKRay = position; vW = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); }';
      const o = new Mesh(new SphereGeometry(1, 32, 20), m); o.frustumCulled = false; o.renderOrder = -999; sp.add(o);
      const HIT = [0.545, 0.6, 0.65, 0.71], q = new Vector3();
      sp.onTick((_, t) => {
        U.uAlt.value = lerp(lerp(26, 9.5, smooth(0.05, 0.42, t.u)), 1.15, smooth(0.4, 0.93, t.u)); U.uR.value = 160 * Math.exp(2.3 * smooth(0.3, 0.62, t.u)); U.uCam.value.set(t.eye.x * 0.004, 0, t.eye.z * 0.004);
        U.uDawn.value = smooth(0.025, 0.2, t.u); U.uShow.value = smooth(0.02, 0.06, t.u) * (1 - smooth(0.82, 0.91, t.u)); U.uWake.value = smooth(0.5, 0.82, t.u); o.visible = U.uShow.value > 0;
        for (let i = 0; i < 4; i++) { const k = (t.u - HIT[i]) * 66; if (k < 0) { hits[i].z = 0; const f = tr.at(HIT[i] * L); q.copy(f.fwd).setY(0).normalize().multiplyScalar(5 + i).addScaledVector(f.right, (i & 1 ? -1 : 1) * hand * (7 + i * 2)); hits[i].x = (f.p.x * 0.004 + q.x) * 0.16 + U.uLand.value.x; hits[i].y = (f.p.z * 0.004 + q.z) * 0.16 + U.uLand.value.y; } else hits[i].z = k; }
      });
    }
    await ctx.breathe();

    // The comet: seven pieces that still keep the shape they had when they were one, each with its own tail.
    const now = { heat: { value: 0 }, cold: { value: 1 } };
    const rock = sky.matte({}, { rim: 0.3, grain: 0.7, grainSize: 3, head: 'uniform float uHeat;', uniforms: { uHeat: now.heat }, fragment: `{ float n = kfbm(vKPos * 1.6), front = smoothstep(0.35, -0.9, vKPos.z + n * 0.8 - 0.3); float cr = pow(1.0 - abs(kn(vKPos * 2.6) * 2.0 - 1.0), 12.0);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.05, 0.03, 0.03), uHeat * 0.6) + mix(vec3(1.0, 0.25, 0.05), vec3(1.0, 0.85, 0.6), front * uHeat) * (front * 1.6 + cr * 1.4) * uHeat + vec3(0.1, 0.5, 0.7) * cr * (1.0 - uHeat); }` });
    const cg: BufferGeometry[] = []; for (const k of [0, 1, 2]) { cg.push((() => { const g = warp(new IcosahedronGeometry(1, 9), (p) => { const n = p.clone(); p.multiplyScalar(0.75 + 0.4 * fbm(n.x * 1.5 + k * 7, n.y * 1.5, n.z * 1.5, 4)); p.x *= 0.8; p.y *= 0.75; const a = noise3(n.x * 3 + k, n.y * 3, n.z * 3); if (a > 0.62) p.multiplyScalar(1 - (a - 0.62) * 0.9); }); return new Shape().add(g, {}, (p, n) => col('#5c5a6c', '#e4ecf6', noise3(p.x * 2, p.y * 2, p.z * 2) * 0.7 + 0.35 * n.y)).build(); })()); await ctx.breathe(); }
    // tails: three crossed ribbons, streaming back along +Z
    const tail = (() => { const s = new Shape(); for (let i = 0; i < 3; i++) s.add(sheet(6, 48, (u, v, o) => o.set((u - 0.5) * 2, 0, v)), { r: [0, 0, (i * Math.PI) / 3] }); return s.build(); })();
    const tm = sky.shader({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: 'none', head: 'varying vec2 vF; varying float vS; uniform float uHeat, uOn;', uniforms: { uHeat: now.heat, uOn: now.cold },
      vertex: `vF = vec2(length(position.xy) * sign(position.x + position.y * 0.01), position.z); vS = modelMatrix[3].x * 0.1; float v = position.z; vec3 q = position; float w = 0.75 + 2.4 * v; q.xy *= w; q.xy += (vec2(kn(vec3(v * 4.0 - kTime * 1.4, vS, 1.0)), kn(vec3(v * 4.0 - kTime * 1.4, vS, 6.0))) - 0.5) * v * 2.6; wp = (modelMatrix * vec4(q, 1.0)).xyz;`,
      fragment: `float v = vF.y, x = abs(vF.x); float n = kn(vec3(vF.x * 3.0, v * 9.0 - kTime * 3.5, vS)) * 0.6 + kn(vec3(vF.x * 9.0, v * 22.0 - kTime * 7.0, vS + 3.0)) * 0.4; float core = exp(-x * x * (16.0 + 10.0 * v)), wide = exp(-x * x * 5.0) * smoothstep(1.0, 0.7, x);
        float f = (1.0 - v) * (1.0 - v); vec3 ice = mix(vec3(0.25, 0.65, 1.0), vec3(0.75, 0.95, 1.0), core), fire = mix(vec3(0.55, 0.2, 1.0), mix(vec3(1.0, 0.30, 0.06), vec3(1.0, 0.78, 0.5), core * core * smoothstep(0.5, 0.0, v)), clamp(1.4 - v * 1.6, 0.0, 1.0));
        col = vec4(mix(ice, fire, uHeat) * (core * 0.5 + wide * (0.2 + n) * 0.42) * (0.1 + 1.5 * n * n) * mix(1.0, 0.75, uHeat), f * smoothstep(0.0, 0.02, v) * uOn);` });
    const form = [[70, 10, 60, 11], [118, 44, -30, 8], [135, -26, 30, 7], [205, 24, 90, 16], [260, -40, -60, 9], [330, 80, 0, 13], [300, -10, 210, 6]];
    const flock7: { g: Mesh; t: Mesh; o: number[]; side: number; i: number }[] = [];
    form.forEach((o, i) => { const side = i % 3 === 1 ? -hand : hand; flock7.push({ g: sp.mesh(cg[i % 3], rock), t: sp.mesh(tail, tm), o, side, i }); });
    await ctx.breathe();
    const P = new Vector3(), Q = new Quaternion(), Z = new Vector3(0, 0, 1), vel = new Vector3(), D = new Vector3();
    sp.onTick((_, t) => {
      now.heat.value = bump(0.17, 0.3, 0.5, 0.9, t.u); now.cold.value = smooth(0.03, 0.1, t.u);
      for (const { g, t: tl, o, side, i } of flock7) {
        // they come up out of the dark as points, ride beside the windows, then outrun the train and go down to the horizon
        const come = 1 - smooth(-0.03, 0.12 + i * 0.012, t.u), leave = Math.max(0, t.u - (i === 0 ? 9 : 0.475 + i * 0.012)), f = tr.at(t.s - 26); vel.copy(f.fwd);
        P.copy(f.p).addScaledVector(f.right, side * (o[0] + 12 * Math.sin(t.time * 0.35 + i * 2) + come * 900)).addScaledVector(f.up, o[1] + 5 * Math.sin(t.time * 0.5 + i) + come * (500 + 90 * i)).addScaledVector(f.fwd, o[2] - come * 2600);
        if (leave > 0) { D.set(face.x * 0.9, -0.24 - i * 0.012, face.z * 0.9).addScaledVector(f.right, side * 0.34).normalize(); P.addScaledVector(D, leave * leave * 210000 + leave * 1500); vel.lerp(D, Math.min(1, leave * 20)).normalize(); }
        const far = P.distanceTo(t.pos), gone = smooth(5600, 3600, far) * smooth(0.02, 0.05, t.u) * (i === 0 ? 1 - smooth(0, 0.01, t.u - HATCH / L) : 1);
        Q.setFromUnitVectors(Z, vel.clone().negate()); g.position.copy(P); g.quaternion.copy(Q); g.rotateZ(t.time * (0.2 + i * 0.05)); g.scale.setScalar(Math.max(0.001, o[3] * gone)); g.visible = gone > 0.01;
        tl.position.copy(P).addScaledVector(vel, o[3] * 0.4); tl.quaternion.copy(Q); const hot = now.heat.value; tl.scale.set(o[3] * (0.9 + hot * 0.4) * gone + 0.001, o[3] * (0.9 + hot * 0.4) * gone + 0.001, (240 + o[3] * 24) * (1 + hot * 0.5) * Math.max(0.05, gone) * (i ? 1 : 1 - 0.96 * smooth(0.49, 0.56, t.u))); tl.visible = g.visible;
      }
    });

    await ctx.breathe();
    // The fire. A sleeve woven along the line, visible only where the train is: orange licks, violet sheets, white threads, torn open at the end.
    {
      const seg = low ? 190 : 300, ring = low ? 24 : 40, n = (seg + 1) * (ring + 1), pos = new Float32Array(n * 3), at = new Float32Array(n * 3), idx: number[] = []; const a0 = F0 - 160, a1 = F1 + 260;
      const fr = Array.from({ length: seg + 1 }, (_, i) => tr.at(lerp(a0, a1, i / seg)));
      for (let i = 0; i <= seg; i++) for (let j = 0; j <= ring; j++) { const k = i * (ring + 1) + j, a = (j / ring) * Math.PI * 2, p = fr[i].p.clone().addScaledVector(fr[i].right, Math.cos(a) * 1).addScaledVector(fr[i].up, 2.4 + Math.sin(a) * 1); pos.set([p.x, p.y, p.z], k * 3); at.set([Math.cos(a), Math.sin(a), lerp(a0, a1, i / seg)], k * 3); if (i < seg && j < ring) idx.push(k, k + 1, k + ring + 1, k + 1, k + ring + 2, k + ring + 1); }
      const nrm = new Float32Array(n * 3); for (let i = 0; i <= seg; i++) for (let j = 0; j <= ring; j++) { const k = i * (ring + 1) + j, v = fr[i].right.clone().multiplyScalar(at[k * 3]).addScaledVector(fr[i].up, at[k * 3 + 1]); nrm.set([v.x, v.y, v.z], k * 3); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aF', new BufferAttribute(at, 3)); g.setAttribute('normal', new BufferAttribute(nrm, 3)); g.setIndex(idx);
      const un = { uS: { value: 0 }, uFireA: { value: 0 }, uTear: { value: 0 }, uHue: { value: 0 } };
      [0, 1].forEach((layer) => {
        const m = sky.shader({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: 'none', uniforms: { ...un, uL: { value: layer } }, head: 'attribute vec3 aF; varying vec3 vF; uniform float uS, uFireA, uTear, uHue, uL;',
          vertex: `vF = aF; float z = uS + 6.0 - aF.z; float rr = mix(1.6, 6.0 + uL * 3.4, smoothstep(0.0, 26.0, z)) + z * (0.012 + uL * 0.02); rr += (kn(vec3(aF.xy * 1.6, z * 0.05 - kTime * 3.0)) - 0.5) * (1.6 + uL * 2.4) + uTear * (6.0 + 22.0 * kn(vec3(aF.xy * 1.3, 4.0))); wp = position + normal * (rr - 1.0);`,
          fragment: `float z = uS + 6.0 - vF.z; if (z < 0.0) discard; float a = atan(vF.y, vF.x), fz = z * 0.016 - kTime * 2.2;
            vec3 q = vec3(vF.xy * 2.2, fz); float n = kn(q + kn(q * 1.7) * 0.8), th = kn(vec3(vF.xy * 11.0, fz * 0.8 + n)), fine = kn(vec3(vF.xy * 30.0, fz * 1.4 + 5.0));
            float sheetA = smoothstep(0.48, 0.95, n + (th - 0.5) * 0.45), thread = pow(1.0 - abs(th * 2.0 - 1.0), 9.0) * fine;
            float below = smoothstep(0.9, -0.9, vF.y); vec3 o = vec3(1.0, 0.46, 0.14), vi = vec3(0.50, 0.22, 1.0), wh = vec3(1.0, 0.93, 0.86), ro = vec3(1.0, 0.22, 0.42);
            vec3 c = mix(mix(o, vi, smoothstep(0.42, 0.72, kn(vec3(vF.xy * 1.1, fz * 0.4 + 9.0)) + uL * 0.16 - below * 0.3 - 0.26 + uHue * 0.34)), ro, 0.12 * th); c = mix(c, wh, clamp(sheetA * sheetA * 0.55 * uHue * uHue + thread * 0.45, 0.0, 1.0));
            float den = sheetA * (0.35 + 0.65 * below) * 0.75 + thread * 0.8 + 0.05; den *= smoothstep(0.0, 14.0, z) * smoothstep(330.0, 120.0, z); float hole = smoothstep(uTear * 1.35 - 0.3, uTear * 1.35, n * 0.7 + th * 0.4); float grow = smoothstep(1.0 - uFireA, 1.25 - uFireA * 0.9, n * 0.6 + below * 0.6);
            den *= smoothstep(0.25, 0.6, kn(vec3(vF.xy * 1.5, fz * 0.5 + 20.0)) + below * 0.25); col = vec4(c * c * 1.15, clamp(den * hole * grow * uFireA, 0.0, 1.0) * (uL > 0.5 ? 0.6 : 0.7));` });
        const o = sp.mesh(g, m); o.frustumCulled = false; o.renderOrder = 15 + layer; sp.onTick(() => { o.visible = un.uFireA.value > 0.01; });
      });
      // shreds that tear loose and are left behind
      const shred: Pose[] = []; for (let i = 0; i < 70; i++) { const s = r.range(F1 - 260, F1 + 420), a = r() * 6.28; shred.push({ p: tr.off(s, Math.cos(a) * r.range(9, 34), 2 + Math.sin(a) * r.range(8, 26)), q: tr.at(s).quat, s: [r.range(1, 3), r.range(1, 3), r.range(12, 60)] }); }
      const sm = sky.shader({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: 'none', uniforms: un, head: 'varying vec2 vF; varying float vH; uniform float uS, uTear;', vertex: 'vF = position.xz; vH = fract(instanceMatrix[3].x * 0.37); vec3 q = position; q.y += sin(q.z * 9.0 + kTime * 5.0 + vH * 9.0) * 0.5; wp = (modelMatrix * instanceMatrix * vec4(q, 1.0)).xyz;', fragment: 'float n = kn(vec3(vF * vec2(3.0, 7.0), kTime * 2.0 + vH * 20.0)); col = vec4(mix(vec3(1.0, 0.35, 0.08), vec3(0.6, 0.25, 1.0), vH) * 0.9, smoothstep(0.35, 0.8, n) * smoothstep(1.0, 0.2, abs(vF.x)) * smoothstep(0.0, 0.3, vF.y) * smoothstep(1.0, 0.5, vF.y) * uTear * (1.0 - smoothstep(0.75, 1.0, uTear)) * 1.5);' });
      sp.scatter(sheet(3, 10, (u, v, o) => o.set((u - 0.5) * 2, 0, v)), sm, shred).forEach((x) => { x.frustumCulled = false; sp.onTick(() => { x.visible = un.uTear.value > 0.01 && un.uTear.value < 0.99; }); });
      sp.onTick((_, t) => { un.uS.value = t.s; un.uFireA.value = smooth(F0, F0 + 620, t.s) * (1 - smooth(F1 + 60, F1 + 240, t.s)); un.uTear.value = smooth(F1 - 60, F1 + 230, t.s); un.uHue.value = smooth(F0 + 500, F1 - 100, t.s); });
    }
    await ctx.breathe();

    // The smallest piece does not fall. It cracks beside the window, and what was asleep in it opens its wings.
    {
      const wing = (k: number) => new Shape().add(sheet(12, 6, (u, v, o) => { const x = u, c = 0.85 * Math.pow(1 - x, 0.55) + 0.12; o.set(k * x * 3.4, 0.28 * Math.sin(x * 2.6), (v - 0.35) * c * 1.7 + x * x * 1.5 + (v > 0.8 ? 0.22 * Math.sin(x * 26) : 0)); }), {}, (p) => Math.sin(Math.abs(p.x) * 5 + p.z * 2.4) > 0.82 ? '#ffffff' : col('#ffa04a', '#2f7cff', smooth(0.4, 2.6, Math.abs(p.x)))).build();
      const bs = new Shape().add(warp(new SphereGeometry(1, 18, 14), (p) => { const z = p.z, neck = smooth(-0.2, -0.95, z); p.x *= 0.42 * (1 - neck * 0.45); p.y = p.y * 0.38 * (1 - neck * 0.35) + neck * 0.42 + z * z * 0.05; p.z = z * 1.45 - neck * 0.25; }), {}, (p) => col(p.y < -0.06 ? '#ffe9c8' : '#ff8a34', '#e2402c', smooth(-0.4, 1.5, p.z)))
        .sphere(0.26, { p: [0, 0.52, -1.72], s: [0.9, 0.95, 1.15] }, '#ffd9a0', 12, 8).cone(0.09, 0.5, { p: [0, 0.48, -2.14], r: [-Math.PI / 2, 0, 0] }, '#3a2a4a', 6).sphere(0.05, { p: [0.2, 0.58, -1.84] }, '#120a1c', 6, 5).sphere(0.05, { p: [-0.2, 0.58, -1.84] }, '#120a1c', 6, 5);
      for (let i = 0; i < 3; i++) bs.cone(0.05, 0.75, { p: [(i - 1) * 0.1, 0.86 - Math.abs(i - 1) * 0.06, -1.42 + i * 0.02], r: [0.9, 0, (i - 1) * 0.3] }, '#5fb8ff', 4);
      for (let i = -2; i <= 2; i++) bs.add(sheet(2, 12, (u, v, o) => o.set((u - 0.5) * 0.34 * (1 - v * 0.5) + i * v * 0.75, Math.sin(v * 3) * 0.3 + (v > 0.9 ? 0.1 : 0), 0.9 + v * (5.4 - Math.abs(i) * 0.7))), {}, (p) => col('#ffb060', '#3f6cff', smooth(1.5, 6, p.z)));
      const bm = sky.matte({ side: DoubleSide }, { rim: 0.6, rimColor: '#bfe8ff', glowVertex: 0.32, vertex: 'transformed.y += sin(kTime * 2.2 - transformed.z * 0.9) * 0.10 * max(transformed.z, 0.0);' }), bg = bs.build(), bs2 = bg.clone(), body = sp.mesh(bg, bm), wl = sp.mesh(wing(-1), bm), wr = sp.mesh(wing(1), bm), glow: Puff[] = [{ p: new Vector3(), size: 9, a: 0.2, color: '#5fb4ff' }, { p: new Vector3(), size: 4, a: 0.16, color: '#ffb060' }], halo = puffs(sp, glow, { add: true, near: 0.05, drift: 0 });
      // Second-ride secret: look out of the other side near the end. The pieces that fell have hatched too.
      const kin = new Shape().add(bs2, {}).add(wing(-1), {}).add(wing(1), {}).build();
      flock(sp, { geo: kin, count: 4, spread: [9, 4, 18], flap: 0.45, beat: 2.4, size: [1.5, 2.3], seed: ctx.seed, rim: 0.5, glow: 0.6, wander: 0.7, s: [L * 0.74, L * 0.955], at: (t, p, l) => { const f = tr.at(Math.min(L, t.s - 14)), up = smooth(0.74, 0.86, t.u), aw = smooth(0.9, 0.955, t.u); p.copy(f.p).addScaledVector(f.right, -hand * (21 + (1 - up) * 160 + aw * 120)); p.y += lerp(-190, 5, up) + aw * 60; l.copy(p).add(f.fwd); } });
      const shell: { m: Mesh; d: Vector3 }[] = []; for (let i = 0; i < 9; i++) shell.push({ m: sp.mesh(cg[i % 3], rock), d: new Vector3(r.range(-1, 1), r.range(-0.7, 1), r.range(-0.4, 1.2)).normalize() });
      const c = new Vector3(), w = new Quaternion();
      sp.onTick((_, t) => {
        const k = (t.s - HATCH) / L, on = t.s > HATCH - 40 && t.u < 0.955, open = smooth(0, 0.05, k), f = tr.at(t.s - 22); for (const o of [body, wl, wr, halo]) o.visible = on; for (const o of shell) o.m.visible = on && k < 0.09;
        if (!on) return; const x = lerp(70, 12.5, smooth(0.0, 0.16, k)) + 3 * Math.sin(t.time * 0.4), away = smooth(0.9, 0.955, t.u);
        c.copy(f.p).addScaledVector(f.right, hand * (x + away * 60)).addScaledVector(f.up, lerp(10, 2.6, smooth(0, 0.14, k)) + Math.sin(t.time * 0.7) * 1.1 + away * 26).addScaledVector(f.fwd, lerp(60, 6, smooth(0, 0.15, k)) + 2.5 * Math.sin(t.time * 0.27));
        const beat = Math.sin(t.time * 2.6) * (0.35 + 0.3 * smooth(-0.2, 0.8, Math.sin(t.time * 0.4))), z = Math.max(0.01, open * 2.1) * (1 - away * 0.8); w.copy(f.quat);
        for (const o of [body, wl, wr]) { o.position.copy(c); o.quaternion.copy(w); o.scale.setScalar(z); o.rotateZ(hand * 0.12 * Math.sin(t.time * 0.4)); } const fold = lerp(1.35, 0.1, smooth(0.02, 0.07, k)); wl.rotateZ(-(fold + beat * open)); wr.rotateZ(fold + beat * open);
        halo.position.copy(c); for (const s of shell) { s.m.position.copy(c).addScaledVector(s.d, 3 + k * 900).add(D.set(0, -k * k * 9000, 0)); s.m.quaternion.setFromAxisAngle(s.d, t.time * 2); s.m.scale.setScalar(Math.max(0.001, 5.2 * smooth(0.09, 0.03, k) * smooth(-0.012, 0, k))); }
      });
      // puffs follows its mesh only through this shift
      (halo.material as unknown as { vertexShader: string }).vertexShader = (halo.material as unknown as { vertexShader: string }).vertexShader.replace('vec3 c = aP.xyz', 'vec3 c = modelMatrix[3].xyz + aP.xyz');
      { const m = halo.material as ShaderMaterial; m.fragmentShader = m.fragmentShader.replace('vec4(col, a)', 'vec4(col, a * pow(1.0 - min(1.0, kFog * 90.0), 2.0))'); }
    }

    // Down here the clouds are real: lit from below the edge of the world, then all around.
    const cm = cloudMat(sp, { lit: '#ffb48e', shade: '#54487e', glow: 0.7 });
    for (let k = 0; k < 2; k++) { const list: Pose[] = []; for (let i = 0; i < (low ? 26 : 44); i++) { const s = r.range(3100, L), a = r() * 6.28, d = 90 + 1300 * r(), z = r.range(40, 110), p = tr.at(s).p.clone().add(new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)); p.y = tr.end.y - r.range(20, 130) - d * 0.02; if (tr.dist(p) < z * 1.7 + 12) continue; list.push({ p, s: [z * 1.5, z * 0.85, z * 1.2], r: [0, r() * 6, 0] }); }
      for (const m of sp.scatter(cloudGeo(ctx.seed + k, low ? 5 : 8), cm, list)) sp.onTick((_, t) => { const u = smooth(0.6, 0.82, t.u); m.visible = u > 0.01; m.position.y = -(1 - u) * (1 - u) * 1400; m.updateMatrixWorld(); }); await ctx.breathe(); }
    const veil: Puff[] = []; for (let s = L * 0.82; s < L * 0.95; s += 18) for (let j = 0; j < 2; j++) veil.push({ p: tr.off(s, r.sign() * r.range(18, 46), r.range(-20, 14)), size: r.range(16, 32), a: 0.2 + 0.4 * bump(L * 0.82, L * 0.9, L * 0.92, L * 0.955, s) }); puffs(sp, veil, { s: L, reach: 1000, color: '#ffe6dc', shade: '#9a94c0' });
    motes(sp, { count: low ? 260 : 520, size: 0.07, color: '#ffb45a', color2: '#fff2d8', box: 50, add: true, opacity: (u) => bump(0.14, 0.3, 0.45, 0.52, u), drift: [0, 1, 0] });

    Score.for(sp, { root: 49, scale: [0, 2, 4, 5, 7, 9, 11], chords: [5, 3, 0, 4, 5, 1], tempo: 76, tune: [[4, 4], [7, 2], [6, 2], [4, 3], [2, 1], [3, 4], [1, 2], [0, 6], [null, 4]], echo: 0.6,
      keys: [{ u: 0, pad: 0.3, bell: 0.3, bright: 0.35 }, { u: 0.1, bell: 0.8, pad: 0.5, bright: 0.6 }, { u: 0.2, bass: 0.7, pad: 0.6, rumble: 0.5, wind: 0.4, bright: 0.6 }, { u: 0.34, rumble: 1, wind: 1, drum: 0.9, bass: 1, hiss: 0.8, choir: 0.5, bright: 0.9 }, { u: 0.45, rumble: 1, wind: 1, drum: 1, bass: 1, hiss: 1, choir: 0.8, bright: 1 }, { u: 0.485, wind: 0.04, bright: 0.3 }, { u: 0.54, wind: 0.06, bell: 0.12, bright: 0.4 }, { u: 0.62, lead: 0.7, pad: 0.3, bell: 0.3, wind: 0.1, bright: 0.7 }, { u: 0.74, lead: 0.9, choir: 0.6, pad: 0.7, bass: 0.5, bell: 0.3, bright: 0.85 }, { u: 0.9, pad: 0.6, lead: 0.4, wind: 0.3, bright: 0.5 }, { u: 1, pad: 0.4, wind: 0.4, bright: 0.3 }] });
    return sp;
  },
};
export default def;
