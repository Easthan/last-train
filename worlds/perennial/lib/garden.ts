/** The garden's memory: where the daylight is, what it has woken, planting, vines that grow into bridges, and the Elders. */
import { BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Material } from 'three';
import { damp, rng, smooth, type Chunk, type TourStop, type V3, type WorldContext } from '../../../src/core';
import type { Collider } from '../../../src/core';
import { bake, blade, curve, FLORA, NIGHT_KINDS, PAL, put, tint, tube, turned, type FloraKind } from './geo';
import { HUB } from './layout';
import { KEEPS, makeMaterials, makePlanet, makeShaft, makeUniforms, PG, type Mats, type U } from './shade';

export interface Place { p: V3 | Vector3; ry?: number; s?: number | V3; /** Surface normal: the plant stands along it. */ n?: Vector3; q?: Quaternion }
export interface Region { tour?: TourStop[]; update?(dt: number, t: number): void; onArrive?(): void; onDepart?(): void }
export interface Elder { id: string; at: Vector3; awake: boolean; wake(quiet?: boolean): void }
const UP = new Vector3(0, 1, 0), tmp = new Vector3();

export class Garden {
  readonly u: U = makeUniforms(); readonly m: Mats; readonly elders = new Map<string, Elder>(); readonly bridges = new Map<string, Bridge>();
  /** Daylight is with the player (true) or sent away. */
  day = true; /** 0 night .. 1 day, eased. */ dayK = 1;
  /** Has the hand mirror been taken? Before that the light rests on the platform. */
  held = false; readonly rest = new Vector3(-14, 2, 40);
  readonly pool = new Vector3(0, 0, 40); radius = 38;
  /** Listeners: music, creatures. */
  onElder: ((id: string, n: number) => void)[] = []; onLight: ((day: boolean) => void)[] = []; onGrow: ((b: Bridge) => void)[] = [];
  private flora = new Map<FloraKind, BufferGeometry>(); private keeps: { v: Vector3; goal: number; fixed: boolean }[] = []; private dropT = 0; private hub = new Vector3(...HUB);
  constructor(readonly ctx: WorldContext) {
    this.m = makeMaterials(this.u); for (const x of Object.values(this.m)) ctx.stream.share(x); this.u.pgHub.value.copy(this.hub);
    ctx.add(makePlanet(this.u)); ctx.add(makeShaft(this.u, ctx.quality === 'high' ? 900 : 350));
  }
  get high() { return this.ctx.quality === 'high'; }
  /** Shared plant geometry. */
  plantGeo(k: FloraKind) { let g = this.flora.get(k); if (!g) { g = this.ctx.stream.share(FLORA[k]()); this.flora.set(k, g); } return g; }
  /** Plant many of one kind into a group (a chunk's group, or any Object3D). Counts are not thinned: multiply by ctx.density yourself. Not solid. */
  plant(into: { add(o: Mesh): unknown }, kind: FloraKind, places: Place[], shadow = false): InstancedMesh | null {
    if (!places.length) return null; const dark = NIGHT_KINDS.includes(kind), im = new InstancedMesh(this.plantGeo(kind), dark ? this.m.night : this.m.plant, places.length), M = new Matrix4(), Q = new Quaternion(), Y = new Quaternion(), S = new Vector3();
    places.forEach((o, i) => { const p = Array.isArray(o.p) ? tmp.set(...o.p) : o.p; Y.setFromAxisAngle(UP, o.ry ?? (i * 2.399) % 6.283); if (o.q) Q.copy(o.q); else if (o.n) Q.setFromUnitVectors(UP, o.n).multiply(Y); else Q.copy(Y); const s = o.s ?? 1; im.setMatrixAt(i, M.compose(p, Q, typeof s === 'number' ? S.setScalar(s) : S.set(...s))); });
    im.customDepthMaterial = dark ? this.m.nightDepth : this.m.plantDepth; im.castShadow = shadow; im.receiveShadow = true; im.userData.noCollide = true; im.computeBoundingSphere(); im.boundingSphere!.radius += 3; into.add(im); return im;
  }
  /** Scatter over solid ground already in physics: drops rays from y0 and plants where they land. */
  scatter(c: Chunk, kind: FloraKind, n: number, seed: string, area: { x0: number; x1: number; z0: number; z1: number; y0: number; deep: number }, o: { min?: number; max?: number; steep?: number; ok?(p: Vector3): boolean; shadow?: boolean } = {}) {
    const r = rng(seed), out: Place[] = [], down = new Vector3(0, -1, 0); n = Math.round(n * this.ctx.density); for (let i = 0; i < n; i++) { const p = new Vector3(r.range(area.x0, area.x1), area.y0, r.range(area.z0, area.z1)), h = this.ctx.physics.raycast(p, down, area.deep); if (!h || h.normal.y < (o.steep ?? 0.6)) continue; p.y -= h.distance; if (o.ok && !o.ok(p)) continue; out.push({ p, ry: r() * 6.28, s: r.range(o.min ?? 0.7, o.max ?? 1.3), n: h.normal.clone().lerp(UP, 0.5).normalize() }); } return this.plant(c.group, kind, out, o.shadow);
  }
  /** Is it daylight at p right now? */
  lit(p: Vector3) { return this.day && p.distanceTo(this.pool) < this.u.pgPool.value.w * 0.85; }
  /** Keep a place awake for good: grows out from its middle. */
  keep(at: Vector3, radius: number, fixed = true) {
    let k = this.keeps.find((q) => !q.fixed && q.v.distanceTo(at) < 4); if (!k) { if (this.keeps.length >= KEEPS) { let far = -1, d = -1; this.keeps.forEach((q, i) => { const e = q.fixed ? -1 : q.v.distanceTo(this.ctx.focus); if (e > d) { d = e; far = i; } }); if (far < 0) return; k = this.keeps[far]; } else { k = { v: at.clone(), goal: 0, fixed }; this.keeps.push(k); } }
    const i = this.keeps.indexOf(k); k.v.copy(at); k.goal = radius; k.fixed = fixed; this.u.pgKeep.value[i].set(at.x, at.y, at.z, fixed ? 0.5 : radius * 0.85);
  }
  setDay(on: boolean) { if (this.day === on) return; this.day = on; this.onLight.forEach((f) => f(on)); }
  /** A vine across open space. 'day' ones grow when daylight stays on either end; 'night' ones exist only while the light is away. */
  bridge(o: BridgeOpts) { const b = new Bridge(this, o); this.bridges.set(o.id, b); return b; }
  /** The oldest plant of a region: use it once and the region stays awake. `build` draws it (root at 0,0,0); it is given 0..1 awake each frame. */
  elder(o: { id: string; name: string; at: V3; keep: number; keepAt?: V3; label?: string; radius?: number; night?: boolean; look?(k: number, t: number, dt: number): void }): Elder {
    const { ctx } = this, at = new Vector3(...o.at), saved = ctx.save.get(`elder-${o.id}`, false); let k = 0; const e: Elder = { id: o.id, at, awake: false, wake: (quiet) => { if (e.awake) return; e.awake = true; ctx.save.set(`elder-${o.id}`, true); this.keep(new Vector3(...(o.keepAt ?? o.at)), o.keep); if (quiet) k = 1; else { const n = this.awake; ctx.hud.note(`${o.name} is awake · ${n} of 5 Elders`, 6); this.onElder.forEach((f) => f(o.id, n)); } } };
    this.elders.set(o.id, e); ctx.interact({ at, radius: o.radius ?? 4, label: o.label ?? `Wake ${o.name}`, use: () => e.wake(), enabled: () => !e.awake && (o.night ? !this.day : true) }); if (saved) e.wake(true);
    ctx.onTick((dt, t) => { k = damp(k, e.awake ? 1 : 0, 0.7, dt); o.look?.(k, t, dt); }); return e;
  }
  get awake() { let n = 0; for (const e of this.elders.values()) if (e.awake) n++; return n; }
  update(dt: number, focus: Vector3, aboard: boolean) {
    this.u.pgTime.value += dt; const goal = tmp.copy(this.held || aboard ? focus : this.rest); goal.y += 2; if (this.pool.distanceTo(goal) > 140) this.pool.copy(goal); else this.pool.lerp(goal, 1 - Math.exp(-(aboard ? 5 : 2.6) * dt));
    this.dayK = damp(this.dayK, this.day ? 1 : 0, 2.2, dt); const R = aboard ? 62 : this.radius; const w = this.u.pgPool.value; w.set(this.pool.x, this.pool.y, this.pool.z, damp(w.w, R * (0.35 + 0.65 * this.dayK), 3, dt)); this.u.pgDay.value = smooth(0.02, 0.9, this.dayK);
    this.keeps.forEach((k, i) => { const v = this.u.pgKeep.value[i]; v.w = Math.min(k.goal, v.w + dt * (k.fixed ? 16 : 8)); });
    if ((this.dropT += dt) > 0.4 && this.day && (this.held || aboard)) { this.dropT = 0; if (!this.keeps.some((q) => q.v.distanceTo(this.pool) < (q.fixed ? q.goal * 0.8 : 20))) this.keep(this.pool, 27, false); }
    for (const b of this.bridges.values()) b.update(dt, focus);
  }
}

