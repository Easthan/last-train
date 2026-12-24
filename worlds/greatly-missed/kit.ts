/**
 * One material for the whole house. Every vertex carries a colour and a `kind`, and the shader draws the right
 * surface for it (wood grain, knitting, glaze, wallpaper, brick...), so a room full of things is a handful of draw calls.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, LatheGeometry, Matrix4, Mesh, MeshLambertMaterial, TubeGeometry, Vector2, Vector3, type ColorRepresentation, type Material, type Object3D } from 'three';
import { at, clamp, paint, type WorldContext } from '../../src/core';

/** plain: mottled paint · woodX/Y/Z: grain along that axis · boards: floorboards along z · knit · cloth · glaze: ceramic · tile: checker floor
 *  paperA/B: parlour and hall wallpaper · brick · glow: its own light (colour as given, may be above 1) · metal · paper: old card with fibres · snow · leaf */
export const KIND = { plain: 0, woodX: 1, woodY: 2, woodZ: 3, boards: 4, knit: 5, cloth: 6, glaze: 7, tile: 8, paperA: 9, paperB: 10, brick: 11, glow: 12, metal: 13, paper: 14, snow: 15, rug: 16, skin: 17 } as const;
export type Kind = keyof typeof KIND;

const PARS = /* glsl */ `
varying vec3 vOp; varying vec3 vOn; varying float vK; uniform float ltTime;
float gmH(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float gmN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(gmH(i),gmH(i+vec3(1,0,0)),f.x),mix(gmH(i+vec3(0,1,0)),gmH(i+vec3(1,1,0)),f.x),f.y),mix(mix(gmH(i+vec3(0,0,1)),gmH(i+vec3(1,0,1)),f.x),mix(gmH(i+vec3(0,1,1)),gmH(i+vec3(1,1,1)),f.x),f.y),f.z); }
float gmFade(float s){ return clamp(1.6 - s*2.2, 0., 1.); }
// Returns shade (multiplies colour) in x and height (for the bump) in y. tintv shifts colour.
vec2 gmSurface(float k, vec3 p, vec3 n, float px, inout vec3 col, inout float spec){
  float big = gmN(p*.045)*.5 + gmN(p*.21)*.3 + gmN(p*.9)*.2; float shade = .82 + .36*big; float h = 0.;
  if (k < .5) { float f = gmFade(px*3.); h = gmN(p*3.)*.05*f; shade *= 1. + (gmN(p*3.)-.5)*.16*f; }
  else if (k < 4.5) {
    vec3 q = k < 1.5 ? p.yzx : k < 2.5 ? p.zxy : p.xyz; // grain runs along q.z
    float seam = 0.;
    if (k > 3.5) { float w = 15.; float b = floor(q.x/w), fx = fract(q.x/w)*w; float len = 170.; float zz = q.z + gmH(vec3(b,3.,7.))*len; float e = floor(zz/len), fz = fract(zz/len)*len; float r = gmH(vec3(b,e,1.));
      seam = 1. - smoothstep(.35+px*.5, .7+px, min(fx, w-fx)) * smoothstep(.25+px*.5,.5+px,min(fz,len-fz)); shade *= .74 + .5*r; q += vec3(r*50., 0., r*90.);
      vec2 nail = vec2(min(abs(fx-2.),abs(fx-w+2.)), min(abs(fz-2.4),abs(fz-len+2.4))); float nd = length(nail); if (nd < .55) { col = mix(col, vec3(.10,.09,.09), .8); h -= .1; spec = .5; } }
    float warp = gmN(q*vec3(.09,.09,.018))*9. + gmN(q*vec3(.35,.35,.05))*1.6;
    float ring = sin((length(q.xy + vec2(gmN(vec3(q.z*.012))*18., 9.))*.62 + warp)*2.1)*.5+.5;
    float fib = gmN(q*vec3(3.6,3.6,.16)), fine = gmN(q*vec3(13.,13.,.5));
    float f1 = gmFade(px*1.1), f2 = gmFade(px*4.), f3 = gmFade(px*12.);
    shade *= mix(1., .72 + .5*ring, .55*f1) * (1. + (fib-.5)*.34*f2 + (fine-.5)*.26*f3); col = mix(col, col*vec3(1.1,.93,.78), ring*.5*f1);
    h += (fib*.12*f2 + fine*.05*f3 + ring*.1*f1); if (seam > 0.) { shade *= 1. - seam*.86; h -= seam*.6; } spec = .12 + .12*ring;
  } else if (k < 5.5) { // knitting: rows of V stitches, laid on by the steepest axis
    vec2 u = abs(n.y) > .62 ? p.xz : abs(n.x) > abs(n.z) ? p.zy : p.xy; u *= .62; float f = gmFade(px*1.7); float cx = fract(u.x)-.5; float yy = u.y*1.25 + abs(cx)*1.15; float row = fract(yy)-.5; float cell = gmH(vec3(floor(u.x), floor(yy), 3.));
    float body = (1.-smoothstep(.1,.5,abs(row)))*(1.-smoothstep(.30,.5,abs(cx)))*smoothstep(0.,.10,abs(cx)); float hair = gmN(vec3(u*22.,1.)); shade *= mix(.8, .46 + .72*body + .14*cell + (hair-.5)*.26, f); h = body*.55*f;
  } else if (k < 6.5) { vec2 u = abs(n.y) > .62 ? p.xz : abs(n.x) > abs(n.z) ? p.zy : p.xy; float f = gmFade(px*5.); vec2 w = u*2.6; float a = sin(w.x*6.283)*.5+.5, b = sin(w.y*6.283)*.5+.5, c = step(.5, fract((floor(w.x)+floor(w.y))*.5)); float t = mix(a,b,c); shade *= mix(1., .74+.42*t, f)*(.93+.14*gmN(vec3(u*.6,2.))); h = t*.1*f; }
  else if (k < 7.5) { shade = .94 + .1*big; spec = 1.; }
  else if (k < 8.5) { vec2 u = p.xz/24.; vec2 id = floor(u); vec2 q = fract(u); float e = min(min(q.x,1.-q.x),min(q.y,1.-q.y))*24.; float c = mod(id.x+id.y,2.); float r = gmH(vec3(id,5.)); col = mix(vec3(.80,.78,.66), vec3(.115,.235,.235), c)*(.85+.3*r); float g = 1.-smoothstep(.25+px*.5,.6+px,e); shade = .9+.2*big; float cr = gmN(p*.6+r*40.); shade *= 1.-.25*smoothstep(.012,.0,abs(cr-.5))*gmFade(px*2.); col = mix(col, vec3(.20,.17,.13), g); h = -g*.4; spec = (1.-g)*.8; }
  else if (k < 10.5) { // wallpaper: a climbing plant, drawn by hand, faded by the window
    vec2 u = (abs(n.x) > abs(n.z) ? p.zy : p.xy); float hall = step(9.5,k); float S = mix(34., 28., hall); vec2 q = u/S; float col2 = floor(q.x); q.y += mod(col2,2.)*.5; vec2 c = fract(q)-.5; float id = gmH(vec3(col2,floor(q.y),9.));
    float stem = abs(c.x - .11*sin(c.y*6.283)); float ink = 1.-smoothstep(.010,.016+px/S,stem);
    for (int i=0;i<4;i++){ float fi=float(i); float y=-.375+.25*fi; float sd = mod(fi,2.)*2.-1.; vec2 l = c - vec2(.11*sin(y*6.283)+sd*.13, y+.05); float a = sd*.75; l = mat2(cos(a),-sin(a),sin(a),cos(a))*l; float r = length(l*vec2(1.,2.5)) ; float leaf = 1.-smoothstep(.108,.116+px/S,r); float vein = smoothstep(.004,.010+px/S,abs(l.y)); ink = max(ink, leaf*mix(.55,.95,vein)); }
    float fl = length(c-vec2(-.02,.0)); float an = atan(c.y,c.x); float pet = 1.-smoothstep(.055+.018*cos(an*5.),.062+.018*cos(an*5.)+px/S,fl); float stripe = smoothstep(.485,.49,abs(c.x));
    vec3 base = col, inkc = mix(col*vec3(.60,.72,.66), col*vec3(1.32,1.24,1.05), hall); col = mix(base, inkc, ink*.75); col = mix(col, mix(vec3(.86,.62,.34), vec3(.78,.66,.42), hall), pet*.85); col *= 1.-stripe*.16; float stain = smoothstep(.55,.8,gmN(vec3(u*.02,4.))); col = mix(col, col*vec3(.86,.80,.66), stain); shade = .9+.2*big; h = gmN(p*2.)*.03*gmFade(px*2.); }
  else if (k < 11.5) { vec2 u = abs(n.y) > .62 ? p.xz : abs(n.x) > abs(n.z) ? p.zy : p.xy; u /= vec2(9.,3.6); float row = floor(u.y); u.x += mod(row,2.)*.5; vec2 id = floor(u); vec2 q = fract(u); vec2 e = min(q,1.-q)*vec2(9.,3.6); float m = 1.-smoothstep(.16,.36+px,min(e.x,e.y)); float r = gmH(vec3(id,2.)); shade *= .72+.5*r; col = mix(col, col*vec3(1.2,.9,.8), r); col = mix(col, vec3(.16,.13,.12), m*.85); h = (1.-m)*.4 + gmN(p*2.)*.1*gmFade(px*2.); }
  else if (k < 12.5) { shade = 1.; }
  else if (k < 13.5) { float br = gmN(p*vec3(.6,9.,.6)); shade = .84+.22*big+(br-.5)*.16*gmFade(px*8.); spec = 1.6; float pat = smoothstep(.56,.78,gmN(p*.14+7.)); col = mix(col, col*vec3(.62,.70,.60), pat*.55); }
  else if (k < 14.5) { float fibr = gmN(p*vec3(5.,5.,5.)); shade = .86+.24*big + (fibr-.5)*.12*gmFade(px*5.); col = mix(col, col*vec3(.90,.80,.62), smoothstep(.55,.85,gmN(p*.11+3.))*.7); }
  else if (k < 15.5) { shade = .93+.12*big; h = gmN(p*.5)*.5+gmN(p*2.4)*.12*gmFade(px*2.4); col += vec3(1.4,1.5,1.7)*step(.992,gmH(floor(p*7.)))*gmFade(px*7.)*.5; }
  else if (k < 16.5) { float f = gmFade(px*1.4); float t = gmN(p*vec3(1.7,.3,1.7)); float t2 = gmN(p*vec3(5.,.6,5.)); shade *= mix(.92, .58+.6*t+.3*t2, f); h = t*.5*f+t2*.12*gmFade(px*5.); }
  else { shade = .9+.2*big; float por = gmN(p*2.2); shade *= 1.+(por-.5)*.10*gmFade(px*2.2); float wr = sin(p.y*1.1+gmN(p*.35)*7.); h = wr*.05+por*.05*gmFade(px*2.2); col = mix(col, col*vec3(1.12,.84,.76), smoothstep(.45,.8,gmN(p*.12+2.))*.6); }
  return vec2(shade,h);
}`;

