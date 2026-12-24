/** The six lamps and their solid light. */
import { AddEquation, BoxGeometry, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, Group, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PointLight, ShaderMaterial, Vector3, type Material } from 'three';
import { damp, smooth, type WorldContext, type EnvPreset, type Collider } from '../../src/core';
import { Builder } from './build';
import type { U } from './look';
import { LAMPS, PIVOTS, TARGETS } from './lamps';
import { LAMP_COLORS } from './skies';
import { C } from './station';

export const REACH = [230, 260, 340, 420, 380, 260];
interface Lamp { lit: boolean; age: number; head: Group; beam: Group; col: Collider; target: number; from: Vector3; to: Vector3; end: Vector3; swing: number; lens: Color; wake: number; aprons: { mesh: Mesh; col: Collider }[] }
export class Lights {
  lamps: Lamp[] = []; private watchers = new Set<(i: number) => void>(); private point: PointLight; moving = -1;
  onSwing?: (i: number) => void;
  constructor(private ctx: WorldContext, private u: U, mat: Material) {
    const b = new Builder(), s = new Builder(), hi = ctx.quality === 'high';
    PIVOTS.forEach(([x, y, z], i) => { const p = LAMPS[i].at, ang = Math.atan2(p[0] - x, p[2] - z); b.k(0).col(C.stone).lathe([[1.5, y - 0.02], [1.5, y + 0.05], [1.34, y + 0.1], [0, y + 0.1]], x, 0, z, 28); b.col(C.brass).lathe([[1.42, y + 0.05], [1.42, y + 0.13], [1.3, y + 0.13]], x, 0, z, 28);
      // the lever stands on the waiting passenger's side
      const lx = x + Math.sin(ang) * 1.75, lz = z + Math.cos(ang) * 1.75; b.col(C.iron).box(lx, y, lz, 0.5, 0.55, 0.5, 0.08, 0.8); b.col(C.brass).bar([lx, y + 0.4, lz], [lx + 0.12, y + 1.35, lz + 0.05], 0.06, 0.06, [0, 0, 1]); b.col('#e8e2ee').box(lx + 0.12, y + 1.3, lz + 0.05, 0.12, 0.26, 0.12, 0.03); s.box(lx, y, lz, 0.4, 1.2, 0.4); });
    const base = new Mesh(b.geo(), mat); base.name = 'lamp bases'; ctx.add(base); ctx.physics.addGeometry(s.geo(), new Matrix4());
    // one lamp head, facing -Z: a drum of stepped glass in an iron yoke, held above the light it throws
    b.k(0).col(C.iron); for (const k of [-1, 1]) { b.pipe([[k * 1.28, 0.1, 0.5], [k * 1.5, 0.9, 0.55], [k * 1.42, 2.3, 0.3], [k * 1.1, 2.75, 0.2]], 0.1, 8); b.col(C.brass).push(new Matrix4().makeRotationZ(Math.PI / 2).setPosition(k * 1.42, 2.4, 0.3)); b.lathe([[0.3, -0.12], [0.34, 0], [0.3, 0.12], [0, 0.18]], 0, 0, 0, 12); b.pop(); b.col(C.iron); }
    b.push(new Matrix4().makeRotationX(-Math.PI / 2 - 0.16).setPosition(0, 2.5, 0.3)); b.col(C.iron).lathe([[0, -1.5], [0.5, -1.45], [0.62, -1.1], [1.02, -0.75], [1.2, -0.5], [1.2, 0.55]], 0, 0, 0, 24); b.col(C.brass).lathe([[1.2, 0.5], [1.34, 0.52], [1.34, 0.76], [1.2, 0.8], [1.12, 0.72]], 0, 0, 0, 24); b.col(C.iron).lathe([[0.3, -1.5], [0.24, -1.9], [0.36, -2.1], [0, -2.2]], 0, 0, 0, 10); b.pop();
    const head = ctx.track(b.geo()); b.k(0); b.push(new Matrix4().makeRotationX(-Math.PI / 2 - 0.16).setPosition(0, 2.5, 0.3)); for (let k = 0; k < 6; k++) { const a = k * 0.19, h = 0.95 - k * 0.07; b.col('#ffffff', 0.7 + (k % 2) * 0.3).lathe([[1.14 - a, h - 0.2], [1.06 - a, h], [0.95 - a, h - 0.03]].reverse() as [number, number][], 0, 0, 0, 24); } b.pop(); const lens = ctx.track(b.geo());
    // the beam: a floor of light, and the glow it hangs in
    const g = ctx.track(new BufferGeometry()), P: number[] = [], Q: number[] = [], I: number[] = [], strip = (v: number[][], t: number) => { const o = P.length / 3; v.forEach((q) => P.push(...q)); for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) Q.push(a, c, t); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    strip([[-1.5, 0, 0], [1.5, 0, 0], [1.5, 0, -1], [-1.5, 0, -1]], 0); strip([[-3.2, -0.12, 0], [3.2, -0.12, 0], [3.2, -0.12, -1], [-3.2, -0.12, -1]], 1); strip([[0, -2.4, 0], [0, 1.5, 0], [0, 1.5, -1], [0, -2.4, -1]], 2); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('q', new BufferAttribute(new Float32Array(Q), 3)); g.setIndex(I);
    const box = ctx.track(new BoxGeometry(3, 0.3, 1).translate(0, -0.15, -0.5)); void hi;
    this.point = new PointLight('#ffffff', 0, 60, 1.5); this.point.position.set(0, -100, 0); ctx.add(this.point);
    PIVOTS.forEach((p, i) => {
      const G0 = new Group(), m = new Mesh(head, mat), c = new Color(LAMP_COLORS[i]).multiplyScalar(0.05), lm = new ShaderMaterial({ uniforms: { uC: { value: c } }, vertexShader: 'attribute vec3 color; varying float vS; void main(){ vS = color.r; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform vec3 uC; varying float vS; void main(){ gl_FragColor = vec4(uC * vS, 1.); }', side: DoubleSide }), l = new Mesh(lens, lm); G0.add(m, l); G0.position.set(p[0], p[1] + 0.1, p[2]); ctx.add(G0);
      const beam = new Group(), bm = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { uC: { value: new Color(LAMP_COLORS[i]) }, uL: { value: 1 }, uA: { value: 0 }, uT: u.uT },
        vertexShader: 'attribute vec3 q; varying vec3 vQ; varying vec3 vR; void main(){ vQ = q; vec4 w = modelMatrix * vec4(position,1.); vR = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform vec3 uC; uniform float uL, uA, uT; varying vec3 vQ, vR; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1))) * 43758.5); } void main(){ float d = vQ.y * uL, e = abs(vQ.x - .5) * 2., ends = smoothstep(0., 1.2, d) * smoothstep(0., 1.5, uL - d); vec3 c; float a = 0.; float far = length(vR);
          if (vQ.z < .5) { float rung = smoothstep(.12, .0, abs(fract(d * .5 - uT * .35) - .5) * 1.4) * smoothstep(120., 20., far), edge = smoothstep(.86, .96, e); vec2 g = floor(vec2(vQ.x * 9., d * 3. - uT * (1. + h(vec2(floor(vQ.x*9.), 1.)) * 3.))); float sp = step(.93, h(g)) * smoothstep(90., 10., far); c = uC * (.46 + .5 * edge + .16 * rung + .8 * sp * (1. - e)); a = .62 + .3 * edge; }
          else if (vQ.z < 1.5) { c = uC * .24 * pow(1. - e, 1.6); } else { float y = vQ.x; c = uC * .34 * smoothstep(0., .6, y) * smoothstep(1., .6, y) * (.8 + .2 * sin(d * .3 - uT)); }
          gl_FragColor = vec4(c * uA * ends, a * uA * ends); }` });
      const mm = new Mesh(g, bm); mm.frustumCulled = false; mm.renderOrder = 5; mm.userData.noCollide = true; const solid = new Mesh(box); solid.visible = false; beam.add(mm, solid); beam.visible = false; ctx.add(beam);
      const col = ctx.physics.add(solid, { moving: true, tag: 'glass' }).colliders[0]; col.enabled = false;
      const to = new Vector3(...TARGETS[i][0].to), L: Lamp = { lit: false, age: 99, head: G0, beam, col, target: 0, from: to.clone(), to: to.clone(), end: new Vector3(...p), swing: 1, lens: c, wake: 0, aprons: TARGETS[i].map((t) => { // spilt light at the foot of the beam: a slope to step up from either side
        const dx = t.to[0] - p[0], dz = t.to[2] - p[2], h = Math.hypot(dx, dz), sl = (t.to[1] - p[1]) / h, fx = dx / h, fz = dz / h, rx = -fz, rz = fx, up = Math.max(0.0, sl), len = up > 0.01 ? Math.min(10, 1.35 / up) : 3, V = (f: number, r: number, y: number) => [p[0] + fx * f + rx * r, p[1] + y, p[2] + fz * f + rz * r], pos: number[] = []; const tri = (...v: number[][]) => v.forEach((q) => pos.push(...q)), y0 = 1.4 * up, y1 = (1.4 + len) * up;
        tri(V(0.9, -1.5, 0.12), V(0.9, 1.5, 0.12), V(1.5, 1.5, y0)); tri(V(0.9, -1.5, 0.12), V(1.5, 1.5, y0), V(1.5, -1.5, y0)); for (const k of [-1, 1]) { tri(V(0.7, k * 3.6, 0.03), V(1.4, k * 1.45, y0), V(1.4 + len, k * 1.45, y1)); tri(V(0.7, k * 3.6, 0.03), V(1.4 + len, k * 1.45, y1), V(1.4 + len, k * 4.1, 0.03)); }
        const ag = ctx.track(new BufferGeometry()); ag.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); ag.computeVertexNormals(); const mesh = new Mesh(ag, new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { uC: { value: new Color(LAMP_COLORS[i]) }, uP: { value: new Vector3(...p) } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uC, uP; varying vec3 vP; void main(){ float d = length(vP.xz - uP.xz); float k = .34 * smoothstep(11., 1., d); gl_FragColor = vec4(uC * k, k * .3); }' })); mesh.visible = false; mesh.renderOrder = 4; ctx.add(mesh); const col = ctx.physics.addGeometry(ag, new Matrix4(), { tag: 'glass' }); col.enabled = false; return { mesh, col }; }) }; this.lamps.push(L); this.aim(L, i, to, 1);
      const a = LAMPS[i].at, ang = Math.atan2(a[0] - p[0], a[2] - p[2]); ctx.interact({ at: [p[0] + Math.sin(ang) * 1.75, p[1] + 1.35, p[2] + Math.cos(ang) * 1.75], radius: 3.4, label: () => (L.lit ? `Swing the light to ${TARGETS[i][(L.target + 1) % TARGETS[i].length].name}` : 'Light the lamp'), enabled: () => L.swing >= 1, use: () => { if (!L.lit) this.light(i); else this.swing(i, (L.target + 1) % TARGETS[i].length); } });
    });
  }
  get count() { return this.lamps.filter((l) => l.lit).length; }
  onLit(fn: (i: number) => void) { this.watchers.add(fn); return () => this.watchers.delete(fn); }
  light(i: number, sky?: Partial<EnvPreset>, instant = false) {
    const L = this.lamps[i]; if (sky) this.sky(i, sky); if (L.lit) { if (instant) L.age = 99; return; } L.lit = true; L.age = instant ? 99 : 0; L.swing = 1; L.target = 0; L.to.set(...TARGETS[i][0].to); L.from.copy(L.to); L.beam.visible = true; this.ctx.save.set('lit', this.lamps.map((l) => l.lit)); this.watchers.forEach((f) => f(i)); if (instant) this.tick(0.001);
  }
  sky(i: number, s: Partial<EnvPreset>) { if (s.zenith !== undefined) this.u.uZen.value[i].set(s.zenith); if (s.horizon !== undefined) this.u.uHor.value[i].set(s.horizon); }
  swing(i: number, t: number, instant = false) { const L = this.lamps[i]; if (!L.lit) return; L.from.copy(L.end); L.to.set(...TARGETS[i][t].to); L.target = t; L.swing = instant ? 1 : 0; this.ctx.save.set('aim', this.lamps.map((l) => l.target)); if (instant) { this.tick(0.001); } else this.onSwing?.(i); }
  private a = new Vector3(); private d = new Vector3(); private e = new Vector3(); private f = new Vector3(); private m4 = new Matrix4(); private s = new Vector3();
  private aim(L: Lamp, i: number, end: Vector3, grow: number) {
    const p = PIVOTS[i]; this.a.set(...p); this.d.subVectors(end, this.a); const len = this.d.length(), start = 1.4; this.d.divideScalar(len); this.a.addScaledVector(this.d, start); const l = Math.max(0.5, (len - start) * grow);
    this.e.copy(this.d).negate(); this.s.set(0, 1, 0).cross(this.e).normalize(); this.f.crossVectors(this.e, this.s); this.m4.makeBasis(this.s, this.f, this.e); L.beam.quaternion.setFromRotationMatrix(this.m4); L.beam.position.copy(this.a); L.beam.scale.set(1, 1, l); L.beam.updateMatrixWorld(); L.head.rotation.y = Math.atan2(-this.d.x, -this.d.z); L.end.copy(end);
    const bu = this.u.uLampB.value[i]; this.a.addScaledVector(this.d, l); bu.set(this.a.x, this.a.y, this.a.z, 0); ((L.beam.children[0] as Mesh).material as ShaderMaterial).uniforms.uL.value = l;
  }
  private tmp = new Vector3(); dawn = 0;
  tick(dt: number) {
    let any = 0, best = 1e9, bi = -1; const f = this.ctx.focus;
    this.lamps.forEach((L, i) => {
      if (!L.lit) return; any = 1; L.age += dt; const p = PIVOTS[i], g = smooth(0.8, 4.2, L.age), on = smooth(0, 0.7, L.age);
      if (L.swing < 1) { L.swing = Math.min(1, L.swing + dt / 4.2); const t = smooth(0, 1, L.swing), a0 = Math.atan2(L.from.x - p[0], L.from.z - p[2]), a1 = Math.atan2(L.to.x - p[0], L.to.z - p[2]); let da = a1 - a0; da -= Math.round(da / 6.28318) * 6.28318; const h0 = Math.hypot(L.from.x - p[0], L.from.z - p[2]), h1 = Math.hypot(L.to.x - p[0], L.to.z - p[2]), a = a0 + da * t, sl = (L.from.y - p[1]) / h0 + ((L.to.y - p[1]) / h1 - (L.from.y - p[1]) / h0) * t, hh = (h0 + (h1 - h0) * t) * (1 - 0.7 * Math.sin(Math.PI * t)); if (L.swing >= 1) this.tmp.copy(L.to); else this.tmp.set(p[0] + Math.sin(a) * hh, p[1] + sl * hh, p[2] + Math.cos(a) * hh); const keep = L.from.clone(); this.aim(L, i, this.tmp, 1); L.from.copy(keep); if (L.swing >= 1) L.from.copy(L.to); }
      else this.aim(L, i, L.to, g);
      L.col.enabled = L.age > 3.6; L.aprons.forEach((a, k) => { a.mesh.visible = a.col.enabled = k === L.target && L.swing >= 1 && L.age > 3.6; }); const fade = 1 - 0.45 * this.dawn; ((L.beam.children[0] as Mesh).material as ShaderMaterial).uniforms.uA.value = on * fade; L.lens.set(LAMP_COLORS[i]).multiplyScalar(0.05 + on * 2.6);
      this.u.uLampA.value[i].w = on * 1.15 * (1 - 0.6 * this.dawn); this.u.uPour.value[i] = smooth(1, 10, L.age); const w = this.u.uWake.value[i]; w.w = 1; L.wake = this.dawn > 0 ? this.dawn > 0.97 ? 9000 : Math.max(L.wake, REACH[i]) + dt * 60 : Math.min(REACH[i], Math.max(0, L.age - 1.2) * 42); w.z = L.wake;
      const d = this.tmp.set(...p).distanceTo(f); if (d < best) { best = d; bi = i; } });
    this.u.uAny.value = any; if (bi >= 0) { const p = PIVOTS[bi]; this.point.position.set(p[0], p[1] + 2.6, p[2]); this.point.color.set(LAMP_COLORS[bi]); this.point.intensity = damp(this.point.intensity, best < 70 ? 26 * (1 - this.dawn * 0.7) : 0, 3, dt); }
  }
}
