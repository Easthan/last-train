/** The city without end: hung towers in every direction, other scales tipping in the distance, and the two seas of cloud that hide where it all begins and ends. */
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, UniformsLib, Vector3 } from 'three';
import { merge, paint, rng, SKY_GLSL } from '../../src/core';
import type { City, Part } from './balance';
import { arc, C, cyl, L, rod, turned } from './shared';
import { inn, out } from './track';

type P2 = [number, number][];
const tint = (body: string, trim: string, roof: string, bands: number[]) => (p: Vector3, n: Vector3, o: Color) => { o.set(Math.abs(n.y) > 0.62 ? (n.y > 0 ? roof : trim) : bands.some((b) => Math.abs(p.y - b) < 1.4) ? trim : body); };
/** Four families of pendant. y = 0 is the waist; they run about -70 to +70. */
function families(q: number): BufferGeometry[] {
  const a: P2 = [[0.3, -86], [2.2, -78], [3.4, -66], [8, -56], [9, -40], [11.5, -38], [11.5, -33], [9.4, -31], [10.2, -6], [15, -2], [15, 3], [11, 6], [10, 30], [13, 33], [13, 37], [8.6, 40], [7.6, 56], [9.6, 58], [5, 66], [1, 84], [0.3, 92]];
  const b: P2 = [[0.2, -70], [3, -52], [5.6, -30], [6.6, -6], [8.4, -3], [8.4, 1], [6.2, 4], [5.4, 34], [7, 37], [4.6, 44], [3.2, 70], [0.3, 104]];
  const c: P2 = [[0.3, -58], [5, -48], [13, -34], [17, -22], [18.5, -20], [18.5, -16], [15.5, -13], [15.5, 10], [21, 14], [21, 18], [13, 25], [11.5, 38], [14, 41], [14, 44], [6, 54], [0.8, 66]];
  const d: P2 = [[0.3, -96], [3.5, -80], [12, -72], [12, -68], [6.4, -64], [6.4, -46], [14, -38], [14, -34], [7.4, -30], [7.4, -10], [17, 0], [17, 5], [8, 10], [8, 32], [11.5, 38], [11.5, 41], [4, 52], [0.4, 74]];
  const one = (p: P2, s: number, fl: number, body: string, trim: string, roof: string, bands: number[]) => { const g = turned(p, Math.max(6, Math.round(s * q)), fl); return paint(g, tint(body, trim, roof, bands)); };
  const cage = (r: number, y0: number, y1: number) => { const o: BufferGeometry[] = []; const n = q > 0.8 ? 8 : 4; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; o.push(paint(rod([Math.cos(t) * r, y0, Math.sin(t) * r], [Math.cos(t) * 1.2, y1, Math.sin(t) * 1.2], 0.35, 3), C.oldBrass)); } return o; };
  return [
    merge([one(a, 16, 0.05, C.porcelain, C.brass, C.teal, [-38, -2, 33, 58])]), merge([one(b, 12, 0, '#dcc9a4', C.oldBrass, C.clay, [-3, 37])]),
    merge([one(c, 20, 0.06, '#e2d3b6', C.brass, C.slate, [-20, 14, 41]), ...cage(20, 18, 64)]), merge([one(d, 16, 0.04, C.bone, C.brass, C.teal, [-68, -34, 5, 38]), ...cage(16, 5, 70)]),
  ];
}
const CLOUD_V = `varying vec3 vP; #include <fog_pars_vertex>
void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
}`.replace(/#include/g, '\n#include').replace(/>\s?/g, '>\n');
const CLOUD_F = `uniform float uDeep; varying vec3 vP;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<OCT;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
void main(){
  vec2 p = vP.xz * .0042 + vec2(ltTime*.006, ltTime*.0025); vec2 w = vec2(n(p*1.7), n(p*1.7+9.)); p += w * .7;
  float a = fb(p), b = fb(p + ltSunDir.xz * .16); float lit = clamp(.5 + (a-b)*3.4, 0., 1.);
  float r = length(vP.xz); vec3 c; float al;
  if (uDeep > .5) {
    c = mix(vec3(.045,.07,.19), vec3(.20,.24,.44), smoothstep(.25,.75,a)) + vec3(.50,.24,.17) * lit * .30;
    vec2 g = vP.xz / 34.; vec2 id = floor(g); float k = h(id); vec2 f = fract(g) - .5 - (vec2(h(id+3.), h(id+7.)) - .5) * .6;
    float hole = smoothstep(.56,.34,a); c += vec3(1.,.62,.28) * step(.52,k) * smoothstep(.16,.0,length(f)) * hole * 2.2 * (.7+.3*sin(ltTime*(1.+k*2.)+k*40.)); c += vec3(.9,.45,.2) * hole * .11;
    al = mix(.82, 1., smoothstep(.3,.6,a));
  } else {
    c = mix(ltHorizon*.62 + ltZenith*.25, vec3(1.02,.96,.88), lit) + ltSunColor * .12 * lit; al = smoothstep(.40,.60,a) * .94;
  }
  al *= smoothstep(2600., 1500., r) * smoothstep(4., 60., abs(cameraPosition.y - vP.y)); // never a hard sheet: it thins to nothing as you pass through gl_FragColor = vec4(c, al);
  #include <fog_fragment>
}`;
export async function buildFar(city: City): Promise<Part> {
  const { ctx, mats, balance } = city, high = ctx.quality === 'high', r = rng('tare far'), G = new Group(); ctx.add(G);
  const line: Vector3[] = []; for (const p of [inn, out]) for (let s = 0; s <= p.length; s += 12) line.push(p.point(s));
  const near = families(high ? 1 : 0.7), far = families(0.5); [...near, ...far].forEach((g) => g.computeBoundingSphere()); await ctx.breathe();
  const tones = ['#ffffff', '#f3dcb8', '#a9cfca', '#e8a98a', '#a9b8d8', '#ffffff', '#e2bc72', '#c98f86'], placed: { x: number; z: number; rr: number }[] = [];
  type T = { f: number; m: Matrix4; c: string; x: number; y: number; z: number; s: number; near: boolean; sector: number }; const all: T[] = [];
  const put = (x: number, y: number, z: number, s: number) => {
    const f = r.int(0, 3), rr = 22 * s; if (Math.abs(x) < 420 && Math.abs(z) < 100 + rr) return; if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < q.rr + rr + 10)) return;
    if (line.some((p) => Math.hypot(p.x - x, p.z - z) < rr + 14 && Math.abs(p.y - y) < 115 * s + 20)) return; placed.push({ x, z, rr });
    const d = Math.hypot(x, z); all.push({ f, x, y, z, s, near: d < 430, c: r.pick(tones), sector: Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 5.999), m: new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r() * 6), new Vector3(s, s, s)) });
  };
  for (let i = 0; i < 90; i++) { const a = r() * Math.PI * 2, d = r.range(130, 430); put(Math.cos(a) * d * 1.35, r.range(-120, 130), Math.sin(a) * d, r.range(0.7, 1.35)); }
  for (let i = 0; i < (high ? 420 : 130); i++) { const a = r() * Math.PI * 2, d = 430 + 1250 * Math.pow(r(), 0.8); put(Math.cos(a) * d, r.range(-230, 240) + r.sign() * r() * 60, Math.sin(a) * d, r.range(1, 1.5) + d / 900); }
  // Company for the train above the morning cloud and down in the dark, where its gates are.
  for (let i = 0; i < (high ? 70 : 34); i++) { const deep = i % 2, p = deep ? out.point(out.length * r.range(0.45, 1.25)) : inn.point(inn.length * r.range(-0.2, 0.3)), a = r() * 6.28, d = r.range(45, 260); put(p.x + Math.cos(a) * d, p.y + r.range(-110, 90), p.z + Math.sin(a) * d, r.range(0.8, 1.5)); }
  await ctx.breathe();
  // Near ones by family and side; far ones by family and sector pair, so what is behind you costs nothing.
  const groups = new Map<string, T[]>(); for (const t of all) { const k = t.near ? `n${t.f}${t.z > 0 ? 1 : 0}` : `f${high ? t.sector : t.sector >> 1}${high ? t.f : t.f % 2}`; let l = groups.get(k); if (!l) groups.set(k, (l = [])); l.push(t); }
  const col = new Color(); for (const l of groups.values()) { const g = l[0].near ? near[l[0].f] : far[l[0].f], im = new InstancedMesh(g, mats.window, l.length); l.forEach((t, i) => { im.setMatrixAt(i, t.m); im.setColorAt(i, col.set(t.c)); }); im.castShadow = false; im.receiveShadow = l[0].near && high; im.computeBoundingSphere(); im.name = 'far towers'; G.add(im); }
  { const g = paint(new CylinderGeometry(0.42, 0.42, 1, 4, 1, true).translate(0, 0.5, 0), '#4d5a58'), im = new InstancedMesh(g, mats.stone, all.length * 2), m = new Matrix4(), Q = new Quaternion(); all.forEach((t, i) => { im.setMatrixAt(i * 2, m.compose(new Vector3(t.x, t.y + 60 * t.s, t.z), Q, new Vector3(t.s, 620, t.s))); im.setMatrixAt(i * 2 + 1, m.compose(new Vector3(t.x, t.y - 80 * t.s - 500, t.z), Q, new Vector3(t.s, 500, t.s))); }); im.frustumCulled = false; G.add(im); }
  // Other scales, far off, tipping in their own time.
  const beam = merge([paint(rod([-170, -3, 0], [0, 9, 0], 3, 6, 5), C.teal), paint(rod([170, -3, 0], [0, 9, 0], 3, 6, 5), C.teal), paint(rod([-170, -3, 0], [170, -3, 0], 1.6, 5), C.oldBrass), ...[-120, -80, -40, 40, 80, 120].map((x) => paint(rod([x, -3, 0], [x, 9 - Math.abs(x) * 0.07, 0], 0.9, 4), C.oldBrass))]);
  const pan = merge([paint(turned([[0.4, -46], [16, -30], [34, -10], [37, -2], [37, 2], [10, 4]], 14), tint(C.porcelain, C.brass, C.slate, [-2])), paint(turned([[13, 2], [13, 20], [15, 22], [8, 32], [0.4, 46]], 10), tint(C.bone, C.brass, C.teal, [20])), ...[0, 1, 2, 3, 4, 5].map((i) => paint(rod([Math.cos(i * 1.047) * 36, 0, Math.sin(i * 1.047) * 36], [0, 74, 0], 0.6, 3), C.oldBrass)), paint(rod([0, 74, 0], [0, 120, 0], 0.7, 4), C.oldBrass)]);
  const post = merge([paint(turned([[0.5, -190], [12, -150], [20, -60], [22, -30], [10, -20], [5, 0], [0.6, 26]], 12), tint(C.porcelain, C.brass, C.teal, [-30])), paint(rod([0, 20, 0], [0, 500, 0], 0.9, 4), C.oldBrass)]);
  const spots = ([[-560, 120, 640, 0.5], [650, 60, 700, -0.7], [-760, -20, -560, 0.9], [420, 150, -760, 0.25], [-120, -40, 980, 0.1], [1150, 40, -120, 1.4]] as const).filter(([x, , z]) => !line.some((p) => Math.hypot(p.x - x, p.z - z) < 230));
  const N = spots.length, bm = new InstancedMesh(beam, mats.stone, N), pm = new InstancedMesh(pan, mats.window, N * 2), tm = new InstancedMesh(post, mats.window, N), M = new Matrix4(), Y = new Quaternion(), Zq = new Quaternion(), up = new Vector3(0, 1, 0), zz = new Vector3(0, 0, 1), V = new Vector3(), one = new Vector3(1, 1, 1), S2 = new Vector3(1.25, 1.25, 1.25);
  spots.forEach(([x, y, z, ry], i) => { tm.setMatrixAt(i, M.compose(V.set(x, y, z), Y.setFromAxisAngle(up, ry), S2)); }); for (const m of [bm, pm, tm]) { m.frustumCulled = false; G.add(m); } void one;
  // Cloud: a morning sea above the crowns, a night sea under the last lamps.
  const mk = (deep: number, y: number) => { const g = new CircleGeometry(2700, 40); g.rotateX(-Math.PI / 2); const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: true, defines: { OCT: high ? 5 : 3 }, uniforms: { ...UniformsLib.fog, uDeep: { value: deep } }, vertexShader: CLOUD_V, fragmentShader: CLOUD_F }), o = new Mesh(g, m); o.position.y = y; o.renderOrder = 900; G.add(o); return o; };
  mk(1, -176); mk(0, 232); void SKY_GLSL; void L; void arc; void cyl; void balance;
  // Soft heads of cloud where the train goes through, so a crossing has depth.
  { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o: number[] = [], n = high ? 90 : 36; for (let i = 0; i < n; i++) { const top = i % 5 < 3, path = top ? inn : out, y0 = top ? 232 : -176; let s = 0; for (let q = 0; q < path.length; q += 6) if ((path.point(q).y - y0) * (path.point(q + 6).y - y0) <= 0) { s = q; break; } const c = path.point(s), a = r() * 6.28, d = 26 + 330 * Math.pow(r(), 1.3); o.push(c.x + Math.cos(a) * d, y0 + r.range(-26, 22), c.z + Math.sin(a) * d, r.range(34, 78) * (0.6 + d / 400)); } g.setAttribute('aP', new InstancedBufferAttribute(new Float32Array(o), 4)); g.instanceCount = n;
    const m = new ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...UniformsLib.fog }, vertexShader: `attribute vec4 aP; varying vec2 vQ; varying float vD, vS, vY;
#include <fog_pars_vertex>
void main(){ vQ = position.xy; vS = fract(aP.x * .137); vY = aP.y; vec4 mvPosition = viewMatrix * vec4(aP.xyz, 1.); vD = -mvPosition.z; mvPosition.xy += position.xy * aP.w * vec2(1.5, .8); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec2 vQ; varying float vD, vS, vY;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ float k = n(vQ*2.2+vS*40.)*.6 + n(vQ*5.+vS*90.)*.4; float a = smoothstep(1., .15, length(vQ) + (k-.5)*.9) * smoothstep(8., 60., vD) * .62; vec3 up = mix(ltHorizon*.75+ltZenith*.2, vec3(1.02,.96,.88), clamp(.5+vQ.y*.6+k*.4,0.,1.)); vec3 dn = mix(vec3(.10,.13,.30), vec3(.52,.34,.42), clamp(.3+vQ.y*.6+k*.4,0.,1.)); gl_FragColor = vec4(vY > 0. ? up : dn, a);
#include <fog_fragment>
}` }); const p = new Mesh(g, m); p.frustumCulled = false; p.renderOrder = 901; p.name = 'cloud heads'; G.add(p); }
  let tick = 0;
  const swing = (time: number) => { spots.forEach(([x, y, z, ry], i) => { const a = 0.17 * Math.sin(time * 0.055 + i * 1.9); Y.setFromAxisAngle(up, ry); Zq.setFromAxisAngle(zz, a); bm.setMatrixAt(i, M.compose(V.set(x, y, z), Y.clone().multiply(Zq), S2)); for (const s of [-1, 1]) { V.set(s * 168 * 1.25 * Math.cos(a), s * 168 * 1.25 * Math.sin(a) - 124 * 1.25, 0).applyQuaternion(Y); V.x += x; V.y += y; V.z += z; pm.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M.compose(V, Y, S2)); } }); bm.instanceMatrix.needsUpdate = pm.instanceMatrix.needsUpdate = true; };
  swing(0); return { update(_dt, time) { if (++tick % 2 === 0) swing(time); } };
}
