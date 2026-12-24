/** The hour: one number that everything in this world is a function of. And the bars you walk it round with. */
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, MeshDepthMaterial, MeshLambertMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, RingGeometry, SphereGeometry, TorusGeometry, BoxGeometry, Vector3, type Material } from 'three';
import { at, clamp, drawTexture, fbm2, glow, lerp, matte, merge, paint, smooth, styleUniforms, type EnvPreset, type WorldContext } from '../../src/core';
import { HELD } from './layout';

export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const GROUPS = 8;
/** Pinnable things. Group 0 is the world itself and is never pinned. */
export const GROUP = { world: 0, tower: 1, tree: 2, bridge: 3 } as const;

export class Hours {
  /** Unwrapped, so wheels turn on through midnight. 24 is one day. */
  t = HELD;
  /** How fast it went last frame, hours a second (signed). */
  speed = 0;
  /** Hours per second when the clock runs by itself. 0 while the sun is held. */
  free = 0;
  readonly uH = { value: new Float32Array(GROUPS).fill(HELD) }; readonly uT = { value: HELD };
  readonly pins: (number | null)[] = new Array(GROUPS).fill(null);
  held: Bar | null = null;
  private last = HELD; private goal: number | null = null; private goalRate = 4;
  get h() { return mod(this.t, 24); }
  /** The hour a group lives in: its pin if it has one. */
  of(g: number) { return this.pins[g] ?? this.h; }
  set(h: number) { this.t += mod(h - this.t + 12, 24) - 12; this.last = this.t; this.sync(); }
  /** Let the hour run to a value by itself, forwards in time. */
  runTo(h: number, rate = 4) { this.goal = this.t + mod(h - this.t, 24); this.goalRate = rate; }
  update(dt: number) {
    if (this.goal !== null) { const d = this.goal - this.t; const v = Math.min(this.goalRate, Math.max(0.15, d * 1.6)); this.t += Math.min(d, v * dt); if (this.goal - this.t < 0.002) { this.t = this.goal; this.goal = null; } }
    else if (this.free && !this.held) this.t += this.free * dt;
    this.speed = dt > 0 ? (this.t - this.last) / dt : 0; this.last = this.t; this.sync();
  }
  private sync() { for (let i = 0; i < GROUPS; i++) this.uH.value[i] = this.of(i); this.uT.value = this.t; }
}

