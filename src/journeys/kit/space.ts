import { BufferGeometry, Camera, Color, InstancedMesh, Material, Matrix4, Mesh, Object3D, Scene, Vector3 } from 'three';
import type { GateStyle, JourneySpace, Medium, RailKind, RailNode, SpaceCtx, TravelTime } from '../types';
import { mat4, Pose } from './geo';
import { clamp, lerp } from './rand';
import { Sky, SkyKey } from './sky';
import { Track } from './track';
import type { Score } from './score';

/**
 * Every place starts and ends in the look of whatever surrounds the train there. Two places
 * that meet in the same medium therefore show the same colour at the doorway: no visible seam.
 */
const FLAT = (c: string) => ({ top: c, horizon: c, bottom: c, glowAmount: 0, disc: 0, mist: 0, clouds: 0, aurora: 0 });
export const SEAM: Record<Medium, Omit<SkyKey, 'u'>> = {
  land: { ...FLAT('#dfe4e8'), fog: 0.022, stars: 0, sunLight: 1, hemi: 1.6, hemiSky: '#f2f4f8', hemiGround: '#b7b4b6' },
  sea: { ...FLAT('#dfe4e8'), fog: 0.022, stars: 0, sunLight: 1, hemi: 1.6, hemiSky: '#f2f4f8', hemiGround: '#b7b4b6' },
  sky: { ...FLAT('#dfe4e8'), fog: 0.022, stars: 0, sunLight: 1, hemi: 1.6, hemiSky: '#f2f4f8', hemiGround: '#b7b4b6' },
  deep: { ...FLAT('#07323f'), fog: 0.03, stars: 0, sunLight: 0.3, hemi: 0.9, hemiSky: '#3f9aa6', hemiGround: '#0b2a38' },
  under: { ...FLAT('#0b0908'), fog: 0.03, stars: 0, sunLight: 0.2, hemi: 0.6, hemiSky: '#a08a78', hemiGround: '#4a3b34' },
  space: { ...FLAT('#02030a'), fog: 0, stars: 1, sunLight: 2, hemi: 0.35, hemiSky: '#8ea0d0', hemiGround: '#30344a' },
  void: { ...FLAT('#f3efe8'), fog: 0.026, stars: 0, sunLight: 0.8, hemi: 2, hemiSky: '#ffffff', hemiGround: '#d8d0cc' },
};
export const seam = (m: Medium, u: number): SkyKey => ({ ...SEAM[m], u });

/** What the planner tells a place about its two ends. */
export interface Ends { enter: Medium; exit: Medium }
export interface PassageDef { id: string; title: string; from: Medium[]; to: Medium[]; seconds: number; build(ctx: SpaceCtx, ends: Ends): Promise<JourneySpace> }

type Tick = (dt: number, t: { u: number; s: number; time: number; pos: Vector3; eye: Vector3 }) => void;

export class Space implements JourneySpace {
  scene = new Scene();
  sky: Sky;
  path: RailNode[];
  gate?: GateStyle;
  loop?: [number, number];
  score?: Score | null;
  private ticks: Tick[] = [];
  private culled: { o: Object3D; s0: number; s1: number }[] = [];
  private weatherKeys: ({ u: number } & Partial<JourneySpace['light']['weather']>)[] = [];
  private eye = new Vector3();
  private time = 0;

