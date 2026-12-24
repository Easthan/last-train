/** The sand that runs through the canyon like a glass, and the falls of it in the waist. */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshLambertMaterial, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import { fbm2, smooth } from '../../src/core';
import { BOWL, canyonD, canyonX, inLower, inUpper, sandAt, sandL, sandU, run } from './layout';
import type { HH } from './kit';

export function buildSand(w: HH) {
  const { ctx, H } = w, hi = ctx.quality === 'high', time = { value: 0 }, flow = { value: 0 };
  const mat = new MeshLambertMaterial({ color: '#e8b878' });
  mat.onBeforeCompile = (s) => { s.uniforms.uSpin = H.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHw = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vHw; uniform float uSpin; float sN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vHw.xz; float n = sN(q*.05), rip = sin(q.y*2.6 + q.x*.5 + sN(q*.22)*7. + uSpin*6.), a = fwidth(q.y)*2.6; diffuseColor.rgb *= 1. + .11*rip*smoothstep(1.6,.2,a); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.5,.32), n*.45); diffuseColor.rgb += .16*step(.992, fract(sin(dot(floor(q*18.),vec2(12.99,78.23)))*43758.5))*smoothstep(1.,.1,a); }`); };
  mat.customProgramCacheKey = () => 'hh-sand';
  // Dunes keep their shape; only the level moves. Built once at a reference hour and lifted.
  const ref = 12, grid = (x0: number, x1: number, z0: number, z1: number, c: number, inside: (x: number, z: number) => boolean) => {
    const nx = Math.round((x1 - x0) / c), nz = Math.round((z1 - z0) / c), P: number[] = [], I: number[] = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * c, z = z0 + j * c; if (!inside(x, z)) continue; id[j * (nx + 1) + i] = P.length / 3; P.push(x, sandAt(x, z, ref) ?? -60, z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[j * (nx + 1) + i], b = id[j * (nx + 1) + i + 1], d = id[(j + 1) * (nx + 1) + i], e = id[(j + 1) * (nx + 1) + i + 1]; if (a < 0 || b < 0 || d < 0 || e < 0) continue; I.push(a, d, b, b, d, e); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const c = hi ? 3.2 : 5, up = [[-128, 60], [60, 250], [250, 590]].map(([a, b]) => new Mesh(grid(-270, -20, a, b, a > 200 ? c * 1.5 : c, (x, z) => inUpper(x, z)), mat)), low = new Mesh(grid(BOWL.x - 174, BOWL.x + 174, BOWL.z - 174, BOWL.z + 174, c * 1.15, inLower), mat);
  for (const m of [...up, low]) { m.receiveShadow = true; ctx.add(m); }
  ctx.physics.addHeight((x, z) => sandAt(x, z, H.h));
  // Falls: ribbons of sand pouring through the neck. They run upwards round midnight and when the hour goes back.
  const fall = new ShaderMaterial({ transparent: true, side: DoubleSide, depthWrite: false, fog: true, uniforms: UniformsUtils.merge([UniformsLib.fog, {}]),
    vertexShader: `varying vec2 vUv; varying float vD;\n#include <fog_pars_vertex>\n void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uFlow; uniform vec3 uCol;\n#include <common>\n#include <fog_pars_fragment>\n float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
     void main(){ float y = vUv.y*6. + uFlow; float s = n(vec2(vUv.x*34., y)) * .6 + n(vec2(vUv.x*90., y*2.3))*.4; float edge = smoothstep(0.,.14,vUv.x)*smoothstep(1.,.86,vUv.x); float a = edge*smoothstep(.22,.62,s + .25*(1.-abs(vUv.x-.5)*2.)); gl_FragColor = vec4(uCol*(.65+.6*s), a*.92*smoothstep(0.,.06,vUv.y));\n#include <fog_fragment>\n }` });
  Object.assign(fall.uniforms, { uTime: time, uFlow: flow, uCol: { value: ctx.env.color('horizon') } });
  const ribbon = (x: number, z: number, wd: number, y0: number, y1: number, ry: number) => { const g = new PlaneGeometry(wd, y0 - y1, 6, 10), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + (y0 - y1) / 2) / (y0 - y1); p.setZ(i, 7 * Math.sqrt(1 - v) + Math.cos((p.getX(i) / wd) * 3) * 0.8); } const m = new Mesh(g, fall); m.position.set(x, (y0 + y1) / 2, z); m.rotation.y = ry; m.renderOrder = 5; return m; };
  // Spouts high in the walls feed the upper canyon; the neck feeds the bowl.
  const spouts = [ribbon(canyonX(90) + 74, 96, 9, 2, -48, -Math.PI / 2), ribbon(canyonX(330) - 96, 330, 12, 62, -48, Math.PI / 2), ribbon(canyonX(470) + 60, 470, 10, 60, -48, -Math.PI / 2 - 0.3), ribbon(-133, -166, 24, -38, -62, Math.PI)]; ctx.add(...spouts);
  void canyonD; void fbm2; void smooth;
  return { update(t: number) { const h = H.h, u = sandU(h) - sandU(ref), l = sandL(h) - sandL(ref); for (const m of up) m.position.y = u; low.position.y = l; time.value = t; flow.value += 0.05 * (w.released() || H.speed !== 0 ? 1 : 0.12) + Math.max(-0.4, Math.min(0.4, H.speed * 0.06)); const col = fall.uniforms.uCol.value; ctx.env.color('horizon', col); col.multiply(sandCol).addScalar(0.02); void run; } };
}
import { Color } from 'three';
const sandCol = new Color('#f0b070');
