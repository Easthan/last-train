/**
 * The shared look. Patches three's own shader chunks, so every built-in material in every
 * world gets the same soft wrapped light, sky-coloured rim and aerial perspective that melts
 * far things into the actual sky behind them. Import this before creating materials.
 */
import { Color, Material, ShaderChunk, Vector3, Vector4 } from 'three';

/** Values for the space being drawn right now. Env.apply() fills them before each render. */
export const styleUniforms = {
  ltZenith: { value: new Color() }, ltHorizon: { value: new Color() }, ltGround: { value: new Color() },
  ltSunDir: { value: new Vector3(0, 1, 0) }, ltSunColor: { value: new Color() },
  /** x: glow strength, y: glow tightness, z: rim strength, w: 1 when valid */
  ltGlow: { value: new Vector4(0.4, 8, 0.35, 1) },
  /** x: density, y: height falloff, z: base height, w: most fog allowed */
  ltFog: { value: new Vector4(0.001, 0.01, 0, 1) },
  ltTime: { value: 0 },
  /** xy: wind direction * strength, z: wetness, w: snow cover */
  ltWeather: { value: new Vector4() },
};

export const SKY_GLSL = /* glsl */ `
#ifndef LT_SKY
#define LT_SKY
uniform vec3 ltZenith, ltHorizon, ltGround, ltSunDir, ltSunColor;
uniform vec4 ltGlow, ltFog, ltWeather;
uniform float ltTime;
vec3 ltSkyColor(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0), dn = clamp(-d.y, 0.0, 1.0);
  vec3 c = mix(ltHorizon, ltZenith, 1.0 - pow(1.0 - up, 2.6));
  c = mix(c, ltGround, 1.0 - pow(1.0 - dn, 4.0));
  float s = max(dot(d, ltSunDir), 0.0);
  float low = 1.0 - smoothstep(0.0, 0.5, abs(d.y));
  c += ltSunColor * ltGlow.x * (pow(s, ltGlow.y) * 0.55 + pow(s, 2.5) * 0.22 * low);
  return c;
}
#endif`;

let done = false;
export function installStyle() {
  if (done) return;
  done = true;
  const C = ShaderChunk as unknown as Record<string, string>;
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying vec3 vLtRel;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vLtRel = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vLtRel;\n ${SKY_GLSL}
  #endif`;
  C.fog_fragment = `#ifdef USE_FOG
    {
      float d = length(vLtRel); vec3 dir = vLtRel / max(d, 1e-4);
      float k = max(ltFog.y, 1e-5);
      float a = k * (cameraPosition.y - ltFog.z), b = k * vLtRel.y;
      float integ = exp(-clamp(a, -4.0, 40.0)) * (abs(b) > 1e-3 ? (1.0 - exp(-clamp(b, -30.0, 40.0))) / b : 1.0);
      float f = min(1.0 - exp(-ltFog.x * d * min(integ, 30.0)), ltFog.w);
      vec3 sky = ltSkyColor(normalize(vec3(dir.x, max(dir.y, -0.02) , dir.z)));
      #ifdef LT_ADDITIVE
        gl_FragColor.rgb *= 1.0 - f;
      #else
        gl_FragColor.rgb = mix(gl_FragColor.rgb, sky, f);
      #endif
    }
  #endif`;
  // Soft wrap: light bends a little round every form, so shapes read as painted, not plastic.
  const wrap = (s: string) => s.replace(
    'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
    'float ltD = dot( geometryNormal, directLight.direction ); float dotNL = saturate( ( ltD + 0.22 ) / 1.22 ); dotNL *= mix( dotNL, 1.0, 0.72 );');
  C.lights_lambert_pars_fragment = wrap(C.lights_lambert_pars_fragment);
  C.lights_physical_pars_fragment = wrap(C.lights_physical_pars_fragment);
  C.lights_phong_pars_fragment = wrap(C.lights_phong_pars_fragment);
  C.lights_fragment_end += `
  #if defined( USE_FOG ) && defined( RE_IndirectDiffuse )
  {
    float ltR = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0);
    vec3 ltN = normalize(transpose(mat3(viewMatrix)) * geometryNormal);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(ltHorizon, ltZenith, saturate(ltN.y)) * ltR * ltGlow.z * saturate(ltN.y * 0.5 + 0.65);
  }
  #endif`;

  // Every material gets the shared uniforms, including ones with their own onBeforeCompile.
  type Fn = (shader: { uniforms: Record<string, unknown> }, r: unknown) => void;
  // Each patch gets its own wrapper, so `const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old(s, r); … }` chains safely.
  type M = Material & { _ltFn?: Fn; _ltAll?: Fn; _ltKey?: string };
  const base: Fn = (shader) => { Object.assign(shader.uniforms, styleUniforms); };
  Object.defineProperty(Material.prototype, 'onBeforeCompile', {
    configurable: true,
    get(this: M) { return this._ltAll ?? base; },
    set(this: M, fn: Fn) { this._ltFn = fn; this._ltAll = (shader, r) => { base(shader, r); fn.call(this, shader, r); }; this._ltKey = (this._ltKey ?? '') + fn.toString(); },
  });
  Material.prototype.customProgramCacheKey = function (this: M) { return this._ltKey ?? ''; };
}
installStyle();
