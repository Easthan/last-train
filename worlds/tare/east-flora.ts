/** Trees nobody else grows, and the water that weighs against them. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, IcosahedronGeometry, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three';
import { mergeVertices, noise3, type Rng, smooth } from '../../src/core';
import { type Kit, rod } from './shared';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** A soft clipped cushion of leaves, flat below and lumpy above. */
export function cushion(rx: number, ry: number, rz: number, detail: number, seed: number): BufferGeometry {
  const i0 = new IcosahedronGeometry(1, detail); i0.deleteAttribute('normal'); i0.deleteAttribute('uv'); const g = mergeVertices(i0, 1e-4); i0.dispose(); const P = g.getAttribute('position');
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const n = 0.92 + 0.2 * noise3(x * 2.2, y * 2.2, z * 2.2, seed) + 0.17 * Math.abs(noise3(x * 4.6, y * 4.6, z * 4.6, seed + 3)); if (y < 0) y *= 0.35; x *= n; y *= n; z *= n; P.setXYZ(i, x * rx, y * ry, z * rz); }
  g.computeVertexNormals(); return g;
}
/** Loose leaves standing out of a cushion, so its edge is never a clean line. */
export function tufts(r: Rng, n: number, rx: number, ry: number, rz: number, s: number): BufferGeometry {
  const P: number[] = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, u = r.range(-0.25, 1), c = Math.sqrt(1 - u * u), d = new Vector3(Math.cos(a) * c, u, Math.sin(a) * c), p = new Vector3(d.x * rx, u < 0 ? u * ry * 0.35 : u * ry, d.z * rz), t = new Vector3(-Math.sin(a), r.range(-0.6, 0.6), Math.cos(a)).multiplyScalar(s * r.range(0.35, 0.6)), e = p.clone().addScaledVector(d, s * r.range(0.2, 1.1)).addScaledVector(t, r.range(-2, 2)); e.y -= s * 0.3; p.addScaledVector(d, -s * 0.3); P.push(p.x - t.x, p.y - t.y, p.z - t.z, p.x + t.x, p.y + t.y, p.z + t.z, e.x, e.y, e.z); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); const N = new Float32Array(P.length); for (let i = 0; i < N.length; i += 3) { const v = new Vector3(P[i] / rx, P[i + 1] / ry + 0.4, P[i + 2] / rz).normalize(); v.toArray(N, i); } g.setAttribute('normal', new BufferAttribute(N, 3)); return g;
}
const leafPaint = (lo: string, hi: string, ry: number) => { const a = new Color(lo), b = new Color(hi); return (p: Vector3, n: Vector3, out: Color) => { out.copy(a).lerp(b, smooth(-0.5, 0.95, n.y) * 0.75 + 0.25 * smooth(-ry, ry, p.y)); const k = 0.9 + 0.2 * noise3(p.x * 2, p.y * 2, p.z * 2, 5); out.multiplyScalar(k); }; };
function trunk(k: Kit, pts: Vector3[], r0: number, r1: number, sides: number, c: string) { for (let i = 0; i < pts.length - 1; i++) { const a = i / (pts.length - 1), b = (i + 1) / (pts.length - 1); k.add(rod(pts[i], pts[i + 1], r0 + (r1 - r0) * a, sides, r0 + (r1 - r0) * b), c); } }

