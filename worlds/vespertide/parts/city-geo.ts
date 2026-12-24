/** A small mason's kit: everything in the lower city is laid straight into one buffer per chunk, so a street costs one draw call. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3, BoxGeometry, Euler, type ColorRepresentation, type Material } from 'three';
import { noise3, type WorldContext } from '../../../src/core';
import { wet } from '../sea';

export type P3 = [number, number, number];
const _v = new Vector3(), _n = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _q = new Quaternion(), _e = new Euler(), _s = new Vector3(), _m = new Matrix4();
export class Geo {
  P: number[] = []; N: number[] = []; C: number[] = []; I: number[] = [];
  M = new Matrix4(); private st: Matrix4[] = []; c = new Color('#cbbd9e'); mottle = 0.2; /** How much masonry the shader draws here: 1 walls, 0 carved or cast things. */ pat = 1;
  constructor(public n = 8) {}
  col(c: ColorRepresentation, k = 1) { this.c.set(c); if (k !== 1) this.c.multiplyScalar(k); return this; }
  /** Enter a local frame. Leave it with end(). */
  at(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1) { this.st.push(this.M.clone()); this.M.multiply(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s, s, s))); return this; }
  end() { this.M = this.st.pop()!; return this; }
  get tris() { return this.I.length / 3; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, k = 1) {
    _v.set(x, y, z).applyMatrix4(this.M); _n.set(nx, ny, nz).transformDirection(this.M); const w = this.mottle ? 1 + this.mottle * noise3(_v.x * 0.17, _v.y * 0.21, _v.z * 0.17, 3) : 1;
    this.P.push(_v.x, _v.y, _v.z); this.N.push(_n.x, _n.y, _n.z); this.C.push(this.c.r * w * k, this.c.g * w * k, this.c.b * w * k, this.pat); return this.P.length / 3 - 1;
  }
  /** Four corners in order round the edge; `out` is any vector on the visible side. ka/kb shade the first and last pair. */
  quad(a: P3, b: P3, c: P3, d: P3, ox: number, oy: number, oz: number, ka = 1, kb = 1) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _c.crossVectors(_a, _b); if (_c.lengthSq() < 1e-10) { _a.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); _b.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); _c.crossVectors(_a, _b); if (_c.lengthSq() < 1e-12) return; } _c.normalize();
    const f = _c.x * ox + _c.y * oy + _c.z * oz < 0; if (f) _c.negate(); const x = _c.x, y = _c.y, z = _c.z, i = this.v(a[0], a[1], a[2], x, y, z, ka); this.v(b[0], b[1], b[2], x, y, z, ka); this.v(c[0], c[1], c[2], x, y, z, kb); this.v(d[0], d[1], d[2], x, y, z, kb);
    if (f) this.I.push(i, i + 2, i + 1, i, i + 3, i + 2); else this.I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Rectangles stacked and joined: [half x, half z, y]. Boxes, tapers, cornices, ogee roofs. */
  loft(cx: number, cz: number, r: [number, number, number][], o: { cap?: boolean; base?: boolean; dark?: number; cols?: ColorRepresentation[] } = {}) {
    const sgn: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]], keep = o.cols && this.c.clone();
    for (let k = 0; k < r.length - 1; k++) { const [a, b, y] = r[k], [A, B, Y] = r[k + 1]; if (o.cols) this.c.set(o.cols[Math.min(k, o.cols.length - 1)]); const d0 = k === 0 && o.dark ? o.dark : 1; for (let s = 0; s < 4; s++) { const [p, q] = sgn[s], [P, Q] = sgn[(s + 1) % 4], ox = (p + P) / 2, oz = (q + Q) / 2, up = (s % 2 ? a - A : b - B) ; this.quad([cx + p * a, y, cz + q * b], [cx + P * a, y, cz + Q * b], [cx + P * A, Y, cz + Q * B], [cx + p * A, Y, cz + q * B], ox * Math.abs(Y - y), up, oz * Math.abs(Y - y), d0, 1); } }
    if (o.cap !== false) { const [a, b, y] = r[r.length - 1]; if (a > 0.01) this.quad([cx - a, y, cz - b], [cx + a, y, cz - b], [cx + a, y, cz + b], [cx - a, y, cz + b], 0, 1, 0); } if (o.base) { const [a, b, y] = r[0]; this.quad([cx - a, y, cz - b], [cx + a, y, cz - b], [cx + a, y, cz + b], [cx - a, y, cz + b], 0, -1, 0); }
    if (keep) this.c.copy(keep); return this;
  }
  /** A worn block: bottom at y, slightly tapered with a chamfered top. */
  box(cx: number, y: number, cz: number, w: number, h: number, d: number, taper = 0.97, bev = 0, base = false) { const b = bev || Math.min(w, h, d) * 0.12; return this.loft(cx, cz, [[w / 2, d / 2, y], [(w / 2) * taper, (d / 2) * taper, y + h - b], [(w / 2) * taper - b, (d / 2) * taper - b, y + h]], { base }); }
  /** A moulding right round a block. */
  course(cx: number, y: number, cz: number, hw: number, hd: number, h = 0.4, out = 0.3) { return this.loft(cx, cz, [[hw, hd, y], [hw + out, hd + out, y + h * 0.45], [hw + out, hd + out, y + h * 0.8], [hw + out * 0.4, hd + out * 0.4, y + h]]); }
  /** Turned on a wheel: [radius, y]. rib pushes every other segment; alt colours it. */
  lathe(cx: number, cz: number, p: [number, number][], seg = 12, o: { a0?: number; a1?: number; rib?: number; alt?: ColorRepresentation; cols?: ColorRepresentation[]; inside?: boolean; dark?: number } = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, nb = p.length - 1, nx: number[] = [], ny: number[] = [], k = o.inside ? -1 : 1, base = this.c.clone(), alt = o.alt ? new Color(o.alt) : null, tmp = new Color();
    for (let i = 0; i < nb; i++) { const dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dy) || 1; nx.push(dy / l); ny.push(-dx / l); }
    for (let i = 0; i < nb; i++) {
      const s = i > 0 && nx[i] * nx[i - 1] + ny[i] * ny[i - 1] > 0.6, e = i < nb - 1 && nx[i] * nx[i + 1] + ny[i] * ny[i + 1] > 0.6; let ax = nx[i], ay = ny[i], bx = ax, by = ay; if (s) { ax += nx[i - 1]; ay += ny[i - 1]; const l = Math.hypot(ax, ay); ax /= l; ay /= l; } if (e) { bx += nx[i + 1]; by += ny[i + 1]; const l = Math.hypot(bx, by); bx /= l; by /= l; }
      tmp.copy(o.cols ? new Color(o.cols[Math.min(i, o.cols.length - 1)]) : base); const dk = i === 0 && o.dark ? o.dark : 1;
      if (!alt && !o.rib) { this.c.copy(tmp); const st = this.P.length / 3; for (let j = 0; j <= seg; j++) { const t = a0 + ((a1 - a0) * j) / seg, C = Math.cos(t), S = Math.sin(t); this.v(cx + p[i][0] * C, p[i][1], cz + p[i][0] * S, k * ax * C, k * ay, k * ax * S, dk); this.v(cx + p[i + 1][0] * C, p[i + 1][1], cz + p[i + 1][0] * S, k * bx * C, k * by, k * bx * S); if (j < seg) { const q = st + j * 2; if (k > 0) this.I.push(q, q + 1, q + 3, q, q + 3, q + 2); else this.I.push(q, q + 3, q + 1, q, q + 2, q + 3); } } }
      else for (let j = 0; j < seg; j++) { this.c.copy(j % 2 && alt ? alt : tmp); const st = this.P.length / 3; for (let u = 0; u < 2; u++) { const R = 1 + (o.rib ?? 0) * ((j + u) % 2); const t = a0 + ((a1 - a0) * (j + u)) / seg, C = Math.cos(t), S = Math.sin(t); this.v(cx + p[i][0] * C * R, p[i][1], cz + p[i][0] * S * R, k * ax * C, k * ay, k * ax * S, dk); this.v(cx + p[i + 1][0] * C * R, p[i + 1][1], cz + p[i + 1][0] * S * R, k * bx * C, k * by, k * bx * S); } if (k > 0) this.I.push(st, st + 1, st + 3, st, st + 3, st + 2); else this.I.push(st, st + 3, st + 1, st, st + 2, st + 3); }
    } this.c.copy(base); return this;
  }
  /** A round bar along points. */
  tube(pts: P3[], r: number, seg = 4) {
    const N = pts.length, s0 = this.P.length / 3, d = new Vector3(), u = new Vector3(), w = new Vector3();
    for (let i = 0; i < N; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)]; d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); u.set(0, 1, 0); if (Math.abs(d.y) > 0.9) u.set(1, 0, 0); w.crossVectors(d, u).normalize(); u.crossVectors(w, d); for (let j = 0; j <= seg; j++) { const t = (j / seg) * Math.PI * 2, C = Math.cos(t), S = Math.sin(t), nx = w.x * C + u.x * S, ny = w.y * C + u.y * S, nz = w.z * C + u.z * S; this.v(pts[i][0] + nx * r, pts[i][1] + ny * r, pts[i][2] + nz * r, nx, ny, nz); } }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) { const a = s0 + i * (seg + 1) + j, b = a + seg + 1; this.I.push(a, a + 1, b + 1, a, b + 1, b); } return this;
  }
  /** Wall with an arched opening. Local: x along, y up, faces +z; the opening goes back `depth`. top may be a curve. */
  arch(w: number, h: number | ((x: number) => number), ow: number, spring: number, rise: number, depth = 0.8, o: { band?: number; proud?: number; bandCol?: ColorRepresentation; y0?: number; kind?: 0 | 1; back?: boolean } = {}) {
    const top = typeof h === 'number' ? () => h : h, n = this.n, c = curve(ow / 2, spring, rise, n, o.kind), y0 = o.y0 ?? 0, W = w / 2, O = ow / 2;
    for (const s of [-1, 1]) { const K = typeof h === 'number' ? 1 : 3; for (let i = 0; i < K; i++) { const a = s * lerp(W, O, i / K), b = s * lerp(W, O, (i + 1) / K); this.quad([a, y0, 0], [b, y0, 0], [b, top(b), 0], [a, top(a), 0], 0, 0, 1, 0.8, 1); } this.quad([s * O, y0, 0], [s * O, y0, -depth], [s * O, spring, -depth], [s * O, spring, 0], -s, 0, 0, 0.75, 0.9); }
    for (let i = 0; i < c.length - 1; i++) { const [a, b] = c[i], [d, e] = c[i + 1]; this.quad([a, b, 0], [d, e, 0], [d, top(d), 0], [a, top(a), 0], 0, 0, 1); this.quad([a, b, 0], [d, e, 0], [d, e, -depth], [a, b, -depth], -(a + d) / 2, -1, 0, 0.85, 0.6); }
    if (o.back) { for (const s of [-1, 1]) this.quad([s * W, y0, -depth], [s * O, y0, -depth], [s * O, top(s * O), -depth], [s * W, top(s * W), -depth], 0, 0, -1, 0.8, 1); for (let i = 0; i < c.length - 1; i++) { const [a, b] = c[i], [d, e] = c[i + 1]; this.quad([a, b, -depth], [d, e, -depth], [d, top(d), -depth], [a, top(a), -depth], 0, 0, -1); } }
    const bw = o.band ?? 0.28; if (bw > 0) { const keep = this.c.clone(); if (o.bandCol) this.c.set(o.bandCol); this.band([[-O, y0], ...c, [O, y0]], bw, o.proud ?? 0.14); this.c.copy(keep); } return this;
  }
  /** A raised strip along a 2D outline (its outer side is to the left of travel, as for curve()). */
  band(pts: [number, number][], w: number, z: number, z0 = 0, lip = this.n > 6) {
    const N = pts.length, out: [number, number][] = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - (dy / l) * w, p[1] + (dx / l) * w]; });
    for (let i = 0; i < N - 1; i++) { const a = pts[i], b = pts[i + 1], c = out[i + 1], d = out[i]; this.quad([a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z], [d[0], d[1], z], 0, 0, 1, 1.06, 1.06); const nx = d[0] - a[0], ny = d[1] - a[1]; this.quad([d[0], d[1], z], [c[0], c[1], z], [c[0], c[1], z0], [d[0], d[1], z0], nx, ny, 0); if (lip) this.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z0], [a[0], a[1], z0], -nx, -ny, 0, 0.8, 0.8); }
  }
  /** A flat arched pane facing +z, brighter towards the sill. */
  pane(w: number, spring: number, rise: number, z = 0, k0 = 1.3, k1 = 0.7, y0 = 0, seg = w > 1.75 && this.n > 6 ? 6 : 4) { const keep = this.pat, glass = keep === 1 || keep === 2; void glass; this.pat = 0.5; const c: [number, number][] = [[-w / 2, y0], ...curve(w / 2, spring, rise, seg), [w / 2, y0]], m = this.v(0, lerp(y0, spring, 0.45), z, 0, 0, 1, k0), s = this.P.length / 3; for (const [x, y] of c) { this.pat = 0.5 + x / w; this.v(x, y, z, 0, 0, 1, lerp(k0, k1, (y - y0) / (spring + rise - y0))); } this.pat = keep; for (let i = 0; i < c.length; i++) this.I.push(m, s + ((i + 1) % c.length), s + i); return this; }
  geometry() { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.C), 4)); g.setIndex(this.P.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.I), 1) : new BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); this.P = []; this.N = []; this.C = []; this.I = []; return g; }
  mesh(m: Material, shadow = false) { const o = new Mesh(this.geometry(), m); o.castShadow = shadow; o.receiveShadow = true; o.userData.noCollide = true; o.matrixAutoUpdate = false; o.name = 'city'; return o; }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** The people's own arch: round in the shoulder, drawn up to a point like the lip of a bell seen upside down. kind 1 is plain round. */
