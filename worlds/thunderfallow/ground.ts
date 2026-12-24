/** The Rows: sea terraces, dikes, cart roads, crops of glass; and the slag causeways. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, ConeGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, Points, Quaternion, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, Vector3 } from 'three';
import { at, clamp, fbm2, merge, noise2, paint, rng, smooth, sweep, type V3 } from '../../src/core';
import { CAUSEWAYS, edgeOf, FARM, farmPoint, glass, height, PAL, PLATEAU, ROADS, roadY, SEA, shadows, terraceY, waterOf, wet, WOOD, woodY, type Part, type TfKit } from './shared';

const TAU = Math.PI * 2;
/** Distance in metres from the nearest cart road, along the contour. */
const roadGap = (th: number, rr: number) => Math.min(...ROADS.map((r) => { let a = Math.abs(th - r.th) % TAU; if (a > Math.PI) a = TAU - a; return a * rr - r.w / 2; }));

/** One branching glass bolt: a trunk that kinks and forks, thin at the tips. */
export function boltTree(seed: number, tall: number, forks = 5, sides = 4): BufferGeometry {
  const r = rng(seed), parts: BufferGeometry[] = [], tube = (a: Vector3, b: Vector3, ra: number, rb: number) => { const d = b.clone().sub(a), g = new CylinderGeometry(rb, ra, d.length(), sides, 1, true); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize())); g.translate(a.x, a.y, a.z); parts.push(g); };
  const grow = (p: Vector3, dir: Vector3, len: number, rad: number, depth: number) => { const n = depth ? 3 : 6; let q = p.clone(); const d = dir.clone(); for (let i = 0; i < n; i++) { const e = q.clone().addScaledVector(d, len / n); e.x += r.range(-1, 1) * len * 0.07; e.z += r.range(-1, 1) * len * 0.07; const r0 = rad * (1 - i / n * 0.75), r1 = i === n - 1 ? 0.004 : rad * (1 - (i + 1) / n * 0.75); tube(q, e, r0, r1); if (depth < 2 && i > 0 && r() < forks / (depth ? 7 : 5)) { const a = r() * TAU, f = new Vector3(Math.cos(a), r.range(0.4, 1.1), Math.sin(a)).normalize(); grow(e, f, len * r.range(0.3, 0.48), r1 * 0.75, depth + 1); } q = e; d.set(d.x + r.range(-0.25, 0.25), d.y, d.z + r.range(-0.25, 0.25)).normalize(); } };
  grow(new Vector3(0, 0, 0), new Vector3(0, 1, 0), tall, tall * 0.045, 0); const g = merge(parts); return paint(g, (p, _n, c) => c.set('#8fa3c8').lerp(new Color('#e8ecff'), clamp(p.y / tall)));
}