/** Cloud-pruned pine: a wandering trunk with cushions held out on bent arms. About 8 m. */
export function cloudTree(k: Kit, r: Rng, low: boolean, h = 8) {
  const pts: Vector3[] = []; let x = 0, z = 0; const n = 6, a0 = r() * 6; for (let i = 0; i <= n; i++) { pts.push(V(x, (h * i) / n, z)); x += Math.cos(a0 + i * 1.7) * h * 0.075; z += Math.sin(a0 + i * 1.7) * h * 0.075; }
  trunk(k, pts, h * 0.045, h * 0.014, low ? 5 : 7, '#5d4438');
  const pad = (c: Vector3, s: number, sd: number) => { k.add(cushion(s, s * 0.52, s * 0.92, low ? 1 : 3, sd).translate(c.x, c.y, c.z), leafPaint('#5a8a5c', '#a9bd68', s * 0.5), 'leaf'); k.add(tufts(r, low ? 14 : 70, s * 0.98, s * 0.5, s * 0.9, 0.2).translate(c.x, c.y, c.z), leafPaint('#48744f', '#c2cc78', s * 0.5), 'leaf'); };
  for (let i = 0; i < 5; i++) { const f = 0.42 + i * 0.12, b = pts[Math.min(n, Math.floor(f * n))], a = a0 + i * 2.4, l = h * (0.34 - i * 0.045), e = V(b.x + Math.cos(a) * l, h * f + h * 0.05, b.z + Math.sin(a) * l); k.add(rod(b, e.clone().add(V(0, -h * 0.03, 0)), h * 0.017, 5, h * 0.008), '#5d4438'); pad(e, h * (0.21 - i * 0.02), i * 7); }
  pad(pts[n], h * 0.2, 91);
}
/** Umbrella tree: ribs like a parasol under one wide thin crown. About 9 m. */
export function parasolTree(k: Kit, r: Rng, low: boolean, h = 9, rose = false) {
  const lean = r.range(-0.6, 0.6), top = V(lean, h * 0.82, r.range(-0.5, 0.5)), mid = V(lean * -0.5, h * 0.4, 0.2); trunk(k, [V(0, 0, 0), mid, top], h * 0.038, h * 0.02, low ? 5 : 7, '#8c6f58');
  const n = low ? 6 : 9, R = h * 0.5; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.3, e = V(top.x + Math.cos(a) * R * 0.8, h * 0.9, top.z + Math.sin(a) * R * 0.8), s = mid.clone().lerp(top, 0.45 + 0.5 * (i % 3) / 3); k.add(rod(s, e, h * 0.012, 4, h * 0.004), '#8c6f58'); }
  const g = cushion(R, h * 0.17, R, low ? 2 : 4, r.int(1, 99)); k.add(tufts(r, low ? 30 : 190, R, h * 0.17, R, 0.26).translate(top.x, h * 0.92, top.z), rose ? leafPaint('#a34f60', '#ffcbb4', 1) : leafPaint('#557f50', '#d5da88', 1), 'leaf'); k.add(g.translate(top.x, h * 0.92, top.z), rose ? leafPaint('#b45f6c', '#f3b7a6', 1) : leafPaint('#6d9258', '#c5cf7a', 1), 'leaf');
  if (!low) k.add(cushion(R * 0.55, h * 0.12, R * 0.55, 3, 5).translate(top.x + 0.3, h * 1.03, top.z), rose ? leafPaint('#b65f69', '#ffd6bf', 1) : leafPaint('#789a5a', '#dce08c', 1), 'leaf');
}
/** Weeping tree: long ribbons of blossom falling from an arched crown. About 8 m. */
export function weepTree(k: Kit, r: Rng, low: boolean, h = 8, lo = '#a8495c', hi = '#ffd0be') {
  const a0 = r() * 6, top = V(Math.cos(a0) * h * 0.12, h * 0.78, Math.sin(a0) * h * 0.12); trunk(k, [V(0, 0, 0), V(-top.x * 0.7, h * 0.3, -top.z * 0.6), V(top.x * 0.2, h * 0.58, top.z * 0.3), top], h * 0.05, h * 0.02, low ? 5 : 7, '#54403c');
  k.add(cushion(h * 0.24, h * 0.13, h * 0.24, low ? 1 : 3, 3).translate(top.x, h * 0.86, top.z), leafPaint(lo, hi, 1), 'leaf');
  const P: number[] = [], C: number[] = [], n = low ? 44 : 150, seg = low ? 4 : 6, ca = new Color(lo), cb = new Color(hi), c = new Color();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 * 3 + r() * 0.4, R = h * r.range(0.16, 0.5), drop = h * r.range(0.35, 0.72), w = h * r.range(0.006, 0.014) * (low ? 1.7 : 1), dx = Math.cos(a), dz = Math.sin(a); let pa: Vector3 | null = null, pb = V(0, 0, 0);
    for (let j = 0; j <= seg; j++) { const t = j / seg, out = R * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5), y = h * 0.88 + h * 0.08 * Math.sin(Math.min(1, t * 2) * Math.PI) - drop * t * t, ww = w * (1.15 - t * 0.6), A = V(top.x + dx * out - dz * ww, y, top.z + dz * out + dx * ww), B = V(top.x + dx * out + dz * ww, y, top.z + dz * out - dx * ww); if (pa) { P.push(...pa.toArray(), ...pb.toArray(), ...A.toArray(), ...pb.toArray(), ...B.toArray(), ...A.toArray()); c.copy(ca).lerp(cb, 0.25 + 0.75 * r() * (1 - t * 0.4)); for (let q = 0; q < 6; q++) C.push(c.r, c.g, c.b); } pa = A; pb = B; }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); let i = 0; k.add(g, (_p, _n, o) => { o.setRGB(C[i], C[i + 1], C[i + 2]); i += 3; }, 'leaf');
}

