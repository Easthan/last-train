/** Chunk streaming: builds near things a slice at a time, frees far ones, and never does both in one long frame. */
import { BufferAttribute, BufferGeometry, Color, Group, Material, Mesh, MeshLambertMaterial, Object3D, Vector3 } from 'three';
import type { Space } from './space';
import { grain } from './kit';
import { freeObject } from './space';

export interface Chunk { group: Group; /** Solid while this chunk is loaded. */ solid(o: Object3D, opts?: { tag?: string; bounce?: number }): void; onFree(fn: () => void): void }
interface Item { at: Vector3; load: number; free: number; build: (c: Chunk) => void | Promise<void>; flat: boolean; state: 0 | 1 | 2; chunk?: Chunk; group?: Group; offs: (() => void)[]; dead?: boolean }
export interface TerrainOpts {
  /** Ground height. Pure and quick: it is called tens of thousands of times. */
  height(x: number, z: number): number;
  /** Colour of the ground. Write into `out`. slope: 0 flat … 1 cliff. */
  color(x: number, z: number, h: number, slope: number, out: Color): void;
  /** Area covered, metres. */
  minX: number; maxX: number; minZ: number; maxZ: number;
  /** Tile side; default 96. Finest cell; default 2 on PC, 3 on phones. How far it is drawn; default 900. */
  tile?: number; cell?: number; view?: number;
  material?: Material;
  /** Leave a hole here (caves, shafts). Holes are not solid. */
  hole?(x: number, z: number): boolean;
}
export class Streamer {
  private items: Item[] = []; private busy = 0; private shared = new Set<unknown>(); private tiles: (() => void)[] = []; private terr: { tick(f: Vector3): void; left: number }[] = []; private frame = 0;
  constructor(private space: Space) {}
  /** Loads `build` when the player comes within `radius` of `at`; frees it 25% further out. Keep regions about 60 to 250 m across. */
  region(at: Vector3 | [number, number, number], radius: number, build: (c: Chunk) => void | Promise<void>, opts: { ignoreHeight?: boolean } = {}) {
    this.items.push({ at: Array.isArray(at) ? new Vector3(...at) : at, load: radius, free: radius * 1.25 + 10, build, flat: !!opts.ignoreHeight, state: 0, offs: [] });
  }
  /** Geometry, materials or textures used by many chunks: freed with the world, not with a chunk. */
  share<T>(x: T): T { this.shared.add(x); const d = x as { dispose?: () => void }; if (d.dispose) this.space.track(() => d.dispose!()); return x; }
  /** Build everything within reach now. Loading a world awaits this for its station. */
  async settle(focus: Vector3) { for (let g = 0; g < 400; g++) { this.pump(focus, 4); for (const t of this.terr) t.tick(focus); await this.space.breathe(); if (!this.busy && !this.items.some((i) => i.state === 0 && this.dist(i, focus) < i.load) && !this.pending) break; } }
  private get pending() { return this.terr.some((t) => t.left > 0); }
  /** Where every region is. */
  get places() { return this.items.map((i) => i.at.clone()); }
  /** Chunks in memory now, and chunks being built. */
  get counts() { return { live: this.items.filter((i) => i.state === 2).length, busy: this.busy, all: this.items.length }; }
  private dist(i: Item, f: Vector3) { return i.flat ? Math.hypot(i.at.x - f.x, i.at.z - f.z) : i.at.distanceTo(f); }
  update(focus: Vector3) { if (++this.frame % 3 === 0) this.pump(focus, 1); for (const t of this.terr) t.tick(focus); }
  private pump(f: Vector3, max: number) {
    let best: Item | null = null, bd = Infinity;
    for (const i of this.items) { const d = this.dist(i, f); if (i.state === 2 && d > i.free) this.drop(i); else if (i.state === 0 && d < i.load && d - i.load < bd) { bd = d - i.load; best = i; } }
    if (best && this.busy < max) void this.build(best);
  }
  private async build(i: Item) {
    i.state = 1; this.busy++; const group = new Group(); i.group = group;
    const c: Chunk = { group, solid: (o, opts) => { if (!o.parent) group.add(o); if (group.parent !== this.space.scene) this.space.scene.add(group); i.offs.push(this.space.physics.add(o, opts)); }, onFree: (fn) => i.offs.push(fn) };
    try { await i.build(c); } catch (e) { console.error(`chunk in ${this.space.id} failed`, e); }
    this.busy--; if (this.space.disposed || i.dead) { i.offs.forEach((f) => f()); i.offs = []; freeObject(group, this.shared); return; }
    if (group.parent !== this.space.scene) this.space.scene.add(group); i.state = 2;
  }
  private drop(i: Item) { i.offs.forEach((f) => f()); i.offs = []; if (i.group) { i.group.removeFromParent(); freeObject(i.group, this.shared); } i.group = undefined; i.state = 0; }