export async function buildGround(k: TfKit): Promise<Part> {
  const { ctx } = k, seg = ctx.quality === 'high' ? 300 : 180, r = rng('rows');
  // Contour profile: only the breakpoints, so dikes are crisp and cheap.
  const rs: number[] = [FARM.R + 14, FARM.R + 7, FARM.R]; for (let i = 0; i < FARM.levels; i++) { const e = edgeOf(i); rs.push(e - FARM.dike, e - FARM.dike - 0.7, e - 9, e - 15, e - FARM.step + FARM.wall, e - FARM.step); } rs.push(20, 8, 0.01);
  const ground = wet(k), stone = new Color(), moss = new Color('#4d6a5c'), mud = new Color('#28373a'), wall = new Color('#4a5560'), salt = new Color('#a9aca4');
  ctx.stream.share(ground); ctx.physics.addHeight((x, z) => { const y = height(x, z); return y < SEA - 4 ? null : y; });
  const sectors = 10; for (let q = 0; q < sectors; q++) {
    const n = Math.round(seg / sectors), P: number[] = [], C: number[] = [], I: number[] = [], v = new Vector3(); let idx = 0;
    for (let b = 0; b < rs.length - 1; b++) { // bands do not share vertices, so edges stay hard
      const base = idx; for (const e of [0, 1]) for (let i = 0; i <= n; i++) {
        const th = ((q + i / n) / sectors) * TAU, rr = rs[b + e], y = rr > FARM.R + 8 ? SEA - 6 : terraceY(rr + (e ? 0.001 : -0.001)); farmPoint(th, rr, y, v); P.push(v.x, v.y, v.z); idx++;
        const kind = b < 3 ? 'bank' : b >= rs.length - 3 ? 'top' : ['slope', 'floor', 'floor', 'floor', 'wall', 'crest'][(b - 3) % 6]; const nz = noise2(v.x / 7, v.z / 7, 4) * 0.5 + 0.5;
        if (kind === 'crest' || b === 2) stone.copy(moss).lerp(salt, 0.25 + nz * 0.45); else if (kind === 'wall') stone.copy(wall).lerp(e ? salt : mud, e ? 0.25 : 0.6).offsetHSL(0, 0, (nz - 0.5) * 0.08); else if (kind === 'top') stone.set('#5d6460').lerp(salt, nz * 0.4); else stone.copy(mud).offsetHSL(0, 0, (nz - 0.5) * 0.05); C.push(stone.r, stone.g, stone.b);
      }
      for (let i = 0; i < n; i++) { const a = base + i, c = a + n + 1; I.push(a, c, a + 1, a + 1, c, c + 1); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); ctx.add(shadows(new Mesh(g, ground))); await ctx.breathe();
  }
  // Roads: tipped slag with a pale kerb and lamp stumps.
  const roadMat = ctx.stream.share(wet(k)); for (const road of ROADS) {
    const fr: Matrix4[] = []; for (let rr = FARM.R + 7; rr > FARM.R - FARM.levels * FARM.step - 1.5; rr -= 4) { const p = farmPoint(road.th, rr, roadY(rr)); fr.push(new Matrix4().makeRotationY(Math.PI / 2 - road.th).setPosition(p)); }
    const w = road.w / 2, out = [[-w, 0], [-w - 0.5, -0.1], [-w - 3, -8], [w + 3, -8], [w + 0.5, -0.1], [w, 0]].map(([a, b]) => new Vector2(a, b)); const g = paint(sweep(out, fr), (p, n, c) => c.set(n.y > 0.8 ? '#7b7468' : '#434c52').offsetHSL(0, 0, noise2(p.x / 2.2, p.z / 2.2, 7) * 0.05)); ctx.add(shadows(new Mesh(g, roadMat))); await ctx.breathe();
  }
  for (const c of CAUSEWAYS) { const a = new Vector3(c[0], 0, c[1]), b = new Vector3(c[2], 0, c[3]), L = a.distanceTo(b), N = Math.ceil(L / 4), th = Math.atan2(b.x - a.x, b.z - a.z), fr: Matrix4[] = []; for (let i = -2; i <= N + 2; i++) fr.push(new Matrix4().makeRotationY(th + Math.PI).setPosition(a.x + (b.x - a.x) * i / N, c[5] + (c[6] - c[5]) * clamp(i / N), a.z + (b.z - a.z) * i / N)); const w = c[4]; ctx.add(shadows(new Mesh(paint(sweep([[-w, 0], [-w - 7, -6.3], [w + 7, -6.3], [w, 0]].map(([x, y]) => new Vector2(x, y)), fr), (p, n, o) => o.set(n.y > 0.9 ? '#6d6a64' : '#363f45').offsetHSL(0, 0, noise2(p.x / 2, p.z / 2, 2) * 0.05)), roadMat))); }
  // Glasswood dunes: a plain grid at one density; the wood itself is drawn by glasswood.ts.
  { const n = ctx.quality === 'high' ? 110 : 64, S = 340, P = new Float32Array((n + 1) ** 2 * 3), C = new Float32Array(P.length), I: number[] = [], dark = new Color('#232c36'), pale = new Color('#7f8794'), c = new Color(); let i = 0;
    for (let z = 0; z <= n; z++) { for (let x = 0; x <= n; x++, i += 3) { const wx = WOOD.x - S / 2 + (x / n) * S, wz = WOOD.z - S / 2 + (z / n) * S, y = woodY(wx, wz); P[i] = wx; P[i + 1] = y; P[i + 2] = wz; c.copy(dark).lerp(pale, clamp(0.15 + 0.5 * fbm2(wx / 16, wz / 9, 3, 3) + smooth(-1, -3, y) * 0.5)).toArray(C, i); if (x < n && z < n) { const a = z * (n + 1) + x; if (y > SEA - 6 || woodY(wx + 4, wz + 4) > SEA - 6) I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } if (z % 12 === 0) await ctx.breathe(); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); ctx.add(shadows(new Mesh(g, wet(k)))); }

  // Crops. One glass bolt to a copper stake, in rows that follow the contour.
  const stake = paint(new CylinderGeometry(0.05, 0.09, 2.2, 5).translate(0, 0.2, 0), PAL.copper), kinds = [1, 2, 3].map((s) => ctx.stream.share(merge([stake.clone(), at(boltTree(s * 31, 2.6 + s * 0.5, 4, 3), 0, 1.1, 0)])));
  const ripe = { value: 0.55 }, crop = ctx.stream.share(glass(k, { inner: '#d6d2ff', wake: ripe, power: 1.1, vein: 1.1 })); (crop as unknown as { tfRipe: unknown }).tfRipe = ripe;
  type Crop = { p: V3; s: number; ry: number; amber: number; kind: number }; const bySector: Crop[][] = Array.from({ length: 12 }, () => []); const all: Crop[] = [];
  for (let lv = 0; lv < FARM.levels; lv++) for (const off of [6.5, 11.5, 16.5]) { const rr = edgeOf(lv) - off, gap = 5.2 / ctx.density ** 0.5, n = Math.floor((rr * TAU) / gap); for (let i = 0; i < n; i++) { const th = (i / n) * TAU - Math.PI + r.range(-0.1, 0.1) * gap / rr; if (roadGap(th, rr) < 3.4) continue; const field = noise2(th * 5 + lv * 3, lv * 7.7, 21); if (field < -0.45) continue; const p = farmPoint(th, rr, waterOf(lv) - 0.4), a = smooth(0.1, 0.5, noise2(th * 3 + lv, lv * 2.1, 33)); const c = { p: [p.x, p.y, p.z] as V3, s: r.range(0.75, 1.25) * (0.8 + 0.5 * (field + 0.45)), ry: r() * 6.3, amber: a, kind: r.int(0, 2) }; all.push(c); bySector[clamp(Math.floor(((th + Math.PI) / TAU) * 12), 0, 11)].push(c); } }
  const white = new Color('#b8c2e0'), amber = new Color('#ffb45a').multiplyScalar(1.3), Y = new Vector3(0, 1, 0);
  for (const list of bySector) { const mid = list.reduce((a, c) => a.add(new Vector3(...c.p)), new Vector3()).divideScalar(Math.max(1, list.length)); ctx.stream.region(mid, 210 * (0.7 + 0.3 * ctx.density), (c) => { for (let kd = 0; kd < 3; kd++) { const l = list.filter((q) => q.kind === kd); if (!l.length) continue; const im = new InstancedMesh(kinds[kd], crop, l.length), M = new Matrix4(), Q = new Quaternion(), col = new Color(); l.forEach((q, i) => { im.setMatrixAt(i, M.compose(new Vector3(...q.p), Q.setFromAxisAngle(Y, q.ry), new Vector3(q.s, q.s, q.s))); im.setColorAt(i, col.copy(white).lerp(amber, q.amber)); }); im.computeBoundingSphere(); c.group.add(im); } }, { ignoreHeight: true }); }
  // From afar each crop is a spark: always drawn, one call.
  { const g = new BufferGeometry(), P = new Float32Array(all.length * 3), A = new Float32Array(all.length * 2); all.forEach((c, i) => { P.set([c.p[0], c.p[1] + 2.6 * c.s, c.p[2]], i * 3); A.set([c.amber, r()], i * 2); }); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('info', new BufferAttribute(A, 2));
    const m = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, fog: true, defines: { LT_ADDITIVE: '' }, uniforms: UniformsUtils.merge([UniformsLib.fog]), vertexShader: `attribute vec2 info; varying float vA, vK; uniform float tfTime, tfFlash, tfHarvest; \n#include <fog_pars_vertex>\n\nvoid main(){ vec4 mvPosition = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mvPosition; vA = max(info.x, tfHarvest); vK = (.55+.45*sin(tfTime*(.6+info.y)+info.y*40.))*(.5+.5*vA)+tfFlash*1.2; gl_PointSize = clamp(520./-mvPosition.z, 1.6, 26.); \n#include <fog_vertex>\n }`,
      fragmentShader: `varying float vA, vK; \n#include <fog_pars_fragment>\n\nvoid main(){ float d = length(gl_PointCoord-.5)*2.; float a = pow(max(0.,1.-d),2.6); gl_FragColor = vec4(mix(vec3(.62,.62,1.),vec3(1.,.55,.16),vA)*a*vK*1.1,1.); \n#include <fog_fragment>\n }` }); Object.assign(m.uniforms, k.U); const pts = new Points(g, m); pts.frustumCulled = false; ctx.add(pts); }
  void DoubleSide; void ConeGeometry; void PLATEAU;
  return { update() { ripe.value = 0.5 + 0.9 * k.U.tfHarvest.value; } };
}
