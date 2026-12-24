/** The look of this world: one pool of daylight, growth that answers to it, and hulls that remember being ships. */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, FrontSide, Group, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshLambertMaterial, Points, RGBADepthPacking, ShaderMaterial, SphereGeometry, Vector3, Vector4, type Material, type MeshLambertMaterialParameters } from 'three';
import { styleUniforms } from '../../../src/core';

export const KEEPS = 20;
export const makeUniforms = () => ({
  /** xyz: middle of the daylight. w: radius. */
  pgPool: { value: new Vector4(0, 0, 0, 38) },
  /** 1: the light is with the player. 0: sent away. */
  pgDay: { value: 1 },
  /** Places that stay awake: xyz, radius. */
  pgKeep: { value: Array.from({ length: KEEPS }, () => new Vector4(0, -9999, 0, 0.01)) },
  /** 0..1: how far the great tree is in flower. */
  pgBloom: { value: 0 },
  /** Seconds. */
  pgTime: { value: 0 },
  pgHub: { value: new Vector3() },
});
export type U = ReturnType<typeof makeUniforms>;

export const PG = /* glsl */ `
uniform vec4 pgPool; uniform float pgDay, pgBloom, pgTime; uniform vec4 pgKeep[${KEEPS}];
float pgH(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float pgN(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(pgH(i),pgH(i+vec3(1,0,0)),f.x),mix(pgH(i+vec3(0,1,0)),pgH(i+vec3(1,1,0)),f.x),f.y),mix(mix(pgH(i+vec3(0,0,1)),pgH(i+vec3(1,0,1)),f.x),mix(pgH(i+vec3(0,1,1)),pgH(i+vec3(1,1,1)),f.x),f.y),f.z); }
/** Daylight at a point, 0..1, soft at the edge. */
float pgLit(vec3 w){ return pgDay*(1.-smoothstep(pgPool.w*.74,pgPool.w,distance(w,pgPool.xyz))); }
/** How far awake the garden is here: in the light now, or kept from before. */
float pgWake(vec3 w){ float g=pgLit(w); for(int i=0;i<${KEEPS};i++){ vec4 k=pgKeep[i]; g=max(g,1.-smoothstep(k.w*.72,k.w,distance(w,k.xyz))); } return g; }
/** The other garden: open only where there is no daylight. */
float pgDark(vec3 w){ return 1.-pgDay*(1.-smoothstep(pgPool.w*.95,pgPool.w*1.5,distance(w,pgPool.xyz))); }
`;
type Shader = { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string };
const V_WORLD = `vec4 pgW4=vec4(transformed,1.);
#ifdef USE_INSTANCING
pgW4=instanceMatrix*pgW4;
#endif
vPgW=(modelMatrix*pgW4).xyz;`;
/** Daylight only in the pool; elsewhere the same light is thin, cold and blue. */
const POOLED = `{ float pl=pgLit(vPgW); float kp=pgWake(vPgW);
  reflectedLight.directDiffuse*=mix(mix(vec3(.10,.15,.20),vec3(.23,.25,.22),kp),vec3(1.),pl);
  reflectedLight.indirectDiffuse*=mix(vec3(.80,.92,1.),vec3(1.05,1.,.9),pl);
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.72,.38)*pl*(1.-pl)*1.1; }`;
const key = (m: Material, k: string) => { m.customProgramCacheKey = () => 'pg-' + k; return m; };
const patch = (u: U, vHead: string, vBody: string, fHead: string, fBody: string, lit = true) => (s: Shader) => {
  Object.assign(s.uniforms, u);
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aux; varying vec2 vAux; varying vec3 vPgW;\n${PG}\n${vHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvAux=aux;\n${vBody}`).replace('#include <project_vertex>', `#include <project_vertex>\n${V_WORLD}`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vAux; varying vec3 vPgW;\n${PG}\n${fHead}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fBody}`);
  if (lit) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${POOLED}`);
};

/** Hull plating. aux = plate coordinates in metres. Panels, seams, streaks, and moss that spreads as the light wakes it. */
const HULL_F = `{
  vec2 q=vAux/vec2(3.6,2.2); float row=floor(q.y); q.x+=pgH(vec3(row,3.,7.))*5.; vec2 id=floor(q), f=fract(q);
  float t=pgH(vec3(id,1.)), t2=pgH(vec3(id,9.)); vec2 e=min(f,1.-f)*vec2(3.6,2.2); vec2 fw=fwidth(vAux)+1e-4; float far=clamp(1.-max(fw.x,fw.y)*3.,0.,1.);
  float seam=(1.-smoothstep(.02,.055+max(fw.x,fw.y),min(e.x,e.y)))*far;
  vec3 c=diffuseColor.rgb*mix(1.,mix(.80,1.12,t),.85); c=mix(c,vec3(.32,.17,.10),step(.955,t2)*.8); c=mix(c,c*vec3(.72,.93,.90),step(.80,t2)*step(t2,.90));
  float gr=pgN(vec3(vAux*vec2(1.1,.16),2.))*.6+pgN(vPgW*.35)*.4; c*=mix(.62,1.1,smoothstep(.2,.75,gr)); c=mix(c,vec3(.23,.115,.06),smoothstep(.70,.92,pgN(vPgW*.21+4.))*.7);
  vec2 rv=abs(fract(vAux*vec2(1.7,1.))-.5); c*=1.-.35*far*(1.-smoothstep(.05,.09,length(rv*vec2(.6,1.))))*step(min(e.x,e.y),.42)*step(.09,min(e.x,e.y));
  c*=1.-.62*seam; c+=c*.30*far*(1.-smoothstep(.03,.10,abs(e.y-.09)))*step(f.y,.5);
  vec3 wn=normalize(transpose(mat3(viewMatrix))*normal); float n1=pgN(vPgW*.42), n2=pgN(vPgW*2.3), n3=pgN(vPgW*9.);
  float wake=pgWake(vPgW+(vec3(n1,n2,n1)-.5)*9.); float reach=.30+.34*wn.y+.55*wake-.12;
  float cover=smoothstep(.0,.16,reach-(n1*.62+n2*.30+n3*.10)+.16*wake);
  float n4=mix(.5,pgN(vPgW*31.),clamp(1.-fw.x*22.,0.,1.)); vec3 live=mix(vec3(.030,.085,.048),vec3(.235,.285,.085),clamp(n2*.55+n3*.40+n4*.45-.22,0.,1.)); vec3 dead=mix(vec3(.10,.10,.085),vec3(.20,.185,.14),n2);
  vec3 moss=mix(dead,live,wake); vec3 dc=vPgW*4.5; float dot1=step(.985,pgH(floor(dc)))*(1.-smoothstep(.16,.24,length(fract(dc)-.5)))*far*wake; moss=mix(moss,vec3(.95,.86,.70),dot1);
  diffuseColor.rgb=mix(c,moss,cover*(.45+.55*wake)); }`;

/** Growing things. aux.x = own light, aux.y = how much it sways (0 at the root). One instance opens as a whole. */
const growV = (dark: boolean, min: number) => `
  vec3 pgO=(modelMatrix*${'\n#ifdef USE_INSTANCING\n'}instanceMatrix*${'\n#endif\n'}vec4(0.,0.,0.,1.)).xyz; float pgR=pgH(pgO*7.);
  float pgG=${dark ? 'pgDark(pgO)' : 'pgWake(pgO+vec3(pgR-.5,0.,pgR*1.7-.8)*7.)'}; pgG=clamp((pgG-pgR*.35)/.65,0.,1.); vPgG=pgG;
  float pgS=mix(${min.toFixed(2)},1.,pgG*pgG*(3.-2.*pgG))*(1.+.22*sin(pgG*3.1416));
  transformed*=vec3(mix(pgS,1.,.0),pgS,pgS); float pgA=pgTime*(.55+pgR*.5)+pgR*20.+pgO.x*.05; transformed.xz+=vec2(sin(pgA),cos(pgA*.83))*aux.y*.09*(length(position)+.3)*pgG;`;
const GROW_F = (dark: boolean) => `
  diffuseColor.rgb=mix(diffuseColor.rgb*${dark ? 'vec3(.35,.45,.5)' : 'vec3(.62,.50,.40)*.55'},diffuseColor.rgb,vPgG);
  totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*(${dark ? '.15+vPgG*(2.2+.5*sin(pgTime*.9+vPgW.x*.3))' : 'vPgG*1.6'});
  float pgT=pgLit(vPgW); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.55,.62,.18)*pgT*${dark ? '.0' : '.30'};`;

export function makeMaterials(u: U) {
  const lam = (o: MeshLambertMaterialParameters = {}) => new MeshLambertMaterial({ vertexColors: true, ...o });
  const hull = (o: MeshLambertMaterialParameters, k: string) => { const m = lam(o); m.onBeforeCompile = patch(u, '', '', '', HULL_F) as never; return key(m, k) as MeshLambertMaterial; };
  const grower = (dark: boolean, min: number, k: string) => { const m = lam({ side: DoubleSide }); m.onBeforeCompile = patch(u, 'varying float vPgG;', growV(dark, min), 'varying float vPgG;', GROW_F(dark)) as never; return key(m, k) as MeshLambertMaterial; };
  const depth = (dark: boolean, min: number, k: string) => { const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }); m.onBeforeCompile = ((s: Shader) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aux; varying float vPgG;\n${PG}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${growV(dark, min)}`); }) as never; return key(m, k) as MeshDepthMaterial; };
  /** Wood, stone, cloth, creatures: plain vertex colour, but lit by the pool. aux.x = own light. */
  const plain = (o: MeshLambertMaterialParameters, k: string) => { const m = lam(o); m.onBeforeCompile = patch(u, '', '', '', 'totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*2.;') as never; return key(m, k) as MeshLambertMaterial; };
  /** Living wood: bark ridges, moss on top, sap light in the cracks that brightens when awake. aux = metres along, metres round. */
  const bark = lam(); bark.onBeforeCompile = patch(u, '', '', '', `{ vec3 wn=normalize(transpose(mat3(viewMatrix))*normal); float r=pgN(vec3(vAux.x*.22,vAux.y*1.5,1.)), r2=pgN(vec3(vAux.x*.8,vAux.y*4.5,5.)); float ridge=r*.65+r2*.35;
    diffuseColor.rgb*=mix(.42,1.22,smoothstep(.22,.72,ridge)); float wk=pgWake(vPgW+(pgN(vPgW*.4)-.5)*8.); float n=pgN(vPgW*.8)*.6+pgN(vPgW*3.7)*.4;
    float cv=smoothstep(.0,.22,wn.y*.55+wk*.42-.12-n*.72); vec3 ms=mix(mix(vec3(.10,.10,.08),vec3(.19,.18,.13),n),mix(vec3(.035,.09,.05),vec3(.26,.31,.095),clamp(n+.35*(pgN(vPgW*17.)-.5),0.,1.)),wk); diffuseColor.rgb=mix(diffuseColor.rgb,ms,cv*.9);
    totalEmissiveRadiance+=vec3(1.,.52,.20)*smoothstep(.20,.05,ridge)*(.05+.35*wk)*(1.-cv)*(.7+.3*sin(pgTime*.8-vAux.x*.12)); }`) as never; key(bark, 'bark');
  return {
    /** Ship plating, seen from outside. */ hull: hull({}, 'hull'), /** Plating seen from both sides. */ hull2: hull({ side: DoubleSide }, 'hull2'),
    /** Wood, cloth, brass, pots, creatures. */ plain: plain({}, 'plain'), plain2: plain({ side: DoubleSide }, 'plain2'), /** Roots, trunk, branches. */ bark,
    /** Day plants, for InstancedMesh or a Mesh placed at its root. */ plant: grower(false, 0.12, 'plant'), plantDepth: depth(false, 0.12, 'plantD'),
    /** Night plants: open and shining only out of the daylight. */ night: grower(true, 0.16, 'night'), nightDepth: depth(true, 0.16, 'nightD'),
  };
}
export type Mats = ReturnType<typeof makeMaterials>;

