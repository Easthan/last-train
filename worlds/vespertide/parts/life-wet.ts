/** wet() with extra uniforms, declarations and varyings, for creatures that are shaped in the shader. */
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, type ColorRepresentation, type Material, type Mesh } from 'three';
import { mergeGeometries } from '../../../src/core';
import { wet, type WetOpts } from '../sea';
type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };
type Patched = Material & { _ltFn?: (s: Shader, r: unknown) => void };
export interface LifeOpts extends WetOpts { key: string; uniforms?: Record<string, { value: unknown }>; /** goes after the sea's own functions, vertex shader */ vDecl?: string; fDecl?: string; fReplace?: [string, string][] }
export function wetLife<M extends Material>(m: M, o: LifeOpts): M {
  wet(m, o); const p = m as Patched, base = p._ltFn!, key = m.customProgramCacheKey();
  m.onBeforeCompile = ((s: Shader, r: unknown) => {
    Object.assign(s.uniforms, o.uniforms); base.call(m, s, r); const mark = 'varying float vVtDry; varying vec3 vtP;';
    s.vertexShader = s.vertexShader.replace(mark, `${mark}\n${o.vDecl ?? ''}`); s.fragmentShader = s.fragmentShader.replace(mark, `${mark}\n${o.fDecl ?? ''}`);
    for (const [a, b] of o.fReplace ?? []) s.fragmentShader = s.fragmentShader.replace(a, b);
  }) as never;
  m.customProgramCacheKey = () => `life|${o.key}|${key}`; return m;
}
/** Push a point out of every sphere of air, squeezing what was inside into a thin living layer on the skin. */
export const OUT_GLSL = /* glsl */ `
vec3 lfOut(vec3 p, float gap, float soft){ for (int i = 0; i < 8; i++) { vec4 D = vtDome[i]; if (D.w < 0.3) continue; vec3 v = p - D.xyz; if (D.w > 200.0) v.y += 60.0; float l = max(length(v), 0.05), R = D.w + gap + soft; if (l < R) p = D.xyz + v / l * (R - soft + soft * exp((l - R) / soft)); } return p; }
`;
/** Collects triangles with a colour and up to four numbers of our own per vertex. */
export class Sculpt {
  pos: number[] = []; col: number[] = []; ex: number[] = []; idx: number[] = []; private c = new Color();
  v(x: number, y: number, z: number, color: ColorRepresentation | Color, e: number[], k = 1) { this.c.set(color as ColorRepresentation); this.pos.push(x, y, z); this.col.push(this.c.r * k, this.c.g * k, this.c.b * k); this.ex.push(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0, e[3] ?? 0); return this.pos.length / 3 - 1; }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  /** A sheet of (nu+1) × (nv+1) points. */
  grid(nu: number, nv: number, f: (u: number, v: number) => [number, number, number, ColorRepresentation | Color, number[], number?], flip = false) {
    const o = this.pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const r = f(i / nu, j / nv); this.v(r[0], r[1], r[2], r[3], r[4], r[5] ?? 1); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; if (flip) this.idx.push(a, b, c, b, d, c); else this.idx.push(a, c, b, b, c, d); }
  }
  geometry(name = 'aL') { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3)); g.setAttribute(name, new BufferAttribute(new Float32Array(this.ex), 4)); g.setIndex(this.idx); g.computeVertexNormals(); return g; }
}
export const mergeAll = (l: BufferGeometry[]) => { const g = mergeGeometries(l.map((x) => (x.index ? x.toNonIndexed() : x)))!; l.forEach((x) => x.dispose()); return g; };
export const identity = (im: InstancedMesh) => { const M = new Matrix4(); for (let i = 0; i < im.count; i++) im.setMatrixAt(i, M); im.frustumCulled = false; return im; };
export const triCount = (m: Mesh) => ((m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3) * ((m as InstancedMesh).isInstancedMesh ? (m as InstancedMesh).count : 1);