export type HouseMaterial = MeshLambertMaterial;
/** opts.fur etc. are not here on purpose: use one of these for nearly everything. */
export function houseMaterial(o: { side?: 0 | 1 | 2; sway?: boolean } = {}): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, side: o.side ?? 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; varying vec3 vOp; varying vec3 vOn; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vOp = position; vOn = normal; vK = aK;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#ifndef USE_FOG\n#endif').replace('void main() {', `${PARS.replace('uniform float ltTime;', '')}
      void main() { float gmSpec = 0.; float gmPx = max(length(dFdx(vOp)), length(dFdy(vOp))); vec3 gmCol = vec3(1.); vec2 gmS = vec2(1.,0.);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        gmCol = diffuseColor.rgb; gmS = gmSurface(vK, vOp, normalize(vOn), gmPx, gmCol, gmSpec); diffuseColor.rgb = gmCol * gmS.x;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 dh = clamp(vec2(dFdx(gmS.y), dFdy(gmS.y)), -.6, .6); vec3 gr = sign(det)*(dh.x*r1 + dh.y*r2); vec3 bn = abs(det)*normal - gr; if (dot(bn,bn) > 1e-12) normal = normalize(mix(normal, normalize(bn), .8)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vK > 11.5 && vK < 12.5) { totalEmissiveRadiance += gmCol; diffuseColor.rgb = vec3(0.); }`)
      .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
        if (gmSpec > 0.) { vec3 V = normalize(vViewPosition); vec3 Rv = reflect(-V, normal); vec3 Rw = normalize(transpose(mat3(viewMatrix))*Rv); float fr = pow(1.-saturate(dot(normal,V)), 4.); float sunS = pow(max(dot(Rw, ltSunDir),0.), 60.);
          vec3 envc = mix(ltHorizon, ltZenith, smoothstep(-.1,.8,Rw.y)) * (.75+.5*smoothstep(.2,.9,gmN(Rw*3.2))); 
          if (gmSpec > 1.2) outgoingLight = mix(outgoingLight*.55, gmCol*envc*1.5, .62) + ltSunColor*sunS*1.4*gmCol; else outgoingLight += gmSpec*(envc*(.05+.5*fr) + ltSunColor*sunS*.55); }
        #endif
        #include <opaque_fragment>`);
  };
  const key = `gm-house-${o.side ?? 0}`; m.customProgramCacheKey = () => key; return m;
}

