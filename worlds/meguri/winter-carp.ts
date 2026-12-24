/** The one under the ice: a carp cut like a print, and the river-dragon it becomes. One body, bent in the vertex shader. */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Object3D, SphereGeometry, Vector3, type IUniform } from 'three';
import type { WorldContext } from '../../src/core';
import { CX, CZ } from './layout';
import type { Mats } from './look';

const TAU = Math.PI * 2, PERIOD = 72, LAKE_A = (312 / 180) * Math.PI;
/** Where the dragon's path runs, by angle round the mountain. Kept in step with DPATH below. */
const path = (a: number, t: number, o: Vector3) => { const k = Math.cos(a - LAKE_A) - 1, dip = Math.exp(5.5 * k), r = 338 + 26 * Math.sin(a * 2 + 0.6) - 76 * dip + 6.5 * Math.sin(a * 17 - t * 0.5), y = 118 + 34 * Math.sin(2 * a + 2.72) - 72 * dip + 5.5 * Math.sin(a * 11 + t * 0.35); return o.set(CX + r * Math.cos(a), y, CZ + r * Math.sin(a)); };
const DPATH = /* glsl */ `vec3 dPath(float a, float t){ float k = cos(a - ${LAKE_A.toFixed(6)}) - 1., dip = exp(5.5*k); float r = 338. + 26.*sin(a*2.+.6) - 76.*dip + 6.5*sin(a*17.-t*.5); float y = 118. + 34.*sin(2.*a+2.72) - 72.*dip + 5.5*sin(a*11.+t*.35); return vec3(${CX.toFixed(1)} + r*cos(a), y, ${CZ.toFixed(1)} + r*sin(a)); }`;
const headA = (t: number) => ((t / PERIOD) % 1) * TAU + LAKE_A - 1.6;
/** Where its head is. */
export function dragonAt(t: number, out: Vector3): Vector3 { return path(headA(t), t, out); }

