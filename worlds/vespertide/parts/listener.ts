/** The Listener: a seated colossus with a hand to its ear, the bell in its palm, and the whispering room inside its head. */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Euler, Group, IcosahedronGeometry, InstancedMesh, LatheGeometry, LOD, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { at, clamp, fbm3, lerp, merge, mergeVertices, midi, noise3, paint, rng, smooth, sweep } from '../../../src/core';
import type { Kit, Part } from '../kit';
import { height } from '../layout';
import { wet } from '../sea';
import * as S from './listener-sculpt';

const [OX, OY, OZ] = S.ORIGIN, W = (x: number, y: number, z: number) => new Vector3(x + OX, y + OY, z + OZ);
/** Grain, pits and the courses it was built in, drawn per pixel so the stone holds up from a hand's width to half a mile. */
const GRAIN = (joints: number) => `
  float lsD = distance(vtP, cameraPosition); vec3 lsP = vtP; float lsF = 1.0 - smoothstep(60.0, 260.0, lsD), lsN = 1.0 - smoothstep(8.0, 46.0, lsD);
  float lsH = (lsNoise(lsP * 0.55) - lsNoise(lsP * 0.55 + vec3(0.12, 0.42, 0.2))) * 0.55 * lsF;
  if (lsN > 0.01) lsH += ((lsNoise(lsP * 3.1) - lsNoise(lsP * 3.1 + vec3(0.14, 0.45, 0.2))) * 0.4 + (lsNoise(lsP * 11.0) - 0.5) * 0.2) * lsN;
  float lsRow = lsP.y / 8.8 + 0.5, lsI = floor(lsRow), lsFy = abs(fract(lsRow) - 0.5) * 2.0, lsU = (lsP.x + lsP.z * 0.62) / 15.0 + fract(lsI * 0.618) , lsFx = abs(fract(lsU) - 0.5) * 2.0;
  float lsAa = clamp(lsD * 0.0009, 0.012, 0.1), lsJ = max(smoothstep(1.0 - 0.02 - lsAa, 1.0 - 0.004, lsFy), smoothstep(1.0 - 0.012 - lsAa * 0.6, 1.0 - 0.003, lsFx)) * (1.0 - smoothstep(70.0, 260.0, lsD)) * smoothstep(0.75, 0.45, abs((transpose(mat3(viewMatrix)) * normal).y));
  float lsB = fract(sin(dot(vec2(lsI, floor(lsU)), vec2(12.9, 78.2))) * 43758.5);
  gl_FragColor.rgb *= (1.0 + clamp(lsH, -0.6, 0.6)) * (1.0 - ${joints.toFixed(2)} * lsJ) * (1.0 + (lsB - 0.5) * ${(joints * 0.28).toFixed(3)});`;
