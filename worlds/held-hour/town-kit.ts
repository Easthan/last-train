/** What Evenfall is made of: one material that draws masonry, scales and lit windows, and two ways to pile stones. */
import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, LatheGeometry, Matrix4, Mesh, MeshLambertMaterial, Shape, ShapeGeometry, Vector2, Vector3, type ColorRepresentation } from 'three';
import { at, lerp, mergeGeometries, paint, smooth, type WorldContext } from '../../src/core';
import { chronoMesh, chronoPatch, type Hours, mergeTimed, piece } from './hours';

export const T1 = 1.2, T2 = 9.2, T3 = 18.2, WALL2 = 32.2, WALL3 = 56.4;
export const C = { ivory: '#efe4cc', bone: '#d9c3a0', rose: '#d08468', blush: '#e6b596', ochre: '#d9a45c', terra: '#a84f38', plum: '#4b3b56', dark: '#33283c', verd: '#5f9a8a', verdD: '#3f7a70', brass: '#c8963e', brassD: '#8a5f2c', wood: '#7b4c33' };
/** Lit from about six in the evening until five in the morning. */
export const lampAt = (h: number) => Math.max(smooth(17.4, 18.7, h), 1 - smooth(4.6, 5.7, h));

/** The canyon rail of the promenade: x where the ground is still firm, by z. */
const EDGE: [number, number][] = [[-62, -82], [-40, -73], [-20, -64.5], [-4, -60], [8, -57.4], [40, -56.8], [70, -57.8], [90, -57.6], [98, -56]];
export function railX(z: number): number { if (z <= EDGE[0][0]) return EDGE[0][1]; for (let i = 1; i < EDGE.length; i++) if (z <= EDGE[i][0]) { const [a, xa] = EDGE[i - 1], [b, xb] = EDGE[i]; return lerp(xa, xb, smooth(a, b, z)); } return EDGE[EDGE.length - 1][1]; }

