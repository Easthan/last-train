/** The Harbourmaster: a crab eleven metres across with a wheelhouse for a shell. It still makes its rounds, sideways, and stops for passengers. */
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, NormalBlending, Object3D, Points, Quaternion, ShaderMaterial, SphereGeometry, Sphere, TorusGeometry, TubeGeometry, UniformsLib, UniformsUtils, Vector2, Vector3 } from 'three';
import { at, clamp, damp, fbm3, glow, merge, midi, noise3, paint, painted, rng, smooth, type Collider } from '../../src/core';
import type { Kit } from './parts';
import { skinNow } from './skin';

/** Its round, over the waves: station, north of the Raft, foot of the Crown, foot of the Wick, and home. */
export const ROUNDS: [number, number][] = [[34, -50], [37, -105], [24, -182], [-28, -206], [-78, -184], [-112, -146], [-114, -102], [-84, -76], [-48, -84], [-31, -130], [-34, -196], [-12, -252], [2, -297], [48, -300], [108, -276], [166, -246], [196, -180], [184, -92], [146, -62], [104, -36], [66, -28]];
/** Fewer sides on a phone. */
let LOD = 1; const q = (n: number) => Math.max(4, Math.round(n * LOD));
const RX = 4.45, RZ = 5.75, STAND = 3.7, KNEEL = 1.75, PLANK = 5.4;
const tone = (hex: string, wear = 0.14, seed = 1, s = 2) => { const c = new Color(hex), f = new Color('#cfd6c6'); return (p: Vector3, n: Vector3, o: Color) => { const q = noise3(p.x * s, p.y * s * 1.6, p.z * s, seed); o.copy(c).multiplyScalar(1 + wear * 1.6 * q - 0.2 * Math.max(0, -n.y)); if (n.y > 0.5) o.lerp(f, 0.12 * Math.max(0, q)); }; };
const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => at(new BoxGeometry(w, h, d), x, y, z, ry, 1, rx, rz);
const tube = (p: Vector3[], r: number, n: number, closed = false, rad = 5) => new TubeGeometry(new CatmullRomCurve3(p, closed), q(n), r, LOD < 0.6 ? 3 : rad, closed);
const HIDE = new Color('#8c543c'), HIDE2 = new Color('#c08a5c'), BONE = new Color('#e6d5b4'), SEA = new Color('#4d6f69');
const hide = (p: Vector3, n: Vector3, o: Color) => { const q = fbm3(p.x * 0.55, p.y * 0.8, p.z * 0.55, 3, 4), w = noise3(p.x * 2.6, p.y * 2.6, p.z * 2.6, 9); o.copy(HIDE).lerp(HIDE2, clamp(0.35 + q * 1.1)).lerp(SEA, clamp(q * -1.2)).lerp(BONE, clamp(-n.y * 0.95 + 0.05)); if (w > 0.5) o.lerp(BONE, 0.7); };

