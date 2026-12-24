/** Pieces the Stacks are pressed from. */
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Mesh, MeshLambertMaterial, Shape, ShapeGeometry, TorusGeometry, Vector3, type ColorRepresentation } from 'three';
import { at, merge, paint, rng, styleUniforms, type Rng } from '../../src/core';
import { beamGeo, drum, lathe, rbox, tube } from './kit';
import { ENAMEL, PAL } from './layout';

/** One cube of crushed household machines, 1 m to a side, base at y = 0: doors and side panels pressed into each other. */
export function crushed(seed: number, fine: boolean): BufferGeometry {
  const r = rng(seed), P: number[] = [], C: number[] = [], c = new Color(), e = new Color(), dark = new Color('#5b4d63'), v = new Vector3(), a = new Vector3(), b = new Vector3();
  const quad = (q: Vector3[], c0: Color, c1 = c0) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(q[i].x, q[i].y, q[i].z); (i < 2 ? c0 : c1).toArray(C, C.length); } };
  const side = (f: (u: number, w: number, n: number) => Vector3, splits: number) => {
    const rects: number[][] = [[0, 0, 1, 1]]; while (rects.length < splits) { let k = 0, m = 0; rects.forEach((q, i) => { const s = (q[2] - q[0]) * (q[3] - q[1]) * (0.7 + 0.6 * r()); if (s > m) { m = s; k = i; } }); const [x0, y0, x1, y1] = rects.splice(k, 1)[0], t = r.range(0.35, 0.65); if (x1 - x0 > (y1 - y0) * r.range(0.7, 1.3)) { const x = x0 + (x1 - x0) * t; rects.push([x0, y0, x, y1], [x, y0, x1, y1]); } else { const y = y0 + (y1 - y0) * t; rects.push([x0, y0, x1, y], [x0, y, x1, y1]); } }
    quad([f(0, 0, -0.07), f(1, 0, -0.07), f(1, 1, -0.07), f(0, 1, -0.07)], dark);
    for (const [x0, y0, x1, y1] of rects) {
      const g = 0.012, n = r.range(-0.035, 0.012), j = () => r.range(-0.012, 0.012), t = () => n + r.range(-0.022, 0.022), top = [f(x0 + g + j(), y0 + g + j(), t()), f(x1 - g + j(), y0 + g + j(), t()), f(x1 - g + j(), y1 - g + j(), t()), f(x0 + g + j(), y1 - g + j(), t())]; const low = [f(x0 + g, y0 + g, -0.08), f(x1 - g, y0 + g, -0.08), f(x1 - g, y1 - g, -0.08), f(x0 + g, y1 - g, -0.08)];
      c.set(r.pick(ENAMEL)).offsetHSL(r.range(-0.015, 0.015), 0, r.range(-0.07, 0.03)); e.copy(c).lerp(dark, r.range(0.15, 0.42)); quad(top, e, c); e.copy(c).lerp(dark, 0.6); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; quad([low[k], low[m], top[m], top[k]], e); }
      if (fine && r() < 0.4 && x1 - x0 > 0.22 && y1 - y0 > 0.2) { const w = (x1 - x0) * 0.62, h = Math.min(0.05, (y1 - y0) * 0.2), cx = (x0 + x1) / 2, cy = y0 + (y1 - y0) * r.range(0.7, 0.82); quad([f(cx - w / 2, cy, n + 0.03), f(cx + w / 2, cy, n + 0.03), f(cx + w / 2, cy + h, n + 0.034), f(cx - w / 2, cy + h, n + 0.034)], dark, e); } // vents and handles
    }
  };
  const n = fine ? 7 : 4;
  side((u, w, d) => v.set(u - 0.5, w, 0.5 + d).clone(), n); side((u, w, d) => v.set(0.5 - u, w, -0.5 - d).clone(), n); side((u, w, d) => v.set(0.5 + d, w, 0.5 - u).clone(), n); side((u, w, d) => v.set(-0.5 - d, w, u - 0.5).clone(), n); side((u, w, d) => v.set(u - 0.5, 1 + d * 0.4, 0.5 - w).clone(), fine ? 4 : 2);
  void a; void b; const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals(); return g;
}
/** A freight box with corrugated sides, 1 m to a side, base at y = 0, white so that instances can tint it. */
export function freight(fine: boolean): BufferGeometry {
  const n = fine ? 9 : 5, P: number[] = [], C: number[] = [], hi = new Color('#ffffff'), lo = new Color('#b7a9bd'), rim = new Color('#d8ccd6'); const q = (p: number[][], c0: Color, c1: Color) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...p[i]); (i < 2 ? c0 : c1).toArray(C, C.length); } };
  const wall = (f: (u: number, y: number, d: number) => number[], k: number, dep: number) => { for (let i = 0; i < k; i++) { const u = i / k, w = 1 / k, A = [u, u + w * 0.35, u + w * 0.5, u + w * 0.85, u + w], D = [0, 0, -dep, -dep, 0]; for (let j = 0; j < 4; j++) q([f(A[j], 0.06, D[j]), f(A[j + 1], 0.06, D[j + 1]), f(A[j + 1], 0.94, D[j + 1]), f(A[j], 0.94, D[j])], j === 2 ? lo : rim, j === 2 ? rim : hi); } };
  wall((u, y, d) => [u - 0.5, y, 0.49 + d], n, 0.03); wall((u, y, d) => [0.5 - u, y, -0.49 - d], n, 0.03); wall((u, y, d) => [0.49 + d, y, 0.5 - u], 2, 0.012); wall((u, y, d) => [-0.49 - d, y, u - 0.5], 2, 0.012);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals();
  const B = (w: number, h: number, d: number, x: number, y: number, z: number) => beamGeo([x, y, z - d / 2], [x, y, z + d / 2], w, '#cbbccb', h); const L = [g, B(0.98, 0.02, 0.97, 0, 0.965, 0)]; for (const z of [-0.485, 0.485]) { for (const y of [0.03, 0.97]) L.push(B(1, 0.06, 0.03, 0, y, z)); for (const x of [-0.493, 0.493]) L.push(B(0.016, 1, 0.034, x, 0.5, z)); } return merge(L);
}
/** Round washing-machine door, 1 m across, facing +Z. */
export const porthole = () => merge([paint(new TorusGeometry(0.42, 0.075, 5, 14), PAL.white), at(paint(new CylinderGeometry(0.38, 0.38, 0.04, 14), '#33466a'), 0, 0, 0, 0, 1, Math.PI / 2), at(paint(rbox(0.1, 0.22, 0.12, 0.02), PAL.steel), 0.44, 0, 0.05)]);
/** Oven front, 1.2 x 1.3 m, facing +Z, origin at the middle of its base. */
export const ovenFront = (r: Rng, col: ColorRepresentation, lit: boolean) => { const L = [at(rbox(1.18, 1.28, 0.3, 0.05, col), 0, 0.65, -0.1), at(rbox(0.94, 0.7, 0.1, 0.05, PAL.dark), 0, 0.5, 0.07), at(rbox(0.76, 0.5, 0.06, 0.04, lit ? '#ff9a4a' : '#2f3654'), 0, 0.48, 0.115), beamGeo([-0.42, 0.93, 0.17], [0.42, 0.93, 0.17], 0.06, PAL.white)]; for (let i = 0; i < 4; i++) L.push(at(drum(0.055, 0.06, i === 2 ? PAL.brick : PAL.cream, 8), -0.36 + i * 0.24, 1.12, 0.08, 0, 1, Math.PI / 2)); void r; return L; };
/** A kettle about 1 m tall and as wide, spout to +X. The shape this town loves best. */
export function kettle(col: ColorRepresentation, trim: ColorRepresentation = PAL.dark, sides = 12): BufferGeometry[] {
  return [lathe([[0.36, 0], [0.44, 0.03], [0.46, 0.16], [0.42, 0.36], [0.32, 0.52], [0.2, 0.6], [0.19, 0.63]], sides, col), lathe([[0.22, 0.62], [0.2, 0.66], [0.1, 0.71], [0.03, 0.73], [0.05, 0.77], [0.05, 0.8], [0.0, 0.83]], sides, trim), tube([[0.36, 0.2, 0], [0.52, 0.28, 0], [0.6, 0.46, 0], [0.72, 0.54, 0]], 0.055, col, 7, 8), tube([[-0.3, 0.5, 0], [-0.32, 0.85, 0], [0, 1, 0], [0.3, 0.85, 0], [0.28, 0.5, 0]], 0.032, trim, 6, 14)];
}
export const cup = (col: ColorRepresentation = PAL.white) => merge([lathe([[0.001, 0.0], [0.07, 0.0], [0.16, 0.012], [0.165, 0.02], [0.05, 0.015]], 12, col), lathe([[0.03, 0.02], [0.045, 0.03], [0.07, 0.07], [0.08, 0.12], [0.074, 0.12], [0.06, 0.06], [0.001, 0.04]], 12, col), at(paint(new CylinderGeometry(0.069, 0.069, 0.004, 12), '#a9603a'), 0, 0.1, 0), at(paint(new TorusGeometry(0.03, 0.009, 5, 8), col), 0.09, 0.075, 0)]);
export function chair(col: ColorRepresentation): BufferGeometry[] { const L = [at(rbox(0.5, 0.06, 0.48, 0.025, col), 0, 0.46, 0), at(rbox(0.48, 0.12, 0.05, 0.03, col), 0, 0.98, -0.25, 0, 1, -0.12), at(rbox(0.46, 0.1, 0.04, 0.03, col), 0, 0.76, -0.225, 0, 1, -0.12)]; for (const x of [-0.21, 0.21]) { L.push(beamGeo([x * 1.1, 0, 0.22], [x, 0.46, 0.19], 0.045, col), beamGeo([x * 1.1, 0, -0.26], [x, 0.46, -0.2], 0.045, col), beamGeo([x, 0.46, -0.2], [x, 1.02, -0.27], 0.045, col)); } return L; }

