/**
 * What a doorway looks like. A gate is drawn on both of its sides: a frame
 * around the opening, plus a veil across it that thins as the train comes near.
 *
 * Local frame: origin on the rail, -Z along travel, +Y up. Unit = opening radius.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  TorusGeometry,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three';
import type { ColorRepresentation, Object3D } from 'three';
import { SKY_GLSL } from '../core/style';

export type GateKind = 'ring' | 'tunnel' | 'water' | 'cloud' | 'mirror' | 'iris' | 'none';

export interface GateStyle {
  kind: GateKind;
  /** Opening radius in metres. At least 5 for the train to fit. Default 14, tunnels 7. */
  radius?: number;
  color?: ColorRepresentation;
}

export const TRAIN_CENTER_Y = 2.6;
/** The camera sees only this layer while the train is drawn by itself. */
export const TRAIN_LAYER = 29;

const NOISE = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}
`;

/** The light of the air in whichever scene this side of the gate stands, so cloud is dark at night. */
const AIR = /* glsl */ `
${SKY_GLSL}
vec3 air(){ return clamp(mix(ltHorizon,ltZenith,.2)*1.12+ltSunColor*.06,vec3(.012),vec3(1.1)); }
`;

const VERT = /* glsl */ `
varying vec2 vP; varying vec3 vV; varying vec3 vN;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main(){ vP=position.xy; vec4 mvPosition=modelViewMatrix*vec4(position,1.); vV=-mvPosition.xyz; vN=normalMatrix*vec3(0.,0.,1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`;

/** One shader for every veil and halo, switched by `kind`, so there is one program to warm. */
const FRAG = /* glsl */ `
#define TRAIN_MID 0.
uniform float time, veil, near, kind, sweep, radius, sill, inner; uniform vec3 tint;
varying vec2 vP; varying vec3 vV; varying vec3 vN;
#include <common>
#include <fog_pars_fragment>
${AIR}
#include <logdepthbuf_pars_fragment>
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float r=length(vP), a=atan(vP.y,vP.x);
  vec3 c=tint; float al=0.;
  float fres=1.-abs(dot(normalize(vV),normalize(vN)));
  if(kind<.5){            // ring: light combed inwards from the rim
    float w=fbm(vec2(a*2.5+time*.25,r*5.-time*.9));
    float rim=smoothstep(.55,1.,r);
    al=veil*(.75+.25*w)+rim*rim*(.25+.6*w)*(1.-near*.6);
    c=mix(tint*.35,mix(tint,vec3(1.),.55),rim*w+veil*w*.4);
  }else if(kind<1.5){     // tunnel: darkness that clears
    al=max(veil,smoothstep(.72,1.,r)*.85*(1.-near*.4)); c=tint*.03;
  }else if(kind<2.5){     // water: ripples running out from the train
    float t=time*2.2; float w=sin(r*26.-t*3.)*.5+.5; w*=fbm(vP*4.+t*.2);
    float ca=pow(abs(sin(fbm(vP*3.+time*.15)*9.)),8.);
    al=veil*.9+(.10+.35*w*(1.-r*.5)+.25*ca)*(1.-near)+fres*.25*(1.-near);
    c=mix(tint*.5,vec3(.85,1.,1.),clamp(w*.7+ca*.8,0.,1.));
  }else if(kind<3.5){     // cloud: a soft collar that hides the edge of the opening from any distance
    float w=fbm(vP*2.6+vec2(time*.05,-time*.03)), q=r+(w-.45)*.75;
    float inner=smoothstep(mix(.55,.8,near),1.,max(q,r*r)), outer=1.-smoothstep(1.12,1.88,r+(w-.45)*.9*smoothstep(1.,1.25,r));
    al=max(r<1.?veil:0.,inner*outer); c=tint*air()*mix(.8,1.04,smoothstep(.25,.65,w+vP.y*.12));
  }else if(kind<4.5){     // mirror: silver shards that turn clear one by one
    vec2 g=vP*4.; vec2 id=floor(g+vec2(n2(g*1.3),n2(g*1.3+9.))*1.2);
    float k=h21(id); float on=1.-step(veil*1.05,k);
    float sheen=.5+.5*sin(k*40.+vV.x*.25+vV.y*.4+time*.6);
    al=on*.92+(1.-on)*.10*sheen*(1.-near); c=mix(tint*.55,vec3(1.),sheen*sheen*.7);
  }else{                  // iris: blades
    float w=fbm(vec2(a*3.,time*.3)); al=veil; c=tint*(.1+.25*w);
  }
  if(vP.y<sill) discard;
  if(r>1.&&(kind<2.5||kind>3.5)) discard;
  al=clamp(al,0.,1.);
  if(inner>.5){          // drawn again over the train: only the slice inside its walls
    vec2 q=abs(vP*radius-vec2(0.,TRAIN_MID))-vec2(1.02,.98);
    if(length(max(q,0.))+min(max(q.x,q.y),0.)>.42) discard;
    if(kind>2.5&&kind<3.5) al=0.;
  }
  if(sweep>0.){          // light tracing the carriage walls where the doorway cuts through them
    vec2 m=vP*radius-vec2(0.,TRAIN_MID);
    vec2 q=abs(m)-vec2(1.02,.98);
    float d=abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.42);
    float w=.6+.4*n2(vec2(atan(m.y,m.x)*6.,time*5.));
    float g=(exp(-d*16.)*.95+exp(-d*3.5)*.22*w)*sweep;
    c=mix(c,mix(tint,vec3(1.),.6),g/(g+al+.001)); al=max(al,g);
  }
  gl_FragColor=vec4(c,al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const HALO_FRAG = /* glsl */ `
uniform float time, open, near; uniform vec3 tint; varying vec2 vP; varying vec3 vV; varying vec3 vN;
#include <common>
#include <logdepthbuf_pars_fragment>
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float r=length(vP), a=atan(vP.y,vP.x);
  float g=max(0.,1.-(r-1.)/.9); g=g*g*g;
  float ray=.45+.55*fbm(vec2(cos(a)*5.+time*.3,sin(a)*5.-time*.2));
  gl_FragColor=vec4(tint*g*ray*1.1*open,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const KIND: Record<GateKind, number> = {
  ring: 0,
  tunnel: 1,
  water: 2,
  cloud: 3,
  mirror: 4,
  iris: 5,
  none: 0,
};
const TINT: Record<GateKind, number> = {
  ring: 0xffc988,
  tunnel: 0x8c7f74,
  water: 0x59c6d8,
  cloud: 0xf1ece8,
  mirror: 0xdfe8f2,
  iris: 0xc99a55,
  none: 0xffffff,
};

function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Wedge-shaped stones round the opening. */
function masonry(color: Color): Object3D {
  const n = 28;
  const g = new BoxGeometry(1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * 0.8);
  g.computeVertexNormals();
  const m = new InstancedMesh(
    g,
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }),
    n * 2,
  );
  const r = rand(7);
  const M = new Matrix4();
  const q = new Quaternion();
  const c = new Color();
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < n; i++) {
      const a = ((i + k * 0.5) / n) * Math.PI * 2;
      const rad = k ? 1.42 : 1.14;
      const key = !k && i === n / 4;
      q.setFromAxisAngle(new Vector3(0, 0, 1), a - Math.PI / 2);
      M.compose(
        new Vector3(Math.cos(a) * rad, Math.sin(a) * rad, 0),
        q,
        new Vector3(k ? 0.34 : 0.27, key ? 0.4 : 0.28, (k ? 0.36 : 0.5) + r() * 0.06),
      );
      m.setMatrixAt(k * n + i, M);
      m.setColorAt(k * n + i, c.copy(color).multiplyScalar(0.75 + r() * 0.4));
    }
  return m;
}

/** Soft puffs that always face the eye, lit from above, thickest at the rim. */
function puffs(uniforms: Record<string, { value: unknown }>): Object3D {
  const n = 120;
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
uniform float time; varying vec2 vQ; varying float vSeed; varying float vUp; varying float vFade;
void main(){
 vQ=position.xy; vSeed=instanceColor.r; 
 vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 float size=length((modelMatrix*instanceMatrix*vec4(1.,0.,0.,0.)).xyz);
 float a=vSeed*6.28+time*.04*(vSeed-.5);
 vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;
 vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;
 vUp=dot(vec3(position.xy,.35),up);
 vFade=smoothstep(1.,8.,-c.z);
 vec4 mvPosition=c+vec4(position.xy*size,0.,0.); vQ=r;
 gl_Position=projectionMatrix*mvPosition;
 #include <logdepthbuf_vertex>
 #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <fog_pars_fragment>
${AIR}
#include <logdepthbuf_pars_fragment>
uniform vec3 tint; uniform float time; varying vec2 vQ; varying float vSeed; varying float vUp; varying float vFade;
${NOISE}
void main(){
 #include <logdepthbuf_fragment>
 float r=length(vQ);
 float w=fbm(vQ*1.9+vSeed*40.+time*.03);
 float a=smoothstep(1.,.15,r+(w-.45)*.9);
 a*=a*.8*vFade; if(a<.01) discard;
 vec3 c=tint*air()*mix(.62,1.08,smoothstep(-.7,.8,vUp+(w-.5)*.9));
 gl_FragColor=vec4(c,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`,
    defines: { USE_INSTANCING_COLOR: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
  });
  const m = new InstancedMesh(new PlaneGeometry(2, 2), mat, n);
  const r = rand(21);
  const M = new Matrix4();
  const c = new Color();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 * 3 + r() * 0.3;
    const s = 0.3 + r() * 0.42;
    const rad = 0.86 + s * 0.3 + r() * r() * 0.8;
    M.makeScale(s, s, s).setPosition(Math.cos(a) * rad, Math.sin(a) * rad, (r() - 0.5) * 0.5);
    m.setMatrixAt(i, M);
    m.setColorAt(i, c.setRGB(r(), 0, 0));
  }
  m.frustumCulled = false;
  m.renderOrder = 7;
  return m;
}

