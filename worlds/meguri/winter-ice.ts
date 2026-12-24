/** The lake of the winter face: clear black ice you can see down into, the bed under it, and the frozen fall's ice. */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3, Vector4 } from 'three';
import { fbm2, smooth } from '../../src/core';
import { SITES, xz } from './layout';
import { U } from './look';

const [LX, LZ] = xz(SITES.lake.deg, SITES.lake.r);
export const LAKE = { x: LX, z: LZ, y: SITES.lake.y, R: 43.4 };
/** A spot by its angle and distance from the middle of the lake. */
export const lk = (deg: number, d: number): [number, number] => [LX + d * Math.cos((deg * Math.PI) / 180), LZ + d * Math.sin((deg * Math.PI) / 180)];
/** Turn that makes a model's +Z face the middle of the lake. */
export const inward = (deg: number) => { const a = (deg * Math.PI) / 180; return Math.atan2(-Math.cos(a), -Math.sin(a)); };

const NOISE = /* glsl */ `
float iH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 iH2(vec2 p){ float n = iH(p); return vec2(n, iH(p+n*17.3+3.1)); }
float iN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(iH(i),iH(i+vec2(1,0)),f.x),mix(iH(i+vec2(0,1)),iH(i+vec2(1,1)),f.x),f.y); }
float iF(vec2 p){ return iN(p)*.55+iN(p*2.1+7.)*.28+iN(p*4.3+3.)*.17; }
/** Gap to the nearest crack in a net of broken plates. */
float iC(vec2 p){ p += (vec2(iN(p*1.7),iN(p*1.7+9.))-.5)*.55; vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); float d=length(g+iH2(i+g)-f); if(d<a){b=a;a=d;} else if(d<b) b=d; } return b-a; }`;