// ------------------------------------------------------------ things that are built and fall with the hour
export interface PieceOpts {
  /** Hours: when it starts to rise into place and when it starts to fall. Leave fall out to stand for ever. */
  birth?: number; fall?: number;
  /** Y the rubble comes to rest at. */
  rest?: number; group?: number; seed?: number; pivot?: Vector3;
}
/** Mark a painted geometry as one timed stone. Merge many with mergeTimed, draw with chronoMat. */
export function piece(g: BufferGeometry, o: PieceOpts = {}): BufferGeometry {
  if (g.index) { const n = g.toNonIndexed(); g.dispose(); g = n; } if (!g.getAttribute('normal')) g.computeVertexNormals(); if (!g.getAttribute('color')) paint(g, '#ffffff');
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  g.computeBoundingBox(); const c = o.pivot ?? g.boundingBox!.getCenter(new Vector3()), n = g.getAttribute('position').count, P = new Float32Array(n * 4), T = new Float32Array(n * 4), s = o.seed ?? Math.abs(Math.sin(c.x * 12.9898 + c.y * 78.233 + c.z * 37.719) * 43758.5453) % 1;
  for (let i = 0; i < n; i++) { P.set([c.x, c.y, c.z, o.rest ?? c.y - 4], i * 4); T.set([o.birth ?? -5, o.fall ?? 99, s, o.group ?? 0], i * 4); }
  g.setAttribute('aPiv', new BufferAttribute(P, 4)); g.setAttribute('aTime', new BufferAttribute(T, 4)); return g;
}
export function mergeTimed(list: BufferGeometry[]): BufferGeometry {
  let n = 0; for (const g of list) n += g.getAttribute('position').count; const out = new BufferGeometry();
  for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3], ['aPiv', 4], ['aTime', 4]] as const) { const a = new Float32Array(n * size); let o = 0; for (const g of list) { const src = g.getAttribute(k); a.set(src.array as Float32Array, o); o += src.count * size; } out.setAttribute(k, new BufferAttribute(a, size)); }
  list.forEach((g) => g.dispose()); out.computeBoundingSphere(); out.boundingSphere!.radius += 12; return out;
}
const CHRONO = /* glsl */ `
attribute vec4 aPiv; attribute vec4 aTime; uniform float uHours[${GROUPS}];
mat3 chR(vec3 a, float t){ float c=cos(t), s=sin(t), o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }
void chrono(inout vec3 p, inout vec3 n){
  float h = uHours[int(aTime.w + .5)], s = aTime.z; vec3 ax = normalize(vec3(sin(s*91.), .4+s, cos(s*57.)));
  float b = aTime.x < 0. ? 1. : smoothstep(aTime.x + s*.7, aTime.x + s*.7 + 1.1, h), f = clamp((h - aTime.y - s*.5) / .75, 0., 1.);
  float gone = aTime.y > 50. ? 0. : smoothstep(22.8, 23.9, h); vec3 q = p - aPiv.xyz; float up = 1. - b;
  mat3 m = chR(ax, up*up*5.) * chR(normalize(vec3(cos(s*31.), .15, sin(s*47.))), f*f*(1.4+s*1.6)); q = m*q*(smoothstep(0.,.35,b))*(1.-gone); n = m*n;
  vec3 c = aPiv.xyz + vec3(sin(s*40.+up*4.)*9., 7.+s*16., cos(s*70.+up*4.)*9.)*up*up; c.y = mix(c.y, aPiv.w + s*.4, f*f) - gone*1.5; c.xz += vec2(sin(s*63.),cos(s*88.))*f*3.5;
  p = c + q;
}`;
export function chronoPatch<T extends Material>(m: T, H: Hours, depth = false): T {
  m.onBeforeCompile = (s) => { s.uniforms.uHours = H.uH; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CHRONO);
    if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 chN = vec3(0.,1.,0.); chrono(transformed, chN);');
    else s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 chP = position; chrono(chP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = chP;'); };
  m.customProgramCacheKey = () => 'hh-chrono' + depth; return m;
}
/** Put timed geometry in the scene. One draw call, plus one in shadow. */
export function chronoMesh(g: BufferGeometry, H: Hours, mat?: Material): Mesh {
  const m = new Mesh(g, mat ?? chronoPatch(new MeshLambertMaterial({ vertexColors: true, flatShading: true }), H)); m.customDepthMaterial = chronoPatch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), H, true); m.castShadow = m.receiveShadow = true; m.userData.noCollide = true; return m;
}
/** Colliders that are only solid between two hours. Give it what physics.add or c.solid returned, or colliders. */
export function solidBetween(ctx: WorldContext, H: Hours, list: { enabled: boolean }[], from: number, to: number, group = 0): () => void {
  let was: boolean | null = null; return ctx.onTick(() => { const h = H.of(group), on = h >= from && h <= to; if (on !== was) { was = on; for (const c of list) c.enabled = on; } });
}