/** Falling water: strips that thin and break as they drop. uv.y is metres fallen, uv.x across, aux = (length, width). */
export function fallGeo(list: { p: Vector3; dir: [number, number]; w: number; drop: number; throw?: number }[], seg = 14): BufferGeometry {
  const P: number[] = [], T: number[] = [], A: number[] = [], I: number[] = []; let v = 0;
  for (const f of list) { const [dx, dz] = f.dir, th = f.throw ?? 2; for (let j = 0; j <= seg; j++) { const t = j / seg, d = f.drop * t, o = th * Math.sqrt(t), wide = f.w * (1 + t * 0.35), n = 4; for (let i = 0; i <= n; i++) { const u = i / n - 0.5, bow = o + (0.25 - u * u) * f.w * 0.5; P.push(f.p.x + dx * bow - dz * u * wide, f.p.y - d, f.p.z + dz * bow + dx * u * wide); T.push(i / n, d); A.push(f.drop, f.w); if (j < seg && i < n) { const a = v + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } } v += n + 1; } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(T), 2)); g.setAttribute('aux', new BufferAttribute(new Float32Array(A), 2)); g.setIndex(I); return g;
}
const N2 = 'float wh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y); }';
export function fallMat(): ShaderMaterial {
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: true, uniforms: UniformsUtils.merge([UniformsLib.fog]),
    vertexShader: `attribute vec2 aux; varying vec2 vU; varying vec2 vA; varying float vY; #include <fog_pars_vertex>
    uniform float ltTime; void main(){ vU=uv; vA=aux; vec3 q=position; q.x+=sin(uv.y*.3-ltTime*2.)*.02*uv.y*.3; vec4 w=modelMatrix*vec4(q,1.); vY=w.y; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition; #include <fog_vertex>
    }`.replace(/#include <fog/g, '\n#include <fog'),
    fragmentShader: `varying vec2 vU; varying vec2 vA; varying float vY; #include <fog_pars_fragment>
    ${N2}
    void main(){ float t=ltTime, d=vU.y, v=d*.55 - t*(3.2+.05*d); float x=vU.x*vA.y; float n=wn(vec2(x*2.6+3., v*.5))*.6+wn(vec2(x*7., v*1.1))*.4; float e=smoothstep(0.,.18,vU.x)*smoothstep(1.,.82,vU.x);
      float k=d/vA.x, br=smoothstep(.15+.5*k,.75+.25*k,n+.25*(1.-k)); float a=e*mix(.75,br,.3+.7*k)*(1.-smoothstep(.72,1.,k)*step(25.,vA.x)); float dusk=smoothstep(12.,-113.,vY);
      vec3 c=mix(ltHorizon*.75+vec3(.22,.3,.3), vec3(1.), n*n*.55)*mix(1.,.45,dusk); gl_FragColor=vec4(c, a*.8);
      #include <fog_fragment>
    }`.replace('varying float vY; #include', 'varying float vY;\n#include') });
  m.customProgramCacheKey = () => 'tare-fall'; return m;
}
/** Still water that keeps the sky, with rings where the falls come in. */
export function poolMat(): ShaderMaterial {
  const m = new ShaderMaterial({ fog: true, uniforms: UniformsUtils.merge([UniformsLib.fog]),
    vertexShader: `varying vec3 vP; varying vec3 vL;\n#include <fog_pars_vertex>\nvoid main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `varying vec3 vP; varying vec3 vL;\n#include <fog_pars_fragment>\n${N2}
    void main(){ vec3 V=normalize(vP-cameraPosition); float t=ltTime; vec2 q=vL.xz; vec2 g=vec2(wn(q*1.3+t*.35)-.5, wn(q*1.3-t*.3+9.)-.5)*.10; for(int i=0;i<3;i++){ float fi=float(i); vec2 c=vec2(cos(fi*2.1+.7),sin(fi*2.1+.7))*9.; float d=length(q-c); g+=normalize(q-c+.001)*sin(d*4.5-t*5.)*.09*exp(-d*.45); }
      vec3 N=normalize(vec3(g.x,1.,g.y)); vec3 R=reflect(V,N); R.y=abs(R.y); float f=pow(1.-max(dot(-V,N),0.),3.); vec3 deep=mix(vec3(.05,.17,.17),vec3(.12,.30,.26),wn(q*.8)); vec3 c=mix(deep*(.35+ltHorizon),ltSkyColor(R),.25+.7*f); c+=ltSunColor*pow(max(dot(R,ltSunDir),0.),220.)*2.; gl_FragColor=vec4(c,1.);
      #include <fog_fragment>
    }` });
  m.customProgramCacheKey = () => 'tare-pool'; return m;
}