export interface Piece { g: BufferGeometry; color: ColorRepresentation | ((p: Vector3, n: Vector3, out: Color) => void); kind: Kind }
/** Join pieces, keeping index, colour and kind. */
export function join(list: Piece[]): BufferGeometry {
  let nv = 0, ni = 0; for (const { g } of list) { if (!g.getAttribute('normal')) g.computeVertexNormals(); nv += g.getAttribute('position').count; ni += g.index ? g.index.count : g.getAttribute('position').count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3), K = new Float32Array(nv), I = new Uint32Array(ni); let v = 0, i = 0;
  for (const { g, color, kind } of list) {
    const p = g.getAttribute('position') as BufferAttribute, n = g.getAttribute('normal') as BufferAttribute; if (!g.getAttribute('color')) paint(g, color); const c = g.getAttribute('color') as BufferAttribute;
    P.set(p.array as Float32Array, v * 3); N.set(n.array as Float32Array, v * 3); Cc.set(c.array as Float32Array, v * 3); K.fill(KIND[kind], v, v + p.count);
    if (g.index) for (let k = 0; k < g.index.count; k++) I[i++] = g.index.getX(k) + v; else for (let k = 0; k < p.count; k++) I[i++] = k + v; v += p.count; g.dispose();
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('color', new BufferAttribute(Cc, 3)); g.setAttribute('aK', new BufferAttribute(K, 1)); g.setIndex(new BufferAttribute(I, 1)); return g;
}
/** Collects still things in world coordinates and turns them into few meshes, split into cells so they can be culled. */
export class Batch {
  private cells = new Map<string, Piece[]>();
  constructor(readonly cell = 160) {}
  /** solid: false for things to look at only (no collision). key: force pieces together. */
  add(g: BufferGeometry, color: Piece['color'], kind: Kind = 'plain', o: { solid?: boolean; tag?: string; key?: string } = {}): this {
    g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new Vector3()), k = `${o.solid === false ? 'n' : 's'}|${o.tag ?? 'wood'}|${o.key ?? `${Math.floor(c.x / this.cell)},${Math.floor(c.y / this.cell)},${Math.floor(c.z / this.cell)}`}`;
    let l = this.cells.get(k); if (!l) this.cells.set(k, (l = [])); l.push({ g, color, kind }); return this;
  }
  /** target.solid makes a mesh solid: pass ctx or a stream chunk. */
  async build(target: { solid(o: Object3D, opts?: { tag?: string }): unknown }, parent: Group, mat: Material, breathe: () => Promise<void>, shadow = true): Promise<void> {
    for (const [k, l] of this.cells) { const m = new Mesh(join(l), mat); m.castShadow = m.receiveShadow = shadow; m.matrixAutoUpdate = false; parent.add(m); const [s, tag] = k.split('|'); if (s === 's') target.solid(m, { tag }); await breathe(); } this.cells.clear();
  }
}