interface Shape { L: number; w(t: number): number; h(t: number): number; rings: number; round: number; fins: Fin[]; whiskers: { s: number; x: number; y: number; out: number; len: number; drop: number; tip?: number }[]; eyes: { s: number; x: number; y: number; r: number } }
/** A fin is a sheet from a root line on the body, trailing out and back. */
interface Fin { a: [number, number, number]; b: [number, number, number]; out: [number, number, number]; spread: number; nu: number; nv: number; ph: number }
function build(S: Shape): BufferGeometry {
  const P: number[] = [], A: number[] = [], K: number[] = [], N: number[] = [], I: number[] = [], put = (x: number, y: number, s: number, al: number, ar: number, kind: number, fl: number, n: [number, number, number]) => { P.push(x, y, s); A.push(al, ar); K.push(kind, fl); N.push(...n); return P.length / 3 - 1; };
  const { L, rings: R, round: M } = S; const o = P.length / 3;
  for (let i = 0; i <= R; i++) { const t = i === 0 ? 0 : Math.pow(i / R, 1.15), q = i === 0 ? 0.02 : 1, w = S.w(t) * q, h = S.h(t) * q; for (let j = 0; j <= M; j++) { const th = (j / M) * TAU, c = Math.sin(th), d = Math.cos(th), y = d > 0 ? d * h : d * h * 0.8; put(c * w, y + (d > 0.7 ? h * 0.12 * (d - 0.7) : 0), t * L, t, j / M, 0, 0, [c, d, i < 3 ? -0.8 : 0]); } }
  for (let i = 0; i < R; i++) for (let j = 0; j < M; j++) { const a = o + i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  for (const f of S.fins) { const b0 = P.length / 3; for (let v = 0; v <= f.nv; v++) for (let u = 0; u <= f.nu; u++) { const p = u / f.nu, q = v / f.nv, e = (p - 0.5) * f.spread * q, edge = 1 - 0.16 * Math.abs(Math.sin(p * 9.4 + f.ph)) * q, ln = q * edge * (0.72 + 0.28 * Math.sin((0.15 + 0.85 * p) * Math.PI)); put(f.a[1] + (f.b[1] - f.a[1]) * p + f.out[0] * ln, f.a[2] + (f.b[2] - f.a[2]) * p + f.out[1] * ln + 0.12 * L * 0.05 * Math.sin(q * 3) * 0, f.a[0] + (f.b[0] - f.a[0]) * p + f.out[2] * ln + e, p, q, 1, q * q + f.ph * 10, [f.out[1] !== 0 && Math.abs(f.out[1]) > Math.abs(f.out[0]) ? 1 : 0, Math.abs(f.out[0]) >= Math.abs(f.out[1]) ? 1 : 0, 0]); } for (let v = 0; v < f.nv; v++) for (let u = 0; u < f.nu; u++) { const a = b0 + v * (f.nu + 1) + u, b = a + 1, c = a + f.nu + 1, d = c + 1; I.push(a, b, c, b, d, c); } }
  for (const w of S.whiskers) for (const k of [-1, 1]) { const b0 = P.length / 3, n = 16, r = 0.006 * L * 0.7; let ex = 0, ey = 0, es = 0; for (let i = 0; i <= n; i++) { const q = i / n, wd = r * (1 - q * 0.8); ex = k * (w.x + w.out * Math.sin(Math.min(1, q * 1.5) * 1.57)); ey = w.y - w.drop * Math.sin(q * 2.6); es = w.s + w.len * (q * q * 0.85 + q * 0.15) - w.out * 0.35 * Math.sin(q * 3.1); put(ex, ey + wd, es, q, 0, 3, q * q, [0, 1, 0]); put(ex + k * wd, ey - wd, es, q, 1, 3, q * q, [k, 0, 0]); put(ex - k * wd, ey - wd, es, q, 1, 3, q * q, [-k, 0, 0]); } for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = b0 + i * 3 + j, b = b0 + i * 3 + ((j + 1) % 3); I.push(a, b, a + 3, b, b + 3, a + 3); } if (w.tip) ball(ex, ey, es, w.tip, 1); }
  function ball(x: number, y: number, s: number, r: number, fl: number) { const g = new SphereGeometry(r, 9, 7), p = g.getAttribute('position'), b0 = P.length / 3; for (let i = 0; i < p.count; i++) put(x + p.getX(i), y + p.getY(i), s + p.getZ(i), p.getY(i) / r, p.getZ(i) / r, 2, fl, [p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r]); for (const q of g.index!.array) I.push(b0 + q); g.dispose(); }
  for (const k of [-1, 1]) ball(k * S.eyes.x, S.eyes.y, S.eyes.s, S.eyes.r, 0);
  const g = new BufferGeometry(), F = (x: number[], k: number) => new BufferAttribute(new Float32Array(x), k); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('aU', F(A, 2)); g.setAttribute('aK', F(K, 2)); g.setIndex(I); return g;
}
export interface FishU extends Record<string, IUniform> { uFT: { value: number }; uCurve: { value: number }; uPh: { value: number }; uLum: { value: number }; uDark: { value: number }; uSwim: { value: number }; uHead: { value: number }; uGrowth: { value: number }; uAlpha: { value: number } }
function skin(kind: 'carp' | 'dragon', L: number, scales: [number, number], sheet: number): { m: MeshBasicMaterial; u: FishU } {
  const u: FishU = { uFT: { value: 0 }, uCurve: { value: 0 }, uPh: { value: 0 }, uLum: { value: 1 }, uDark: { value: 0 }, uSwim: { value: 1 }, uHead: { value: 0 }, uGrowth: { value: 1 }, uAlpha: { value: 1 } }, m = new MeshBasicMaterial({ side: DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aU, aK; varying vec2 vA, vK; varying vec3 vFN, vFW; varying float vS; uniform float uFT,uCurve,uPh,uSwim,uHead,uGrowth; ${kind === 'dragon' ? DPATH : ''}`)
      .replace('#include <begin_vertex>', `vA = aU; vK = vec2(aK.x, fract(aK.y*.999)); float ph = floor(aK.y*.1); float s = position.z; vS = s; vec3 of = vec3(position.xy, 0.); float L = ${L.toFixed(1)}; vec2 aW = aK.x > 1.5 ? vec2(0.) : aU; float fl = aK.x > .5 ? (aK.x < 1.5 ? aU.y*aU.y : aK.y) : 0.;
        of.y += fl * L*${kind === 'carp' ? '.02' : '.022'} * sin(uFT*1.7 - s*${(kind === 'carp' ? 14 : 34).toFixed(1)}/L + aW.x*2.4 + ph); of.x += fl * L*.012 * sin(uFT*1.3 - s*${(kind === 'carp' ? 11 : 40).toFixed(1)}/L + aW.x*3. + ph*2.); vec3 transformed;
        ${kind === 'carp' ? `float c = abs(uCurve) < 1e-4 ? 1e-4 : uCurve; float d = s - L*.38; float th = c*d; float q = s/L; float wv = uSwim*L*(.008 + .055*q*q)*sin(uPh - q*5.2); float dw = uSwim*L*(.055*2.*q*sin(uPh-q*5.2) - 5.2*(.008+.055*q*q)*cos(uPh-q*5.2))/L; float tt = th; vec2 ce = vec2((1.-cos(th))/c, -sin(th)/c); vec2 rt = vec2(cos(tt), sin(tt)); vec2 tn = vec2(sin(tt), -cos(tt)); vec2 rr = normalize(rt - tn*dw); vec2 xz = ce + rt*wv + rr*of.x; transformed = vec3(xz.x, of.y, xz.y); vFN = normalize(vec3(rr.x*normal.x, normal.y, rr.y*normal.x));`
      : `float a = uHead - s*uGrowth/300.; vec3 c0 = dPath(a, uFT), c1 = dPath(a + .012, uFT); a -= (0.); vec3 T = normalize(c1 - c0); vec3 S = normalize(cross(T, vec3(0.,1.,0.))); vec3 Up = cross(S, T); float ro = .35*sin(s*.045 - uFT*.6); vec3 S2 = S*cos(ro)+Up*sin(ro); Up = Up*cos(ro)-S*sin(ro); transformed = c0 + S2*of.x + Up*of.y; vFN = normalize(S2*normal.x + Up*normal.y + T*(-normal.z));`}
        vFW = (modelMatrix*vec4(transformed,1.)).xyz; vFN = normalize(mat3(modelMatrix)*vFN);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vA, vK; varying vec3 vFN, vFW; varying float vS; uniform float uLum,uDark,uFT,uAlpha;
      float fH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float fNn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fH(i),fH(i+vec2(1,0)),f.x),mix(fH(i+vec2(0,1)),fH(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <opaque_fragment>', `
      vec3 ivory = vec3(.96,.93,.84), indigo = vec3(.05,.11,.27), gold = vec3(1.,.70,.30), verm = vec3(.85,.16,.07); vec3 col; float glowK = 0.; float al = vA.x, ar = vA.y; float up = cos(ar*6.2831853);
      if (vK.x < .5) {
        // Scales: overlapping discs in staggered rows, each with an inked rim and an inner line, as they are cut for printing.
        vec2 q = vec2(al*${scales[0].toFixed(1)}, ar*${scales[1].toFixed(1)}); float rim = 0., inner = 0., tone = 0.; vec2 id = vec2(0.); for (int i = 1; i >= -1; i--) { float row = floor(q.x) + float(i); float off = .5*mod(row,2.); float cy = floor(q.y + off) + .5 - off; vec2 d = vec2(q.x - row, (q.y - cy)*1.25); float r = length(d); if (d.x > -.35 && r < 1.02) { rim = smoothstep(.74,.88,r); inner = smoothstep(.09,.0,abs(r-.5)); tone = 1.-r; id = vec2(row, cy); break; } }
        float headK = smoothstep(.115,.095, al), blot = smoothstep(.44,.50, fNn(vec2(al*${kind === 'carp' ? '7.' : '26.'}, abs(up)*1.4+2.))*.7 + .3*fNn(vec2(al*31., ar*9.)) + .10*up${kind === 'dragon' ? ' + .05' : ''}); blot *= smoothstep(${kind === 'carp' ? '-.35,.25' : '-.95,-.45'},up)*(1.-headK*.6);
        col = mix(ivory, indigo*1.5, blot); float sc = (1.-headK)*smoothstep(.985,.9,al); col = mix(col, mix(gold, indigo, .55-.5*blot), rim*.95*sc); col = mix(col, mix(indigo, gold, blot), inner*.4*sc); col *= 1. + .28*tone*sc;
        // Face: gill line, brow, mouth.
        float gill = smoothstep(.006,.0,abs(al - .112 - .012*cos(ar*6.283)))*step(-.8,up); col = mix(col, indigo, gill*.9); float crown = smoothstep(.05,.035, length(vec2((al-.052)*1.0, (abs(up)>.0 && up>0. ? sin(ar*6.2831853)*.045 : 1.)))); col = mix(col, verm, crown); col = mix(col, indigo, smoothstep(.012,.004,al)*.8);
        col *= mix(.5, 1., smoothstep(-1.,.4,up)); ${kind === 'dragon' ? 'col = mix(col, gold*1.1, smoothstep(-.72,-.86,up)*sc*.55*step(.35, abs(fract(al*75.)-.5)*2.)); ' : ''} glowK = .3*rim*sc + .3*blot*inner; ${kind === 'carp' ? 'col += gold*(rim*.5+inner*.35)*sc*(.4+.6*blot)*.6;' : ''} 
      } else if (vK.x < 1.5) { float ray = abs(fract(al*${sheet.toFixed(1)}) - .5)*2.; col = mix(ivory, vec3(.42,.66,.90), smoothstep(.1,1.,ar)); col = mix(col, indigo, smoothstep(.72,.95,ray)*.65); col = mix(col, gold, smoothstep(.9,1.,ar)*.7 + smoothstep(.12,.0,ar)*.4); col *= .72 + .3*ar; glowK = .15; }
      else if (vK.x < 2.5) { col = mix(vec3(1.,.55,.16)*2.6, vec3(1.,.9,.6)*3.4, smoothstep(.2,.9, abs(vA.y))); glowK = 1.; }
      else { col = mix(ivory, gold, al); glowK = .4; }
      #ifdef USE_FOG
      vec3 V = normalize(cameraPosition - vFW); vec3 N = vFN*sign(dot(vFN,V)+.0001); float li = .42 + .75*pow(clamp(dot(vFN,ltSunDir)*.5+.5,0.,1.),1.6); vec3 lit = col*mix(li*mix(vec3(.55,.68,1.), vec3(1.), .45), vec3(1.), glowK); lit += ltHorizon*pow(1.-clamp(dot(N,V),0.,1.),2.5)*.55;
      #else
      vec3 lit = col;
      #endif
      lit *= uLum; lit = mix(lit, vec3(.004,.018,.045), uDark);
      ${kind === 'carp' ? 'float dp = clamp((20.95 - vFW.y), 0., 8.); lit = mix(vec3(.03,.16,.32)*(1.-uDark), lit*vec3(.78,.95,1.), exp(-dp*.15));' : ''}
      outgoingLight = lit; diffuseColor.a = uAlpha;
      #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'meg-fish-' + kind + L; return { m, u };
}
/** A carp of length L metres, nose along +Z, middle at the origin. */
export function makeCarp(L: number, fine = 1): { mesh: Mesh; u: FishU } {
  const w = (t: number) => 0.112 * L * Math.pow(Math.sin(Math.PI * Math.pow(t * 0.925 + 0.02, 0.62)), 0.82), h = (t: number) => w(t) * (0.62 + 0.1 * t), n = (x: number) => Math.max(3, Math.round(x * fine)), l = L; const fins: Fin[] = [];
  for (const k of [-1, 1]) { fins.push({ a: [0.2 * l, k * 0.098 * l, -0.01 * l], b: [0.29 * l, k * 0.106 * l, -0.02 * l], out: [k * 0.2 * l, -0.02 * l, 0.13 * l], spread: 0.17 * l, nu: n(10), nv: n(8), ph: 1 }, { a: [0.52 * l, k * 0.085 * l, -0.03 * l], b: [0.59 * l, k * 0.075 * l, -0.03 * l], out: [k * 0.09 * l, -0.02 * l, 0.09 * l], spread: 0.08 * l, nu: n(8), nv: n(5), ph: 2 }, { a: [0.93 * l, k * 0.005 * l, 0.012 * l], b: [0.99 * l, k * 0.016 * l, 0], out: [k * 0.13 * l, k * 0.012 * l, 0.36 * l], spread: 0.2 * l, nu: n(12), nv: n(12), ph: 3 }); }
  fins.push({ a: [0.36 * l, 0, 0.064 * l], b: [0.72 * l, 0, 0.04 * l], out: [0.035 * l, 0.07 * l, 0.09 * l], spread: 0.05 * l, nu: n(18), nv: n(5), ph: 0 });
  const g = build({ L, w, h, rings: n(46), round: n(18), fins, whiskers: [{ s: 0.012 * l, x: 0.022 * l, y: -0.012 * l, out: 0.09 * l, len: 0.17 * l, drop: 0.01 * l }, { s: 0.02 * l, x: 0.036 * l, y: -0.02 * l, out: 0.05 * l, len: 0.1 * l, drop: 0.012 * l }], eyes: { s: 0.058 * l, x: 0.064 * l, y: 0.022 * l, r: 0.0105 * l } });
  const { m, u } = skin('carp', L, [40, 26], 9), mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'carp'; return { mesh, u };
}
/** A hundred and forty metres of river, with lantern eyes. Add `object` to the scene; call update every frame. */
export function makeDragon(ctx: WorldContext, mats: Mats): { object: Object3D; update(t: number): void } {
  void mats; const L = 140, high = ctx.quality === 'high', q = high ? 1 : 0.55, n = (x: number) => Math.max(3, Math.round(x * q)), fins: Fin[] = [];
  const w = (t: number) => { const hd = Math.pow(Math.sin(Math.min(1, t / 0.075 + 0.1) * 1.5708), 0.6) * (2.5 + 1.25 * Math.exp(-Math.pow((t - 0.04) / 0.026, 2))), tl = 1 - Math.pow(Math.max(0, (t - 0.42) / 0.58), 1.6) * 0.88; return hd * tl * (0.9 + 0.22 * Math.sin(Math.min(1, t * 2.4) * Math.PI)); }, h = (t: number) => w(t) * (0.86 - 0.18 * Math.exp(-Math.pow(t / 0.05, 2)));
  // Crest: a chain of overlapping sails down the whole back.
  for (let i = 0; i < 13; i++) { const s = 10 + i * 9.4, hh = h(s / L) * 1.08; fins.push({ a: [s, 0, hh * 0.8], b: [s + 9, 0, h((s + 9) / L) * 0.82], out: [0, (i === 0 ? 6.5 : 4.6 - i * 0.16), 8.5], spread: 3, nu: n(9), nv: n(5), ph: i % 5 }); }
  for (const k of [-1, 1]) { for (const [s, len, back] of [[13, 13, 11], [48, 8.5, 9], [84, 6, 8]] as const) { const x = w(s / L) * 0.94; fins.push({ a: [s, k * x, -0.5], b: [s + 6.5, k * x, -0.7], out: [k * len, 1.6, back], spread: 9, nu: n(12), nv: n(9), ph: Math.round(s / 20) }); }
    fins.push({ a: [6.4, k * 2.9, 1.1], b: [8.6, k * 2.9, 0.2], out: [k * 3.2, 2.6, 8.5], spread: 4.5, nu: n(8), nv: n(6), ph: 4 });
    fins.push({ a: [131, k * 0.2, 0.3], b: [139.5, k * 0.25, 0], out: [k * 7, k * 1.4, 32], spread: 13, nu: n(12), nv: n(16), ph: 2 }); }
  const g = build({ L, w, h, rings: n(150), round: n(18), fins, whiskers: [{ s: 1, x: 1.1, y: -0.5, out: 5.5, len: 26, drop: -2, tip: 0.42 }, { s: 2, x: 1.8, y: -1, out: 3, len: 12, drop: 1.4, tip: 0.26 }], eyes: { s: 5.4, x: 3.05, y: 1.35, r: 0.86 } });
  const { m, u } = skin('dragon', L, [150, 22], 7), mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'river dragon'; mesh.userData.noCollide = true; u.uLum.value = 1.25;
  return { object: mesh, update(t) { u.uFT.value = t; u.uHead.value = headA(t); } };
}