/** Planet, its ring of wrecks, and far haze: painted behind everything, one draw. */
export function makePlanet(u: U): Mesh {
  const m = new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { ...u, ...styleUniforms },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; gl_Position.z=p.w*.99999; }',
    fragmentShader: `varying vec3 vD; ${PG}
    float fb(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*pgN(p); p*=2.1; a*=.5; } return s; }
    void main(){ vec3 d=normalize(vD); vec3 C=normalize(vec3(-.55,-.52,-.62)); const float R=.86; vec3 L=normalize(vec3(-.80,.56,.06));
      vec3 col=vec3(0.); float al=0.; float b=dot(d,C), h2=1.-b*b, ang=sqrt(max(h2,0.));
      vec3 AX=normalize(vec3(.32,.90,-.28));
      // The ring: wreck dust, lit from behind.
      float dn=dot(d,AX), t=dot(C,AX)/(abs(dn)<1e-4?1e-4:dn); bool hit=b>0.&&ang<R; float tp=b-sqrt(max(R*R-h2,0.));
      if(t>0.){ vec3 rp=d*t-C; float rr=length(rp); float band=smoothstep(1.12,1.2,rr)*smoothstep(2.35,2.0,rr); float gr=.35+.65*fb(vec3(rr*16.,1.,2.)); gr*=.55+.45*step(.5,fract(rr*3.1+.2)); float sp=step(.982,pgH(floor(vec3(rr*170.,atan(rp.z,rp.x)*150.,1.))));
        float sh=dot(rp,L)<0.&&length(rp-L*dot(rp,L))<R?.10:1.; float a=band*(gr*.42+sp*.8)*sh; if(!hit||t<tp){ col=vec3(.86,.66,.55)*(1.+sp*1.2); al=a; } }
      if(hit){ vec3 p=(d*tp-C)/R; float lat=dot(p,AX); float w=fb(p*3.+vec3(pgTime*.002,0.,0.)); float bd=fb(vec3(lat*9.+w*1.6,w*.8,3.)); vec3 c=mix(vec3(.30,.47,.47),vec3(.86,.78,.68),smoothstep(.28,.66,bd)); c=mix(c,vec3(.66,.38,.35),smoothstep(.60,.80,fb(vec3(lat*21.+w*3.,w*2.,7.)))*.7);
        float st=fb(p*vec3(8.,20.,8.)+w*3.); c*=.8+.4*st; float n=dot(p,L); float day=smoothstep(-.12,.45,n); float fr=1.-max(dot(p,-d),0.); vec3 g=c*(day*1.0+.05)+vec3(.95,.55,.42)*exp(-pow((n+.02)*7.,2.))*.35+vec3(.45,.75,.78)*pow(fr,3.5)*(day*.9+.10);
        col=mix(g,col,al*step(t,tp)*step(0.,t)); al=1.; }
      else { float o=ang-R; if(b<0.) o=9.; vec3 lim=(d-C*b)/max(ang,1e-4); float s=smoothstep(-.35,.8,dot(lim,L)); float a=exp(-o*22.)*(.18+.95*s)+exp(-o*5.)*.20*s; vec3 at=mix(vec3(.38,.62,.68),vec3(1.,.70,.52),s*exp(-o*9.)); col=(col*al+at*a)/max(al+a,1e-4)*1.; al=min(1.,al+a); }
      gl_FragColor=vec4(col*.62,al); }` });
  const s = new Mesh(new SphereGeometry(1, 48, 32), m); s.frustumCulled = false; s.renderOrder = -50; s.name = 'planet'; return s;
}