export function curve(r: number, spring: number, rise: number, n: number, kind: 0 | 1 = 0): [number, number][] { const o: [number, number][] = [], N = n % 2 ? n + 1 : n; for (let i = 0; i <= N; i++) { const x = -Math.cos((i / N) * Math.PI), a = Math.abs(x), s = Math.sqrt(Math.max(0, 1 - a * a)); o.push([x * r, spring + rise * (kind ? s : 0.66 * s + 0.34 * Math.pow(1 - a, 2.1))]); } return o; }

/** Masonry drawn by the shader: courses and joints on walls, scales on roofs, slabs on floors, all in world metres, fading with distance. */
export const masonry = (ctx: WorldContext) => ctx.stream.share(wet(new MeshLambertMaterial({ vertexColors: true, shadowSide: FrontSide }), { fragment: `
  vec3 wn0 = normalize(transpose(mat3(viewMatrix)) * normal); float dd = distance(vtP, cameraPosition), ay = abs(wn0.y); vec2 q; float tone = 1.0;
  float along = abs(wn0.x) > abs(wn0.z) * 1.35 ? vtP.z : vtP.x;
  if (wn0.y < 0.3) { float ro = floor(vtP.y / 0.58), of = fract(sin(ro * 12.99) * 437.58); q = vec2(along / 1.35 + of, vtP.y / 0.58); vec2 f = fract(q); float h = fract(sin(dot(floor(q), vec2(127.1, 311.7))) * 4375.85); vec2 aa = fwidth(q) + 0.001; float j = smoothstep(0.0, 0.03 + aa.x, f.x) * smoothstep(0.0, 0.07 + aa.y, f.y); tone = (0.84 + 0.26 * h) * mix(0.62, 1.0, j); tone *= 0.9 + 0.16 * sin(along * 1.7 + sin(vtP.y * 0.6) * 1.2) * sin(along * 0.63); }
  else if (wn0.y > 0.965) { q = vtP.xz / 1.5; float ro = floor(q.y); q.x += fract(sin(ro * 7.7) * 91.3); vec2 f = fract(q); float h = fract(sin(dot(floor(q), vec2(127.1, 311.7))) * 4375.85); vec2 aa = fwidth(q) + 0.001; tone = (0.88 + 0.2 * h) * mix(0.68, 1.0, smoothstep(0.0, 0.03 + aa.x, f.x) * smoothstep(0.0, 0.03 + aa.y, f.y)); }
  else { float ro = floor(vtP.y / 0.42); q = vec2(along / 0.55 + mod(ro, 2.0) * 0.5, vtP.y / 0.42); vec2 f = fract(q); float h = fract(sin(dot(floor(q), vec2(127.1, 311.7))) * 4375.85); float sc = length(vec2(f.x - 0.5, (f.y - 1.0) * 0.8)); tone = (0.8 + 0.3 * h) * (1.12 - 0.5 * smoothstep(0.42, 0.62, sc)); }
  gl_FragColor.rgb *= mix(1.0, tone, vColor.a * (1.0 - smoothstep(30.0, 120.0, dd)));` }));
