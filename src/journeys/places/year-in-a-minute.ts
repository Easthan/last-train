// A Year in a Minute: the line winds five times round one tree and one small house, rising as it goes. Each turn is a season and
// also most of a decade. Somebody in a red scarf comes out to wave every time.
import { BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { bump, clamp, cloudGeo, cloudMat, col, fbm, flock, lerp, motes, noise2, noise3, PassageDef, Pose, Puff, puffs, ridge, rng, Score, seam, Shape, sheet, SkyKey, smooth, Space, Track, tube, warp } from '../kit';
import { halos } from './_lay';

const Y = new Vector3(0, 1, 0), v3 = (x: number, y: number, z: number) => new Vector3(x, y, z), TAU = Math.PI * 2;
/** Radius of the winding, metres climbed each time round, metres of approach, of easing into the curve, and from there to the first wave. */
const R = 100, RISE = 12.5, IN = 170, EASE = 120, LEAD = 100, ROUND = TAU * R;

/** Everything here reads the season from one clock, uYear (0 spring, 1 summer, 2 autumn, 3 winter, 4 spring), each spot a little early or late. */
const CLOCK = /* glsl */ `
uniform float uYear, uLamp;
float season(vec3 w) { return uYear + (kn(w * 0.011) - 0.5) * 0.36 + (kn(w * 0.13) - 0.5) * 0.12; }
float span(float y, float a, float b, float c, float d) { return smoothstep(a, b, y) * (1.0 - smoothstep(c, d, y)); }
float snowAt(float y) { return span(y, 2.4, 2.72, 3.5, 3.74); }
vec3 four(vec3 a, vec3 b, vec3 c, vec3 d, float y) { return y < 1.0 ? mix(a, b, smoothstep(0.25, 0.8, y)) : y < 2.0 ? mix(b, c, smoothstep(1.3, 1.85, y)) : y < 3.0 ? mix(c, d, smoothstep(2.3, 2.7, y)) : mix(d, a, smoothstep(3.5, 3.78, y)); }
`;
const HOT = new Color(3.4, 1.9, 0.7), lit = () => HOT;

const def: PassageDef = {
  id: 'year-in-a-minute', title: 'A Year in a Minute', from: ['land', 'sea', 'void', 'sky'], to: ['land', 'sea', 'sky'], seconds: 69,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 131), hand = r.sign(), low = ctx.quality === 'low';
    // ---- The path: a straight, then curvature that eases up to a circle and holds for four and a half turns.
    const S0 = IN + EASE, H0 = S0 + LEAD, S1 = H0 + ROUND * 4 + 110, tr = new Track(), LEN = S1 + EASE + 190, N = Math.round(LEN / 4), ds = LEN / N;
    { const P = [new Vector3()], U = [Y.clone()], q = (t: number) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); }; let a = 0, y = 0;
      for (let i = 1; i <= N; i++) { const s = (i - 0.5) * ds, k = q((s - IN) / EASE) * (1 - q((s - S1) / EASE)); a += (hand * k * ds) / R; const f = v3(-Math.sin(a), 0, -Math.cos(a)); y += ((RISE / ROUND) * smooth(S0, S0 + 160, s) * (1 - smooth(S1 + 40, S1 + 160, s))) * ds; const p = P[i - 1].clone().addScaledVector(f, ds); p.y = y; P.push(p); const si = i * ds, kb = q((si - IN) / EASE) * (1 - q((si - S1) / EASE)); U.push(Y.clone().applyAxisAngle(f, (-hand * kb * 4 * Math.PI) / 180)); }
      tr.points = P; tr.ups = U; tr.length = 0; for (let i = 1; i < P.length; i++) tr.length += P[i].distanceTo(P[i - 1]); }
    const L = tr.length, mid = tr.at(S0 + 400), C = mid.p.clone().addScaledVector(mid.right, -hand * R).setY(0);
    const pass = [0, 1, 2, 3, 4].map((k) => H0 + k * ROUND), lvl = pass.map((s) => tr.at(s).p.y), out = tr.at(H0).p.clone().sub(C).setY(0).normalize(), PHI = Math.atan2(out.z, out.x);
    const spin = Math.sign(tr.at(H0).fwd.dot(v3(-out.z, 0, out.x))); // which way round the train goes
    const pol = (a: number, rad: number, y = 0) => v3(C.x + Math.cos(PHI + a * spin) * rad, y, C.z + Math.sin(PHI + a * spin) * rad);
    /** The clock: lingers on each season at the house, hurries on the far side. */
    const yearAt = (s: number) => { const x = clamp((s - H0) / ROUND, -0.4, 4.6), k = Math.floor(x), f = x - k; return k + lerp(f, smooth(0.12, 0.88, f), 0.7); };
    const clock = { value: 0 }, lamp = { value: 0 }, T = { uYear: clock, uLamp: lamp };
    const at = (k: number, f = 0) => (H0 + (k + f) * ROUND) / L;

    const keys: SkyKey[] = [
      seam(ends.enter, 0), seam(ends.enter, 0.02),
      { u: 0.07, top: '#3f86cc', horizon: '#ffdcc4', bottom: '#c4cfae', glow: '#ffd2b4', glowSize: 8, glowAmount: 0.4, sun: [out.x * 0.7, 0.5, out.z * 0.7], sunColor: '#fff0dc', sunLight: 3, disc: 1, hemi: 1.2, hemiSky: '#c4dcfa', hemiGround: '#8f9a70', fog: 0.0006, mist: 0, clouds: 0.8, stars: 0 },
      { u: at(0, 0.45), top: '#3a86d8', horizon: '#ffeec4' },
      { u: at(1, -0.1), top: '#2f5f8f', horizon: '#ffdf9a', glow: '#ffc862', glowAmount: 0.6, sun: [out.x * 0.75 - out.z * 0.4, 0.42, out.z * 0.75 + out.x * 0.4], sunColor: '#ffe0a0', sunLight: 3.6, hemi: 1.25, hemiSky: '#a9c4e8', fog: 0.0007 },
      { u: at(1, 0.4), top: '#2c3f66', horizon: '#e8b878', sunLight: 2.6 },
      { u: at(2, -0.12), top: '#5c6aa6', horizon: '#ffb56a', bottom: '#b98a5a', glow: '#ff9440', glowAmount: 0.75, glowSize: 6, sun: [out.x * 0.9 + out.z * 0.35, 0.2, out.z * 0.9 - out.x * 0.35], sunColor: '#ffb266', sunLight: 3.3, hemi: 1.25, hemiSky: '#c4b8dc', hemiGround: '#a8784a', fog: 0.0009 },
      { u: at(2, 0.35), top: '#4a4f8c', horizon: '#e8a48c', sunLight: 2 },
      { u: at(3, -0.18), top: '#141f52', horizon: '#c890b4', bottom: '#5a6ea4', glow: '#ff9a94', glowAmount: 0.45, glowSize: 5, sun: [out.x * 0.9, 0.16, out.z * 0.9], sunColor: '#b9c4ff', sunLight: 1.5, disc: 0.6, hemi: 1.35, hemiSky: '#8e9fe4', hemiGround: '#7f8fc4', fog: 0.0011, stars: 1, clouds: 0.3, aurora: 0.35 },
      { u: at(3, 0.42), top: '#18265c', horizon: '#d79ab0', stars: 0.9, aurora: 0.45 },
      { u: at(4, -0.22), top: '#4378c8', horizon: '#ffc4ac', bottom: '#d9c4b8', glow: '#ffb89a', glowAmount: 0.6, sun: [out.x * 0.85, 0.34, out.z * 0.85], sunColor: '#ffe6cc', sunLight: 3.2, disc: 1, hemi: 1.3, hemiSky: '#d8d6f8', hemiGround: '#b09a84', fog: 0.0006, stars: 0, aurora: 0, clouds: 0.7 },
      { u: at(4, 0.16), top: '#3f86d8', horizon: '#ffdccb' },
      seam(ends.exit, 0.975), seam(ends.exit, 1),
    ];
    const speed: [number, number][] = [[0, 50], [IN / L, 50]]; for (const s of pass) speed.push([(s - 95) / L, s === pass[0] ? 42 : 66], [(s - 14) / L, 25], [(s + 58) / L, 25], [(s + 150) / L, 66]); speed.push([1, 52]);
    const sp = new Space(ctx, tr, { keys, speed, rails: [[0, 'rails']],
      weather: [{ u: 0 }, { u: at(1, 0.1) }, { u: at(1, 0.24), rain: 0.75 }, { u: at(1, 0.42), rain: 0.5 }, { u: at(1, 0.6) }, { u: at(2, 0.4) }, { u: at(2, 0.7), snow: 0.7, frost: 0.4 }, { u: at(3, 0.36), snow: 0.6, frost: 0.7 }, { u: at(3, 0.62) }, { u: 1 }] });
    const sky = sp.sky;
    sp.onTick((_, t) => { clock.value = yearAt(t.s); lamp.value = Math.max(0.18, bump(1.55, 2.1, 3.35, 3.75, clock.value)); });

    // ---- The valley, in rings about the tree.
    const LAKE = 2.5, lakeA = 1.05; // the lake lies across the valley from the house
    const ang = (x: number, z: number) => { let a = (Math.atan2(z - C.z, x - C.x) - PHI) * spin; a = ((a % TAU) + TAU + Math.PI) % TAU - Math.PI; return a; };
    const lakeIn = (a: number, rad: number) => { const d = Math.abs(((a - LAKE + 3 * Math.PI) % TAU) - Math.PI); return smooth(lakeA + 0.12, lakeA - 0.12, d + 0.1 * Math.sin(rad * 0.03)) * bump(122, 140, 350, 385, rad + 22 * Math.sin(a * 5)); };
    const land = (x: number, z: number) => {
      const rad = Math.hypot(x - C.x, z - C.z), a = ang(x, z);
      let h = -0.95 + 4.5 * smooth(70, 12, rad) + smooth(118, 200, rad) * (4 + 9 * fbm(x * 0.007, z * 0.007, 1, 3)) + smooth(230, 420, rad) * 16;
      h += smooth(400, 860, rad) * (70 + 330 * ridge(x * 0.0021 + 3, z * 0.0021, 4)) * (0.75 + 0.35 * noise2(a * 1.4 + 9, 3));
      const line = tr.near(x, z), gate = line.d < 70 && (line.s < S0 || line.s > S1 + 40) ? smooth(60, 14, line.d) : 0; h = lerp(h, -9, lakeIn(a, rad)); return line.s < S0 ? lerp(h, -0.95, gate) : h; // the way in keeps to its own bank beside the water
    };
    {
      const na = low ? 100 : 176, nr = low ? 40 : 66, radii = Array.from({ length: nr + 1 }, (_, i) => { const t = i / nr; return 8 + 330 * t ** 1.05 + 850 * Math.max(0, t - 0.45) ** 1.9 * 2.1; });
      const pos = new Float32Array((na + 1) * (nr + 1) * 3), zn = new Float32Array(pos.length), cs = new Float32Array(pos.length), idx: number[] = [];
      for (let j = 0; j <= nr; j++) { for (let i = 0; i <= na; i++) { const a = (i / na) * TAU, rad = radii[j], x = C.x + Math.cos(a) * rad, z = C.z + Math.sin(a) * rad, o = (j * (na + 1) + i) * 3, y = land(x, z), b = ang(x, z); pos.set([x, y, z], o);
          const field = bump(118, 132, 300, 345, rad) * (1 - lakeIn(b, rad)); zn.set([rad, field, smooth(380, 560, rad + 60 * fbm(x * 0.01, z * 0.01, 4, 3))], o);
          const g = 0.86 + 0.28 * noise2(x * 0.03, z * 0.03); cs.set([g, g, g], o); if (i < na && j < nr) { const p = j * (na + 1) + i, q = p + na + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); } } if (j % 12 === 11) await ctx.breathe(); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(cs, 3)); g.setAttribute('aZ', new BufferAttribute(zn, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = sky.matte({}, { rim: 0.12, grain: 0.4, grainSize: 7, uniforms: T, head: CLOCK + 'attribute vec3 aZ; varying vec3 vZ;', vertex: 'vZ = aZ;', fragment: `{
        vec3 w = vKW; float kd = length(vKRay), y = season(w), nf = smoothstep(330.0, 60.0, kd), up = (normalize(normal) * mat3(viewMatrix)).y; vec2 p = w.xz - vec2(${C.x.toFixed(2)}, ${C.z.toFixed(2)});
        float tuft = 0.72 + 0.56 * kn(vec3(w.xz * 1.6, 2.0));
        vec3 c = four(vec3(0.17, 0.4, 0.07), vec3(0.27, 0.38, 0.06), vec3(0.46, 0.3, 0.09), vec3(0.4, 0.36, 0.28), y) * mix(1.0, tuft, nf);
        vec2 cell = floor(p * 1.9); float fl = step(0.8, kh(vec3(cell, 1.0))) * smoothstep(0.42, 0.3, length(fract(p * 1.9) - 0.5)) * smoothstep(0.42, 0.62, kn(vec3(p * 0.05, 3.0))) * nf; float hue = kh(vec3(cell, 4.0));
        c = mix(c, hue < 0.4 ? vec3(1.0, 0.95, 0.9) : hue < 0.7 ? vec3(1.0, 0.8, 0.2) : vec3(0.95, 0.35, 0.5), fl * (1.0 - smoothstep(0.7, 1.3, y) + smoothstep(3.55, 3.8, y)));
        float a = atan(p.y, p.x) * 14.0 / 6.2832, rb = (vZ.x - 118.0) / 38.0; vec2 id = vec2(floor(a), floor(rb)); float h = kh(vec3(mod(id.x, 14.0), id.y, 5.0)); vec2 e = min(fract(vec2(a, rb)), 1.0 - fract(vec2(a, rb))) * vec2(vZ.x * 0.45, 38.0);
        float row = 0.5 + 0.5 * sin((h < 0.5 ? vZ.x : p.x * 0.7 + p.y * 0.7) * 3.2); vec3 crop = four(mix(vec3(0.3, 0.2, 0.11), vec3(0.3, 0.52, 0.1), h < 0.45 ? row : 0.8), h < 0.6 ? vec3(0.86, 0.6, 0.14) : vec3(0.24, 0.42, 0.08), h < 0.6 ? vec3(0.62, 0.42, 0.18) : vec3(0.5, 0.2, 0.07), vec3(0.34, 0.26, 0.2), y) * mix(1.0, 0.62 + 0.62 * row, nf);
        crop = mix(vec3(0.12, 0.17, 0.06), crop, smoothstep(0.5, 1.6, min(e.x, e.y))); c = mix(c, crop, vZ.y);
        float fallen = smoothstep(105.0, 60.0, vZ.x) * span(y, 1.95, 2.3, 2.5, 2.7) * step(0.45, kn(vec3(p * 2.3, 6.0))); c = mix(c, mix(vec3(0.85, 0.32, 0.05), vec3(0.95, 0.6, 0.1), hue), fallen * 0.9);
        float petals = smoothstep(95.0, 30.0, vZ.x) * (1.0 - smoothstep(0.35, 0.6, y) + smoothstep(3.8, 4.0, y)) * step(0.5, kn(vec3(p * 2.6, 9.0))); c = mix(c, vec3(1.0, 0.72, 0.78), petals * 0.75);
        c = mix(c, four(vec3(0.42, 0.42, 0.46), vec3(0.4, 0.38, 0.4), vec3(0.44, 0.35, 0.32), vec3(0.42, 0.44, 0.55), y), vZ.z * smoothstep(0.93, 0.75, up) + vZ.z * 0.4);
        float path = smoothstep(2.4, 1.5, abs(vZ.x - ${(R - 13).toFixed(1)}) + (kn(vec3(p, 1.0)) - 0.5)) ; c = mix(c, vec3(0.66, 0.52, 0.36) * tuft, path * 0.8);
        float peak = smoothstep(150.0, 260.0, w.y + 60.0 * kn(vec3(p * 0.02, 2.0))) * vZ.z; float sn = max(snowAt(y) * smoothstep(0.35, 0.65, up + 0.25 * kn(w * 0.4)), peak * smoothstep(0.55, 0.75, up));
        c = mix(c, vec3(0.86, 0.9, 1.0) * (0.92 + 0.12 * kn(vec3(p * 0.5, 1.0))), sn * 0.96); gl_FragColor.rgb *= c / vec3(0.85); }` });
      const me = sp.mesh(g, m); me.frustumCulled = false;
    }
    await ctx.breathe();

    // ---- The lake: open water that skins over, cracks and clears.
    const WL = -4.2;
    {
      const g = new PlaneGeometry(1, 1, 40, 14), P = g.getAttribute('position'), nI = 41; for (let i = 0; i < P.count; i++) { const p = pol(LAKE + ((i % nI) / 40 - 0.5) * 2.5, 116 + (Math.floor(i / nI) / 14) * 275, WL); P.setXYZ(i, p.x, p.y, p.z); }
      const m = sky.shader({ side: 2, uniforms: T, head: CLOCK, vertex: '', fragment: `vec3 V = normalize(vKRay); float d = length(vKRay), y = season(vW), t = kTime; vec2 p = vW.xz; vec2 g = vec2(0.0); float a = 1.0, f = 0.16;
        for (int i = 0; i < 3; i++) { float fd = 1.0 / (1.0 + d * f * 0.06); vec3 q = vec3(p * f + t * 0.25, t * 0.25 + float(i) * 7.0); float n = kn(q); g += vec2(kn(q + vec3(0.15, 0.0, 0.0)) - n, kn(q + vec3(0.0, 0.15, 0.0)) - n) * a * fd; a *= 0.6; f *= 2.4; }
        float ice = clamp(snowAt(y + (kn(vec3(p * 0.05, 3.0)) - 0.5) * 0.3) * 1.3, 0.0, 1.0); vec3 N = normalize(vec3(-g.x * 1.5 * (1.0 - ice), 1.0, -g.y * 1.5 * (1.0 - ice))), R = reflect(V, N); R.y = abs(R.y); float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, -V), 0.0), 4.0);
        vec3 c = mix(mix(vec3(0.02, 0.17, 0.24), vec3(0.05, 0.32, 0.38), kn(vec3(p * 0.03, 1.0))) * (0.25 + 0.75 * kTop / max(0.3, max(kTop.r, kTop.b))), kSky(R), F * 0.9 + 0.1) + kSunColor * pow(max(dot(R, kSunDir), 0.0), 220.0) * 2.0;
        float cr = 1.0 - abs(kn(vec3(p * 0.09, 2.0)) * 2.0 - 1.0), cr2 = 1.0 - abs(kn(vec3(p * 0.3 + 5.0, 6.0)) * 2.0 - 1.0); float sk = 1.0 - abs(kn(vec3(p * vec2(0.5, 0.16) + kn(vec3(p * 0.05, 1.0)) * 8.0, 4.0)) * 2.0 - 1.0);
        vec3 ic = mix(vec3(0.34, 0.52, 0.72), vec3(0.6, 0.74, 0.9), kn(vec3(p * 0.06, 5.0))); ic = mix(ic, vec3(0.92, 0.97, 1.0), smoothstep(0.94, 0.99, cr) * 0.8 + smoothstep(0.95, 1.0, cr2) * 0.4 + smoothstep(0.93, 1.0, sk) * 0.4 + smoothstep(0.55, 0.75, kn(vec3(p * 0.045, 8.0))) * 0.75);
        ic = mix(ic * (0.45 + 0.4 * kHorizon), kSky(R), F * 0.7 + 0.12); col = vec4(mix(c, ic, ice), 1.0);` });
      sp.mesh(g, m).frustumCulled = false;
    }

    // ---- Materials that know the season.
    const SNOWY = `{ float up = (normalize(normal) * mat3(viewMatrix)).y, s = snowAt(season(vKW)) * smoothstep(0.25, 0.6, up + 0.2 * kn(vKW * 0.8)); gl_FragColor.rgb = mix(gl_FragColor.rgb, (kHorizon * 0.35 + vec3(0.5, 0.56, 0.7)), s); if (vColor.r > 1.6) gl_FragColor.rgb = mix(vec3(0.1, 0.15, 0.2) + 0.25 * kSky(reflect(-kV, normalize(normal) * mat3(viewMatrix))), vColor.rgb * 0.8, uLamp); }`;
    const solid = sky.matte({}, { rim: 0.22, grain: 0.22, grainSize: 1.7, uniforms: T, head: CLOCK, vertex: ' ', fragment: SNOWY });
    /** Houses rise out of the ground year by year, the nearest to the first house first. */
    const HX = pol(0, R - 18);
    const grown = sky.matte({}, { rim: 0.22, grain: 0.22, grainSize: 1.7, uniforms: T, head: CLOCK, fragment: SNOWY, vertex: `{ vec2 q = instanceMatrix[3].xz; float b = 0.25 + distance(q, vec2(${HX.x.toFixed(1)}, ${HX.z.toFixed(1)})) * 0.0085 + 0.45 * fract(dot(q, vec2(0.137, 0.211))); float k = smoothstep(b, b + 0.22, uYear); k += 0.12 * sin(k * 6.2832); transformed.y = mix(-3.0, transformed.y, k); transformed.xz *= smoothstep(0.0, 0.3, k); }` });
    /** Things that belong to one part of the year. */
    const during = (a: number, b: number, move = '', o: { side?: 0 | 1 | 2; glow?: number } = {}) => sky.matte({ side: o.side ?? 0 }, { rim: 0.35, glowVertex: o.glow ?? 0.05, uniforms: T, head: CLOCK, fragment: ' ', vertex: `{ float ph = fract(dot(instanceMatrix[3].xyz, vec3(0.137, 0.171, 0.113))); float k = span(uYear + (ph - 0.5) * 0.12, ${(a - 0.14).toFixed(2)}, ${a.toFixed(2)}, ${b.toFixed(2)}, ${(b + 0.14).toFixed(2)}); ${move} transformed *= k; }` });
    const only = (ms: Mesh[], a: number, b: number) => { sp.onTick(() => { const v = clock.value > a - 0.24 && clock.value < b + 0.24; for (const m of ms) m.visible = v; }); };
    const g3 = (p: Vector3, dy = 0) => p.setY(land(p.x, p.z) + dy);

    // ---- The tree.
    const tree = new Group(); tree.position.copy(C).setY(0); sp.add(tree); sp.onTick(() => tree.scale.setScalar(lerp(0.56, 1, smooth(-0.3, 2.6, clock.value))));
    {
      const s = new Shape(), bark = (p: Vector3, n: Vector3) => col('#4a3226', '#a5805e', 0.25 + 0.9 * noise3(p.x * 0.35, p.y * 0.05, p.z * 0.35) + 0.25 * n.y);
      const axis = (y: number) => v3(5 * Math.sin(y * 0.045), y, 4 * Math.sin(y * 0.038 + 1));
      s.add(sheet(48, 34, (u, v, o) => { const a = -u * TAU, t = 1 - v, y = -4 + t * 92, w = (5.2 * (1 - t) + 2.4 + 13 * Math.max(0, 1 - (y + 4) / 26) ** 2.6 * (0.55 + 0.75 * ridge(Math.cos(a) * 1.7 + 4, Math.sin(a) * 1.7, 2)) + 3.4 * (1 - t)) * (1 + 0.13 * Math.sin(a * 9 + y * 0.09) * (1 - t * 0.5)); o.copy(axis(y)).add(v3(Math.cos(a) * w, 0, Math.sin(a) * w)); }), {}, bark);
      const limbs: Vector3[] = [], nodes: { p: Vector3 }[] = [], rmax = (y: number) => (y < 74 ? 79 : 97), fit = (p: Vector3) => { const h = Math.hypot(p.x, p.z), m = rmax(p.y); if (h > m) { p.x *= m / h; p.z *= m / h; } return p; };
      for (let i = 0; i < 12; i++) {
        const y0 = 27 + i * 4.6, a = i * 2.4 + r.range(-0.2, 0.2), len = lerp(72, 40, i / 12), b = axis(y0), d = v3(Math.cos(a), 0, Math.sin(a)), side = v3(-d.z, 0, d.x), bend = r.range(-14, 14);
        const pts = [0, 0.25, 0.5, 0.75, 1].map((t) => fit(b.clone().addScaledVector(d, len * t).addScaledVector(side, bend * t * t).add(v3(0, len * (0.18 * t + 0.42 * t * t), 0)))); const th = lerp(4.2, 2, i / 12); limbs.push(...pts);
        s.add(tube(pts, (t) => th * (1 - t) ** 0.8 + 0.35, { seg: 12, ring: 7 }), {}, bark); for (const t of [2, 3, 4]) nodes.push({ p: pts[t] });
        for (let j = 0; j < 4; j++) { const t = 1 + j * 0.75, q = pts[Math.floor(t)].clone().lerp(pts[Math.min(4, Math.floor(t) + 1)], t % 1), k = j % 2 ? 1 : -1, e = fit(q.clone().addScaledVector(side, k * r.range(16, 30)).addScaledVector(d, r.range(4, 16)).add(v3(0, r.range(4, 20), 0))), m = q.clone().lerp(e, 0.5).add(v3(0, 3, 0)); s.add(tube([q, m, e], (x) => 1.25 * (1 - x) + 0.25, { seg: 6, ring: 5 }), {}, bark); nodes.push({ p: m }, { p: e }); }
      }
      await ctx.breathe();
      // Blossom, leaf and bare twig all hang on the same few hundred twig ends.
      const tips: Vector3[] = [], want = low ? 160 : 330;
      for (let i = 0; i < want * 3 && tips.length < want; i++) { const v = 1 - 1.62 * ((i + 0.5) / (want * 1.25) % 1), a = i * 2.39996, w = Math.sqrt(Math.max(0, 1 - v * v)), k = 0.8 + 0.3 * noise3(Math.cos(a) * 2 * w, v * 2, Math.sin(a) * 2 * w) - (i % 4 === 0 ? 0.3 : 0), p = v3(Math.cos(a) * w * 92 * k, 70 + v * 52 * k, Math.sin(a) * w * 92 * k); if (p.y < 41) continue; fit(p); tips.push(p); }
      for (const p of tips) { let b = nodes[0].p, d = 1e9; for (const n of nodes) { const q = n.p.distanceToSquared(p); if (q < d) { d = q; b = n.p; } } s.add(tube([b, b.clone().lerp(p, 0.5).add(v3(0, 2, 0)), p], (x) => 0.42 * (1 - x) + 0.12, { seg: 3, ring: 3 }), {}, '#7d5f48'); }
      await ctx.breathe(); const tm = new Mesh(s.build(), solid); tree.add(tm); await ctx.breathe();
      const cards = low ? 26 : 66, base = warp(new IcosahedronGeometry(3.7, 1), (p) => { p.multiplyScalar(0.8 + 0.5 * noise3(p.x * 0.5, p.y * 0.5, p.z * 0.5)); p.y *= 0.72; }).toNonIndexed(), bn = base.getAttribute('position').count, tot = bn + cards * 6, pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), ac = new Float32Array(tot * 4), a = v3(0, 0, 0), b = v3(0, 0, 0), n = v3(0, 0, 0), c = v3(0, 0, 0);
      for (let i = 0; i < bn; i++) { a.fromBufferAttribute(base.getAttribute('position'), i); a.toArray(pos, i * 3); n.copy(a).normalize().toArray(nor, i * 3); ac.set([0, 0, 0, -1], i * 4); } base.dispose();
      for (let i = 0; i < cards; i++) { const v = 1 - (2 * (i + 0.5)) / cards, h = i * 2.4, w = Math.sqrt(1 - v * v); n.set(Math.cos(h) * w, v * 0.8, Math.sin(h) * w); c.copy(n).multiplyScalar(r.range(3.4, 6.9)); a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); b.crossVectors(n, a).addScaledVector(n, r.range(-0.7, 0.7)).normalize(); const z = r.range(0.75, 1.35), q = [a.clone().multiplyScalar(z), b.clone().multiplyScalar(z * 0.62), a.clone().multiplyScalar(-z), b.clone().multiplyScalar(-z * 0.62)], rr = r(); [0, 1, 2, 0, 2, 3].forEach((k, j) => { const o = bn + i * 6 + j; pos.set([c.x + q[k].x, c.y + q[k].y, c.z + q[k].z], o * 3); n.toArray(nor, o * 3); ac.set([c.x, c.y, c.z, rr], o * 4); }); }
      await ctx.breathe(); const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(pos, 3)); lg.setAttribute('normal', new BufferAttribute(nor, 3)); lg.setAttribute('color', new BufferAttribute(new Float32Array(tot * 3).fill(1), 3)); lg.setAttribute('aC', new BufferAttribute(ac, 4));
      const B = pol(0, R - 10, lvl[4] + 8).sub(C);
      const lm = sky.matte({ side: 2 }, { rim: 0.2, uniforms: T, head: CLOCK + 'attribute vec4 aC; varying vec4 vL;', vertex: `{ vec3 ip = instanceMatrix[3].xyz; float ph = fract(dot(ip, vec3(0.137, 0.171, 0.113))), rr = aC.w < 0.0 ? 0.5 : aC.w, y = uYear + (ph - 0.5) * 0.22 + (rr - 0.5) * 0.2; float fall = smoothstep(2.12 + rr * 0.2, 2.62 + rr * 0.1, y);
          float b0 = 3.6 + distance(ip, vec3(${B.x.toFixed(1)}, ${B.y.toFixed(1)}, ${B.z.toFixed(1)})) * 0.0033; float drop0 = uYear > 3.4 || aC.w < 0.0 ? 0.0 : fall; float back = smoothstep(b0, b0 + 0.13, uYear + (rr - 0.5) * 0.05); float early = 0.62 + 0.38 * smoothstep(0.2, 0.9, y); float k = max(aC.w < 0.0 ? early * (1.0 - smoothstep(2.1, 2.4, y)) : early * mix(1.0, 0.42, smoothstep(0.0, 0.25, fall)) * (1.0 - smoothstep(0.8, 1.0, fall)), back * (1.0 + 0.25 * sin(back * 3.14)) * (aC.w < 0.0 ? 0.92 : 1.4));
          k *= drop0 < 0.001 ? 1.0 : smoothstep(5.0, 17.0, distance((modelMatrix * instanceMatrix * vec4(aC.xyz + vec3(drop0 * 34.0, -drop0 * drop0 * 95.0, 0.0), 1.0)).xyz, cameraPosition)); vec3 cc = aC.xyz, d = (transformed - cc) * k; float drop = back > 0.001 || aC.w < 0.0 ? 0.0 : fall; d.xz += vec2(sin(kTime * 2.0 + rr * 40.0), cos(kTime * 1.7 + rr * 60.0)) * (0.12 + drop * 2.5) * k * step(0.0, aC.w); transformed = cc * mix(0.85, 1.0, k) + d; transformed.y -= drop * drop * 95.0; transformed.x += drop * 34.0; transformed.y += sin(kTime * 0.9 + ph * 40.0) * 0.35;
          vL = vec4(y, rr, back, clamp(position.y * 0.09 + 0.5, 0.0, 1.0)); }`,
        fragment: `{ float y = vL.x, h = vL.y; vec3 pink = mix(vec3(1.0, 0.55, 0.66), vec3(1.0, 0.9, 0.9), h), green = mix(vec3(0.12, 0.34, 0.06), vec3(0.42, 0.6, 0.12), h), fire = h < 0.35 ? vec3(0.85, 0.16, 0.05) : h < 0.75 ? vec3(1.0, 0.42, 0.06) : vec3(1.0, 0.7, 0.14);
          vec3 c = mix(mix(pink, green, smoothstep(0.3, 0.75, y)), fire, smoothstep(1.45, 1.9, y + (h - 0.5) * 0.3)); c = mix(c, pink * 1.08, step(0.001, vL.z)); float sp = kn(vKW * 2.1) * 0.6 + kn(vKW * 5.3) * 0.4; c *= 0.72 + 0.6 * sp; float nr = smoothstep(80.0, 20.0, length(vKRay)), pt = smoothstep(0.38, 0.6, kn(vKW * 2.7 + 3.0 * kn(vKW * 1.1))) * 0.6 + smoothstep(0.35, 0.65, kn(vKW * 7.3)) * 0.4; c *= mix(1.0, 0.66 + 0.56 * pt, nr); gl_FragColor.rgb = gl_FragColor.rgb * c * (0.55 + 0.6 * vL.w) + c * (0.1 + 0.25 * pow(max(dot(-kV, kSunDir), 0.0), 3.0)) * kSunColor; }` });
      const im = sp.scatter(lg, lm, tips.map((p) => ({ p, r: [r.range(-0.5, 0.5), r() * 6, 0], s: r.range(1, 1.85) })))[0]; im.frustumCulled = false; tree.add(im);
      // Winter: the town hangs the bare tree with lamps.
      const gain = { value: 0 }; sp.onTick(() => { gain.value = bump(2.5, 2.85, 3.55, 3.8, clock.value); });
      const cl = ['#ffb45a', '#ff7a5a', '#ffd88a', '#8ad0ff', '#ff9ab0']; halos(sp, tips.filter((_, i) => i % 2 === 0).map((p, i) => ({ p: p.clone().add(C).add(v3(0, -3, 0)), size: 2.8, color: cl[i % 5], beat: 1 })), { gain });
    }
    await ctx.breathe();

    // ---- One house. It gains a storey every time the train comes round; the balcony is always where the train is.
    const basis = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(out, Y, out.clone().cross(Y))), HC = pol(0, R - 17.5), home = (x: number, y: number, z: number) => v3(x, y, z).applyQuaternion(basis).add(HC);
    const pane = (s: Shape, x: number, y: number, z: number, ry: number, blind: string, w = 1) => { const n = v3(Math.sin(ry), 0, Math.cos(ry)), p = v3(x, y, z); s.add(new PlaneGeometry(2.1 * w, 1.7), { p: p.clone().addScaledVector(n, 0.05), r: [0, ry, 0] }, blind).add(new PlaneGeometry(1.1 * w, 1.5), { p: p.clone().addScaledVector(n, 0.12), r: [0, ry, 0] }, lit).add(new PlaneGeometry(0.1, 1.5), { p: p.clone().addScaledVector(n, 0.16), r: [0, ry, 0] }, '#f4ead6').box(ry % 3 ? 0.4 : 2.2 * w, 0.14, ry % 3 ? 2.2 * w : 0.4, { p: p.clone().addScaledVector(n, 0.2).add(v3(0, -0.9, 0)) }, '#f4ead6'); };
    const gable = (s: Shape, w: number, d: number, y: number, h: number, roof: string, wall: string) => { for (const k of [-1, 1]) s.box(Math.hypot(w / 2 + 0.7, h), 0.3, d + 1.4, { p: [k * (w / 4 + 0.15), y + h / 2, 0], r: [0, 0, -k * Math.atan2(h, w / 2)] }, (p) => (Math.floor(p.z * 1.4) % 2 ? roof : col(roof, '#3a2a2a', 0.2))); for (const k of [-1, 1]) s.add(sheet(1, 1, (u, v, o) => o.set((u - 0.5) * w * v, y + (1 - v) * h, 0)), { p: [0, 0, (k * d) / 2], r: [0, k > 0 ? 0 : Math.PI, 0] }, wall); };
    {
      const look = [['#fff2dc', '#3f8f86'], ['#e9b98a', '#8a3f35'], ['#f2dfae', '#4a6f9a'], ['#d99a84', '#f4ead6'], ['#dfe6da', '#c9543c']];
      for (let k = 0; k < 5; k++) {
        const y0 = k ? lvl[k - 1] + 4.6 : -1.2, y1 = lvl[k] + 4.6, h = y1 - y0, w = 9 - k * 0.35, s = new Shape(), [wall, blind] = look[k];
        s.box(w, h, w, { p: [0, h / 2, 0] }, (p) => (k % 2 ? (Math.floor(p.y * 2) % 2 ? wall : col(wall, '#8a5a44', 0.25)) : col(wall, '#b9a084', smooth(3, 0, p.y) * 0.5))); s.box(w + 0.7, 0.5, w + 0.7, { p: [0, h - 0.1, 0] }, '#7a5540'); for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(0.5, h, 0.5, { p: [(x * w) / 2, h / 2, (z * w) / 2] }, '#7a5540');
        for (let y = h - 2.6; y > 1; y -= 3.6) for (let q = 0; q < 4; q++) for (const x of [-2.3, 2.3]) { const ry = (q * Math.PI) / 2; if (q === 1 && y > h - 3) continue; pane(s, Math.sin(ry) * (w / 2) + Math.cos(ry) * x, y, Math.cos(ry) * (w / 2) - Math.sin(ry) * x, ry, blind); }
        // the door and the balcony (at the bottom, a garden step), facing the line
        const f = lvl[k] + 0.9 - y0, bx = w / 2 + 2.2; s.box(4.6, 0.3, 7.4, { p: [bx, f - 0.15, 0] }, '#a9764e'); s.box(0.2, 2.5, 1.5, { p: [w / 2 + 0.02, f + 1.25, 0] }, blind).add(new PlaneGeometry(1, 1.4), { p: [w / 2 + 0.14, f + 1.5, 0], r: [0, 1.5708, 0] }, lit);
        if (k) { for (let z = -3.6; z <= 3.61; z += 0.6) s.box(0.1, 0.95, 0.1, { p: [w / 2 + 4.35, f + 0.48, z] }, '#f4ead6'); s.box(0.18, 0.14, 7.5, { p: [w / 2 + 4.35, f + 1, 0] }, '#7a5540'); for (const z of [-3.6, 3.6]) { s.box(4.4, 0.14, 0.14, { p: [bx, f + 1, z] }, '#7a5540').beam(v3(w / 2, f - 3.4, z * 0.8), v3(w / 2 + 4, f - 0.3, z * 0.8), 0.32, '#7a5540'); } for (const z of [-2.6, 2.6]) { s.box(0.6, 0.4, 1.7, { p: [w / 2 + 4.6, f + 0.7, z] }, '#8a5a3e'); for (let i = 0; i < 5; i++) s.ball(0.25, { p: [w / 2 + 4.6, f + 1, z - 0.7 + i * 0.35] }, ['#d8453a', '#5f8f3f', '#f0b03c'][(i + k) % 3], 0); } }
        else for (let z = -13; z < 14; z += 1.1) { if (Math.abs(z) < 1.5) continue; s.box(0.12, 1.1, 0.3, { p: [w / 2 + 6.6, f + 0.1, z] }, '#fffaf0'); }
        const m = sp.mesh(s.build(), solid, { p: home(0, y0, 0), q: basis }); if (k) sp.onTick(() => { const g = smooth(k - 0.62, k - 0.3, clock.value); m.visible = g > 0.001; m.scale.set(lerp(0.9, 1, g), Math.max(0.001, g), lerp(0.9, 1, g)); });
      }
      const s = new Shape(); gable(s, 9.6, 9.6, 0, 5, '#c8492f', '#fff2dc'); s.box(1.3, 4.6, 1.3, { p: [-2.6, 3.4, 2.2] }, '#a8604a').box(1.7, 0.3, 1.7, { p: [-2.6, 5.7, 2.2] }, '#e8cda4'); pane(s, 0, 1.6, 4.8, 0, '#3f8f86', 0.8); pane(s, 0, 1.6, -4.8, Math.PI, '#3f8f86', 0.8); s.beam(v3(0, 5, 0), v3(0, 7.6, 0), 0.1, '#3a3330').box(1.6, 0.5, 0.08, { p: [0.4, 7.2, 0] }, '#e2b95c');
      const roof = sp.mesh(s.build(), solid, { q: basis }), smoke = home(-2.6, 0, 2.2), pf = puffs(sp, Array.from({ length: 9 }, (_, i) => ({ p: v3(Math.sin(i) * 0.5 + i * 0.35, i * 1.7, 0), size: 0.9 + i * 0.36, a: 0.55 - i * 0.05 })), { drift: 0.4 });
      const top = () => { let y = lvl[0] + 4.6; for (let k = 1; k < 5; k++) y = lerp(y, lvl[k] + 4.6, smooth(k - 0.62, k - 0.3, clock.value)); return y; };
      void pf; sp.onTick(() => { roof.position.copy(home(0, top(), 0)); }); void smoke; sp.scene.remove(pf); roof.add(pf); pf.position.set(-2.6, 6, 2.2);
      // height marks on the door post, one for each time round: look closely
      const marks = new Shape(); for (let k = 0; k < 7; k++) marks.box(0.04, 0.05, 0.5, { p: [4.56, lvl[0] + 1.9 + k * 0.16, 1.05] }, '#d8453a'); sp.mesh(marks.build(), solid, { p: home(0, 0, 0), q: basis });
    }
    await ctx.breathe();

    // ---- The one who waves.
    {
      const cloth = sky.matte({ side: 2 }, { rim: 0.35, glowVertex: 0.24 });
      const body = (o: { coat: string; skirt?: string; hair: string; hat?: string; scarf?: boolean; sit?: boolean }) => {
        const s = new Shape(); if (o.skirt) s.cyl(0.2, 0.4, 0.75, { p: [0, 0.55, 0] }, o.skirt, 10); else if (o.sit) s.box(0.42, 0.2, 0.62, { p: [0, 0.6, -0.25] }, '#8a4a5c').box(0.4, 0.3, 0.16, { p: [0, 0.45, -0.52] }, '#8a4a5c'); else for (const x of [-0.12, 0.12]) s.cyl(0.09, 0.09, 0.75, { p: [x, 0.38, 0] }, '#3d4a63', 6); for (const x of [-0.12, 0.12]) s.box(0.14, 0.1, 0.26, { p: [x, 0.05, o.sit ? -0.6 : -0.04] }, '#4a3226');
        s.cyl(0.19, 0.27, 0.72, { p: [0, 1.08, 0] }, o.coat, 10).ball(0.215, { p: [0, 1.66, 0] }, '#f0bd96', 2).ball(0.235, { p: [0, 1.71, 0.045] }, o.hair, 2).ball(0.028, { p: [-0.075, 1.67, -0.205] }, '#2a2020', 0).ball(0.028, { p: [0.075, 1.67, -0.205] }, '#2a2020', 0).beam(v3(-0.24, 1.36, 0), v3(-0.34, 0.86, -0.06), 0.12, o.coat).ball(0.075, { p: [-0.35, 0.82, -0.07] }, '#f0bd96', 1);
        if (o.hat) s.cyl(0.4, 0.4, 0.04, { p: [0, 1.83, 0.02] }, o.hat, 14).cyl(0.2, 0.23, 0.18, { p: [0, 1.92, 0.02] }, o.hat, 12); if (o.scarf) s.torus(0.2, 0.085, { p: [0, 1.45, 0], r: [1.57, 0, 0] }, '#e0281f', 14); return s.build();
      };
      const arm = (coat: string) => new Shape().beam(v3(0, 0, 0), v3(0.05, 0.56, 0), 0.12, coat).ball(0.09, { p: [0.06, 0.63, 0] }, '#f0bd96', 1).build(), tail = sheet(2, 9, (u, v, o) => o.set((u - 0.5) * 0.22, 0, v * 1.15)), tm = sky.matte({ side: 2, vertexColors: false, color: '#e0281f' }, { rim: 0.4, vertex: 'transformed.y += sin(position.z * 5.0 - kTime * 7.0) * 0.14 * position.z; transformed.x += sin(position.z * 3.5 - kTime * 5.0) * 0.12 * position.z;' });
      type Who = { k: number; z: number; x?: number; size: number; coat: string; skirt?: string; hair: string; hat?: string; scarf?: boolean; sit?: boolean; wave?: number; hop?: number };
      const cast: Who[] = [
        { k: 0, z: 0.4, x: 9.2, size: 1.05, coat: '#f0b03c', hair: '#6a3a22', scarf: true, wave: 9, hop: 0.32 },
        { k: 1, z: 0.7, size: 1.45, coat: '#4d9ab0', hair: '#6a3a22', hat: '#f0d58a', scarf: true, wave: 6 },
        { k: 2, z: 0.9, size: 1.62, coat: '#3f6a4a', hair: '#6a3a22', scarf: true, wave: 5 }, { k: 2, z: -0.25, size: 1.55, coat: '#c9543c', skirt: '#8a3f45', hair: '#2f2622', wave: 4.5 }, { k: 2, z: 1.9, size: 0.85, coat: '#f3c9c0', skirt: '#e58aa4', hair: '#6a3a22', wave: 9, hop: 0.2 },
        { k: 3, z: 0.6, size: 1.5, coat: '#5a5f7a', hair: '#f4f4f8', scarf: true, sit: true, wave: 2.4 }, { k: 3, z: -0.9, size: 1.5, coat: '#8a4a5c', skirt: '#5a3a5c', hair: '#6a3a22', wave: 4 },
        { k: 4, z: -0.8, size: 1.08, coat: '#f0b03c', hair: '#3a2620', scarf: true, wave: 9, hop: 0.32 },
      ];
      for (const c of cast) {
        const g = new Group(), x = c.x ?? 7.6, y = lvl[c.k] + 0.92 - (c.sit ? 0.42 : 0); g.scale.setScalar(c.size); g.position.copy(home(x, y, -c.z * 1.4)); g.add(new Mesh(body(c), cloth)); const a = new Mesh(arm(c.coat), cloth); a.position.set(0.23, 1.36, 0); g.add(a); if (c.scarf) { const t = new Mesh(tail, tm); t.position.set(0.05, 1.46, 0.18); g.add(t); } sp.add(g); const base = g.position.y;
        sp.onTick((_, t) => { g.visible = Math.abs(t.s - pass[c.k]) < 230; if (!g.visible) return; const d = t.eye.clone().sub(g.position), yaw = Math.atan2(-d.x, -d.z), near = smooth(170, 90, Math.hypot(d.x, d.z)), hop = c.hop ? Math.abs(Math.sin(t.time * 5.2)) * c.hop * near : 0; g.rotation.y = yaw; g.position.y = base + hop; a.rotation.z = lerp(-2.7, -0.35 + 0.5 * Math.sin(t.time * (c.wave ?? 5)), near); });
      }
      // The chair. It is there in the last winter, and it is there in the spring.
      const ch = new Shape(), W = '#7a4a32'; ch.box(0.9, 0.1, 0.85, { p: [0, 0.68, 0] }, W); for (const z of [-0.38, 0.38]) { ch.box(0.09, 1.2, 0.09, { p: [z, 1.15, 0.42], r: [0.14, 0, 0] }, W).beam(v3(z, 0.1, -0.34), v3(z, 0.95, -0.34), 0.09, W).beam(v3(z, 0.95, -0.36), v3(z, 0.95, 0.42), 0.08, W); ch.torus(1.1, 0.05, { p: [z, 1.14, 0], r: [0, 1.57, -1.95] }, W, 12, 0.78); } for (let i = 0; i < 4; i++) ch.box(0.08, 1, 0.05, { p: [-0.24 + i * 0.16, 1.25, 0.44], r: [0.14, 0, 0] }, W); ch.box(0.96, 0.1, 0.1, { p: [0, 1.75, 0.51] }, W); const cg = ch.build(), blanket = new Shape().box(0.86, 0.12, 0.7, { p: [0, 0.78, 0.02] }, '#8a4a5c').box(0.86, 0.1, 0.66, { p: [0, 0.88, 0.02] }, '#d9b25c').build();
      for (const k of [3, 4]) { const p = { p: home(7.35, lvl[k] + 0.92, -0.6 * 1.4), q: basis.clone().multiply(new Quaternion().setFromAxisAngle(Y, -1.5708)), s: [1.5, 1.12, 1.5] as [number, number, number] }; sp.mesh(cg, cloth, p, pass[k], 230); if (k === 4) sp.mesh(blanket, cloth, p, pass[k], 230); }
      const lan = new Shape().cyl(0.2, 0.24, 0.5, { p: [0, 0.35, 0] }, lit, 8).cone(0.28, 0.25, { p: [0, 0.72, 0] }, '#4a3a34', 8).build(), lh = []; for (const k of [2, 3, 4]) for (const z of [-3.2, 3.2]) { sp.mesh(lan, solid, { p: home(8.4, lvl[k] + 1.9, z) }, pass[k], 300); lh.push({ p: home(8.4, lvl[k] + 2.3, z), size: 1.5, color: '#ffa04a' }); } halos(sp, lh, { gain: lamp });
      const dog = new Shape().box(0.32, 0.36, 0.85, { p: [0, 0.5, 0] }, '#c98a4a').box(0.28, 0.3, 0.36, { p: [0, 0.86, -0.5] }, '#c98a4a').box(0.16, 0.14, 0.2, { p: [0, 0.8, -0.74] }, '#5a3a28').beam(v3(0, 0.62, 0.4), v3(0, 1, 0.62), 0.09, '#f4ead6'); for (const x of [-0.12, 0.12]) { dog.box(0.08, 0.2, 0.12, { p: [x * 1.3, 1.03, -0.46] }, '#5a3a28'); for (const z of [-0.32, 0.32]) dog.box(0.1, 0.36, 0.1, { p: [x, 0.18, z] }, '#c98a4a'); }
      const dg = dog.build(); for (const k of [0, 4]) { const m = sp.mesh(dg, cloth, { p: home(k ? 7.6 : 9.3, lvl[k] + 0.92, k ? 2.6 : -2.4), s: 1.2 }, pass[k], 230), b = m.position.y; sp.onTick((_, t) => { m.rotation.y = Math.atan2(-(t.eye.x - m.position.x), -(t.eye.z - m.position.z)); m.position.y = b + Math.abs(Math.sin(t.time * 6.3)) * 0.25; }); }
      // Secret: the red kite. Flown, lost to the tree, seen in it every year, and given back.
      const kg = new Shape().add(sheet(2, 2, (u, v, o) => { const x = u - 0.5, y = 0.5 - v; o.set((x - y) * 1.7, (x + y) * 2.2, -Math.abs(x - y) * 0.35); }), {}, (p) => (p.x * p.y > 0 ? '#ff3a26' : '#ffc83c')); for (let i = 0; i < 7; i++) kg.box(0.5, 0.16, 0.05, { p: [Math.sin(i) * 0.3, -2.6 - i * 0.75, i * 0.12], r: [0, 0, i % 2 ? 0.5 : -0.5] }, i % 2 ? '#ffc83c' : '#ff3a26');
      const kite = sp.mesh(kg.build(), sky.matte({ side: 2 }, { rim: 0.2, glowVertex: 0.35 })), str = sp.mesh(new Shape().beam(v3(0, 0, 0), v3(0, 1, 0), 1).build(), cloth), f0 = home(6, lvl[0] + 9.5, -12), f4 = home(5, lvl[4] + 7.6, -11), stuck = home(-5, lvl[2] + 9, -17), h0 = home(9.2, lvl[0] + 2.6, 0), h4 = home(7.6, lvl[4] + 2.6, 1.1);
      sp.onTick((_, t) => { const y = clock.value, a = smooth(0.3, 0.6, y), b = smooth(3.55, 3.85, y), fly = Math.max(1 - a, b); kite.position.copy(f0).lerp(stuck, a).lerp(f4, b); kite.position.y += fly * Math.sin(t.time * 1.3) * 0.9; kite.lookAt(t.eye.x, kite.position.y - 2, t.eye.z); kite.rotateZ(fly * 0.3 * Math.sin(t.time * 1.9) + (1 - fly) * 0.7); const e = y < 2 ? h0 : h4, d = kite.position.clone().sub(e), l = d.length(); str.visible = fly > 0.9; str.position.copy(e); str.quaternion.setFromUnitVectors(Y, d.normalize()); str.scale.set(0.03, l, 0.03); });
    }
    await ctx.breathe();

    // ---- The town that comes.
    const used: Vector3[] = [];
    {
      const mk = (w: number, h: number, d: number, wall: string, roof: string, blind: string) => { const s = new Shape(); s.box(w, h + 3, d, { p: [0, h / 2 - 1.5, 0] }, wall); gable(s, w + 0.6, d, h, w * 0.55, roof, wall); s.box(1, 2.4, 1, { p: [w * 0.25, h + w * 0.45, d * 0.2] }, '#a8705a'); for (let y = 1.8; y < h; y += 3.1) for (let q = 0; q < 4; q++) { const ry = (q * Math.PI) / 2, half = q % 2 ? w / 2 : d / 2, along = q % 2 ? d : w; for (const x of [-along * 0.26, along * 0.26]) { const n = v3(Math.sin(ry), 0, Math.cos(ry)), p = n.clone().multiplyScalar(half).add(v3(Math.cos(ry) * x, y, -Math.sin(ry) * x)); s.add(new PlaneGeometry(1.9, 1.6), { p: p.clone().addScaledVector(n, 0.05), r: [0, ry, 0] }, blind).add(new PlaneGeometry(1, 1.4), { p: p.clone().addScaledVector(n, 0.12), r: [0, ry, 0] }, lit); } } return s.build(); };
      const kinds = [mk(7, 6, 8, '#fff2dc', '#b9502f', '#4c8a8a'), mk(6, 9.5, 7, '#e9c49a', '#7a4a5c', '#8a3f35'), mk(8, 6.5, 10, '#dfe0cc', '#c8683a', '#4a6f9a')], lists: Pose[][] = [[], [], []], lanes: { p: Vector3; size: number; color: string }[] = [];
      for (let i = 0; i < 600 && used.length < (low ? 66 : 124); i++) { const inner = i % 3 === 0, a = inner ? r.range(-2.2, 2.2) : r.range(-0.95, 0.95) + (r() < 0.15 ? 0.5 : 0), rad = inner ? r.range(34, 78) : 122 + r() ** 1.3 * 190, p = g3(pol(a, rad)); if (p.distanceTo(HC) < 17 || lakeIn(a, rad) > 0.02 || used.some((q) => q.distanceTo(p) < 12) || tr.near(p.x, p.z).d < 13) continue; used.push(p); lists[used.length % 3].push({ p, r: [0, -(PHI + a * spin) + Math.round(r() * 3) * 1.5708 + r.range(-0.2, 0.2), 0], s: r.range(0.85, 1.25) }); if (used.length % 2) lanes.push({ p: p.clone().add(v3(5, 4, 5)), size: 4.5, color: '#ffa94e' }); }
      await ctx.breathe(); kinds.forEach((g, i) => sp.scatter(g, grown, lists[i])); const lg = { value: 0 }; sp.onTick(() => { lg.value = 0.8 * bump(1.7, 2.4, 3.4, 3.7, clock.value); }); halos(sp, lanes, { gain: lg });
      const c = new Shape().box(7, 26, 7, { p: [0, 12, 0] }, '#f0dcc0').box(10, 11, 20, { p: [0, 4, 13] }, '#f0dcc0').cone(6, 14, { p: [0, 32, 0], r: [0, 0.785, 0] }, '#3f7f86', 4).box(7.8, 0.6, 7.8, { p: [0, 25, 0] }, '#c9a565'); for (let q = 0; q < 4; q++) { const ry = q * 1.5708, n = v3(Math.sin(ry), 0, Math.cos(ry)); c.cyl(1.9, 1.9, 0.2, { p: n.clone().multiplyScalar(3.55).add(v3(0, 20, 0)), r: [1.5708, 0, q % 2 ? 1.5708 : 0] }, lit, 16); for (const y of [6, 12]) c.add(new PlaneGeometry(1.2, 3), { p: n.clone().multiplyScalar(3.56).add(v3(0, y, 0)), r: [0, ry, 0] }, lit); } gable(c, 11, 20, 9.5, 6, '#b9502f', '#f0dcc0'); sp.scatter(c.build(), grown, [{ p: g3(pol(0.42, 178)), r: [0, -(PHI + 0.42 * spin) + 1.57, 0], s: 1.2 }]);
    }
    await ctx.breathe();

    // ---- Woods and orchards that turn with the year.
    {
      const leafy = sky.matte({}, { rim: 0.3, grain: 0.4, grainSize: 0.9, uniforms: T, head: CLOCK + 'varying float vP;', vertex: `{ vec3 ip = instanceMatrix[3].xyz; vP = fract(dot(ip, vec3(0.137, 0.171, 0.113))); float y = season(ip) + (vP - 0.5) * 0.15; float bare = span(y, 2.35, 2.7, 3.5, 3.76); transformed = mix(transformed, vec3(transformed.x * 0.55, 3.2 + (transformed.y - 3.2) * 0.5, transformed.z * 0.55), bare); }`, fragment: `{ float y = season(vKW); vec3 c = four(vP < 0.4 ? vec3(1.0, 0.66, 0.74) : vec3(0.45, 0.66, 0.16), vec3(0.16, 0.38, 0.09) * (0.8 + 0.7 * vP), vP < 0.4 ? vec3(0.85, 0.2, 0.06) : vP < 0.75 ? vec3(1.0, 0.5, 0.08) : vec3(0.95, 0.72, 0.16), vec3(0.62, 0.62, 0.72), y); gl_FragColor.rgb *= c; }` });
      await ctx.breathe(); const crown = new Shape(); for (const [x, y, z, k] of [[0, 5.4, 0, 2.8], [1.4, 4, 0.7, 2]]) crown.add(warp(new IcosahedronGeometry(k, k > 2.5 ? 1 : 0), (p) => { p.multiplyScalar(0.8 + 0.45 * noise3(p.x, p.y, p.z)); }), { p: [x, y, z] }, (p) => col('#8f8f8f', '#ffffff', p.y / 7.5)); const cg = crown.build(), tg = new Shape().cyl(0.25, 0.45, 5, { p: [0, 1.8, 0] }, '#6a4c38', 5).beam(v3(0, 3, 0), v3(1.8, 5.4, 0.6), 0.2, '#6a4c38').beam(v3(0, 3.2, 0), v3(-1.5, 5.8, -1), 0.2, '#6a4c38').build();
      const fir = new Shape(); for (let i = 0; i < 4; i++) fir.cone(2.6 - i * 0.55, 3.6, { p: [0, 3 + i * 2.1, 0] }, (p) => col('#17402f', '#3f7a4a', (p.y - 1.5 - i * 2.1) / 3.4), 8); fir.cyl(0.3, 0.4, 3, { p: [0, 0.4, 0] }, '#5a4030', 5);
      const a: Pose[] = [], b: Pose[] = []; for (let i = 0; i < 1500 && a.length < (low ? 50 : 190); i++) { const an = r() * TAU, rad = r() < 0.55 ? r.range(118, 230) : r.range(230, 380), p = g3(pol(an, rad)); if (lakeIn(an, rad) > 0.02 || tr.near(p.x, p.z).d < 13 || noise2(p.x * 0.012, p.z * 0.012) < 0.45 || used.some((q) => q.distanceTo(p) < 11)) continue; a.push({ p, r: [0, r() * 6, 0], s: r.range(0.9, 1.7) }); }
      for (let i = 0; i < 1500 && b.length < (low ? 76 : 240); i++) { const an = r() * TAU, rad = r.range(330, 640), p = g3(pol(an, rad), -0.5); if (lakeIn(an, rad) > 0.01 || tr.near(p.x, p.z).d < 24 || noise2(p.x * 0.01 + 5, p.z * 0.01) < 0.42) continue; b.push({ p, r: [0, r() * 6, 0], s: r.range(1.3, 2.8) }); }
      for (let i = 0; i < (low ? 14 : 30); i++) { const p = g3(pol(r() * TAU, r.range(46, 80))); if (p.distanceTo(HC) > 17 && !used.some((q) => q.distanceTo(p) < 9)) a.push({ p, r: [0, r() * 6, 0], s: r.range(0.5, 0.8) }); }
      sp.scatter(cg, leafy, a); sp.scatter(tg, solid, a); sp.scatter(fir.build(), solid, b);
    }
    await ctx.breathe();

    // ---- What each season brings. Summer sails; autumn stacks, fires and geese; winter skaters.
    {
      const lake = (rad: [number, number]) => { for (let i = 0; i < 40; i++) { const a = LAKE + r.range(-0.9, 0.9), q = r.range(...rad); if (lakeIn(a, q) > 0.95) return pol(a, q, WL); } return pol(LAKE, 220, WL); };
      const sail = new Shape().add(sheet(8, 5, (u, v, o) => { const z = (u - 0.5) * 2, a = (v - 0.5) * Math.PI, w = 1.1 * (1 - Math.abs(z) ** 2.6) + 0.03; o.set(Math.sin(a) * w, 0.9 + 0.4 * z * z - Math.cos(a) * 1.1, z * 3.4); }), {}, '#b8452f').cyl(0.07, 0.09, 8, { p: [0, 4.4, -0.4] }, '#6e4a30', 5).add(sheet(4, 6, (u, v, o) => { const h = 1 - v; o.set(Math.sin(u * 3.14) * 0.7, 1.7 + h * 6.4, -0.2 + u * 3.7 * (1 - h * 0.9)); }), {}, '#fff7e6').add(sheet(3, 5, (u, v, o) => { const h = 1 - v; o.set(Math.sin(u * 3.14) * 0.5, 1.5 + h * 5.6, -0.7 - u * 2.7 * (1 - h)); }), {}, '#f0b03c');
      only(sp.scatter(sail.build(), during(0.05, 2.25, 'transformed.x += transformed.y * 0.09 * sin(kTime * 0.8 + ph * 30.0); transformed.z += sin(kTime * 0.13 + ph * 30.0) * 14.0;', { side: 2, glow: 0.15 }), Array.from({ length: 22 }, () => ({ p: lake([142, 335]), r: [0, r() * 6, 0] as [number, number, number], s: r.range(1.2, 2.1) }))), 0, 2.25);
      const sk = (coat: string, hat: string) => new Shape().cone(0.42, 1.2, { p: [0, 0.85, 0] }, coat, 8).ball(0.22, { p: [0, 1.62, 0] }, '#f0bd96', 1).ball(0.23, { p: [0, 1.72, 0.03] }, hat, 1).torus(0.2, 0.08, { p: [0, 1.42, 0], r: [1.57, 0, 0] }, '#f7ecd6', 8).beam(v3(-0.25, 1.3, 0), v3(-0.85, 1.05, 0.2), 0.13, coat).beam(v3(0.25, 1.3, 0), v3(0.85, 1.15, -0.2), 0.13, coat).beam(v3(0, 0.4, 0), v3(0.1, 0.02, 0.6), 0.14, '#3a3340').box(0.1, 0.12, 0.6, { p: [-0.12, 0.05, 0] }, '#e8eef8').build();
      const skm = during(2.78, 3.5, 'float w = kTime * (0.35 + ph * 0.4) + ph * 60.0, q = 5.0 + ph * 11.0; float cs = cos(w), sn = sin(w); transformed.x += transformed.y * 0.22; transformed.xz = vec2(cs * transformed.x - sn * transformed.z, sn * transformed.x + cs * transformed.z) + vec2(cs, sn) * q;', { glow: 0.25 });
      for (const [c, h] of [['#d8453a', '#33476b'], ['#3f7fa0', '#e2b95c'], ['#e2a03c', '#8a3f45']]) only(sp.scatter(sk(c, h), skm, Array.from({ length: low ? 14 : 26 }, () => ({ p: lake([134, 235]), s: 2.2 }))), 2.78, 3.5);
      const pole = new Shape().cyl(0.08, 0.1, 5, { p: [0, 2.5, 0] }, '#4a3a34', 5).ball(0.36, { p: [0, 5, 0] }, () => new Color(4, 2, 0.8), 1), HK = pol(LAKE, 214, WL), hx = HK.clone().sub(C).setY(0).normalize(), pl = Array.from({ length: 46 }, (_, i) => { if (i > 33) return { p: lake([134, 170]), s: 1.3 }; // from high up, the lanterns on the ice draw a heart
        const q = (i / 34) * TAU, a = 16 * Math.sin(q) ** 3, b = 13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q); return { p: HK.clone().addScaledVector(v3(-hx.z, 0, hx.x), a * 2.9).addScaledVector(hx, b * 3.1), s: 1.3 }; }), pg = { value: 0 }; sp.scatter(pole.build(), during(2.72, 3.52), pl); sp.onTick(() => { pg.value = bump(2.7, 2.85, 3.48, 3.6, clock.value); }); halos(sp, pl.map((q) => ({ p: q.p.clone().add(v3(0, 6.6, 0)), size: 6, color: '#ff9c4a', beat: 1 })), { gain: pg });
      const tent = new Shape().cone(3, 3.4, { p: [0, 3.9, 0] }, '#d8453a', 8).cyl(2.7, 2.7, 2.4, { p: [0, 1.1, 0] }, (p) => (Math.floor(Math.atan2(p.z, p.x) * 2.55 + 9) % 2 ? '#fff3dc' : '#d8453a'), 16).box(1.4, 1.8, 0.2, { p: [0, 0.9, 2.7] }, () => new Color(3, 1.7, 0.6)); only(sp.scatter(tent.build(), during(2.74, 3.5), Array.from({ length: 11 }, () => ({ p: lake([140, 250]), r: [0, r() * 6, 0] as [number, number, number], s: 1.7 }))), 2.74, 3.5);
      await ctx.breathe(); // harvest
      const spot = (lo: number, hi: number) => { for (let i = 0; i < 60; i++) { const a = r() * TAU, q = r.range(lo, hi), p = pol(a, q); if (lakeIn(a, q) < 0.01 && !used.some((u) => u.distanceTo(p) < 11) && tr.near(p.x, p.z).d > 15) return g3(p); } return g3(pol(1, 200)); };
      const stack = new Shape().lathe([[0.02, 3.6], [0.7, 3.1], [1.6, 1.9], [1.75, 0.8], [1.4, -0.3]], {}, (p) => col('#b9812f', '#f0c65c', p.y / 3 + 0.3 * noise3(p.x * 3, p.y * 3, p.z * 3)), 7).cyl(0.06, 0.06, 1.4, { p: [0, 3.9, 0] }, '#6e4a30', 4); only(sp.scatter(stack.build(), during(1.55, 2.5, '', { glow: 0.2 }), Array.from({ length: low ? 40 : 90 }, () => ({ p: spot(117, 290), r: [0, r() * 6, 0] as [number, number, number], s: r.range(0.9, 1.5) }))), 1.55, 2.5);
      const fires = Array.from({ length: 14 }, (_, i) => spot(116, i % 2 ? 165 : 230)), fl = new Shape(); for (let i = 0; i < 9; i++) { const a = i * 0.7, d = i % 3 ? 1.1 : 0.2; fl.cone(0.8, 3.6 + (i % 3) * 1.1, { p: [Math.cos(a) * d, 1.8 + (i % 2) * 0.6, Math.sin(a) * d] }, (p) => new Color(4, 0.6 + 0.55 * Math.max(0, 3 - p.y), 0.1), 5); } for (let i = 0; i < 6; i++) fl.beam(v3(Math.cos(i) * 2, 0, Math.sin(i) * 2), v3(0, 1.8, 0), 0.35, '#3a2820');
      only(sp.scatter(fl.build(), during(1.75, 2.42, 'float tw = max(0.0, transformed.y - 1.0); transformed.x += sin(kTime * 9.0 + transformed.y * 2.0 + ph * 30.0) * 0.18 * tw; transformed.y *= 0.9 + 0.2 * sin(kTime * 11.0 + position.x * 5.0 + ph * 20.0);', { glow: 0.6 }), fires.map((p) => ({ p, s: 1.5 }))), 1.75, 2.42); const fg = { value: 0 }; sp.onTick(() => { fg.value = bump(1.65, 1.85, 2.35, 2.5, clock.value); });
      halos(sp, fires.map((p) => ({ p: p.clone().add(v3(0, 3, 0)), size: 19, color: '#ff7a28', beat: 1 })), { gain: fg, core: 0.05 });
      const sparks = []; for (const p of fires) for (let i = 0; i < 9; i++) sparks.push({ p: p.clone().add(v3(r.range(-3, 3) + i * 0.5, 5 + i * 2 + r() * 2, r.range(-3, 3))), size: 0.7, color: '#ffae40', beat: 1 }); halos(sp, sparks, { gain: fg });
      const folk = new Shape().cone(0.45, 1.3, { p: [0, 0.8, 0] }, '#7a4a3a', 7).ball(0.25, { p: [0, 1.62, 0] }, '#f0bd96', 0).cyl(0.42, 0.42, 0.05, { p: [0, 1.78, 0] }, '#e2b95c', 10).beam(v3(0.2, 1.25, 0), v3(0.5, 1.9, -0.2), 0.12, '#7a4a3a').build(), ring: Pose[] = []; for (const p of fires) for (let i = 0; i < 7; i++) { const a = i * 0.9; ring.push({ p: g3(p.clone().add(v3(Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5))), r: [0, -a + 1.57, 0], s: 1.6 }); } only(sp.scatter(folk, during(1.72, 2.44, 'transformed.y += abs(sin(kTime * 4.0 + ph * 30.0)) * 0.3;', { glow: 0.15 }), ring), 1.72, 2.44);
    }
    await ctx.breathe();

    // ---- Close to the line on the outer side: sheep and a dry-stone wall at first, then a road, a fair and balloons, then market and snowmen.
    {
      const near = (a: number, rad: number) => { const p = pol(a, rad); return lakeIn(a, rad) > 0.01 ? null : g3(p); };
      const sheep = new Shape().ball(0.75, { p: [0, 0.95, 0], s: [0.85, 0.8, 1.25] }, '#fff8ea', 1).ball(0.3, { p: [0, 1.15, -1.05] }, '#3a332f', 1); for (const x of [-0.3, 0.3]) for (const z of [-0.5, 0.5]) sheep.cyl(0.08, 0.08, 0.8, { p: [x, 0.35, z] }, '#3a332f', 4);
      const sl: Pose[] = []; for (const a0 of [-0.35, 0.12, 0.62, 1.05, -1.4]) for (let i = 0; i < 12; i++) { const p = near(a0 + r.range(-0.11, 0.11), r.range(113, 128)); if (p) sl.push({ p, r: [0, r() * 6, 0], s: r.range(1.1, 1.5) }); } only(sp.scatter(sheep.build(), during(-0.4, 1.9, 'transformed.y += 0.06 * sin(kTime * 2.0 + ph * 40.0);', { glow: 0.12 }), sl), -0.5, 1.9);
      const st = new Shape(); for (let i = 0; i < 5; i++) st.box(1.05, 0.8 + 0.2 * (i % 2), 0.7, { p: [i * 1.05 - 2.1, 0.3, 0.1 * (i % 3)], r: [0, 0.08 * (i % 3), 0.04 * (i % 2)] }, ['#b9ab98', '#9c9086', '#cbbfa8'][i % 3]); const wl: Pose[] = []; for (let a = -Math.PI; a < Math.PI; a += 5.3 / 131) { if (noise2(a * 4, 3) < 0.3) continue; const p = near(a, 131); if (p) wl.push({ p, r: [0, -(PHI + a * spin) + 1.5708, 0] }); } sp.scatter(st.build(), solid, wl);
      // poplars, planted small in the first spring and tall by the last
      const pop = new Shape().lathe([[0.02, 15], [0.9, 12], [1.6, 7], [1.3, 3], [0.3, 1.6]], {}, (p) => col('#8a8a8a', '#ffffff', p.y / 14 + 0.4 * noise3(p.x * 2, p.y, p.z * 2) - 0.1), 8).build(), pm = sky.matte({}, { rim: 0.3, grain: 0.4, grainSize: 0.8, uniforms: T, head: CLOCK, vertex: `{ float y = season(instanceMatrix[3].xyz), k = 0.4 + 0.6 * smoothstep(0.0, 3.0, uYear); float bare = span(y, 2.35, 2.7, 3.5, 3.76); transformed.xz *= k * (1.0 - 0.6 * bare); transformed.y *= k; transformed.x += 0.012 * transformed.y * transformed.y * k * sin(kTime * 1.1 + instanceMatrix[3].x) * 0.25; }`, fragment: `gl_FragColor.rgb *= four(vec3(0.5, 0.72, 0.2), vec3(0.2, 0.42, 0.1), vec3(1.0, 0.68, 0.1), vec3(0.6, 0.58, 0.66), season(vKW));` });
      const pp: Pose[] = []; for (const a0 of [-0.95, 0.85, -1.75]) for (let i = 0; i < 8; i++) { const p = near(a0 + i * 0.05, 137 + (i % 2)); if (p) pp.push({ p, s: r.range(0.85, 1.15) }); } sp.scatter(pop, pm, pp);
      await ctx.breathe(); const bal = (a: string, b: string) => { const g = sheet(16, 12, (u, v, o) => { const an = -u * TAU, t = 1 - v, w = t < 0.35 ? lerp(0.16, 0.88, (t / 0.35) ** 0.8) : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2)) ; o.set(Math.cos(an) * w * 7, 6 + t * 17, Math.sin(an) * w * 7); }), h = new Shape().add(g, {}, '#ffffff'), q = h.parts[0].getAttribute('position'), c = h.parts[0].getAttribute('color'), m = v3(0, 0, 0), k = new Color(); for (let i = 0; i < q.count; i += 3) { m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(v3(q.getX(i + j), q.getY(i + j), q.getZ(i + j))); const z = Math.floor((Math.atan2(m.z, m.x) / TAU) * 16 + 16); k.set(m.y / 3 > 19.5 || (m.y / 3 > 13 && m.y / 3 < 14.4) ? '#fff3dc' : z % 2 ? a : b); for (let j = 0; j < 3; j++) c.setXYZ(i + j, k.r, k.g, k.b); }
        h.box(1.9, 1.5, 1.9, { p: [0, 0.8, 0] }, '#a8703f').box(2.1, 0.2, 2.1, { p: [0, 1.6, 0] }, '#6e4a30'); for (const x of [-0.85, 0.85]) for (const z of [-0.85, 0.85]) h.beam(v3(x, 1.6, z), v3(x * 1.2, 6.2, z * 1.2), 0.07, '#4a3a30'); h.ball(0.24, { p: [0, 2.6, 0] }, '#f0bd96', 1).cone(0.4, 1.1, { p: [0, 1.9, 0] }, '#3f6a8a', 7).cone(0.35, 1.2, { p: [0, 5, 0] }, () => new Color(4, 1.8, 0.5), 5); return h.build(); };
      const rise = 'k = 1.0; float up = uYear > 2.6 ? uYear - 3.45 : uYear - 0.62; transformed.y += (smoothstep(0.0, 0.5, up - ph * 0.12) * (22.0 + ph * 26.0) + max(0.0, up - 0.5) * 46.0) + sin(kTime * 0.4 + ph * 20.0) * 1.5; transformed.xz += 6.0 * vec2(sin(kTime * 0.1 + ph * 9.0), cos(kTime * 0.08 + ph * 7.0)); k *= span(uYear, 0.45, 0.62, 1.75, 2.0) + smoothstep(3.3, 3.5, uYear);';
      [['#d8453a', '#f0b03c'], ['#3f7fa0', '#8fc4c0'], ['#8a4a7c', '#f3a0a8']].forEach(([a, b], i) => { const l: Pose[] = []; for (let j = 0; j < 4; j++) { const p = near([-0.5, 0.28, 0.66, 1.15][j] + i * 0.09, 146 + ((i * 3 + j * 5) % 7) * 14); if (p) l.push({ p, s: r.range(0.9, 1.25), r: [0, r() * 6, 0] }); } const ms = sp.scatter(bal(a, b), during(-1, 9, rise, { glow: 0.12 }), l); for (const m of ms) m.frustumCulled = false; sp.onTick(() => { for (const m of ms) m.visible = (clock.value > 0.44 && clock.value < 2.01) || clock.value > 3.29; }); });
    }
    await ctx.breathe();

    // ---- The line's own timberwork, with lamps; the clouds; the summer storm.
    {
      const s = new Shape(), W = '#7a5a44', st = S0 + 150; for (let q = st; q < L - 60; q += 9) { const f = tr.at(q), e = tr.at(q + 9), a = f.p.clone().addScaledVector(f.up, -1.1), b = e.p.clone().addScaledVector(e.up, -1.1); for (const x of [-1, 1]) s.beam(a.clone().addScaledVector(f.right, x), b.clone().addScaledVector(e.right, x), 0.34, W, 0.6); s.box(4.4, 0.2, 0.4, { p: f.p.clone().addScaledVector(f.up, -0.75), q: f.quat }, '#5d4435'); }
      await ctx.breathe(); const N12 = 15; for (let i = 0; i < N12; i++) { const a = ((i + 0.5) / N12) * TAU, foot = pol(a, R + 7.4), ys: number[] = []; for (let k = -1; k < 6; k++) { const q = H0 + (k + a / TAU) * ROUND; if (q > S0 + 150 && q < S1 + 10) ys.push(tr.at(q).p.y); } if (!ys.length || tr.near(foot.x, foot.z).d < 5) continue; const top = ys[ys.length - 1] + 5.2, y0 = land(foot.x, foot.z) - 2; s.beam(foot.clone().setY(y0), foot.clone().setY(top), 0.32, '#9a7a5c'); s.cone(0.8, 0.9, { p: foot.clone().setY(top + 0.4) }, '#c9543c', 6); for (const y of ys) { const inn = pol(a, R - 1.4, y - 1.6); s.beam(foot.clone().setY(y - 1.6), inn, 0.5, W).beam(foot.clone().setY(y - 6), pol(a, R + 1.5, y - 1.7), 0.36, W); } }
      sp.mesh(s.build(), solid).frustumCulled = false; await ctx.breathe();
      await ctx.breathe(); const cm = cloudMat(sp, { lit: '#fff4e6', shade: '#8f9cc6', soft: 0.7 }), cl: Pose[] = []; for (let i = 0; i < 14; i++) { const a = i * 2.4, d = r.range(420, 900), z = r.range(40, 95); cl.push({ p: v3(C.x + Math.cos(a) * d, r.range(190, 330), C.z + Math.sin(a) * d), r: [0, r() * 6, 0], s: [z * 1.5, z * 0.7, z] }); } sp.scatter(cloudGeo(ctx.seed + 4, low ? 4 : 8), cm, cl);
      // thunderheads climb behind the mountains in high summer and are gone by harvest
      const th = cloudMat(sp, { lit: '#ffe6b8', shade: '#3f4a78', soft: 0.35, glow: 0.9 }), tl: Mesh[] = []; for (let i = 0; i < 7; i++) { const a = LAKE - 1.6 + i * 0.75, d = r.range(760, 980), m = sp.mesh(cloudGeo(ctx.seed + 20 + (i % 3), low ? 4 : 6, 0.6), th, { p: v3(C.x + Math.cos(PHI + a * spin) * d, 0, C.z + Math.sin(PHI + a * spin) * d), s: [170, 250, 170], r: [0, i, 0] }); tl.push(m); }
      const flash = th.uniforms.uSh.value as Color, dark = flash.clone(), white = new Color('#cfd6ff'); sp.onTick((_, t) => { const y = clock.value, k = bump(0.55, 1.05, 1.5, 1.85, y); tl.forEach((m, i) => { m.visible = k > 0.002; m.position.y = lerp(-330, 190 + (i % 3) * 40, k); }); const n = Math.sin(t.time * 1.7) * Math.sin(t.time * 4.3 + 1) * Math.sin(t.time * 0.6), f = smooth(0.42, 0.62, n) * bump(1.05, 1.2, 1.5, 1.7, y); flash.copy(dark).lerp(white, f); sky.hemi.intensity += f * 1.6; });
    }
    const goose = new Shape().add(sheet(8, 2, (u, v, o) => { const x = (u - 0.5) * 2; o.set(x * 2, 0, (v - 0.5) * (0.8 - Math.abs(x) * 0.5) + Math.abs(x) * 0.3); }), {}, (p) => col('#8a7a6c', '#2f2a2c', smooth(1, 1.9, Math.abs(p.x)))).cone(0.24, 2.4, { r: [-1.57, 0, 0], p: [0, 0, -0.5] }, '#5a4c44', 5).build();
    const gs = flock(sp, { geo: goose, count: 26, spread: [24, 5, 24], flap: 0.5, beat: 5, seed: ctx.seed + 9, wander: 0.5, s: [pass[1] + ROUND * 0.6, pass[2] + ROUND * 0.62], at: (t, p, l) => { const a = 0.6 + (t.s - pass[2]) / ROUND * TAU * 0.86; p.copy(pol(a, 175, tr.at(t.s).p.y + 24)); l.copy(pol(a + 0.05, 175, p.y)); } }); void gs;
    const yr = (u: number) => yearAt(u * L);
    motes(sp, { count: 420, size: 0.14, color: '#ffc4d0', color2: '#fff0ee', box: 55, drift: [1.4, -1, 0.7], wobble: 1.2, opacity: (u) => 0.95 * (u < 0.5 ? bump(0.05, 0.08, at(0, 0.3), at(0, 0.55), u) : bump(at(4, -0.2), at(4, -0.02), 0.93, 0.965, u)) });
    motes(sp, { count: 240, size: 0.07, color: '#ffe8a0', box: 50, wobble: 2, add: true, opacity: (u) => 0.8 * bump(0.6, 0.9, 1.1, 1.4, yr(u)) });
    motes(sp, { count: 420, size: 0.2, color: '#ff8a24', color2: '#d8381a', box: 60, drift: [5, -2.2, 2], wobble: 2.2, opacity: (u) => bump(1.7, 1.95, 2.35, 2.6, yr(u)) });
    motes(sp, { count: low ? 500 : 900, size: 0.1, color: '#ffffff', box: 50, drift: [0.8, -2, 0.5], wobble: 1, opacity: (u) => 0.95 * bump(2.4, 2.65, 3.42, 3.62, yr(u)) });

    // A music box tune, the same every time; only who plays it changes. In the last winter it nearly stops.
    Score.for(sp, { root: 57, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 4, 5, 3, 0, 4, 3, 0], tempo: 92, beats: 3, tune: [[4, 1], [5, 1], [7, 1], [9, 2], [7, 1], [6, 1], [5, 1], [4, 1], [2, 3], [3, 1], [4, 1], [5, 1], [4, 2], [2, 1], [1, 3], [null, 3]],
      keys: [{ u: 0, wind: 0.3, pad: 0.3, bright: 0.3 }, { u: at(0), bell: 0.9, lead: 0.5, pad: 0.4, bright: 0.8 }, { u: at(1, -0.15), pluck: 0.9, lead: 0.8, bass: 0.5, pad: 0.4, bright: 1 }, { u: at(1, 0.3), pluck: 0.6, rumble: 0.7, hiss: 0.8, bass: 0.8, drum: 0.4, bright: 0.5 }, { u: at(2, -0.1), pluck: 0.9, drum: 0.6, lead: 0.9, bass: 0.7, choir: 0.3, bright: 0.9 }, { u: at(2, 0.55), wind: 0.8, pad: 0.6, bright: 0.4 }, { u: at(3), bell: 0.5, choir: 0.4, wind: 0.5, bright: 0.35 }, { u: at(3, 0.35), bell: 0.12, wind: 0.6, bright: 0.25 }, { u: at(4, -0.2), bell: 0.6, choir: 0.7, pad: 0.7, bright: 0.6 }, { u: at(4), bell: 1, lead: 1, choir: 0.9, pad: 0.8, bass: 0.6, pluck: 0.6, bright: 1 }, { u: 1, pad: 0.4, wind: 0.3, bright: 0.4 }] });
    return sp;
  },
};
export default def;
