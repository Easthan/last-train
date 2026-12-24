/** A kine alive: body, fins, forest, footing, and the way it swims from place to place with you on its back. */
import { BufferGeometry, CatmullRomCurve3, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Quaternion, Vector3, type Material } from 'three';
import { clamp, damp, lerp, rng, smooth, type WorldContext } from '../../src/core';
import { FIN_DROP, Kine, type KineSpec } from './kine';
import { hideMaterial, type HideUniforms } from './mats';
import { tree, TRUNK, tuft, type Kind } from './flora';
import { Geo, V } from './geo';

export interface Kit { leaf: MeshLambertMaterial; grass: MeshLambertMaterial; water: Material; trees: Map<string, [BufferGeometry, BufferGeometry]>; tufts: Map<string, BufferGeometry>; ctx: WorldContext }
export interface Planting { kind: Kind; variants: number[]; n: number; s: [number, number]; gap?: number; where?: (x: number, z: number) => boolean }
export interface Cover { root: string; tip: string; flower: string; h: number; n: number; flowers: number }
export interface BeastSpec extends KineSpec { name: string; notes: number[]; home: { p: Vector3; yaw: number }; plants: Planting[]; cover: Cover; shrub?: number; dress?: (b: Beast, fix: Geo, wood: Geo, lamps: Vector3[]) => void }
export interface Berth { id: string; at: Vector3; out: Vector3; yaw: number; ref?: string | null }

