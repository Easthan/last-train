/** Ready-made parts so worlds spend their time on what is theirs: materials, painted textures, merging, track, platforms. */
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, MeshBasicMaterial, Quaternion, RepeatWrapping, SRGBColorSpace, ShapeUtils, Vector2, Vector3, type ColorRepresentation, type MeshLambertMaterialParameters, type MeshStandardMaterialParameters } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RailNode, RailPath } from '../travel/path';
import type { Space } from './space';
import { fbm3, noise3 } from './rng';
import { PLATFORM, TRAIN_LENGTH } from './trainspace';
export { mergeGeometries, mergeVertices };

/** The house material: soft, matte, cheap. Use it for nearly everything. */
export const matte = (color: ColorRepresentation = '#ffffff', o: MeshLambertMaterialParameters = {}) => new MeshLambertMaterial({ color, ...o });
/** Painted by vertex colours (see paint()): one material, one draw call, many colours. */
export const painted = (o: MeshLambertMaterialParameters = {}) => new MeshLambertMaterial({ vertexColors: true, ...o });
/** Metal, glass, lacquer, wet stone: reflects the world's own sky. Costs more; keep for what is near. */
export const shiny = (color: ColorRepresentation, o: MeshStandardMaterialParameters = {}) => new MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1, ...o });
/**
 * Fine texture for big plain surfaces, worked out in the shader: breaks up flat colour close by and fades with distance.
 * scale: size of the largest mottling in metres. bump: how rough the light falls. Terrain gets this unless you pass your own material.
 */
