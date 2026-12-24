/** The retired machines: who they are, where they go, and what they do when somebody comes. */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3, Euler } from 'three';
import { at, clamp, damp, fbm2, merge, midi, painted, rng, smooth } from '../../src/core';
import { AT, height, nearLine, on, PAL } from './layout';
import type { Built, World } from './parts';
import { folkMaterial, KINDS, LOADS, type Kind, type KindName } from './folkkinds';
import { rbox } from './kit';
import { FLOOR, indoors, OLD, onPlatform, SEATS } from './stationplan';

type Load = keyof typeof LOADS;
type Mode = 'queue' | 'potter' | 'sweep' | 'sit' | 'ferry' | 'stand';
interface One {
  k: KindName; d: Kind; i: number; mode: Mode; x: number; y: number; z: number; yaw: number; ph: number; amp: number; g: number; glow: number; hy: number; hp: number; tint: number; size: number;
  /** Attention: 0 none, 1 noticed, 2 gesture, 3 following; and how long. */
  at: number; t: number; cool: number; bold: boolean; hx: number; hz: number; hr: number; tx: number; tz: number; rest: number; s: number; v: number; route: Route | null; load: Load | null; home: number; flock: number; rider: One | null; face: number; lit: number; fixed: boolean; voice: number;
}
/** A closed walk: out along one side of the path, back along the other. */
class Route {
  pts: { x: number; z: number; y: number; s: number }[] = []; length = 0; half = 0; crew: One[] = [];
  constructor(p: [number, number][], gap: number) {
    const mid: [number, number][] = []; for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), n = Math.max(1, Math.round(l / 7)); for (let k = 0; k < n; k++) { const t = k / n, w = Math.sin(t * Math.PI) * 5 * (i % 2 ? 1 : -1), nx = -(p[i + 1][1] - p[i][1]) / l, nz = (p[i + 1][0] - p[i][0]) / l; mid.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t + nx * w, p[i][1] + (p[i + 1][1] - p[i][1]) * t + nz * w]); } } mid.push(p[p.length - 1]);
    const side = (k: number) => mid.map((m, i): [number, number] => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [m[0] + (-(b[1] - a[1]) / l) * k, m[1] + ((b[0] - a[0]) / l) * k]; });
    const outw = side(gap), back = side(-gap).reverse(), all = [...outw, ...back, outw[0]]; let s = 0; all.forEach(([x, z], i) => { if (i) s += Math.hypot(x - all[i - 1][0], z - all[i - 1][1]); if (i === outw.length - 1) this.half = s; this.pts.push({ x, z, y: height(x, z), s }); }); this.length = s;
  }
  at(s: number, o: Vector3) { s = ((s % this.length) + this.length) % this.length; let a = 0, b = this.pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.pts[m].s <= s) a = m; else b = m; } const p = this.pts[a], q = this.pts[b], t = (s - p.s) / (q.s - p.s || 1); return o.set(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t); }
}
export const QUEUES: [number, number][][] = [
  [[-132, -88], [-122, -140], [-108, -196], [-84, -252], [-62, -300], [-52, -326]],
  [[204, -100], [168, -150], [112, -206], [64, -250], [22, -284], [-14, -308], [-38, -326]],
];
export const CIRCLES: [number, number, number][] = [[-76, 10, 11], [-70, -96, 9], [48, -58, 12], [-96, 86, 10], [62, 62, 9], [-24, -150, 12]];
const turn = (a: number, b: number) => { const d = (b - a) % 6.2832; return d > 3.1416 ? d - 6.2832 : d < -3.1416 ? d + 6.2832 : d; };
const floor = (x: number, z: number) => (indoors(x, z) || onPlatform(x, z) ? FLOOR : height(x, z));