export function treeOf(kit: Kit, k: Kind, v: number) { const id = k + v; let t = kit.trees.get(id); if (!t) { t = tree(k, v).map((g) => kit.ctx.stream.share(g)) as [BufferGeometry, BufferGeometry]; kit.trees.set(id, t); } return t; }
export function tuftOf(kit: Kit, c: Cover) { const id = c.root + c.tip; let t = kit.tufts.get(id); if (!t) kit.tufts.set(id, (t = kit.ctx.stream.share(tuft(c.root, c.tip, c.flower, kit.ctx.quality === 'high' ? 7 : 5, c.h, c.flowers)))); return t; }
export interface Placed { kind: Kind; v: number; x: number; y: number; z: number; ry: number; s: number }
const UP = V(0, 1, 0), _q = new Quaternion(), _m = new Matrix4(), _p = new Vector3(), _s = new Vector3();
export function instances(g: BufferGeometry, m: Material, list: Placed[], shadow = false) {
  const im = new InstancedMesh(g, m, list.length), c = new Color(); list.forEach((t, i) => { im.setMatrixAt(i, _m.compose(_p.set(t.x, t.y, t.z), _q.setFromAxisAngle(UP, t.ry), _s.setScalar(t.s))); const k = 0.86 + 0.28 * (((t.x * 12.9898 + t.z * 78.233) % 1) + 1) % 1; im.setColorAt(i, c.setRGB(k, k, lerp(k, 1, 0.3))); }); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); return im;
}
export function plant(k: Kine, plants: Planting[], density: number, seed: string): Placed[] {
  const R = rng(seed), out: Placed[] = [], cell = new Map<string, Placed[]>(), key = (x: number, z: number) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  for (const p of plants) { const want = Math.round(p.n * (p.kind === 'giant' ? 1 : density)); for (let i = 0, tries = 0; i < want && tries < want * 12; tries++) { const z = R.range(-0.62, 0.7) * k.half, x = R.range(-0.86, 0.86) * k.halfWidth(z), gap = p.gap ?? 3.4; if (!k.free(x, z, TRUNK[p.kind] + 1.9) || (p.where && !p.where(x, z))) continue; let ok = true; const r = Math.ceil(gap / 8), cx = Math.floor(x / 8), cz = Math.floor(z / 8); for (let a = -r; a <= r && ok; a++) for (let b = -r; b <= r && ok; b++) for (const o of cell.get(`${cx + a},${cz + b}`) ?? []) if (Math.hypot(o.x - x, o.z - z) < gap) { ok = false; break; } if (!ok) continue; const y = k.top(x, z); if (!(y === y)) continue; const t = { kind: p.kind, v: R.pick(p.variants), x, y: y - 0.12, z, ry: R() * 6.28, s: R.range(...p.s) }; out.push(t); const id = key(x, z); (cell.get(id) ?? cell.set(id, []).get(id)!).push(t); i++; } }
  return out;
}
const by = <T,>(l: T[], f: (t: T) => string) => { const m = new Map<string, T[]>(); for (const t of l) { const k = f(t); (m.get(k) ?? m.set(k, []).get(k)!).push(t); } return m; };
/** A forest on any back: one far mesh per kind, and near slabs that swap in with full trees and shadows. */
export class Forest {
  far: InstancedMesh[] = []; slabs: { c: Vector3; r: number; meshes: { im: InstancedMesh; geo: [BufferGeometry, BufferGeometry] }[] }[] = []; private near = false; private low: boolean;
  constructor(kit: Kit, private group: Group, k: Kine, readonly list: Placed[], nSlabs: number, private farAt = 190) {
    this.low = kit.ctx.quality === 'low'; for (const l of by(list, (t) => t.kind + (this.low ? '' : t.v)).values()) { const im = instances(treeOf(kit, l[0].kind, l[0].v)[1], kit.leaf, l); this.far.push(im); group.add(im); }
    for (let i = 0; i < nSlabs; i++) { const z0 = lerp(-0.64, 0.72, i / nSlabs) * k.half, z1 = lerp(-0.64, 0.72, (i + 1) / nSlabs) * k.half, zc = (z0 + z1) / 2, meshes = []; for (const l of by(list.filter((t) => t.z >= z0 && t.z < z1), (t) => t.kind + (this.low ? '' : t.v)).values()) { const geo = treeOf(kit, l[0].kind, l[0].v), im = instances(geo[1], kit.leaf, l); im.visible = false; group.add(im); meshes.push({ im, geo }); } this.slabs.push({ c: V(0, k.top(0, zc) || 0, zc), r: Math.hypot((z1 - z0) / 2, k.halfWidth(zc) * 0.6), meshes }); }
  }
  update(eye: Vector3) {
    _p.copy(eye).applyMatrix4(_m.copy(this.group.matrixWorld).invert()); let d0 = 1e9; for (const s of this.slabs) d0 = Math.min(d0, s.c.distanceTo(_p) - s.r); const near = d0 < (this.near ? this.farAt + 15 : this.farAt); if (near !== this.near) { this.near = near; for (const f of this.far) f.visible = !near; }
    for (const s of this.slabs) { const d = s.c.distanceTo(_p) - s.r, lod = d < (this.low ? 22 : 55) ? 0 : 1; for (const m of s.meshes) { m.im.visible = near; if (m.im.geometry !== m.geo[lod]) m.im.geometry = m.geo[lod]; m.im.castShadow = d < 70; } }
  }
}
export function trunks(g: Geo, list: Placed[]) { for (const t of list) { const r = TRUNK[t.kind] * t.s; if (r > 0.1) g.tube([V(t.x, t.y - 1, t.z), V(t.x, t.y + (t.kind === 'giant' ? 16 : 5) * t.s, t.z)], [r, r * 0.9], '#fff', t.kind === 'giant' ? 9 : 5, false); } }
/** Grass, flowers and shrubs, streamed in slabs that travel with their beast. */
export function undergrowth(kit: Kit, group: Object3D, k: Kine, cover: Cover, shrub: number, n: number, live: { at: Vector3; local: Vector3 }[]) {
  const ctx = kit.ctx; for (let i = 0; i < n; i++) {
    const z0 = lerp(-0.62, 0.72, i / n) * k.half, z1 = lerp(-0.62, 0.72, (i + 1) / n) * k.half, zc = (z0 + z1) / 2, cols = k.halfWidth(zc) > 70 ? 2 : 1; for (let c0 = 0; c0 < cols; c0++) { const wz = k.halfWidth(zc) * 0.88, xa = cols === 1 ? -wz : c0 ? 0 : -wz, xb = cols === 1 ? wz : c0 ? wz : 0, l = { at: V(0, 0, 0), local: V((xa + xb) / 2, k.top((xa + xb) / 2, zc) || 0, zc) }; live.push(l); l.at.copy(l.local).applyMatrix4(group.matrixWorld);
      ctx.stream.region(l.at, Math.hypot((z1 - z0) / 2, (xb - xa) / 2) + (ctx.quality === 'high' ? 34 : 20), async (c) => {
        c.group.matrixAutoUpdate = false; c.group.matrix = group.matrix; const R = rng(k.s.id + i + '/' + c0), grass: Placed[] = [], bush: Placed[] = [], area = (z1 - z0) * (xb - xa), want = Math.round(cover.n * (area / 1000) * ctx.density);
        for (let j = 0; j < want; j++) { const z = R.range(z0, z1), x = R.range(xa, xb); if (Math.abs(x) > k.halfWidth(z) * 0.86 || k.pathD(x, z) < 1.3 || !k.free(x, z, 1.3)) continue; const y = k.top(x, z); if (y === y) grass.push({ kind: 'reed', v: 0, x, y, z, ry: R() * 6.28, s: R.range(0.7, 1.5) }); if (j % 60 === 0) await ctx.breathe(); }
        for (let j = 0; j < shrub * (area / 1000) * ctx.density; j++) { const z = R.range(z0, z1), x = R.range(xa, xb); if (!k.free(x, z, 2.4)) continue; bush.push({ kind: 'shrub', v: 0, x, y: k.top(x, z) - 0.1, z, ry: R() * 6.28, s: R.range(0.6, 1.7) }); }
        if (grass.length) { const im = instances(tuftOf(kit, cover), kit.grass, grass); c.group.add(im); } if (bush.length) c.group.add(instances(treeOf(kit, 'shrub', k.s.seed % 3)[0], kit.leaf, bush, true));
      }); }
  }
}
interface Leg { a: Vector3; b: Vector3; ta: Vector3; tb: Vector3; t: number; dur: number; yaw1: number; arc: number; berth: Berth | null; done?: () => void; curve?: CatmullRomCurve3 }
export class Beast {
  readonly kine: Kine; readonly group = new Group(); readonly hinges: Record<'l' | 'r', Group>; readonly U: HideUniforms; private fU: HideUniforms[] = []; forest!: Forest; readonly parts = new Set<Object3D>(); readonly lamps: Vector3[] = []; private live: { at: Vector3; local: Vector3 }[] = [];
  berth: Berth | null = null; leg: Leg | null = null; yaw = 0; private pitch = 0; private roll = 0; private lay = 0; private sing = 0; private speed = 0; private anchor = new Vector3(); readonly delta = new Matrix4(); dyaw = 0; private prev = new Matrix4(); private ph: number; away = false; calm = 0;
  private constructor(readonly kit: Kit, readonly s: BeastSpec) { this.kine = new Kine(s); const h = hideMaterial(s.song); this.U = h.U; this.hide = h.m; this.hinges = { l: new Group(), r: new Group() }; this.ph = s.seed * 1.7; }
  private hide: MeshLambertMaterial; private skin!: Mesh; private skins!: [BufferGeometry, BufferGeometry];
  /** Coarse body and no shadow from afar; nothing at all while the whole depth of the cloud hides it. */
  lod(eye: Vector3) { const d = eye.distanceTo(this.group.position), far = d > (this.kit.ctx.quality === 'low' ? 210 : 330) ? 1 : 0; if (this.skin.geometry !== this.skins[far]) this.skin.geometry = this.skins[far]; this.skin.castShadow = !far; const y = this.group.position.y; this.group.visible = !(eye.y > -72 && y < -150) && !(eye.y < -128 && y > -30 && d > 260); }
  static async make(kit: Kit, s: BeastSpec, nSlabs: number): Promise<Beast> {
    const b = new Beast(kit, s), ctx = kit.ctx, k = b.kine, low = ctx.quality === 'low', add = (g: BufferGeometry, m: Material, sh = true) => { const x = new Mesh(g, m); x.castShadow = x.receiveShadow = sh; b.group.add(x); return x; };
    b.group.name = s.id; const fine = ctx.stream.share(k.body(low ? 6.5 : 4, low)); await ctx.breathe(); b.skin = add(fine, b.hide); b.skins = [fine, ctx.stream.share(k.body(low ? 13 : 8.5, true))]; await ctx.breathe();
    for (const sd of [-1, 1]) { const h = b.hinges[sd < 0 ? 'l' : 'r'], fm = hideMaterial(s.song), f = new Mesh(k.fin(sd), fm.m); f.castShadow = f.receiveShadow = true; fm.U.uSing = b.U.uSing; fm.U.uBloom = b.U.uBloom; b.fU.push(fm.U); h.position.set(sd * k.joint.x, k.joint.y, k.joint.z); h.add(f); b.group.add(h); b.parts.add(f); }
    await ctx.breathe(); const fix = new Geo(), wood = new Geo(), earth = k.footing(low ? 5 : 4); if (s.antler !== 0) k.antlers(fix, s.antlerTint); s.dress?.(b, fix, wood, b.lamps); await ctx.breathe();
    const list = plant(k, s.plants, low ? 0.5 : 1, s.id); await ctx.breathe(); b.forest = new Forest(kit, b.group, k, list, nSlabs); trunks(earth, list); await ctx.breathe(); if (fix.count) add(fix.build(), kit.leaf);
    ctx.add(b.group); b.place(s.home.p, s.home.yaw); b.group.updateMatrixWorld(true); b.prev.copy(b.group.matrixWorld); const ghost = new MeshBasicMaterial({ visible: false });
    for (const [g, tag] of [[earth, 'earth'], [wood, 'wood']] as const) if (g.count) { const x = new Mesh(g.build(), ghost); x.visible = false; b.group.add(x); x.updateMatrixWorld(true); ctx.physics.add(x, { moving: true, tag }); b.parts.add(x); await ctx.breathe(); }
    for (const p of [...b.parts]) if (p.parent !== b.group) ctx.physics.add(p, { moving: true, tag: 'earth' }); undergrowth(kit, b.group, k, s.cover, s.shrub ?? 2, Math.max(3, Math.round(s.len / 62)), b.live); return b;
  }
  private place(p: Vector3, yaw: number) { this.anchor.copy(p); this.yaw = yaw; this.group.position.copy(p); this.group.rotation.set(this.pitch, yaw, this.roll, 'YXZ'); }
  /** A point of the beast, in the world. */
  at(x: number, y: number, z: number) { return V(x, y, z).applyMatrix4(this.group.matrixWorld); }
  toLocal(p: Vector3, o = new Vector3()) { return o.copy(p).applyMatrix4(_m.copy(this.group.matrixWorld).invert()); }
  ground(x: number, z: number, up = 0) { return this.at(x, this.kine.top(x, z) + up, z); }
  /** Where the body must be for a fin to rest on a jetty. */
  poseFor(b: Berth): { p: Vector3; yaw: number; side: 'l' | 'r' } {
    const right = V(Math.cos(b.yaw), 0, -Math.sin(b.yaw)), side = right.dot(b.out) > 0 ? 'l' : 'r', sd = side === 'l' ? -1 : 1, F = this.kine.finLen, u = (F - 5) / F, a = Math.asin(FIN_DROP); const tip = V(this.kine.joint.x + Math.cos(a) * u * F, this.kine.joint.y - Math.sin(a) * u * F + 0.12, this.kine.joint.z - u * u * F * 0.12); tip.x *= sd; tip.applyAxisAngle(UP, b.yaw); return { p: b.at.clone().sub(tip), yaw: b.yaw, side };
  }
  swim(to: { p: Vector3; yaw: number }, berth: Berth | null, done?: () => void, via?: Vector3[]) {
    const a = this.group.position.clone(), b = to.p.clone(), d = a.distanceTo(b), m = clamp(d * 1.1, 150, 620), fwd = (y: number) => V(Math.sin(y), 0, Math.cos(y)); const over = Math.sign(a.x) !== Math.sign(b.x) && Math.abs(a.z) < 520 && Math.abs(b.z) < 520;
    if (this.berth) this.berth.ref = null; this.berth = null; if (berth) berth.ref = this.s.id; this.leg = { a, b, ta: fwd(this.yaw).multiplyScalar(m), tb: fwd(to.yaw).multiplyScalar(m), t: 0, dur: clamp(d / 19, 13, 40), yaw1: to.yaw, arc: over ? 150 : 14, berth, done }; if (via) { const c = new CatmullRomCurve3([a, a.clone().addScaledVector(fwd(this.yaw), 70), ...via, b.clone().addScaledVector(fwd(to.yaw), -80), b], false, 'centripetal'); c.arcLengthDivisions = 400; this.leg.curve = c; this.leg.dur = clamp(c.getLength() / 34, 34, 74); this.leg.arc = 0; } this.away = !berth;
  }
  call(b: Berth, done?: () => void, via?: Vector3[]) { this.swim(this.poseFor(b), b, done, via); this.shout(); }
  /** Put it beside the train: the farewell drives it by hand. */
  escort(p: Vector3, yaw: number, roll: number, row: number) { if (this.leg?.berth) this.leg.berth.ref = null; this.leg = null; if (this.berth) this.berth.ref = null; this.berth = null; this.speed = row * 24; this.place(p, yaw); this.roll = roll; }
  goHome(done?: () => void, via?: Vector3[]) { this.swim(this.s.home, null, done, via); this.shout(); }
  shout() { this.sing = 1; }
  /** Finish at once: for the check script. */
  snap(b: Berth | null) { if (this.berth) this.berth.ref = null; if (this.leg?.berth) this.leg.berth.ref = null; this.leg = null; this.berth = b; if (b) b.ref = this.s.id; const q = b ? this.poseFor(b) : this.s.home; this.pitch = this.roll = 0; this.place(q.p, q.yaw); this.lay = b ? 1 : 0; this.move(0, 0); }
  get moving() { return !!this.leg; }
  move(dt: number, t: number) {
    const L = this.leg, g = this.group; let bob = 0.9;
    if (L) {
      L.t = Math.min(1, L.t + dt / L.dur); const k = L.t, s = k * k * k * (k * (k * 6 - 15) + 10), s2 = s * s, s3 = s2 * s, h = [2 * s3 - 3 * s2 + 1, s3 - 2 * s2 + s, -2 * s3 + 3 * s2, s3 - s2], dh = [6 * s2 - 6 * s, 3 * s2 - 4 * s + 1, -6 * s2 + 6 * s, 3 * s2 - 2 * s];
      const at = (c: number[], o: Vector3) => o.set(0, 0, 0).addScaledVector(L.a, c[0]).addScaledVector(L.ta, c[1]).addScaledVector(L.b, c[2]).addScaledVector(L.tb, c[3]); const p = at(h, new Vector3()), v = at(dh, new Vector3()); p.y += L.arc * Math.sin(Math.PI * s) ** 2; v.y += L.arc * Math.PI * Math.sin(2 * Math.PI * s); if (L.curve) { const r = 0.15, e = k < r ? (k * k) / (2 * r) : k > 1 - r ? 1 - r - ((1 - k) * (1 - k)) / (2 * r) : k - r / 2, f = clamp(e / (1 - r)); L.curve.getPointAt(f, p); L.curve.getTangentAt(f, v); v.multiplyScalar(300); }
      const want = Math.hypot(v.x, v.z) > 1 ? Math.atan2(v.x, v.z) : this.yaw; let dy = ((want - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; dy = clamp(dy, -0.5 * dt, 0.5 * dt); let y = this.yaw + dy; if (k > 0.86) { let e = ((L.yaw1 - y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; e *= smooth(0.86, 1, k); y += e; }
      this.speed = p.distanceTo(this.anchor) / Math.max(dt, 1e-3); this.roll = damp(this.roll, L.curve ? clamp(-dy / Math.max(dt, 1e-3), -0.2, 0.2) * 0.42 * Math.sin(Math.PI * k) : 0, 0.8, dt); this.pitch = damp(this.pitch, clamp(-v.y / Math.max(60, Math.hypot(v.x, v.z)), -0.09, 0.09) * Math.sin(Math.PI * k), 1.2, dt); this.place(p, y); bob = 0.9 * (1 - k); this.lay = L.berth ? smooth(0.9, 1, k) : 0;
      if (L.t >= 1) { this.leg = null; this.berth = L.berth; this.yaw = L.yaw1; L.done?.(); }
    } else { this.speed = damp(this.speed, 0, 1, dt); this.roll = damp(this.roll, 0, 1, dt); this.pitch = damp(this.pitch, 0, 1, dt); if (this.berth) { bob = 0; this.lay = 1; } else this.lay = damp(this.lay, 0, 0.7, dt); }
    g.position.copy(this.anchor); g.position.y += bob * Math.sin(t * 0.45 + this.ph) + (this.berth ? 0.05 * Math.sin(t * 0.6) : 0); g.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    const row = 0.6 + clamp(this.speed / 22) * 0.9, beat = 0.55 + clamp(this.speed / 30) * 0.5; this.rowT += dt * beat; this.sing = damp(this.sing, 0, 0.22, dt); this.U.uSing.value = damp(this.U.uSing.value, this.sing, 3, dt); this.U.uRow.value = damp(this.U.uRow.value, row, 0.6, dt);
    const side = this.berth ? this.poseFor(this.berth).side : L?.berth ? this.poseFor(L.berth).side : null; (['l', 'r'] as const).forEach((sd, i) => { const sg = sd === 'l' ? 1 : -1, k = side === sd ? this.lay : 0, w = Math.sin(this.rowT + 0.2 * i); this.hinges[sd].rotation.z = sg * lerp(0.05 + 0.26 * row * w, Math.asin(FIN_DROP), k); this.fU[i].uRow.value = 0; this.fU[i].uFlex.value = (1 - k) * -1.5 * Math.cos(this.rowT + 0.2 * i) * row; });
    g.updateMatrixWorld(true); this.delta.copy(this.prev).invert().premultiply(g.matrixWorld); this.prev.copy(g.matrixWorld); this.dyaw = Math.atan2(this.delta.elements[8], this.delta.elements[0]); for (const l of this.live) l.at.copy(l.local).applyMatrix4(g.matrixWorld);
  }
  private rowT = 0;
}