export function grain<M extends MeshLambertMaterial | MeshStandardMaterial>(m: M, o: { scale?: number; amount?: number; bump?: number } = {}): M {
  const k = `vec4(${(1 / (o.scale ?? 2.4)).toFixed(4)}, ${(o.amount ?? 0.2).toFixed(3)}, ${(o.bump ?? 0.35).toFixed(3)}, 0.0)`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrain;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 gp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        gp = instanceMatrix * gp;
      #endif
      vGrain = (modelMatrix * gp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGrain; const vec4 gK = ${k};
      float gH(vec3 p){ p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float gN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(gH(i),gH(i+vec3(1,0,0)),f.x),mix(gH(i+vec3(0,1,0)),gH(i+vec3(1,1,0)),f.x),f.y),mix(mix(gH(i+vec3(0,0,1)),gH(i+vec3(1,0,1)),f.x),mix(gH(i+vec3(0,1,1)),gH(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float gG = 0.0, gNear = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float gd = length(vViewPosition); gNear = 1.0 - smoothstep(12.0, 46.0, gd); float gMid = 1.0 - smoothstep(60.0, 240.0, gd); vec3 gp = vGrain * gK.x;
        gG = gMid > 0.0 ? (gN(gp) - .5) * gMid : 0.0; if (gNear > 0.0) gG += ((gN(gp * 4.3) - .5) * .6 + (gN(gp * 17.0) - .5) * .5) * gNear; diffuseColor.rgb *= 1.0 + gG * gK.y * 2.0; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (gNear > 0.0) { vec3 gx = dFdx(-vViewPosition), gy = dFdy(-vViewPosition); float hx = dFdx(gG), hy = dFdy(gG); vec3 r1 = cross(gy, normal), r2 = cross(normal, gx); float gdet = dot(gx, r1); normal = normalize(abs(gdet) * normal - gK.z * .22 * gNear * sign(gdet) * (hx * r1 + hy * r2)); }`);
  };
  m.customProgramCacheKey = () => 'grain' + k; return m;
}
/** Its own light: lamps, screens, embers. strength above 1 blooms. */
export const glow = (color: ColorRepresentation, strength = 2) => { const m = new MeshBasicMaterial({ color }); m.color.multiplyScalar(strength); return m; };
/** Light that adds to what is behind it: beams, halos, sparks. */
export const beam = (color: ColorRepresentation, opacity = 0.4) => Object.assign(new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false }), { defines: { LT_ADDITIVE: '' } });

/** Give every vertex a colour: one colour, or a function of position and normal. */
export function paint(g: BufferGeometry, c: ColorRepresentation | ((p: Vector3, n: Vector3, out: Color) => void)): BufferGeometry {
  if (!g.getAttribute('normal')) g.computeVertexNormals(); const P = g.getAttribute('position'), N = g.getAttribute('normal'), a = new Float32Array(P.count * 3), col = new Color(), p = new Vector3(), n = new Vector3(); if (typeof c !== 'function') col.set(c);
  for (let i = 0; i < P.count; i++) { if (typeof c === 'function') c(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i), col); col.toArray(a, i * 3); } g.setAttribute('color', new BufferAttribute(a, 3)); return g;
}
/** Push the surface in and out with noise: rocks, trunks, hides. */
export function displace(g: BufferGeometry, amount: number, scale: number, seed = 0): BufferGeometry {
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); const P = m.getAttribute('position'), N = m.getAttribute('normal');
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = fbm3(x * scale, y * scale, z * scale, 4, seed) * amount; P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, z + N.getZ(i) * d); } m.computeVertexNormals(); return m;
}
/** Join painted geometries into one. Anything missing (uv, colour, index) is evened out first. */
export function merge(list: BufferGeometry[]): BufferGeometry {
  const parts = list.map((g) => { const h = g.index ? g.toNonIndexed() : g.clone(); if (!h.getAttribute('normal')) h.computeVertexNormals(); if (!h.getAttribute('color')) paint(h, '#ffffff'); for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(k)) h.deleteAttribute(k); return h; });
  const r = mergeVertices(mergeGeometries(parts)!, 1e-4); parts.forEach((p) => p.dispose()); list.forEach((g) => g.dispose()); return r;
}
export const at = (g: BufferGeometry, x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0) => { const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry); q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), rx)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rz)); return g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), q, Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s))); };
/** Many copies in one draw call. */
export function scatter(g: BufferGeometry, m: MeshLambertMaterial | MeshStandardMaterial | MeshBasicMaterial, places: { p: Vector3 | [number, number, number]; ry?: number; s?: number | [number, number, number]; q?: Quaternion; color?: ColorRepresentation }[], shadow = true): InstancedMesh {
  const im = new InstancedMesh(g, m, places.length), M = new Matrix4(), Q = new Quaternion(), U = new Vector3(0, 1, 0), c = new Color();
  places.forEach((o, i) => { const p = Array.isArray(o.p) ? new Vector3(...o.p) : o.p, s = o.s ?? 1; im.setMatrixAt(i, M.compose(p, o.q ?? Q.setFromAxisAngle(U, o.ry ?? 0), Array.isArray(s) ? new Vector3(...s) : new Vector3(s, s, s))); if (o.color) im.setColorAt(i, c.set(o.color)); }); im.castShadow = im.receiveShadow = shadow; im.computeBoundingSphere(); return im;
}
/** A texture painted on a canvas. */
export function drawTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]): CanvasTexture { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat); } return t; }
/** Fill a canvas with soft mottling, so flat colour never looks like plastic. */
export function mottle(c: CanvasRenderingContext2D, amount = 0.12, scale = 5, seed = 1) { const { width: w, height: h } = c.canvas, d = c.getImageData(0, 0, w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x / w) * Math.PI * 2, v = (y / h) * scale, k = 1 + amount * (noise3(Math.cos(u) * scale * 0.5, Math.sin(u) * scale * 0.5, v, seed) + 0.5 * noise3(Math.cos(u) * scale * 2, Math.sin(u) * scale * 2, v * 4, seed + 1)), i = (y * w + x) * 4; d.data[i] *= k; d.data[i + 1] *= k; d.data[i + 2] *= k; } c.putImageData(d, 0, 0); }
/** Sweep a flat outline along points: rails, pipes, beams, roots. */
export function sweep(outline: Vector2[], frames: Matrix4[], cap = true): BufferGeometry {
  const n = outline.length, P: number[] = [], I: number[] = [], v = new Vector3(); for (const m of frames) for (const o of outline) { v.set(o.x, o.y, 0).applyMatrix4(m); P.push(v.x, v.y, v.z); }
  for (let i = 0; i < frames.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n; I.push(a, b, d, a, d, c); }
  if (cap) { const f = ShapeUtils.triangulateShape(outline, []), e = (frames.length - 1) * n; for (const [a, b, c] of f) { I.push(a, b, c); I.push(e + c, e + b, e + a); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); const r = g.toNonIndexed(); r.computeVertexNormals(); g.dispose(); return r;
}

/**
 * The last nodes of an arrival: dead straight and level into the stop. heading is the way the train faces, in degrees (0 is -Z, 90 is +X).
 * Put your own nodes before it, the last about 200 m out: arrival: [...mine, ...straightIn([0, 0, 0], 0)]
 */
export function straightIn(stop: [number, number, number], heading: number, speed = 16): RailNode[] {
  const a = (heading * Math.PI) / 180, dx = Math.sin(a), dz = -Math.cos(a); return [175, 150, 110, 70, 35, 0].map((d) => ({ p: [stop[0] - dx * d, stop[1], stop[2] - dz * d], speed: d > 100 ? speed : Math.max(5, speed * (0.4 + d / 180)) }));
}
export interface TrackLook { rail?: ColorRepresentation; sleeper?: ColorRepresentation; sleepers?: boolean; every?: number; bed?: ColorRepresentation | null; glow?: number }
/** Draw the track along a path wherever the path's nodes say there are rails. Split in pieces, so far ones are culled. */
export function buildTrack(path: RailPath, look: TrackLook = {}): Group {
  const G = new Group(); G.name = 'track'; const rail = look.glow ? glow(look.rail ?? '#ffe0a0', look.glow) : shiny(look.rail ?? '#7a736b', { metalness: 0.7, roughness: 0.38 }), sl = matte(look.sleeper ?? '#54412f'), bed = look.bed === null ? null : matte(look.bed ?? '#6e665b'), every = look.every ?? 0.9;
  const R = (x: number) => [[-0.04, 0], [0.04, 0], [0.04, -0.13], [-0.04, -0.13]].reverse().map(([a, b]) => new Vector2(a + x, b)), B = [[-1.35, -0.2], [-2.1, -0.62], [2.1, -0.62], [1.35, -0.2]].map(([a, b]) => new Vector2(a, b)); const box = new BoxGeometry(2.5, 0.12, 0.26); box.translate(0, -0.2, 0);
  const run = 110; for (let s0 = 0; s0 < path.length; s0 += run) {
    const s1 = Math.min(path.length, s0 + run); let kind = path.rail((s0 + s1) / 2); if (kind === 'none' || kind === 'water') continue; const fr: Matrix4[] = []; for (let s = s0; s < s1; s += 5) fr.push(path.pose(s)); fr.push(path.pose(s1));
    const m = new Mesh(mergeGeometries([sweep(R(-0.72), fr, false), sweep(R(0.72), fr, false)])!, rail); m.receiveShadow = true; G.add(m); if (kind === 'light') continue;
    if (bed) { const b = new Mesh(sweep(B, fr, false), bed); b.receiveShadow = true; G.add(b); }
    if (look.sleepers !== false) { const n = Math.floor((s1 - s0) / every), im = new InstancedMesh(box, sl, n), M = new Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, path.pose(s0 + (i + 0.5) * every, M)); im.receiveShadow = true; im.computeBoundingSphere(); G.add(im); }
  } return G;
}
/** A plain platform slab beside the stop, already solid. Dress it, or build your own with the same edge and height. */
export function buildPlatform(space: Space, arrival: RailPath, side: 'left' | 'right', o: { length?: number; width?: number; color?: ColorRepresentation; edge?: ColorRepresentation; tag?: string; /** Slopes down to the ground at both ends; on unless false. */ ramps?: boolean } = {}): { group: Group; /** local (across from the edge, up from the top, back from the nose) → world */ point(across: number, up: number, back: number): Vector3 } {
  const len = o.length ?? TRAIN_LENGTH + 12, w = o.width ?? 7, k = side === 'left' ? -1 : 1, G = new Group(); G.name = 'platform'; const m = arrival.pose(arrival.length); G.applyMatrix4(m);
  const slab = new Mesh(new BoxGeometry(w, 1.3, len), matte(o.color ?? '#a89a86')); slab.position.set(k * (PLATFORM.edge + w / 2), PLATFORM.height - 0.65, TRAIN_LENGTH / 2); slab.receiveShadow = slab.castShadow = true; const lip = new Mesh(new BoxGeometry(0.35, 0.02, len), matte(o.edge ?? '#e9d9a8')); lip.position.set(k * (PLATFORM.edge + 0.35), PLATFORM.height + 0.012, TRAIN_LENGTH / 2); lip.receiveShadow = true; lip.userData.noCollide = true; G.add(slab, lip); if (o.ramps !== false) for (const e of [-1, 1]) { // A slope down at each end, so nobody who jumps off is stranded.
    const r = new Mesh(new BoxGeometry(w, 0.3, 7), slab.material); r.rotation.x = e * 0.34; r.position.set(k * (PLATFORM.edge + w / 2), PLATFORM.height - 0.15 - Math.sin(0.34) * 3.5 + 0.008, TRAIN_LENGTH / 2 + e * (len / 2 + Math.cos(0.34) * 3.5 - 0.05)); r.receiveShadow = true; G.add(r);
  }
  space.solid(G, { tag: o.tag ?? 'stone' });
  return { group: G, point: (a, u, b) => new Vector3(k * (PLATFORM.edge + a), PLATFORM.height + u, b).applyMatrix4(m) };
}
