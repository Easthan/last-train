/** The Hung Folk: bell robes, wide hats, calm faces, each on a line over a little pulley with their own weight at the other end. */
import { BufferGeometry, Color, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { at, paint } from '../../src/core';
import { bevel, C, cyl, rod, turned } from './shared';
import { stamped } from './folk-kit';

// Lean versions: there are hundreds of these people.
const ball = (r: number, x = 0, y = 0, z = 0, d = 6) => new SphereGeometry(r, d, d > 7 ? 6 : 3).translate(x, y, z);
const hoop = (r: number, t: number, x = 0, y = 0, z = 0, flat = true, seg = 10) => { const g = new TorusGeometry(r, t, 3, seg); if (flat) g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
export const PULLEY = 3.75;
export const KINDS = ['elder', 'porter', 'child', 'weigher', 'lantern'] as const;
export type Kind = (typeof KINDS)[number];
type P2 = [number, number][];
/** A robe layer with a woven hem and a soft fade upward. */
const robe = (p: P2, main: string, hem: string, sides = 14, wave = 0) => { const g = turned(p, sides, 0, true), lo = Math.min(...p.map((q) => q[1])), hi = Math.max(...p.map((q) => q[1])), a = new Color(main), b = new Color(hem); if (wave) { const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = 1 - Math.min(1, (y - lo) / (hi - lo)), an = Math.atan2(P.getZ(i), P.getX(i)), s = 1 + wave * k * Math.sin(an * 7); P.setX(i, P.getX(i) * s); P.setZ(i, P.getZ(i) * s); } g.computeVertexNormals(); }
  return paint(g, (v: Vector3, _n: Vector3, o: Color) => { const t = (v.y - lo) / (hi - lo); if (t < 0.09 || (t > 0.13 && t < 0.17)) o.copy(b); else o.copy(a).multiplyScalar(0.72 + 0.36 * t); }); };
const sleeve = (s: number, hand: [number, number, number], c: string, rest: string) => { const sh = new Vector3(s * 0.17, 1.36, 0.02), el = new Vector3(s * 0.31, 1.1, 0.08), h = new Vector3(...hand); return [paint(rod(sh, el, 0.075, 5, 0.1), c), paint(rod(el, h, 0.072, 6, 0.1), c), paint(rod(el.clone().lerp(h, 0.9), h.clone().addScaledVector(h.clone().sub(el).normalize(), 0.02), 0.098, 6, 0.106), rest), paint(new SphereGeometry(0.062, 8, 5).translate(h.x, h.y, h.z + 0.055), '#e9cfae')]; };

export function figure(kind: Kind): BufferGeometry {
  const main = '#e6e0d2', trim = C.brass, robes: BufferGeometry[] = [], fixed: BufferGeometry[] = [], head: BufferGeometry[] = [], glow: BufferGeometry[] = [], hat: BufferGeometry[] = [];
  const small = kind === 'child', broad = kind === 'porter' ? 1.16 : kind === 'elder' ? 0.95 : 1;
  fixed.push(robe([[0.3, 0], [0.37 * broad, 0.03], [0.33 * broad, 0.42], [0.25, 0.9], [0.18, 1.3]], C.bone, C.deep, 12, 0.05));
  robes.push(robe([[0.43 * broad, 0.24], [0.44 * broad, 0.26], [0.34 * broad, 0.72], [0.25 * broad, 1.12], [0.19, 1.38], [0.1, 1.5]], main, trim, 14, 0.06));
  robes.push(robe([[0.32 * broad, 0.96], [0.33 * broad, 0.98], [0.26 * broad, 1.22], [0.16, 1.43], [0.09, 1.52]], '#cfd6cd', C.oldBrass, 12, 0.03));
  fixed.push(paint(hoop(0.27 * broad, 0.022, 0, 1.0, 0, true, 12), C.brass));
  // Head and face, looking along +Z.
  const Y = 1.66, k = small ? 1.22 : 1, skin = small ? '#f1dcc0' : kind === 'elder' ? '#d9b894' : '#e7ccaa';
  head.push(paint(at(ball(0.145 * k, 0, 0, 0, 12), 0, Y, 0, 0, [0.92, 1.12, 0.95]), skin));
  for (const s of [-1, 1]) { head.push(paint(at(ball(0.021 * k, 0, 0, 0, 6), s * 0.052 * k, Y + 0.012, 0.127 * k, 0, [1.15, small ? 1.4 : 0.75, 0.6]), '#2a2430')); head.push(paint(rod([s * 0.03 * k, Y + 0.05 * k, 0.133 * k], [s * 0.08 * k, Y + 0.056 * k, 0.118 * k], 0.006, 4), '#6a4a3a')); head.push(paint(at(ball(0.026 * k, 0, 0, 0, 6), s * 0.082 * k, Y - 0.04, 0.103 * k, 0, [1, 0.7, 0.45]), '#d99a80')); }
  head.push(paint(at(ball(0.02 * k, 0, 0, 0, 6), 0, Y - 0.02, 0.142 * k, 0, [0.8, 1.2, 0.9]), skin), paint(rod([-0.03, Y - 0.066 * k, 0.126 * k], [0, Y - 0.077 * k, 0.131 * k], 0.006, 3), '#a85a4a'), paint(rod([0.03, Y - 0.066 * k, 0.126 * k], [0, Y - 0.077 * k, 0.131 * k], 0.006, 3), '#a85a4a'));
  if (kind === 'elder') head.push(paint(at(turned([[0.004, -0.46], [0.05, -0.26], [0.085, -0.08], [0.06, 0]], 8, 0, true), 0, Y - 0.07, 0.09, 0, [1.2, 1, 0.7]), '#f2ece0'));
  else head.push(paint(at(ball(0.15 * k, 0, 0, 0, 8), 0, Y + 0.02, -0.03, 0, [1, 1.05, 0.95]), kind === 'porter' ? '#4b3530' : kind === 'weigher' ? '#6b5a50' : '#3a2e34'));
  // A bell for a hat: everyone here hangs, and everyone rings a little.
  const R = (small ? 0.235 : kind === 'weigher' ? 0.29 : 0.26) * (small ? 1.05 : 1), hy = Y + 0.045 * k, H = kind === 'weigher' ? 0.44 : kind === 'elder' ? 0.38 : 0.3;
  hat.push(paint(turned([[R * 0.8, hy + 0.01], [R * 1.12, hy - 0.035], [R * 1.1, hy], [R * 0.86, hy + H * 0.22], [R * 0.76, hy + H * 0.55], [R * 0.52, hy + H * 0.82], [R * 0.16, hy + H * 0.97], [0.03, hy + H]], 14, 0, true), (v, n, o) => { const t = (v.y - hy) / H; o.set(n.y < -0.3 ? '#5d4438' : t < 0.1 || (t > 0.5 && t < 0.62) ? C.brass : kind === 'weigher' ? C.teal : kind === 'child' ? '#d9a24c' : kind === 'porter' ? C.clay : C.porcelain); }));
  hat.push(paint(hoop(0.045, 0.014, 0, hy + H + 0.04, 0, false, 8), C.brass));
  // What they carry.
  if (kind === 'elder') { robes.push(...sleeve(-1, [-0.2, 0.98, 0.3], main, trim)); robes.push(...sleeve(1, [0.3, 1.08, 0.32], main, trim)); fixed.push(paint(rod([0.31, 0.02, 0.36], [0.3, 1.95, 0.34], 0.022, 6), C.darkWood), paint(hoop(0.11, 0.018, 0.3, 2.06, 0.34, false, 12), C.brass), paint(ball(0.035, 0.3, 2.06, 0.34, 6), C.oldBrass)); }
  if (kind === 'porter') { robes.push(...sleeve(-1, [-0.24, 1.02, 0.28], main, trim), ...sleeve(1, [0.24, 1.02, 0.28], main, trim)); let y = 0.72; for (const [w, h, d, c, r] of [[0.7, 0.38, 0.46, C.wood, 0.05], [0.58, 0.32, 0.42, C.teal, -0.12], [0.44, 0.3, 0.36, C.cloth, 0.2]] as [number, number, number, string, number][]) { fixed.push(paint(bevel(w, h, d, 0.04, 0, y + h / 2, -0.5, r), c), paint(bevel(w + 0.02, 0.05, d + 0.02, 0.01, 0, y + h * 0.5, -0.5, r), C.oldBrass)); y += h; } fixed.push(paint(rod([-0.2, 1.4, 0.08], [-0.2, 1.45, -0.5], 0.03, 5), C.darkWood), paint(rod([0.2, 1.4, 0.08], [0.2, 1.45, -0.5], 0.03, 5), C.darkWood)); }
  if (kind === 'child') { robes.push(...sleeve(-1, [-0.34, 1.0, 0.12], main, trim), ...sleeve(1, [0.32, 1.22, 0.24], main, trim)); fixed.push(paint(rod([0.32, 1.24, 0.27], [0.36, 1.75, 0.35], 0.012, 4), C.wood)); for (let i = 0; i < 4; i++) fixed.push(paint(at(bevel(0.17, 0.09, 0.012, 0.004), 0.36 + Math.cos(i * 1.57) * 0.08, 1.77 + Math.sin(i * 1.57) * 0.08, 0.35, 0, 1, 0, i * 1.57), i % 2 ? C.rose : C.cool)); }
  if (kind === 'weigher') { robes.push(...sleeve(-1, [-0.16, 1.04, 0.33], main, trim), ...sleeve(1, [0.3, 1.32, 0.42], main, trim)); const X = 0.3, Z = 0.48; fixed.push(paint(rod([X, 1.32, Z], [X, 1.46, Z], 0.012, 5), C.brass), paint(rod([X - 0.27, 1.43, Z], [X + 0.27, 1.45, Z], 0.013, 5), C.brass)); for (const s of [-1, 1]) { const x = X + s * 0.26; for (const q of [-1, 1]) fixed.push(paint(rod([x, 1.44, Z], [x + q * 0.09, 1.17, Z], 0.005, 3), C.oldBrass)); fixed.push(paint(turned([[0.02, 0], [0.09, 0.02], [0.115, 0.05]], 10, 0, true).translate(x, 1.13, Z), C.brass)); } fixed.push(paint(ball(0.045, X - 0.26, 1.19, Z, 6), C.vermilion)); }
  if (kind === 'lantern') { robes.push(...sleeve(-1, [-0.14, 1.0, 0.34], main, trim), ...sleeve(1, [0.2, 1.2, 0.34], main, trim)); fixed.push(paint(rod([0.12, 0.85, 0.15], [0.42, 2.05, 0.95], 0.02, 5), C.darkWood), paint(rod([0.42, 2.05, 0.95], [0.42, 1.86, 0.95], 0.008, 4), C.oldBrass), paint(cyl(0.05, 0.02, 0.05, 8, 0.42, 1.85, 0.95), C.brass), paint(cyl(0.05, 0.08, 0.04, 8, 0.42, 1.47, 0.95), C.brass)); glow.push(paint(turned([[0.07, 1.49], [0.14, 1.57], [0.15, 1.68], [0.12, 1.78], [0.05, 1.83]], 10, 0, true).translate(0.42, 0, 0.95), '#ffb650')); }
  // Hands keep their own colour: out of the dyed parts.
  for (let i = robes.length - 1; i >= 0; i--) if (i > 1 && (i - 1) % 4 === 0) fixed.push(...robes.splice(i, 1));
  // Elders stoop.
  if (kind === 'elder') for (const g of [...robes, ...head, ...hat]) { const P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const t = Math.max(0, P.getY(i) - 0.7); P.setZ(i, P.getZ(i) + t * t * 0.16); P.setY(i, P.getY(i) - t * 0.09); } }
  const S = small ? 0.64 : 1; if (S !== 1) for (const g of [...robes, ...fixed, ...head, ...hat, ...glow]) g.scale(S, S, S);
  const hatTop = (hy + H + 0.08 - (kind === 'elder' ? 0.1 : 0)) * S, hz = kind === 'elder' ? 0.17 : 0;
  // Line, pulley, and the weight that is theirs. Lines have b = -1: the shader keeps them from vanishing with distance.
  const line = [paint(rod([0, hatTop, hz], [0, PULLEY, 0], 0.006, 4), '#7d7462'), paint(rod([0.03, PULLEY + 0.08, 0], [0.03, PULLEY + 3.2, 0], 0.006, 4, 0.001), '#7d7462')];
  const pulley = [paint(at(hoop(0.1, 0.022, 0, 0, 0, false, 12), 0.1, PULLEY, 0), C.brass), paint(bevel(0.03, 0.22, 0.05, 0.008, 0.1, PULLEY + 0.07, 0), C.oldBrass)];
  const cw = small ? 0.62 : 1, wy = small ? 1.1 : 1.45, X = 0.62;
  const drop = [paint(rod([X, wy + 0.2 * cw, 0], [0.2, PULLEY, 0], 0.006, 4), '#7d7462')];
  const bob = [paint(turned([[0.008, -0.24], [0.08, -0.08], [0.115, 0.03], [0.1, 0.1], [0.035, 0.15], [0.03, 0.2]].map(([r, y]) => [r * cw, y * cw]) as P2, 10, 0, true).translate(X, wy, 0), kind === 'weigher' ? C.vermilion : C.brass), paint(hoop(0.117 * cw, 0.012, X, wy + 0.03 * cw, 0, true, 10), C.oldBrass)];
  return stamped([{ g: robes, a: 0, b: 1 }, { g: fixed, a: 0 }, { g: head, a: 1 }, { g: hat, a: 1 }, { g: glow, a: 5 }, { g: line, a: 2, b: -1, f: (y) => (y < PULLEY - 0.5 ? 0 : 2) }, { g: pulley, a: 2 }, { g: drop, a: 3, b: -1, f: (y) => (y > PULLEY - 0.5 ? 2 : 3) }, { g: bob, a: 3 }]);
}
/** The same people from thirty metres: robe, hat, line and weight. */
export function distantFigure(): BufferGeometry {
  const g = (c: string, p: P2, n = 8) => paint(turned(p, n, 0, true), c), line = '#7d7462';
  return stamped([{ g: [robe([[0.44, 0.24], [0.33, 0.75], [0.19, 1.38], [0.1, 1.5]], '#e6e0d2', C.brass, 9)], a: 0, b: 1 }, { g: [g(C.bone, [[0.36, 0], [0.33, 0.42]], 9), paint(rod([-0.2, 1.3, 0], [-0.2, 1.02, 0.33], 0.1, 4), C.clay), paint(rod([0.2, 1.3, 0], [0.22, 1.05, 0.33], 0.1, 4), C.clay)], a: 0 }, { g: [paint(ball(0.15, 0, 1.66, 0, 6), '#e7ccaa'), g('#d9b77c', [[0.2, 1.72], [0.29, 1.68], [0.21, 1.85], [0.03, 2.03]], 10)], a: 1 },
    { g: [paint(rod([0, 2, 0], [0, PULLEY, 0], 0.006, 3), line), paint(rod([0.03, PULLEY, 0], [0.03, PULLEY + 3.2, 0], 0.006, 3, 0.001), line)], a: 2, b: -1, f: (y) => (y < PULLEY - 0.5 ? 0 : 2) }, { g: [paint(rod([0.62, 1.6, 0], [0.2, PULLEY, 0], 0.006, 3), line)], a: 3, b: -1, f: (y) => (y > PULLEY - 0.5 ? 2 : 3) }, { g: [g(C.brass, [[0.01, 1.2], [0.115, 1.48], [0.03, 1.62]], 6).translate(0.62, 0, 0)], a: 3 }]);
}
export const FOLK_VERT_HEAD = /* glsl */ `attribute vec2 aPart; attribute vec4 aA; attribute vec4 aL; attribute vec3 aTint;`;
/** aA: phase, head yaw, head pitch, bob size. aL: lean x z of the body, swing x z of the weight, all in the figure's own frame. */
export const FOLK_VERT = /* glsl */ `
  { float part = aPart.x, ph = aA.x, bob = sin(ltTime * 1.25 + ph) * .05 * aA.w; bool weight = part > 2.5 && part < 3.5; bool top = part > 1.5 && part < 2.5;
    if (aPart.y > .5) vColor.rgb *= mix(vec3(1.), aTint, smoothstep(.05, .3, vColor.b));
    if (part > 4.5) vGlowF = .9 + .1 * sin(ltTime * 7. + ph);
    if (part > .5 && part < 1.5) { float c = cos(aA.y), s = sin(aA.y); transformed.xz = mat2(c, -s, s, c) * transformed.xz; float py = ${'1.5'}; float cp = cos(aA.z), sp = sin(aA.z); vec2 q = vec2(transformed.y - py, transformed.z); if (position.y > 1.3) transformed.yz = vec2(py + q.x * cp - q.y * sp, q.x * sp + q.y * cp); }
    float hem = smoothstep(1.1, 0., position.y) * step(part, .5) ; transformed.xz += hem * .035 * vec2(sin(ltTime * 1.9 + ph + position.y * 3.), cos(ltTime * 1.6 + ph * 1.3 + position.y * 2.));
    if (!top) { float hang = max(0., ${PULLEY.toFixed(2)} - position.y); vec2 idle = .012 * vec2(sin(ltTime * .9 + ph), cos(ltTime * .7 + ph * 2.));
      transformed.xz += (weight ? aL.zw + idle * 3. : aL.xy + idle) * hang; transformed.y += weight ? -bob * 2.2 : bob; }
    if (aPart.y < -.5) { float far = length((modelMatrix * instanceMatrix * vec4(0.,1.,0.,1.)).xyz - cameraPosition); transformed.xz += normal.xz * far * .0004 * clamp((6.95 - position.y) / 2.2, 0., 1.); }
  }`;