/** Cloth that hangs from y = 0 and stirs in the wind. Tinted per instance. */
export function clothMaterial(): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }); m.onBeforeCompile = (s) => { s.uniforms.ltTime = styleUniforms.ltTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float ltTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 o = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float k = -position.y, w = ltTime * 1.5 + o.x * .3 + o.z * .4; transformed.z += k * (.13 * sin(w) + .1 * sin(w * 2.3 + position.x * 4.) + .1); transformed.x += k * .05 * sin(w * .7); }`); }; m.customProgramCacheKey = () => 'stacks-cloth'; return m;
}
const flat = (pts: [number, number][], hem?: number): BufferGeometry => { const s = new Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return paint(new ShapeGeometry(s), (p, _n, c) => { c.setScalar(hem !== undefined && p.y < hem ? 0.7 : 1); }); };
export const clothes = (): BufferGeometry[] => [
  flat([[-0.35, 0], [-0.75, -0.18], [-0.85, -0.5], [-0.66, -0.56], [-0.5, -0.36], [-0.46, -1.1], [0, -1.14], [0.46, -1.1], [0.5, -0.36], [0.66, -0.56], [0.85, -0.5], [0.75, -0.18], [0.35, 0], [0.12, -0.1], [-0.12, -0.1]]),
  flat([[-0.4, 0], [-0.46, -0.6], [-0.5, -1.35], [-0.12, -1.38], [0, -0.5], [0.12, -1.38], [0.5, -1.35], [0.46, -0.6], [0.4, 0]]),
  flat([[-1, 0], [-1.02, -0.8], [-0.98, -1.55], [-0.3, -1.6], [0.4, -1.56], [1, -1.6], [1.02, -0.7], [1, 0]]),
];
/** One sock, 1 m from top to heel, for a foot of the size the whole town has in mind. */
export function sock(): BufferGeometry {
  const s = new Shape(); s.moveTo(-0.19, 0); s.lineTo(-0.16, -0.6); s.quadraticCurveTo(-0.2, -0.98, 0.04, -1); s.quadraticCurveTo(0.3, -1.04, 0.62, -1.0); s.quadraticCurveTo(0.8, -0.92, 0.7, -0.76); s.quadraticCurveTo(0.5, -0.68, 0.24, -0.66); s.quadraticCurveTo(0.17, -0.6, 0.19, 0); s.closePath();
  const g = new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -0.06); g.deleteAttribute('uv'); const A = new Color(PAL.cream), B = new Color(PAL.rose), D = new Color(PAL.teal);
  // Cut across so that the stripes are real and the wave has something to bend.
  const pos = g.getAttribute('position') as BufferAttribute; const col = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i += 3) { const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3; for (let k = 0; k < 3; k++) (y > -0.09 ? D : A).toArray(col, (i + k) * 3); } g.setAttribute('color', new BufferAttribute(col, 3)); void B; return g;
}
export const sockMaterial = () => { const m = new MeshLambertMaterial({ side: DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.ltTime = styleUniforms.ltTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float ltTime; varying vec3 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = position; transformed.z += -position.y * (.05 * sin(ltTime * .9) + .03 * sin(ltTime * 1.7 + position.y * 3.)); transformed.x += -position.y * .02 * sin(ltTime * .6);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 cr = vec3(.88,.75,.56), ro = vec3(.76,.34,.28), te = vec3(.05,.22,.25); float st = smoothstep(.45, .5, abs(fract(vK.y * 7.5) - .5) * 2.); vec3 c = mix(cr, ro, step(.5, fract(vK.y * 5.))); if (vK.y > -.1) c = te; if (vK.x > .54 || (vK.y < -.86 && vK.x < .1)) c = te;
      float rib = .9 + .1 * sin(vK.x * 210.); vec2 patchP = vK.xy - vec2(.02, -.5); if (abs(patchP.x) < .1 && abs(patchP.y) < .09) c = vec3(.27,.58,.44) * (.9 + .1 * step(.5, fract(patchP.x * 40.))); diffuseColor.rgb = c * rib; }`); }; m.customProgramCacheKey = () => 'stacks-sock'; return m; };
export type M1 = Mesh;