export async function build(w: World): Promise<Built> {
  const { ctx, story } = w, r = rng('folk'), high = ctx.quality === 'high', all: One[] = [], count = {} as Record<KindName, number>; for (const k in KINDS) count[k as KindName] = 0;
  const add = (k: KindName, mode: Mode, x: number, z: number, o: Partial<One> = {}): One => {
    const m: One = { k, d: KINDS[k], i: count[k]++, mode, x, y: floor(x, z), z, yaw: r() * 6.28, ph: r() * 6.28, amp: 0, g: 0, glow: 0.5, hy: 0, hp: 0, tint: r.int(0, 9), size: r.range(0.9, 1.1), at: 0, t: 0, cool: r() * 4, bold: r() < 0.4, hx: x, hz: z, hr: 12, tx: x, tz: z, rest: r() * 6, s: 0, v: 0, route: null, load: null, home: 0, flock: -1, rider: null, face: Math.PI, lit: 0.6, fixed: false, voice: r.int(0, 4), ...o }; all.push(m); return m;
  };
  // Two long queues. Fewer on a phone, but always enough to read as a queue from the train.
  const kinds: KindName[] = ['washer', 'pillar', 'heron', 'kettle', 'tortoise', 'washer', 'heron', 'kettle', 'pillar'], loads: Load[] = ['door', 'clock', 'pipe', 'bath', 'door', 'pipe'];
  QUEUES.forEach((p, q) => { const R = new Route(p, 2.6), n = high ? 24 : 12; for (let i = 0; i < n; i++) { const k = kinds[(i + q * 4) % kinds.length], files = high ? 5 : 3, f = i % files, bunch = f / files + (Math.floor(i / files) * 4.2) / R.length; add(k, 'queue', p[0][0], p[0][1], { route: R, s: bunch * R.length, load: loads[(i * 5 + q) % loads.length], home: i }); R.crew.push(all[all.length - 1]); } R.crew.sort((a, b) => a.s - b.s); });
  await ctx.breathe();
  // Those who wait. The nearest rows are fullest; there are always empty places.
  const sit: KindName[] = ['kettle', 'washer', 'pillar', 'kettle', 'kettle', 'washer', 'pillar']; let n = 0;
  SEATS.forEach((p, i) => { if (r() > (i < 24 ? 0.5 : 0.3) * (high ? 1 : 0.6)) return; const k = sit[n++ % sit.length]; add(k, 'sit', p[0], p[2], { y: p[1] - (k === 'kettle' ? 0.02 : 0.05), yaw: Math.PI, fixed: true, size: k === 'kettle' ? r.range(0.85, 1) : r.range(0.78, 0.9), load: null }); });
  const old = add('pillar', 'sit', OLD[0], OLD[2], { y: OLD[1] - 0.05, yaw: Math.PI, fixed: true, size: 0.84, tint: 0, cool: 0, bold: false });
  for (const [k, x, z, yaw] of [['heron', -8.4, 22, 1.2], ['kettle', -7.8, 58.5, 1.6], ['washer', -7.6, 72, 1.9], ['tortoise', -7, 92, 2.6], ['heron', -27, 66, Math.PI], ['pillar', -8.2, 41.5, 1.4]] as const) add(k, 'stand', x, z, { yaw, face: yaw, fixed: true, size: 1 });
  // The town's own, about the plaza; and a few odd ones out in the open.
  const P = AT.stacks; for (const [k, dx, dz] of [['heron', 8, 6], ['washer', -7, 3], ['kettle', 4, -9], ['pillar', -3, 10], ['tortoise', 12, -4], ['kettle', -10, -6], ['washer', 2, 14]] as const) add(k, 'potter', P[0] + dx, P[2] + dz, { hx: P[0], hz: P[2], hr: 15 });
  for (const [k, x, z, hr] of [['heron', -62, -40, 16], ['tortoise', 40, 18, 18], ['kettle', -58, 60, 14], ['heron', -300, 40, 22], ['heron', 96, -120, 24], ['washer', 60, 140, 16], ['pillar', -230, 20, 16], ['kettle', -250, 70, 14], ['heron', -20, -240, 18]] as const) add(k, 'potter', x, z, { hr });
  if (high) for (const [k, x, z, hr] of [['washer', -90, -30, 14], ['kettle', 130, -40, 16], ['heron', -110, 130, 24], ['pillar', 30, -120, 14]] as const) add(k, 'potter', x, z, { hr });
  // The bench goes back and forth between the yard and the town, in case.
  const ferry = new Route([[-52, 46], [-66, 2], [-88, -36], [-112, -62]], 2.2), carts = [add('bench', 'ferry', -52, 46, { route: ferry, s: 0, size: 1 }), add('bench', 'ferry', -112, -62, { route: ferry, s: ferry.length * 0.55, size: 1 })]; ferry.crew = carts;
  for (const [c, k] of [[carts[0], 'kettle'], [carts[1], 'washer']] as const) c.rider = add(k, 'stand', c.x, c.z, { size: 0.82 });
  // Sweepers go in coveys of eight, round and round, making the sand perfect.
  const coveys = CIRCLES.slice(0, high ? 6 : 4).map(([x, z, R], f) => { for (let i = 0; i < (high ? 7 : 5); i++) add('sweeper', 'sweep', x + R, z, { flock: f, home: i, size: r.range(0.85, 1.25) }); return { x, z, R, a: r() * 6, scare: 0, sx: 0, sz: 0 }; });
  await ctx.breathe();

  const mat = folkMaterial(), meshes = {} as Record<KindName, { im: InstancedMesh; A: InstancedBufferAttribute; B: InstancedBufferAttribute }>, c = new Color();
  for (const k in KINDS) { const K = k as KindName, d = KINDS[K], g = d.make(), N = count[K], im = new InstancedMesh(g, mat, N), A = new InstancedBufferAttribute(new Float32Array(N * 4), 4), B = new InstancedBufferAttribute(new Float32Array(N * 2), 2); A.setUsage(DynamicDrawUsage); B.setUsage(DynamicDrawUsage); im.instanceMatrix.setUsage(DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iB', B); im.castShadow = K !== 'sweeper'; im.receiveShadow = true; im.frustumCulled = false; im.name = 'folk-' + k; ctx.add(im); meshes[K] = { im, A, B }; await ctx.breathe(); }
  for (const m of all) meshes[m.k].im.setColorAt(m.i, c.set(m.d.colors[m.tint % m.d.colors.length]));
  const lm = painted(), cargo = {} as Record<Load, { im: InstancedMesh; n: number }>; for (const k in LOADS) { const L = k as Load, N = all.filter((m) => m.load === L).length, im = new InstancedMesh(LOADS[L](), lm, Math.max(1, N)); im.instanceMatrix.setUsage(DynamicDrawUsage); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; ctx.add(im); cargo[L] = { im, n: 0 }; }
  const slot = new Map<One, number>(); for (const m of all) if (m.load) slot.set(m, cargo[m.load].n++);

  // Raked sand: rings that follow the ground, one for every covey.
  { const P: number[] = [], C: number[] = [], I: number[] = [], hi = new Color('#f6dcca'), lo = new Color('#b98682'); for (const [x, z, R] of CIRCLES) { for (let k = 0; k < 6; k++) { const rr = R + 1.6 - k * 1.05, sg = 56; if (rr < 1) continue; const b = P.length / 3; for (let i = 0; i <= sg; i++) { const a = (i / sg) * 6.2832, s = Math.sin(a), q = Math.cos(a), wob = 0.06 * fbm2(q * 3 + k, s * 3, 2, 3); for (const [o, u, cc] of [[-0.36, 0.015, lo], [-0.05, 0.1, hi], [0.36, 0.015, lo]] as const) { const px = x + q * (rr + o + wob), pz = z + s * (rr + o + wob); P.push(px, height(px, pz) + u + 0.05, pz); C.push(cc.r, cc.g, cc.b); } if (i < sg) { const e = b + i * 3; I.push(e, e + 1, e + 3, e + 1, e + 4, e + 3, e + 1, e + 2, e + 4, e + 2, e + 5, e + 4); } } } await ctx.breathe(); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); const m = new Mesh(g, painted({ side: 2 })); m.receiveShadow = true; ctx.add(m); }

  // A few solid stand-ins follow whoever is nearest, so nobody can be walked through and a bench can be ridden.
  const box = new BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); ctx.track(box); const ghost = new MeshBasicMaterial(); ctx.track(ghost);
  const stand = Array.from({ length: 7 }, () => { const o = new Mesh(box, ghost); o.visible = false; o.position.set(0, -500, 0); o.scale.set(0.01, 0.01, 0.01); ctx.solid(o, { moving: true, tag: 'metal' }); return { o, m: null as One | null }; });
  const deck = carts.map((b) => { const o = new Mesh(box, ghost); o.visible = false; ctx.solid(o, { moving: true, tag: 'wood' }); return { b, o }; });

  // The old pillar box and its ticket.
  const ticket = new Mesh(merge([at(rbox(0.34, 0.014, 0.3, 0.004, PAL.signal), 0, 0, 0), at(rbox(0.06, 0.018, 0.22, 0.002, PAL.cream), 0.1, 0, 0)]), painted()); ctx.add(ticket); let hello = 0;
  const say = (m: One, up = 0) => { const s = ctx.audio.spot(new Vector3(m.x, m.y + 1, m.z), { ref: 3, max: 34, gain: 0.8, reverb: 0.25 }), b = m.d.voice + [0, 3, 7, 10, 5][m.voice], T = ctx.audio.now; if (m.k === 'kettle') { ctx.audio.note(midi(b + 12), { at: T, dur: 0.35, gain: 0.05, type: 'sine', glide: midi(b + 17 + up), attack: 0.08, to: s }); ctx.audio.hit({ at: T, dur: 0.4, cutoff: 5200, gain: 0.03, to: s }); } else { ctx.audio.fm(midi(b), { at: T, dur: 0.5, gain: 0.06, ratio: 2.01, index: 1.2, to: s }); ctx.audio.fm(midi(b + 5 + up), { at: T + 0.2, dur: 0.8, gain: 0.05, ratio: 2.01, index: 0.8, to: s }); } };
  ctx.interact({ at: [OLD[0], OLD[1] + 0.9, OLD[2] - 0.6], radius: 2.8, label: () => (hello ? 'Sit with it a while' : 'Say hello'), use() {
    old.at = 2; old.t = 0; old.g = 0; say(old, 2); hello++; ctx.hud.note(hello === 1 ? 'It holds out a ticket. The date has worn away, but the train is yours.' : hello === 2 ? 'It has kept your seat.' : 'It is no trouble, waiting. It says so with its hat.'); if (hello === 1) ctx.secret('ticket', 'Its train was yours');
  } });

  const M = new Matrix4(), M2 = new Matrix4(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), S = new Vector3(), T = new Vector3(), a3 = new Vector3(), b3 = new Vector3(), look = new Vector3(), body = AT.body; let seated = false, amaze = 0, frame = 0, chat = 3; let first = true;
  story.watch((s) => { if (s.seated && !seated) { seated = true; amaze = 0; } });
  let faces = 0;
  const wander = (m: One) => { for (let i = 0; i < 6; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * m.hr, x = m.hx + Math.cos(a) * d, z = m.hz + Math.sin(a) * d; if (nearLine(x, z, 8) || indoors(x, z, 3) || onPlatform(x, z)) continue; m.tx = x; m.tz = z; return; } };
  const move = (m: One, x: number, z: number, sp: number, dt: number) => { const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (d < 0.25) return true; const want = Math.atan2(dx, dz), off = turn(m.yaw, want); m.yaw += clamp(off, -2.4 * dt, 2.4 * dt); const v = sp * smooth(1.4, 0.3, Math.abs(off)) * clamp(d, 0.25, 1); m.v = damp(m.v, v, 5, dt); const nx = m.x + Math.sin(m.yaw) * m.v * dt, nz = m.z + Math.cos(m.yaw) * m.v * dt; if (nearLine(nx, nz, 5.5) || (indoors(nx, nz, 1.5) && !indoors(m.x, m.z, 1.5)) || (onPlatform(nx, nz) && !onPlatform(m.x, m.z))) { m.v = 0; return true; } m.x = nx; m.z = nz; return false; };

  function step(m: One, dt: number, p: Vector3, t: number) {
    const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), dy = p.y - m.y, close = d < 5.5 + m.d.tall && Math.abs(dy) < 9 && faces > 0; let hold = false; m.cool -= dt; let want = 0;
    if (seated) { // Every one of them stops, turns to Somebody, and lights up, nearest first.
      const far = Math.hypot(m.x - body[0], m.z - body[2]), k = smooth(0, 3, amaze - far * 0.02); m.v = damp(m.v, 0, 4, dt); if (!m.fixed || m.mode === 'stand') { if (!carts.some((q) => q.rider === m)) m.yaw += turn(m.yaw, Math.atan2(body[0] - m.x, body[2] - m.z)) * (1 - Math.exp(-1.6 * k * dt)); } m.hy = damp(m.hy, 0, 2, dt); m.hp = damp(m.hp, -0.5 * k, 1.5, dt); m.glow = damp(m.glow, 0.5 + k * 1.6 + 0.25 * k * Math.sin(t * 1.1 + far * 0.03), 2, dt); m.g = damp(m.g, k * (0.5 + 0.5 * Math.sin(t * 0.8 - far * 0.02)) * 0.7, 3, dt); m.amp = damp(m.amp, 0, 5, dt); return;
    }
    // Attention.
    if (m.k !== 'sweeper') {
      if (m.at === 0) { if (close && m.cool < 0) { m.at = 1; m.t = 0; } }
      else { m.t += dt; if (m.at === 1) { hold = true; if (m.t > 1.7) { m.at = 2; m.t = 0; if (chat < 0) { say(m); chat = 1.4; } } if (d > 16) m.at = 0; } else if (m.at === 2) { hold = true; const u = m.t / 2.4; want = u < 1 ? Math.sin(u * Math.PI) : 0; if (u > 1.25) { m.at = m.bold && !m.fixed && m.mode !== 'ferry' && m.mode !== 'queue' ? 3 : 4; m.t = 0; } } else if (m.at === 3) { if (m.t > 45 || d > 30) { m.at = 0; m.cool = 40; } } else { if (d > 14 || m.t > 5) { m.at = 0; m.cool = 14; } } }
      const facing = m.at > 0 && m.at < 4 ? 1 : m.at === 4 ? 0.7 : 0, bearing = Math.atan2(dx, dz), off = turn(m.yaw, bearing), head = m.k === 'heron' || m.k === 'tortoise' || m.k === 'bench'; if (facing && head) { m.hy = damp(m.hy, clamp(off, -1.25, 1.25), 5, dt); m.hp = damp(m.hp, clamp(Math.atan2(m.y + m.d.tall * m.size - p.y - 1.6, Math.max(1, d)), -0.8, 1.0), 4, dt); } else { m.hy = damp(m.hy, head ? 0.3 * Math.sin(t * 0.37 + m.i * 2) : 0, 2, dt); m.hp = damp(m.hp, head ? 0.12 * Math.sin(t * 0.51 + m.i) : facing ? -0.12 : 0, 2, dt); }
      if (hold && m.mode !== 'sit' && m.mode !== 'ferry') { const lim = head ? 0.8 : 0.1; if (Math.abs(off) > lim) m.yaw += clamp(off * 3, -2, 2) * dt; } else if (m.mode === 'sit') { const q = facing ? clamp(turn(Math.PI, bearing), -0.9, 0.9) : 0; m.yaw += turn(m.yaw, Math.PI + q) * (1 - Math.exp(-3 * dt)); } else if (m.mode === 'stand' && !hold && !carts.some((q) => q.rider === m)) m.yaw += turn(m.yaw, m.face) * (1 - Math.exp(-1.2 * dt));
      m.glow = damp(m.glow, m.at === 2 && m.k === 'heron' ? (Math.sin(m.t * 9) > 0 ? 1.8 : 0.15) : m.at > 0 ? 1.1 : 0.5 + 0.12 * Math.sin(t * 0.9 + m.i * 1.7), m.at === 2 ? 14 : 3, dt);
    } else m.glow = 0.6;
    m.g = m.at === 2 ? want : damp(m.g, 0, 6, dt);
    if (!m.fixed && d < m.d.r + 0.42 && dy < m.d.tall && m.mode !== 'ferry' && m.mode !== 'queue') { const k = (m.d.r + 0.42 - d) / Math.max(0.1, d); m.x -= dx * k * 0.5; m.z -= dz * k * 0.5; }
    const x0 = m.x, z0 = m.z;
    if (m.at === 3) { // Follows, a little too hopeful; stops, all innocence, when looked at.
      const seen = (-dx * look.x - dz * look.z) / (d || 1) > 0.55; if (!seen && d > 3.4) move(m, p.x, p.z, m.d.speed * 1.7, dt); else { m.v = damp(m.v, 0, 9, dt); const off = turn(m.yaw, Math.atan2(dx, dz)); m.yaw += off * (1 - Math.exp(-4 * dt)); if (seen) m.hp = damp(m.hp, -0.3, 3, dt); }
    } else if (m.mode === 'queue') {
      const R = m.route!, i = R.crew.indexOf(m), f = R.crew[(i + 1) % R.crew.length]; let gap = f.s - m.s; if (gap <= 0) gap += R.length; const free = smooth(m.d.r + f.d.r + 0.9, m.d.r + f.d.r + 3.2, gap), halt = hold || (close && d < 2.2 + m.d.r && m.at !== 4); m.v = damp(m.v, halt ? 0 : 1.15 * free, 3, dt); m.s = (m.s + m.v * dt) % R.length; if (!halt || m.v > 0.05) { R.at(m.s, a3); R.at(m.s + 0.9, b3); m.x = a3.x; m.z = a3.z; if (!hold) m.yaw += turn(m.yaw, Math.atan2(b3.x - a3.x, b3.z - a3.z)) * (1 - Math.exp(-4 * dt)); }
    } else if (m.mode === 'ferry') {
      const R = m.route!, aboard = Math.abs(p.y - (m.y + 0.8)) < 0.5 && d < 1.9; const stop = (close && d < 5 && !aboard) || m.rest > 0; m.rest -= dt; m.v = damp(m.v, stop ? 0 : aboard ? 2.6 : m.d.speed, 1.6, dt); const near0 = Math.min(m.s, Math.abs(m.s - R.half), R.length - m.s) < 0.06; if (near0 && m.rest < -4) m.rest = 5; m.s = (m.s + m.v * dt) % R.length; R.at(m.s, a3); R.at(m.s + 1.4, b3); m.x = a3.x; m.z = a3.z; m.yaw += turn(m.yaw, Math.atan2(b3.x - a3.x, b3.z - a3.z)) * (1 - Math.exp(-2.5 * dt));
    } else if (m.mode === 'potter') {
      if (hold) m.v = damp(m.v, 0, 6, dt); else if (m.rest > 0) { m.rest -= dt; m.v = damp(m.v, 0, 4, dt); } else if (move(m, m.tx, m.tz, m.d.speed, dt)) { m.rest = r.range(1.5, 9); m.v = 0; wander(m); }
    } else if (m.mode === 'sweep') {
      const F = coveys[m.flock], out = m.home * 0.42, rr = F.R + 1.2 - (m.home % 6) * 1.05, a = F.a - out * 0.8; let gx = F.x + Math.cos(a) * rr, gz = F.z + Math.sin(a) * rr, sp = m.d.speed * 0.8; if (F.scare > 0) { const q = m.home * 0.9 + m.flock; gx = F.x + F.sx * (12 + (m.home % 3) * 3) + Math.sin(q) * 6; gz = F.z + F.sz * (12 + (m.home % 3) * 3) + Math.cos(q) * 6; sp = 6.2; m.g = damp(m.g, 1, 8, dt); } if (nearLine(gx, gz, 7) || indoors(gx, gz, 3) || onPlatform(gx, gz)) { gx = F.x; gz = F.z; } const far = Math.hypot(gx - m.x, gz - m.z); move(m, gx, gz, sp * clamp(far * 0.7, 0.3, 1.6), dt); if (d < 1.1) { m.x -= (dx / (d || 1)) * dt * 5; m.z -= (dz / (d || 1)) * dt * 5; }
    }
    const went = Math.hypot(m.x - x0, m.z - z0); m.ph += (went / (m.d.stride * m.size)) * 6.283; m.amp = damp(m.amp, clamp((went / Math.max(dt, 1e-3) / m.d.speed) * 1.25), 8, dt);
  }
  function write(m: One) {
    const h = meshes[m.k], sw = Math.sin(m.ph) * m.d.sway * m.amp, bob = Math.abs(Math.cos(m.ph)) * m.amp * m.d.tall * 0.02;
    if (!m.fixed && !carts.some((q) => q.rider === m)) { m.y = floor(m.x, m.z); }
    E.set(m.g * m.d.bow, m.yaw, sw); Q.setFromEuler(E); S.setScalar(m.size); T.set(m.x, m.y + bob - 0.02, m.z); M.compose(T, Q, S); h.im.setMatrixAt(m.i, M);
    h.A.setXYZW(m.i, m.ph % 6283.185, m.amp, m.g, m.glow); h.B.setXY(m.i, m.hy, m.hp);
    if (m.load) { const l = cargo[m.load], full = !m.route || m.s < m.route.half ? 1 : 0; M2.makeScale(full || 0.0001, full || 0.0001, full || 0.0001).setPosition(0, m.d.load, m.k === 'heron' ? -0.25 : 0); l.im.setMatrixAt(slot.get(m)!, M2.premultiply(M)); }
    if (m.rider) { T.set(-0.05, 0.76, m.i ? 0.7 : -0.6).applyMatrix4(M); m.rider.x = T.x; m.rider.y = T.y; m.rider.z = T.z; if (m.rider.at === 0 || m.rider.at === 4) m.rider.yaw = m.yaw + 1.5708; }
  }
  const near2: { m: One; d: number }[] = all.map((m) => ({ m, d: 0 }));
  const proxies = (p: Vector3) => {
    for (const q of near2) q.d = q.m.k === 'sweeper' || q.m.k === 'bench' ? 1e9 : (q.m.x - p.x) ** 2 + (q.m.z - p.z) ** 2 + (q.m.y - p.y) ** 2; near2.sort((a, b) => a.d - b.d);
    for (const s of stand) if (s.m && near2.findIndex((q) => q.m === s.m) > 9) s.m = null; for (let i = 0; i < 7; i++) { const m = near2[i].m; if (near2[i].d > 900 || stand.some((s) => s.m === m)) continue; const s = stand.find((q) => !q.m); if (s) s.m = m; }
  };
  return {
    update(dt, t, p) {
      frame++; chat -= dt; amaze += seated ? dt : 0; faces = damp(faces, ctx.player.aboard ? 0 : 1, 2, dt); if (ctx.player.aboard) faces = 0; ctx.camera.getWorldDirection(look); look.y = 0; look.normalize(); dt = Math.min(dt, 0.1);
      for (const F of coveys) { const dx = F.x - p.x, dz = F.z - p.z, d = Math.hypot(dx, dz); F.scare -= dt; if (!seated && faces && F.scare <= 0) for (const m of all) if (m.flock >= 0 && coveys[m.flock] === F && (m.x - p.x) ** 2 + (m.z - p.z) ** 2 < 12) { F.scare = 3.4; F.sx = dx / (d || 1); F.sz = dz / (d || 1); if (d < 3) { F.sx = -look.x; F.sz = -look.z; } say(m, 5); break; } F.a += dt * (F.scare > 0 ? 0 : 1.7 / F.R); }
      for (let i = 0; i < all.length; i++) { const m = all[i], d = (m.x - p.x) ** 2 + (m.z - p.z) ** 2, every = first ? 1 : d < 6400 ? 1 : d < 40000 ? 3 : 8; if ((frame + i) % every) continue; if (m.fixed && d > 14400 && !first && !seated) continue; step(m, dt * every, p, t); write(m); }
      for (const k in meshes) { const h = meshes[k as KindName]; h.im.instanceMatrix.needsUpdate = h.A.needsUpdate = h.B.needsUpdate = true; } for (const k in cargo) cargo[k as Load].im.instanceMatrix.needsUpdate = true;
      if (frame % 10 === 1) proxies(p); for (const s of stand) if (s.m) { s.o.position.set(s.m.x, s.m.y, s.m.z); s.o.rotation.y = s.m.yaw; s.o.scale.set(s.m.d.r * 1.25 * s.m.size, s.m.d.tall * s.m.size, s.m.d.r * (s.m.k === 'tortoise' ? 2.2 : 1.25) * s.m.size); } else s.o.position.y = -500;
      for (const { b, o } of deck) { o.position.set(b.x, b.y, b.z); o.rotation.y = b.yaw; o.scale.set(0.9, 0.76, 3); }
      ticket.position.set(old.x + Math.sin(old.yaw) * 0.42, old.y + 1.29 * 0.84 - 0.03, old.z + Math.cos(old.yaw) * 0.42); ticket.rotation.set(0.14, old.yaw, 0, 'YXZ');
      first = false;
    },
    tour: [
      { name: 'the queue', at: on(-116, -232, 0.1), look: [-86, 14, -262], via: 'jump' },
    ],
  };
}
