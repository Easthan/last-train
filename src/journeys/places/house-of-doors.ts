// The House of Doors: every place there is, behind a door of its own. They have heard the train is coming.
import { BackSide, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Material, Matrix4, Mesh, PlaneGeometry, Quaternion, Shape as Shape2, ShapeGeometry, Vector3 } from 'three';
import { bump, clamp, col, lerp, motes, PassageDef, Puff, puffs, Rng, rng, Score, seam, Shape, smooth, Space, Track } from '../kit';
import { SEAM } from '../kit/space';

// A door is 1 wide and 2.1 tall (round-headed), standing on y = 0 and facing +z. Everything scales from that.
const SPRING = 1.6, KINDS = 9;
const LEAF = ['#e2492f', '#12808c', '#efa51f', '#3450b8', '#8a2f6d', '#2c7d52', '#ef7f8e', '#d7682a', '#20325e'];

/** Little painted worlds, with depth, seen through the opening. */
const GLIMPSE = /* glsl */ `
float gR(float x, float s){ return kn(vec3(x, s, 1.7)) * 0.6 + kn(vec3(x * 2.3, s, 5.1)) * 0.28 + kn(vec3(x * 5.7, s, 9.4)) * 0.12; }
vec3 glimpse(float kind, float sd, vec2 p, vec2 a, float t){
  a /= 1.0 + length(a) * 0.45; int k = int(kind + 0.5);
  vec3 top, hor, far, near, orb; float stars = 0.0; vec2 oc = vec2(0.22 * sin(sd * 40.0), 1.25 + 0.3 * sin(sd * 70.0)); float or = 0.16; int form = 0;
  if (k == 0) { top = vec3(0.10,0.32,0.72); hor = vec3(1.0,0.72,0.42); far = vec3(0.86,0.36,0.2); near = vec3(0.42,0.1,0.13); orb = vec3(1.6,1.2,0.7); }                 // dunes
  else if (k == 1) { top = vec3(0.012,0.03,0.12); hor = vec3(0.08,0.26,0.42); far = vec3(0.03,0.12,0.24); near = vec3(0.01,0.05,0.12); orb = vec3(1.3,1.25,1.0); stars = 1.0; form = 1; }  // moonlit sea
  else if (k == 2) { top = vec3(0.32,0.62,0.55); hor = vec3(0.86,0.92,0.62); far = vec3(0.2,0.48,0.4); near = vec3(0.015,0.1,0.09); orb = vec3(1.4,1.35,1.0); form = 2; }     // forest
  else if (k == 3) { top = vec3(0.03,0.01,0.12); hor = vec3(0.75,0.12,0.38); far = vec3(0.16,0.05,0.26); near = vec3(0.02,0.01,0.06); orb = vec3(1.4,0.6,0.4); or = 0.3; form = 3; }    // city
  else if (k == 4) { top = vec3(0.02,0.1,0.32); hor = vec3(0.42,0.78,0.95); far = vec3(0.5,0.68,0.9); near = vec3(0.82,0.9,1.0); orb = vec3(1.2); or = 0.09; stars = 0.7; form = 4; }   // ice
  else if (k == 5) { top = vec3(0.01,0.005,0.03); hor = vec3(0.09,0.03,0.17); far = vec3(0.3,0.14,0.32); near = vec3(0.09,0.04,0.12); orb = vec3(1.1,0.62,0.3); or = 0.4; stars = 1.6; form = 5; } // space
  else if (k == 6) { top = vec3(0.1,0.62,0.68); hor = vec3(0.01,0.2,0.32); far = vec3(0.01,0.16,0.24); near = vec3(0.6,0.1,0.18); orb = vec3(0.0); or = 0.0; form = 6; }     // reef
  else if (k == 7) { top = vec3(0.03,0.01,0.012); hor = vec3(1.0,0.2,0.03); far = vec3(0.2,0.03,0.02); near = vec3(0.03,0.01,0.012); orb = vec3(0.0); or = 0.0; form = 7; }     // fire
  else { top = vec3(0.12,0.42,0.86); hor = vec3(0.8,0.92,0.98); far = vec3(0.28,0.62,0.34); near = vec3(0.08,0.36,0.12); orb = vec3(1.6,1.5,1.1); or = 0.1; form = 8; }       // meadow
  vec2 q = p + a * 5.0; float y = p.y + a.y * 2.0; vec3 c = mix(hor, top, smoothstep(0.55, 2.2, y));
  if (stars > 0.0) { vec2 g = (p + a * 9.0) * 16.0, id = floor(g); float r = kh(vec3(id, sd * 9.0)); c += stars * step(0.9, r) * smoothstep(0.3, 0.05, length(fract(g) - 0.5)) * (0.6 + 0.4 * sin(t * 3.0 + r * 90.0)); }
  if (or > 0.0) { vec2 o = p + a * 3.4 - oc; float d = length(o); c = mix(c, orb * (0.85 + 0.25 * kn(vec3(o * 14.0, sd))), smoothstep(or, or - 0.02, d)); c += orb * 0.25 * exp(-d * 4.0);
    if (form == 5) { vec2 e = vec2(o.x * 0.94 + o.y * 0.34, (o.y * 0.94 - o.x * 0.34) * 3.6); float rr = length(e); c = mix(c, vec3(1.0, 0.86, 0.66), smoothstep(0.5, 0.52, rr) * smoothstep(0.74, 0.7, rr) * (0.55 + 0.45 * sin(rr * 90.0)) * (e.y < 0.0 || d > or ? 1.0 : 0.0)); } }
  if (form == 4) { float w = kn(vec3((p + a * 6.0).x * 2.0 + t * 0.05, 1.0, sd)); c += vec3(0.1, 0.9, 0.55) * pow(1.0 - abs(w * 2.0 - 1.0), 5.0) * smoothstep(1.0, 1.5, y) * 0.8; }
  if (form == 6) { c += vec3(0.4, 0.9, 0.85) * pow(kn(vec3((p.x + a.x * 2.0 + y * 0.35) * 3.0, t * 0.2, sd)), 3.0) * smoothstep(0.4, 2.0, y) * 0.9; for (int i = 0; i < 5; i++) { float fi = float(i); vec2 f = p + a * (1.0 + fi * 0.3) - vec2(fract(sd * 7.0 + fi * 0.37 + t * 0.05) * 2.4 - 1.2, 0.9 + 0.2 * sin(fi * 9.0 + t)); c = mix(c, vec3(1.0, 0.6, 0.15), step(length(f * vec2(1.0, 2.2)) + max(0.0, -f.x) * 0.3, 0.05)); } }
  if (form == 8) { float cl = kfbm(vec3((p + a * 4.0) * vec2(1.6, 3.0) + t * 0.03, sd)); c = mix(c, vec3(1.0), smoothstep(0.44, 0.58, cl) * smoothstep(0.8, 1.1, y)); }
  for (int i = 0; i < 3; i++) { float f = float(i) * 0.5, D = mix(2.6, 0.5, f); vec2 v = p + a * D; float x = v.x * mix(2.6, 1.3, f) + sd * 57.0 + f * 9.0, base = mix(0.82, 0.24, f), h = base;
    if (form == 0) h += (gR(x * 0.5, f) - 0.4) * 0.5; else if (form == 1) h = mix(0.62, 0.05, f) + 0.012 * sin(x * 14.0 + t * 1.5); else if (form == 2) h += 0.26 * gR(x, f) + 0.3 * (1.0 - abs(fract(x * 2.4) - 0.5) * 2.0) * (0.5 + 0.7 * kh(vec3(floor(x * 2.4), f, 1.0))); else if (form == 3) h += 0.75 * kh(vec3(floor(x * 3.6), f, sd)) * (1.0 - f * 0.4) - 0.1; else if (form == 6) h = mix(0.5, 0.18, f) + 0.3 * pow(abs(sin(x * 3.0 + sin(v.y * 9.0 + t) * 0.12)), 3.0) * kn(vec3(x, f, 3.0)); else if (form == 7) { float m = abs(x * 0.7 - sd * 40.0 - f * 6.3 - 0.35 * sin(sd * 90.0 + f * 5.0)); h += 0.85 * smoothstep(1.5, 0.16, m) * (1.0 - f * 0.75) * (0.86 + 0.2 * gR(x * 3.0, f)); } else h += (1.0 - abs(gR(x * 0.8, f + sd) * 2.0 - 1.0)) * (form == 8 ? 0.18 : 0.5) - 0.12;
    float m = smoothstep(0.012, -0.012, v.y - h); vec3 g = mix(far, near, f); g = mix(g, hor, (1.0 - f) * 0.35 * smoothstep(0.0, 0.8, v.y));
    if (form == 3) { vec2 w = vec2(x * 3.6 * 4.0, v.y * 26.0); g += vec3(1.3, 0.8, 0.3) * step(0.55, kh(vec3(floor(w), f))) * step(0.25, fract(w.x)) * step(0.35, fract(w.y)); }
    if (form == 1) { float gl = pow(kn(vec3(v.x * 5.0, v.y * 60.0 - t * 0.8, f)), 4.0); g += orb * gl * 1.6 * exp(-abs(p.x + a.x * 3.4 - oc.x) * 5.0) + vec3(0.02, 0.06, 0.09) * gl * 4.0; }
    if (form == 7) { float w = x * 5.0 + 1.2 * kn(vec3(v.y * 6.0, x * 2.0, sd)); float riv = pow(1.0 - abs(kn(vec3(w, v.y * 1.2 + t * 0.12, f)) * 2.0 - 1.0), 9.0); g += vec3(2.4, 0.5, 0.05) * riv * smoothstep(-0.5, 0.25, v.y - h + 0.3); g += vec3(1.6, 0.35, 0.05) * smoothstep(0.06, 0.0, h - v.y) * step(1.05, h + f); }
    if (form == 4) g *= 0.8 + 0.4 * smoothstep(0.3, 0.7, gR(x * 2.0 + v.y * 4.0, 3.0));
    c = mix(c, g, m); }
  return c;
}`;