/** The shell: an oval bowl of ribbed plates with a scalloped rim, open at the top for the deck, the tail tucked under. */
function shell(): BufferGeometry {
  const N = LOD < 0.6 ? 56 : 88, prof: [number, number][] = [[0.02, -2.1], [0.2, -2.09], [0.34, -2.04], [0.48, -1.96], [0.62, -1.82], [0.74, -1.64], [0.84, -1.4], [0.91, -1.14], [0.97, -0.86], [1.02, -0.56], [1.05, -0.3], [1.06, -0.1], [1.035, 0.1], [0.985, 0.17], [0.945, 0.1], [0.94, -0.12]], P: number[] = [], I: number[] = [], M = prof.length, C: number[] = [], c = new Color(), n = new Vector3(), p = new Vector3();
  for (let i = 0; i < M; i++) for (let j = 0; j <= N; j++) {
    const a = (j / N) * Math.PI * 2, [r, y0] = prof[i], out = i < 13 ? 1 : 0, edge = smooth(0.78, 1.04, r) * out, back = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))), gap = smooth(0.42, 0.2, back);
    const seam = Math.pow(Math.abs(Math.cos(a * 4)), 26) * smooth(0.2, 0.5, r) * out, tail = out * smooth(0.42, 0.3, back) * smooth(0.1, 0.3, r) * smooth(1, 0.85, r), ring = tail * Math.pow(0.5 + 0.5 * Math.cos(r * 52), 3);
    const k = r * (1 + edge * (0.03 * Math.abs(Math.sin(a * 9)) + 0.055 * Math.pow(Math.max(0, Math.sin(a * 9 + 1.57)), 6)) - 0.02 * seam), y = (gap > 0.5 ? Math.min(y0, -0.03) : y0) + 0.1 * seam - 0.12 * tail + 0.07 * ring, x = Math.cos(a) * RX * k, z = Math.sin(a) * RZ * k; P.push(x, y, z);
    hide(p.set(x, y, z), n.set(Math.cos(a) * smooth(0.6, 1, r), y0 < -0.3 ? -(1 - 0.75 * smooth(0.6, 1, r)) : 0.4, 0).normalize(), c); c.multiplyScalar(1 - 0.45 * seam - 0.35 * ring).lerp(SEA, 0.35 * clamp(noise3(x * 0.8, y, z * 0.8, 6)) * smooth(-1, -2, y)); C.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < M - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function bodyGeo(): { ship: BufferGeometry; lit: BufferGeometry } {
  const G: BufferGeometry[] = [shell()], lit: BufferGeometry[] = [], r = rng('harbourmaster');
  for (let i = 0; i < 19; i++) { const x = -3.95 + i * 0.44, l = RZ * 0.955 * Math.sqrt(Math.max(0, 1 - (x / (RX * 0.965)) ** 2)); if (l < 0.6) continue; const cut = r.range(-0.4, 0.4) * l; for (const [a, b] of [[-l, cut], [cut, l]]) G.push(paint(box(0.425, 0.09, b - a - 0.02, x, -0.045 + r.range(-0.006, 0.006), (a + b) / 2), tone(r.pick(['#8d7760', '#7d6852', '#9b866c', '#86705c']), 0.16, i, 1.4))); }
  // Barnacles and limpets that came along for the walk.
  for (let i = 0; i < 64; i++) { const a = r() * 6.283; if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.5) continue; const y = -0.1 - 1.3 * r() * r(), k = 1.05 - 0.17 * Math.max(0, -y - 0.45), s = r.range(0.07, 0.24); G.push(paint(at(new CylinderGeometry(s * 0.35, s, s * 0.9, 6), Math.cos(a) * RX * k, y, Math.sin(a) * RZ * k, -a, 1, 0, -1.25), tone('#dcd6bf', 0.25, i))); }
  // ---- wheelhouse. Local box: x .35..3.05, z -3.1..1.1
  const cx = 1.7, cz = -1, W = 2.7, D = 4.2, H = 2.55, wall = '#a99b7f', trim = '#5a4334';
  const planks = (x0: number, z0: number, x1: number, z1: number, holes: [number, number, number, number][]) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.3), w = L / n, ry = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const m = (i + 0.5) * w, x = x0 + ((x1 - x0) * m) / L, z = z0 + ((z1 - z0) * m) / L, c = tone(wall, 0.15, i + Math.round(x0 * 7), 1.7), h = holes.find((q) => m > q[0] && m < q[1]); for (const [a, b] of h ? [[0, h[2]], [h[3], H]] : [[0, H]]) if (b - a > 0.02) G.push(paint(box(w - 0.02, b - a, 0.09, x, (a + b) / 2, z, ry), c)); }
    for (const q of holes) { const m = (q[0] + q[1]) / 2, x = x0 + ((x1 - x0) * m) / L, z = z0 + ((z1 - z0) * m) / L, w2 = q[1] - q[0], h2 = q[3] - q[2], y = (q[2] + q[3]) / 2; const F = (bw: number, bh: number, dx: number, dy: number, d = 0.17) => G.push(paint(at(box(bw, bh, d, dx, dy, 0), x, y, z, ry), tone(trim))); F(w2 + 0.16, 0.09, 0, h2 / 2 + 0.02); F(w2 + 0.22, 0.09, 0, -h2 / 2 - 0.02, 0.26); F(0.09, h2, -w2 / 2, 0); F(0.09, h2, w2 / 2, 0); F(0.035, h2, 0, 0, 0.06); F(w2, 0.035, 0, h2 * 0.14, 0.06); lit.push(at(box(w2 - 0.04, h2 - 0.04, 0.02, 0, 0, 0), x, y, z, ry)); } };
  const x0 = cx - W / 2, x1 = cx + W / 2, z0 = cz - D / 2, z1 = cz + D / 2;
  planks(x0, z0, x1, z0, [[0.3, 1.2, 1.05, 2.05], [1.5, 2.4, 1.05, 2.05]]); planks(x1, z0, x1, z1, [[0.3, 1.2, 1.05, 2.05], [1.5, 2.7, 1.05, 2.05], [3.0, 3.9, 1.05, 2.05]]); planks(x1, z1, x0, z1, [[0.9, 1.8, 1.15, 2.05]]); planks(x0, z1, x0, z0, [[0.3, 0.9, 1.1, 1.75], [2.4, 3.3, 1.05, 2.05]]);
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) G.push(paint(box(0.17, H + 0.06, 0.17, x, H / 2, z), tone(trim)));
  // Door, shut, with a brass knob and a step.
  const dz = cz + 0.45; G.push(paint(box(0.13, 1.95, 0.95, x0 - 0.02, 1, dz), tone('#3e6a68', 0.2, 3)), paint(box(0.05, 0.6, 0.62, x0 - 0.1, 0.55, dz), tone('#355b5a')), paint(at(new SphereGeometry(0.05, q(7), q(5)), x0 - 0.13, 1, dz - 0.36), '#d0a85c'), paint(box(0.36, 0.12, 1.1, x0 - 0.2, 0.05, dz), tone(trim))); lit.push(at(new CylinderGeometry(0.17, 0.17, 0.05, 14), x0 - 0.08, 1.5, dz, 0, 1, 0, Math.PI / 2)); G.push(paint(at(new TorusGeometry(0.19, 0.035, q(6), q(16)), x0 - 0.1, 1.5, dz, Math.PI / 2), '#c79f56'));
  // Roof: a low curve of battens, overhanging, with a rail and a chimney.
  const roof = (x: number) => H + 0.34 - 0.34 * ((x - cx) / (W / 2 + 0.3)) ** 2; for (let i = 0; i < 12; i++) { const x = cx - W / 2 - 0.28 + (i + 0.5) * ((W + 0.56) / 12), s = (roof(x + 0.1) - roof(x - 0.1)) / 0.2; G.push(paint(box(0.3, 0.07, D + 0.7, x, roof(x), cz, 0, 0, Math.atan(s)), tone('#4c5f60', 0.2, i, 1.2))); }
  for (const z of [z0 - 0.3, z1 + 0.3]) { G.push(paint(tube(Array.from({ length: 7 }, (_, i) => { const x = cx + (i / 3 - 1) * (W / 2 + 0.28); return new Vector3(x, roof(x) - 0.08, z); }), 0.065, 12), tone(trim))); }
  G.push(paint(at(new CylinderGeometry(0.13, 0.15, 1.15, 9), cx + 0.7, H + 0.75, cz + 1.2), tone('#3b3f40', 0.3)), paint(at(new CylinderGeometry(0.2, 0.17, 0.12, 9), cx + 0.7, H + 1.3, cz + 1.2), tone('#6a4a38')), paint(at(new CylinderGeometry(0.02, 0.27, 0.16, 9), cx + 0.7, H + 1.52, cz + 1.2), tone('#6a4a38')));
  // A mast with a yard, two signal balls and a masthead lamp, leaning a little.
  G.push(paint(at(new CylinderGeometry(0.045, 0.085, 3.2, 7), cx - 0.3, H + 1.7, cz - 0.9, 0, 1, 0.05, 0.04), tone('#8f7a5e')), paint(box(1.7, 0.06, 0.06, cx - 0.37, H + 2.4, cz - 0.85, 0.5), tone('#8f7a5e'))); for (const s of [-0.62, 0.62]) G.push(paint(at(new SphereGeometry(0.15, q(9), q(7)), cx - 0.37 + s * 0.88, H + 2.1, cz - 0.85 - s * 0.48), tone('#33484f'))); lit.push(at(new SphereGeometry(0.13, q(9), q(7)), cx - 0.36, H + 3.4, cz - 0.8));
  // The tiny balcony over the bow, where nobody has ever been known to stand.
  G.push(paint(box(1.5, 0.08, 0.7, cx, 0.86, z0 - 0.4), tone('#86705c'))); for (const s of [-1, 1]) G.push(paint(box(0.07, 0.07, 0.75, cx + s * 0.6, 0.62, z0 - 0.3, 0, 0.7), tone(trim))); for (let i = 0; i < 9; i++) G.push(paint(at(new LatheGeometry([[0.018, 0], [0.034, 0.12], [0.018, 0.24], [0.028, 0.42]].map(([a, b]) => new Vector2(a, b)), 6), cx - 0.72 + i * 0.18, 0.9, z0 - 0.72), tone('#d8c9a6'))); G.push(paint(box(1.6, 0.05, 0.08, cx, 1.34, z0 - 0.72), tone(trim)), paint(box(0.06, 0.05, 0.7, cx - 0.75, 1.34, z0 - 0.38), tone(trim)), paint(box(0.06, 0.05, 0.7, cx + 0.75, 1.34, z0 - 0.38), tone(trim)));
  // Deck rail: turned posts and a sagging rope pair, open where the plank comes in.
  const posts: Vector3[] = []; for (let i = 0; i <= 22; i++) { const a = Math.PI + 0.24 + (i / 22) * (Math.PI * 2 - 0.48); posts.push(new Vector3(Math.cos(a) * RX * 0.91, 0, Math.sin(a) * RZ * 0.91)); } for (const p of posts) G.push(paint(at(new LatheGeometry([[0.06, 0], [0.07, 0.1], [0.035, 0.22], [0.05, 0.5], [0.03, 0.82], [0.055, 0.95], [0.03, 1.04], [0, 1.06]].map(([a, b]) => new Vector2(a, b)), q(6)), p.x, 0, p.z), tone('#d8c9a6', 0.2)));
  for (const h of [0.92, 0.5]) { const pts: Vector3[] = []; posts.forEach((p, i) => { pts.push(new Vector3(p.x, h, p.z)); if (i < posts.length - 1) { const q = posts[i + 1]; pts.push(new Vector3((p.x + q.x) / 2, h - 0.07, (p.z + q.z) / 2)); } }); G.push(paint(tube(pts, 0.028, 88), tone('#b9a27a', 0.3, 5, 9))); }
  // The bell on its gallows, by the wheelhouse door.
  const bx = -1.2, bz = 1.9; for (const s of [-1, 1]) G.push(paint(box(0.11, 1.75, 0.11, bx, 0.87, bz + s * 0.42), tone(trim))); G.push(paint(box(0.13, 0.13, 1.15, bx, 1.75, bz), tone(trim)), paint(at(new LatheGeometry([[0.29, 0], [0.3, 0.03], [0.225, 0.12], [0.18, 0.3], [0.15, 0.4], [0.05, 0.46], [0, 0.47]].map(([a, b]) => new Vector2(a, b)), 16), bx, 1.18, bz), (p, _n, o) => { o.set('#d3a556').multiplyScalar(0.85 + 0.35 * Math.max(0, noise3(p.x * 6, p.y * 6, p.z * 6, 2))); }), paint(at(new SphereGeometry(0.06, q(7), q(5)), bx, 1.16, bz), '#6d5330'), paint(tube([new Vector3(bx, 1.14, bz), new Vector3(bx - 0.02, 0.98, bz + 0.01), new Vector3(bx + 0.01, 0.82, bz)], 0.02, 6), '#e6d5b4'));
  // What a harbourmaster keeps: a coil, crates, a chair turned to the view, buoys over the stern.
  G.push(paint(tube(Array.from({ length: 40 }, (_, i) => new Vector3(1.9 + Math.cos(i * 0.62) * (0.42 - i * 0.003), 0.05 + i * 0.007, 2.6 + Math.sin(i * 0.62) * (0.42 - i * 0.003))), 0.05, 90), tone('#b9a27a', 0.3, 5, 7)), paint(box(0.7, 0.5, 0.6, 2.7, 0.25, 1.75, 0.2), tone('#8a7050', 0.3)), paint(box(0.45, 0.4, 0.42, 2.65, 0.7, 1.72, 0.7), tone('#74604a', 0.3)));
  for (const [x, y, z, w, h, d, rx] of [[0.2, 0.42, 3.9, 0.55, 0.06, 0.5, 0], [0.2, 0.78, 4.13, 0.55, 0.62, 0.05, 0.16]] as const) G.push(paint(box(w, h, d, x, y, z, 0, rx), tone('#9b6b4a'))); for (const [x, z] of [[-0.04, 3.7], [0.44, 3.7], [-0.04, 4.1], [0.44, 4.1]]) G.push(paint(box(0.05, 0.42, 0.05, x, 0.21, z), tone('#7a5038')));
  for (let i = 0; i < 4; i++) { const a = 1.2 + i * 0.28; G.push(paint(at(new SphereGeometry(0.3 + 0.08 * (i % 2), q(10), q(8)), Math.cos(a) * RX * 1.12, -0.65 - 0.2 * (i % 2), Math.sin(a) * RZ * 1.1, 0, [1, 1.15, 1]), (p, _n, o) => { o.set(p.y > -0.65 ? '#d8cdb2' : '#4f7f78'); })); }
  // Stern lantern on a crook.
  G.push(paint(tube([new Vector3(-0.6, 0, 5.05), new Vector3(-0.6, 1.5, 5.15), new Vector3(-0.6, 2.35, 5.0), new Vector3(-0.6, 2.4, 4.55), new Vector3(-0.6, 2.25, 4.4)], 0.045, 16), tone('#3d322c')), paint(at(new CylinderGeometry(0.04, 0.2, 0.16, 8), -0.6, 2.15, 4.4), '#b98d48'), paint(at(new CylinderGeometry(0.15, 0.12, 0.06, 8), -0.6, 1.72, 4.4), '#b98d48')); lit.push(at(new CylinderGeometry(0.13, 0.11, 0.32, 8), -0.6, 1.91, 4.4));
  return { ship: merge(G), lit: merge(lit) };
}
/** Face and claws, on the +X side: they move a little on their own. */
function faceGeo(): BufferGeometry {
  const G: BufferGeometry[] = []; const swell = (pts: [number, number, number, number][], n0 = 24) => { const n = q(n0), c = new CatmullRomCurve3(pts.map((p) => new Vector3(p[0], p[1], p[2]))), g = new TubeGeometry(c, n, 1, 9), P = g.getAttribute('position'), o = new Vector3(), v = new Vector3(); for (let i = 0; i <= n; i++) { const t = i / n, f = t * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), w = pts[k][3] + (pts[k + 1][3] - pts[k][3]) * smooth(0, 1, f - k); c.getPointAt(t, o); for (let j = 0; j <= 9; j++) { const q = i * 10 + j; v.fromBufferAttribute(P, q).sub(o).multiplyScalar(w * (1 + 0.06 * Math.sin(t * 40))).add(o); P.setXYZ(q, v.x, v.y, v.z); } } g.computeVertexNormals(); return paint(g, hide); };
  for (const s of [-1, 1]) {
    G.push(swell([[3.4, -1.1, s * 2.6, 0.5], [4.9, -1.0, s * 3.6, 0.55], [5.9, -1.3, s * 3.3, 0.45], [6.3, -1.5, s * 2.6, 0.5]])); const b = s > 0 ? 1.2 : 1;
    G.push(paint(at(new SphereGeometry(1, q(16), q(12)), 6.5, -1.55, s * 2, s * 0.1, [0.52 * b, 0.68 * b, 0.95 * b]), hide), swell([[6.55, -1.2, s * 1.5, 0.36 * b], [6.6, -1.1, s * 0.95, 0.3 * b], [6.5, -1.3, s * 0.42, 0.05]], 14), swell([[6.5, -1.95, s * 1.45, 0.28 * b], [6.5, -2.0, s * 0.95, 0.22 * b], [6.5, -1.7, s * 0.45, 0.04]], 14));
    G.push(swell([[4.2, -0.5, s * 0.75, 0.2], [4.9, 0.2, s * 0.85, 0.16], [5.05, 0.95, s * 0.9, 0.13], [5.05, 1.25, s * 0.9, 0.15]], 14), paint(at(new SphereGeometry(0.34, q(14), q(11)), 5.08, 1.45, s * 0.9), (p, n, o) => { const q = n.x * 0.94 + n.y * 0.2; o.set(q > 0.93 ? '#050a0c' : q > 0.78 ? '#e7a94e' : '#23353a'); if (n.x > 0.5 && n.y > 0.55 && n.y < 0.75 && Math.abs(n.z) < 0.25) o.set('#ffffff'); }), paint(at(new SphereGeometry(0.38, q(12), q(6), 0, 6.283, 0, 1.15), 5.05, 1.47, s * 0.9, 0, 1, 0, 0.35 - 0.25), hide));
    G.push(swell([[4.4, -0.9, s * 0.4, 0.09], [5.4, -0.7, s * 0.7, 0.05], [6.6, 0.2, s * 1.3, 0.03], [7.3, 0.9, s * 1.9, 0.008]], 14)); // feelers
  }
  // Whiskery mouth plates, like a moustache.
  for (let i = -3; i <= 3; i++) G.push(swell([[4.45, -0.95, i * 0.2, 0.14], [4.75, -1.25, i * 0.26, 0.11], [4.7, -1.75 + Math.abs(i) * 0.1, i * 0.36, 0.02]], 8)); return merge(G);
}
/** One joint of a leg, 1 m long toward -Z: closed round ends, a toothed spine along the top, bands where it has moulted. */
function legGeo(thin: boolean): BufferGeometry {
  const N = LOD < 0.6 ? 13 : 18, R = LOD < 0.6 ? 7 : 10, P: number[] = [], I: number[] = [];
  for (let i = 0; i <= N; i++) { const t = i / N, end = Math.pow(Math.sin(clamp(Math.min(t * 14, thin ? 1 : (1 - t) * 14)) * 1.5708), 0.6), r = end * (thin ? 0.4 * Math.pow(1 - t, 0.62) * (1 + 0.2 * Math.sin(t * 5.5)) + 0.025 : 0.4 + 0.15 * Math.sin(Math.pow(t, 0.8) * Math.PI) + 0.12 * smooth(0.8, 0.96, t)) + 0.004; for (let j = 0; j < R; j++) { const a = (j / R) * 6.2832, k = r * (1 + (j === 0 ? 0.14 + (i % 3 === 1 ? 0.3 : 0) : 0) + 0.05 * Math.sin(t * 60) * (thin ? 0.4 : 1)), bow = thin ? 0.16 * Math.sin(t * Math.PI) : 0.12 * Math.sin(t * Math.PI); P.push(Math.sin(a) * k * 0.7, Math.cos(a) * k + bow, -t); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + ((j + 1) % R); I.push(a, b, a + R, b, b + R, a + R); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals();
  return paint(g, (p, n, o) => { const t = -p.z, q = noise3(p.x * 4, p.y * 4, t * 9, 3); o.copy(HIDE).lerp(HIDE2, clamp(0.4 + 0.6 * q)).lerp(BONE, clamp(smooth(0.86, 1, t) * 0.75 + smooth(0.09, 0, t) * 0.75 - n.y * 0.45)); if (thin) o.lerp(SEA, 0.85 * smooth(0.6, 1, t)); if (Math.abs(((t * 6 + q * 0.3) % 1) - 0.5) < 0.09) o.multiplyScalar(0.68); });
}
/** What you bump into: deck, rail, house, belly. */
function solidGeo(): BufferGeometry { const L: BufferGeometry[] = [], N = 24, P: number[] = [], I: number[] = []; for (const [k, y] of [[0, 0], [0.99, 0], [1.02, -0.5], [0.8, -1.6], [0, -2]]) for (let j = 0; j < N; j++) { const a = (j / N) * 6.283; P.push(Math.cos(a) * RX * k, y, Math.sin(a) * RZ * k); } for (let i = 0; i < 4; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N); I.push(a, b, a + N, b, b + N, a + N); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); L.push(g);
  const M = 22; for (let i = 0; i < M; i++) { const a = Math.PI + 0.24 + (i / M) * (Math.PI * 2 - 0.48), b = Math.PI + 0.24 + ((i + 1) / M) * (Math.PI * 2 - 0.48), p = new Vector3(Math.cos(a) * RX * 0.92, 0, Math.sin(a) * RZ * 0.92), q = new Vector3(Math.cos(b) * RX * 0.92, 0, Math.sin(b) * RZ * 0.92); L.push(box(0.1, 1.5, p.distanceTo(q) + 0.05, (p.x + q.x) / 2, 0.75, (p.z + q.z) / 2, Math.atan2(q.x - p.x, q.z - p.z))); }
  L.push(box(2.85, 3, 4.35, 1.7, 1.5, -1), box(0.3, 1.8, 1.0, -1.2, 0.9, 1.9), box(0.9, 0.9, 0.8, 2.7, 0.45, 1.75)); return merge(L); }

export function buildHarbourmaster(k: Kit) {
  LOD = k.ctx.quality === 'high' ? 0.85 : 0.55;
  const { ctx, state: st } = k, /* Always over the glass, however deep the trough: so not the material that sinks into green. */ dry = ctx.stream.share(painted()), P = ctx.player.position, high = ctx.quality === 'high', ground = (x: number, z: number) => skinNow(st, x, z);
  const curve = new CatmullRomCurve3(ROUNDS.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal'); curve.arcLengthDivisions = 500; const L = curve.getLength();
  const G = new Group(), geo = bodyGeo(), shipM = new Mesh(geo.ship, dry), litMat = glow('#ffbf6b', 1.5), lit = new Mesh(geo.lit, litMat), face = new Mesh(faceGeo(), dry), hard = new Mesh(solidGeo(), dry); hard.visible = false; lit.userData.noCollide = shipM.userData.noCollide = face.userData.noCollide = true; shipM.castShadow = face.castShadow = shipM.receiveShadow = face.receiveShadow = true; G.add(shipM, lit, face, hard);
  // The plank: hinged at the edge of the deck, lowered when it kneels, folded up like a gate when it walks.
  const hinge = new Object3D(); hinge.position.set(-RX * 0.985, -0.03, 0); G.add(hinge); const pg: BufferGeometry[] = []; for (let i = 0; i < 4; i++) pg.push(paint(box(PLANK, 0.09, 0.47, -PLANK / 2, 0, -0.72 + i * 0.48), tone(i % 2 ? '#8d7760' : '#9b866c', 0.2, i))); for (let i = 1; i < 13; i++) pg.push(paint(box(0.07, 0.035, 1.75, -i * 0.42, 0.055, 0), tone('#6f5a48'))); for (const s of [-1, 1]) pg.push(paint(box(PLANK, 0.12, 0.09, -PLANK / 2, 0.03, s * 0.98), tone('#5a4334')));
  const plank = new Mesh(merge(pg), dry); plank.castShadow = plank.receiveShadow = true; plank.userData.noCollide = true; const pc = new Mesh(merge([box(PLANK, 0.1, 1.95, -PLANK / 2, 0.02, 0)]), dry); pc.visible = false; hinge.add(plank, pc);
  ctx.add(G); const off = ctx.physics.add(G, { moving: true, tag: 'wood' }), mine: Collider[] = off.colliders;
  const legs = [legGeo(false), legGeo(true)].map((g) => { const m = new InstancedMesh(g, dry, 8); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; ctx.add(m); return m; });
  // Chimney smoke, white as frost.
  const sn = high ? 26 : 14, sp = new Float32Array(sn * 3); for (let i = 0; i < sn; i++) sp.set([i / sn, (i * 0.618) % 1, (i * 0.377) % 1], i * 3); const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(sp, 3)); sg.boundingSphere = new Sphere(new Vector3(), 14);
  const smoke = new ShaderMaterial({ transparent: true, depthWrite: false, fog: true, blending: NormalBlending, uniforms: { ...UniformsUtils.clone(UniformsLib.fog), uPx: { value: 500 }, uDrift: { value: new Vector3() } }, vertexShader: `#include <common>\n#include <fog_pars_vertex>\nuniform float ltTime, uPx; uniform vec3 uDrift; varying float vA; void main(){ float t = fract(position.x + ltTime * .055); vec3 p = vec3(sin(t * 7. + position.y * 6.) * .5 * t, t * 6.5, cos(t * 6. + position.z * 6.) * .5 * t) + uDrift * t * t * 9.; vA = smoothstep(0., .1, t) * (1. - t); vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition; gl_PointSize = min(160., uPx * (.35 + t * 1.9) / max(1., -mvPosition.z));\n#include <fog_vertex>\n}`, fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q); vec3 c = mix(ltHorizon, ltZenith, .3 + q.y) * .9 + ltSunColor * .10; gl_FragColor = vec4(c, .30 * vA * smoothstep(.5, .1, d));\n#include <fog_fragment>\n}` });
  const puff = new Points(sg, smoke); puff.renderOrder = 6; ctx.add(puff); void AdditiveBlending;

  const hips = [-2.7, -0.95, 0.95, 2.7].flatMap((x) => [new Vector3(x, -0.85, -4.7), new Vector3(x, -0.85, 4.7)]), homes = hips.map((h) => new Vector3(h.x * 1.75, 0, Math.sign(h.z) * (9.1 - Math.abs(h.x) * 0.32))), UP = 4.1, LOW = 4.9;
  const feet = hips.map(() => ({ p: new Vector3(), from: new Vector3(), to: new Vector3(), t: 1 })), pos = new Vector3(), dir = new Vector3(), ahead = new Vector3(), Y = new Vector3(0, 1, 0), nrm = new Vector3(0, 1, 0), q0 = new Quaternion(), q1 = new Quaternion(), M = new Matrix4(), v = new Vector3(), w = new Vector3(), a = new Vector3(), b = new Vector3(), hv = new Vector3(), side = new Vector3(), S = new Vector3(), Q = new Quaternion();
  let s = 0, speed = 0, knee = 0, stop = false, waited = 0, ignore = 0, riding = 0, group = 0, yaw = 0, high0 = STAND, plankA = 0.4, ring = 0, rang = 9, bodyY = 0; const bellAt = new Vector3();
  const heading = () => { curve.getPointAt(s / L, pos); curve.getPointAt(((s + 5) % L) / L, ahead); dir.subVectors(ahead, pos).setY(0).normalize(); return Math.atan2(-dir.x, -dir.z); };
  const home = (i: number, out: Vector3, lead = 0) => { out.copy(homes[i]).applyAxisAngle(Y, yaw); out.x += pos.x + dir.x * lead; out.z += pos.z + dir.z * lead; out.y = ground(out.x, out.z); return out; };
  const plankFoot = new Vector3(), thud = ctx.audio.spot(() => G.position, { ref: 9, max: 90, gain: 0.5 });
  const place = (dt: number, snap = false) => {
    // Height and lean come from the ground it is about to stand on, well smoothed.
    const c = Math.cos(yaw), n = Math.sin(yaw), at2 = (x: number, z: number) => ground(pos.x + dir.x * speed + x * c + z * n, pos.z + dir.z * speed - x * n + z * c), gf = at2(0, -5), gb = at2(0, 5), gl = at2(-4, 0), gr = at2(4, 0), g0 = at2(0, 0), mean = (gf + gb + gl + gr + g0 * 2) / 6, top = Math.max(mean, Math.max(gf, gb, gl, gr, g0) - 1.0), kk = snap ? 1 : 1 - Math.exp(-0.95 * dt), tilt = 0.36 + 0.49 * knee;
    high0 = STAND + (KNEEL - STAND) * smooth(0, 1, knee); bodyY += (top - bodyY) * kk; v.set(((gl - gr) / 8) * tilt, 1, ((gf - gb) / 10) * tilt).normalize(); nrm.lerp(v, kk).normalize();
    q0.setFromAxisAngle(Y, yaw); v.copy(nrm).applyQuaternion(q0); q1.setFromUnitVectors(Y, v); const t = ctx.time; G.quaternion.copy(q1).multiply(q0); G.position.set(pos.x, bodyY + high0 + 0.05 * Math.sin(t * 1.1) * (1 - knee) + 0.07 * Math.sin(s * 3.2) * Math.min(1, speed), pos.z);
    // The plank finds the glass.
    v.set(-1, 0, 0).applyQuaternion(G.quaternion); const e0 = Math.asin(clamp(v.y, -1, 1)); hv.copy(hinge.position).applyQuaternion(G.quaternion).add(G.position); const fl = Math.hypot(v.x, v.z), ox = v.x / fl, oz = v.z / fl; let el = -0.3; for (let i = 0; i < 3; i++) { const l = Math.cos(el) * PLANK; el = Math.asin(clamp((ground(hv.x + ox * l, hv.z + oz * l) + 0.05 - hv.y) / PLANK, -0.75, 0.75)); } const l = Math.cos(el) * PLANK; plankFoot.set(hv.x + ox * (l + 0.5), hv.y + Math.sin(el) * PLANK, hv.z + oz * (l + 0.5));
    const down = smooth(0.55, 1, knee), aim = (el - e0) * down + 0.4 * (1 - down); plankA = snap ? aim : damp(plankA, aim, 5, dt); hinge.rotation.z = -plankA; G.updateMatrixWorld(true);
    // Colliders follow in the same frame, so nobody on deck feels a step behind.
    for (const m of mine) { m.delta!.copy(m.inverse).premultiply(m.object!.matrixWorld); m.matrix.copy(m.object!.matrixWorld); m.inverse.copy(m.matrix).invert(); m.bvh.getBoundingBox(m.box).applyMatrix4(m.matrix); }
  };
  const bones = () => {
    for (let i = 0; i < 8; i++) {
      a.copy(hips[i]).applyMatrix4(G.matrixWorld); const f = feet[i].p; v.subVectors(f, a); let d = v.length(); const m = UP + LOW - 0.08; if (d > m) { v.multiplyScalar(m / d); d = m; } b.copy(a).add(v); v.divideScalar(d); const x = (UP * UP - LOW * LOW + d * d) / (2 * d), h = Math.sqrt(Math.max(0.05, UP * UP - x * x)); w.copy(Y).addScaledVector(v, -v.y).normalize(); const kn = hv.copy(a).addScaledVector(v, x).addScaledVector(w, h);
      for (const [im, p, q] of [[legs[0], a, kn], [legs[1], kn, b]] as const) { v.subVectors(p, q).normalize(); side.crossVectors(Y, v).normalize(); w.crossVectors(v, side); M.makeBasis(side, w, v); Q.setFromRotationMatrix(M); im.setMatrixAt(i, M.compose(p, Q, S.set(1, 1, p.distanceTo(q) + (im === legs[0] ? 0.15 : 0.05)))); }
    } for (const m of legs) m.instanceMatrix.needsUpdate = true;
  };
  yaw = heading(); place(0, true); feet.forEach((f, i) => { home(i, f.p); f.to.copy(f.p); }); bones();
  const bell = () => { rang = 0; for (const [n, g] of [[74, 0.16], [81, 0.07]] as const) ctx.audio.fm(midi(n), { dur: 4.5, ratio: 2.76, index: 1.6, gain: g, reverb: 0.7, to: ctx.audio.sfx }); };
  const bellBox = new Object3D(); bellBox.position.set(-1.2, 1.35, 1.9); G.add(bellBox);
  ctx.interact({ at: bellBox, radius: 2.8, label: 'Ring the bell', use() { bell(); if (stop || knee > 0.3) { stop = false; ignore = 9; } else { stop = true; waited = -30; ignore = 0; } } });
  let lastYaw = yaw, cool = 0;
  return {
    group: G, foot: plankFoot, start: [ROUNDS[0][0] - 9, ground(ROUNDS[0][0] - 9, ROUNDS[0][1]) + 0.1, ROUNDS[0][1]] as [number, number, number], get riding() { return riding > 0.3; }, get speed() { return speed; },
    update(dt: number, t: number) {
      if (!dt) return; rang += dt; cool -= dt; v.copy(P).applyMatrix4(M.copy(G.matrixWorld).invert()); const on = !ctx.player.aboard && Math.abs(v.x) < RX && Math.abs(v.z) < RZ && v.y > -0.5 && v.y < 4; riding = on ? riding + dt : 0;
      const onPlank = !on && v.x < -3.8 && v.x > -RX - PLANK - 1.2 && Math.abs(v.z) < 1.6 && v.y > -4 && v.y < 1.6, close = !ctx.player.aboard && !on && Math.hypot(P.x - plankFoot.x, P.z - plankFoot.z) < 7.5 && Math.abs(P.y - plankFoot.y) < 4, under = Math.hypot(v.x / 4.4, v.z / 5.6) < 1 && v.y < -0.8;
      ignore -= dt; if ((close || onPlank) && ignore < 0) { if (!stop) waited = 0; stop = true; }
      if (stop) { waited += dt; if (on && riding > 7 && waited > 7) { stop = false; ignore = 6; bell(); } else if (!on && !close && !onPlank && waited > 3.5) stop = false; else if (!on && !onPlank && waited > 40) { stop = false; ignore = 25; } }
      const settled = feet.every((f) => f.t >= 1), busyPlank = onPlank && knee > 0.5; speed = damp(speed, stop || knee > 0.04 ? 0 : on ? 2.3 : 1.45, stop ? 1.6 : 0.8, dt); if (stop && speed < 0.03) speed = 0;
      const kw = stop && speed < 0.12 && settled ? 1 : busyPlank ? 1 : stop && knee > 0 ? knee : 0; if (!(under && kw > knee)) knee = clamp(knee + clamp(kw - knee, -dt / 2.6, dt / 2.6));
      s = (s + speed * dt) % L; let e = heading() - yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); yaw += e * (1 - Math.exp(-0.9 * dt)) * Math.min(1, speed * 1.5); place(dt);
      if (on && ctx.player.grounded) { let dy = yaw - lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); ctx.player.yaw += dy; } lastYaw = yaw;
      // Two sets of four legs, one set always on the ground.
      if (settled && cool < 0) { let worst = 0; for (let i = 0; i < 8; i++) if (((i >> 1) + i) % 2 === group) { home(i, w); worst = Math.max(worst, Math.hypot(w.x - feet[i].p.x, w.z - feet[i].p.z)); } if (worst > (speed > 0.3 ? 0.85 : 0.35)) { for (let i = 0; i < 8; i++) if (((i >> 1) + i) % 2 === group) { const f = feet[i]; f.t = -0.07 * (i >> 1); f.from.copy(f.p); home(i, f.to, speed * 1.75); } } group ^= 1; }
      let landed = 0; const rate = 1 / clamp(1.15 - speed * 0.12, 0.8, 1.15); for (const f of feet) if (f.t < 1) { f.t += dt * rate; const q = clamp(f.t), m = smooth(0, 1, q); f.p.lerpVectors(f.from, f.to, m); f.p.y += Math.sin(q * Math.PI) * (1.25 + Math.max(0, f.to.y - f.from.y) * 0.3); if (f.t >= 1) { f.p.copy(f.to); landed++; } }
      const near = G.position.distanceTo(ctx.camera.position); if (landed && near < 90) ctx.audio.hit({ to: thud, filter: 'lowpass', cutoff: 130, dur: 0.35, gain: 0.5 }), ctx.audio.hit({ to: thud, cutoff: 2600, q: 5, dur: 0.12, gain: 0.05 });
      if (near < 420) bones(); G.visible = near < 700; for (const m of legs) m.visible = near < 420;
      face.position.y = 0.06 * Math.sin(t * 0.8); face.rotation.z = 0.03 * Math.sin(t * 0.63) - 0.04 * knee; face.rotation.x = 0.02 * Math.sin(t * 0.47); ring = rang < 3 ? Math.sin(rang * 9) * Math.exp(-rang) : 0; void ring; void bellAt;
      litMat.color.set('#ffbf6b').multiplyScalar(1.0 + 2.2 * st.dusk + 0.08 * Math.sin(t * 9)); puff.visible = near < 220; puff.position.set(2.4, 4.2, 0.2).applyMatrix4(G.matrixWorld); smoke.uniforms.uPx.value = innerHeight * 0.8; smoke.uniforms.uDrift.value.set(0.55, 0, -0.25).addScaledVector(dir, -speed * 0.35);
    },
  };
}
