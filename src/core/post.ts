/** From lit scene to finished picture: bloom, one filmic curve, each space's grade, grain. */
import { Camera, Color, DepthStencilFormat, DepthTexture, HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, ShaderMaterial, Scene, UnsignedByteType, UnsignedInt248Type, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import type { Env } from './env';
import type { Quality } from './types';
const VS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fs: string, uniforms: Record<string, { value: unknown }>) => new ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
export class Post {
  target!: WebGLRenderTarget; private mips: WebGLRenderTarget[] = []; private scene = new Scene(); private cam: Camera = new OrthographicCamera(); private quad: Mesh;
  private down = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1., (i==0||i==2)?-1.:1.); vec3 s=min(texture2D(t,v+o*px).rgb,vec3(30.)); c+=s; } c*=.25; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,1.7,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new Vector2() }, first: { value: 0 } });
  private up = pass(`varying vec2 v; uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.); c+=texture2D(t,v).rgb*4.; c+=(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb)*2.; c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb; gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*.9,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new Vector2() } });
  private final = pass(`varying vec2 v; uniform sampler2D t,b; uniform vec4 g; uniform vec3 tint,shade; uniform vec3 fx; uniform vec2 res;
  float r(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  vec3 curve(vec3 x){ x*=.82; return clamp((x*(2.35*x+.08))/(x*(2.2*x+.62)+.12),0.,1.); }
  void main(){ vec3 c=texture2D(t,v).rgb; c+=texture2D(b,v).rgb*g.w*.32; c*=g.x*tint;
    float lum=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(lum),c,g.z); c=max(c,0.); c=curve(c);
    float l2=dot(c,vec3(.299,.587,.114)); c+= (shade-.5)*.11*(1.-smoothstep(0.,.55,l2));
    c=mix(vec3(.45),c,g.y); vec2 q=v-.5; q.x*=mix(1.,res.x/res.y,.35); c*=1.-fx.x*smoothstep(.25,.95,length(q)*1.25);
    c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    c+=(r(gl_FragCoord.xy+fx.y)-.5)*.018; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, b: { value: null }, g: { value: [1, 1, 1, 0.5] }, tint: { value: new Color() }, shade: { value: new Color() }, fx: { value: [0.3, 0, 0] }, res: { value: new Vector2(1, 1) } });
  constructor(private r: WebGLRenderer, private quality: Quality) { this.quad = new Mesh(new PlaneGeometry(2, 2), this.final); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  resize(w: number, h: number) {
    if (this.target?.width === w && this.target.height === h) return; this.free();
    const half = this.r.extensions.has('EXT_color_buffer_float') || this.r.extensions.has('EXT_color_buffer_half_float'); const type = half ? HalfFloatType : UnsignedByteType;
    this.target = new WebGLRenderTarget(w, h, { type, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true, stencilBuffer: true, depthTexture: new DepthTexture(w, h, UnsignedInt248Type) }); this.target.depthTexture!.format = DepthStencilFormat;
    let a = Math.max(4, w >> 2), b = Math.max(4, h >> 2); const n = this.quality === 'high' ? 5 : 4; for (let i = 0; i < n; i++) { this.mips.push(new WebGLRenderTarget(a, b, { type, depthBuffer: false })); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); }
  }
  private draw(m: ShaderMaterial, to: WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  finish(env: Env, time: number) {
    const r = this.r, auto = r.autoClear; r.autoClear = false; r.shadowMap.autoUpdate = false; const M = this.mips; let src = this.target;
    M.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set((i ? 0.5 : 1) / src.width, (i ? 0.5 : 1) / src.height); this.down.uniforms.first.value = i ? 0 : 1; this.draw(this.down, m); src = m; });
    // Climb back up through alternate buffers kept in the same chain.
    for (let i = M.length - 1; i > 0; i--) { const u = this.up.uniforms, to = this.spare(i - 1); u.t.value = (i === M.length - 1 ? M[i] : this.spares[i]).texture; u.b.value = M[i - 1].texture; u.px.value.set(1 / M[i].width, 1 / M[i].height); this.draw(this.up, to); }
    const u = this.final.uniforms; u.t.value = this.target.texture; u.b.value = (this.spares[0] ?? M[0]).texture; u.g.value = [env.value('exposure'), env.value('contrast'), env.value('saturation'), env.value('bloom')]; env.color('tint', u.tint.value); env.color('shadowTint', u.shade.value).convertLinearToSRGB(); u.fx.value = [env.value('vignette'), (time * 61) % 97, 0]; u.res.value.set(this.target.width, this.target.height);
    this.draw(this.final, null); r.autoClear = auto; r.shadowMap.autoUpdate = true;
  }
  private spares: WebGLRenderTarget[] = [];
  private spare(i: number) { return (this.spares[i] ??= new WebGLRenderTarget(this.mips[i].width, this.mips[i].height, { type: this.mips[i].texture.type, depthBuffer: false })); }
  private free() { this.target?.depthTexture?.dispose(); this.target?.dispose(); this.mips.forEach((m) => m.dispose()); this.spares.forEach((m) => m?.dispose()); this.mips = []; this.spares = []; }
}
