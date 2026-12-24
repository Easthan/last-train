/** Water: the open storm sea, the held-still terraces, and what the swimmer floats in. */
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three';
import { smooth } from '../../src/core';
import { edgeOf, FARM, farmPoint, farmPolar, PIT, SEA, terraceOf, waterOf, type Part, type TfKit } from './shared';

// direction x, z, wavelength, height. Written once, used by the shader and by the swimmer.
const W: [number, number, number, number][] = [[0.92, 0.39, 96, 1.25], [0.6, -0.8, 57, 0.7], [-0.35, 0.94, 31, 0.36], [1, 0.05, 17, 0.17]];
const calm = (x: number, z: number) => 0.16 + 0.84 * smooth(215, 520, Math.hypot((x + 170) * 0.95, (z - 60) * 0.72));
export const seaY = (x: number, z: number, t: number) => { let y = 0; const a = calm(x, z); for (const [dx, dz, l, h] of W) { const q = 6.2832 / l; y += h * Math.sin((dx * x + dz * z) * q + t * Math.sqrt(9.8 * q)); } return SEA + y * a; };

const WATER_FRAG = /* glsl */ `
  varying vec3 vW; varying float vH; uniform float tfTime, tfFlash, tfHarvest; uniform vec3 tfFlashAt;
  float wh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y); }
  vec2 rip(vec2 p, float rain){ vec2 s=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?1.1:1.9)+float(k)*7.3, i=floor(q), f=fract(q)-.5; float h=wh(i+float(k)), t=fract(tfTime*.9+h*7.); vec2 c=f-(vec2(wh(i+3.1),wh(i+5.7))-.5)*.5; float d=length(c), w=sin((d-t*.5)*46.)*smoothstep(.09,0.,abs(d-t*.5))*(1.-t); s+=c/max(d,1e-3)*w; } return s*rain; }`;

