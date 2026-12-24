/** Materials of the Smoking Garden: crusted stone with embers in it, flowers that answer to air, mineral glass, smoke. */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type Material } from 'three';
import { SKY_GLSL, styleUniforms, type WorldContext } from '../../../src/core';
import { SEA_GLSL, seaU, wet, type WetOpts } from '../sea';

/** wet(), with attributes and varyings of our own. */
export function wetX<T extends Material>(m: T, o: WetOpts & { attrs?: string; vary?: string; head?: string; uniforms?: Record<string, { value: unknown }> }): T {
  wet(m, o); const f = (m as unknown as { _ltFn?: Material['onBeforeCompile'] })._ltFn ?? m.onBeforeCompile, k = m.customProgramCacheKey(), both = `${o.vary ?? ''}\n${o.head ?? ''}\n`;
  m.onBeforeCompile = (s, r) => { f.call(m, s, r); Object.assign(s.uniforms, o.uniforms ?? {}); s.vertexShader = `${o.attrs ?? ''}\n${both}${s.vertexShader}`; s.fragmentShader = both + s.fragmentShader; };
  m.customProgramCacheKey = () => `${k}|${o.attrs}|${both}`; return m;
}
const NOISE = /* glsl */ `
float gH(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float gN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(gH(i), gH(i + vec3(1,0,0)), f.x), mix(gH(i + vec3(0,1,0)), gH(i + vec3(1,1,0)), f.x), f.y), mix(mix(gH(i + vec3(0,0,1)), gH(i + vec3(1,0,1)), f.x), mix(gH(i + vec3(0,1,1)), gH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float gH2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gN2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gH2(i), gH2(i + vec2(1,0)), f.x), mix(gH2(i + vec2(0,1)), gH2(i + vec2(1,1)), f.x), f.y); }
`;
export function gardenMaterials(ctx: WorldContext) {
  const low = ctx.quality === 'low', share = <T extends Material>(m: T) => ctx.stream.share(m);
  /** Attribute aV: x ember in the cracks (above 1 the whole face glows), y firelight falling on it, z mineral staining. */
  const vent = share(wetX(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
    attrs: 'attribute vec3 aV;', vary: 'varying vec3 vV;', head: NOISE, vertex: 'vV = aV;',
    fragment: `
      vec3 q = vtP; float a = gN(q * 1.15), b = gN(q * 3.7 + a * 2.);
      ${low ? 'float e = 0.;' : 'float e = gN(q * 3.7 + a * 2. + vec3(.16, .42, .12)) - b;'}
      float stain = gN(vec3(q.x * 1.3, q.y * .13, q.z * 1.3) + 7.);
      vec3 base = gl_FragColor.rgb; base *= .62 + .5 * a + .32 * b; base *= 1. - e * .85; ${low ? '' : 'float dist = length(vLtRel); if (dist < 26.) { float g1 = gN(q * 13.), g2 = gN(q * 31. + g1); base *= 1. + ((g1 - .5) * .34 + (g2 - .5) * .3 - .3 * smoothstep(.05, .0, abs(gN(q * 2.1 + g1 * .25) - .5))) * smoothstep(26., 6., dist); }'}
      vec3 min1 = mix(vec3(1.25, 1.06, .55), vec3(1.25, .62, .42), smoothstep(.35, .65, a)); base *= mix(vec3(1.), min1, vV.z * smoothstep(.45, .8, stain));
      float c = abs(gN(q * vec3(.62, .4, .62) + b * .35) - .5) * 2.; float pulse = .72 + .28 * sin(vtTime * .9 + q.y * .35 + a * 5.);
      float h = clamp(vV.x, 0., 1.); float wd = .075 * h * smoothstep(.3, .62, gN(q * .21 + 3.)), fw = fwidth(c) * 1.2 + 1e-4, crack = smoothstep(wd + fw, wd * .25, c) * h * wd / (wd + fw) * step(.002, wd), halo = smoothstep(.42, .0, c) * h;
      float full = smoothstep(1., 2., vV.x);
      base += vec3(4.6, .98, .13) * crack * pulse + vec3(.62, .085, .015) * halo * pulse * .75 + mix(vec3(1.8, .28, .04), vec3(5.4, 1.75, .32), smoothstep(.3, .75, b * .6 + a * .5)) * full * pulse;
      base += diffuseColor.rgb * vec3(2.3, .92, .34) * vV.y * (.7 + .45 * a) * (.92 + .08 * sin(vtTime * 1.7 + q.x));
      gl_FragColor.rgb = base;` }));
  /**
   * Things that open and close. position/normal: shut. aOpen/aOpenN: open. aF: x glow, y height for swaying, z mode (0 opens in air, 1 opens in water and shrinks from people, 2 follows uBloom).
   */
  const uBloom = { value: 0 };
  const bloom = share(wetX(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
    attrs: 'attribute vec3 aOpen; attribute vec3 aOpenN; attribute vec3 aF; uniform float uBloom;', vary: 'varying float vGl; varying float vOp;', head: NOISE, uniforms: { uBloom },
    vertex: `
      float sc = length(vtM[1].xyz), rnd = fract(sin(dot(vtBase.xz, vec2(12.9898, 78.233))) * 43758.5453), o, fl;
      float sh = vtShell(vtBase + vec3(0., sc * 1.2, 0.)) + rnd * 3.; if (vtBase.y > vtSea.w) sh = -20.;
      float me = distance(vtBase.xz, vtMe.xz) + abs(vtBase.y - vtMe.y) * .4;
      if (aF.z < .5) { o = smoothstep(.5, -8., sh); o = o + .55 * o * (1. - o) * sin(o * 6.2832 - 1.2) * step(.02, o); fl = exp(-pow((sh + 5.) / 3.2, 2.)) * 2.2; vGl = aF.x * (.05 + .2 * step(1.5, aF.x) * (.7 + .3 * sin(vtTime * .7 + rnd * 6.28)) + .62 * o + fl * .8 + .22 * o * exp(-me * me * .06)); }
      else if (aF.z < 1.5) { o = smoothstep(-.5, 2.5, sh) * smoothstep(1.1, 3.6 + rnd, me); fl = 0.; vGl = aF.x * (.25 + .75 * o); }
      else { o = uBloom; o = o + .5 * o * (1. - o) * sin(o * 9.42); vGl = aF.x * (.05 + o * (1.1 + .25 * sin(vtTime * 1.1))); }
      vOp = o; transformed = mix(position, aOpen, o);
      #ifndef FLAT_SHADED
        vNormal = normalize(mat3(viewMatrix) * mat3(vtM) * mix(normal, aOpenN, clamp(o, 0., 1.)));
      #endif
      float wetS = clamp(sh * .3 + 1., .12, 1.), hy = aF.y; vec2 sway = vec2(sin(vtTime * .8 + vtBase.x * .21 + vtBase.z * .13 + hy * .5), cos(vtTime * .63 + vtBase.z * .19 + hy * .4));
      transformed.xz += sway * hy * hy * .035 * wetS;`,
    fragment: `float vein = .72 + .5 * gN(vtP * vec3(11., 2.2, 11.)); gl_FragColor.rgb *= vein; gl_FragColor.rgb += vColor.rgb * vGl * vec3(1.35, 1.0, .85) * vein;` }));
  /** Mineral glass: cells of colour in dark leading, lit from behind. aUv in metres. */
  const pane = share(wetX(new MeshBasicMaterial({ color: '#ffffff', side: DoubleSide }), {
    attrs: 'attribute vec3 aUv;', vary: 'varying vec3 vUvw;', head: NOISE, vertex: 'vUvw = aUv;', light: true,
    fragment: `
      float seed = floor(vUvw.z + .5); vec2 p = vUvw.xy * vec2(1.25, .82); p += .35 * vec2(gN2(p * 1.7), gN2(p * 1.7 + 9.)); vec2 ip = floor(p), fp = fract(p); float d1 = 9., d2 = 9.; vec2 id = vec2(0.);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 r = g + .15 + .7 * vec2(gH2(ip + g + seed), gH2(ip + g + 31.7 + seed)) - fp; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = ip + g; } else if (d < d2) d2 = d; }
      float edge = sqrt(d2) - sqrt(d1), k = gH2(id * 1.7 + seed), up = gH2(id + 3.);
      vec3 col = k < .3 ? vec3(1.5, .42, .04) : k < .54 ? vec3(1.3, .1, .04) : k < .68 ? vec3(1.35, .85, .14) : k < .82 ? vec3(.05, .5, .34) : k < .92 ? vec3(.7, .05, .22) : vec3(1.1, .85, .55);
      col *= .5 + .75 * up; col *= .75 + .35 * gN2(p * 6.) + .3 * sin(vtTime * .6 - vUvw.y * .35 + up * 3.); gl_FragColor.rgb = mix(vec3(.02, .012, .015), col * .82, smoothstep(.05, .13, edge));` }));
  /** Old greenhouse glass. */
  const glass = share(wetX(new MeshLambertMaterial({ color: '#bcd8c6', transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false }), { head: NOISE, vertex: '', fragment: `float g = gN2(vtP.xz * 2.2 + vtP.y * 1.7); vec3 vdir = normalize(vLtRel); float fr = pow(1. - abs(dot(vdir, normalize(cross(dFdx(vtP), dFdy(vtP))))), 3.); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.75, .95, .9), fr * .6); gl_FragColor.a = .08 + .3 * fr + .22 * smoothstep(.55, .85, g);` }));
  return { vent, bloom, pane, glass, uBloom };
}
export type GMats = ReturnType<typeof gardenMaterials>;