/** Iris blades: each a curved leaf pivoting on the ring. */
function bladeGeometry(): BufferGeometry {
  const p: number[] = [];
  const idx: number[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * 1.25;
    p.push(Math.cos(a) - 1, Math.sin(a), 0);
    const k = 1 - 0.62 * Math.sin(t * Math.PI * 0.9 + 0.12);
    p.push(Math.cos(a) * k - 1, Math.sin(a) * k, 0);
    if (i < steps) {
      const o = i * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Gate {
  /** One model for each side of the seam. Same shape, so the frame stays put as you cross. */
  readonly sides: [Group, Group] = [new Group(), new Group()];
  readonly radius: number;
  readonly kind: GateKind;
  /** 0 shut, 1 fully open. */
  open = 0;
  /**
   * Where the opening stops at the bottom, in metres above the rail (negative is
   * below). Used where there is ground under the line, so nobody sees beneath it.
   */
  private sillY = -Infinity;
  private bars: Mesh[] = [];
  /** 1 hides the other side, 0 is clear. */
  veil = 1;
  private uniforms = {
    time: { value: 0 },
    veil: { value: 1 },
    near: { value: 0 },
    open: { value: 0 },
    kind: { value: 0 },
    sweep: { value: 0 },
    radius: { value: 1 },
    sill: { value: -9 },
    inner: { value: 0 },
    tint: { value: new Color() },
    ...UniformsUtils.clone(UniformsLib.fog),
  };
  private spin: Object3D[] = [];
  private blades: Object3D[] = [];
  private scaled: Object3D[] = [];
  private owned: { dispose(): void }[] = [];

  constructor(style: GateStyle) {
    this.kind = style.kind;
    this.radius = Math.max(5, style.radius ?? (this.kind === 'tunnel' ? 7 : 14));
    const color = new Color(style.color ?? TINT[this.kind]);
    this.uniforms.kind.value = KIND[this.kind];
    this.uniforms.tint.value.copy(color);
    this.uniforms.radius.value = this.radius;
    for (let i = 0; i < 2; i++) this.build(this.sides[i], color, i);
    for (const g of this.sides) {
      g.matrixAutoUpdate = false;
      g.traverse((o) => {
        const m = o as Mesh;
        if (m.geometry) this.owned.push(m.geometry, m.material as MeshStandardMaterial);
        if (o instanceof InstancedMesh) this.owned.push(o);
      });
    }
  }

  private build(root: Group, color: Color, side: number) {
    const hub = new Group();
    hub.position.y = TRAIN_CENTER_Y;
    hub.scale.setScalar(this.radius);
    root.add(hub);
    this.scaled.push(hub);
    if (this.kind === 'none') return;

    const veil = new Mesh(
      new CircleGeometry(this.kind === 'cloud' ? 1.9 : 1, 64),
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: VERT,
        fragmentShader: FRAG,
        fog: true,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    // A touch towards the side it is seen from, so it never fights the opening.
    veil.position.z = (side ? -1 : 1) * 0.004;
    veil.renderOrder = 5;
    veil.layers.enable(TRAIN_LAYER);
    veil.onBeforeRender = (_r, _s, camera, _g, material) => {
      this.uniforms.inner.value = camera.layers.isEnabled(0) ? 0 : 1;
      (material as ShaderMaterial).uniformsNeedUpdate = true;
    };
    hub.add(veil);

    if (this.kind !== 'cloud' && this.kind !== 'tunnel') {
      const bar = new Mesh(
        new BoxGeometry(1, 0.03, 0.06),
        new MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: 1.6 }),
      );
      bar.visible = false;
      this.bars.push(bar);
      hub.add(bar);
    }

    if (this.kind === 'ring' || this.kind === 'mirror' || this.kind === 'water') {
      const halo = new Mesh(
        new RingGeometry(1, 1.9, 64, 1),
        new ShaderMaterial({
          uniforms: this.uniforms,
          vertexShader: VERT,
          fragmentShader: HALO_FRAG,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          side: DoubleSide,
        }),
      );
      halo.renderOrder = 6;
      hub.add(halo);
    }

    if (this.kind === 'ring' || this.kind === 'iris') {
      const dark = new MeshStandardMaterial({ color: 0x2b2521, metalness: 0.85, roughness: 0.38 });
      const hot = new MeshStandardMaterial({
        color: 0x000000,
        emissive: color,
        emissiveIntensity: 2.4,
      });
      hub.add(new Mesh(new TorusGeometry(1.09, 0.075, 10, 72), dark));
      hub.add(new Mesh(new TorusGeometry(1.012, 0.014, 6, 72), hot));
      const turning = new Group();
      const teeth = new InstancedMesh(new BoxGeometry(0.05, 0.13, 0.16), dark, 24);
      const M = new Matrix4();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        M.makeRotationZ(a - Math.PI / 2).setPosition(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0);
        teeth.setMatrixAt(i, M);
      }
      turning.add(teeth, new Mesh(new TorusGeometry(1.29, 0.02, 6, 72), hot));
      hub.add(turning);
      this.spin.push(turning);
      if (this.kind === 'iris') {
        const leaf = bladeGeometry();
        const brass = new MeshStandardMaterial({
          color,
          metalness: 0.8,
          roughness: 0.35,
          side: DoubleSide,
        });
        for (let i = 0; i < 12; i++) {
          const arm = new Group();
          arm.rotation.z = (i / 12) * Math.PI * 2;
          const b = new Mesh(leaf, brass);
          b.position.set(1.04, 0, (side ? -1 : 1) * (0.012 + i * 0.0015));
          arm.add(b);
          hub.add(arm);
          this.blades.push(b);
        }
      }
    } else if (this.kind === 'tunnel') {
      // Dark rubble behind the facing stones, so no daylight shows between them.
      const back = new Mesh(
        new TorusGeometry(1.3, 0.26, 6, 40),
        new MeshStandardMaterial({ color: 0x2a2521, roughness: 1, flatShading: true }),
      );
      back.scale.z = 0.75;
      hub.add(back, masonry(color));
    } else if (this.kind === 'cloud') {
      hub.add(puffs(this.uniforms));
    } else if (this.kind === 'mirror') {
      const silver = new MeshStandardMaterial({
        color: 0xe9eef5,
        metalness: 1,
        roughness: 0.16,
        emissive: color,
        emissiveIntensity: 0.12,
      });
      hub.add(new Mesh(new TorusGeometry(1.06, 0.06, 12, 96), silver));
      const beads = new InstancedMesh(new IcosahedronGeometry(0.05, 1), silver, 36);
      const M = new Matrix4();
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const s = i % 3 ? 0.7 : 1.5;
        M.makeScale(s, s, s).setPosition(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
        beads.setMatrixAt(i, M);
      }
      hub.add(beads);
    } else if (this.kind === 'water') {
      const drops = new InstancedMesh(
        new PlaneGeometry(0.05, 0.05),
        new MeshStandardMaterial({ color: 0xe8ffff, emissive: color, emissiveIntensity: 0.6, side: DoubleSide }),
        80,
      );
      const r = rand(5);
      const M = new Matrix4();
      const q = new Quaternion();
      for (let i = 0; i < 80; i++) {
        const a = r() * Math.PI * 2;
        const d = 1.02 + r() * r() * 0.5;
        q.set(r() - 0.5, r() - 0.5, r() - 0.5, r()).normalize();
        const s = 0.4 + r();
        M.compose(
          new Vector3(Math.cos(a) * d, Math.sin(a) * d, (r() - 0.5) * 0.3),
          q,
          new Vector3(s, s, s),
        );
        drops.setMatrixAt(i, M);
      }
      hub.add(drops);
      this.spin.push(drops);
    }
  }

  get sill(): number {
    return this.sillY;
  }
  setSill(y: number): void {
    if (this.kind === 'cloud' || this.kind === 'tunnel') return;
    const c = (y - TRAIN_CENTER_Y) / this.radius;
    if (c < -0.97) return;
    this.sillY = y;
    this.uniforms.sill.value = c;
    // A lit threshold across the ring.
    const half = Math.sqrt(1 - c * c);
    for (const b of this.bars) {
      b.visible = true;
      b.position.y = c;
      b.scale.set(half * 2, 1, 1);
    }
  }

  /** Opening radius in metres at this moment. */
  get aperture(): number {
    const o = this.open;
    return this.radius * o * o * (3 - 2 * o);
  }

  /** near: 0 far away, 1 when the eye is at the doorway. */
  update(time: number, near: number, sweep = 0): void {
    const u = this.uniforms;
    u.time.value = time;
    u.near.value = near;
    u.sweep.value = sweep;
    u.veil.value = this.veil;
    u.open.value = this.open;
    const shown = this.kind === 'none' ? 1 : Math.max(0.0001, this.aperture / this.radius);
    // Rings and irises stand there from the start and open; the rest grow with the opening.
    const grows = this.kind !== 'iris' && this.kind !== 'tunnel';
    for (const h of this.scaled) {
      h.scale.setScalar(this.radius * (grows ? shown : 1));
      h.visible = this.open > 0.001 || !grows;
    }
    for (let i = 0; i < this.spin.length; i++) this.spin[i].rotation.z = time * (i % 2 ? 0.12 : 0.12);
    const o = this.open;
    for (const b of this.blades) b.rotation.z = -1.02 * o * o * (3 - 2 * o);
  }

  dispose() {
    for (const s of this.sides) s.removeFromParent();
    for (const d of new Set(this.owned)) d.dispose();
  }
}
