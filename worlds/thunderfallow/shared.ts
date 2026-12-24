/** Thunderfallow: everything the parts of this world agree on. Layout, ground, palette, glass, lamps, the rods' contract. */
import { Color, Mesh, MeshLambertMaterial, PointLight, Vector3, type ColorRepresentation, type IUniform, type MeshLambertMaterialParameters } from 'three';
import { clamp, damp, fbm2, noise2, painted, smooth, type TourStop, type V3, type WorldContext } from '../../src/core';

/** Rail height at the stop is 0. The open sea lies 3 m below it. */
export const SEA = -3;
export const PAL = {
  ink: '#0d1a22', teal: '#17343c', deep: '#0a2a33', verdigris: '#5f9d90', copper: '#b8703f', copperDark: '#6e4029', violet: '#4b4a78', lilac: '#cfc8ff',
  amber: '#ffb04a', bone: '#d8cdb8', wood: '#5b4a3e', woodPale: '#8d7a66', slate: '#3b4650', iron: '#2c3338', blackglass: '#141b22',
};

// ------------------------------------------------------------ layout
/** The terraced hill. rr is the warped radius: contour lines are lines of equal rr. */
export const FARM = { x: -205, z: 40, R: 185, step: 22, levels: 7, rise: 5, water0: -1.4, dike: 2.6, wall: 1.3 };
export const WOOD = { x: -150, z: -268, r: 122 };
/** The First Strike stands here, hollow, about 9 m in radius at the foot. */
export const STRIKE = { x: -150, z: -268 };
/** Shaft of dry air held open in the sea. */
export const PIT = { x: -345, z: 215, r: 34, floor: -46 };
/** The wave: barrel runs along the track (x = 0) for these z. Body on the -X side, lip curls over to +X. */
export const WAVE = { z0: 190, z1: 430, crest: 58, toe: -95 };
/** The cloud: middle, radius, underside and top. */
export const STORM = { x: 150, z: -330, r: 150, base: 118, top: 285 };
export const PLATEAU = FARM.water0 + FARM.levels * FARM.rise + 0.5; // 34.1

export const warp = (th: number) => 1 + 0.1 * Math.sin(2 * th + 0.7) + 0.05 * Math.sin(3 * th - 1.1) + 0.022 * Math.sin(7 * th + 2) + 0.012 * Math.sin(13 * th);
export const farmPolar = (x: number, z: number) => { const dx = x - FARM.x, dz = z - FARM.z, th = Math.atan2(dz, dx), r = Math.hypot(dx, dz); return { th, r, rr: r / warp(th) }; };
/** World point on the hill at an angle and a contour radius. */
export const farmPoint = (th: number, rr: number, y = 0, out = new Vector3()) => out.set(FARM.x + Math.cos(th) * rr * warp(th), y, FARM.z + Math.sin(th) * rr * warp(th));
/** Outer edge of terrace k (0 is the lowest and outermost). Its water level is waterOf(k). */
export const edgeOf = (k: number) => FARM.R - k * FARM.step;
export const waterOf = (k: number) => FARM.water0 + k * FARM.rise;
/** Cart roads run straight up the hill at these angles: platform, Glasswood, shaft. */
export const ROADS = [{ th: 0.02, w: 5 }, { th: -1.36, w: 4 }, { th: 2.25, w: 4 }];

/** Terrace profile across contours, without roads. Also used to draw it, so what you see is what you stand on. */
export function terraceY(rr: number): number {
  const { R, step, levels, dike, wall } = FARM; if (rr >= R + 7) return SEA - 5; if (rr >= R) return FARM.water0 + 0.5 - ((rr - R) / 7) * 7.1;
  const k = Math.min(levels, Math.floor((R - rr) / step)), d = R - k * step - rr; // metres in from this terrace's outer edge
  if (k === levels) return PLATEAU - (d < 0 ? 0 : 0);
  const crest = waterOf(k) + 0.5, floor = waterOf(k) - 0.45; if (d < dike) return crest; if (d < dike + 0.7) return crest + (floor - crest) * ((d - dike) / 0.7);
  if (d > step - wall) return floor + (waterOf(k + 1) + 0.5 - floor) * ((d - step + wall) / wall); return floor;
}
/** Which terrace a point is on, or -1. */
export const terraceOf = (rr: number) => (rr > FARM.R || rr < FARM.R - FARM.levels * FARM.step ? -1 : Math.floor((FARM.R - rr) / FARM.step));
export const roadY = (rr: number) => { const r0 = FARM.R + 6, r1 = FARM.R - FARM.levels * FARM.step, t = clamp((r0 - rr) / (r0 - r1)); return 1.15 + (PLATEAU - 1.15) * t; };