export interface Plume { at: Vector3; r: number; h: number; pale?: number }
/** Every column of smoke in one draw call: a ribbon that faces you, billowing; where its throat is dry it is only sparks. */
export function buildSmoke(ctx: WorldContext, list: Plume[]): Mesh {
  const rows = ctx.quality === 'high' ? 26 : 14, P: number[] = [], I: number[] = []; for (let j = 0; j <= rows; j++) { P.push(-1, j / rows, 0, 1, j / rows, 0); if (j < rows) { const a = j * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
  const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 4); list.forEach((p, i) => { A.set([p.at.x, p.at.y, p.at.z, p.r], i * 4); B.set([p.h, (i * 7.31) % 19, p.pale ?? 0, 0], i * 4); });
  g.setAttribute('aA', new InstancedBufferAttribute(A, 4)); g.setAttribute('aB', new InstancedBufferAttribute(B, 4)); g.instanceCount = list.length;
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...styleUniforms, ...seaU },
    vertexShader: `${SEA_GLSL} attribute vec4 aA; attribute vec4 aB; varying vec2 vq; varying vec4 vS; varying vec3 vW; varying float vWet; varying float vWid;
    void main(){ float y = position.y, H = aB.x, r = aA.w; vWet = smoothstep(-9., 1., vtShell(aA.xyz)); vec3 p = aA.xyz + vec3(0., y * H, 0.); float s = aB.y;
      p.xz += (vec2(sin(y * 6. + s - vtTime * .33), cos(y * 4.7 + s * 2. - vtTime * .29)) * r * 2.6 * y + vec2(.12, -.3) * y * y * H) * mix(.25, 1., vWet);
      vec3 c = cameraPosition - p; vec2 side = normalize(vec2(c.z, -c.x) + 1e-4); vWid = r * (.95 + y * 5.2); p.xz += side * position.x * vWid; vq = vec2(position.x, y); vS = vec4(r, H, s, aB.z); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${SKY_GLSL}\n${SEA_GLSL}\n${NOISE} varying vec2 vq; varying vec4 vS; varying vec3 vW; varying float vWet; varying float vWid;
    void main(){ float t = vtTime, x = vq.x, y = vq.y, r = vS.x, H = vS.y; vec3 rel = vW - cameraPosition; float d = length(rel); vec3 dir = rel / d; vec3 rgb = vec3(0.); float al = 0.;
      if (vWet > .01) {
        float v = H / (r * 5.2) * log(1. + 5.2 * y); vec2 s = vec2(x * 1.25, v * .95 - t * .62) + vS.z; float roll = gN2(s * .9 + vec2(t * .05, 0.)); s.x += (roll - .5) * .9; float a = gN2(s * 1.7 + roll), b = gN2(s * 3.6 + a * 1.6 + vec2(0., t * .1)), c = gN2(s * 8.5 + b);
        float dn = .5 * a + .32 * b + .18 * c, e = 1. - x * x; float den = smoothstep(.34, .72, dn * .8 + e * .74 - .38 - y * .16) ; al = den * smoothstep(0., .015, y) * (1. - smoothstep(.45, 1., y)) * mix(.93, .7, vS.w) * vWet;
        float lit = clamp(.5 + (b - gN2(s * 3.6 + a * 1.6 + vec2(.18, t * .1 + .34))) * 1.5 + (a - .5) * .9, 0., 1.); vec3 col = mix(mix(vec3(.018, .012, .025), vec3(.12, .1, .135), lit), mix(vec3(.2, .27, .3), vec3(.62, .72, .7), lit), max(vS.w * .85, y * .12));
        float em = exp(-y * H / (r * 4.5)); col += vec3(2.6, .62, .09) * em * (.35 + lit) + vec3(.42, .06, .015) * exp(-y * H / (r * 9.)) * (1. - lit) * .8; float dry = vtDry(vW); al *= 1. - dry; rgb = col * al; }
      if (vWet < .99) { vec2 m = vec2(x * vWid, y * H * .8 - t * 1.5); for (int k = 0; k < 2; k++) { vec2 g = m / (k == 0 ? 1.1 : .7) + float(k) * 17.3; g.x += .35 * sin(g.y * .7 + t * .6); vec2 id = floor(g), f = fract(g) - .5; float h = gH2(id + vS.z); vec2 o = (vec2(gH2(id + 4.1), gH2(id + 8.7)) - .5) * .6; float sp = smoothstep(.12, 0., length((f - o) * vec2(1., .62))) * step(.62, h) * (.5 + .5 * sin(t * 6. + h * 60.)); rgb += vec3(3.6, 1.15, .22) * sp * smoothstep(.75, .1, y) * (1. - abs(x)) * (1. - vWet) * vtDry(vW); } }
      float len = vtWaterLen(cameraPosition, dir, d); vec3 keep = exp(-len * vtSea.x * vec3(4.2, 1.35, 1.)); float f = 1. - exp(-len * vtSea.x * 1.25); rgb = rgb * keep + ltSkyColor(dir) * f * al; float near = smoothstep(.6, 5., d); gl_FragColor = vec4(rgb * near, al * near); if (al + rgb.r + rgb.g < .004) discard; }`,
  });
  const mesh = new Mesh(g as unknown as BufferGeometry, m); mesh.frustumCulled = false; mesh.renderOrder = 15; mesh.name = 'garden-smoke'; ctx.add(mesh); return mesh;
}
void Color;
/** Lit pollen: thrown up by every flower as the skin of air goes over it, then a slow drift for as long as it stays dry. `since`: seconds since the bell; `from`: the middle of its air. */
export function buildPollen(ctx: WorldContext, at: Vector3[], since: { value: number }, from: Vector3, R: number): Mesh {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new Float32Array(at.length * 4); at.forEach((p, i) => A.set([p.x, p.y, p.z, -Math.log(1 - Math.min(0.97, p.distanceTo(from) / R)) / 0.75], i * 4)); g.setAttribute('aA', new InstancedBufferAttribute(A, 4)); g.instanceCount = at.length;
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { ...styleUniforms, ...seaU, uSince: since },
    vertexShader: `${SEA_GLSL} attribute vec4 aA; uniform float uSince; varying vec2 vq; varying float vA; varying float vK; void main(){ float k = fract(sin(dot(aA.xz, vec2(12.99, 78.23))) * 43758.5), k2 = fract(k * 91.7), age = uSince - aA.w - k2 * 1.2; float life = 9. + 7. * k, u = mod(max(age, 0.), life), first = step(age, life); vA = step(0., age) * smoothstep(0., .5, u) * smoothstep(life, life * .35, u) * mix(.4 * step(.45, k2), 1.25, first);
      vec3 p = aA.xyz; p.y += mix(1.15, .5, 1. - first) * u * (.6 + .8 * k) + first * 1.8 * (1. - exp(-u * 2.5)); p.xz += vec2(sin(u * .9 + k * 40.), cos(u * .8 + k2 * 40.)) * (.25 + u * .22); vA *= vtDry(p); vK = k; vq = position.xy; vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * (.055 + .07 * k2) * (1. + .012 * -v.z); gl_Position = vA > .003 ? projectionMatrix * v : vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec2 vq; varying float vA; varying float vK; void main(){ float r = length(vq); if (r > 1.) discard; float c = smoothstep(1., 0., r); gl_FragColor = vec4(mix(vec3(3.2, 1.0, .2), vec3(3., 1.9, .8), vK) * c * vA * 1.3, 0.); }` });
  const mesh = new Mesh(g as unknown as BufferGeometry, m); mesh.frustumCulled = false; mesh.renderOrder = 16; mesh.name = 'garden-pollen'; mesh.userData.noCollide = true; ctx.add(mesh); return mesh;
}