const NOISE = `float lsHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lsNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(lsHash(i), lsHash(i + vec3(1,0,0)), f.x), mix(lsHash(i + vec3(0,1,0)), lsHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(lsHash(i + vec3(0,0,1)), lsHash(i + vec3(1,0,1)), f.x), mix(lsHash(i + vec3(0,1,1)), lsHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
function graven(joints: number) { // wet() with helper functions of its own: the sea's patch is taken from a donor, then ours goes on top
  const donor = wet(new MeshLambertMaterial({ vertexColors: true }), { fragment: GRAIN(joints) }), m = new MeshLambertMaterial({ vertexColors: true }), key = `vt-listener|${joints}`; m.defines = { ...m.defines, ...donor.defines };
  m.onBeforeCompile = (s, r) => { donor.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('void main() {', `${NOISE}\nvoid main() {`); }; m.customProgramCacheKey = () => key; return m;
}

const geo = (s: S.Skin) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(s.pos, 3)); g.setAttribute('normal', new BufferAttribute(s.nor, 3)); g.setAttribute('color', new BufferAttribute(s.col, 3)); g.setIndex(new BufferAttribute(s.idx, 1)); return g; };
/** Join skins without welding: quick. */
function join(list: S.Skin[]): S.Skin { let v = 0, n = 0; for (const s of list) { v += s.pos.length; n += s.idx.length; } const o: S.Skin = { pos: new Float32Array(v), nor: new Float32Array(v), col: new Float32Array(v), idx: new Uint32Array(n) }; v = 0; n = 0; for (const s of list) { o.pos.set(s.pos, v); o.nor.set(s.nor, v); o.col.set(s.col, v); const b = v / 3; for (let i = 0; i < s.idx.length; i++) o.idx[n + i] = s.idx[i] + b; v += s.pos.length; n += s.idx.length; } return o; }

const BOX = { body: [[-92, -4, -50], [92, 150, 112]], cowl: [[-42, 122, -28], [46, 200, 50]], ear: [[2, 144, 2], [32, 180, 32]], palm: [[-64, 70, 54], [-16, 104, 136]], cup: [[6, 124, -14], [58, 198, 28]], disc: [[-60, 103, -30], [60, 221, -15]], throne: [[-98, -14, -90], [98, 208, 142]] } as const;

/** A tapered bar along a bend, for bronze legs and braces. */
function bar(pts: [number, number, number][], r0: number, r1: number, sides = 9, fine = 4): BufferGeometry {
  const o = Array.from({ length: sides }, (_, i) => new Vector2(Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2))), cv = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n = Math.max(2, (pts.length - 1) * fine), v = cv.getPoints(n), fr = v.map((p, i) => { const t = new Vector3().subVectors(v[Math.min(i + 1, n)], v[Math.max(i - 1, 0)]).normalize(), r = lerp(r0, r1, i / n); return new Matrix4().compose(p, new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), t), new Vector3(r, r, r)); });
  const s = sweep(o, fr); s.deleteAttribute('normal'); const g = mergeVertices(s, 1e-3); g.computeVertexNormals(); return g;
}

export async function buildListener(k: Kit): Promise<Part> {
  const { ctx, M, bells } = k, hi = ctx.quality === 'high', R = rng('listener'), rock = ctx.stream.share(graven(0.17)), skinM = ctx.stream.share(graven(0.09));
  const mesh = async (f: S.Sdf, b: readonly (readonly number[])[], h: number, sh: S.Shade, reach: number) => { const g = S.mesher(f, b[0] as number[], b[1] as number[], h, sh, reach); for (;;) { const r = g.next(); if (r.done) return r.value; await ctx.breathe(); } };
  const face = async (nx: number, ny: number) => { let s: S.Skin | undefined; for (let j = 0; j <= ny; j += 6) { s = S.faceSkin(nx, ny, S.shadeFace, { from: j, to: Math.min(ny, j + 5) }, s); await ctx.breathe(); } return s!; };
  const root = new Group(); root.name = 'listener'; root.position.set(OX, OY, OZ); ctx.add(root); root.updateMatrixWorld(true);

  // ---- the figure, near and far
  const near = new Group(), far = new Group(), q = hi ? 1 : 2;
  const cBody = await mesh(S.body, BOX.body, hi ? 2.3 : 4.2, S.shadeBody, 9), cThrone = await mesh(S.throne, BOX.throne, hi ? 3.4 : 5.8, S.shadeThrone, 9), cCowl = await mesh(S.cowl, BOX.cowl, 1.25 * q, S.shadeCowl, 5), cEar = await mesh(S.ear, BOX.ear, 0.65 * q, S.shadeEar, 3), cCup = await mesh(S.cupHand, BOX.cup, 1.02 * q, S.shadeCup, 4), cPalm = await mesh(S.palmHand, BOX.palm, 0.92 * (hi ? 1 : 1.75), S.shadePalm, 4), cDisc = await mesh(S.disc, BOX.disc, hi ? 1.7 : 3, S.shadeDisc, 4), cFace = await face(hi ? 124 : 68, hi ? 160 : 86);
  const piece = (s: S.Skin, m: MeshLambertMaterial, shadow: boolean) => { const o = new Mesh(geo(s), m); o.castShadow = shadow && hi; o.receiveShadow = true; near.add(o); return o; };
  piece(cBody, rock, true); piece(cThrone, rock, false); piece(join([cCowl, cEar, cCup, cDisc]), skinM, false); piece(cPalm, skinM, true); piece(cFace, skinM, false); await ctx.breathe();
  const farSkin = join([await mesh(S.disc, BOX.disc, 3, S.shadeDisc, 4), await mesh(S.body, BOX.body, 5.2, S.shadeBody, 9), await mesh(S.throne, BOX.throne, 7.5, S.shadeThrone, 9), await mesh(S.cowl, BOX.cowl, 2.7, S.shadeCowl, 5), await mesh(S.cupHand, BOX.cup, 2.3, S.shadeCup, 4), await mesh(S.palmHand, BOX.palm, 2.3, S.shadePalm, 4), await mesh(S.ear, BOX.ear, 1.7, S.shadeEar, 3), await face(38, 54)]); far.add(new Mesh(geo(farSkin), M.stone));
  const lod = new LOD(); lod.addLevel(near, 0, 0.04); lod.addLevel(far, hi ? 300 : 210, 0.04); root.add(lod);

  // ---- solid stand-ins
  const solid = async (s: S.Skin, tag = 'stone') => { const g = geo(s); ctx.physics.addGeometry(g, root.matrixWorld, { tag }); await ctx.breathe(); };
  await solid(await mesh(S.body, BOX.body, 3.6, S.shadeBody, 9)); await solid(hi ? await mesh(S.throne, BOX.throne, 4.6, S.shadeThrone, 9) : cThrone); await solid(cCowl); await solid(cEar); await solid(cCup); await solid(cPalm); await solid(await face(34, 46)); await solid(await mesh(S.disc, BOX.disc, 3.4, S.shadeDisc, 4));

  // ---- the frame in the hand
  {
    const b: BufferGeometry[] = [], px = 176 - OX, pz = -366 - OZ, piv = -99 + 2.8 * 1.62 + 0.28 - OY, pt = 84 - 0.5, gold = '#d8a54a', bz = '#9a6a34', foot = (x: number, z: number) => (S.landing(S.palmHand, px + x, 95, pz + z) ?? pt) - 0.15;
    for (const s of [-1, 1]) {
      const z = s * 4.5; for (const e of [-1, 1]) { const f = foot(e * 5.2, z * 1.12); b.push(paint(bar([[px + e * 5.2, f, pz + z * 1.12], [px + e * 4.1, f + 1.2, pz + z * 1.05], [px + e * 3.2, f + 4, pz + z], [px + e * 2.2, f + 7.6, pz + z], [px + e * 0.4, piv + 0.1, pz + z]], 0.42, 0.26), bz), paint(at(new CylinderGeometry(0.55, 0.95, 0.5, 9), px + e * 5.2, f + 0.2, pz + z * 1.12), gold), paint(at(new TorusGeometry(0.42, 0.12, 6, 12), px + e * 3.2, f + 4, pz + z, 0, 1, Math.PI / 2), gold)); }
      const f = foot(0, z); b.push(paint(bar([[px - 3.1, f + 4.3, pz + z], [px, f + 5.4, pz + z], [px + 3.1, f + 4.3, pz + z]], 0.16, 0.16), gold), paint(at(new LatheGeometry([[0.02, 1.7], [0.12, 1.5], [0.16, 1.1], [0.42, 0.85], [0.5, 0.5], [0.3, 0.2], [0.62, -0.1], [0.66, -0.6], [0.02, -0.7]].map(([x, y]) => new Vector2(x, y)).reverse(), 12), px, piv, pz + z), gold));
      b.push(paint(bar([[px + s * 4.9, foot(5, 4) + 1.1, pz - 4.8], [px + s * 5.05, foot(5, 0) + 1.35, pz], [px + s * 4.9, foot(5, -4) + 1.1, pz + 4.8]], 0.15, 0.15), gold));
    }
    b.push(paint(bar([[px, piv, pz - 4.6], [px, piv, pz], [px, piv, pz + 4.6]], 0.2, 0.2), '#4a4448'));
    const frame = new Mesh(merge(b), M.bronze); frame.castShadow = true; near.add(frame); ctx.physics.addGeometry(frame.geometry, root.matrixWorld, { tag: 'metal' });
    const lamps: BufferGeometry[] = [], cage: BufferGeometry[] = []; for (const e of [-1, 1]) for (const s of [-1, 1]) { const x = px + e * 3.2, y = foot(e * 4, s * 4) + 3, z = pz + s * 5.3; lamps.push(paint(at(new SphereGeometry(0.2, 8, 6), x, y, z, 0, [1, 1.5, 1]), new Color('#ffb258').multiplyScalar(2.6))); cage.push(paint(at(new LatheGeometry([[0.02, 0.75], [0.09, 0.55], [0.34, 0.34], [0.38, 0.28]].map(([a, c]) => new Vector2(a, c)).reverse(), 9), x, y, z), gold), paint(at(new CylinderGeometry(0.05, 0.05, 0.85, 5), x, y + 0.65, z - s * 0.4, 0, 1, s * 0.9), bz)); }
    near.add(new Mesh(merge(lamps), M.flame)); near.add(new Mesh(merge(cage), M.bronze)); await ctx.breathe();
  }

  // ---- people lived here: bell-roofed huts on the lap and the shoulder, and a stair worn up to the hand
  {
    const huts: BufferGeometry[] = [], lit: BufferGeometry[] = [], roof = ['#c8452c', '#d99a3c', '#2f6b58', '#c8452c'], og = (r: number, h: number) => [[0.02, 1.25], [0.07, 1.12], [0.12, 1], [0.36, 0.76], [0.74, 0.52], [0.96, 0.24], [1.16, 0.02], [1.2, -0.04], [0.95, -0.02], [0.02, 0]].map(([x, y]) => new Vector2(x * r, y * h)).reverse();
    const spots: [number, number, number, number][] = [[14, 44, 2.6, 0.2], [22, 38, 2.1, 1.1], [30, 52, 3, 0.4], [40, 62, 2.3, -0.4], [6, 34, 2.2, 0.6], [33, 34, 1.9, 1.5], [44, 44, 1.8, 0.9], [-49, -2, 2.2, -0.6], [-42, 4, 1.7, 0.2], [44, 4, 1.8, 0.4]];
    for (const [x, z, r, a] of spots) {
      const y = S.landing(S.body, x, 134, z); if (y === null) continue; const h = r * 1.55, g: BufferGeometry[] = [], wall = new LatheGeometry([[r * 1.12, -2.5], [r * 1.05, 0], [r * 0.94, 0.25], [r * 0.86, h * 0.5], [r * 0.92, h]].map(([u, v]) => new Vector2(u, v)), 14);
      g.push(paint(wall, (p, _n, c) => { c.set(p.y < 0.3 ? '#a89578' : '#e8d9b8').offsetHSL(0, 0, 0.07 * noise3(p.x * 2, p.y * 2, p.z * 2, 3)); }), paint(at(new LatheGeometry(og(r, r * 1.5), 16), 0, h, 0), (p, _n, c) => { c.set(roof[Math.abs(Math.round(x)) % 4]).multiplyScalar(1.05 + 0.3 * Math.abs(Math.sin(Math.atan2(p.z, p.x) * 8))); }), paint(at(new SphereGeometry(r * 0.11, 8, 6), 0, h + r * 1.95, 0), '#e0b050'), paint(at(new TorusGeometry(r * 1.17, r * 0.05, 5, 18), 0, h, 0, 0, 1, Math.PI / 2), '#e0b050'));
      g.push(paint(at(new TorusGeometry(r * 0.36, r * 0.07, 5, 10, Math.PI), 0, h * 0.42, r * 0.9), '#d99a3c')); const hole = merge(g); hole.rotateY(a); hole.translate(x, y - 0.2, z); huts.push(hole);
      const l: BufferGeometry[] = []; for (const w of [0, 1.3, -1.3, 2.6]) { const s = new SphereGeometry(r * (w ? 0.17 : 0.3), 8, 6); l.push(paint(at(s, Math.sin(w) * r * 0.86, h * (w ? 0.62 : 0.42), Math.cos(w) * r * 0.86, w, [1, w ? 1.5 : 1.6, 0.35]), new Color('#ffa648').multiplyScalar(w ? 1.9 : 1.5))); } const lm = merge(l); lm.rotateY(a); lm.translate(x, y - 0.2, z); lit.push(lm);
    }
    // steps from the thigh up over the edge of the palm
    for (let i = 0; i < 16; i++) { const t = i / 15, x = lerp(-6, -23, t), z = lerp(70, 88, t) + Math.sin(t * 3) * 2, y = lerp(S.landing(S.body, -6, 100, 70) ?? 75, 85.2, t); huts.push(paint(at(new CylinderGeometry(1.5, 1.15, 0.7 + R() * 0.3, 7), x, y - 0.4, z, R() * 3, [1.1, 1, 0.8], (R() - 0.5) * 0.08, (R() - 0.5) * 0.08), '#bfae8c')); if (i % 5 === 2) { huts.push(paint(at(new CylinderGeometry(0.1, 0.14, 2.4, 6), x + 1.3, y + 1, z + 0.6), '#9a6a34')); lit.push(paint(at(new SphereGeometry(0.24, 8, 6), x + 1.3, y + 2.4, z + 0.6), new Color('#ffb258').multiplyScalar(2.4))); } }
    const m = new Mesh(merge(huts), M.stone); m.receiveShadow = true; near.add(m, new Mesh(merge(lit), M.flame)); ctx.physics.addGeometry(m.geometry, root.matrixWorld, { tag: 'stone' }); await ctx.breathe();
  }

  // ---- what has fallen: arcs of the disc, a stone at a time, and rubble round the plinth
  {
    const parts: BufferGeometry[] = [], arc = (r0: number, r1: number, a: number) => { const nr = 14, na = 16, P: number[] = [], I: number[] = [], C: number[] = [], c = new Float32Array(3); for (const side of [0, 1]) for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const jag = 1.3 * noise3(i * 0.7, j * 0.6, r0, 5), rr = lerp(r0, r1, j / nr) + (j === 0 || j === nr ? jag : 0), an = lerp(-a, a, i / na) + (i === 0 || i === na ? 0.05 * noise3(j * 0.8, i, r0, 8) : 0), x = Math.sin(an) * rr, y = Math.cos(an) * rr - (r0 + r1) / 2, rp = Math.pow(0.5 + 0.5 * Math.cos((rr * Math.PI * 2) / 7.4), 1.6); P.push(x, y, side ? -5 : rp * 1.15); S.stone(x, y, r0, 0, 0.4 + 0.6 * rp, 0, c, 0); if (!side && Math.round(rr / 7.4) % 3 === 1) S.gild(x, y, 1, smooth(0.45, 0.85, rp), c, 0); C.push(c[0], c[1], c[2]); }
      const n = na + 1, m = (nr + 1) * n; for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const q0 = j * n + i; I.push(q0, q0 + n + 1, q0 + n, q0, q0 + 1, q0 + n + 1); I.push(m + q0, m + q0 + n, m + q0 + n + 1, m + q0, m + q0 + n + 1, m + q0 + 1); } const wall = (u: number, v: number) => I.push(u, m + u, m + v, u, m + v, v); for (let i = 0; i < na; i++) { wall(i + 1, i); wall(nr * n + i, nr * n + i + 1); } for (let j = 0; j < nr; j++) { wall(j * n, (j + 1) * n); wall((j + 1) * n + na, j * n + na); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); return g.toNonIndexed(); };
    const drop = (g: BufferGeometry, x: number, z: number, up: number, e: [number, number, number]) => { g.applyMatrix4(new Matrix4().compose(new Vector3(x, height(x + OX, z + OZ) - OY + up, z), new Quaternion().setFromEuler(new Euler(...e)), new Vector3(1, 1, 1))); g.computeVertexNormals(); parts.push(g); };
    drop(arc(33, 55, 0.36), -30, 150, 5, [-0.62, 0.35, 0.5]); drop(arc(36, 50, 0.2), 18, 162, 2.4, [-1.25, -0.4, 0.2]); drop(arc(42, 55, 0.16), 52, 142, 4, [-0.35, -0.7, 1.3]); drop(arc(30, 41, 0.18), -8, 184, 1.4, [-1.45, 0.8, 0]);
    for (let i = 0; i < (hi ? 46 : 20); i++) { const x = -60 + R() * 132, z = 132 + R() * 62, r = 0.7 + R() * R() * 4.2, g = new IcosahedronGeometry(r, 2), P = g.getAttribute('position'); for (let j = 0; j < P.count; j++) { const v = new Vector3().fromBufferAttribute(P, j), s = 1 + 0.4 * noise3(v.x / r + i, v.y / r, v.z / r, 2) + 0.16 * noise3(v.x / r * 3 + i, v.y / r * 3, v.z / r * 3, 3); P.setXYZ(j, v.x * s * 1.25, v.y * s * 0.75, v.z * s); } paint(g, (p, _n, c) => { c.set(i % 7 === 0 ? '#d9a642' : '#c8b796').multiplyScalar(0.75 + 0.35 * clamp(p.y / r + 0.4)); }); drop(g, x, z, r * 0.2, [R(), R() * 6, R()]); if (i % 6 === 0) await ctx.breathe(); }
    const m = new Mesh(merge(parts), M.facet); m.receiveShadow = true; near.add(m); ctx.physics.addGeometry(m.geometry, root.matrixWorld, { tag: 'stone' }); await ctx.breathe();
  }

  // ---- kelp on everything that holds still
  {
    const tuft: BufferGeometry[] = []; for (let i = 0; i < 6; i++) { const h = 7 + R() * 13, n = 12, P: number[] = [], I: number[] = [], a = R() * 6.28, bx = Math.cos(a) * 0.7 * R(), bz = Math.sin(a) * 0.7 * R(), lean = 0.12 * R(); for (let j = 0; j <= n; j++) { const t = j / n, w = 0.46 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) + 0.03, y = t * h, x = bx + Math.cos(a) * lean * y + 0.5 * Math.sin(y * 0.7 + i), z = bz + Math.sin(a) * lean * y, tw = a + t * 2.2; P.push(x - Math.sin(tw) * w, y, z + Math.cos(tw) * w, x + Math.sin(tw) * w, y, z - Math.cos(tw) * w); if (j < n) I.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); tuft.push(paint(g, (p, _n, c) => { c.set('#7f8a34').lerp(new Color('#ffe08a'), clamp(p.y / 15)).multiplyScalar(1.25); })); }
    const spots: { p: Vector3; s: number }[] = [], want = Math.round(70 * ctx.density); for (let i = 0; i < 900 && spots.length < want; i++) { const v = Math.floor(R() * (cBody.pos.length / 3)) * 3, ny = cBody.nor[v + 1], x = cBody.pos[v], y = cBody.pos[v + 1], z = cBody.pos[v + 2]; if (ny < 0.72 || y < 40 || Math.hypot(x + 39, z - 80) < 24 || Math.hypot(x - 26, z - 44) < 15 || (y > 88 && y < 118) || (Math.hypot(x, z - 8) < 34 && y > 112) || noise3(x * 0.06, y * 0.06, z * 0.06, 55) < 0.02) continue; spots.push({ p: new Vector3(x, y - 0.4, z), s: 0.55 + R() * 0.8 }); }
    const im = new InstancedMesh(merge(tuft), M.kelp, spots.length), m = new Matrix4(), qt = new Quaternion(), up = new Vector3(0, 1, 0); spots.forEach((s, i) => im.setMatrixAt(i, m.compose(s.p, qt.setFromAxisAngle(up, i * 2.4), new Vector3(1, s.s, 1)))); im.computeBoundingSphere(); near.add(im); await ctx.breathe();
  }

  // ================================================================ the room inside its head
  const room = new Group(); room.name = 'whispering room'; room.position.set(...S.ROOM); ctx.add(room); room.updateMatrixWorld(true);
  const RR = S.ROOM_R, FL = S.ROOM_FLOOR - S.ROOM[1], ci = new Vector3(...S.CANAL_IN).sub(room.position), ce = new Vector3(...S.EAR_MOUTH).sub(room.position), door = Math.atan2(ci.x, ci.z), PEARL = new Vector3(0, FL + 1.75, 0), fw = new Vector3(...S.headToWorld(0, 1.5, 9)).sub(room.position).setY(0).normalize(), front = Math.atan2(fw.x, fw.z);
  const slit: Vector3[][] = [-1, 1].map((s) => Array.from({ length: 17 }, (_, i) => { const ax = 6.9 + (i / 8 - 1) * 4.3; return new Vector3(...S.headToWorld(s * ax, S.lidLine(ax) + 1.2, 15)).sub(room.position).normalize(); }));
  const dist = (p: Vector3) => { const d = p.clone().normalize(); let m = 9; for (const s of slit) for (const v of s) m = Math.min(m, d.distanceTo(v)); return m; };
  /** Light painted on: the pearl's from the middle, a warm breath from the lids. */
  const lamp = (p: Vector3, n: Vector3, c: Color, base = 0.3) => { const l = PEARL.clone().sub(p), d = l.length(), k = clamp(l.normalize().dot(n) * 0.6 + 0.4), e = Math.exp(-dist(p) * 5) * smooth(3, 7.5, p.length()); c.r *= base + k * 5 / (d * 1.1 + 2) * 0.62 + e * 0.9; c.g *= base + k * 5 / (d * 1.1 + 2) * 0.86 + e * 0.75; c.b *= base + k * 5 / (d * 1.1 + 2) * 0.84 + e * 0.5; };
  interface Niche { a: number; y: number; r: number; i: number } const niches: Niche[] = [], RINGS = [[FL + 2.7, 20], [FL + 4.75, 18], [FL + 6.8, 14]] as const;
  RINGS.forEach(([y, n], j) => { for (let i = 0; i < n; i++) { const a = door + ((i + 0.5 + (j % 2) * 0.5) / n) * Math.PI * 2, r = Math.sqrt(RR * RR - y * y), v = new Vector3(Math.sin(a) * r, y, Math.cos(a) * r); if (Math.hypot(v.x - ci.x * 1.3, (v.y - ci.y) * 1, v.z - ci.z * 1.3) < 3.4 || dist(v) < 0.17) continue; niches.push({ a, y, r, i }); } });
  {
    const NA = hi ? 120 : 72, NY = hi ? 36 : 24, P: number[] = [], I: number[] = [], y0 = FL - 0.1, y1 = RR - 0.02;
    for (let j = 0; j <= NY; j++) { const y = lerp(y0, y1, Math.pow(j / NY, 0.92)), r = Math.sqrt(Math.max(0.01, RR * RR - y * y)); for (let i = 0; i <= NA; i++) { const a = (i / NA) * Math.PI * 2; P.push(Math.sin(a) * r, y, Math.cos(a) * r); } }
    const wall = ctx.stream.share(wet(new MeshLambertMaterial({ vertexColors: true }), { fragment: `
      vec3 lr = vtP - vec3(${room.position.toArray().map((v) => v.toFixed(3)).join(',')}); float la = atan(lr.x, lr.z) - (${door.toFixed(4)}); vec3 lc = vec3(${ci.toArray().map((v) => v.toFixed(3)).join(',')}); if (dot(lr, lc) > 0.0 && length(lr - lc * dot(lr, lc) / dot(lc, lc)) < 2.12) discard;
      ${RINGS.map(([y, n], j) => { const has = Array.from({ length: n }, (_, i) => (niches.some((h) => h.y === y && h.i === i) ? 1 : 0)); return `{ float s = la * ${(n / 6.2831853).toFixed(5)} - ${(0.5 + (j % 2) * 0.5).toFixed(2)}; float id = floor(s + 0.5); int k = int(mod(id + 0.5, ${n}.0)); float dy = lr.y - (${y.toFixed(3)}), u = abs(s - id) * ${(6.2831853 / n).toFixed(5)} * length(lr.xz); if (((${has.reduce<number>((a, b, i) => a + (b ? 2 ** i : 0), 0)} >> k) & 1) == 1 && dy > -0.64 && dy < 1.12 && u < (dy < 0.4 ? 0.6 : 0.6 * pow(clamp((1.12 - dy) / 0.72, 0.0, 1.0), 0.72))) discard; }`; }).join('\n')}` }));
    for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1, x = (P[a * 3] + P[d * 3]) / 2, y = (P[a * 3 + 1] + P[d * 3 + 1]) / 2, z = (P[a * 3 + 2] + P[d * 3 + 2]) / 2; const t = clamp((x * ci.x + y * ci.y + z * ci.z) / ci.lengthSq(), 0, 9), dd = Math.hypot(x - ci.x * t, y - ci.y * t, z - ci.z * t); if (dd < 1.75 && t > 0.5) continue; I.push(a, d, b, a, c, d); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals();
    paint(g, (p, n, c) => { const rib = Math.abs(Math.sin(Math.atan2(p.x, p.z) * 12)), top = smooth(3.2, 8.4, p.y); c.set('#d9c8a4').lerp(new Color('#c8452c'), 0.75 * smooth(FL + 1.45, FL + 1.2, p.y)).lerp(new Color('#e0b050'), top * smooth(0.3, 0.05, rib)); if (Math.abs(p.y - FL - 1.42) < 0.14 || Math.abs(p.y - 3.15) < 0.16) c.set('#e0b050'); c.offsetHSL(0, 0, 0.06 * fbm3(p.x * 0.8, p.y * 0.8, p.z * 0.8, 3, 2)); lamp(p, n, c); });
    const shell = new Mesh(g, wall); room.add(shell); ctx.physics.addGeometry(g, room.matrixWorld, { tag: 'stone' }); await ctx.breathe();
    // floor: rings of tile like a struck pool; a bench with a gap at the door; the stand for the pearl; the lining of the ear
    const fl = paint(new LatheGeometry(Array.from({ length: 30 }, (_, i) => new Vector2(0.02 + (i / 29) * 7.75, FL + 0.035 * Math.cos(i * 1.7))).reverse(), 72), (p, n, c) => { const r = Math.hypot(p.x, p.z), b = Math.floor(r / 0.8); c.set(['#e8d9b8', '#c8452c', '#e8d9b8', '#d99a3c', '#2f6b58'][b % 5]).offsetHSL(0, 0, 0.05 * noise3(p.x * 3, 0, p.z * 3, 1)); lamp(p, n, c, 0.35); });
    const seat = [[6.35, 0], [6.3, 0.34], [6.12, 0.42], [6.1, 0.5], [6.5, 0.54], [7.3, 0.54], [7.42, 0.62], [7.5, 1.05], [7.9, 1.15]].map(([x, y]) => new Vector2(x, FL + y)), gap = 0.36, bench = paint(new LatheGeometry(seat.reverse(), 60, door + gap, Math.PI * 2 - gap * 2), (p, n, c) => { c.set('#cbb48a').offsetHSL(0, 0, 0.05 * noise3(p.x, p.y * 4, p.z, 5)); if (p.y > FL + 0.98) c.set('#e0b050'); lamp(p, n, c); });
    const stand = paint(new LatheGeometry([[0.02, 0.98], [0.7, 0.98], [1.15, 1.12], [1.32, 1.22], [1.42, 1.16], [1.3, 1.0], [0.75, 0.82], [0.42, 0.62], [0.36, 0.42], [0.55, 0.24], [1.0, 0.14], [1.25, 0.02], [1.7, 0]].map(([x, y]) => new Vector2(x, FL + y)).reverse(), 40), (p, n, c) => { c.set(p.y > FL + 1.12 ? '#e0b050' : '#b9a27a'); lamp(p, n, c, 0.5); });
    const lining: BufferGeometry[] = []; { const o: Vector2[] = [], cv = new Vector3(), L = 26, pt = (t: number) => cv.lerpVectors(ci.clone().multiplyScalar(8.35 / Math.hypot(ci.x, ci.z)).setY(ci.y), ce, t).clone(); const n = 20; for (let i = 0; i < n; i++) o.push(new Vector2(Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2))); const fr: Matrix4[] = []; for (let i = 0; i <= L; i++) { const t = i / L, p = pt(t), d = new Vector3().subVectors(ce, ci).normalize(), r = 1.8 - 0.14 * Math.pow(Math.abs(Math.sin(t * Math.PI * 7)), 6) + 0.25 * smooth(0.85, 1, t) + 0.18 * smooth(0.12, 0, t); fr.push(new Matrix4().compose(p, new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(d, new Vector3(), new Vector3(0, 1, 0))), new Vector3(r, r, r))); } const s = sweep(o, fr, false); const ix = s.getAttribute('position') as BufferAttribute, A = ix.array as Float32Array; for (let i = 0; i < A.length; i += 9) for (let j = 0; j < 3; j++) { const t = A[i + 3 + j]; A[i + 3 + j] = A[i + 6 + j]; A[i + 6 + j] = t; } s.deleteAttribute('normal'); const sw = mergeVertices(s, 1e-3); sw.computeVertexNormals(); lining.push(paint(sw, (p, _n, c) => { const t = clamp(p.clone().sub(ci).dot(ce.clone().sub(ci)) / ce.clone().sub(ci).lengthSq()), g0 = Math.pow(Math.abs(Math.sin(t * Math.PI * 7)), 6); c.set('#cdb58c').lerp(new Color('#e0b050'), g0 * 0.8); const k = 0.5 + 0.5 * smooth(0.5, 1, t) + 0.35 * smooth(0.4, 0, t); c.multiplyScalar(k); })); }
    const ringAt = new Matrix4().compose(ci.clone().normalize().multiplyScalar(RR - 0.1), new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), ci.clone().normalize()), new Vector3(1, 1, 1)); lining.push(paint(new TorusGeometry(2.15, 0.3, 10, 32).applyMatrix4(ringAt), (p, n, c) => { c.set('#e0b050'); lamp(p, n, c, 0.4); }));
    const oc = paint(at(new TorusGeometry(1.1, 0.2, 8, 24), 0, RR - 0.25, 0, 0, 1, Math.PI / 2), (p, n, c) => { c.set('#e0b050'); lamp(p, n, c, 0.4); });
    const inner = new Mesh(merge([fl, bench, stand, oc, ...lining]), M.stone); room.add(inner); ctx.physics.addGeometry(inner.geometry, room.matrixWorld, { tag: 'stone' }); await ctx.breathe();
  }
  const N = niches.length, NOTE = [0, 2, 4, 7, 9]; const ringers = new InstancedMesh(merge([paint(new LatheGeometry([[0.02, 0.44], [0.1, 0.42], [0.14, 0.32], [0.17, 0.18], [0.24, 0.05], [0.3, 0], [0.26, 0], [0.12, 0.2], [0.02, 0.36]].map(([x, y]) => new Vector2(x, y)).reverse(), 14), '#ffc868'), paint(at(new SphereGeometry(0.05, 6, 5), 0, -0.02, 0), '#5a3a20'), paint(at(new TorusGeometry(0.05, 0.018, 5, 8), 0, 0.48, 0), '#c08a3e')]), M.stone, N), lights = new InstancedMesh(paint(new SphereGeometry(0.1, 10, 8), '#ffffff'), M.glow, N);
  {
    // one niche: an ogee frame, a deep apse behind it, a shelf
    const o = (t: number, k: number): [number, number] => { const s = t * 2 - 1, u = Math.abs(s), v = u / 0.7, y = u < 0.7 ? 1.12 - 0.72 * Math.pow(v, 1.6) : lerp(0.4, -0.64, (u - 0.7) / 0.3), x = u < 0.7 ? 0.6 * Math.pow(v, 1.6 * 0.72) : 0.6; return [Math.sign(s) * x * k, 0.05 + (y - 0.05) * k]; };
    const pts: [number, number, number][] = Array.from({ length: 21 }, (_, i) => { const [x, y] = o(i / 20, 1.03); return [x, y, 0.06]; }), fr = paint(bar(pts, 0.075, 0.075, 6, 1), '#e0b050');
    const P: number[] = [], I: number[] = [], nd = 4, n = 21; for (let j = 0; j <= nd; j++) for (let i = 0; i < n; i++) { const t = j / nd, sq = Math.sqrt(Math.max(0, 1 - t * t)), [x, y] = o(i / 20, 1.02); P.push(x * sq, 0.05 + (y - 0.05) * lerp(1, sq, 0.8), -0.62 * t + 0.05); } for (let j = 0; j < nd; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); } const ap = new BufferGeometry(); ap.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); ap.setIndex(I); ap.computeVertexNormals(); { const nn = ap.getAttribute('normal'); for (let i = 0; i < nn.count; i++) if (nn.getZ(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); }
    paint(ap, (p, _n, c) => { c.set('#c8452c').multiplyScalar(0.62 + 0.7 * smooth(0, -0.6, p.z)); }); const shelf = paint(at(new CylinderGeometry(0.66, 0.44, 0.16, 14), 0, -0.66, -0.02), '#cbb48a'), cup = paint(at(new SphereGeometry(0.1, 8, 6), 0, -0.82, 0.3), '#e0b050');
    const im = new InstancedMesh(merge([fr, ap, shelf, cup]), M.leaf, N), m = new Matrix4(), e = new Euler(), qt = new Quaternion(), one = new Vector3(1, 1, 1), p = new Vector3();
    niches.forEach((h, i) => { p.set(Math.sin(h.a) * h.r, h.y, Math.cos(h.a) * h.r); e.set(Math.asin(clamp(h.y / RR, -1, 1)) * 0.55, h.a + Math.PI, 0, 'YXZ'); qt.setFromEuler(e); im.setMatrixAt(i, m.compose(p, qt, one)); const q2 = new Vector3(0, -0.3, -0.16).applyQuaternion(qt).add(p); ringers.setMatrixAt(i, m.compose(q2, qt, new Vector3(1.3, 1.3, 1.3))); q2.set(0, -0.44, 0.34).applyQuaternion(qt).add(p); lights.setMatrixAt(i, m.makeTranslation(q2.x, q2.y, q2.z)); lights.setColorAt(i, new Color('#bfe8d8').multiplyScalar(0.5)); });
    for (const x of [im, ringers, lights]) { x.computeBoundingSphere(); room.add(x); } await ctx.breathe();
  }
  // the lids, from behind: two thin crescents of day, and what comes through them
  const veil = ctx.stream.share(wet(new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, blending: 2 }), { add: true, light: true, fragment: 'gl_FragColor.rgb *= 0.75 + 0.25 * sin(vtTime * 0.5 + vtP.x * 1.3);' }));
  {
    const P: number[] = [], C: number[] = [], I: number[] = [], F: number[] = [], FC: number[] = [], FI: number[] = []; for (const s of slit) { const b = P.length / 3, f = F.length / 3; s.forEach((v, i) => { const u = i / 16, w = 0.13 * Math.pow(Math.sin(Math.PI * clamp(u, 0.04, 0.96)), 0.7), q = v.clone().multiplyScalar(RR - 0.09); P.push(q.x, q.y - w, q.z, q.x, q.y + w * 0.6, q.z); C.push(2.6, 2.3, 1.6, 2.2, 2.4, 1.9); if (i < 16) I.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2, b + i * 2 + 3, b + i * 2 + 2);
      const e = q.clone().addScaledVector(fw, -11.5).setY(FL + 0.1).add(new Vector3((q.x) * 0.25, 0, 0)), k = Math.sin(Math.PI * u) * (0.5 + 0.5 * Math.sin(i * 2.1) ** 2); F.push(q.x, q.y, q.z, e.x, e.y, e.z); FC.push(0.34 * k, 0.33 * k, 0.24 * k, 0, 0, 0); if (i < 16) FI.push(f + i * 2, f + i * 2 + 1, f + i * 2 + 3, f + i * 2, f + i * 2 + 3, f + i * 2 + 2); }); }
    const mk = (p: number[], c: number[], ix: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }; room.add(new Mesh(mk(P, C, I), M.glow)); const sh = new Mesh(mk(F, FC, FI), veil); sh.renderOrder = 6; room.add(sh);
  }
  const pearl = new Mesh(paint(new IcosahedronGeometry(0.62, 4), (p, _n, c) => { const v = fbm3(p.x * 2.4, p.y * 2.4, p.z * 2.4, 3, 6); c.set('#fff2dc').lerp(new Color('#f7b7a8'), smooth(-0.1, 0.4, v) * 0.6).lerp(new Color('#a9e6dc'), smooth(0.1, -0.4, v) * 0.7).multiplyScalar(0.78); }), M.glow); pearl.position.copy(PEARL); room.add(pearl);
  const halo = new Mesh((() => { const g = new TorusGeometry(1.02, 0.012, 5, 48), h = new TorusGeometry(1.24, 0.008, 5, 48); g.rotateX(Math.PI / 2 + 0.25); h.rotateX(Math.PI / 2 - 0.3); return merge([paint(g, new Color('#bff0e0').multiplyScalar(1.6)), paint(h, new Color('#ffd9a0').multiplyScalar(1.4))]); })(), M.glow); halo.position.copy(PEARL); room.add(halo);

  // ---- put your ear to it
  const still = new Matrix4(), tilt = new Matrix4(), rest = niches.map((_, i) => { const m = new Matrix4(); ringers.getMatrixAt(i, m); return m; });
  let song = -1, next = 0; const col = new Color(), pw = PEARL.clone().add(room.position);
  ctx.interact({ at: pw, radius: 3.4, label: 'Put your ear to the pearl', enabled: () => song < 0, use() { song = 0; next = 0; ctx.secret('ear', 'It was never listening to the bells. It was listening for an answer.'); ctx.audio.note(midi(38), { dur: 7, attack: 2, release: 3, gain: 0.16, type: 'sine', reverb: 0.6 }); ctx.audio.hit({ filter: 'lowpass', cutoff: 260, dur: 6, gain: 0.22, attack: 2.4 }); } });
  const STEP = 0.115, idle = new Color('#bfe8d8'), hot = new Color('#ffc27a'), head = new Vector3(...S.ROOM);
  let wasNear = true;
  const palm = W(-30.5, 86, 97), rf = S.ROOM_FLOOR, stand = new Vector3(-Math.sin(front) * 4.6, 0, -Math.cos(front) * 4.6).add(head);
  return {
    update(dt, t) {
      const p = ctx.player.position, inside = p.distanceToSquared(head) < 70 * 70; if (inside !== wasNear) { wasNear = inside; room.visible = inside; } if (!inside) { if (song >= 0) song = -1; return; }
      pearl.position.y = PEARL.y + Math.sin(t * 0.8) * 0.06; pearl.rotation.y = t * 0.2; halo.rotation.y = t * 0.35; const swell = song >= 0 ? 1 + 0.16 * Math.sin(Math.min(1, song / 3) * Math.PI) + 0.1 * Math.sin(song * 5) * Math.exp(-song * 0.4) : 1; pearl.scale.setScalar(swell); halo.scale.setScalar(1 + (swell - 1) * 2);
      if (song >= 0) {
        song += dt; const T = song - 1.1; while (next < N && T >= next * STEP) { const ringN = niches[next], oct = ringN.y < FL + 3.5 ? 0 : ringN.y < FL + 5.5 ? 1 : 2; ctx.audio.fm(midi(74 + NOTE[next % 5] + oct * 5), { ratio: 2.76, index: 1.6, dur: 2.6, gain: 0.05 + 0.02 * R(), pan: clamp(Math.sin(ringN.a - Math.PI) * 0.8, -1, 1), reverb: 0.7 }); next++; }
        for (let i = 0; i < N; i++) { const a = T - i * STEP, k = a > 0 ? Math.exp(-a * 0.55) : 0; if (a > 0 && a < 6) ringers.setMatrixAt(i, still.copy(rest[i]).multiply(tilt.makeRotationZ(Math.sin(a * 7) * 0.5 * Math.exp(-a * 0.7)))); const all = smooth(N * STEP + 0.4, N * STEP + 1.6, T) * (1 - smooth(N * STEP + 4, N * STEP + 9, T)); lights.setColorAt(i, col.copy(idle).multiplyScalar(0.5).lerp(hot, Math.max(k, all * 0.8)).multiplyScalar(1 + 3.2 * k + 1.2 * all)); } lights.instanceColor!.needsUpdate = true; ringers.instanceMatrix.needsUpdate = true;
        if (T > N * STEP + 0.4 && T - dt <= N * STEP + 0.4) for (const [i, f] of [50, 57, 62, 66, 69].entries()) ctx.audio.fm(midi(f), { ratio: 1.41, index: 1.1, dur: 9, gain: 0.07, reverb: 0.8, at: ctx.audio.now + i * 0.09 });
        if (T > N * STEP + 9) song = -1;
      }
    },
    tour: [
      { name: 'the palm', at: [palm.x, palm.y, palm.z], look: [207, -46, -430], via: 'jump', before: () => bells.ring(bells.get('palm'), true) },
      { name: 'inside its head', at: [stand.x, rf + 0.15, stand.z], look: [head.x + fw.x * 6, rf + 4.4, head.z + fw.z * 6], via: 'jump' },
    ],
  };
}