/** Fire behind leaded glass: amber where it is dry, ink where it is drowned. Colour alpha runs 0..1 across a pane, and is 2 for bare flame. */
export const lights = (ctx: WorldContext) => ctx.stream.share(wet(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), { light: true, dryOnly: true, fragment: `
  if (vColor.a < 1.5) { float a = abs(vColor.a - 0.5), y = abs(fract(vtP.y / 0.82) - 0.5) * 0.82; float w = fwidth(vColor.a), bar = max(1.0 - smoothstep(0.03, 0.03 + w * 1.5, a), smoothstep(0.375, 0.39 + fwidth(vtP.y), y)); gl_FragColor.rgb *= 1.0 - 0.8 * bar * (1.0 - smoothstep(20.0, 70.0, distance(vtP, cameraPosition))); }
  gl_FragColor.rgb *= mix(vec3(0.12, 0.42, 0.75), vec3(1.0), vVtDry);` }));

const unit = new BoxGeometry(1, 1, 1);
/** Simple solid stand-ins. y is the bottom. */
export const solids = (ctx: WorldContext) => ({
  box(cx: number, y: number, cz: number, w: number, h: number, d: number, ry = 0, tag = 'stone') { ctx.physics.addGeometry(unit, new Matrix4().compose(new Vector3(cx, y + h / 2, cz), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ry), new Vector3(w, h, d)), { tag }); },
  /** A slope from a to b (centre line of its top), w wide. */
  ramp(a: P3, b: P3, w: number, tag = 'stone', t = 0.6) { const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), l = d.length(); d.normalize(); const x = new Vector3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x), m = new Matrix4().makeBasis(x.multiplyScalar(w), y.clone().multiplyScalar(t), d.clone().multiplyScalar(l)); m.setPosition(A.add(B).multiplyScalar(0.5).addScaledVector(y, -t / 2)); ctx.physics.addGeometry(unit, m, { tag }); },
});
export type Solids = ReturnType<typeof solids>;