  /** Endless-feeling ground from a height function: levels of detail, skirts, streaming and solidity included. */
  terrain(o: TerrainOpts): Material {
    const S = o.tile ?? 96, high = this.space.quality === 'high', base = o.cell ?? (high ? 2 : 3), view = (o.view ?? 900) * (high ? 1 : 0.8);
    const mat = this.share(o.material ?? grain(new MeshLambertMaterial({ vertexColors: true })));
    this.space.physics.addHeight((x, z) => (x < o.minX || x > o.maxX || z < o.minZ || z > o.maxZ || o.hole?.(x, z) ? null : o.height(x, z)));
    const live = new Map<string, { lod: number; mesh: Mesh }>(), col = new Color(); let last = new Vector3(1e9, 0, 0), queue: { k: string; x: number; z: number; lod: number; d: number }[] = [];
    const lodAt = (d: number) => (d < S * 1.3 ? 0 : d < S * 2.6 ? 1 : d < S * 5 ? 2 : 3);
    const make = (tx: number, tz: number, lod: number) => {
      const n = Math.max(4, Math.round(S / (base * (1 << lod)))), x0 = tx * S, z0 = tz * S, c = S / n, W = n + 3, hs = new Float32Array(W * W);
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) hs[j * W + i] = o.height(x0 + (i - 1) * c, z0 + (j - 1) * c);
      const V = (n + 1) * (n + 1) + (n + 1) * 4, P = new Float32Array(V * 3), N = new Float32Array(V * 3), C = new Float32Array(V * 3), I: number[] = []; let v = 0;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, v++) {
        const a = (j + 1) * W + i + 1, h = hs[a], nx = hs[a - 1] - hs[a + 1], nz = hs[a - W] - hs[a + W], l = Math.hypot(nx, 2 * c, nz), x = x0 + i * c, z = z0 + j * c;
        P.set([i * c, h, j * c], v * 3); N.set([nx / l, (2 * c) / l, nz / l], v * 3); o.color(x, z, h, 1 - (2 * c) / l, col); col.toArray(C, v * 3);
        if (i < n && j < n && !(o.hole?.(x + c / 2, z + c / 2))) { const p = v, q = v + 1, r = v + n + 1, s = r + 1; if (Math.abs(hs[a] - hs[a + W + 1]) < Math.abs(hs[a + 1] - hs[a + W])) I.push(p, r, s, p, s, q); else I.push(p, r, q, q, r, s); }
      }
      const drop = 3 * c, edge = (f: (k: number) => number, flip: boolean) => { const s0 = v; for (let k = 0; k <= n; k++, v++) { const e = f(k); P.set([P[e * 3], P[e * 3 + 1] - drop, P[e * 3 + 2]], v * 3); N.set(N.subarray(e * 3, e * 3 + 3), v * 3); C.set(C.subarray(e * 3, e * 3 + 3), v * 3); if (k < n) { const a = f(k), b = f(k + 1), d = s0 + k, g = d + 1; if (flip) I.push(a, d, b, b, d, g); else I.push(a, b, d, b, g, d); } } };
      if (!o.hole) { edge((k) => k, false); edge((k) => n * (n + 1) + k, true); edge((k) => k * (n + 1), true); edge((k) => k * (n + 1) + n, false); }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setIndex(V > 65535 ? new BufferAttribute(new Uint32Array(I), 1) : new BufferAttribute(new Uint16Array(I), 1)); g.computeBoundingSphere();
      const m = new Mesh(g, mat); m.position.set(x0, 0, z0); m.receiveShadow = true; m.castShadow = lod === 0; m.name = 'terrain'; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
    };
    const plan = (f: Vector3) => {
      queue = []; const want = new Set<string>(), r = Math.ceil(view / S), cx = Math.floor(f.x / S), cz = Math.floor(f.z / S);
      for (let z = cz - r; z <= cz + r; z++) for (let x = cx - r; x <= cx + r; x++) {
        if ((x + 1) * S <= o.minX || x * S >= o.maxX || (z + 1) * S <= o.minZ || z * S >= o.maxZ) continue; const d = Math.hypot((x + 0.5) * S - f.x, (z + 0.5) * S - f.z); if (d > view + S) continue;
        const k = x + ',' + z, lod = lodAt(d), cur = live.get(k); want.add(k); if (!cur || cur.lod !== lod) queue.push({ k, x, z, lod, d: cur ? d + S * 2 : d });
      }
      for (const [k, t] of live) if (!want.has(k)) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); live.delete(k); }
      queue.sort((a, b) => a.d - b.d);
    };
    const self = { left: 0, tick: (f: Vector3) => {
      if (Math.hypot(f.x - last.x, f.z - last.z) > S * 0.3) { last = f.clone(); plan(f); }
      const t0 = performance.now(); let n = 0; while (queue.length && (n < 1 || performance.now() - t0 < 3.5)) { const q = queue.shift()!; const old = live.get(q.k), mesh = make(q.x, q.z, q.lod); this.space.scene.add(mesh); live.set(q.k, { lod: q.lod, mesh }); if (old) { old.mesh.removeFromParent(); old.mesh.geometry.dispose(); } n++; }
      self.left = queue.length;
    } }; this.terr.push(self); return mat;
  }
  dispose() { for (const i of this.items) { i.dead = true; if (i.state === 2) this.drop(i); } this.items = []; this.terr = []; this.shared.clear(); }
}
