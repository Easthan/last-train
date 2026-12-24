/** From lit scene to finished picture: bloom, one filmic curve, each space's grade, grain. */
import { Camera, Color, DepthStencilFormat, DepthTexture, HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Scene, UnsignedByteType, UnsignedInt248Type, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three';
import { clamp } from './rng';
import type { Grade } from './env';
import type { Quality } from './types';
const VS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fs: string, uniforms: Record<string, { value: unknown }>) => new ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
export class Post {
  target!: WebGLRenderTarget; private mips: WebGLRenderTarget[] = []; private scene = new Scene(); private cam: Camera = new OrthographicCamera(); private quad: Mesh;
  private down = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.); vec3 s=min(texture2D(t,v+o*px).rgb,vec3(30.)); c+=s; } c*=.25; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,1.7,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new Vector2() }, first: { value: 0 } });
  private up = pass(`varying vec2 v; uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.); c+=texture2D(t,v).rgb*4.; c+=(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb)*2.; c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb; gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*.9,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new Vector2() } });
  private final = pass(`varying vec2 v; uniform sampler2D t,b,o,y; uniform vec2 on; uniform vec4 g; uniform vec3 tint,shade; uniform vec3 fx; uniform vec2 res;
  float r(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  vec3 curve(vec3 x){ x*=.82; return clamp((x*(2.35*x+.08))/(x*(2.2*x+.62)+.12),0.,1.); }
  void main(){ vec3 c=texture2D(t,v).rgb; if(on.x>0.) c*=mix(vec3(1.),vec3(texture2D(o,v).x)+vec3(.05,.03,.07)*(1.-texture2D(o,v).x),on.x); if(on.y>0.) c+=texture2D(y,v).rgb*on.y; c+=texture2D(b,v).rgb*g.w*.32; c*=g.x*tint;
    float lum=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(lum),c,g.z); c=max(c,0.); c=curve(c);
    float l2=dot(c,vec3(.299,.587,.114)); c+= (shade-.5)*.11*(1.-smoothstep(0.,.55,l2));
    c=mix(vec3(.45),c,g.y); vec2 q=v-.5; q.x*=mix(1.,res.x/res.y,.35); c*=1.-fx.x*smoothstep(.25,.95,length(q)*1.25);
    c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    c+=(r(gl_FragCoord.xy+fx.y)-.5)*.011; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, b: { value: null }, o: { value: null }, y: { value: null }, on: { value: [0, 0] }, g: { value: [1, 1, 1, 0.5] }, tint: { value: new Color() }, shade: { value: new Color() }, fx: { value: [0.3, 0, 0] }, res: { value: new Vector2(1, 1) } });
  // Soft darkness where surfaces meet, so things sit on the ground instead of floating.
  private ao = pass(`varying vec2 v; uniform sampler2D d; uniform vec4 p; uniform vec2 px;
    float z(vec2 u){ float k=texture2D(d,u).x; return p.x*p.y/(p.y-k*(p.y-p.x)); } vec3 at(vec2 u){ u=(floor(u/px)+.5)*px; float q=z(u); return vec3((u*2.-1.)*p.zw*q,-q); }
    void main(){ vec2 w=v+px*.5; vec3 c=at(w); float far=-c.z; if(far>90.){ gl_FragColor=vec4(1.,far,0.,1.); return; }
      vec3 r1=at(w+vec2(px.x,0.))-c,r2=c-at(w-vec2(px.x,0.)),u1=at(w+vec2(0.,px.y))-c,u2=c-at(w-vec2(0.,px.y)); vec3 n=normalize(cross(abs(r1.z)<abs(r2.z)?r1:r2,abs(u1.z)<abs(u2.z)?u1:u2));
      float a=0.,rad=clamp(.6+far*.03,.0,2.6),sc=rad/far; vec2 g=floor(mod(gl_FragCoord.xy,4.)); float ph=(g.x*4.+g.y+.5)/16.*6.2832;
      for(int i=0;i<9;i++){ float f=(float(i)+.6)/9.,t=ph+float(i)*2.39996; vec2 o=vec2(cos(t),sin(t))*f*sc/p.zw*.5; vec3 s=at(w+o)-c; float l=length(s); a+=max(dot(s,n)-.02-far*.0022,0.)/(l*l+.02)*l*smoothstep(rad*1.9,rad*.5,l); }
      a=1.-clamp(a/9.*2.3,0.,.82); gl_FragColor=vec4(mix(a,1.,smoothstep(45.,90.,far)),far,0.,1.); }`, { d: { value: null }, p: { value: [0.1, 1000, 1, 1] }, px: { value: new Vector2() } });
  private aoBlur = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec2 c=texture2D(t,v).xy; float s=0.,w=0.; for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ vec2 q=texture2D(t,v+vec2(x,y)*px).xy; float k=max(1e-3,1.-abs(q.y-c.y)/(c.y*.04+.05)); s+=q.x*k; w+=k; } gl_FragColor=vec4(s/w,c.y,0.,1.); }`, { t: { value: null }, px: { value: new Vector2() } });
  // Sky seen near the sun, smeared outwards twice.
  private mask = pass(`varying vec2 v; uniform sampler2D t,d; uniform vec3 s; void main(){ float k=step(.999998,texture2D(d,v).x); vec2 q=(v-s.xy)*vec2(s.z,1.); vec3 c=min(texture2D(t,v).rgb,vec3(3.)); gl_FragColor=vec4(c*k*exp(-dot(q,q)*5.),1.); }`, { t: { value: null }, d: { value: null }, s: { value: new Vector3() } });
  private smear = pass(`varying vec2 v; uniform sampler2D t; uniform vec3 s; uniform float len; void main(){ vec2 o=(s.xy-v)*len/10.; vec3 c=vec3(0.); vec2 u=v; for(int i=0;i<10;i++){ c+=texture2D(t,u).rgb; u+=o; } gl_FragColor=vec4(c/10.,1.); }`, { t: { value: null }, s: { value: new Vector3() }, len: { value: 0.3 } });
  private half: WebGLRenderTarget[] = []; private ray: WebGLRenderTarget[] = [];
  constructor(private r: WebGLRenderer, private quality: Quality) { this.quad = new Mesh(new PlaneGeometry(2, 2), this.final); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  resize(w: number, h: number) {
    if (this.target?.width === w && this.target.height === h) return; this.free();
    const half = this.r.extensions.has('EXT_color_buffer_float') || this.r.extensions.has('EXT_color_buffer_half_float'); const type = half ? HalfFloatType : UnsignedByteType;
    this.target = new WebGLRenderTarget(w, h, { type, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true, stencilBuffer: true, depthTexture: new DepthTexture(w, h, UnsignedInt248Type) }); this.target.depthTexture!.format = DepthStencilFormat;
    if (this.quality === 'high') for (let i = 0; i < 2; i++) this.half.push(new WebGLRenderTarget(Math.max(4, w >> 1), Math.max(4, h >> 1), { type: half ? HalfFloatType : UnsignedByteType, depthBuffer: false }));
    for (let i = 0; i < 2; i++) this.ray.push(new WebGLRenderTarget(Math.max(4, w >> 2), Math.max(4, h >> 2), { type, depthBuffer: false }));
    let a = Math.max(4, w >> 2), b = Math.max(4, h >> 2); const n = this.quality === 'high' ? 5 : 4; for (let i = 0; i < n; i++) { this.mips.push(new WebGLRenderTarget(a, b, { type, depthBuffer: false })); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); }
  }
  private draw(m: ShaderMaterial, to: WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  finish(env: Grade, time: number, camera: PerspectiveCamera) {
    const r = this.r, auto = r.autoClear; r.autoClear = false; r.shadowMap.autoUpdate = false; const M = this.mips; let src = this.target;
    const on = [0, 0], depth = this.target.depthTexture;
    if (this.half.length) {
      const [A, B] = this.half, t = Math.tan((camera.fov * Math.PI) / 360), u = this.ao.uniforms; u.d.value = depth; u.p.value = [camera.near, camera.far, t * camera.aspect, t]; u.px.value.set(1 / this.target.width, 1 / this.target.height); this.draw(this.ao, A);
      this.aoBlur.uniforms.t.value = A.texture; this.aoBlur.uniforms.px.value.set(1 / A.width, 1 / A.height); this.draw(this.aoBlur, B); this.final.uniforms.o.value = B.texture; on[0] = 1;
    }
    const s = this.sun.copy(camera.position).addScaledVector(env.sunDir, 1000).project(camera), ahead = env.sunDir.dot(camera.getWorldDirection(this.dir)), edge = Math.max(Math.abs(s.x), Math.abs(s.y)), k = env.value('shafts') * (ahead > 0 ? clamp((1.7 - edge) / 0.7) : 0) * clamp((env.value('sunElevation') + 6) / 6);
    if (k > 0.01) {
      const [A, B] = this.ray, p = this.sun.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, camera.aspect); this.mask.uniforms.t.value = this.target.texture; this.mask.uniforms.d.value = depth; this.mask.uniforms.s.value.copy(p); this.smear.uniforms.s.value.copy(p); this.draw(this.mask, A);
      for (const [from, to, len] of [[A, B, 0.55], [B, A, 0.09]] as const) { this.smear.uniforms.t.value = from.texture; this.smear.uniforms.len.value = len; this.draw(this.smear, to); } this.final.uniforms.y.value = A.texture; on[1] = k * 0.55;
    }
    this.final.uniforms.on.value = on;
    M.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set((i ? 0.5 : 1) / src.width, (i ? 0.5 : 1) / src.height); this.down.uniforms.first.value = i ? 0 : 1; this.draw(this.down, m); src = m; });
    // Climb back up through alternate buffers kept in the same chain.
    for (let i = M.length - 1; i > 0; i--) { const u = this.up.uniforms, to = this.spare(i - 1); u.t.value = (i === M.length - 1 ? M[i] : this.spares[i]).texture; u.b.value = M[i - 1].texture; u.px.value.set(1 / M[i].width, 1 / M[i].height); this.draw(this.up, to); }
    const u = this.final.uniforms; u.t.value = this.target.texture; u.b.value = (this.spares[0] ?? M[0]).texture; u.g.value = [env.value('exposure'), env.value('contrast'), env.value('saturation'), env.value('bloom')]; env.color('tint', u.tint.value); env.color('shadowTint', u.shade.value).convertLinearToSRGB(); u.fx.value = [env.value('vignette'), (time * 61) % 97, 0]; u.res.value.set(this.target.width, this.target.height);
    this.draw(this.final, null); r.autoClear = auto; r.shadowMap.autoUpdate = true;
  }
  private sun = new Vector3(); private dir = new Vector3();
  private spares: WebGLRenderTarget[] = [];
  private spare(i: number) { return (this.spares[i] ??= new WebGLRenderTarget(this.mips[i].width, this.mips[i].height, { type: this.mips[i].texture.type, depthBuffer: false })); }
  private free() { this.target?.depthTexture?.dispose(); this.target?.dispose(); this.mips.forEach((m) => m.dispose()); this.spares.forEach((m) => m?.dispose()); [...this.half, ...this.ray].forEach((m) => m.dispose()); this.mips = []; this.spares = []; this.half = []; this.ray = []; }
}
