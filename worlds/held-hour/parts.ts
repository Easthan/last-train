/** Clockmaker's parts: gears, hands, columns, and the brass they are made of. */
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Path, Quaternion, Shape, Vector3, type ColorRepresentation } from 'three';
import { at, fbm3, merge, paint } from '../../src/core';
import type { Hours } from './hours';

export const BRASS = '#c8963e', DARKBRASS = '#8a5f2c', IVORY = '#efe4cc', STEEL = '#2450d8', IRON = '#4a4350', ROSE = '#c96a4b', VERDIGRIS = '#5f9a8a';
export const brassMat = (o: object = {}) => new MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.55, ...o });
export const blueMat = () => new MeshStandardMaterial({ color: STEEL, metalness: 0.75, roughness: 0.25, emissive: '#10309a', emissiveIntensity: 0.4 });

/** A clock wheel lying in the XY plane, axis Z, centred. */
export function gear(r: number, teeth: number, thick: number, o: { spokes?: number; hub?: number; color?: ColorRepresentation; rim?: number; bevel?: boolean; style?: 'arm' | 'crescent' | 'solid' } = {}): BufferGeometry {
  const s = new Shape(), d = Math.min(r * 0.12, (Math.PI * r) / teeth * 1.1), ri = r - d; const P = (a: number, q: number) => [Math.cos(a) * q, Math.sin(a) * q] as const;
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2, w = (Math.PI * 2) / teeth; const pts = [P(a, ri), P(a + w * 0.28, ri), P(a + w * 0.4, r), P(a + w * 0.68, r), P(a + w * 0.8, ri)]; pts.forEach(([x, y], k) => (i === 0 && k === 0 ? s.moveTo(x, y) : s.lineTo(x, y))); } s.closePath();
  const hub = o.hub ?? r * 0.18, rim = o.rim ?? r * 0.14, n = o.spokes ?? 5, inR = ri - rim, hole = (pts: [number, number][]) => { const h = new Path(); pts.forEach(([x, y], k) => (k ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h); };
  if (o.style !== 'solid') for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, sw = r * 0.045, pts: [number, number][] = [], bend = o.style === 'crescent' ? 0.5 : 0; const N = 7;
    for (let k = 0; k <= N; k++) { const a = a0 + sw / inR + ((a1 - a0 - (2 * sw) / inR) * k) / N + bend; pts.push([Math.cos(a) * inR, Math.sin(a) * inR]); } for (let k = N; k >= 0; k--) { const a = a0 + sw / hub + ((a1 - a0 - (2 * sw) / hub) * k) / N; pts.push([Math.cos(a) * hub * 1.35, Math.sin(a) * hub * 1.35]); } hole(pts); }
  const g = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: !!o.bevel, bevelSize: thick * 0.12, bevelThickness: thick * 0.12, bevelSegments: 1, steps: 1, curveSegments: 4 }); g.translate(0, 0, -thick / 2);
  const boss = at(new CylinderGeometry(hub * 0.72, hub * 0.8, thick * 2.1, 18), 0, 0, 0, 0, 1, Math.PI / 2), c = new Color(o.color ?? BRASS), c2 = c.clone().multiplyScalar(0.62);
  // Turned like a watch wheel: fine rings of lighter and darker metal.
  const tone = (p: Vector3, n2: Vector3, out: Color) => { const q = Math.hypot(p.x, p.y) / r; out.copy(c).lerp(c2, Math.abs(n2.z) > 0.5 ? 0.18 + 0.16 * Math.sin(q * 60) + 0.18 * fbm3(p.x / r * 3, p.y / r * 3, 0, 2, 4) : 0.75); };
  return merge([paint(g, tone), paint(boss, (_p, _n, out) => out.set(DARKBRASS))]);
}
/** A long clock hand along +Y from the origin, flat in XY. */
export function handGeo(len: number, w: number, thick: number): BufferGeometry {
  const s = new Shape(); s.moveTo(-w * 0.5, -len * 0.16); s.lineTo(w * 0.5, -len * 0.16); s.lineTo(w * 0.62, 0); s.lineTo(w * 0.5, len * 0.62); s.quadraticCurveTo(w * 1.9, len * 0.7, w * 1.6, len * 0.78); s.quadraticCurveTo(w * 1.2, len * 0.86, w * 0.3, len * 0.88); s.lineTo(0, len); s.lineTo(-w * 0.3, len * 0.88); s.quadraticCurveTo(-w * 1.2, len * 0.86, -w * 1.6, len * 0.78); s.quadraticCurveTo(-w * 1.9, len * 0.7, -w * 0.5, len * 0.62); s.lineTo(-w * 0.62, 0); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: w * 0.06, bevelThickness: thick * 0.15, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -thick / 2); return g;
}
export interface Wheel { at: Vector3 | [number, number, number]; /** Direction of the axle. */ axis?: Vector3 | [number, number, number]; s?: number; /** Turns per day, signed. */ rate: number; phase?: number }
/** Many copies of one wheel, all turning with the hour in the vertex shader. Cheap: one draw call. */
export function wheels(H: Hours, g: BufferGeometry, list: Wheel[], mat = brassMat()): InstancedMesh {
  const im = new InstancedMesh(g, mat, list.length), spin = new Float32Array(list.length * 2), M = new Matrix4(), Q = new Quaternion(), Z = new Vector3(0, 0, 1);
  list.forEach((w, i) => { const p = Array.isArray(w.at) ? new Vector3(...w.at) : w.at, a = w.axis ? (Array.isArray(w.axis) ? new Vector3(...w.axis) : w.axis.clone()).normalize() : Z, s = w.s ?? 1; im.setMatrixAt(i, M.compose(p, Q.setFromUnitVectors(Z, a), new Vector3(s, s, s))); spin.set([w.rate, w.phase ?? 0], i * 2); });
  g.setAttribute('aSpin', new InstancedBufferAttribute(spin, 2)); spinPatch(mat, H); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData.noCollide = true; return im;
}
export function spinPatch(mat: MeshStandardMaterial, H: Hours) {
  mat.onBeforeCompile = (s) => { s.uniforms.uTurn = H.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aSpin; uniform float uTurn;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n float spA = aSpin.y + mod(uTurn * aSpin.x, 24.) * 6.2831853 / 24.; mat2 spM = mat2(cos(spA), sin(spA), -sin(spA), cos(spA)); objectNormal.xy = spM * objectNormal.xy;').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.xy = spM * transformed.xy;'); };
  mat.customProgramCacheKey = () => 'hh-spin'; return mat;
}
/** Fluted column, base at y = 0. */
export function column(r: number, h: number, c: ColorRepresentation = ROSE, sides = 10): BufferGeometry { return merge([paint(at(new CylinderGeometry(r * 0.82, r, h * 0.9, sides), 0, h * 0.47, 0), c), paint(at(new CylinderGeometry(r * 1.35, r * 0.85, h * 0.07, sides), 0, h * 0.955, 0), IVORY), paint(at(new BoxGeometry(r * 2.9, h * 0.03, r * 2.9), 0, h * 0.99, 0), IVORY), paint(at(new BoxGeometry(r * 2.7, h * 0.04, r * 2.7), 0, h * 0.02, 0), IVORY)]); }
/** Steps from a to b, each at most `rise` high. Returns drawn steps; add with solid. */
export function stairs(a: Vector3, b: Vector3, width: number, c: ColorRepresentation = IVORY, rise = 0.32): BufferGeometry {
  const d = b.clone().sub(a), run = Math.hypot(d.x, d.z), n = Math.max(1, Math.ceil(Math.abs(d.y) / rise)), ry = Math.atan2(d.x, d.z), list: BufferGeometry[] = [], tread = run / n, dark = new Color(c).multiplyScalar(0.8);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = a.y + (d.y * (i + 1)) / n, g = new BoxGeometry(width, 0.5, tread * 1.08); list.push(paint(at(g, a.x + d.x * t, y - 0.25, a.z + d.z * t, ry), i % 2 ? c : dark)); } return merge(list);
}
export const group = (...m: (Mesh | Group)[]) => { const g = new Group(); g.add(...m); return g; };