function archShape(w: number, h: number) { const s = new Shape2(), r = w / 2, y = h - r; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, y); s.absarc(0, y, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; }
const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);

const def: PassageDef = {
  id: 'house-of-doors', title: 'The House of Doors', from: ['void', 'under', 'land', 'sky', 'sea', 'space', 'deep'], to: ['land', 'sky', 'sea', 'deep', 'space', 'under', 'void'], seconds: 62,
  async build(ctx, ends) {
    const r = rng(ctx.seed + 41), h = r.sign(), low = ctx.quality === 'low';
    const tr = new Track().go(170).go(260, { yaw: 24 * h, bank: 4 * h }).go(300, { yaw: -44 * h, bank: -7 * h }).go(170, { yaw: 14 * h })
      .go(940, { yaw: 318 * h, bank: 13 * h, pitch: 7 }).go(140, { pitch: -7 }).go(900);
    const L = tr.length, DOOR = L - 215, W0 = 900, W1 = 1840; // the last door; the well
    const flat = SEAM[ends.exit].horizon as string;
    const sp = new Space(ctx, tr, {
      keys: [
        seam(ends.enter, 0), seam(ends.enter, 0.02),
        { u: 0.09, top: '#a9c4ee', horizon: '#fbe7cf', bottom: '#8d86c4', glow: '#ffd9a8', glowSize: 6, glowAmount: 0.28, sun: [h * 0.55, 0.62, 0.35], sunColor: '#ffe3bd', sunLight: 2.7, disc: 0, hemi: 1.05, hemiSky: '#c6d3ff', hemiGround: '#c58fa6', fog: 0.0024, mist: 0.004, mistY: -90, mistFall: 40, stars: 0, clouds: 0 },
        { u: 0.33, top: '#8fb2ee', horizon: '#ffe0c4', bottom: '#6e66b4', fog: 0.00155, mist: 0.0025 },
        { u: 0.66, top: '#b3bdf0', horizon: '#ffdccb', bottom: '#8270b8', fog: 0.0016, sun: [h * 0.3, 0.6, 0.6] },
        { u: 0.8, top: '#9aa6e2', horizon: '#ffd9c2', bottom: '#8272ba', fog: 0.0021 },
        { u: 0.945, top: '#b9c0ea', horizon: '#ffe6d6', bottom: '#a297cf' },
        seam(ends.exit, 0.975), seam(ends.exit, 1),
      ],
      speed: [[0, 42], [0.1, 36], [0.33, 43], [0.66, 44], [0.8, 40], [0.9, 48], [1, 46]],
      gate: { kind: 'none', radius: 9, color: flat },
    });
    const sky = sp.sky, uS = { value: 0 };

    // ---- the parts ----
    const slabG = new Shape().add(box(1, 1, 1), {}, '#ffffff').build();
    const plaster = sky.matte({}, { rim: 0.12, grain: 0.22, grainSize: 5, head: 'varying vec3 vSc;', vertex: 'vSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vSc = (position + 0.5) * vSc;',
      fragment: 'gl_FragColor.rgb *= mix(vec3(0.74, 0.7, 0.92), vec3(1.0), smoothstep(-0.55, 0.4, vKPos.y)); { vec2 b = vec2(abs(vKPos.z) > 0.499 ? vSc.x : vSc.z, vSc.y) / vec2(5.2, 2.6); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = abs(fract(b) - 0.5); float d = length(vKRay); gl_FragColor.rgb *= 1.0 - 0.16 * max(smoothstep(0.475, 0.5, f.x), smoothstep(0.45, 0.5, f.y)) * smoothstep(260.0, 40.0, d); gl_FragColor.rgb *= 0.95 + 0.1 * kh(vec3(floor(b), 2.0)); }' });
    const cream = '#fff3e0', shade = '#b9a3cf';
    // the frame: a round-headed surround with steps, keystone, side pilasters and its own painted shadow
    const frame = (rich: boolean) => {
      const s = new Shape(), outer = archShape(1.36, 2.28), hole = archShape(1, 2.1); outer.holes.push(hole);
      s.add(new ExtrudeGeometry(outer, { depth: 0.16, bevelEnabled: false, curveSegments: rich ? 9 : 4 }), {}, (p, n) => (n.z > 0.5 ? cream : n.z < -0.5 ? shade : Math.abs(p.x) < 0.52 && p.y < 2.12 ? '#e9b79c' : '#e6d2d6'));
      if (rich) s.box(0.26, 0.12, 0.26, { p: [-0.6, SPRING, 0.1] }, cream).box(0.26, 0.12, 0.26, { p: [0.6, SPRING, 0.1] }, cream).box(0.18, 0.3, 0.26, { p: [0, 2.2, 0.1] }, '#ffd9b0');
      for (let i = rich ? 0 : 2; i < 3; i++) s.box(1.7 - i * 0.16, 0.07, 0.75 - i * 0.2, { p: [0, -0.175 + i * 0.07, 0.3 - i * 0.08] }, i % 2 ? '#e8d6da' : cream);
      const sh = archShape(1.36, 2.28); s.add(new ShapeGeometry(sh, rich ? 7 : 3), { p: [0.16 * -h, -0.14, 0.012] }, '#a48fc4');
      return s.build();
    }, frameG = frame(true), frameS = frame(false);
    const leaf = (rich: boolean) => {
      const s = new Shape(), f = new Shape2(); f.moveTo(0.006, 0); f.lineTo(0.5, 0); f.lineTo(0.5, SPRING); f.absarc(0, SPRING, 0.5, 0, Math.PI / 2 - 0.02, false); f.lineTo(0.006, 0); const d = rich ? 0.05 : 0;
      for (const k of [1, -1]) {
        const g = d ? new ExtrudeGeometry(f, { depth: d, bevelEnabled: false, curveSegments: 5 }) : new ShapeGeometry(f, 3); const m = new Matrix4().makeScale(k, 1, 1); g.applyMatrix4(m); if (k < 0) flip(g);
        s.add(g, { p: [0, 0, 0.03] }, (p, n) => (Math.abs(n.z) > 0.5 ? '#f2f2f2' : '#b9b9b9'));
        if (!rich) { s.add(new PlaneGeometry(0.28, 0.55), { p: [k * 0.26, 0.45, 0.04] }, '#bdbdbd').add(new PlaneGeometry(0.28, 0.65), { p: [k * 0.26, 1.2, 0.04] }, '#c4c4c4'); continue; }
        for (const [y, hh] of [[0.36, 0.44], [0.95, 0.5], [1.46, 0.3]]) s.box(0.3, hh, 0.03, { p: [k * 0.26, y, 0.085] }, '#d2d2d2').box(0.23, hh - 0.08, 0.02, { p: [k * 0.26, y, 0.1] }, '#ffffff');
        s.ball(0.035, { p: [k * 0.07, 0.85, 0.12] }, '#ffe2a0', 0);
      }
      return s.build();
    }, leafG = leaf(true), leafS = leaf(false);
    const holeG = new ShapeGeometry(archShape(1.0, 2.1), 7); holeG.deleteAttribute('uv'); holeG.deleteAttribute('normal'); holeG.translate(0, 0, 0.022);
    const flightG = (() => { // a flight along +x, rising, one door wide deep
      const s = new Shape(), n = 10; for (let i = 0; i < n; i++) s.box(0.224, 0.168, 0.6, { p: [0.112 + i * 0.224, 0.084 + i * 0.168, 0.3] }, i % 2 ? '#fff6e6' : '#eadbdf');
      const f = new Shape2(); f.moveTo(0, 0); f.lineTo(2.24, 1.68); f.lineTo(2.24, 1.26); f.absarc(1.34, 0.33, 0.9, Math.PI / 2 * 0.98, Math.PI * 0.75, false); f.lineTo(0.12, -0.2); f.lineTo(0, 0);
      s.add(new ExtrudeGeometry(f, { depth: 0.56, bevelEnabled: false, curveSegments: 4 }), {}, (p, n2) => (n2.y < -0.2 ? '#a895c8' : '#eedbd2'));
      s.beam(new Vector3(0, 0.45, 0.57), new Vector3(2.24, 2.13, 0.57), 0.04, '#e2492f'); for (let i = 0; i < 4; i++) s.box(0.025, 0.45, 0.025, { p: [0.1 + i * 0.67, 0.3 + i * 0.5, 0.57] }, '#8a4a5e');
      return s.build();
    })();
    const arcadeG = (() => { // three open arches, 6 wide, 3.4 tall
      const f = new Shape2(); f.moveTo(-3, 0); f.lineTo(3, 0); f.lineTo(3, 3.4); f.lineTo(-3, 3.4); f.lineTo(-3, 0);
      for (const x of [-2, 0, 2]) { const o = new Shape2(); o.moveTo(x - 0.7, 0.001); o.lineTo(x + 0.7, 0.001); o.lineTo(x + 0.7, 1.9); o.absarc(x, 1.9, 0.7, 0, Math.PI, false); o.lineTo(x - 0.7, 0.001); f.holes.push(o); }
      const s = new Shape().add(new ExtrudeGeometry(f, { depth: 0.9, bevelEnabled: false, curveSegments: 7 }), { p: [0, 0, -0.45] }, (p, n) => (Math.abs(n.z) > 0.5 ? col('#e4cbd6', cream, p.y / 3) : n.y < -0.2 ? '#b096cc' : '#dcbfc9'));
      s.box(6.3, 0.22, 1.25, { p: [0, 3.45, 0] }, cream).box(6.3, 0.12, 1.1, { p: [0, 2.85, 0] }, '#ffe6cf'); return s.build();
    })();
    await ctx.breathe();

    // ---- where they go ----
    type D = { m: Matrix4; at: number; kind: number; leaf: string; shut?: boolean };
    class Kit { doors: D[] = []; slabs: { m: Matrix4; c: string; at: number }[] = []; flights: { m: Matrix4; at: number }[] = []; arcs: { m: Matrix4; at: number }[] = []; }
    const T = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z), S = (x: number, y = x, z = x) => new Matrix4().makeScale(x, y, z), RZ = (a: number) => new Matrix4().makeRotationZ(a);
    const mul = (...a: Matrix4[]) => a.reduce((p, q) => p.multiply(q), new Matrix4());
    const door = (k: Kit, m: Matrix4, at: number, q: Rng, o: Partial<D> = {}) => k.doors.push({ m, at, kind: q.int(0, KINDS - 1), leaf: q.pick(LEAF), ...o });
    const slab = (k: Kit, m: Matrix4, w: number, ht: number, d: number, at: number, c = '#fbe9d6') => k.slabs.push({ m: mul(m, S(w, ht, d)), c, at });
    const WALL = ['#fdebd8', '#f9dccb', '#f3e2ee', '#fff1dc', '#e6e0f6', '#fbd3c2'];
    /** A wall divided again and again until every piece is a door. m: middle of its foot, facing +z. */
    const facade = (k: Kit, m: Matrix4, w: number, ht: number, at: number, q: Rng, o: { min?: number; wild?: number; depth?: number } = {}) => {
      const dp = o.depth ?? 14, c = q.pick(WALL); slab(k, mul(m, T(0, ht / 2, -dp / 2)), w, ht, dp, at, c);
      slab(k, mul(m, T(0, ht + 1.2, -dp / 2)), w + 5, 2.4, dp + 5, at, '#fff6e8'); slab(k, mul(m, T(0, ht + 3.4, -dp / 2)), w + 2, 2, dp + 2, at, '#f3d6cf'); slab(k, mul(m, T(0, 1.4, -dp / 2)), w + 3, 2.8, dp + 3, at, '#e9cfd8');
      const cut = (x: number, y: number, cw: number, ch: number, d: number) => {
        const small = Math.min(cw, ch / 2.3), min = (o.min ?? 6) * (low ? 1.4 : 1);
        if (d > 0 && small > min && (small > min * 3.4 || q() < 0.72)) { const f = q.range(0.36, 0.64); if (cw * 1.7 > ch) { cut(x - cw / 2 + (cw * f) / 2, y, cw * f, ch, d - 1); cut(x + cw / 2 - (cw * (1 - f)) / 2, y, cw * (1 - f), ch, d - 1); } else { cut(x, y, cw, ch * f, d - 1); cut(x, y + ch * f, cw, ch * (1 - f), d - 1); if (q() < 0.6) slab(k, mul(m, T(x, y + ch * f, 0.5)), cw * 0.96, 0.8, 2.4, at, '#fff6e8'); } return; }
        // the piece: a door that fits, now and then on its side or its head
        const side = cw > ch * 1.1, z = Math.min(side ? ch / 1.75 : cw / 1.75, (side ? cw : ch) / 2.75) * q.range(0.8, 1); if (z < 1.6) return;
        const turn = side ? q.sign() : q() < (o.wild ?? 0.15) ? 2 : 0, cy = y + ch / 2;
        const dm = mul(m, T(x, cy, 0), RZ((turn * Math.PI) / 2), T(0, -1.05 * z, 0.05), S(z)); door(k, dm, at + x * 0.4, q);
        if (z > 4 && cw > z * 2.6 && !side) k.flights.push({ m: mul(dm, T(-0.75, -0.2, 0), S(-1, -1, 1), T(0, 0, 0)), at });
        else if (z > 5 && q() < 0.5) k.flights.push({ m: mul(dm, T(q() < 0.5 ? 0.8 : -0.8 - 2.24 * 0.6, -0.22 - 1.68 * 0.0, 0.02), S(0.6)), at });
      };
      cut(0, 3.5, w * 0.95, ht - 6, 6);
    };
    /** A frame standing beside the line: x metres to the side, y up, facing back towards the coming train by `turn` radians. */
    const beside = (s: number, x: number, y: number, turn = 0.35, roll = 0) => { const p = tr.offFlat(s, x, y), f = tr.at(s), yaw = Math.atan2(-f.fwd.x, -f.fwd.z) + (x > 0 ? -Math.PI / 2 : Math.PI / 2) + (x > 0 ? 1 : -1) * turn; return new Matrix4().compose(p, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw), new Vector3(1, 1, 1)).multiply(RZ(roll)); };
    const K = new Kit();

    // The first doors: small ones, alone in the white, then more.
    for (let i = 0; i < 15; i++) { const s = 120 + i * 24, k = i % 2 ? 1 : -1, z = lerp(2, 5.5, i / 14) * r.range(0.8, 1.2), m = beside(s, k * r.range(11, 26 + i), r.range(-1.5, 2.5) + (z > 4 ? -3 : 0), 0.5, i > 6 ? r.pick([0, 0, 0.5, -0.4, Math.PI]) : 0); door(K, mul(m, S(z)), s, r); K.doors[K.doors.length - 1].leaf = LEAF[i % 9]; K.doors[K.doors.length - 1].shut = i === 9; slab(K, mul(m, T(0, 1.05 * z, -0.35 * z)), 1.5 * z, 2.5 * z, 0.6 * z, s, '#fff1e0'); }
    // The street: walls of doors at every distance.
    for (let i = 0; i < 15; i++) { const s = 235 + i * 46, k = i % 2 ? 1 : -1, near = i % 4 < 2, w = r.range(42, 74), ht = r.range(60, 150); facade(K, beside(s, k * (near ? r.range(46, 66) : r.range(95, 150)), -r.range(38, 60), r.range(0.3, 0.7)), w, ht, s, r, { min: near ? 5.8 : 9 }); }
    for (let i = 0; i < 6; i++) { const s = 300 + i * 105, m = beside(s, 0, 24 + i * 5, 0); const f = tr.at(s); m.copy(new Matrix4().compose(f.p.clone().add(new Vector3(0, -40, 0)), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(-f.fwd.x, -f.fwd.z)), new Vector3(1, 1, 1))); K.arcs.push({ m: mul(m, S(17 + i * 2, 17 + i * 2, 13)), at: s }); }
    await ctx.breathe();

    // The well: a round shaft of doors the line climbs around.
    const C = new Vector3(); { let n = 0; for (let s = W0 + 180; s < W1 - 180; s += 20) { C.add(tr.at(s).p); n++; } C.multiplyScalar(1 / n); }
    let wi = 0;
    for (let s = W0 + 120; s < W1 - 40; s += low ? 66 : 58) { const y = tr.at(s).p.y; facade(K, beside(s, h * r.range(56, 76), -r.range(60, 80) - (y - C.y) * 0.2, 0.18, 0), 60, 170 + (wi++ % 3) * 26, s, r, { min: 7, wild: 0.4 }); }
    for (let i = 0; i < 9; i++) { const s = W0 + 150 + i * 80, x = h * r.range(18, 30), z = r.range(2.5, 6); const m = beside(s, x, r.range(-3, 3), 0.4, r.pick([0, 0.8, -0.7, Math.PI])); door(K, mul(m, S(z)), s, r); slab(K, mul(m, T(0, 1.05 * z, -0.35 * z)), 1.5 * z, 2.5 * z, 0.6 * z, s, '#fff1e0'); }
    await ctx.breathe();

    for (let i = 0; i < 6; i++) { const s = W1 - 30 + i * 26, k = i % 2 ? 1 : -1; facade(K, beside(s, k * r.range(80, 120), -r.range(50, 75), 0.45), 56, r.range(100, 160), s, r, { min: 7, wild: 0.3 }); }
    // The nave: doors for giants.
    const N0 = W1 + 150;
    for (let s = N0, i = 0; s < DOOR - 60; s += 92, i++) for (const k of [-1, 1]) {
      const m = beside(s, k * 66, -34, 0.22), z = 38 + 9 * smooth(0, 5, i); door(K, mul(m, T(0, 3, 0.1), S(z)), s, r, { kind: (i * 2 + (k > 0 ? 1 : 0) * 5 + ctx.seed) % KINDS, leaf: LEAF[(i * 3 + (k > 0 ? 4 : 0)) % 9] });
      slab(K, mul(m, T(0, 75, -9)), 86, 150, 16, s, WALL[i % 6]); slab(K, mul(m, T(0, 152, -9)), 92, 4, 22, s, '#fff6e8');
      for (const x of [-1, 1]) for (let j = 0; j < 3; j++) { const zz = r.range(4.5, 6.5); door(K, mul(m, T(x * 35, 8 + j * 34 + r() * 8, 0.1), S(zz)), s + x * 10, r); }
    }
    // The end wall, with the last door cut out of it.
    const Z = 66, endM = (() => { const f = tr.at(DOOR); return new Matrix4().compose(f.p.clone().add(new Vector3(0, -5, 0)), f.quat, new Vector3(1, 1, 1)); })();
    { const wide = 1.0 * Z, top = 2.1 * Z; for (const k of [-1, 1]) facade(K, mul(endM, T(k * (wide * 0.68 + 65), -45, -1)), 130, top + 105, DOOR, r, { min: 7, wild: 0.3 }); facade(K, mul(endM, T(0, 2.28 * Z, -1)), wide * 1.36, 45, DOOR, r, { min: 7 }); slab(K, mul(endM, T(0, -26, -7)), wide * 1.4, 50, 14, DOOR, '#e9cfd8'); }
    await ctx.breathe();

    // ---- drawing them ----
    const swing = 'float op = aD.z > 0.5 ? 1.0 - smoothstep(aD.x - 60.0, aD.x + 25.0, uS) : smoothstep(aD.x - 95.0 - aD.w * 60.0, aD.x + 5.0 - aD.w * 40.0, uS); op = op + sin(op * 3.1416) * 0.12;';
    const stone = sky.matte({}, { rim: 0.12, grain: 0.18, grainSize: 3 }), instHead = 'attribute vec4 aD; uniform float uS;';
    const leafM = sky.matte({ side: DoubleSide }, { rim: 0.2, grain: 0.3, grainSize: 1.2, grainY: 3, uniforms: { uS }, head: instHead, vertex: `{ ${swing} float sg = sign(position.x), a = op * 1.95, c = cos(a), s = sin(a); vec3 q = transformed - vec3(sg * 0.5, 0.0, 0.03); q.x *= sg; float ox = q.x * c - 0.0 * s; vec3 n = normal; n.x *= sg;
      transformed = vec3(sg * (0.5 + q.x * c + q.z * s), q.y, 0.03 - q.x * s + q.z * c); vec3 m = vec3(sg * (n.x * c + n.z * s), n.y, -n.x * s + n.z * c); vNormal = normalize((modelViewMatrix * vec4(mat3(instanceMatrix) * m, 0.0)).xyz); }` });
    const holeM = sky.shader({ side: DoubleSide, uniforms: { uS }, head: `${instHead} varying vec3 vL, vE; varying vec4 vI; ${GLIMPSE}`.replace(GLIMPSE, 'varying float vO;'),
      vertex: `mat4 M = modelMatrix * instanceMatrix; wp = (M * vec4(position, 1.0)).xyz; vL = position; vE = (inverse(M) * vec4(cameraPosition, 1.0)).xyz; vI = aD; ${swing} vO = op;`,
      fragment: `vec3 d = vL - vE; vec2 a = d.xy / max(0.05, -d.z); col.rgb = glimpse(vI.y, vI.w, vL.xy, a, kTime); float ed = min(0.5 - abs(vL.x), vL.y); col.rgb *= 0.55 + 0.45 * smoothstep(0.0, 0.1, ed); col.rgb *= 1.15;` });
    holeM.fragmentShader = holeM.fragmentShader.replace('void main()', GLIMPSE + '\nvoid main()').replace(/kApplyFog\(col\.rgb, vKRay,/, 'kApplyFog(col.rgb, vKRay * 0.55,');
    const emit = (k: Kit, parent: Group | null, reach = 620, size = 300) => {
      const put = (g: BufferGeometry, mat: Material, list: { m: Matrix4; at: number; c?: string; d?: D }[]) => {
        const by = new Map<number, typeof list>(); for (const x of list) { const i = parent ? 0 : Math.floor(x.at / size); by.get(i)?.push(x) ?? by.set(i, [x]); }
        for (const [i, a] of by) {
          const ig = new InstancedBufferGeometry(); ig.index = g.index; for (const n of Object.keys(g.attributes)) ig.setAttribute(n, g.attributes[n]);
          if (a[0].d) { const f = new Float32Array(a.length * 4); a.forEach((x, j) => f.set([x.at, x.d!.kind, x.d!.shut ? 1 : 0, (j * 0.618 + x.at * 0.137) % 1], j * 4)); ig.setAttribute('aD', new InstancedBufferAttribute(f, 4)); }
          const im = new InstancedMesh(ig, mat, a.length), c = new Color(); a.forEach((x, j) => { im.setMatrixAt(j, x.m); if (x.c) im.setColorAt(j, c.set(x.c)); }); im.frustumCulled = false;
          if (parent) parent.add(im); else sp.add(im, [i * size, (i + 1) * size], reach);
        }
      };
      put(slabG, plaster, k.slabs); if (k.flights.length) put(flightG, stoneD, k.flights); if (k.arcs.length) put(arcadeG, stone, k.arcs);
      const size2 = (d: D) => Math.cbrt(Math.abs(d.m.determinant())), big = k.doors.filter((d) => size2(d) > (low || parent ? 14 : 10) || (!parent && tr.dist(new Vector3().setFromMatrixPosition(d.m)) < (low ? 22 : 34))), sm = k.doors.filter((d) => !big.includes(d));
      for (const [fg, lg, a] of [[frameG, leafG, big], [frameS, leafS, sm]] as [BufferGeometry, BufferGeometry, D[]][]) if (a.length) { put(fg, stone, a); put(lg, leafM, a.map((d) => ({ m: d.m, at: d.at, c: d.leaf, d }))); }
      put(holeG, holeM, k.doors.map((d) => ({ m: d.m, at: d.at, d })));
    };
    const stoneD = sky.matte({ side: DoubleSide }, { rim: 0.12, grain: 0.18, grainSize: 3 });
    emit(K, null); await ctx.breathe();

    // In the middle of the well: a knot of rooms with three different downs, that turns over a quarter at a time.
    const knots: { g: Group; ax: Vector3; s: number }[] = [];
    for (let j = 0; j < 3; j++) {
      const k = new Kit(), g = new Group(), q = rng(ctx.seed * 7 + j), U = 30; g.position.set(C.x, C.y - 62 + j * 66, C.z);
      const cells = j === 1 ? [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, 0, 1], [0, 1, -1]] : [[0, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, -1], [0, 1, 0]];
      const DIR = [[0, 0], [Math.PI / 2, 0], [Math.PI, 0], [-Math.PI / 2, 0], [0, -Math.PI / 2], [0, Math.PI / 2]];
      for (const [x, y, z] of cells) { const b = T(x * U, y * U, z * U), sz = U * q.pick([0.72, 0.86, 1]); slab(k, b, sz, sz, sz, 0, q.pick(WALL));
        for (const [ry, rx] of DIR) { if (q() < 0.12) continue; const fm = mul(b, new Matrix4().makeRotationY(ry), new Matrix4().makeRotationX(rx), T(0, 0, sz / 2 + 0.05), RZ((q.int(0, 3) * Math.PI) / 2)), dz = sz * q.pick([0.2, 0.28, 0.34]); door(k, mul(fm, T(0, -1.05 * dz, 0), S(dz)), W0 + 150 + q() * 500, q); if (q() < 0.6) k.flights.push({ m: mul(fm, T(dz * 0.8, -1.05 * dz, 0), S(sz * 0.2)), at: 0 }); } }
      for (let i = 0; i < 5; i++) k.arcs.push({ m: mul(new Matrix4().makeRotationY(q.int(0, 3) * Math.PI / 2), new Matrix4().makeRotationX(q.pick([0, Math.PI / 2, Math.PI])), T(q.range(-20, 20), U * 0.4, q.sign() * U * q.range(0.6, 1.3)), S(5.4)), at: 0 });
      emit(k, g); sp.add(g, [W0, W1], 700); knots.push({ g, ax: [new Vector3(0, 1, 0), new Vector3(1, 0, 0), new Vector3(0, 1, 0)][j], s: W0 + 200 + j * 120 });
    }
    sp.onTick((_, t) => { uS.value = t.s; for (const [i, k] of knots.entries()) { let a = 0; for (let n = 0; n < 4; n++) a += smooth(k.s + n * 170, k.s + 90 + n * 170, t.s); k.g.quaternion.setFromAxisAngle(k.ax, (a * Math.PI) / 2 * (i % 2 ? 1 : -1)); } });

    // The line itself runs on a thin arcade.
    const deck = (() => { const f = new Shape2(); f.moveTo(-10, -0.5); f.lineTo(10, -0.5); f.lineTo(10, -9); f.lineTo(9.2, -9); f.absarc(0, -11, 9.4, 0.22, Math.PI - 0.22, false); f.lineTo(-9.2, -9); f.lineTo(-10, -9); f.lineTo(-10, -0.5); const g = new ExtrudeGeometry(f, { depth: 3.4, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -1.7); g.rotateY(Math.PI / 2); const s = new Shape().add(g, {}, (p, n) => (n.y < -0.2 ? '#a48fc4' : col('#d9bcd0', cream, smooth(-9, -1, p.y)))); s.box(4.4, 0.5, 20, { p: [0, -0.62, 0] }, '#fff6e8').box(1.4, 40, 1.6, { p: [0, -29, 10] }, (p) => col('#9d8cc6', '#eed6d2', smooth(-49, -9, p.y))); return s.build(); })();
    const decks = []; for (let s = 60; s < DOOR; s += 20) { const f = tr.at(s); decks.push({ p: f.p, q: f.quat, at: s }); } sp.scatter(deck, stone, decks, { reach: 600, group: 400 });
    // Clustered columns and ribs down the nave.
    { const s = new Shape(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; s.cyl(1.7, 1.9, 165, { p: [Math.cos(a) * 2.6, 82, Math.sin(a) * 2.6] }, (p) => col('#b79ccb', '#fff0dc', smooth(0, 90, p.y)), 8); } s.cyl(6.4, 5.2, 6, { p: [0, 120, 0] }, '#ffe2c4', 12).cyl(5.4, 7.4, 8, { p: [0, 3, 0] }, '#dcc0d4', 12);
      const cg = s.build(), rib = new Shape(); rib.torus(46, 1.7, { s: [1, 1.15, 1] }, (p) => col('#e8c8cf', '#fff6e6', smooth(0, 40, p.y)), low ? 18 : 28, Math.PI); const rg = rib.build(), cl = [], rl = [];
      for (let x = N0 + 46; x < DOOR - 40; x += 92) { const f = tr.at(x); rl.push({ p: f.p.clone().add(new Vector3(0, 76, 0)), q: f.quat, at: x }); for (const k of [-1, 1]) cl.push({ p: tr.offFlat(x, k * 46, -46), at: x }); }
      sp.scatter(cg, stone, cl, { reach: 760 }); sp.scatter(rg, stone, rl, { reach: 760 }); }

    // ---- the last door ----
    {
      const g = new Group(); g.applyMatrix4(endM); sp.add(g, DOOR, 900);
      const fr = new Mesh(frameG, stone); fr.scale.set(Z, Z, Z * 0.5); g.add(fr);
      const uO = { value: 0 }, uN = { value: 0 }, lm = sky.matte({ color: '#d8432c' }, { rim: 0.2, grain: 0.35, grainSize: 5, grainY: 4, uniforms: { uO }, head: 'uniform float uO;', vertex: leafVertex });
      const lf = new Mesh(leafG, lm); lf.scale.set(Z, Z, Z); lf.frustumCulled = false; g.add(lf);
      const kind = { land: 8, sky: 8, sea: 1, deep: 6, space: 5, under: 7, void: 4 }[ends.exit];
      const AIR = ends.exit === 'space' ? `vec3 e = normalize(vKRay); col.rgb = uFlat; for (int i = 0; i < 2; i++) { float sc = i == 0 ? 90.0 : 210.0; vec3 g = e * sc, id = floor(g); float r = kh(id + float(i) * 31.0); float m = smoothstep(0.42, 0.0, length(fract(g) - 0.5)) * step(0.955, r); float tw = 0.7 + 0.3 * sin(kTime * (1.0 + r * 3.0) + r * 400.0); col.rgb += mix(vec3(1.0, 0.85, 0.7), vec3(0.7, 0.85, 1.0), fract(r * 77.0)) * m * tw * (i == 0 ? 1.5 : 0.7); }` : 'col.rgb = uFlat;';
      const vm = sky.shader({ side: DoubleSide, fog: 'none', uniforms: { uN, uFlat: { value: new Color(flat) } }, head: 'varying vec3 vL, vE; uniform float uN; uniform vec3 uFlat;', vertex: 'vL = position; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;',
        fragment: `vec3 d = vL - vE; vec2 a = d.xy / max(0.05, -d.z); { ${AIR} } col.rgb = mix(glimpse(${kind}.0, 0.31, vL.xy, a, kTime), col.rgb, uN);` });
      vm.fragmentShader = vm.fragmentShader.replace('void main()', GLIMPSE + '\nvoid main()');
      const view = new Mesh(holeG, vm); view.scale.set(Z, Z, Z); g.add(view); ctx.nextWorldView?.(view);
      // Past the door there is only the next world's own air.
      const airM = sky.shader({ side: BackSide, fog: 'none', uniforms: { uFlat: { value: new Color(flat) } }, head: 'uniform vec3 uFlat;', vertex: '', fragment: AIR });
      const air = new Mesh(new CylinderGeometry(Z * 0.49, Z * 0.49, 700, 20, 1, true).rotateX(Math.PI / 2), airM), cap = new Mesh(new PlaneGeometry(Z, Z), airM); air.position.set(0, Z * 0.2, -350.4); cap.position.set(0, Z * 0.2, -700); cap.rotation.y = Math.PI; air.renderOrder = -5; g.add(air, cap);
      sp.onTick((_, t) => { uO.value = smooth(DOOR - 430, DOOR - 170, t.s); uN.value = smooth(DOOR - 75, DOOR - 4, t.s); });
    }
    {
      const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), m = sky.shader({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uS }, head: 'attribute vec4 aD; attribute vec3 aC; uniform float uS; varying vec2 vP; varying vec3 vC; varying float vO;',
        vertex: 'vec3 q = position; vP = vec2(q.x, q.z); q.x *= 0.92 + q.z * 0.55; wp = (modelMatrix * instanceMatrix * vec4(q, 1.0)).xyz; vC = aC; vO = smoothstep(aD.x - 60.0, aD.x + 30.0, uS);', fragment: 'float n = 0.65 + 0.35 * kn(vec3(vP.x * 14.0, vP.y * 0.7, kTime * 0.15)); col = vec4(vC, vO * n * smoothstep(0.5, 0.36, abs(vP.x)) * smoothstep(1.0, 0.0, vP.y) * 0.75);' });
      const GLOW = ['#ffb070', '#5aa0e0', '#c9f0a8', '#ff5a9c', '#c4ecff', '#a070d8', '#40d0c8', '#ff7a30', '#bfe8ff'], a = K.doors.filter((d) => d.m.elements[1] ** 2 + d.m.elements[5] ** 2 > 900), D4 = new Float32Array(a.length * 4 + 4), C3 = new Float32Array(a.length * 3 + 3), ig = new InstancedBufferGeometry(), c = new Color();
      ig.index = g.index; ig.setAttribute('position', g.getAttribute('position')); const im = new InstancedMesh(ig, m, a.length + 1);
      a.forEach((d, i) => { D4[i * 4] = d.at; c.set(GLOW[d.kind]).toArray(C3, i * 3); im.setMatrixAt(i, mul(d.m, T(0, 0.03, 0.1), S(1, 1, 1.9))); });
      D4[a.length * 4] = DOOR - 190; c.set(ends.exit === 'land' || ends.exit === 'sky' || ends.exit === 'sea' ? '#fff0d0' : GLOW[{ deep: 6, space: 5, under: 7, void: 4 }[ends.exit]]).toArray(C3, a.length * 3); im.setMatrixAt(a.length, mul(endM, T(0, -13.5, 0), S(Z, 1, 230)));
      ig.setAttribute('aD', new InstancedBufferAttribute(D4, 4)); ig.setAttribute('aC', new InstancedBufferAttribute(C3, 3)); im.frustumCulled = false; sp.add(im, [N0, DOOR], 700);
    }
    // The keepers. Each opens a door, and bows as the train goes by.
    {
      const s = new Shape(); s.lathe([[0.3, 0], [0.26, 0.5], [0.2, 1.1], [0.08, 1.32]], {}, (p) => col('#1d1a3a', '#4a3570', p.y), 8).ball(0.15, { p: [0, 1.47, 0] }, '#ffd9b8', 1).cone(0.2, 0.42, { p: [0, 1.72, 0.02] }, '#e2492f', 8).beam(new Vector3(0.2, 1.1, 0), new Vector3(0.46, 0.95, 0.28), 0.08, '#4a3570').ball(0.13, { p: [0.46, 0.75, 0.3] }, () => new Color(3, 2, 0.8), 1);
      const m = sky.matte({}, { rim: 0.3, uniforms: { uS }, head: 'attribute float aT; uniform float uS;', vertex: '{ float b = smoothstep(aT + 0.0, aT + 45.0, uS) * (1.0 - smoothstep(aT + 80.0, aT + 130.0, uS)) * 1.0, k = max(0.0, transformed.y - 0.55); transformed.z += k * sin(b); transformed.y -= k * (1.0 - cos(b)); }', fragment: 'if (vColor.r > 1.3) gl_FragColor.rgb = vColor.rgb;' });
      const g0 = s.build(), P = new Vector3(), Q = new Quaternion(), V = new Vector3(), list = K.doors.filter((d) => { d.m.decompose(P, Q, V); return d.m.elements[5] > 2.4 && tr.dist(P) < 95; }).filter((_, i) => i % 2 === 0).slice(0, 70);
      const by = new Map<number, D[]>(); for (const d of list) { const i = Math.floor(d.at / 700); by.get(i)?.push(d) ?? by.set(i, [d]); }
      for (const [i, a] of by) { const ig = new InstancedBufferGeometry(); for (const n of Object.keys(g0.attributes)) ig.setAttribute(n, g0.attributes[n]); ig.setAttribute('aT', new InstancedBufferAttribute(new Float32Array(a.map((d) => d.at)), 1)); const im = new InstancedMesh(ig, m, a.length); im.frustumCulled = false;
        a.forEach((d, j) => { d.m.decompose(P, Q, V); const k = clamp(V.x * 0.38, 1.3, 7); im.setMatrixAt(j, mul(new Matrix4().compose(P, Q, new Vector3(1, 1, 1)), T(V.x * (j % 2 ? 0.62 : -0.62), -0.03 * V.x, V.x * 0.32), S(k))); }); sp.add(im, [i * 700, i * 700 + 700], 300); }
    }

    const veil: Puff[] = []; for (let i = 0; i < 26; i++) { const s = r.range(90, DOOR - 100); veil.push({ p: tr.offFlat(s, r.sign() * r.range(60, 150), r.range(-75, -45)), size: r.range(30, 52), a: s > W0 && s < W1 ? 0.18 : 0.5, color: '#f4e6ee' }); }
    puffs(sp, veil, { shade: '#a99bd0' });
    motes(sp, { count: low ? 120 : 240, size: 0.06, color: '#ffffff', color2: '#ffcf9a', box: 60, opacity: (u) => 0.7 * bump(0.05, 0.12, 0.85, 0.9, u), drift: [0.2, -0.3, 0.1] });
    Score.for(sp, { root: 53, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 6, 2, 5, 1, 4, 0], tempo: 96, beats: 3, echo: 0.55, tune: [[0, 1], [2, 1], [4, 1], [7, 2], [6, 1], [4, 3], [3, 1], [5, 1], [8, 1], [7, 3], [null, 3]],
      keys: [{ u: 0, pad: 0.3, bright: 0.3 }, { u: 0.08, pluck: 0.7, bell: 0.5, bright: 0.7 }, { u: 0.3, pluck: 0.9, bell: 0.6, bass: 0.5, drum: 0.3, bright: 0.8 }, { u: 0.42, lead: 0.8, pluck: 0.8, pad: 0.6, bass: 0.6, bright: 0.8 }, { u: 0.7, choir: 0.7, pad: 0.8, bass: 0.7, bell: 0.4, rumble: 0.3, bright: 0.7 }, { u: 0.88, choir: 1, lead: 0.7, pad: 0.9, bass: 0.7, drum: 0.5, rumble: 0.5, bright: 1 }, { u: 1, pad: 0.4, wind: 0.4, bright: 0.4 }] });
    return sp;
  },
};
const leafVertex = `{ float op = uO, sg = sign(position.x), a = op * 1.8, c = cos(a), s = sin(a); vec3 q = transformed - vec3(sg * 0.5, 0.0, 0.03); q.x *= sg; vec3 n = normal; n.x *= sg;
  transformed = vec3(sg * (0.5 + q.x * c + q.z * s), q.y, 0.03 - q.x * s + q.z * c); vec3 m = vec3(sg * (n.x * c + n.z * s), n.y, -n.x * s + n.z * c); vNormal = normalize((modelViewMatrix * vec4(m, 0.0)).xyz); }`;
function flip(g: BufferGeometry) { const h = g.index; if (h) { for (let i = 0; i < h.count; i += 3) { const a = h.getX(i); h.setX(i, h.getX(i + 2)); h.setX(i + 2, a); } } else for (const n of Object.keys(g.attributes)) { const a = g.attributes[n]; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const x = a.getComponent(i, k); a.setComponent(i, k, a.getComponent(i + 2, k)); a.setComponent(i + 2, k, x); } } }
export default def;