export interface IceUniforms { uHole: { value: Vector4 }; uGroan: { value: Vector4 }; uWhite: { value: number }; uWater: { value: number }; uFig: { value: Vector4 } }
/** warm: how much lamplight falls at a point of the ice, 0..1. */
export function makeLakeIce(high: boolean, warm: (x: number, z: number) => number): { mesh: Mesh; u: IceUniforms } {
  const nA = high ? 96 : 56, nR = high ? 36 : 20, P: number[] = [], K: number[] = [], I: number[] = [];
  for (let j = 0; j <= nR; j++) for (let i = 0; i <= nA; i++) { const r = LAKE.R * Math.sqrt(j / nR), a = (i / nA) * Math.PI * 2, x = LX + Math.cos(a) * r, z = LZ + Math.sin(a) * r, w = warm(x, z); P.push(x, LAKE.y, z); K.push(w, w, w); }
  for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) { const a = j * (nA + 1) + i, b = a + 1, c = a + nA + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); g.setIndex(I); g.computeVertexNormals();
  const u: IceUniforms = { uHole: { value: new Vector4(0, 0, 0, 0) }, uGroan: { value: new Vector4(0, 0, 0, 0) }, uWhite: { value: 0 }, uWater: { value: 0 }, uFig: { value: new Vector4(0, 0, 0, 0) } };
  const m = new MeshLambertMaterial({ transparent: true, vertexColors: true, color: '#ffffff' });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, { uT: U.uT });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIW = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vIW; uniform float uT,uWhite,uWater; uniform vec4 uHole,uGroan,uFig;\n${NOISE}`)
      .replace('#include <color_fragment>', 'vec3 warmth = vec3(1.,.52,.2)*vColor.r; diffuseColor.rgb = vec3(.86,.92,1.);')
      .replace('#include <opaque_fragment>', `
      vec3 lit = outgoingLight; vec3 V = normalize(vIW - cameraPosition); float dist = length(vIW - cameraPosition); vec2 p = vIW.xz; float rr = length(p - vec2(${LX.toFixed(2)},${LZ.toFixed(2)}));
      if (uHole.z > 0. && length(p-uHole.xy) < uHole.z) discard;
      vec3 Rf = refract(V, vec3(0.,1.,0.), .763); vec2 par = Rf.xz / max(-Rf.y, .2); float near = smoothstep(70., 8., dist);
      vec3 col = vec3(.012,.05,.13); float a = .42; float n1 = iF(p*.09), n2 = iF(p*.6);
      // Cracks are sheets standing in the ice: the same net seen at growing depth.
      float fr = 0., top = 0.; float wd = .012 + dist*.0011;
      if (uWater < .5) { for (int i = 0; i < ${high ? 5 : 3}; i++) { float d = float(i)*${high ? '.16' : '.3'}; vec2 cp = p + par*d; float c = iC(cp*.13); float l = smoothstep((wd*.8 + .008)*(.35+1.3*iN(cp*.21+3.)), 0., c - .002) * smoothstep(.22,.5, iN(cp*.09+11.)); if (i==0) top = l; fr += l*(1.-float(i)*.17)*(.35+.65*iN(p*.8+float(i))); }
        float fine = smoothstep(.03+wd, 0., iC((p + par*.25)*.62+20.)) * smoothstep(.5,.7,n1) * near; fr += fine*.7; }
      vec3 sheet = mix(vec3(.16,.42,.66), vec3(.7,.88,1.), clamp(fr*.6,0.,1.)); float fk = clamp(fr*.42, 0., .85); a = a + (1.-a)*fk; col = mix(col, sheet, fk);
      // Bubbles frozen on their way up, one under another.
      if (uWater < .5) { float bub = 0.; for (int i = 0; i < ${high ? 5 : 3}; i++) { float d = .1 + float(i)*.23; vec2 q = (p + par*d)*1.15; vec2 c = floor(q); vec2 h = iH2(c+41.); float on = step(.70, iN(c*.17)+.16*h.x); float rad = (.03+.15*h.y*h.y)*(1.-float(i)*.15); float e = length(fract(q)-.5-(h-.5)*.45); bub = max(bub, on*(smoothstep(rad,rad-.05,e)*.38+smoothstep(.022,0.,abs(e-rad+.02))*.75)*(1.-float(i)*.19)); } bub *= near; a += (1.-a)*bub*.6; col = mix(col, vec3(.72,.88,1.), bub*.6); }
      // Milky clouds low in the ice.
      float milk = smoothstep(.5,.78, iF((p+par*.7)*.13+31.)); col = mix(col, vec3(.10,.27,.46), milk*.6*(1.-uWater)); a += (1.-a)*milk*.35*(1.-uWater);
      // Skate marks: two rings, always the same two.
      if (uFig.w > 0.) { vec2 f = p - uFig.xy; float th = 6.2831853*floor(uFig.w)/360.; vec2 e = vec2(cos(th),sin(th))*uFig.z; float k = min(abs(length(f-e)-uFig.z), abs(length(f+e)-uFig.z)); float w = smoothstep(.05+wd,.0,abs(k-.07)) + .5*smoothstep(.5,.0,k)*iN(p*3.); col = mix(col, vec3(.8,.92,1.), w*.7); a += (1.-a)*w*.6; }
      // The great net of white pressure ridges.
      float press = smoothstep(.012+wd*.35,.0, iC(p*.047+5.)-.002*n2) * smoothstep(.3,.55, iN(p*.05+17.)+.15*n2) * (1.-uWater); float pk = press*(.55+.45*n2); 
      // Snow: in from the shore, and laid in long wind streaks.
      vec2 wq = mat2(.88,.47,-.47,.88)*p; float streak = iF(vec2(wq.x*.045, wq.y*.21)+3.); float sn = smoothstep(33.,42.5, rr + (n2-.5)*9. + (streak-.5)*16.); sn = max(sn, smoothstep(.60,.72, streak + (n2-.5)*.16)*.94); sn = max(sn, pk*.8); sn *= 1.-uWater; sn = max(sn, uWhite*(.40+.3*n1+.22*n2)*smoothstep(.0,.03,iC(p*.12+2.)+.004)); if (uHole.z > 0.) sn = max(sn, smoothstep(1.5,.2, length(p-uHole.xy)-uHole.z+n2*.8));
      // Sky and moon in the polish.
      vec3 N = normalize(vec3((iN(p*1.3)-.5)*.05 + (iN(p*.35)-.5)*.05, 1., (iN(p*1.3+4.)-.5)*.05+ (iN(p*.35+4.)-.5)*.05)); if (uWater > .5) N = normalize(vec3(sin(p.x*1.1+uT*.9+iN(p*.8+uT*.3)*5.)*.06, 1., cos(p.y*1.3-uT*.7+iN(p*.7-uT*.2)*5.)*.06)); vec3 R = reflect(V, N); R.y = abs(R.y); float F = .05 + .75*pow(1.-clamp(-dot(V,N),0.,1.), 4.);
      #ifdef USE_FOG
      float md = max(dot(R, ltSunDir),0.); vec3 rs = ltSkyColor(R)*F + ltSunColor*(pow(md,420.)*2.2 + pow(md,40.)*.16);
      vec2 gc = floor(p*9.); float gl = step(.986, iH(gc)) * smoothstep(.45,0., length(fract(p*9.)-.5)) * smoothstep(.72,.97, dot(normalize(R + (vec3(iH(gc+3.),.5,iH(gc+8.))-.5)*.7), ltSunDir)); rs += ltSunColor * gl * 3. * smoothstep(40.,6.,dist);
      #else
      vec3 rs = vec3(0.);
      #endif
      a = clamp(a + F*.7*(1.-a), 0., 1.); col += rs*(1.-sn)/max(a,.35);
      // Lamplight, soft on the snow, broken by the polish.
      col += warmth*(vColor.r*.32+.06+.4*fr+.3*pow(iN(p*2.),3.))*(1.-sn);
      float gr = uGroan.w * exp(-pow((length(p-uGroan.xy)-uGroan.z)*.35, 2.)); col += vec3(.35,.75,1.)*gr*(fr*1.2+press*1.6+.05); a = min(1., a + gr*(fr+press)*.4);
      vec3 snowC = lit*(.86+.2*n2) + warmth*.95; col = mix(col, snowC, sn); a = max(a, sn); 
      gl_FragColor = vec4(col, a);`); };
  m.customProgramCacheKey = () => 'meg-lake' + (high ? 'h' : 'l'); const mesh = new Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = 2; mesh.name = 'lake ice'; return { mesh, u };
}

/** What lies under the ice: a dark bowl, a little lighter where the shore runs in. */
export function makeBed(high: boolean): Mesh {
  const nA = high ? 60 : 36, nR = 16, P: number[] = [], K: number[] = [], I: number[] = [], c = new Color(), deep = new Color('#04101f'), shal = new Color('#1d5878'), y = (r: number) => LAKE.y - 0.12 - 5.3 * (1 - smooth(25, 43, r));
  for (let j = 0; j <= nR; j++) for (let i = 0; i <= nA; i++) { const r = (LAKE.R * j) / nR, a = (i / nA) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; P.push(LX + x, y(r) + fbm2(x / 5, z / 5, 2, 9) * 0.4 * (1 - smooth(30, 40, r)), LZ + z); c.copy(deep).lerp(shal, smooth(22, 43, r) + 0.12 * fbm2(x / 3, z / 3, 3, 5)); K.push(c.r, c.g, c.b); }
  for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) { const a = j * (nA + 1) + i, b = a + 1, d = a + nA + 1; I.push(a, b, d, b, d + 1, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(K), 3)); g.setIndex(I); const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true })); m.name = 'lake bed'; return m;
}

/** Ice that has light in it: falls, icicles, the shells of melted huts. Vertex colour is the light inside. */
export function makeGlacier(): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT: U.uT });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIW; varying vec3 vIN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIW = (modelMatrix*vec4(position,1.)).xyz; vIN = normalize(mat3(modelMatrix)*normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vIW; varying vec3 vIN; uniform float uT;\n${NOISE}`)
      .replace('#include <color_fragment>', `vec3 inner = vColor.rgb; vec2 q = vec2(vIW.x*1.9+vIW.z*1.3, vIW.y*.22); float flatK = smoothstep(.6,.9, normalize(vIN).y); float st = mix(iF(q*vec2(1.6,1.)), iF(vIW.xz*.8), flatK), ring = mix(iN(vec2((vIW.x+vIW.z)*.6, vIW.y*2.2)), .5, flatK); vec3 body = mix(vec3(.22,.44,.68), vec3(.74,.89,1.), smoothstep(.25,.8, st)); vec3 frost = mix(vec3(.62,.80,.95), vec3(.90,.95,1.), smoothstep(.38,.55, st)); diffuseColor.rgb = mix(body, frost, flatK) * (.80+.3*ring);`)
      .replace('#include <opaque_fragment>', `vec3 V = normalize(cameraPosition - vIW); vec3 N = normalize(vIN); if (dot(N,V) < 0.) N = -N; float nv = clamp(dot(N,V),0.,1.);
      outgoingLight += inner * (.35 + .75*pow(nv,1.5)) * (.55 + .9*st) ;
      #ifdef USE_FOG
      vec3 R = reflect(-V, normalize(N + (vec3(iN(vIW.yz*2.),iN(vIW.xz*2.),iN(vIW.xy*2.))-.5)*.35)); outgoingLight += ltSkyColor(R)*pow(1.-nv,3.)*.8 + ltSunColor*pow(max(dot(R,ltSunDir),0.),50.)*.9;
      #endif
      outgoingLight = mix(outgoingLight, outgoingLight+vec3(.35,.45,.55), smoothstep(.55,.9,N.y)*.18);
      #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'meg-glacier'; return m;
}
void Vector3;
