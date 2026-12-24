/** A small modeller for liquid shapes: sheets and tubes with shared, smooth vertices, built a few milliseconds at a time. */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
export type Col = (p: Vector3, n: Vector3, o: Color, u: number, v: number) => void;
export const D2R = Math.PI / 180;
export const range = (n: number, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Same, without the last value: for closed loops. */
export const ring = (n: number) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);
const A = new Vector3(), B = new Vector3(), C = new Vector3(), O = new Vector3(), K = new Color();
export class Model {
  private P: number[] = []; private N: number[] = []; private C: number[] = []; private I: number[] = []; private t = performance.now();
  constructor(private breathe: () => Promise<void> | void) {}
  get triangles() { return this.I.length / 3; }
  private async rest() { if (performance.now() - this.t > 4) { await this.breathe(); this.t = performance.now(); } }
  /** A sheet over two lists of parameters. Front side is du x dv unless flipped. */
  async grid(us: number[], vs: number[], f: (u: number, v: number, o: Vector3) => void, col: Col, o: { wrapU?: boolean; wrapV?: boolean; flip?: boolean; /** Hard edges: rock, planks. Colours then get the u, v of the patch, so every plank can have its own. */ facet?: boolean; skip?: (p: Vector3, u: number, v: number) => boolean } = {}) {
    const nu = us.length, nv = vs.length, P = new Float32Array(nu * nv * 3), N = new Float32Array(nu * nv * 3), b = this.P.length / 3, at0 = this.I.length, H: number[] = [], eu = o.wrapU ? nu : nu - 1, ev = o.wrapV ? nv : nv - 1;
    for (let i = 0; i < nu; i++) { for (let j = 0; j < nv; j++) { f(us[i], vs[j], O); O.toArray(P, (i * nv + j) * 3); } if (i % 6 === 5) await this.rest(); }
    const tri = (a: number, c: number, d: number, keep: boolean, home: number) => { A.fromArray(P, a * 3); B.fromArray(P, c * 3).sub(A); C.fromArray(P, d * 3).sub(A); B.cross(C); if (B.lengthSq() < 1e-12) return; for (const k of [a, c, d]) { N[k * 3] += B.x; N[k * 3 + 1] += B.y; N[k * 3 + 2] += B.z; } if (keep) { this.I.push(a + b, c + b, d + b); H.push(home); } };
    for (let i = 0; i < eu; i++) { for (let j = 0; j < ev; j++) {
      const i1 = (i + 1) % nu, j1 = (j + 1) % nv, a = i * nv + j, c = i1 * nv + j, d = i1 * nv + j1, e = i * nv + j1; let keep = true;
      if (o.skip) { O.fromArray(P, a * 3).add(A.fromArray(P, d * 3)).multiplyScalar(0.5); keep = !o.skip(O, us[i], vs[j]); }
      if (o.flip) { tri(a, d, c, keep, a); tri(a, e, d, keep, a); } else { tri(a, c, d, keep, a); tri(a, d, e, keep, a); } } if (i % 8 === 7) await this.rest(); }
    if (o.facet) { const I = this.I.splice(at0), D = new Vector3(), E = new Vector3(); for (let q = 0; q < I.length; q += 3) { const t = [I[q] - b, I[q + 1] - b, I[q + 2] - b], w = this.P.length / 3; A.fromArray(P, t[0] * 3); D.fromArray(P, t[1] * 3).sub(A); E.fromArray(P, t[2] * 3).sub(A); D.cross(E).normalize(); for (const k of t) { O.fromArray(P, k * 3); A.copy(D); K.setRGB(0, 0, 0); col(O, A, K, us[Math.floor(H[q / 3] / nv)], vs[H[q / 3] % nv]); this.P.push(O.x, O.y, O.z); this.N.push(D.x, D.y, D.z); this.C.push(K.r, K.g, K.b); } this.I.push(w, w + 1, w + 2); if (q % 300 === 0) await this.rest(); } return; }
    for (let i = 0; i < nu; i++) { for (let j = 0; j < nv; j++) { const k = (i * nv + j) * 3; O.fromArray(P, k); A.fromArray(N, k).normalize(); K.setRGB(0, 0, 0); col(O, A, K, us[i], vs[j]); this.P.push(O.x, O.y, O.z); this.N.push(A.x, A.y, A.z); this.C.push(K.r, K.g, K.b); } if (i % 8 === 7) await this.rest(); }
  }
  /** A tube along points; radius by t (0..1) and angle; `wide` stretches it along `side`. */
  async tube(pts: Vector3[], rad: (t: number, a: number) => number, seg: number, col: Col, o: { side?: Vector3; wide?: (t: number) => number } = {}) {
    const n = pts.length, T: Vector3[] = [], S: Vector3[] = [], Q: Vector3[] = [];
    for (let i = 0; i < n; i++) { T.push(pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize()); const s = i ? S[i - 1].clone() : (o.side?.clone() ?? new Vector3(Math.abs(T[0].y) > 0.8 ? 1 : 0, Math.abs(T[0].y) > 0.8 ? 0 : 1, 0)); s.addScaledVector(T[i], -s.dot(T[i])).normalize(); S.push(s); Q.push(T[i].clone().cross(s)); }
    await this.grid(range(n - 1, 0, n - 1), ring(seg), (u, a, p) => { const t = u / (n - 1), r = rad(t, a), w = o.wide ? o.wide(t) : 1; p.copy(pts[u]).addScaledVector(S[u], Math.cos(a) * r * w).addScaledVector(Q[u], Math.sin(a) * r); }, (p, m, k, u, v) => col(p, m, k, u / (n - 1), v), { wrapV: true, flip: true });
  }
  /** A timber from a to b: chamfered, w wide and h high, a little bowed if asked. */
  async bar(a: Vector3, b: Vector3, w: number, h: number, col: Col, bow = 0, up = new Vector3(0, 1, 0)) {
    const T = b.clone().sub(a).normalize(), S = T.clone().cross(up); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize(); const Q = S.clone().cross(T), c = Math.min(w, h) * 0.16, x = w / 2, y = h / 2, R = [[x, y - c], [x - c, y], [c - x, y], [-x, y - c], [-x, c - y], [c - x, -y], [x - c, -y], [x, c - y]], us = bow ? [0, 0.01, 0.33, 0.67, 0.99, 1] : [0, 0.01, 0.99, 1];
    await this.grid(us, [0, 1, 2, 3, 4, 5, 6, 7], (u, j, o) => { const e = u === 0 || u === 1 ? 0 : 1; o.copy(a).lerp(b, u < 0.02 ? 0 : u > 0.98 ? 1 : u).addScaledVector(S, R[j][0] * e).addScaledVector(Q, R[j][1] * e - bow * 4 * u * (1 - u)); }, col, { wrapV: true, facet: true });
  }
  /** Add a painted geometry, moved by a matrix. */
  add(g: BufferGeometry, m?: Matrix4) {
    if (m) g.applyMatrix4(m); if (!g.getAttribute('normal')) g.computeVertexNormals(); const b = this.P.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color');
    for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); if (c) this.C.push(c.getX(i), c.getY(i), c.getZ(i)); else this.C.push(1, 1, 1); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(g.index.getX(i) + b); else for (let i = 0; i < p.count; i++) this.I.push(i + b); g.dispose(); return this;
  }
  build(): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 3)); g.setIndex(new BufferAttribute(new Uint32Array(this.I), 1)); g.computeBoundingSphere(); this.P = []; this.N = []; this.C = []; this.I = []; return g;
  }
}