export async function buildSea(k: TfKit): Promise<Part> {
  const { ctx, U } = k, high = ctx.quality === 'high';
  // ---- open sea: rings that widen with distance and travel with the player.
  const A = high ? 150 : 96, R = high ? 104 : 66, P = new Float32Array((A * R + 1) * 3), I: number[] = []; for (let r = 0; r < R; r++) { const rad = 3 + 2600 * Math.pow((r + 1) / R, 2.9) + r * 1.4; for (let a = 0; a < A; a++) { const th = ((a + (r % 2) * 0.5) / A) * Math.PI * 2; P.set([Math.cos(th) * rad, 0, Math.sin(th) * rad], (1 + r * A + a) * 3); const n = (a + 1) % A, i0 = 1 + r * A + a, i1 = 1 + r * A + n; if (!r) I.push(0, i1, i0); else { const j0 = i0 - A, j1 = i1 - A; I.push(j0, i1, i0, j0, j1, i1); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setIndex(I);
  const waves = W.map(([x, z, l, h]) => `w(vec2(${x.toFixed(3)},${z.toFixed(3)}),${(6.2832 / l).toFixed(5)},${h.toFixed(3)},${Math.sqrt((9.8 * 6.2832) / l).toFixed(5)},p,t,n)`).join(' + ');
  const sea = new ShaderMaterial({ fog: true, uniforms: UniformsUtils.merge([UniformsLib.fog]), vertexShader: `varying vec3 vW; varying float vH, vC; varying vec3 vN; uniform float tfTime; \n#include <fog_pars_vertex>\n
    float w(vec2 d,float q,float h,float s,vec2 p,float t,inout vec2 n){ float f=dot(d,p)*q+t*s; n-=d*q*h*cos(f); return h*sin(f); }
    void main(){ vec4 wp = modelMatrix*vec4(position,1.); vec2 p=wp.xz, n=vec2(0.); float t=tfTime; vC=.16+.84*smoothstep(215.,520.,length(vec2((p.x+170.)*.95,(p.y-60.)*.72))); float far=1.-smoothstep(500.,1500.,length(position.xz)); float y=${waves}; vH=y*vC; wp.y+=y*vC*far; vN=normalize(vec3(n.x*vC*far,1.,n.y*vC*far)); vW=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition; \n#include <fog_vertex>\n }`,
    fragmentShader: `varying float vC; varying vec3 vN; \n#include <fog_pars_fragment>\n\n${WATER_FRAG}
    void main(){ if (distance(vW.xz, vec2(${PIT.x}.,${PIT.z}.)) < ${PIT.r}.) discard; float dist=length(vLtRel); vec3 V=-vLtRel/dist; vec2 p=vW.xz; float t=tfTime, fine=1.-smoothstep(60.,420.,dist);
      vec2 d1=vec2(wn(p*.42+vec2(t*.6,t*.2))-wn(p*.42+vec2(t*.6+.35,t*.2)), wn(p*.42+vec2(t*.6,t*.2))-wn(p*.42+vec2(t*.6,t*.2+.35))), d2=vec2(wn(p*1.7-t*.9)-wn(p*1.7-t*.9+vec2(.3,0.)), wn(p*1.7-t*.9)-wn(p*1.7-t*.9+vec2(0.,.3)));
      vec3 N=normalize(vN+vec3(d1.x*.9+d2.x*.5*fine,0.,d1.y*.9+d2.y*.5*fine)*(.35+.65*vC)); float nv=max(dot(N,V),0.), fr=.03+.97*pow(1.-nv,4.5);
      vec3 deep=mix(vec3(.006,.030,.040),vec3(.03,.13,.14),smoothstep(-1.2,2.2,vH)+.25*(1.-vC)); deep*=1.+2.2*tfFlash; vec3 rd=reflect(-V,N); rd.y=abs(rd.y); vec3 c=mix(deep,ltSkyColor(rd),fr);
      c+=ltSunColor*pow(max(dot(rd,ltSunDir),0.),160.)*1.2; vec3 fd=normalize(tfFlashAt-vW); c+=vec3(.72,.7,1.)*(pow(max(dot(rd,fd),0.),14.)*1.6+.05)*tfFlash;
      float foam=smoothstep(.62,.95,wn(p*.5+t*.2)*.55+wn(p*1.9-t*.3)*.3+smoothstep(.5,2.3,vH)*.5)*smoothstep(.2,1.6,vH); foam+=smoothstep(.72,.8,wn(vec2(p.x*.08+t*.05,p.y*.5)))*.12*vC; c=mix(c,vec3(.42,.5,.53)*(1.+tfFlash*1.5),foam*.8);
      float rim=smoothstep(${PIT.r + 9}.,${PIT.r}.,distance(p,vec2(${PIT.x}.,${PIT.z}.))); c=mix(c,vec3(.3,.42,.44),rim*(.4+.4*wn(p*1.3+t)));
      gl_FragColor=vec4(c,1.); \n#include <fog_fragment>\n }` });
  Object.assign(sea.uniforms, U); const ocean = new Mesh(g, sea); ocean.frustumCulled = false; ocean.position.y = SEA; ocean.renderOrder = 5; ctx.add(ocean); await ctx.breathe();

  // ---- terrace water: still, dimpled by rain, holding the sky and the crops' light.
  const n = high ? 240 : 150, TP: number[] = [], TI: number[] = [], v = new Vector3(); for (let lv = 0; lv < FARM.levels; lv++) { const b = TP.length / 3; for (const off of [FARM.dike + 0.2, 7, 12, FARM.step - FARM.wall + 0.35]) for (let i = 0; i <= n; i++) { farmPoint((i / n) * Math.PI * 2, edgeOf(lv) - off, waterOf(lv), v); TP.push(v.x, v.y, v.z); } for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) { const a = b + q * (n + 1) + i, c = a + n + 1; TI.push(a, c, a + 1, a + 1, c, c + 1); } }
  const tg = new BufferGeometry(); tg.setAttribute('position', new BufferAttribute(new Float32Array(TP), 3)); tg.setIndex(TI); tg.computeVertexNormals();
  // Winding above gives a downward face on some builds of three, so draw both sides and ignore the normal.
  const still = new ShaderMaterial({ fog: true, side: 2, uniforms: UniformsUtils.merge([UniformsLib.fog]), vertexShader: `varying vec3 vW; varying float vH; \n#include <fog_pars_vertex>\n\nvoid main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vH=0.; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition; \n#include <fog_vertex>\n }`,
    fragmentShader: `\n#include <fog_pars_fragment>\n\n${WATER_FRAG}
    void main(){ float dist=length(vLtRel); vec3 V=-vLtRel/dist; vec2 p=vW.xz; float near=1.-smoothstep(12.,60.,dist); vec2 r=rip(p,ltWeather.z)*near*.16; vec2 b=(vec2(wn(p*.6+tfTime*.15),wn(p*.6+9.-tfTime*.13))-.5)*.035; vec3 N=normalize(vec3(r.x+b.x,1.,r.y+b.y)); float fr=.06+.94*pow(1.-max(dot(N,V),0.),3.6);
      vec3 rd=reflect(-V,N); rd.y=abs(rd.y); vec3 deep=mix(vec3(.012,.05,.058),vec3(.03,.10,.10),wn(p*.12)); vec3 c=mix(deep*(1.+1.6*tfFlash),ltSkyColor(rd)*1.05,fr); c+=ltSunColor*pow(max(dot(rd,ltSunDir),0.),90.)*.8; c+=vec3(.7,.68,1.)*pow(max(dot(rd,normalize(tfFlashAt-vW)),0.),10.)*tfFlash*1.4;
      float g=wn(p*.23+3.); c+=mix(vec3(.10,.10,.2),vec3(.42,.2,.05),tfHarvest)*(.12+.4*g*g)*(.35+tfHarvest); c+=vec3(.5,.55,.6)*dot(abs(r),vec2(1.))*.6; gl_FragColor=vec4(c,1.); \n#include <fog_fragment>\n }` });
  Object.assign(still.uniforms, U); ctx.add(new Mesh(tg, still));

  ctx.physics.water = (p) => { if (Math.hypot(p.x - PIT.x, p.z - PIT.z) < PIT.r + 0.5) return null; const f = farmPolar(p.x, p.z), lv = terraceOf(f.rr); if (lv >= 0) { const w = waterOf(lv); return p.y < w + 1 && p.y > w - 2 ? w : null; } if (f.rr < FARM.R) return null; return p.y > SEA + 6 ? null : seaY(p.x, p.z, U.tfTime.value); };
  return { update() { ocean.position.x = Math.round(ctx.focus.x / 4) * 4; ocean.position.z = Math.round(ctx.focus.z / 4) * 4; } };
}