// ------------------------------------------------------------ the sky, by the hour
type Key = [number, Partial<EnvPreset>];
const night: Partial<EnvPreset> = { zenith: '#13204a', horizon: '#4c628e', ground: '#23243e', sunColor: '#d3def4', sunIntensity: 1.5, sunSize: 3.2, sunGlow: 0.16, ambient: 0.95, skyLight: '#93a6cc', groundLight: '#6a5a66', fog: 0.0009, clouds: 0.1, cloudColor: '#5a6aa8', cloudShade: '#1f2750', stars: 1, exposure: 1.15, contrast: 1.04, saturation: 0.74, tint: '#f0f4ff', shadowTint: '#35457c', bloom: 0.75 };
const keys: Key[] = [
  [0, night], [4, night],
  [5.6, { zenith: '#3f5a9a', horizon: '#f0a08c', ground: '#5d4a5c', sunColor: '#ffb488', sunIntensity: 1.9, sunSize: 3, sunGlow: 0.6, ambient: 1.05, skyLight: '#a7b4e6', groundLight: '#94707a', fog: 0.0021, clouds: 0.42, cloudColor: '#ffc9b4', cloudShade: '#8a7aa8', stars: 0.25, exposure: 1.04, contrast: 1.02, saturation: 0.95, tint: '#fff0ec', shadowTint: '#5f6aa8', bloom: 0.6 }],
  [8, { zenith: '#4d86b8', horizon: '#f4dcc2', ground: '#a07e6c', sunColor: '#ffe2b8', sunIntensity: 3, sunSize: 2.2, sunGlow: 0.35, ambient: 1.1, skyLight: '#b4d2ea', groundLight: '#b08a70', fog: 0.0013, clouds: 0.38, cloudColor: '#fff4e6', cloudShade: '#a8b4cc', stars: 0, exposure: 1, contrast: 1.02, saturation: 0.95, tint: '#ffffff', shadowTint: '#6a80a8', bloom: 0.45 }],
  [12, { zenith: '#2f7f9c', horizon: '#dcebdf', ground: '#b08c70', sunColor: '#fff6e0', sunIntensity: 3.7, sunSize: 1.8, sunGlow: 0.25, ambient: 1.15, skyLight: '#b6dce2', groundLight: '#c29a78', fog: 0.0008, clouds: 0.2, cloudColor: '#ffffff', cloudShade: '#aac8cc', stars: 0, exposure: 0.96, contrast: 1.05, saturation: 0.97, tint: '#fbfff8', shadowTint: '#5f8f98', bloom: 0.4 }],
  [16, { zenith: '#4a7ea4', horizon: '#f6dcaa', ground: '#a87e62', sunColor: '#ffe0a4', sunIntensity: 3.4, sunSize: 2.6, sunGlow: 0.42, ambient: 1.08, skyLight: '#b2c8dc', groundLight: '#bd8a68', fog: 0.0012, clouds: 0.34, cloudColor: '#fff0d2', cloudShade: '#b09aa8', stars: 0, exposure: 1, contrast: 1.03, saturation: 0.97, tint: '#fff9ec', shadowTint: '#6a7aa0', bloom: 0.5 }],
  [18.83, { zenith: '#4c6cae', horizon: '#f6c3a0', ground: '#8f6a66', sunColor: '#ffc796', sunIntensity: 3.2, sunSize: 4.6, sunGlow: 0.5, ambient: 1.12, skyLight: '#b4bbe8', groundLight: '#b08478', fog: 0.0011, clouds: 0.46, cloudColor: '#ffd8b6', cloudShade: '#8f7ba6', stars: 0, exposure: 1.02, contrast: 1.04, saturation: 0.86, tint: '#fffaf4', shadowTint: '#5c68a8', bloom: 0.5 }],
  [19.8, { zenith: '#33477f', horizon: '#e29a86', ground: '#54404e', sunColor: '#ff9070', sunIntensity: 2.2, sunSize: 4.8, sunGlow: 0.7, ambient: 1.0, skyLight: '#9fabd2', groundLight: '#8d6a6c', fog: 0.0014, clouds: 0.46, cloudColor: '#f0a694', cloudShade: '#5a5684', stars: 0.35, exposure: 1.08, contrast: 1.04, saturation: 0.74, tint: '#fff8f4', shadowTint: '#4c5890', bloom: 0.7 }],
  [21.4, night], [24, night],
];
const COL = new Set(['zenith', 'horizon', 'ground', 'sunColor', 'skyLight', 'groundLight', 'cloudColor', 'cloudShade', 'tint', 'shadowTint']);
const packed = keys.map(([h, p]) => ({ h, p: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, COL.has(k) ? new Color(v as string) : v])) as Record<string, Color | number> }));
const outP: Record<string, Color | number> = {}; for (const k of Object.keys(packed[0].p)) outP[k] = COL.has(k) ? new Color() : 0;
/** Sun up from 5.2 to 19.6; the moon has the rest. The bar always points at whichever it is. */
export function skyAt(h: number): Partial<EnvPreset> {
  let i = 0; while (i < packed.length - 2 && packed[i + 1].h <= h) i++; const a = packed[i], b = packed[i + 1], f = smooth(a.h, b.h, h);
  for (const k of Object.keys(outP)) if (COL.has(k)) (outP[k] as Color).copy(a.p[k] as Color).lerp(b.p[k] as Color, f); else outP[k] = lerp(a.p[k] as number, b.p[k] as number, f);
  const day = h > 4.75 && h < 20.05, az = mod(h * 15, 360), n = mod(h - 20.05, 24);
  outP.sunElevation = day ? 64 * Math.sin((Math.PI * (h - 5.2)) / 14.4) : -7.5 + 52 * Math.sin((Math.PI * n) / 8.7); outP.sunAzimuth = day ? az : mod(az + 180, 360);
  return outP as Partial<EnvPreset>;
}
export const isDay = (h: number) => h > 4.75 && h < 20.05;