export interface BridgeOpts { id: string; kind: 'day' | 'night'; points: V3[]; /** Walking width; default 3.4 */ width?: number; /** Metres per second it grows; default 17 */ speed?: number; /** Leaves and flowers along it; default true */ dressed?: boolean; /** Grown from the start (the train's own branch uses `front`). */ grown?: boolean }
export class Bridge {
  readonly length: number; readonly pts: Vector3[]; front: { value: number }; tail: { value: number }; grown = false; private from = 0; private dwell = 0; private cols: { c: Collider; s: number }[] = []; private open = 0; readonly group = new Group(); private mats: Material[] = []; private buds: Mesh[] = []; private lineS: Vector3[] = [];
  constructor(private g: Garden, readonly o: BridgeOpts) {
    const { ctx } = g, night = o.kind === 'night', W = o.width ?? 3.4; this.pts = o.points.map((p) => new Vector3(...p)); let L = 0; const N = 240, q = new Vector3(), last = this.pts[0].clone(); for (let i = 1; i <= N; i++) { curve(this.pts, i / N, q); L += q.distanceTo(last); last.copy(q); } this.length = L; const n = Math.ceil(L / 1.6);
    // Even spacing along the line.
    const dense: { u: number; s: number }[] = [{ u: 0, s: 0 }]; { const a = this.pts[0].clone(); let s = 0; for (let i = 1; i <= N * 4; i++) { curve(this.pts, i / (N * 4), q); s += q.distanceTo(a); a.copy(q); dense.push({ u: i / (N * 4), s }); } } let di = 0; for (let i = 0; i <= n; i++) { const s = (L * i) / n; while (di < dense.length - 1 && dense[di].s < s) di++; this.lineS.push(curve(this.pts, dense[di].u)); }
    this.front = { value: o.grown ? L + 20 : 0 }; this.tail = { value: 0 }; const u = { ...g.u, pgFront: this.front, pgFlip: this.tail, pgLen: { value: L } }; const R = rng(o.id);
    const side = (i: number, out: Vector3) => { const a = this.lineS[Math.max(0, i - 1)], b = this.lineS[Math.min(n, i + 1)]; return out.subVectors(b, a).setY(0).normalize().cross(UP).normalize(); }, X = new Vector3();
    const P: number[] = [], C: number[] = [], A: number[] = [], S: number[] = [], I: number[] = [], ctr: number[] = []; const push = (p: Vector3, c: Color, a0: number, a1: number, s: number, o: Vector3) => { P.push(p.x, p.y, p.z); C.push(c.r, c.g, c.b); A.push(a0, a1); S.push(s); ctr.push(o.x, o.y, o.z); return P.length / 3 - 1; };
    const col = new Color(), p = new Vector3();
    if (!night) { // Four twisting strands under a flat woven top.
      const strands = [{ r: W * 0.30, off: 0, dy: -0.32 }, { r: W * 0.17, off: 1, dy: -0.02 }, { r: W * 0.17, off: -1, dy: -0.02 }, { r: W * 0.12, off: 0.4, dy: -0.75 }]; const seg = 7;
      for (const [k, st] of strands.entries()) { const base = P.length / 3; for (let i = 0; i <= n; i++) { side(i, X); const s = (L * i) / n, tw = Math.sin(s * 0.16 + k * 2), o0 = this.lineS[i]; for (let j = 0; j <= seg; j++) { const a = (j / seg) * 6.2832, rr = st.r * (1 + 0.14 * Math.sin(s * 0.8 + a * 2 + k)); p.copy(o0).addScaledVector(X, st.off * W * 0.44 + tw * 0.16 + Math.cos(a) * rr * (k ? 1 : 1.5)); p.y += st.dy + Math.sin(a) * rr * (k ? 1 : 0.55) + (k === 1 || k === 2 ? 0.05 + 0.12 * Math.sin(s * 0.4 + k) : 0) - (k ? 0 : st.r * 0.55 - 0.32); col.set(k === 3 ? '#4a4030' : k ? '#6d6a3c' : '#66573d').offsetHSL(0, 0, 0.05 * Math.sin(s + k)); push(p, col, s, a * st.r, s, o0); if (i < n && j < seg) { const b = base + i * (seg + 1) + j; I.push(b, b + 1, b + seg + 1, b + 1, b + seg + 2, b + seg + 1); } } } }
    } else { // Round lamp-leaves, one after another, on a thin stem.
      const m = Math.floor(L / 2.05); for (let k = 0; k <= m; k++) { const s = (L * k) / m, i = Math.min(n, Math.round((s / L) * n)), o0 = this.lineS[i]; side(i, X); const c0 = P.length / 3, rad = 1.38 + 0.12 * Math.sin(k * 2.1), sl = this.lineS[Math.min(n, i + 1)].y - this.lineS[Math.max(0, i - 1)].y, f = X.clone().cross(UP).negate(); const rings = [[0, 0.02, '#1f5a5c', 0.25], [0.6, 0, '#2c8a80', 0.5], [0.93, 0.03, '#8ff5da', 1.1], [1, 0.13, '#d8fff0', 1.7]] as const; for (const [r, h, c, l] of rings) for (let j = 0; j <= 14; j++) { const a = (j / 14) * 6.2832, notch = 1; p.copy(o0).addScaledVector(X, Math.cos(a) * rad * r * notch).addScaledVector(f, Math.sin(a) * rad * r); p.y += h + (Math.sin(a) * rad * r * sl) / 3.2; push(p, col.set(c), l, a, s, o0); } for (let a = 0; a < 3; a++) for (let j = 0; j < 14; j++) { const b = c0 + a * 15 + j; I.push(b, b + 1, b + 15, b + 1, b + 16, b + 15); } }
    }
    const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(P, 3)); geo.setAttribute('color', new Float32BufferAttribute(C, 3)); geo.setAttribute('aux', new Float32BufferAttribute(A, 2)); geo.setAttribute('pgS', new Float32BufferAttribute(S, 1)); geo.setAttribute('pgC', new Float32BufferAttribute(ctr, 3)); geo.setIndex(I); geo.computeVertexNormals();
    const base = night ? g.m.night : g.m.bark, mat = base.clone(); mat.side = night ? DoubleSide : 0; const inner = (base as unknown as { _ltFn: (s: unknown, r: unknown) => void })._ltFn; const own = (s: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, r: unknown) => {
      if (night) { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aux; attribute float pgS; attribute vec3 pgC; uniform float pgFront; varying vec2 vAux; varying float vK;\n' + PG).replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux=aux; float pk=smoothstep(0.,5.,pgFront-pgS); vK=pk; transformed=mix(pgC-vec3(0.,.5*(1.-pk),0.),transformed,pk); transformed.y+=.05*sin(pgTime*1.3+pgS);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAux; varying float vK; uniform float pgTime;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vK<.02) discard; float vein=smoothstep(.35,.5,abs(fract(vAux.y*1.75)-.5)); totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*(.55+.35*vein)*(.85+.15*sin(pgTime*1.1+vAux.y));'); return; }
      inner?.(s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pgS; attribute vec3 pgC; uniform float pgFront, pgFlip, pgLen; varying float vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ds=pgFront-mix(pgS,pgLen-pgS,pgFlip); vCut=ds; float pk=smoothstep(0.,1.,clamp(ds/9.,0.,1.)); transformed=pgC+(transformed-pgC)*pk+vec3(sin(pgS*.7),cos(pgS*.9),cos(pgS*.6))*(1.-pk)*1.2;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCut;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vCut<=0.) discard; totalEmissiveRadiance+=vec3(1.,.75,.3)*exp(-vCut*.35)*1.4;'); };
    mat.onBeforeCompile = own as never; mat.customProgramCacheKey = () => 'pg-bridge-' + o.kind; this.mats.push(mat); const mesh = new Mesh(geo, mat); mesh.receiveShadow = true; this.group.add(mesh); this.group.name = 'bridge-' + o.id; ctx.add(this.group);
    if (!night && o.dressed !== false) { const tu: { p: Vector3; s: number; ry: number }[] = []; const kinds: [FloraKind, number][] = [['tuft', 1.1], ['fern', 9], ['coral', 13], ['star', 5]]; for (const [kd, every] of kinds) { tu.length = 0; for (let s = 3; s < L - 2; s += (every * R.range(0.6, 1.4)) / Math.max(0.5, ctx.density)) { const i = Math.round((s / L) * n); side(i, X); const e = R.sign(); tu.push({ p: this.lineS[i].clone().addScaledVector(X, e * W * R.range(0.40, 0.56)).add(new Vector3(0, 0.18, 0)), s: R.range(0.6, 1.15), ry: R() * 6 }); } const im = g.plant(this.group, kd, tu); if (im) this.dress.push(im); } this.dress.forEach((d) => { d.visible = false; }); }
    // Solid: short planks, switched on as the vine reaches them. Low lips keep feet on.
    const box = new BoxGeometry(1, 1, 1), M = new Matrix4(), Q = new Quaternion(), F = new Vector3(), step = 4; ctx.track(box); for (let i = 0; i < n; i += step) { const a = this.lineS[i], b = this.lineS[Math.min(n, i + step)]; F.subVectors(b, a); const len = F.length(); if (len < 0.05) continue; F.normalize(); X.copy(F).setY(0).normalize().cross(UP).normalize(); const Yv = X.clone().cross(F).normalize(); Q.setFromRotationMatrix(new Matrix4().makeBasis(X, Yv, F.clone().negate())); const mid = a.clone().add(b).multiplyScalar(0.5), s = (L * (i + step)) / n; const one = (dx: number, y: number, w: number, h: number) => { M.compose(mid.clone().addScaledVector(X, dx).addScaledVector(Yv, y), Q, new Vector3(w, h, len + 0.25)); const c = ctx.physics.addGeometry(box, M, { tag: night ? 'glass' : 'wood' }); c.enabled = !!o.grown; this.cols.push({ c, s }); }; one(0, -0.35, W + (night ? -0.2 : 0.5), 0.7); if (i * L / n > 5 && s < L - 5) { one(W * 0.5 + 0.35, 0.4, 0.3, 1.5); one(-W * 0.5 - 0.35, 0.4, 0.3, 1.5); } }
    if (!night && !o.grown) for (const e of [0, n]) { const bud = new Mesh(budGeo(), g.m.plain2); bud.position.copy(this.lineS[e]); const d = this.lineS[e ? n - 3 : 3].clone().sub(this.lineS[e]); bud.rotation.y = Math.atan2(d.x, d.z); bud.userData.noCollide = true; ctx.add(bud); this.buds.push(bud); }
    if (o.grown) this.finish(); if (!night && !o.grown && ctx.save.get(`vine-${o.id}`, false)) this.growNow();
  }
  private dress: InstancedMesh[] = [];
  private finish() { this.grown = true; this.dress.forEach((d) => { d.visible = true; }); this.buds.forEach((b) => { b.visible = false; }); }
  /** Complete at once (saved games, and the check). */
  growNow() { this.front.value = this.length + 20; this.cols.forEach((c) => { c.c.enabled = true; }); this.finish(); }
  /** Start growing from the end nearer to p. */
  start(p: Vector3) { if (this.from) return; this.from = 1; this.tail.value = p.distanceTo(this.lineS[0]) <= p.distanceTo(this.lineS[this.lineS.length - 1]) ? 0 : 1; this.g.onGrow.forEach((f) => f(this)); }
  /** Where the growing tip is. */
  tip(out = new Vector3()) { const s = Math.min(1, this.front.value / this.length), n = this.lineS.length - 1; return out.copy(this.lineS[Math.round((this.tail.value ? 1 - s : s) * n)]); }
  update(dt: number, focus: Vector3) {
    const g = this.g, L = this.length; if (this.o.kind === 'night') {
      // It stays under a player who is standing on it until they step off.
      const on = !g.day || (this.open > 0.9 && this.near(focus) < 3); this.open = damp(this.open, on ? 1 : 0, on ? 1.6 : 4, dt); this.front.value = this.open * (L + 8); this.group.visible = this.open > 0.01; for (const c of this.cols) c.c.enabled = this.front.value > c.s + 1; return; }
    if (this.grown) return;
    if (!this.from) { let hit = false; for (const e of [0, this.lineS.length - 1]) { const p = this.lineS[e]; if (g.held && g.day && focus.distanceTo(p) < 15) hit = true; } this.dwell = hit ? this.dwell + dt : 0; this.buds.forEach((b) => { const k = 1 + this.dwell * 0.35 + 0.04 * Math.sin(g.u.pgTime.value * 2); b.scale.setScalar(k); }); if (this.dwell > 0.7) this.start(focus); }
    else { this.front.value += dt * (this.o.speed ?? 17); const f = this.front.value; for (const c of this.cols) if (!c.c.enabled && f > (this.tail.value ? L - c.s + 8 : c.s) + 2) c.c.enabled = true; this.buds.forEach((b) => b.scale.multiplyScalar(Math.exp(-3 * dt))); if (f > L * 0.25) this.dress.forEach((d) => { d.visible = true; }); if (f > L + 12) { this.growNow(); g.ctx.save.set(`vine-${this.o.id}`, true); } }
  }
  private near(p: Vector3) { let d = 1e9; for (let i = 0; i < this.lineS.length; i += 2) d = Math.min(d, this.lineS[i].distanceTo(p)); return d; }
}
/** A coiled bud, taller than a person, its tip already glowing: "stand here with the light". */
function budGeo() { const l: BufferGeometry[] = [], pts: Vector3[] = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * 11, r = 1.15 * (1 - t) + 0.1; pts.push(new Vector3(0, 1.75 + Math.cos(a) * r, 0.2 + Math.sin(a) * r)); } l.push(tint(tube([new Vector3(0, -0.3, -0.6), new Vector3(0, 0.6, -0.9), new Vector3(0, 1.8, -0.95), ...pts.slice(2)], (t) => 0.34 * (1 - t * 0.75), { seg: 7, steps: 60, color: '#7f8f4a' }), '#7f8f4a')); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) l.push(put(blade(1.4, 0.6, 1.2, '#3f6b3e', '#a5b050', { seg: 4 }), s * 0.3, 0, -0.5, 0, s * (0.9 + i * 0.5))); l.push(tint(put(turned([[0.01, -0.22], [0.2, 0], [0.01, 0.3]], 8), 0, 1.75, 0.2), '#ffb45c', 1.6)); return bake(l); }
void MeshBasicMaterial; void PAL;
