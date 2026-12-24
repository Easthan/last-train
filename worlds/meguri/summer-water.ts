/** Printed water: one opaque material for pool, river and falls, with combed lines, clawed foam and foam on every shore; plus crests and spray. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, IcosahedronGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { merge, paint, rng, type V3 } from '../../src/core';
import { limb, U } from './look';

const NOISE = `float wH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float wN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y); }`;
/** wuv: metres across, metres along the flow, metres to the shore, kind (0 river, 1 fall, 2 pool: along = distance from the plunge). */
export function waterMaterial() {
  const m = new MeshLambertMaterial({ color: '#ffffff', side: DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT: U.uT, cA: { value: new Color('#17466a') }, cB: { value: new Color('#2b7f97') }, cC: { value: new Color('#9fd3cf') }, cF: { value: new Color('#f6f8ee') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wuv; varying vec4 vW; uniform float uT;').replace('#include <begin_vertex>', 'vec3 transformed = position; vW = wuv; if (wuv.w < .5) transformed.y += .07*sin(wuv.y*.9 - uT*3.2 + wuv.x*.7);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vW; uniform float uT; uniform vec3 cA, cB, cC, cF;\n${NOISE}`).replace('#include <color_fragment>', `{
      float u = vW.x, v = vW.y, sh = vW.z; vec3 c; float px = fwidth(v) + fwidth(u);
      if (vW.w > 1.5) { // pool: rings spreading from the fall, scalloped like fish scales
        float t = uT*.55; float sc = abs(sin(u*5.0))*1.1; float n = wN(vec2(u*3., v*.2)); float r = v*.42 - t - sc*.22 + n*.5; float f = fract(r); float near = 1.-smoothstep(3.,17.,v);
        c = mix(cA, cB, smoothstep(.25,.95,f)*.65 + .15); float ln = smoothstep(.0,.05+px*.4,f)*(1.-smoothstep(.10+.24*near,.15+.24*near+px*.4,f)); c = mix(c, mix(cC,cF,near), ln*(.35+.65*near)); 
        float lace = smoothstep(.60,.66, wN(vec2(u*9., v*1.5-uT*1.3))*.6+wN(vec2(u*22.,v*3.1-uT*1.9))*.4 + near*.34 - .16); c = mix(c, cF, lace*step(v,13.));
      } else {
        float st = vW.w, sp = mix(3.2, 10.5, st), q = v - uT*sp;
        float n = wN(vec2(u*.42, q*.10)), n2 = wN(vec2(u*1.3+4., q*.23));
        c = mix(cA, cB, smoothstep(.42,.50, n*.65+n2*.35));
        // combed lines, following the stream round its own eddies
        float l = fract(u*mix(.95,1.5,st) + n*mix(2.4,1.2,st)); float wd = mix(.10,.24,st)*(.35+n2*1.1); float comb = smoothstep(0.,.04+px*.3,l)*(1.-smoothstep(wd,wd+.05+px*.3,l)); c = mix(c, cC, comb*(1.-.55*smoothstep(.25,1.4,px)));
        // claws: foam fronts with hooked fingers
        float fing = abs(sin(u*2.1 + n*3.)); float k = fract(q*mix(.085,.055,st) + .22*sin(u*.8+n2*2.) - fing*mix(.10,.17,st)); float body = mix(.17,.34,st);
        float foam = smoothstep(0.,.012+px*.05,k)*(1.-smoothstep(body*(.55+.6*n2),body*(.55+.6*n2)+.02+px*.05,k)); float outl = smoothstep(.955,.985,k); c = mix(c, cA*.55, outl*(1.-st)*.8); c = mix(c, cF, foam*(1.-.35*smoothstep(.2,.9,px)*(1.-st)));
        float drops = step(.80, wN(vec2(u*3.6, q*1.7)))*smoothstep(.0,.3,.5-abs(k-body-.12)*2.4); c = mix(c, cF, drops*.9);
        if (st > .5) { if (sh < .75*wN(vec2(u*1.6, q*.35))+.25*wN(vec2(u*6.,q*1.1))) discard; float tear = wN(vec2(u*2.3, q*.13)); if (tear > .80) discard; float hair = smoothstep(.55,.62, wN(vec2(u*7.5, q*.22))); c = mix(c, cF, .12 + .75*hair); }
      }
      if (vW.w < .5 || vW.w > 1.5) { float w = .30 + .28*wN(vec2(v*1.1+u*.7, uT*.7)) ; float e = 1.-smoothstep(w,w+.05,sh); float e2 = smoothstep(w+.22,w+.26,sh)*(1.-smoothstep(w+.36,w+.40,sh)); c = mix(c, cF, max(e, e2*.55)); }
      diffuseColor.rgb = c; }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*.10;'); };
  m.customProgramCacheKey = () => 'meg-summer-water'; return m;
}
export interface Ribbon { p: V3; side: V3; w: number; kind: number }
/** A ribbon of water. depth(x,y,z) says how far below the surface the ground is, for foam at the shore. */
export function ribbon(rows: Ribbon[], across: number, depth?: (x: number, y: number, z: number) => number, bulge = 0, v0 = 0): BufferGeometry {
  const P: number[] = [], W: number[] = [], I: number[] = []; let v = v0; rows.forEach((r, j) => { if (j) v += Math.hypot(r.p[0] - rows[j - 1].p[0], r.p[1] - rows[j - 1].p[1], r.p[2] - rows[j - 1].p[2]); for (let i = 0; i <= across; i++) { const t = (i / across) * 2 - 1, u = t * r.w, x = r.p[0] + r.side[0] * u, y = r.p[1] + r.side[1] * u + bulge * (1 - t * t), z = r.p[2] + r.side[2] * u; P.push(x, y, z); W.push(u, v, depth ? Math.max(0, depth(x, y, z)) : r.w * (1 - Math.abs(t)), r.kind); } });
  const n = across + 1; for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < across; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; I.push(a, c, b, b, c, d); } return finish(P, W, I);
}
const finish = (P: number[], W: number[], I: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('wuv', new BufferAttribute(new Float32Array(W), 4)); g.setIndex(I); g.computeVertexNormals(); const N = g.getAttribute('normal'); for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); return g; };
/** Still water with rings going out from (cx,cz). */
export function pool(cx: number, cz: number, y: number, reach: (a: number) => number, rings: number, seg: number, depth: (x: number, y: number, z: number) => number): BufferGeometry {
  const P: number[] = [], W: number[] = [], I: number[] = []; for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, r = (0.02 + 0.98 * (j / rings)) * reach(a), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; P.push(x, y, z); W.push(a, r, Math.max(0, depth(x, y, z)), 2); } for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; I.push(a, c, b, b, c, d); } return finish(P, W, I);
}
export function mergeWater(list: BufferGeometry[]): BufferGeometry { let nv = 0, ni = 0; for (const g of list) { nv += g.getAttribute('position').count; ni += g.index!.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), W = new Float32Array(nv * 4), I = new Uint32Array(ni); let a = 0, b = 0; for (const g of list) { P.set(g.getAttribute('position').array, a * 3); N.set(g.getAttribute('normal').array, a * 3); W.set(g.getAttribute('wuv').array, a * 4); const x = g.index!.array; for (let i = 0; i < x.length; i++) I[b + i] = x[i] + a; a += g.getAttribute('position').count; b += x.length; g.dispose(); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('wuv', new BufferAttribute(W, 4)); g.setIndex(new BufferAttribute(I, 1)); return g; }

/** One drawn wave: a leaning wall that ends in a comb of hooked fingers. About 1 m high, breaking towards +Z. */
function crestShape(): BufferGeometry {
  const R = rng('crest'), P: number[] = [], C: number[] = [], I: number[] = [], nx = 6, nt = 7, curl = (t: number): [number, number] => { const a = -0.5 + t * 2.5; return [Math.sin(a) * 0.52 - 0.1 + t * 0.15, 0.42 - Math.cos(a) * 0.55 + t * 0.12]; }, cols = ['#17466a', '#235f80', '#17466a', '#2b7f97', '#9fd3cf', '#2b7f97', '#f6f8ee', '#f6f8ee'].map((c) => new Color(c));
  for (let j = 0; j <= nt; j++) for (let i = 0; i <= nx; i++) { const u = (i / nx) * 2 - 1, k = Math.sqrt(1 - u * u * 0.92), [z, y] = curl((j / nt) * (0.45 + 0.55 * k)); P.push(u * 1.25, y * k - 0.12, z * k - 0.3 * u * u); const c = cols[j]; C.push(c.r, c.g, c.b); } for (let j = 0; j < nt; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); const parts = [g];
  for (let i = 0; i < 6; i++) { const u = (i / 5) * 1.7 - 0.85, k = Math.sqrt(1 - u * u * 0.92), [z, y] = curl(0.45 + 0.55 * k), L = (0.2 + 0.14 * R()) * (0.5 + k * 0.6), X = u * 1.25, Y = y * k - 0.12, Z = z * k - 0.3 * u * u; parts.push(limb([[X, Y, Z - 0.05], [X + 0.03, Y - L * 0.25, Z + L * 0.6], [X + 0.02 * i - 0.06, Y - L * 0.95, Z + L * 0.55], [X - 0.02, Y - L * 1.05, Z + L * 0.2]], 0.09, 0.018, '#f6f8ee', 3, i)); }
  return merge(parts);
}
export function crests(places: { p: V3; ry: number; s: number }[]): InstancedMesh {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT: U.uT }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed = position; float cP = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98,78.23)))*437.5)*6.283; float cK = .5+.5*sin(uT*1.5+cP); transformed.y = (transformed.y+.12)*(.25+.85*cK)-.14; transformed.z += (cK-.5)*.7 + transformed.y*.25*cK; transformed.x *= .85+.2*cK;`); }; m.customProgramCacheKey = () => 'meg-summer-crest'; return instances(crestShape(), m, places);
}
/** Spray as a printer would cut it: round white puffs that swell and go. */
export function spray(places: { p: V3; ry: number; s: number }[]): InstancedMesh {
  const m = new MeshLambertMaterial({ color: '#f3f8f0', emissive: '#b8d6d2', emissiveIntensity: 0.22 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT: U.uT }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `float cP = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.98,37.7,78.23)))*437.5); float cT = fract(uT*(.32+.2*cP)+cP); vec3 transformed = position * sin(cT*3.1416)*(.6+.5*cP); transformed += vec3((cP-.5)*1.6*cT, 2.6*cT - 2.2*cT*cT, 1.5*cT);`); }; m.customProgramCacheKey = () => 'meg-summer-spray'; return instances(paint(new IcosahedronGeometry(0.5, 1), '#ffffff'), m, places);
}
function instances(g: BufferGeometry, m: MeshLambertMaterial, places: { p: V3; ry: number; s: number }[]) { const im = new InstancedMesh(g, m, places.length), M = new Matrix4(), Q = new Quaternion(), Y = new Vector3(0, 1, 0); places.forEach((o, i) => im.setMatrixAt(i, M.compose(new Vector3(...o.p), Q.setFromAxisAngle(Y, o.ry), new Vector3(o.s, o.s, o.s)))); im.computeBoundingSphere(); im.boundingSphere!.radius += 4; im.userData.noCollide = true; return im; }