// ------------------------------------------------------------ material
const lampUniform = { value: 0 };
export const setLamps = (h: number) => { lampUniform.value = lampAt(h); };
/** Colours 8 and up mean "a lit pane": what is over 8 is the light it gives. */
export const lit = (c: ColorRepresentation, k = 1.5) => { const q = new Color(c).multiplyScalar(k); return q.setRGB(q.r + 8, q.g + 8, q.b + 8); };
export const paintLit = (g: BufferGeometry, c: ColorRepresentation, k = 1.5) => { const q = lit(c, k); return paint(g, (_p, _n, o) => o.copy(q)); };
export function townMat(H: Hours | null): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }); const base = H ? chronoPatch({} as MeshLambertMaterial, H).onBeforeCompile : null;
  m.onBeforeCompile = (s, r) => {
    if (base) base.call(m, s, r); s.uniforms.uLamp = lampUniform;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vTp = position; vTn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vTp; varying vec3 vTn; uniform float uLamp; float tH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float tL(float x, float w){ float d = .5-abs(fract(x)-.5), a = fwidth(x); return smoothstep(w+a, w, d)*smoothstep(.9,.2,a); }`)
      .replace('#include <color_fragment>', `
      bool pane = vColor.r > 5.; vec3 lamp = vec3(0.);
      if (pane) { vec3 c = vColor.rgb - 8.; float k = fract(c.g*91.7); lamp = c*smoothstep(k*.6, k*.6+.4, uLamp); if (c.r < 1.9) lamp *= mix(vec3(.62,.5,.42), vec3(1.05,1.,.9), smoothstep(0.,1.5, fract((vTp.y-.3)/3.1)*2.2)); diffuseColor.rgb = mix(c.r < 1.9 ? vec3(.13,.14,.22) : vec3(.8,.72,.6), c*.35, uLamp); }
      else { diffuseColor.rgb *= vColor.rgb; vec3 n = abs(normalize(vTn)); float u = n.x > n.z ? vTp.z : vTp.x;
        if (n.y < .35) { float v = vTp.y/.62, row = floor(v), b = u/1.24 + .5*mod(row,2.); float t = tH(vec2(floor(b), row)); float near = smoothstep(.6,.12,fwidth(v));
          diffuseColor.rgb *= 1. - near*(.2*max(tL(v,.03), tL(b,.016)) + .1*(t-.5)); diffuseColor.rgb *= .94+.1*tH(floor(vec2(u*.23, vTp.y*.16))+.5); }
        else if (vTn.y > 0. && n.y < .93) { float v = vTp.y/.42, row = floor(v), b = u/.5 + .5*mod(row,2.); float f = fract(b)-.5, e = fract(v) - 2.4*f*f*.6; float near = smoothstep(.6,.12,fwidth(v));
          diffuseColor.rgb *= 1. + near*(.12*(tH(vec2(floor(b),row))-.5) - .24*smoothstep(.22,.0,e)*step(-.2,e)); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lamp;');
  };
  m.customProgramCacheKey = () => 'hh-town' + !!H; return m;
}
/** The ground of the town, engraved like the plates of a watch. */
export function paveMat(): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vTp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vTp; float tH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float tL(float x, float w){ float d = .5-abs(fract(x)-.5), a = fwidth(x); return smoothstep(w+a, w, d)*smoothstep(1.,.2,a); }
      float edge(float d, float w){ float a = fwidth(d); return smoothstep(w+a, w-a*.2, abs(d)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vTp.xz; vec3 ink = vec3(.36,.2,.2), gold = vec3(.86,.57,.2), pale = vec3(.93,.8,.62); vec3 c = diffuseColor.rgb;
        if (vTp.x < 0.) {
          vec2 q = p - vec2(-34.,-18.); float r = length(q), a = atan(q.y,q.x);
          // Rays and rings spread from the first bar, like the sunburst on a dial.
          float ro = 0.; for (int i=-1;i<2;i+=2) ro = max(ro, tL((a*24. + float(i)*sqrt(r)*7.)/6.2831853, clamp(.16/max(r,1.),.001,.05)));
          float ring = tL(r/8.5, .008), slab = tL(r/2.125, .02);
          float cell = tH(vec2(floor(r/2.125), floor((a*24.)/6.2831853 + .5*mod(floor(r/2.125),2.))));
          c *= .9 + .16*cell; c = mix(c, ink, .28*slab); c = mix(c, pale, .42*ro); c = mix(c, gold, .85*ring);
          // Graining: rows of little overlapping circles, as the makers finish what nobody will see.
          vec2 g = p/1.05; g.x += .5*mod(floor(g.y),2.); vec2 f = fract(g)-.5; float pr = length(f); float nearp = smoothstep(.35,.08,fwidth(g.x)+fwidth(g.y)); c *= 1. + nearp*.05*sin(pr*44.);
          float e = min(-9.6 - p.x, 90.); c = mix(c, gold, .8*edge(e-1.2,.09)); c = mix(c, ink, .5*edge(e-1.6,.04));
        } else {
          vec2 g = p/vec2(1.5,1.1); g.x += .5*mod(floor(g.y),2.); float id = tH(floor(g)); c *= .86 + .22*id; c = mix(c, ink, .35*max(tL(g.x,.018), tL(g.y,.024)));
          float w = min(abs(p.x-11.5), min(abs(p.x-39.2), abs(p.x-62.5))); c = mix(c, gold, .55*edge(w-.0,.12));
          vec2 k = p - vec2(43.,20.); float r = length(k); if (r < 13.5 && vTp.y > 5. && vTp.y < 12.) { float a = atan(k.y,k.x); c = mix(c, pale, .5); c = mix(c, ink, .5*tL((a*24.+r*1.4)/6.2831853,.03)); c = mix(c, ink, .5*tL((a*24.-r*1.4)/6.2831853,.03)); c = mix(c, gold, .9*max(edge(r-13.2,.14), edge(r-8.,.08))); }
        }
        diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => 'hh-pave'; return m;
}

// ------------------------------------------------------------ piles of stone
/** Join painted geometry quickly, without welding: flat shaded stone does not need it. */
export function join(list: BufferGeometry[]): BufferGeometry {
  const p = list.map((g) => { const h = g.index ? g.toNonIndexed() : g; if (h !== g) g.dispose(); if (!h.getAttribute('normal')) h.computeVertexNormals(); if (!h.getAttribute('color')) paint(h, '#ffffff'); for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(k)) h.deleteAttribute(k); return h; });
  const r = mergeGeometries(p)!; p.forEach((g) => g.dispose()); return r;
}
let least = 0.004, shade = 0.42;
/** On phones, drop faces too small to see: rod ends, gear flanks, mouldings. */
export const setDetail = (density: number) => { least = density < 1 ? 0.024 : 0.004; shade = density < 1 ? 0.9 : 0.42; };
function strip(g0: BufferGeometry): BufferGeometry {
  if (g0.getAttribute('color')?.getX(0) > 5) return g0; const g = g0.index ? g0.toNonIndexed() : g0; if (g !== g0) g0.dispose(); const P = g.getAttribute('position'), n = P.count / 3, min = n > 90 ? 0.004 : least, a = new Vector3(), b = new Vector3(), c = new Vector3(), keep: number[] = [];
  for (let i = 0; i < n; i++) { a.fromBufferAttribute(P, i * 3); b.fromBufferAttribute(P, i * 3 + 1).sub(a); c.fromBufferAttribute(P, i * 3 + 2).sub(a); if (b.cross(c).length() / 2 > min) keep.push(i); } if (keep.length === n || !keep.length) return g;
  for (const k of Object.keys(g.attributes)) { const s = g.getAttribute(k), z = s.itemSize * 3, src = s.array, o = new Float32Array(keep.length * z); keep.forEach((i, j) => { for (let q = 0; q < z; q++) o[j * z + q] = src[i * z + q]; }); g.setAttribute(k, new BufferAttribute(o, s.itemSize)); } return g;
}
/** Is this part big enough for its shadow to be missed? */
const bulky = (g: BufferGeometry) => { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!, d = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((p, q) => p - q); return d[0] > 0.13 && d[1] > shade && d[2] > 0.9; };
/** Only the first n vertices, the bulky ones, are drawn into the shadow map. */
const shadeWith = (m: Mesh, n: number) => { m.onBeforeShadow = () => m.geometry.setDrawRange(0, n); m.onAfterShadow = () => m.geometry.setDrawRange(0, Infinity); return m; };
export class Stones {
  readonly timed: BufferGeometry[] = []; readonly trim: BufferGeometry[] = []; readonly fixed: BufferGeometry[] = []; readonly bodies: BufferGeometry[] = []; readonly solid: BufferGeometry[] = []; M = new Matrix4();
  place(x: number, y: number, z: number, ry = 0) { this.M.makeRotationY(ry).setPosition(x, y, z); return this; }
  /** One flying stone, made of any number of painted parts. */
  stone(parts: BufferGeometry[], birth: number, fall: number, rest: number) {
    const big: BufferGeometry[] = [], small: BufferGeometry[] = [], bb = new Box3(), pivot = new Vector3(); for (const g of parts) { if (!g.boundingBox) g.computeBoundingBox(); bb.union(g.boundingBox!); (bulky(g) ? big : small).push(strip(g));  } bb.getCenter(pivot).applyMatrix4(this.M); const seed = Math.abs(Math.sin(pivot.x * 12.9898 + pivot.y * 78.233 + pivot.z * 37.719) * 43758.5453) % 1;
    for (const [l, to] of [[big, this.timed], [small, this.trim]] as const) if (l.length) to.push(piece(join(l).applyMatrix4(this.M), { birth, fall, rest, seed, pivot })); }
  stay(...parts: BufferGeometry[]) { for (const g of parts) this.fixed.push(strip(g).applyMatrix4(this.M)); }
  /** Invisible box, solid while the houses stand. */
  body(x: number, y: number, z: number, w: number, h: number, d: number) { this.bodies.push(new BoxGeometry(w, h, d).translate(x, y + h / 2, z).applyMatrix4(this.M)); }
  /** Invisible box, always solid. */
  block(x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) { this.solid.push(at(new BoxGeometry(w, h, d), x, y + h / 2, z, ry).applyMatrix4(this.M)); }
  ramp(a: Vector3, b: Vector3, width: number) { const L = a.distanceTo(b), run = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z), rx = -Math.atan2(b.y - a.y, run); this.solid.push(at(new BoxGeometry(width, 0.3, L + 0.1).translate(0, -0.15, 0), (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, ry, 1, rx).applyMatrix4(this.M)); }
  collide(ctx: WorldContext) { const on: ReturnType<WorldContext['physics']['addGeometry']>[] = []; if (this.solid.length) { const g = ctx.track(join(this.solid)); ctx.physics.addGeometry(g, undefined, { tag: 'stone' }); } if (this.bodies.length) { const g = ctx.track(join(this.bodies)); on.push(ctx.physics.addGeometry(g, undefined, { tag: 'stone' })); } this.solid.length = this.bodies.length = 0; return on; }
  mesh(H: Hours, mat: MeshLambertMaterial): Mesh { const n = this.timed.reduce((a, g) => a + g.getAttribute('position').count, 0), m = chronoMesh(mergeTimed([...this.timed, ...this.trim]), H, mat); this.timed.length = this.trim.length = 0; return shadeWith(m, n); }
  fixedMesh(mat: MeshLambertMaterial): Mesh { const big = this.fixed.filter(bulky), small = this.fixed.filter((g) => !bulky(g)), n = big.reduce((a, g) => a + (g.index ? g.index.count : g.getAttribute('position').count), 0), m = new Mesh(join([...big, ...small]), mat); this.fixed.length = 0; m.castShadow = m.receiveShadow = true; m.userData.noCollide = true; return shadeWith(m, n); }
}

// ------------------------------------------------------------ shapes
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: ColorRepresentation, ry = 0, rx = 0, rz = 0) => paint(at(new BoxGeometry(w, h, d), x, y, z, ry, 1, rx, rz), c);
export const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: ColorRepresentation, n = 10) => paint(at(new CylinderGeometry(r0, r1, h, n), x, y, z), c);
export const lathe = (pts: [number, number][], n: number, c: ColorRepresentation, x = 0, y = 0, z = 0, ph = 0, arc = Math.PI * 2) => paint(new LatheGeometry(pts.map(([a, b]) => new Vector2(a, b)), n, ph, arc).translate(x, y, z), c);
/** An arched opening's outline, foot at y = 0, facing +z. */
export function archShape(w: number, h: number): Shape { const s = new Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r * 0.9); s.quadraticCurveTo(r, h, 0, h); s.quadraticCurveTo(-r, h, -r, h - r * 0.9); s.closePath(); return s; }
export const arch = (w: number, h: number, x: number, y: number, z: number, c: ColorRepresentation | null, k = 1.4, seg = 4): BufferGeometry => { const g = new ShapeGeometry(archShape(w, h), seg).translate(x, y, z); return c === null ? g : k ? paintLit(g, c, k) : paint(g, c); };
export const plate = (s: Shape, depth: number, c: ColorRepresentation, seg = 6) => paint(new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg }).translate(0, 0, -depth / 2), c);
/** Steps with a body under them, from a (low) to b (high), as one stone mass. */
export function flight(a: Vector3, b: Vector3, width: number, c: ColorRepresentation, base: number): BufferGeometry[] {
  const run = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil((b.y - a.y) / 0.31), ry = Math.atan2(b.x - a.x, b.z - a.z), out: BufferGeometry[] = [], d2 = new Color(c).multiplyScalar(0.82);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = a.y + ((b.y - a.y) * (i + 1)) / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; out.push(paint(at(new BoxGeometry(width, y - base, run / n), x, (y + base) / 2, z, ry), C.bone), paint(at(new BoxGeometry(width + 0.12, 0.1, run / n + 0.08), x, y - 0.05, z, ry), i % 2 ? c : d2)); } return out;
}
export function addAttr(g: BufferGeometry, name: string, a: Float32Array, n: number) { g.setAttribute(name, new BufferAttribute(a, n)); return g; }