// ------------------------------------------------------------ the bar
export const BLUE = '#2450d8';
export interface Bar { group: Group; arm: Group; centre: () => Vector3; r: number; heavy?: boolean }
let dialTex: ReturnType<typeof drawTexture> | null = null;
/** The enamel floor dial shared by all bars: twenty-four ticks and four small pictures of the day. */
function dialTexture() {
  return drawTexture(512, 512, (c) => {
    c.fillStyle = '#efe3cb'; c.fillRect(0, 0, 512, 512); c.translate(256, 256);
    for (let i = 0; i < 700; i++) { const a = i * 2.4, r = Math.sqrt(i / 700) * 250; c.fillStyle = `rgba(150,110,80,${0.03 + 0.04 * ((i * 7) % 3)})`; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 5 + (i % 9), 0, 7); c.fill(); }
    // Canvas y is down = south, so an azimuth turns clockwise as drawn: 0 is up (north, midnight).
    for (let i = 0; i < 96; i++) { c.save(); c.rotate((i / 96) * Math.PI * 2); c.fillStyle = '#3a2a30'; const big = i % 4 === 0; c.fillRect(big ? -2.5 : -1, -246, big ? 5 : 2, big ? 26 : 12); c.restore(); }
    c.strokeStyle = '#3a2a30'; c.lineWidth = 2; for (const r of [250, 214, 120]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    c.lineWidth = 1; for (let i = 0; i < 48; i++) { c.save(); c.rotate((i / 48) * Math.PI * 2); c.strokeStyle = 'rgba(160,90,60,.45)'; c.beginPath(); c.arc(60, 0, 58, 0, 7); c.stroke(); c.restore(); }
    const put = (deg: number, f: () => void) => { c.save(); c.rotate((deg * Math.PI) / 180); c.translate(0, -168); f(); c.restore(); };
    put(0, () => { c.fillStyle = '#2b3570'; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); c.fillStyle = '#efe3cb'; c.beginPath(); c.arc(9, -6, 19, 0, 7); c.fill(); });
    put(180, () => { c.fillStyle = '#c9862e'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * Math.PI * 2); c.fillRect(-2, -32, 4, 11); c.restore(); } });
    for (const d of [90, 270]) put(d, () => { c.fillStyle = '#c0573c'; c.beginPath(); c.arc(0, 6, 18, Math.PI, 0); c.fill(); c.fillRect(-30, 9, 60, 4); });
    // The hour everyone chose.
    c.save(); c.rotate((HELD / 24) * Math.PI * 2); c.fillStyle = BLUE; c.beginPath(); c.moveTo(0, -212); c.lineTo(-9, -190); c.lineTo(9, -190); c.fill(); c.restore();
  });
}
export class Bars {
  readonly list: Bar[] = []; private a0 = 0; private grabbed = 0; onGrab?: (b: Bar) => void; onLetGo?: (b: Bar) => void;
  constructor(private ctx: WorldContext, private H: Hours) { dialTex = ctx.track(dialTexture()); }
  /** A bar at a place, or riding on an object. r is the radius the walker takes. */
  add(p: Vector3 | [number, number, number], o: { r?: number; parent?: Group; /** Slow going: something large is geared to it. */ heavy?: boolean; solid?: (x: Group) => void } = {}): Bar {
    const { ctx, H } = this, r = o.r ?? 4.3, G = new Group(); if (Array.isArray(p)) G.position.set(...p); else G.position.copy(p); (o.parent ?? ctx.scene).add(G);
    const plate = new Mesh(new CylinderGeometry(r + 0.9, r + 1.1, 0.22, 48), matte('#a9713c')); plate.position.y = -0.03; plate.receiveShadow = true;
    const enamel = new Mesh(new RingGeometry(0.4, r + 0.62, 64), new MeshLambertMaterial({ map: dialTex! })); enamel.rotation.x = -Math.PI / 2; enamel.position.y = 0.09; enamel.receiveShadow = true; enamel.userData.noCollide = true;
    const arm = new Group(), steel = new MeshStandardMaterial({ color: BLUE, metalness: 0.75, roughness: 0.26, emissive: '#10309a', emissiveIntensity: 0.35 });
    const L = r - 0.35, hand = merge([at(new BoxGeometry(0.2, 0.16, L), 0, 1.06, -L / 2), at(new CylinderGeometry(0.34, 0.34, 0.2, 20), 0, 1.06, -L * 0.62, 0), at(new CylinderGeometry(0.075, 0.075, 1.5, 10), 0, 1.06, -L, 0, 1, 0, Math.PI / 2), at(new SphereGeometry(0.13, 10, 8), 0.75, 1.06, -L), at(new SphereGeometry(0.13, 10, 8), -0.75, 1.06, -L), at(new BoxGeometry(0.3, 0.2, 1.1), 0, 1.06, 0.55)]);
    const a = new Mesh(hand, steel); a.castShadow = true; a.userData.noCollide = true; arm.add(a);
    const brass = new MeshStandardMaterial({ color: '#c9973f', metalness: 0.75, roughness: 0.35 }), post = new Mesh(merge([at(new CylinderGeometry(0.24, 0.5, 0.9, 14), 0, 0.45, 0), at(new TorusGeometry(0.42, 0.09, 8, 20), 0, 0.2, 0, 0, 1, Math.PI / 2), at(new SphereGeometry(0.3, 14, 10), 0, 1.24, 0)]), brass); post.castShadow = true;
    const ruby = new Mesh(new SphereGeometry(0.13, 10, 8), glow('#ff3b4a', 1.6)); ruby.position.y = 1.52; ruby.userData.noCollide = true; G.add(plate, enamel, post, arm, ruby); if (o.solid) o.solid(G); else ctx.solid(G, { tag: 'metal', moving: !!o.parent });
    const v = new Vector3(), bar: Bar = { group: G, arm, r, heavy: o.heavy, centre: () => G.getWorldPosition(v) }; this.list.push(bar);
    const tip = new Vector3(); ctx.interact({ at: tip, radius: 3.4, label: () => (H.held === bar ? 'Let go of the hour' : 'Take hold of the hour'), use: () => this.toggle(bar), enabled: () => { if (H.held && H.held !== bar) return false;
      if (H.held === bar) { ctx.player.forward(tip).multiplyScalar(1.5).add(ctx.camera.position); return true; } this.tip(bar, tip); return true; } });
    return bar;
  }
  private angle(h: number) { return (h / 24) * Math.PI * 2; }
  private tip(b: Bar, out: Vector3) { const a = this.angle(this.H.h); return out.copy(b.centre()).add(new Vector3(Math.sin(a) * (b.r - 0.4), 1.1, -Math.cos(a) * (b.r - 0.4))); }
  toggle(b: Bar) { const { ctx, H } = this; if (H.held === b) { H.held = null; const t = ctx.player.tuning; t.walk = 4.6; t.sprint = 8.6; this.onLetGo?.(b); return; }
    H.held = b; this.a0 = this.angle(H.h); this.grabbed = ctx.time; const t = ctx.player.tuning; t.walk = b.heavy ? 1.1 : 3; t.sprint = b.heavy ? 2 : 5.4; const c = b.centre(), p = ctx.player; p.position.set(c.x + Math.sin(this.a0) * b.r, Math.max(p.position.y, c.y + 0.1), c.z - Math.cos(this.a0) * b.r); p.velocity.set(0, 0, 0); this.onGrab?.(b); }
  /** After everything has moved: whoever holds a bar stands where the bar now is. */
  settle() { const b = this.H.held; if (b && !this.ctx.player.aboard) { b.group.updateWorldMatrix(true, false); const y = b.centre().y + 0.09, p = this.ctx.player; if (Math.abs(p.position.y - y) < 30) { p.position.y = y; if (p.velocity.y < 0) p.velocity.y = 0; } } }
  update() {
    const { H, ctx } = this, b = H.held;
    if (b) {
      const c = b.centre(), p = ctx.player.position, dx = p.x - c.x, dz = p.z - c.z; if (Math.hypot(dx, dz) > b.r + 6 || Math.abs(p.y - c.y) > 25 || ctx.player.aboard) { this.toggle(b); }
      else { const a = Math.atan2(dx, -dz), d = clamp(mod(a - this.a0 + Math.PI, Math.PI * 2) - Math.PI, -0.2, 0.2); this.a0 += d; H.t += (d / (Math.PI * 2)) * 24; p.x = c.x + Math.sin(this.a0) * b.r; p.z = c.z - Math.cos(this.a0) * b.r; }
    }
    const ang = -this.angle(H.h); for (const k of this.list) k.arm.rotation.y = ang;
  }
}
void Matrix4; void Quaternion; void DoubleSide; void fbm2; void styleUniforms;
