/** Sit anywhere, look through the telescope, carry a cup of tea, and a flower for every world you have stood in. */
import { Color, CylinderGeometry, LatheGeometry, Matrix4, Mesh, SphereGeometry, TorusGeometry, Vector2, Vector3, PlaneGeometry, type BufferGeometry } from 'three';
import { at, carZ, damp, hash, merge, paint, painted, trainToWorld } from '../core';
import type { Game } from '../core/types';
import type { Interactable } from '../core/space';
import { SEATS } from './layout';
type Guest = (m: Mesh, car: number) => Mesh;
export class Comforts {
  readonly list: Interactable[] = []; /** Seats someone else is in: the passengers' side adds and removes ids. */ readonly taken = new Set<string>();
  private seat: { p: Vector3; yaw: number; stand: Vector3 } | null = null; private wasAboard = false; private ease = 1; private from = new Vector3(); private zoom = false; private cup: Mesh; private tea = 0; private flowers: Mesh | null = null; private count = -1; private hold = 0;
  constructor(private g: Game, private guest: Guest, private cars: { matrixWorld: Matrix4; add(...o: Mesh[]): unknown }[]) {
    for (const s of SEATS) { const z = s.p[2] + carZ(s.car), at0 = new Vector3(s.p[0], s.p[1] + 0.35, z), f = new Vector3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)), stand = new Vector3(s.p[0], 0.03, z).addScaledVector(f, 0.62); if (Math.abs(f.z) > 0.8) stand.set(s.kind === 'sofa' ? 0.45 : 0, 0.03, z + (s.kind === 'sofa' ? -0.7 : 0)); this.list.push({ at: at0, radius: 1.35, label: 'Sit down', enabled: () => !this.seat && !this.zoom && !this.taken.has(s.id), use: () => { this.seat = { p: new Vector3(s.p[0], s.p[1] - 0.8, z), yaw: s.yaw, stand }; this.ease = 0; this.from.copy(this.local()); this.hold = 0.4; this.face(s.yaw); }, remove() {} }); }
    this.list.push({ at: new Vector3(-0.95, 1.25, carZ(0) - 8.35), radius: 1.3, label: () => (this.zoom ? 'Step back' : 'Look through the telescope'), use: () => { this.zoom = !this.zoom; this.hold = 0.4; }, remove() {} });
    const china = merge([paint(new LatheGeometry([[0.0, 0], [0.02, 0], [0.024, 0.006], [0.037, 0.04], [0.041, 0.065], [0.038, 0.064], [0.033, 0.04], [0.0, 0.035]].map(([r, h]) => new Vector2(r, h)), 20), '#f4efe2'), paint(at(new TorusGeometry(0.0405, 0.0018, 5, 24), 0, 0.064, 0, 0, 1, Math.PI / 2), '#b98f45'), paint(at(new TorusGeometry(0.016, 0.004, 6, 12), 0.05, 0.036, 0), '#f4efe2'), paint(at(new CylinderGeometry(0.036, 0.036, 0.002, 18), 0, 0.054, 0), '#6b3514')]); this.cup = this.guest(new Mesh(china, painted()), 1); this.cup.visible = false; this.cup.frustumCulled = false; this.cup.matrixAutoUpdate = this.cup.matrixWorldAutoUpdate = false; const light = this.cup.onBeforeRender, m = new Matrix4(), self = this; this.cup.onBeforeRender = function (...a) { const cam = a[2], sip = Math.max(0, Math.sin(self.g.time * 0.35) - 0.86) * 6; self.cup.matrixWorld.copy(cam.matrixWorld).multiply(m.makeRotationX(0.12 + sip * 0.45).setPosition(0.13 - sip * 0.09, -0.155 + sip * 0.09 + Math.sin(self.g.time * 1.4) * 0.0015, -0.3)); light.apply(this, a); }; cars[1].add(this.cup);
  }
  pour() { this.tea = 75; }
  private local() { const p = this.g.player.position; if (this.g.player.aboard) return p.clone(); return p.clone().applyMatrix4(new Matrix4().copy(this.cars[1].matrixWorld).invert()).add(new Vector3(0, 0, carZ(1))); }
  private put(l: Vector3) { const p = this.g.player; if (p.aboard) p.position.copy(l); else trainToWorld(this.g.train.cars, l, null, p.position); p.velocity.set(0, 0, 0); }
  private face(yaw: number) { const p = this.g.player, f = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); if (!p.aboard) f.transformDirection(this.cars[1].matrixWorld); p.yaw = Math.atan2(-f.x, -f.z); p.pitch = 0; }
  get seated() { return !!this.seat; }
  update(dt: number) {
    const p = this.g.player, i = this.g.input; this.hold -= dt; const move = Math.hypot(i.move.x, i.move.y) > 0.5 || i.pressed.jump || i.pressed.use;
    if (this.seat) { const s = this.seat; if (this.ease < 1) this.ease = Math.min(1, this.ease + dt * 2.2); const e = this.ease * this.ease * (3 - 2 * this.ease); p.frozen = true; this.put(this.from.clone().lerp(s.p, e)); if (move && this.hold < 0) { this.put(s.stand); p.safe.copy(p.position); p.frozen = false; this.seat = null; } }
    if (this.zoom) { p.frozen = true; p.tuning.fov = 13; if ((Math.hypot(i.move.x, i.move.y) > 0.5 || i.pressed.jump) && this.hold < 0) this.zoom = false; if (!this.zoom) { p.frozen = false; p.tuning.fov = 70; } } this.zooming = damp(this.zooming, this.zoom ? 1 : 0, 6, dt); if (this.wasZoom && !this.zoom) { p.frozen = !!this.seat; p.tuning.fov = 70; } this.wasZoom = this.zoom;
    this.wasAboard = p.aboard; void this.wasAboard; this.tea -= dt; this.cup.visible = this.tea > 0 && this.g.inTrain && !this.zoom;
    const seen = Object.keys(this.g.save.data.visited); if (seen.length !== this.count) { this.count = seen.length; this.plant(seen); }
  }
  zooming = 0; private wasZoom = false;
  /** One flower for each world, in that world's colours, on the low shelf in the Garden. */
  private plant(ids: string[]) {
    if (this.flowers) { this.flowers.removeFromParent(); this.flowers.geometry.dispose(); } const parts: BufferGeometry[] = [], metas = this.g.worlds.filter((w) => ids.includes(w.id)); if (!metas.length) { this.flowers = null; return; } const n = Math.max(6, metas.length);
    metas.forEach((w, k) => { const h = hash(w.id), z = -8.45 + (k * 1.75) / n * 1.0, x = 1.24 + (k % 2 ? 0.05 : -0.04), tall = 0.2 + (h % 7) * 0.012, petals = 5 + (h % 4), c = new Color(w.colors[1]), c2 = new Color(w.colors[2]); parts.push(paint(at(new CylinderGeometry(0.036, 0.026, 0.06, 10), x, 0.345, z), k % 2 ? '#a85a38' : '#d8c9a8'), paint(at(new CylinderGeometry(0.003, 0.004, tall, 5), x, 0.36 + tall / 2, z), '#5a7a45')); for (let i = 0; i < petals; i++) { const a = (i / petals) * Math.PI * 2, q = new PlaneGeometry(0.03 + (h % 3) * 0.006, 0.05, 2, 2); q.translate(0, 0.03, 0); q.rotateX(-0.9); q.rotateY(a); parts.push(paint(at(q, x, 0.36 + tall, z), i % 2 ? c : c.clone().lerp(c2, 0.35))); } parts.push(paint(at(new SphereGeometry(0.011, 8, 6), x, 0.366 + tall, z), c2)); });
    this.flowers = this.guest(new Mesh(merge(parts), painted()), 4); this.flowers.name = 'world-flowers'; this.cars[4].add(this.flowers); this.names = metas.map((m) => m.name);
  }
  names: string[] = [];
}