const seg = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
export const segDist = seg;
/** Glasswood dunes of fused black sand. */
export function woodY(x: number, z: number): number {
  const d = Math.hypot(x - WOOD.x, z - WOOD.z), th = Math.atan2(z - WOOD.z, x - WOOD.x), e = d / (WOOD.r * (1 + 0.14 * Math.sin(3 * th + 1) + 0.07 * Math.sin(5 * th))); if (e > 1.25) return SEA - 8;
  const dune = 5.5 * Math.abs(noise2(x / 46 + 3, z / 30, 5)) + 3.2 * fbm2(x / 24, z / 24, 3, 8) + 0.5 * noise2(x / 5, z / 5, 9), rise = 13 * smooth(1, 0.1, e);
  const y = SEA - 6 + (9.2 + rise + dune) * smooth(1.2, 0.72, e); const flat = smooth(24, 12, d); return y + (17 - y) * flat; // level ground round the First Strike at y = 17
}
/** Low causeways of tipped slag: [ax, az, bx, bz, width, height at a, height at b]. */
export const CAUSEWAYS: [number, number, number, number, number, number, number][] = [
  [-168, -128, -158, -190, 3.2, 1.1, 2.6],
  [-318, 172, -326, 186, 3, 1.1, 1.4],
];
export function height(x: number, z: number): number {
  const f = farmPolar(x, z); let y = f.rr < FARM.R + 7 ? terraceY(f.rr) : SEA - 8;
  if (f.rr < FARM.R + 9 && f.rr > FARM.R - FARM.levels * FARM.step - 1) for (const r of ROADS) { let a = f.th - r.th; if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; if (Math.abs(a) < 0.5 && Math.abs(Math.sin(a) * f.r) < r.w / 2) y = Math.max(y, roadY(f.rr)); }
  if (Math.abs(x - WOOD.x) < 175 && Math.abs(z - WOOD.z) < 175) y = Math.max(y, woodY(x, z));
  for (const c of CAUSEWAYS) { const dx = c[2] - c[0], dz = c[3] - c[1], t = clamp(((x - c[0]) * dx + (z - c[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - c[0] - dx * t, z - c[1] - dz * t); if (d < c[4] + 5) y = Math.max(y, c[5] + (c[6] - c[5]) * t - Math.max(0, d - c[4]) * 0.9); }
  return y;
}

// ------------------------------------------------------------ live values, shared by every shader here
export const makeUniforms = () => ({
  /** 0..1, lightning flash right now (falls away in about half a second). */
  tfFlash: { value: 0 }, tfFlashAt: { value: new Vector3(0, 200, 0) }, tfTime: { value: 0 },
  /** 0..1, how far the whole farm has woken; goes to 1 when the circuit is closed. */
  tfHarvest: { value: 0 },
});
export type TfUniforms = ReturnType<typeof makeUniforms>;

// ------------------------------------------------------------ glass
/**
 * The material of this world: lightning-fused glass. Opaque (cheap), but reads as glass: it mirrors the sky at
 * the edges, holds light inside with drifting veins, and answers every flash. Vertex colour (and instance
 * colour) is the body tint. `inner` is the held light's colour; `wake` a uniform 0..1 for how lit it is.
 */
export function glass(k: { U: TfUniforms }, o: { inner?: ColorRepresentation; wake?: IUniform<number>; power?: number; vein?: number; flash?: number; params?: MeshLambertMaterialParameters } = {}): MeshLambertMaterial {
  const m = painted({ flatShading: true, ...o.params }), inner = { value: new Color(o.inner ?? '#b9c4ff') }, wake = o.wake ?? { value: 0.5 }, cfg = { value: [o.power ?? 1, o.vein ?? 0.35, o.flash ?? 1] };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, k.U, { tfInner: inner, tfWake: wake, tfCfg: cfg });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTfW;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 tfW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ntfW = instanceMatrix * tfW;\n#endif\nvTfW = (modelMatrix * tfW).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vTfW; uniform vec3 tfInner; uniform float tfWake, tfFlash, tfTime, tfHarvest; uniform vec3 tfCfg;
      float tfN(vec3 p){ return sin(p.x + 1.7*sin(p.y*0.9 + tfTime*0.21)) * sin(p.y*1.1 + 1.3*sin(p.z*0.8)) * sin(p.z + 1.9*sin(p.x*0.7 - tfTime*0.17)); }
      void main() {`).replace('#include <opaque_fragment>', `
      { vec3 tfWN = normalize(transpose(mat3(viewMatrix)) * normal), tfV = normalize(cameraPosition - vTfW); float nv = saturate(dot(tfWN, tfV)), fr = pow(1.0 - nv, 3.0);
        vec3 body = diffuseColor.rgb; outgoingLight = outgoingLight * 0.62;
        #ifdef USE_FOG
          outgoingLight = mix(outgoingLight, ltSkyColor(reflect(-tfV, tfWN)) * 1.15, 0.12 + 0.62 * fr);
        #endif
        float n = tfN(vTfW * tfCfg.y) + 0.5 * tfN(vTfW * tfCfg.y * 2.7 + 4.0), vein = pow(1.0 - min(1.0, abs(n) * 2.2), 3.0);
        outgoingLight += tfInner * (0.25 + body) * (0.10 + 0.5 * nv * nv + 1.5 * vein) * tfWake * tfCfg.x;
        outgoingLight += vec3(0.75, 0.72, 1.0) * (0.12 + 0.5 * fr + 0.7 * vein) * tfFlash * tfCfg.z;
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'tf-glass'; return m;
}
/** Makes a painted material answer flashes a little, for wet stone, wood and copper. */
export function wet(k: { U: TfUniforms }, o: MeshLambertMaterialParameters = {}): MeshLambertMaterial {
  const m = painted(o); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, k.U); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float tfFlash;\nvoid main() {').replace('#include <opaque_fragment>', `
      #ifdef USE_FOG
      { vec3 wn = normalize(transpose(mat3(viewMatrix)) * normal), wv = normalize(-vLtRel); float fr = pow(1.0 - saturate(dot(wn, wv)), 4.0); outgoingLight = mix(outgoingLight, ltSkyColor(reflect(-wv, wn)), (0.05 + 0.4 * fr) * saturate(wn.y * 0.7 + 0.5)); }
      #endif
      outgoingLight += diffuseColor.rgb * vec3(0.8, 0.78, 1.0) * tfFlash * 0.8;
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'tf-wet'; return m;
}

// ------------------------------------------------------------ contract between parts
export interface RodSpec {
  id: string; name: string;
  /** Foot of the rod: a flat spot at least 3 m in radius, solid, clear overhead. The rod itself (9 m) is drawn by circuit.ts. */
  at: V3;
  /** One of the five that must join to close the circuit. */
  great?: boolean;
  /** Already standing when you come. Others are cranked up by hand. */
  raised?: boolean;
  /** Direction a bolt should come in from, when straight up and over would hit something. World-space offset from the foot. */
  approach?: V3;
  /** Note (midi) this rod sings. */
  note: number;
}
export interface Part { rods?: RodSpec[]; tour?: TourStop[]; update?(dt: number, t: number): void; /** The rod with this id has been raised. */ onRaise?(id: string): void; onHarvest?(): void }
export interface Lamp { at: Vector3; color: Color; power: number; range: number; on: boolean }
export interface TfKit {
  ctx: WorldContext; U: TfUniforms;
  /** Register a place that gives light. Two real lights are shared out among the nearest. */
  lamp(at: V3 | Vector3, color?: ColorRepresentation, power?: number, range?: number): Lamp;
  /** Soft noise from the story: 0 asleep, 1 awake, per rod id. Read it every frame to light your region. */
  wake: Record<string, IUniform<number>>;
}
export function makeKit(ctx: WorldContext): TfKit & { tick(dt: number): void } {
  const U = makeUniforms(), lamps: Lamp[] = [], pool = [0, 1].map(() => { const l = new PointLight('#ffffff', 0, 30, 1.6); ctx.add(l); return { l, lamp: null as Lamp | null }; });
  const wake: Record<string, IUniform<number>> = {}; let t = 0;
  return {
    ctx, U, wake: new Proxy(wake, { get: (o, k: string) => (o[k] ??= { value: 0 }) }),
    lamp(at, color = PAL.amber, power = 60, range = 22) { const l: Lamp = { at: Array.isArray(at) ? new Vector3(...at) : at.clone(), color: new Color(color), power, range, on: true }; lamps.push(l); return l; },
    tick(dt) {
      U.tfTime.value += dt; if ((t -= dt) < 0) { t = 0.25; const f = ctx.focus, near = lamps.filter((l) => l.on && l.at.distanceTo(f) < l.range + 30).sort((a, b) => a.at.distanceToSquared(f) - b.at.distanceToSquared(f)).slice(0, 2); for (const p of pool) if (p.lamp && !near.includes(p.lamp)) p.lamp = null; for (const l of near) if (!pool.some((p) => p.lamp === l)) { const p = pool.find((q) => !q.lamp && q.l.intensity < 0.5); if (p) { p.lamp = l; p.l.position.copy(l.at); p.l.color.copy(l.color); p.l.distance = l.range; } } }
      for (const p of pool) p.l.intensity = damp(p.l.intensity, p.lamp ? p.lamp.power : 0, 6, dt);
    },
  };
}
export const shadows = (m: Mesh, cast = true, receive = true) => { m.castShadow = cast; m.receiveShadow = receive; return m; };