  constructor(public ctx: SpaceCtx, public track: Track, o: {
    keys: SkyKey[]; dome?: string;
    /** [u, metres per second] */
    speed?: [number, number][];
    /** [u, kind] from u onwards */
    rails?: [number, RailKind][];
    weather?: ({ u: number } & Partial<JourneySpace['light']['weather']>)[];
    gate?: GateStyle; loop?: [number, number];
  }) {
    this.sky = new Sky(this.scene, o.keys, o.dome, track.length);
    this.gate = o.gate; this.loop = o.loop; this.weatherKeys = o.weather ?? [];
    const n = track.points.length - 1, sp = o.speed ?? [[0, 40]], rl = o.rails ?? [[0, 'rails']];
    this.path = [];
    for (let i = 0; i <= n; i += i + 3 > n && i < n ? n - i : 3) {
      const u = i / n, p = track.points[i], up = track.ups[i];
      let k = 0; while (k < sp.length - 1 && u > sp[k + 1][0]) k++;
      const a = sp[k], b = sp[Math.min(k + 1, sp.length - 1)], v = b[0] > a[0] ? lerp(a[1], b[1], clamp((u - a[0]) / (b[0] - a[0]))) : a[1];
      let rail: RailKind = rl[0][1]; for (const r of rl) if (u >= r[0]) rail = r[1];
      this.path.push({ p: [p.x, p.y, p.z], up: [up.x, up.y, up.z], speed: v, rail });
      if (i === n) break;
    }
  }
  get light() { return this.sky.light; }
  get length() { return this.track.length; }

  onTick(f: Tick) { this.ticks.push(f); return this; }

  /** Adds an object. With s, it is only drawn while the train is within `reach` metres of s along the track. */
  add<T extends Object3D>(o: T, s?: number | [number, number], reach = 900): T {
    this.scene.add(o);
    if (s !== undefined) { const [a, b] = Array.isArray(s) ? s : [s, s]; this.culled.push({ o, s0: a - reach, s1: b + reach }); }
    return o;
  }
  mesh(g: BufferGeometry, m: Material | Material[], pose: Pose = {}, s?: number | [number, number], reach?: number): Mesh {
    const o = new Mesh(g, m as Material); mat4(pose).decompose(o.position, o.quaternion, o.scale);
    return this.add(o, s, reach);
  }
  /**
   * Many copies of one shape. Give each placement its `at` (metres along the track) to have them
   * split into groups that are skipped when far away.
   */
  scatter(g: BufferGeometry, m: Material, list: (Pose & { color?: string | Color; at?: number })[], o: { reach?: number; group?: number } = {}): InstancedMesh[] {
    const groups = new Map<number, typeof list>(), size = o.group ?? 500;
    for (const p of list) { const k = p.at === undefined ? -1 : Math.floor(p.at / size); const a = groups.get(k); if (a) a.push(p); else groups.set(k, [p]); }
    const c = new Color();
    return [...groups].map(([k, a]) => {
      const im = new InstancedMesh(g, m, a.length);
      a.forEach((p, i) => { im.setMatrixAt(i, mat4(p)); if (p.color) im.setColorAt(i, c.set(p.color)); });
      im.computeBoundingSphere();
      return this.add(im, k < 0 ? undefined : [k * size, (k + 1) * size], o.reach ?? 900);
    });
  }

  update(dt: number, t: TravelTime, camera: Camera) {
    this.time += dt;
    this.sky.update(dt, t.u);
    camera.getWorldPosition(this.eye);
    for (const c of this.culled) c.o.visible = t.s >= c.s0 && t.s <= c.s1;
    const W = this.weatherKeys, w = this.light.weather;
    if (W.length) {
      let i = 0; while (i < W.length - 2 && t.u > W[i + 1].u) i++;
      const a = W[i], b = W[Math.min(i + 1, W.length - 1)], k = b.u > a.u ? clamp((t.u - a.u) / (b.u - a.u)) : 0;
      for (const n of Object.keys(w) as (keyof typeof w)[]) w[n] = lerp(a[n] ?? 0, b[n] ?? 0, k);
    }
    for (const f of this.ticks) f(dt, { u: t.u, s: t.s, time: this.time, pos: t.trainPos, eye: this.eye });
    this.score?.update(dt, t.u);
  }
  dispose() {
    this.score?.dispose();
    const mats = new Set<Material>();
    this.scene.traverse((o) => {
      const m = o as Mesh; m.geometry?.dispose();
      if (m.material) for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x);
      if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose();
    });
    mats.forEach((m) => m.dispose());
    this.sky.dispose(); this.ticks = []; this.culled = [];
  }
}
export type { Matrix4 };
