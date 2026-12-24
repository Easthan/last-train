/** Sit anywhere, look through the telescope, carry a cup of tea, and a flower for every world you have stood in. */
import { Color, CylinderGeometry, LatheGeometry, Matrix4, Mesh, SphereGeometry, TorusGeometry, Vector2, Vector3, PlaneGeometry, type BufferGeometry } from 'three';
import { at, carZ, hash, merge, paint, painted, trainToWorld } from '../core';
import type { Game } from '../core/types';
import type { Interactable } from '../core/space';
import { SEATS } from './layout';
type Guest = (m: Mesh, car: number) => Mesh;
export class Comforts {
  readonly list: Interactable[] = []; /** Seats someone else is in: the passengers' side adds and removes ids. */ readonly taken = new Set<string>();
  private seat: { p: Vector3; yaw: number; stand: Vector3 } | null = null; private wasAboard = false; private ease = 1; private from = new Vector3(); private zoom = false; private cup: Mesh; private tea = 0; private flowers: Mesh | null = null; private count = -1; private hold = 0;
  constructor(private g: Game, private guest: Guest, private cars: { matrixWorld: Matrix4; add(...o: Mesh[]): unknown }[]) {
    for (const s of SEATS) { const z = s.p[2] + carZ(s.car), at0 = new Vector3(s.p[0], s.p[1] + 0.35, z), f = new Vector3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)), stand = new Vector3(s.p[0], 0.03, z).addScaledVector(f, 0.62); if (Math.abs(f.z) > 0.8) stand.set(s.kind === 'sofa' ? 0.45 : 0, 0.03, z + (s.kind === 'sofa' ? -0.7 : 0)); this.list.push({ at: at0, radius: 1.35, label: 'Sit down', enabled: () => !this.seat && !this.zoom && !this.taken.has(s.id), use: () => { this.seat = { p: new Vector3(s.p[0], s.p[1] - 0.8, z), yaw: s.yaw, stand }; this.ease = 0; this.from.copy(this.local()); this.hold = 0.4; this.face(s.yaw); }, remove() {} }); }
    this.list.push({ at: new Vector3(-0.95, 1.25, carZ(0) - 8.35), radius: 1.3, label: () => (this.zoom ? 'Step back' : 'Look through the telescope'), use: () => { this.look(!this.zoom); }, remove() {} });
    const china = merge([paint(new LatheGeometry([[0.0, 0], [0.02, 0], [0.024, 0.006], [0.037, 0.04], [0.041, 0.065], [0.038, 0.064], [0.033, 0.04], [0.0, 0.035]].map(([r, h]) => new Vector2(r, h)), 20), '#f4efe2'), paint(at(new TorusGeometry(0.0405, 0.0018, 5, 24), 0, 0.064, 0, 0, 1, Math.PI / 2), '#b98f45'), paint(at(new TorusGeometry(0.016, 0.004, 6, 12), 0.05, 0.036, 0), '#f4efe2'), paint(at(new CylinderGeometry(0.036, 0.036, 0.002, 18), 0, 0.054, 0), '#6b3514')]); this.cup = this.guest(new Mesh(china, painted()), 1); this.cup.visible = false; this.cup.frustumCulled = false; this.cup.matrixAutoUpdate = this.cup.matrixWorldAutoUpdate = false; const light = this.cup.onBeforeRender, m = new Matrix4(), self = this; this.cup.onBeforeRender = function (...a) { const cam = a[2], sip = Math.max(0, Math.sin(self.g.time * 0.35) - 0.86) * 6; self.cup.matrixWorld.copy(cam.matrixWorld).multiply(m.makeRotationX(0.12 + sip * 0.45).setPosition(0.13 - sip * 0.09, -0.155 + sip * 0.09 + Math.sin(self.g.time * 1.4) * 0.0015, -0.3)); light.apply(this, a); }; cars[1].add(this.cup);
  }
  pour() { this.tea = 75; }
  private local() { const p = this.g.player.position; if (this.g.player.aboard) return p.clone(); return p.clone().applyMatrix4(new Matrix4().copy(this.cars[1].matrixWorld).invert()).add(new Vector3(0, 0, carZ(1))); }
  private put(l: Vector3) { const p = this.g.player; if (p.aboard) p.position.copy(l); else trainToWorld(this.g.train.cars, l, null, p.position); p.velocity.set(0, 0, 0); }
  private face(yaw: number) { const p = this.g.player, f = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)); if (!p.aboard) f.transformDirection(this.cars[1].matrixWorld); p.yaw = Math.atan2(-f.x, -f.z); p.pitch = 0; }
  set show(v: boolean) { if (this.flowers) this.flowers.visible = v; }
  get seated() { return !!this.seat; }
  update(dt: number) {
    const p = this.g.player, i = this.g.input; this.hold -= dt; const move = Math.hypot(i.move.x, i.move.y) > 0.5 || i.pressed.jump || i.pressed.use;
    if (this.seat) { const s = this.seat; if (this.ease < 1) this.ease = Math.min(1, this.ease + dt * 2.2); const e = this.ease * this.ease * (3 - 2 * this.ease); p.frozen = true; this.put(this.from.clone().lerp(s.p, e)); if (move && this.hold < 0) { this.put(s.stand); p.safe.copy(p.position); p.frozen = false; this.seat = null; } }
    if (this.zoom) { p.frozen = true; p.tuning.fov = 13; this.put(this.eye); if ((Math.hypot(i.move.x, i.move.y) > 0.5 || i.pressed.jump || i.pressed.use) && this.hold < 0) this.look(false); if (!this.g.inTrain) this.look(false); }
    this.wasAboard = p.aboard; void this.wasAboard; this.tea -= dt; this.cup.visible = this.tea > 0 && this.g.inTrain && !this.zoom;
    const seen = Object.keys(this.g.save.data.visited); if (seen.length !== this.count) { this.count = seen.length; this.plant(seen); }
  }
  private eye = new Vector3(-0.75, 0.03, carZ(0) - 9.72); private rim: HTMLElement | null = null;
  /** To the eyepiece and away from it: a round view with a dark edge, turned with the usual look controls. */
  private look(on: boolean) {
    if (on === this.zoom) return; const p = this.g.player; this.zoom = on; this.hold = 0.4; p.frozen = on;
    if (on) { this.from.copy(this.local()); this.fov = p.tuning.fov; this.put(this.eye); this.face(0); p.pitch = 0.02; this.rim ??= Object.assign(document.createElement('div'), { ariaHidden: 'true' }); this.rim.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(circle at 50% 50%,transparent min(43vw,43vh),rgba(20,12,4,.55) min(44vw,44vh),#070503 min(46vw,46vh))'; document.body.append(this.rim); }
    else { p.tuning.fov = this.fov; this.put(this.from); p.safe.copy(p.position); this.rim?.remove(); }
  }
  private fov = 70;
  /** One flower for each world, in that world's colours, on the low shelf in the Garden. */
  private plant(ids: string[]) {
    if (this.flowers) { this.flowers.removeFromParent(); this.flowers.geometry.dispose(); } const parts: BufferGeometry[] = [], all = [...this.g.worlds].filter((w) => !w.id.startsWith('_') || ids.includes(w.id)), metas = all.filter((w) => ids.includes(w.id)); if (!all.length) { this.flowers = null; return; }
    // Three steps of pots. Every world on the line has its own; it blooms once you have stood there.
    const per = Math.max(7, Math.ceil(all.length / 3)), step = 1.96 / per, big = Math.min(1, step / 0.2);
    all.forEach((w, k) => {
      const h = hash(w.id), row = k % 3, z = -9.2 + (Math.floor(k / 3) + 0.5) * step, x = [-0.98, -1.15, -1.3][row], y = [0.433, 0.673, 0.913][row], s = 0.75 + 0.35 * big;
      parts.push(paint(at(new CylinderGeometry(0.05 * s, 0.035 * s, 0.085, 12), x, y + 0.042, z), ['#a85a38', '#d8c9a8', '#5f7f8a'][h % 3]), paint(at(new CylinderGeometry(0.044 * s, 0.044 * s, 0.004, 12), x, y + 0.084, z), '#3a2619'));
      if (!ids.includes(w.id)) { parts.push(paint(at(new CylinderGeometry(0.002, 0.004, 0.04, 5), x, y + 0.1, z), '#7f9a55')); return; }
      const tall = 0.17 + (h % 7) * 0.012, petals = 5 + (h % 4), c = new Color(w.colors[1]), c2 = new Color(w.colors[2]), layers = 1 + (h % 2);
      parts.push(paint(at(new CylinderGeometry(0.003, 0.0045, tall, 5), x, y + 0.08 + tall / 2, z), '#5a7a45'));
      for (let i = 0; i < 4; i++) { const q = new PlaneGeometry(0.028, 0.11, 1, 3); q.translate(0, 0.055, 0); q.rotateX(0.75); q.rotateY((i / 4) * Math.PI * 2 + h); parts.push(paint(at(q, x, y + 0.085, z), '#5f8a48')); }
      for (let l = 0; l < layers; l++) for (let i = 0; i < petals; i++) { const q = new SphereGeometry(0.03, 7, 4); q.scale(0.62 + (h % 3) * 0.12, 0.16, 1); q.translate(0, 0, 0.034 - l * 0.012); q.rotateX(-0.25 - l * 0.55); q.rotateY(((i + l * 0.5) / petals) * Math.PI * 2); parts.push(paint(at(q, x, y + 0.085 + tall + l * 0.008, z), i % 2 ? c : c.clone().lerp(c2, 0.35))); }
      parts.push(paint(at(new SphereGeometry(0.014, 8, 6), x, y + 0.095 + tall, z), c2));
    });
    this.flowers = this.guest(new Mesh(merge(parts), painted()), 4); this.flowers.name = 'world-flowers'; this.cars[4].add(this.flowers); this.names = metas.map((m) => m.name);
  }
  names: string[] = [];
}
