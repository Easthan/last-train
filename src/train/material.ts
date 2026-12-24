/**
 * How the train is lit. Inside, every point asks which windows it can see: the sun comes through the real openings
 * (and only if nothing outside stands in its way), each side of the carriage takes the colour of the sky on that side,
 * and lamps fill in as the world darkens. Outside, lacquer and brass mirror the sky and the land going by.
 */
import { Color, DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, RepeatWrapping, RGBAFormat, ShaderMaterial, UniformsLib, UniformsUtils, Vector2, Vector3, Vector4, type DataArrayTexture, type Data3DTexture } from 'three';
import { SKY_GLSL, styleUniforms } from '../core/style';
import { noise3 } from '../core/rng';
import { VOL } from './volume';
import { TINTS } from './openings';

/** Values every part of the train shares; index.ts moves them each frame. */
export const live = {
  uT: { value: 0 }, uLamp: { value: 0.3 }, uIndoors: { value: 1 }, uRoll: { value: 0 }, uSwing: { value: new Vector2() }, uDoor: { value: new Vector2() }, uSpeed: { value: 0 }, uSlide: { value: 0 },
  /** rain wetness, frost, cold haze, dust or ash */ uGlass: { value: new Vector4() },
  /** sea, deep, space, under */ uMed: { value: new Vector4() }, uFlow: { value: new Vector4(0, 0, 0, 1) }, uNoise: { value: null as DataTexture | null }, uLampTint: { value: new Color('#ffb566') }, uBeat: { value: 0 },
};
export function noiseTexture(): DataTexture {
  const N = 256, d = new Uint8Array(N * N * 4), loop = (x: number, y: number, f: number, s: number) => { const a = (x / N) * Math.PI * 2, b = (y / N) * Math.PI * 2, r = f / (Math.PI * 2); return noise3(Math.cos(a) * r + 7, Math.sin(a) * r + Math.cos(b) * r * 1.0 + 3, Math.sin(b) * r + s * 9.1, s); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = 128 + 110 * (0.6 * loop(x, y, 8, 1) + 0.3 * loop(x, y, 19, 2) + 0.2 * loop(x, y, 41, 3)); d[i + 1] = 128 + 120 * loop(x, y, 60, 4); d[i + 2] = 255 * Math.min(1, Math.abs(loop(x, y, 34, 5)) * 1.6); d[i + 3] = 128 + 120 * loop(x, y, 4, 6); }
  const t = new DataTexture(d, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = NoColorSpace; t.needsUpdate = true; return t;
}
export interface Room { mask: DataArrayTexture; vol: Data3DTexture; lamps: Vector4[]; pal: string[]; wall: string; ceil: string; ends: [number, number]; high: boolean }

const MOVE = /* glsl */ `
uniform float uRoll,uT,uSpeed,uBeat; uniform vec2 uSwing,uDoor; uniform mat4 uNext;
vec2 rot2(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
void moved(inout vec3 p, inout vec3 n, vec4 a){
  int k=int(a.w+.5); if(k==0) return;
  if(k==1){ p.yz=a.yz+rot2(p.yz-a.yz,uRoll); n.yz=rot2(n.yz,uRoll); }
  else if(k==2){ p.yz+=rot2(vec2(0.,.17),uRoll*1.)-vec2(0.,.17); }
  else if(k==3){ float h=a.y-p.y; float w=sin(uT*2.1+a.z*1.7+a.x*3.)*.012; p.x+=h*(uSwing.x+w); p.z+=h*(uSwing.y+w*.6); p.y+=h*.5*dot(uSwing,uSwing); }
  else if(k==4){ float h=clamp((a.y-p.y),0.,2.); float w=sin(uT*1.7+p.z*5.+a.z)*.012*(.4+uSpeed*.03); p.x+=h*(uSwing.x*.55+w)*sign(-a.x+1e-4)*sign(-a.x); p.z+=h*(uSwing.y*.6+w*.7); }
  else if(k==5){ p.xy=a.xy+rot2(p.xy-a.xy,uBeat); n.xy=rot2(n.xy,uBeat); }
  else if(k==6){ float o=p.x<0.?uDoor.x:uDoor.y; p.z+=a.x*o*.78; p.x+=sign(p.x)*0.; }
  else if(k==7){ float w=sin(uT*1.3+a.x*9.+a.z*4.+p.y*3.); vec3 d=p-a.xyz; float l=dot(d,d); p.x+=(w*.05+uSwing.x*.6)*l; p.z+=(cos(uT*1.1+a.z*7.+p.y*2.)*.05+uSwing.y*.6)*l; }
  else if(k==8){ p.xz=a.xz+rot2(p.xz-a.xz,uBeat*.35); n.xz=rot2(n.xz,uBeat*.35); }
  else if(k==9){ float g=2.1-clamp(uSpeed/45.,0.,1.)*4.2+sin(uT*17.)*.012*min(1.,uSpeed*.2); p.xy=a.xy+rot2(p.xy-a.xy,g); n.xy=rot2(n.xy,g); }
  else if(k==10){ p.yz=a.yz+rot2(p.yz-a.yz,uBeat); n.yz=rot2(n.yz,uBeat); }
  else if(k==11){ vec3 q=(uNext*vec4(p-vec3(0.,0.,21.),1.)).xyz; vec3 m=mat3(uNext)*n; p=mix(p,q,a.x); n=normalize(mix(n,m,a.x)); }
  else if(k==12){ p.y+=sin(uBeat*2.+a.x*6.283)*.055; }
}`;
const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>
attribute vec4 aMat; attribute vec4 aAnim;
varying vec3 vP,vN,vC,vCam,vW; flat varying vec4 vMat; flat varying vec3 vAn;
uniform mat4 uCar;
${MOVE}
void main(){
  vec3 p=position,n=normal; mat4 M=modelMatrix;
  #ifdef GUEST
    #ifdef USE_INSTANCING
      p=(instanceMatrix*vec4(p,1.)).xyz; n=mat3(instanceMatrix)*n;
    #endif
    vec4 wp=modelMatrix*vec4(p,1.); vec3 wn=normalize(mat3(modelMatrix)*n); M=uCar; vMat=vec4(.82,0.,0.,0.);
    vC=color.rgb; 
    #ifdef USE_INSTANCING_COLOR
      vC*=instanceColor;
    #endif
    mat3 R=transpose(mat3(M)); vP=R*(wp.xyz-M[3].xyz); vN=R*wn;
  #else
    moved(p,n,aAnim); vec4 wp=M*vec4(p,1.); mat3 R=transpose(mat3(M)); vP=p; vN=n; vMat=aMat; vC=pow(color.rgb,vec3(2.2));
  #endif
  vAn=aAnim.xyz; vW=wp.xyz; vCam=R*(cameraPosition-M[3].xyz);
  vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
  #include <clipping_planes_vertex>
  #include <fog_vertex>
}`;
/** Shared by the rooms and the glass: what light is at a point, what a ray meets. */
const LIGHT = /* glsl */ `
uniform float uT,uLamp,uIndoors,uSpeed,uSlide,uRes,uBeat; uniform vec4 uLamps[8]; uniform vec3 uLampTint,uWall,uCeil; uniform vec3 uPal[4]; uniform vec2 uEnds,uDoor; uniform vec3 uSide[3]; uniform vec4 uGlass,uMed,uFlow;
uniform sampler2D uNoise; uniform mediump sampler2DArray uMask; uniform mediump sampler3D uVol;
flat varying vec4 vMat; flat varying vec3 vAn; varying vec3 vP,vN,vC,vCam,vW; mat3 gM;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
#endif
float outsideShadow(vec3 w){
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vec4 c=directionalShadowMatrix[0]*vec4(w,1.); DirectionalLightShadow s=directionalLightShadows[0]; return getShadow(directionalShadowMap[0],s.shadowMapSize,s.shadowIntensity,s.shadowBias,s.shadowRadius,c);
#else
  return 1.;
#endif
}
vec4 vol(vec3 q){ return texture(uVol,(q-vec3(${VOL.x0.toFixed(2)},0.,${VOL.z0.toFixed(2)}))/vec3(${(VOL.x * VOL.cell).toFixed(2)},${(VOL.y * VOL.cell).toFixed(2)},${(VOL.z * VOL.cell).toFixed(2)})); }
vec3 through(vec3 o,vec3 d,float lod,out float t){
  vec3 i=1./(d+vec3(d.x<0.?-1e-5:1e-5,d.y<0.?-1e-5:1e-5,d.z<0.?-1e-5:1e-5));
  float tx=((d.x>0.?1.47:-1.47)-o.x)*i.x, ty=((d.y>0.?2.72:0.)-o.y)*i.y, tz=((d.z>0.?uEnds.y:uEnds.x)-o.z)*i.z; t=max(0.,min(tx,min(ty,tz))); vec3 q=o+d*t,uv;
  if(t==tx){ if(q.y>2.7) return vec3(0.); float dr=d.x>0.?uDoor.y:uDoor.x; if(abs(q.z)<.78*dr&&q.y<2.1) return vec3(1.); uv=vec3((q.z+10.)/20.,q.y/3.,d.x>0.?1.:0.); }
  else if(t==ty){ if(d.y<0.) return vec3(0.); uv=vec3((q.z+10.)/20.,(q.x+1.6)/3.2,2.); }
  else { if(abs(d.z>0.?uEnds.y:uEnds.x)<10.05) return vec3(0.); uv=vec3((q.x+1.6)/6.4+(d.z>0.?.5:0.),q.y/3.,3.); }
  return textureLod(uMask,uv,lod).rgb;
}
vec3 toW(vec3 d){ return normalize(gM*d); }
vec3 skyAt(vec3 d){ vec3 w=toW(d); return min(ltSkyColor(w),vec3(4.)); }
vec3 dayFill(){
#if NUM_HEMI_LIGHTS > 0
  return hemisphereLights[0].skyColor*.10+ltHorizon*.05;
#else
  return ltHorizon*.12;
#endif
}
vec3 lampAt(vec3 q){ float a=0.; for(int i=0;i<8;i++){ vec3 d=uLamps[i].xyz-q; a+=uLamps[i].w/(dot(d,d)+.35); } return uLampTint*a*uLamp*.9; }
/** What a mirror at p shows inside the carriage. */
vec3 roomSeen(vec3 p,vec3 d,float lod,bool march){
  float t; vec3 T=through(p,d,lod,t); vec3 q=p+d*t; vec3 day=dayFill(); vec3 wall=(q.y>2.1?uCeil:q.y<.08?uPal[0]*.6:uWall)*(day*1.4+lampAt(q)); vec3 c=mix(wall,skyAt(d),T);
  #ifndef LOW
  if(march){ float a=0.; vec3 h=vec3(0.); float j=fract(dot(gl_FragCoord.xy,vec2(.7548,.5698))); float st=min(t,5.)/16.; for(int i=0;i<16;i++){ vec3 r=p+d*st*(float(i)+j+.15); vec4 v=vol(r); float k=v.a*(1.-a); h+=v.rgb*v.rgb*k; a+=k; if(a>.95) break; } if(a>.02){ vec3 r=p+d*st*8.; c=mix(c,h/a*(day*2.2+lampAt(r)),min(1.,a*1.3)); } }
  #endif
  return c;
}`;
const FRAG_HEAD = /* glsl */ `
precision highp sampler3D; precision highp sampler2DArray;
#include <common>
#include <packing>
#include <lights_pars_begin>
${SKY_GLSL}
#include <fog_pars_fragment>
#include <shadowmap_pars_fragment>
#include <clipping_planes_pars_fragment>
uniform mat4 uCar; uniform mat4 modelMatrix;
${LIGHT}`;
/** Colour, grain and polish of each pattern. */
const SURFACE = /* glsl */ `
struct Surf { vec3 c; float r,m,g,sheen,thin; vec3 n; };
vec2 flatUV(vec3 p,vec3 n){ vec3 a=abs(n); return a.x>a.y&&a.x>a.z?p.zy:a.y>a.z?p.zx:p.xy; }
Surf surface(vec3 n){
  Surf s; s.c=vC; s.r=vMat.r; s.m=vMat.g; s.g=vMat.a*4.; s.sheen=0.; s.thin=0.; s.n=n; int k=int(vMat.b*255.+.5); vec3 p=vP; vec2 uv=flatUV(p,n);
  if(k>=1&&k<=3){ vec3 a=abs(n); vec2 q=k==1?vec2(p.z,a.y>.6?p.x:p.y):k==2?vec2(p.y,a.x>.6?p.z:p.x):vec2(p.x,a.y>.6?p.z:p.y); vec4 w=texture2D(uNoise,q*vec2(.22,1.9)+s.c.rg*3.),f=texture2D(uNoise,q*vec2(.5,9.)); float ring=.5+.5*sin(q.y*46.+w.a*17.+w.r*7.); s.c*=mix(.66,1.22,w.r)*mix(.86,1.08,ring)*mix(.88,1.1,f.g); s.r*=mix(.8,1.25,w.r); }
  else if(k==4){ vec4 w=texture2D(uNoise,uv*1.7); s.c*=mix(.78,1.16,w.r); s.sheen=1.; }
  else if(k==5){ vec2 q=p.xz; float e=.86-abs(q.x); vec2 t=vec2(abs(q.x),q.y)/.42; vec2 i=floor(t),f=fract(t)-.5; float r=length(f),an=atan(f.y,f.x); float pet=.30+.13*cos(an*8.); float star=smoothstep(.02,-.02,r-pet),core=smoothstep(.02,-.02,r-.11),lat=smoothstep(.035,.015,abs(abs(f.x)+abs(f.y)-.5)); vec3 c=uPal[0]; c=mix(c,uPal[1],star); c=mix(c,uPal[2],core); c=mix(c,uPal[2],lat*.8);
    float b=smoothstep(.2,.19,e); float zig=step(abs(fract(q.y*5.)-.5)*.13+.04,e)*step(e,.15); c=mix(c,mix(uPal[1],uPal[2],zig),b); c=mix(c,uPal[2],smoothstep(.012,.006,abs(e-.2))+smoothstep(.012,.006,abs(e-.025))); c=e<0.?vC:c; vec4 w=texture2D(uNoise,q*3.1); s.c=c*mix(.72,1.12,w.g)*mix(.85,1.1,texture2D(uNoise,q*.31).r); s.sheen=e<0.?0.:.5; if(e<0.){ vec4 g=texture2D(uNoise,q.yx*vec2(.25,2.2)); s.c*=mix(.6,1.2,g.r); s.r=.32; } }
  else if(k==6){ vec4 w=texture2D(uNoise,uv*4.); s.c*=mix(.8,1.12,w.b)*mix(.8,1.1,texture2D(uNoise,uv*.6).r); s.r*=mix(.8,1.2,w.b); }
  else if(k==7){ vec4 w=texture2D(uNoise,uv*2.2); s.r=clamp(s.r*mix(.7,1.5,w.r),.05,1.); s.c*=mix(.82,1.06,w.a); }
  else if(k==9){ vec2 t=uv/vec2(.22,.30); float ro=floor(t.y); t.x+=.5*mod(ro,2.); vec2 f=vec2(fract(t.x)-.5,fract(t.y)); vec2 q=vec2(abs(f.x),f.y); float edge=.40*pow(max(0.,sin(3.1416*pow(q.y,.8))),.75); float in1=smoothstep(.0,.03,edge-q.x),barb=.5+.5*sin((q.y*1.2+q.x*1.7)*62.),stem=smoothstep(.018,.008,q.x),rimL=smoothstep(.035,.015,abs(edge-q.x)); float eye=smoothstep(.012,-.012,length(vec2(f.x,(f.y-.66)*1.3))-.105),eye2=smoothstep(.012,-.012,length(vec2(f.x,(f.y-.66)*1.3))-.05); vec3 b0=s.c; s.c=mix(b0,mix(b0,uPal[3],.34),in1*(.45+.55*barb)); s.c=mix(s.c,uPal[3],max(stem*.7,rimL*.6)*step(.03,q.y)); s.c=mix(s.c,uPal[2]*.75,eye*.8); s.c=mix(s.c,b0*.8,eye2); s.c*=mix(.88,1.08,texture2D(uNoise,uv*2.).g); }
  else if(k==10){ vec2 t=uv/.2; vec2 i=floor(t),f=abs(fract(t)-.5); float gr=smoothstep(.47,.485,max(f.x,f.y)); float ch=mod(i.x+i.y,2.); float dia=smoothstep(.02,-.01,f.x+f.y-.22); vec3 c=mix(uPal[0],uPal[1],ch); c=mix(c,uPal[2],dia*(1.-ch)); s.c=mix(c*mix(.85,1.1,texture2D(uNoise,i*.137).r),vec3(.16,.14,.12),gr); s.r=mix(.22,.9,gr); }
  else if(k==11){ s.thin=1.; float v=texture2D(uNoise,uv*3.).r; s.c*=mix(.7,1.3,v); }
  else if(k==12){ s.c*=.94+.08*sin(uv.x*900.)*sin(uv.y*900.)*0.+.06*texture2D(uNoise,uv*9.).g; s.thin=.35; }
  else if(k==13){ vec4 w=texture2D(uNoise,uv*.9); float v=abs(texture2D(uNoise,uv*.5+w.ra*.3).r-.5); s.c=mix(s.c*.45,s.c,smoothstep(0.,.07,v)); }
  else if(k==14){ float i=floor(uv.x/.034),h=fract(sin(i*12.98+floor(uv.y*3.)*7.1)*43758.5),e=fract(uv.x/.034); vec3 c=mix(uPal[1],uPal[0],step(.33,h)); c=mix(c,vec3(.30,.17,.07),step(.62,h)); c=mix(c,vec3(.05,.11,.10),step(.82,h)); float bd=smoothstep(.02,.01,abs(fract(uv.y*3.)-.3))+smoothstep(.02,.01,abs(fract(uv.y*3.)-.72)); s.c=mix(c,vec3(.62,.42,.14),bd*step(.4,h))*(.45+.55*sin(e*3.14)); }
  else if(k==15){ vec2 q=p.zx*vec2(1.,1.); vec2 i=floor(q*7.),f=fract(q*7.)-.5; float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5),h2=fract(h*91.7); float d=length(f-(vec2(h2,fract(h*37.))-.5)*.7); float on=step(.45,h); float star=smoothstep(.09*h2+.035,.0,d)*on; s.c=mix(s.c*mix(.75,1.2,texture2D(uNoise,q*.4).r),vec3(1.,.72,.30),star); s.g+=star*.5; s.m=star; }
  else if(k==16){ vec2 t=vec2(p.z,p.x)/.4,f=fract(t)-.5; float r=length(f); s.c*=.86+.14*cos(r*22.)*smoothstep(.5,.3,r)+.1*smoothstep(.44,.49,max(abs(f.x),abs(f.y))); }
  else if(k==17){ vec4 w=texture2D(uNoise,uv*2.6); s.c*=mix(.7,1.2,w.r); s.r*=mix(.8,1.2,w.b); }
  else if(k==18){ s.c*=mix(.5,1.4,texture2D(uNoise,uv*5.).g); }
  else if(k==19){ vec2 q=p.xz*3.; float a=texture2D(uNoise,q*.2+uT*.03).r-texture2D(uNoise,q*.23-uT*.026).r; s.n=normalize(n+vec3(a,0.,-a)*.5); s.r=.05; }
  return s;
}`;
const CABIN = /* glsl */ `
${FRAG_HEAD}
${SURFACE}
void main(){
  #include <clipping_planes_fragment>
  #ifdef GUEST
    gM=mat3(uCar);
  #else
    gM=mat3(modelMatrix);
  #endif
  vec3 p=vP,V=normalize(vCam-p),n=normalize(vN); if(dot(n,V)<0.) n=-n; Surf s=surface(n); n=s.n; vec3 o=p+n*.03;
  mat3 toL=transpose(gM); vec3 day=dayFill(),diff=vec3(0.),spec=vec3(0.); float NV=max(dot(n,V),.001);
  
  #ifdef LOW
  float ao=1.-.7*vol(p+n*.17).a;
  #else
  float ao=1.-.34*vol(p+n*.10).a-.26*vol(p+n*.22).a-.2*vol(p+n*.42).a;
  #endif
  ao*=mix(.72,1.,smoothstep(0.,.35,p.y+.35*n.y))*mix(.75,1.,smoothstep(0.,.5,1.42-abs(p.x)+.5*abs(n.x))); ao=clamp(ao,.3,1.);
  vec3 F0=mix(vec3(.04),s.c,s.m); float rough=clamp(s.r,.05,1.),shin=2./(rough*rough*rough*rough+.0015),nrm=(shin+8.)/25.;
  // Sun through the openings, past the furniture, unless something outside is in the way.
  #if NUM_DIR_LIGHTS > 0
  { vec3 Lw=inverseTransformDirection(directionalLights[0].direction,viewMatrix),L=normalize(toL*Lw),sc=directionalLights[0].color; float D=dot(n,L),nl=mix(max(D,0.),max(abs(D),.35),s.thin*.8); if(nl>.001&&max(sc.r,max(sc.g,sc.b))>.01){ float t; 
    #ifdef LOW
    vec3 T=through(o,L,.6,t);
    #else
    vec3 T=through(o,L,0.,t); T=through(o,L,log2(max(1.,(t*.022+.012)*uRes)),t);
    #endif
    if(max(T.r,max(T.g,T.b))>.004){ float ex=.45+((o+L*t).y<2.7?.3/max(abs(L.x),.1):0.); T*=outsideShadow(vW+gM*(L*(t+ex)));
    #ifdef LOW
    const int K=2;
    #else
    const int K=9;
    #endif
    float a=0.,j=.5+.5*fract(dot(gl_FragCoord.xy,vec2(.7548,.5698))),st=min(t,1.9)/float(K); for(int i=0;i<K;i++) a+=vol(p+n*.09+L*(.08+st*(float(i)+j))).a; T*=exp(-a*2.1*st/.2); diff+=sc*T*nl*.42; vec3 H=normalize(L+V); spec+=sc*T*F0*pow(max(dot(n,H),0.),shin)*nrm*nl*.5; } } }
  #endif
  // Sky from each side, in that side's own colour.
  float gain=1.; 
  for(int i=0;i<2;i++){ float sd=i==0?-1.:1.,d=max(.05,1.45-sd*p.x); vec3 dir=normalize(vec3(sd*(d+.25),1.5-p.y,0.)); vec3 w=textureLod(uMask,vec3((p.z+n.z*.5+10.)/20.,.5,i==0?0.:1.),log2(uRes*(.5+d*.55))).rgb; w=max(w,vec3((i==0?uDoor.x:uDoor.y)*.8*smoothstep(1.9,.3,abs(p.z)))); float f=pow(max(0.,dot(n,dir)*.55+.45),1.5); vec3 up=uSide[i],dn=ltGround*.5+ltHorizon*.22; vec3 col=mix(dn,up,clamp(.55+n.y*.5,0.,1.))+day*.6; diff+=col*w*f*(3.1/(1.+d*d*.42)); }
  { vec3 w=textureLod(uMask,vec3((p.z+10.)/20.,.5,2.),log2(uRes*.7)).rgb; diff+=uSide[2]*w*(.5+.5*n.y)*1.25; }
  if(uEnds.x<-10.05) diff+=skyAt(vec3(0.,.3,-1.))*.9*max(0.,.45-n.z*.55)*smoothstep(-6.,-9.6,p.z); if(uEnds.y>10.05) diff+=skyAt(vec3(0.,.3,1.))*.9*max(0.,.45+n.z*.55)*smoothstep(6.,9.6,p.z);
  diff+=day*1.5+ltHorizon*.08; diff+=lampAt(p)*.5+uLampTint*uLamp*vec3(.085,.09,.11)*(.8+.4*n.y); diff*=ao;
  // Lamps.
  for(int i=0;i<8;i++){ float w=uLamps[i].w; if(w<=0.) continue; vec3 d=uLamps[i].xyz-p; float q=dot(d,d); 
    #ifdef LOW
    if(q>10.) continue;
    #else
    if(q>30.) continue;
    #endif
    vec3 L=d*inversesqrt(q+1e-4); float at=w/(q+.12)*uLamp*(1.-q/30.); float nl=pow(max(0.,dot(n,L)*.7+.3),1.4); diff+=uLampTint*at*nl*2.1*mix(ao,1.,.25);
    #ifndef LOW
    vec3 H=normalize(L+V); spec+=uLampTint*F0*at*pow(max(dot(n,H),0.),min(shin,900.))*nrm*.6;
    #endif
  }
  // Mirrors: polish shows the windows and the room.
  float fr=pow(1.-NV,5.); vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*fr; vec3 R=reflect(-V,n);
  
  #ifdef LOW
  if(rough<.3){
  #else
  if(rough<.62){
  #endif
   vec3 e=roomSeen(o,R,log2(max(1.,uRes*rough*rough*1.6)),rough<.36); spec+=e*F*mix(1.,ao,.6)*(1.-smoothstep(.4,.62,rough)); }
  vec3 c=s.c*(1.-s.m)*diff+spec; c+=s.c*s.sheen*pow(1.-NV,2.5)*diff*.7; if(s.m>.5) c+=s.c*diff*.12;
  c+=s.c*s.g*(.015+uLamp*1.05);
  // The passage between carriages: a small lamp of its own, and daylight glowing through the leather.
  if(uIndoors>.5&&abs(p.z)>9.4&&abs(p.x)<1.3&&(p.z>0.||uEnds.x>-10.05)){ vec3 d=vec3(0.,2.05,sign(p.z)*10.5)-p; float q=dot(d,d),k=smoothstep(9.4,9.8,abs(p.z)); c+=s.c*k*(mix(uLampTint,vec3(1.),.45)*(.14+uLamp*.24)*(dot(n,d)*inversesqrt(q)*.4+.6)/(q+.35)+(ltZenith+ltHorizon)*.16*step(.4,p.y)); }
  #ifdef LOW
  c+=s.c*s.m*diff*.55;
  #endif
  if(uIndoors<.5&&p.z>10.01){
  #if NUM_DIR_LIGHTS > 0 && NUM_HEMI_LIGHTS > 0
    vec3 w=toW(dot(n,V)<0.?-n:n),Lo=inverseTransformDirection(directionalLights[0].direction,viewMatrix); c=s.c*(1.-s.m*.5)*(directionalLights[0].color*max(0.,dot(w,Lo))*outsideShadow(vW+w*.15)+mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,w.y*.5+.5))*.3183;
  #endif
  }
  // Under water the light ripples.
  if(uMed.x>.01){ vec2 q=p.xz*.55+p.y*.3; float a=texture2D(uNoise,q*.35+uT*.021).r,b=texture2D(uNoise,q*.41-uT*.019).r; c*=1.+uMed.x*(pow(1.-abs(a-b)*2.,9.)*1.3-.35)*step(.02,dot(diff,vec3(.33))); }
  gl_FragColor=vec4(max(c,0.),1.);
  if(uIndoors<.5){
    #include <fog_fragment>
  }
}`;
const HULL = /* glsl */ `
${FRAG_HEAD}
${SURFACE}
vec3 land(vec3 w,vec3 l){ vec3 c=min(ltSkyColor(normalize(vec3(w.x,max(w.y,0.),w.z))),vec3(6.)); float az=l.z/(abs(l.x)+.25); vec4 h=texture2D(uNoise,vec2(az*.06+uSlide*.0016,.37)); float hill=(h.r*.34+h.a*.12-.14)*step(uMed.z,.5)*(1.-uMed.x); vec3 g=mix(ltGround*.42,ltHorizon,.28)*mix(.75,1.15,texture2D(uNoise,vec2(az*.2+uSlide*.006,w.y*2.)).r); return mix(g,c,smoothstep(hill-.03,hill+.03,w.y)); }
void main(){
  #include <clipping_planes_fragment>
  gM=mat3(modelMatrix); vec3 p=vP,V=normalize(vCam-p),n=normalize(vN); if(dot(n,V)<0.) n=-n; Surf s=surface(n); vec3 wn=toW(s.n);
  float wet=ltWeather.z*(1.-uMed.x),NV=max(dot(n,V),.001); float grime=smoothstep(.9,-.9,p.y)*texture2D(uNoise,p.zy*vec2(.3,.6)).r; if(s.m<.5) s.c=mix(s.c,vec3(.075,.06,.05),grime*.32);
  float snow=ltWeather.w*smoothstep(.45,.8,wn.y+.25*(texture2D(uNoise,p.zx*.8).r-.5)); s.c=mix(s.c*(1.-.25*wet),vec3(.86,.9,.96),snow); s.r=mix(mix(s.r,s.r*.45,wet),.95,snow); s.m*=1.-snow;
  vec3 diff=vec3(0.),spec=vec3(0.),F0=mix(vec3(.05),s.c,s.m); float rough=clamp(s.r,.06,1.); vec3 Vw=toW(V);
  float ao=mix(.35,1.,smoothstep(-1.1,.1,p.y))*mix(.7,1.,smoothstep(1.2,1.5,abs(p.x)+step(2.2,p.y)+step(9.9,abs(p.z))));
  #if NUM_DIR_LIGHTS > 0
  { vec3 L=inverseTransformDirection(directionalLights[0].direction,viewMatrix),sc=directionalLights[0].color; float D=dot(wn,L),nl=clamp((D+.22)/1.22,0.,1.); nl*=mix(nl,1.,.72); if(nl>0.){ float sh=outsideShadow(vW+wn*.07); diff+=sc*nl*sh*.3183; float shin=2./(rough*rough*rough*rough+.0008); spec+=sc*sh*step(0.,D)*F0*pow(max(dot(wn,normalize(L+Vw)),0.),shin)*(shin+8.)/25.*.32; } }
  #endif
  #if NUM_HEMI_LIGHTS > 0
  diff+=mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,wn.y*.5+.5)*.3183*ao;
  #endif
  vec3 Rl=reflect(-V,s.n),Rw=toW(Rl); float fr=pow(1.-NV,5.); vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*fr; vec3 e=mix(land(Rw,Rl),mix(ltHorizon,ltZenith,clamp(Rw.y,0.,1.)),smoothstep(.25,.7,rough)); spec+=e*F*mix(1.,ao,.8)*(1.-.75*smoothstep(.4,1.,rough));
  float rim=pow(1.-NV,3.); diff+=mix(ltHorizon,ltZenith,clamp(wn.y,0.,1.))*rim*ltGlow.z*clamp(wn.y*.5+.65,0.,1.);
  // Light from the windows spills on the sills and steps.
  vec3 c=s.c*(1.-s.m)*diff+spec; c+=uLampTint*s.c*uLamp*.16*smoothstep(.75,.2,p.y)*smoothstep(-1.2,.0,p.y)*step(.6,n.y); c+=s.c*s.g*(.25+uLamp*1.4);
  if(uMed.x>.01){ vec2 q=vW.xz*.4+vW.y*.2; float a=texture2D(uNoise,q*.35+uT*.021).r,b=texture2D(uNoise,q*.41-uT*.019).r; c*=1.+uMed.x*pow(1.-abs(a-b)*2.,9.)*1.2*max(0.,wn.y); }
  if(uIndoors>.5&&abs(p.z)>9.7&&abs(p.x)<1.){ vec3 d=vec3(0.,2.05,sign(p.z)*10.5)-p; c=mix(s.c,vec3(.17,.075,.045),.85)*(mix(uLampTint,vec3(1.),.45)*(.3+uLamp*.5)/(dot(d,d)+.4)+(ltZenith+ltHorizon)*.14); }
  c+=s.c*uLampTint*uLamp*.22*smoothstep(1.9,.3,abs(p.y-.9))*step(1.45,abs(p.x));
  gl_FragColor=vec4(max(c,0.),1.);
  #include <fog_fragment>
}`;
const GLASS = /* glsl */ `
${FRAG_HEAD}
uniform vec3 uTints[6];
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
/** Beads that sit, swell and fade. Returns offset toward the rim, and cover. */
vec3 beads(vec2 u,float sz,float amt,float rate){ vec2 g=u/sz,i=floor(g),f=fract(g)-.5; float h=h1(i),h2=h1(i+17.3); float life=fract(uT*rate*(.4+h)+h2); float r=(.12+.3*h2)*smoothstep(0.,.15,life)*smoothstep(1.,.8,life)*step(h,amt); vec2 d=f-(vec2(h2,fract(h*17.))-.5)*.5; d.y*=.86; float l=length(d); return vec3(d/max(r,.01),step(.02,r)*smoothstep(max(r,.02),max(r,.02)*.72,l)); }
/** Drops that run, dragged back by the speed of the train, leaving a broken trail. */
vec3 runs(vec2 u,vec2 f,float w,float amt,float sp){ vec2 s=vec2(-f.y,f.x); float a=dot(u,s),b=dot(u,f); float col=floor(a/w),h=h1(vec2(col,3.7)),h2=h1(vec2(col,9.1)); if(h>amt) return vec3(0.); a=a-(col+.5)*w; a+=.18*w*sin(b*15.+h*40.)+.1*w*sin(b*37.+h2*20.); float S=.5+.5*h2,q=b/S-uFlow.x*sp*(.35+h2*.8)*.5+h*31.,c=floor(q); float y=(1.-fract(q))*S-.03; float hd=h1(vec2(col,c)); if(hd>.75) return vec3(0.); float r=.0042+.0045*hd; vec2 d=vec2(a-(hd-.4)*w*.4,y); vec2 o=d/r; o.y*=o.y>0.?.62:1.; float m=smoothstep(1.,.75,length(o)); if(m>.01) return vec3(o.x*s-o.y*f,m); float tw=r*.55*smoothstep(.34,.0,y)*step(0.,y); float tr=smoothstep(tw,tw*.35,abs(d.x))*step(.0005,tw)*.55; float bead=smoothstep(.45,.6,texture2D(uNoise,vec2(col*.13+.2,b*1.6)).b); tr*=mix(.45,1.,bead); return vec3(d.x/max(tw,1e-4)*s,tr); }
void main(){
  #include <clipping_planes_fragment>
  gM=mat3(modelMatrix); vec3 p=vP,E=vCam-p; float dist=length(E); vec3 V=E/dist,n=normalize(vN); if(dot(n,V)<0.) n=-n; float NV=dot(n,V); vec2 u=abs(n.y)>.7?p.zx:abs(n.z)>.7?p.xy:p.zy; int kind=int(vMat.b*255.+.5); bool roof=abs(n.y)>.7;
  float inn=uIndoors,fr=.045+.955*pow(1.-NV,5.); vec3 add=vec3(0.); float cover=.03; vec3 tint=vec3(.55,.68,.66)*skyAt(-V)*.03; vec3 R=reflect(-V,n);
  if(inn>.5&&dot(n,vec3(0.)-vec3(p.x,p.y-1.4,0.))>0.){ vec3 e=roomSeen(p+n*.05,R,1.5,true); add+=e*(fr*.55+.004); vec3 q=p+n*.05; for(int i=0;i<8;i++){ vec3 d=uLamps[i].xyz-q; float w=uLamps[i].w; if(w<=0.) continue; float g=max(0.,dot(normalize(d),R)); add+=uLampTint*uLamp*pow(g,2600.)*1.6*min(1.,w)*(.3+fr*2.)+uLampTint*uLamp*pow(g,90.)*.012; } }
  else { vec3 w=toW(R); add+=min(ltSkyColor(normalize(vec3(w.x,abs(w.y)*.6+.02,w.z))),vec3(3.))*(fr+.10)*mix(.8,1.1,texture2D(uNoise,vec2(u.x*.15+uSlide*.004,u.y*.3)).r); cover+=.12; }
  // Stained fans in the saloon.
  if(kind==1&&p.y>vAn.y){ vec2 q=vec2(p.z-vAn.z,(p.y-vAn.y)/.26); float r=length(q),a=atan(q.y,q.x)/3.14159*9.; float i=floor(a),fa=abs(fract(a)-.5); vec3 c=r<.3?uTints[3]:r<.52?(mod(i,2.)>.5?uTints[0]:uTints[1]):(mod(i,3.)<.5?uTints[2]:mod(i,3.)<1.5?uTints[5]:uTints[4]); float lead=max(smoothstep(.022,.014,min(abs(r-.3),abs(r-.52))),smoothstep(.012,.006,(.5-fa)*r*.349)*step(.05,r)); vec3 sk=skyAt(-V)*1.15+skyAt(vec3(p.x>0.?1.:-1.,.5,0.))*.35; c*=mix(.75,1.25,texture2D(uNoise,u*1.6).r); add=mix(c*(sk+uLampTint*uLamp*(.05+.35*(1.-inn))),vec3(.03)*uLamp+.012,lead)+add*.6; cover=mix(.86,1.,lead); }
  // The pane's nearness to its frame, for frost and mist.
  float open=roof?textureLod(uMask,vec3((p.z+10.)/20.,(p.x+1.6)/3.2,2.),3.6).g:abs(n.z)>.7?1.:textureLod(uMask,vec3((p.z+10.)/20.,p.y/3.,p.x>0.?1.:0.),3.8).g; float edge=clamp(1.-open,0.,1.);
  float rain=uGlass.x; vec3 dr=vec3(0.);
  if(rain>.01){ vec2 f=normalize(vec2(uFlow.y,-1.)); if(roof) f=normalize(vec2(uFlow.y+.2,.25*sign(p.x))); dr=runs(u,f,.085,rain*.75,1.); vec3 d2=runs(u+.37,f,.055,rain*.5,.7); if(d2.z>dr.z) dr=d2; d2=beads(u,.046,rain*.5,.07); if(d2.z>dr.z) dr=d2; 
    #ifndef LOW
    d2=beads(u+.011,.0145,rain*.42,.1); if(d2.z>dr.z) dr=d2*vec3(1.,1.,.7);
    #endif
    float fall=texture2D(uNoise,vec2(u.x*3.+u.y*uFlow.y*3.,u.y*.12+uT*2.3)).g; add+=ltHorizon*smoothstep(.72,.95,fall)*.10*rain; }
  if(uMed.x>.01){ vec2 f=normalize(vec2(-uFlow.y*.6,1.)); vec3 b=runs(u*vec2(1.,-1.)+.5,vec2(f.x,-f.y),.12,.5*uMed.x,1.6); b.y*=-1.; if(b.z>dr.z) dr=b*vec3(1.,1.,.55); }
  float fade=smoothstep(9.,3.,dist);
  if(dr.z>.01){ float m=dr.z*fade; vec3 T=roof?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 off=roof?vec3(dr.y,0.,dr.x):vec3(0.,dr.y,dr.x); vec3 d=normalize(-V-off*1.15); vec3 c=skyAt(d); float l2=dot(dr.xy,dr.xy); c*=mix(1.12,.45,smoothstep(.35,1.05,l2)); c+=ltHorizon*smoothstep(.12,.0,length(dr.xy-vec2(-.35,.45)))*.7; c+=uLampTint*uLamp*.03*inn; add=mix(add,c,m*.9); cover=mix(cover,1.,m*.62); }
  float fz=uGlass.y; if(fz>.01){ vec4 a=texture2D(uNoise,u*.9),b=texture2D(uNoise,u*3.7+a.ra*.25); float fern=pow(1.-abs(b.r-.5)*2.,3.)*.6+pow(1.-b.b,6.)*.5; float k=smoothstep(.95-fz*.62,1.15-fz*.45,edge*1.05+.38*a.r+.10*fern-.05); k*=.55+.5*fern; k=clamp(k,0.,.95)*fade; add=mix(add,(skyAt(vec3(p.x>0.?1.:-1.,.35,0.))*.55+ltHorizon*.25+uLampTint*uLamp*.10*inn)*(.75+.5*fern),k); cover=mix(cover,.96,k); }
  float hz=uGlass.z; if(hz>.01){ float k=smoothstep(.25,1.,edge+.25*texture2D(uNoise,u*.7).r)*hz*.5*(1.-dr.z); add+=(skyAt(-V)*.6+uLampTint*uLamp*.06*inn)*k; cover=mix(cover,.8,k); }
  float ds=uGlass.w; if(ds>.01){ float k=ds*(.12+.55*smoothstep(.3,1.,edge)*texture2D(uNoise,u*1.3).r+.25*smoothstep(.62,.8,texture2D(uNoise,u*7.).g)); add+=ltHorizon*.35*k; cover=mix(cover,.8,k); }
  if(uMed.z>.01){ float sp=smoothstep(.78,.92,texture2D(uNoise,u*5.).b)*smoothstep(.2,.9,edge); add+=(ltSunColor*.10+.04)*sp*uMed.z; }
  float smear=pow(max(0.,dot(-toW(V),ltSunDir)),40.); add+=ltSunColor*smear*.05*(.4+texture2D(uNoise,u*vec2(.8,2.)).r);
  vec3 col=add+tint; if(inn<.5){ float far=smoothstep(28.,60.,dist)*uLamp; col+=uLampTint*vec3(1.,.85,.7)*far*.55; cover=max(cover,far*.6); float f=1.-exp(-ltFog.x*dist); col*=1.-f; cover*=1.-f; } gl_FragColor=vec4(max(col,0.),clamp(cover,0.,1.));
}`;

function base(room: Room | null) {
  const u = UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog, { uCar: { value: new Matrix4() }, uNext: { value: new Matrix4() }, uRes: { value: 51 }, uWall: { value: new Color() }, uCeil: { value: new Color() }, uEnds: { value: new Vector2(-10, 10) }, uSide: { value: [new Color(), new Color(), new Color()] } }]) as Record<string, { value: unknown }>; Object.assign(u, live);
  u.uMask = { value: room?.mask ?? null }; u.uVol = { value: room?.vol ?? null }; u.uLamps = { value: room?.lamps ?? Array.from({ length: 8 }, () => new Vector4()) }; u.uPal = { value: (room?.pal ?? ['#333', '#444', '#555', '#666']).map((c) => new Color(c)) }; u.uTints = { value: TINTS.map((c) => new Color(c)) };
  if (room) { (u.uWall.value as Color).set(room.wall); (u.uCeil.value as Color).set(room.ceil); (u.uEnds.value as Vector2).set(...room.ends); u.uRes.value = room.high ? 51.2 : 25.6; } return u;
}
const make = (room: Room | null, frag: string, o: { defines?: Record<string, string>; glass?: boolean; name: string }) => { const m = new ShaderMaterial({ name: o.name, uniforms: base(room), vertexShader: VERT, fragmentShader: frag, lights: true, fog: true, clipping: true, vertexColors: true, side: DoubleSide, defines: { ...(room && !room.high ? { LOW: '' } : {}), ...o.defines } }); if (o.glass) { m.transparent = true; m.premultipliedAlpha = true; m.depthWrite = false; m.side = FrontSide; m.side = DoubleSide; m.forceSinglePass = true; } return m; };
const _d = new Vector3(), _s = new Color();
/** Sky colour in a direction, as SKY_GLSL has it. */
function skyColour(d: Vector3, out: Color) { const u = styleUniforms, up = Math.max(0, d.y), dn = Math.max(0, -d.y), sd = Math.max(0, d.dot(u.ltSunDir.value)), k = Math.min(1, Math.abs(d.y) / 0.5), low = 1 - k * k * (3 - 2 * k); out.copy(u.ltHorizon.value).lerp(u.ltZenith.value, 1 - (1 - up) ** 2.6).lerp(u.ltGround.value, 1 - (1 - dn) ** 4); const g = u.ltGlow.value; return out.add(_s.copy(u.ltSunColor.value).multiplyScalar(g.x * (sd ** g.y * 0.55 + sd ** 2.5 * 0.22 * low))); }
/** Call before a room is drawn: what the sky looks like out of each side, in the space being drawn now. */
export function lookOut(m: ShaderMaterial, car: Matrix4) { const c = m.uniforms.uSide.value as Color[]; skyColour(_d.set(-0.912, 0.41, 0).transformDirection(car), c[0]); skyColour(_d.set(0.912, 0.41, 0).transformDirection(car), c[1]); skyColour(_d.set(0, 1, 0).transformDirection(car), c[2]); m.uniformsNeedUpdate = true; }
export const cabinMaterial = (r: Room) => make(r, CABIN, { name: 'train-cabin' });
export const guestMaterial = (r: Room) => make(r, CABIN, { name: 'train-guest', defines: { GUEST: '' } });
export const hullMaterial = (r: Room) => make(r, HULL, { name: 'train-hull' });
export const glassMaterial = (r: Room) => make(r, GLASS, { name: 'train-glass', glass: true });
export { Vector3 };