/** The shaft from the Mirror down to the pool, and dust turning in it. */
export function makeShaft(u: U, n: number): Group {
  const G = new Group(); G.name = 'daylight';
  const cg = new CylinderGeometry(1, 1, 1, 40, 12, true); const cm = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: FrontSide, uniforms: u,
    vertexShader: `${PG} uniform vec3 pgHub; varying float vF, vY; void main(){ float k=position.y+.5; vec3 a=pgPool.xyz-vec3(0.,14.,0.), b=pgHub; vec3 ax=normalize(b-a); vec3 r=normalize(cross(ax,vec3(0.,0.,1.))), f=cross(r,ax); float R=mix(pgPool.w*.86,24.,k); vec3 n=r*position.x+f*position.z; vec3 w=mix(a,b,k)+n*R; vec3 vd=normalize(cameraPosition-w); vF=abs(dot(n,normalize(vd-ax*dot(vd,ax)))); vY=k; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float pgDay, pgTime; varying float vF, vY; void main(){ float a=pow(vF,2.2)*(.045+.03*vY)*smoothstep(0.,.10,vY)*pgDay; gl_FragColor=vec4(vec3(1.,.86,.62)*a,1.); }` });
  const c = new Mesh(cg, cm); c.frustumCulled = false; c.renderOrder = 40; G.add(c);
  const g = new BufferGeometry(), a = new Float32Array(n * 3); let s = 5; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } g.setAttribute('position', new BufferAttribute(a, 3));
  const pm = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: u,
    vertexShader: `${PG} varying float vA; varying vec3 vC; void main(){ vec3 B=vec3(46.,26.,46.); vec3 v=position*B+vec3(sin(pgTime*.11+position.z*30.)*2.,pgTime*(.18+position.x*.25),cos(pgTime*.09+position.x*40.)*2.); vec3 p=mod(v-cameraPosition,B)-B*.5; vec3 w=p+cameraPosition; float l=pgLit(w); float dk=(1.-l)*step(.72,position.x); float tw=.6+.4*sin(pgTime*(1.+position.y*2.)+position.z*50.); vA=(l*.75+dk*.5*tw)*smoothstep(23.,12.,length(p))*smoothstep(.4,2.,length(p)); vC=mix(vec3(.45,.95,.85),vec3(1.,.88,.62),l); vec4 mv=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(1.5+position.y*3.)*(9./-mv.z)*projectionMatrix[1][1]; }`,
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*vA*smoothstep(.5,.1,d),1.); }' });
  const pt = new Points(g, pm); pt.frustumCulled = false; pt.renderOrder = 41; G.add(pt); return G;
}
export const glowMat = (c: string, k = 2) => { const m = new MeshBasicMaterial({ color: c }); m.color.multiplyScalar(k); return m; };
export { Color };