/** A box with soft edges. Centre at the origin. */
export function rbox(w: number, h: number, d: number, r = 0.3, seg = 1): BufferGeometry {
  r = Math.min(r, w / 2, h / 2, d / 2); const n = 1 + 2 * seg, g = new BoxGeometry(w, h, d, n, n, n), P = g.getAttribute('position'), N = g.getAttribute('normal'), half = [w / 2, h / 2, d / 2], v = [0, 0, 0], c = [0, 0, 0];
  // Move grid lines to the corners' start, then push out round the inner box.
  for (let i = 0; i < P.count; i++) { v[0] = P.getX(i); v[1] = P.getY(i); v[2] = P.getZ(i); const size = [w, h, d];
    for (let a = 0; a < 3; a++) { const t = Math.round((v[a] / size[a] + 0.5) * n), e = t <= seg ? -half[a] + (r * t) / seg : half[a] - (r * (n - t)) / seg; v[a] = e; c[a] = clamp(e, -half[a] + r, half[a] - r); }
    let dx = v[0] - c[0], dy = v[1] - c[1], dz = v[2] - c[2]; const l = Math.hypot(dx, dy, dz); if (l > 1e-6) { dx /= l; dy /= l; dz /= l; P.setXYZ(i, c[0] + dx * r, c[1] + dy * r, c[2] + dz * r); const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i); const inner = (Math.abs(dx) > 0.01 ? 1 : 0) + (Math.abs(dy) > 0.01 ? 1 : 0) + (Math.abs(dz) > 0.01 ? 1 : 0); if (inner > 1) N.setXYZ(i, dx, dy, dz); else N.setXYZ(i, nx, ny, nz); } else P.setXYZ(i, v[0], v[1], v[2]); }
  g.deleteAttribute('uv'); return g;
}
/** Turned on a lathe: pairs of [radius, height] from the bottom up. */
export const turned = (pts: [number, number][], seg = 32) => { const g = new LatheGeometry(pts.map(([r, y]) => new Vector2(Math.max(r, 0.0001), y)), seg); g.deleteAttribute('uv'); return g; };
/** Tube through points. */
export const cord = (pts: [number, number, number][], r: number, seg = 24, sides = 8, closed = false) => { const g = new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), closed, 'centripetal'), seg, r, sides, closed); g.deleteAttribute('uv'); return g; };
/** Straight box between corners: x0,x1,y0,y1,z0,z1. */
export const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0) => { const g = r ? rbox(x1 - x0, y1 - y0, z1 - z0, r) : new BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.deleteAttribute('uv'); return g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
/** Place: position, turn, scale. Same as core's at(). */
export const put = at;
export const mat4 = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

/** What the rooms hand to one another. */
export interface House {
  ctx: WorldContext;
  /** The house material, and a two-sided one for cloth, petals and paper. */
  mat: MeshLambertMaterial; matBoth: MeshLambertMaterial;
  /** True once the ticket is back in her hand. */
  awake: () => boolean;
  /** Has this missed thing been told it is found? */
  found: (id: 'mitten' | 'umbrella' | 'cup' | 'letter' | 'ticket') => boolean;
  low: boolean;
}
/** What each room file returns. update gets the player's feet in world coordinates. */
export interface Part {
  /** Everything drawn; hidden when out of sight. */
  group: Group;
  update?(dt: number, t: number, player: Vector3): void;
}
