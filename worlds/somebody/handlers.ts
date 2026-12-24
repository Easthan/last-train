/**
 * The Handlers, and the only way to be in a hurry here: you are a parcel. Thirty metre machines stand in lines between
 * the regions and pass freight from palm to palm, on and on, toward Somebody. One arm is always busy with crates.
 * The other is for post: stamp a label and it takes whatever is on the plate, which may be you.
 */
import { BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Object3D, SphereGeometry, Vector3 } from 'three';
import { at, clamp, damp, drawTexture, glow, matte, merge, midi, painted, rng, smooth } from '../../src/core';
import { height, PAL, type P3 } from './layout';
import { beamGeo, bone, drum, elbow, lathe, plates, rbox, tube } from './kit';
import type { Built, Node, Post, World } from './parts';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z), SHO = 25, L1 = 21, L2 = 23, HANDOFF = 3.4, UP = V(0, 1, 0);
/** Where each plate is, and what its signpost says. */
export const PLATE: Record<Node, P3> = { station: [-58, 0, -28], stacks: [-150, 0, -60], attempts: [-318, 0, 78], pit: [352, -62, -52], orchard: [104, 0, 196], body: [-86, 0, -300] };
const NAMES: Record<Node, string> = { station: 'the station', stacks: 'the Stacks', attempts: 'the Attempts', pit: 'the Pit', orchard: 'the Orchard', body: 'Somebody' };
/** Machines on each leg, from the first node to the second. `t` marks a throw to the next one. */
const LEGS: { a: Node; b: Node; h: [number, number, 't'?][] }[] = [
  { a: 'station', b: 'stacks', h: [[-80, -42], [-124, -72]] },
  { a: 'stacks', b: 'body', h: [[-142, -92, 't'], [-122, -222], [-98, -272]] },
  { a: 'attempts', b: 'stacks', h: [[-300, 52], [-246, 18, 't'], [-172, -36]] },
  { a: 'pit', b: 'station', h: [[338, -40], [286, -22, 't'], [170, -30], [118, 20], [72, 76], [36, 126, 't'], [-56, 110], [-66, 58], [-68, 6]] },
  { a: 'orchard', b: 'station', h: [[84, 174], [38, 168, 't'], [-60, 160], [-104, 118], [-108, 60], [-98, 4]] },
];
interface H { base: Vector3; yaw: number; hop: boolean; turn: number }
interface Leg { a: Node; b: Node; hs: H[]; pts: Vector3[] }
interface Seg { h: H | null; a: Vector3; b: Vector3; t: number; side: number }
interface Trip { segs: Seg[]; t: number; total: number; obj: Object3D | null; player: boolean; done?: () => void; from: Node; to: Node; yaw: number }

export async function build(w: World): Promise<Built & { post: Post }> {
  const { ctx } = w, r = rng('handlers'), ground = (x: number, z: number) => height(x, z);
  for (const n in PLATE) { const p = PLATE[n as Node]; if (n !== 'pit') p[1] = ground(p[0], p[2]); } const plateV = (n: Node) => V(...PLATE[n]).setY(PLATE[n][1] + 0.35);
  const all: H[] = [], legs: Leg[] = LEGS.map((l) => {
    const hs = l.h.map(([x, z, t]) => { const h: H = { base: V(x, ground(x, z), z), yaw: 0, hop: t === 't', turn: 0 }; all.push(h); return h; }), pts = [plateV(l.a)];
    for (let i = 0; i < hs.length - 1; i++) { const p = hs[i].base, q = hs[i + 1].base, m = p.clone().lerp(q, 0.5); m.y = Math.max(p.y, q.y) + SHO + 5; pts.push(m); } pts.push(plateV(l.b)); hs.forEach((h, i) => { const d = pts[i + 1].clone().sub(pts[i]); h.yaw = h.turn = Math.atan2(d.x, d.z); }); return { a: l.a, b: l.b, hs, pts };
  });
  /** The way a palm goes round its own machine: out to one side, in a sweep. */
  const swing = (h: H, a: Vector3, b: Vector3, side: number, f: number, o: Vector3) => {
    const x = h.base.x, z = h.base.z, a0 = Math.atan2(a.z - z, a.x - x); let da = Math.atan2(b.z - z, b.x - x) - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; if (Math.abs(da) > 1.2 && Math.sign(da) !== side) da += side * Math.PI * 2; if (Math.abs(da) > 4.6) da -= Math.sign(da) * Math.PI * 2;
    const e = f * f * (3 - 2 * f), ra = Math.hypot(a.x - x, a.z - z), rb = Math.hypot(b.x - x, b.z - z), ar = Math.sin(e * Math.PI), rr = (ra + (rb - ra) * e) * (1 - ar) + ar * Math.min(27, Math.max(20, (ra + rb) / 2)), an = a0 + da * e, top = h.base.y + SHO + 7; return o.set(x + Math.cos(an) * rr, (a.y + (b.y - a.y) * e) * (1 - ar) + ar * Math.max(top, (a.y + b.y) / 2), z + Math.sin(an) * rr);
  };
  /** A throw goes from this one's reach to the next one's, over the gap. */
  const tossA = (h: H, n: H) => { const d = n.base.clone().sub(h.base).setY(0).normalize(); return h.base.clone().addScaledVector(d, 24).setY(h.base.y + SHO + 14); }, tossB = (h: H, n: H) => { const d = h.base.clone().sub(n.base).setY(0).normalize(); return n.base.clone().addScaledVector(d, 25).setY(n.base.y + SHO + 9); };
  const segsOf = (l: Leg, back: boolean, side: number): Seg[] => {
    const o: Seg[] = [], n = l.hs.length; for (let i = 0; i < n; i++) { const k = back ? n - 1 - i : i, h = l.hs[k], nx = l.hs[back ? k - 1 : k + 1], pv = l.hs[back ? k + 1 : k - 1], thrown = nx && (back ? nx.hop : h.hop), caught = pv && (back ? h.hop : pv.hop); const a = caught ? tossB(pv, h) : l.pts[back ? k + 1 : k], b = thrown ? tossA(h, nx) : l.pts[back ? k : k + 1]; const s = back ? -side : side;
      let len = 0; const p = V(0, 0, 0), q = a.clone(); for (let j = 1; j <= 12; j++) { swing(h, a, b, s, j / 12, p); len += p.distanceTo(q); q.copy(p); } o.push({ h, a, b, t: Math.max(3.6, len / 17), side: s }); if (thrown) { const c = tossB(h, nx); o.push({ h: null, a: b, b: c, t: 1.5 + b.distanceTo(c) / 46, side: 1 }); } }
    return o;
  };
  const flight = (s: Seg, f: number, o: Vector3) => { const T = s.t, g = 9.5; o.lerpVectors(s.a, s.b, f); o.y += 0.5 * g * T * T * f * (1 - f); return o; };
  const locate = (segs: Seg[], t: number, o: Vector3) => { for (let i = 0; i < segs.length; i++) { const s = segs[i]; if (t <= s.t || i === segs.length - 1) { const f = clamp(t / s.t); if (s.h) swing(s.h, s.a, s.b, s.side, f, o); else flight(s, f, o); return i; } t -= s.t; } return 0; };

  // Bodies. One instanced mesh per moving part, for every Handler in the world.
  const mat = ctx.stream.share(painted()), n = all.length, fine = ctx.quality === 'high', k = fine ? 0.68 : 0.6, eyeM = ctx.stream.share(glow(PAL.signal, 2.6));
  const shell = (prof: [number, number][], y0: number, nu: number, nv: number, cols: readonly string[], miss = 0) => plates((u, v, o) => { const q = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(q)), f = q - i, rr = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, y = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f, a = u * 6.28318; o.set(Math.cos(a) * rr, y0 + y, -Math.sin(a) * rr); }, { nu: Math.round(nu * k), nv, wrap: true, colors: cols, missing: miss, thick: 0.2, lift: 0.08 }, r);
  const legG: BufferGeometry[] = [], coat = [PAL.cream, PAL.cream, PAL.white, '#e8d3b0']; for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283 + 0.5, c = Math.cos(a), s = Math.sin(a); legG.push(tube([[c * 1.6, 15.5, s * 1.6], [c * 5.2, 13, s * 5.2], [c * 6.4, 6, s * 6.4], [c * 8, 0.4, s * 8]], 0.72, i ? PAL.powder : PAL.mint, 8, 14), at(lathe([[2.2, -1.5], [2.3, 0.2], [1.3, 0.9], [0.6, 1.5]], 12, PAL.butter), c * 8, 0, s * 8), at(new SphereGeometry(1.15, 10, 8), c * 5.4, 12.6, s * 5.4), beamGeo([c * 6.2, 6.4, s * 6.2], [c * 1, 12.5, s * 1], 0.3, PAL.steel)); }
  legG.push(at(drum(2.4, 2.2, PAL.steel, 16), 0, 15, 0)); const lower = merge(legG);
  const upG: BufferGeometry[] = [shell([[2.2, 0], [4.2, 1.6], [4.9, 4.4], [4.2, 7.4], [2.4, 9.4]], 16, 20, 7, coat, 0.03), at(drum(5.05, 0.7, PAL.signal, 20), 0, 19, 0), beamGeo([-6.6, SHO - 1.5, 0], [6.6, SHO - 1.5, 0], 1.5, PAL.steel), at(new SphereGeometry(1.7, 12, 10), -6.4, SHO - 1.4, 0), at(new SphereGeometry(1.7, 12, 10), 6.4, SHO - 1.4, 0), tube([[0, 25, 0], [0, 27.6, 0.4], [0, 29.6, 1.6]], 0.65, PAL.steel, 7, 8), at(rbox(1.6, 2.4, 0.3, 0.1, PAL.white), 1.7, 21, 4.7, 0.36), at(rbox(1, 0.2, 0.32, 0.05, PAL.ink), 1.7, 21.5, 4.75, 0.36), at(rbox(1, 0.2, 0.32, 0.05, PAL.ink), 1.7, 20.9, 4.75, 0.36)]; const upper = merge(upG);
  const headG = merge([shell([[0.9, -1.9], [2.7, -1.3], [3.1, 0], [2.3, 1.7], [0.6, 2.5]], 0, 14, 4, [PAL.mint, PAL.mint, PAL.powder]), at(lathe([[2.1, -0.3], [2.25, 0.5], [1.9, 1.5]], 16, PAL.cream), 0, 0.2, 2.2, 0, 1, Math.PI / 2), tube([[-1.6, 1.6, 0], [-2.6, 3.4, -0.6], [-2.3, 4.8, -1.3]], 0.13, PAL.brick, 5, 7), tube([[1.6, 1.6, 0], [2.6, 3.4, -0.6], [2.3, 4.8, -1.3]], 0.13, PAL.brick, 5, 7)]), eyeG = at(new SphereGeometry(1.75, 16, 8, 0, 6.2832, 0, 0.95), 0, 0.2, 2.35, 0, 1, Math.PI / 2);
  const armTube = (l: number, a: number, b: number, c1: string, c2: string) => { const g = [lathe([[0.2, 0], [a, 0.6], [a * 1.1, 2.4], [b, l * 0.55], [b * 0.92, l - 1.6], [b * 1.25, l - 0.4], [0.2, l + 0.7]], 8, c1), at(drum(a * 1.16, 0.7, c2, 9), 0, 2.6, 0), at(drum(b * 1.12, 0.5, c2, 9), 0, l * 0.6, 0), tube([[a + 0.5, 1.6, 0], [b + 1, l * 0.45, 0], [b + 0.35, l - 1.8, 0]], 0.17, PAL.brick, 4, 6)]; g.forEach((q) => q.rotateX(Math.PI / 2)); return merge(g); };
  const a1 = armTube(L1, 1.75, 1.15, PAL.powder, PAL.cream), a2 = armTube(L2 - 1.2, 1.35, 0.95, PAL.cream, PAL.mint);
  // The palm: a padded dish and five fingers that never quite close. Origin where a parcel sits.
  const palmG: BufferGeometry[] = [at(lathe([[0.4, -1.5], [2, -1.35], [3, -0.7], [3.15, -0.1], [2.7, -0.02], [0.02, -0.1]], 14, PAL.cream), 0, 0, 0), at(drum(2.45, 0.1, PAL.rose, 14), 0, -0.05, 0), at(new SphereGeometry(1.05, 10, 8), 0, -1.8, 0)]; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.3, c = Math.cos(a), s = Math.sin(a); palmG.push(tube([[c * 2.6, -0.7, s * 2.6], [c * 4, 0.1, s * 4], [c * 4.4, 1.3, s * 4.4], [c * 3.9, 2.1, s * 3.9]], 0.34, i ? PAL.mint : PAL.powder, 6, 7), at(new SphereGeometry(0.4, 6, 4), c * 3.9, 2.1, s * 3.9)); } const palm = merge(palmG);
  const inst = (g: BufferGeometry, m: typeof mat | typeof eyeM, count: number) => { const im = new InstancedMesh(g, m, count); im.frustumCulled = false; im.castShadow = fine; im.receiveShadow = true; ctx.add(im); return im; };
  const iLow = inst(lower, mat, n), iUp = inst(upper, mat, n), iHead = inst(headG, mat, n), iEye = inst(eyeG, eyeM, n), i1 = inst(a1, mat, n * 2), i2 = inst(a2, mat, n * 2), iPalm = inst(palm, mat, n * 2); iEye.castShadow = iHead.castShadow = iPalm.castShadow = false;
  const M = new Matrix4(), M2 = new Matrix4(), s1 = V(0, 0, 0), e1 = V(0, 0, 0), p1 = V(0, 0, 0), wr = V(0, 0, 0), bend = V(0, 0, 0), look = V(0, 0, 0);
  const foot = ctx.stream.share(new SphereGeometry(2.3, 8, 6)); all.forEach((h, i) => { M.makeRotationY(h.yaw).setPosition(h.base); iLow.setMatrixAt(i, M); for (let q = 0; q < 3; q++) { const a = (q / 3) * 6.283 + 0.5; M2.makeTranslation(V(Math.cos(a) * 8, 0, Math.sin(a) * 8).applyMatrix4(M)); ctx.physics.addGeometry(foot, M2, { tag: 'metal' }); } }); iLow.computeBoundingSphere(); await ctx.breathe();

  // Crates that never stop.
  const crateG = merge([rbox(2.4, 2, 2.4, 0.12, PAL.butter), at(rbox(2.5, 0.3, 2.5, 0.05, PAL.brick), 0, 0.55, 0), at(rbox(2.5, 0.3, 2.5, 0.05, PAL.brick), 0, -0.55, 0), at(rbox(0.9, 0.9, 0.1, 0.04, PAL.white), 0.2, 0, 1.23), at(rbox(1.2, 0.5, 1.2, 0.2, PAL.mint), 0, 1.2, 0)]); crateG.translate(0, 1, 0);
  const T = 11, crateSegs = legs.map((l) => { const segs = segsOf(l, false, 1).map((s) => ({ ...s, a: s.a.clone(), b: s.b.clone() })); const plate = (p: Vector3, d: Vector3) => p.add(d); plate(segs[0].a, V(0, 0, 0)); return segs; });
  // Every carry lasts half a turn of the clock and every return the other half, so palms always meet.
  crateSegs.forEach((segs) => segs.forEach((s) => { s.t = s.h ? T / 2 : T / 2; })); const crates = inst(crateG, mat, crateSegs.reduce((q, s) => q + Math.ceil(s.length / 2) + 1, 0)); const cm: { segs: Seg[]; off: number; seed: number }[] = []; for (const segs of crateSegs) { const c = Math.ceil(segs.length / 2) + 1; for (let i = 0; i < c; i++) cm.push({ segs, off: i * T, seed: cm.length }); }
  const crateAt = new Map<H, { segs: Seg[]; i: number }>(); crateSegs.forEach((segs) => segs.forEach((s, i) => { if (s.h) crateAt.set(s.h, { segs, i }); }));

  // Plates and signposts.
  const post: { n: Node; to: Node }[] = [], plateG: BufferGeometry[] = [], signs: { p: Vector3; yaw: number; to: Node; go: () => void }[] = []; const near = (x: Node): Node[] => (['station', 'stacks', 'body', 'attempts', 'pit', 'orchard'] as Node[]).filter((q) => q !== x); void post;
  for (const key in PLATE) { const nn = key as Node, p = plateV(nn); plateG.push(at(lathe([[0, 0.02], [4.4, 0.02], [4.7, -0.1], [5.1, -0.9]], 36, PAL.signal), p.x, p.y, p.z), at(drum(3.2, 0.06, PAL.cream, 32), p.x, p.y + 0.02, p.z), at(drum(2.7, 0.08, PAL.signal, 32), p.x, p.y + 0.02, p.z)); for (const [dx, dz, ry] of [[-0.55, 0, 0.6], [0.55, 0, -0.6]]) plateG.push(at(rbox(0.22, 0.08, 2.1, 0.03, PAL.ink), p.x + dx, p.y + 0.06, p.z + dz, ry)); // an arrow: this way up
    near(nn).forEach((to, i) => { const a = (nn === 'pit' ? 2.2 : nn === 'body' ? 0.2 : 0.4) + i * 0.62, q = V(p.x + Math.cos(a) * 5.7, p.y, p.z + Math.sin(a) * 5.7), yaw = Math.atan2(p.x - q.x, p.z - q.z); plateG.push(at(drum(0.09, 2.4, PAL.teal, 7), q.x, q.y + 0.6, q.z)); signs.push({ p: q, yaw, to, go: () => sendPlayer(nn, to) }); }); }
  const plateM = new Mesh(merge(plateG), mat); plateM.receiveShadow = true; ctx.solid(plateM, { tag: 'metal' });
  { const tw = 256, all2 = drawTexture(tw, 64 * 6, (c) => { (['station', 'stacks', 'body', 'attempts', 'pit', 'orchard'] as Node[]).forEach((nn, i) => { c.fillStyle = nn === 'body' ? PAL.signal : PAL.cream; c.fillRect(0, i * 64, tw, 64); c.strokeStyle = PAL.ink; c.lineWidth = 3; c.strokeRect(5, i * 64 + 5, tw - 10, 54); c.fillStyle = PAL.ink; c.font = '600 27px Georgia, serif'; c.textBaseline = 'middle'; c.fillText(NAMES[nn].replace(/^the /, '').replace(/^./, (x) => x.toUpperCase()), 58, i * 64 + 34); c.beginPath(); c.moveTo(20, i * 64 + 32); c.lineTo(44, i * 64 + 18); c.lineTo(44, i * 64 + 46); c.fill(); }); });
    const order: Node[] = ['station', 'stacks', 'body', 'attempts', 'pit', 'orchard'], tm = ctx.stream.share(new MeshLambertMaterial({ map: all2, emissiveMap: all2, emissive: '#ffffff', emissiveIntensity: 0.28 })), g = new Group(); for (const nn of order) { const mine = signs.filter((s) => s.to === nn), pg = new Mesh().geometry; void pg; const geo = rbox(1.7, 0.42, 0.07, 0.02), ps = geo.getAttribute('position'), uv = new Float32Array(ps.count * 2), row = order.indexOf(nn); for (let i = 0; i < ps.count; i++) { uv[i * 2] = clamp(ps.getX(i) / 1.7 + 0.5, 0.01, 0.99); uv[i * 2 + 1] = 1 - (row + clamp(0.5 - ps.getY(i) / 0.42, 0.02, 0.98)) / 6; } geo.setAttribute('uv', new (ps.constructor as new (a: Float32Array, n: number) => never)(uv, 2)); const im = new InstancedMesh(geo, tm, mine.length); mine.forEach((s, i) => im.setMatrixAt(i, M.makeRotationY(s.yaw).setPosition(s.p.x, s.p.y + 1.65, s.p.z))); im.computeBoundingSphere(); g.add(im); } ctx.add(g); }
  for (const s of signs) ctx.interact({ at: s.p.clone().setY(s.p.y + 1.4), radius: 2.7, label: `Post yourself to ${NAMES[s.to]}`, enabled: () => !trips.some((t) => t.player), use: s.go });

  // Post.
  let handsOff = 0, lastYaw = 0, lastPitch = 0; const trips: Trip[] = [], ride = V(0, 0, 0), last = V(0, 0, 0), sfx = ctx.audio;
  const route = (from: Node, to: Node): Seg[] => { const seen = new Map<Node, { p: Node; l: Leg; back: boolean }>(), q: Node[] = [from]; while (q.length) { const c = q.shift()!; if (c === to) break; for (const l of legs) { const o = l.a === c ? l.b : l.b === c ? l.a : null; if (o && o !== from && !seen.has(o)) { seen.set(o, { p: c, l, back: l.b === c }); q.push(o); } } } const parts: Seg[][] = []; let c = to; while (c !== from) { const s = seen.get(c)!; parts.unshift(segsOf(s.l, s.back, -1)); c = s.p; }
    for (let i = 0; i < parts.length - 1; i++) { const A = parts[i].at(-1)!, B = parts[i + 1][0], hi = V(A.b.x, A.b.y + SHO + 2, A.b.z); A.b = hi; B.a = hi; } return parts.flat(); };
  const chime = (p: Vector3, hi: number) => { const s = sfx.now; sfx.fm(midi(64 + hi), { at: s, gain: 0.1, dur: 1.4, ratio: 2, index: 1, to: sfx.sfx, reverb: 0.4 }); sfx.hit({ at: s, cutoff: 260, gain: 0.25, dur: 0.18 }); void p; };
  const begin = (from: Node, to: Node, obj: Object3D | null, player: boolean, done?: () => void) => { const segs = route(from, to), wait = trips.reduce((q, t) => Math.max(q, 9 - t.t), 0); trips.push({ segs, t: -Math.max(player ? 1.6 : 1.2, wait), total: segs.reduce((q, s) => q + s.t, 0), obj, player, done, from, to, yaw: 0 }); };
  function sendPlayer(from: Node, to: Node) { if (trips.some((t) => t.player)) return; const p = plateV(from); ctx.player.teleport(p); const s = route(from, to)[0]; ctx.player.lookAt(s.h!.base.clone().setY(s.h!.base.y + SHO - 4)); handsOff = 2.5; ctx.player.frozen = true; begin(from, to, null, true); chime(p, 0); if (!ctx.save.get('posted', false)) { ctx.save.set('posted', true); ctx.hud.note('Please hold still. You are being handled.'); } }
  const api: Post = { riding: () => trips.some((t) => t.player), sendPlayer, send(obj, from, done) { obj.position.copy(plateV(from)); ctx.add(obj); begin(from, 'body', obj, false, done); } };

  const reachOf = all.map(() => ({ c: V(0, 0, 0), m: V(0, 0, 0), busy: 0 })), idle = V(0, 0, 0), foc = V(0, 0, 0); let clockT = 0, lastSeg = -1, whoosh = 0;
  all.forEach((h, i) => { reachOf[i].c.copy(h.base).add(V(8, SHO, 8)); reachOf[i].m.copy(h.base).add(V(-8, SHO, 8)); });
  const put = (i: number, arm: number, h: H, target: Vector3, sway: number) => {
    const side = arm ? 1 : -1, sh = h.turn; s1.set(side * 6.4, SHO - 1.4, 0).applyAxisAngle(UP, sh).add(h.base); wr.copy(target).y -= 2.3; bend.set(side * Math.cos(sh) * 0.9, 0.75 + sway * 0.05, -side * Math.sin(sh) * 0.9); elbow(s1, wr, L1, L2, bend, e1); const id = i * 2 + arm; i1.setMatrixAt(id, bone(s1, e1, UP, M)); p1.copy(wr).sub(e1); const l = p1.length(); p1.normalize(); bone(e1, wr, UP, M); M.scale(M2V.set(1, 1, l / (L2 - 0.5))); i2.setMatrixAt(id, M); M.makeRotationY(Math.atan2(p1.x, p1.z)).setPosition(target); iPalm.setMatrixAt(id, M);
  }; const M2V = V(1, 1, 1);
  const tick = (dt: number, t: number, player: Vector3) => {
    clockT = t; let cs = 0; for (const c of cm) { const total = c.segs.length * (T / 2), span = Math.ceil(c.segs.length / 2 + 1) * T, q = (clockT + c.off) % span; const on = q < total; if (on) { locate(c.segs, q, ride); M.makeRotationY(ride.x * 0.02 + c.seed).setPosition(ride); } else M.makeScale(0, 0, 0); crates.setMatrixAt(cs++, M); } crates.instanceMatrix.needsUpdate = true;
    // Post: things and people in transit.
    for (const r0 of reachOf) r0.busy = Math.max(0, r0.busy - dt);
    for (let i = trips.length - 1; i >= 0; i--) {
      const tr = trips[i]; tr.t += dt; const first = tr.segs[0]; if (tr.t < 0) { const hi = all.indexOf(first.h!); reachOf[hi].busy = 1; p1.copy(first.a); p1.y += -tr.t * 0.4 > 0.2 ? Math.min(9, -tr.t * 7) : 0; reachOf[hi].m.x = damp(reachOf[hi].m.x, first.a.x, 4, dt); reachOf[hi].m.y = damp(reachOf[hi].m.y, first.a.y - 0.4, 3, dt); reachOf[hi].m.z = damp(reachOf[hi].m.z, first.a.z, 4, dt); if (tr.player) ctx.player.position.copy(first.a); continue; }
      const si = locate(tr.segs, tr.t, ride), s = tr.segs[si]; if (s.h) { const q = reachOf[all.indexOf(s.h)]; q.m.copy(ride); q.busy = 1; }
      // The next one gets its hand there early.
      const nx = tr.segs[si + 1]?.h ? tr.segs[si + 1] : tr.segs[si + 2]; if (nx?.h) { const q = reachOf[all.indexOf(nx.h)]; q.busy = 1; for (const ax of ['x', 'y', 'z'] as const) q.m[ax] = damp(q.m[ax], nx.a[ax] - (ax === 'y' ? 0.6 : 0), 2.6, dt); }
      if (tr.obj) { tr.obj.position.copy(ride); tr.obj.rotation.y += dt * 0.4; }
      if (tr.player) { // The view leans toward where you are going, unless you are looking for yourself.
        if (Math.abs(ctx.player.yaw - lastYaw) + Math.abs(ctx.player.pitch - lastPitch) > 0.0004) handsOff = 2.6; else handsOff -= dt;
        if (handsOff <= 0) { const f = 1 - Math.exp(-0.9 * dt); locate(tr.segs, Math.min(tr.total, tr.t + 3.2), look); look.y -= 5; look.sub(ride); let dy = Math.atan2(-look.x, -look.z) - ctx.player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); ctx.player.yaw += dy * f; ctx.player.pitch += (clamp(Math.atan2(look.y, Math.hypot(look.x, look.z)), -0.45, 0.25) - ctx.player.pitch) * f; }
        lastYaw = ctx.player.yaw; lastPitch = ctx.player.pitch; ctx.player.position.copy(ride); ctx.player.velocity.set(0, 0, 0); if (si !== lastSeg) { if (lastSeg >= 0) { chime(ride, [0, 3, 10, 7][si % 4]); if (!s.h) { sfx.hit({ cutoff: 500, dur: 1.6, attack: 0.5, gain: 0.35, q: 0.5 }); } } lastSeg = si; } whoosh += dt; }
      if (tr.t >= tr.total) { trips.splice(i, 1); if (tr.obj) { tr.obj.removeFromParent(); tr.obj.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); }); } if (tr.player) { lastSeg = -1; ctx.player.frozen = false; ctx.player.teleport(plateV(tr.to), tr.to === 'station' ? [-50, 60, -400] : tr.to === 'body' ? [-50, 26, -400] : [tr.to === 'pit' ? 356 : tr.to === 'attempts' ? -420 : tr.to === 'orchard' ? 150 : -200, plateV(tr.to).y + 9, tr.to === 'pit' ? -112 : tr.to === 'attempts' ? 140 : tr.to === 'orchard' ? 230 : -112]); chime(ride, 12); } tr.done?.(); }
    }
    for (let i = 0; i < n; i++) {
      const h = all[i], q = reachOf[i], c = crateAt.get(h)!, seg = c.segs[c.i], total = Math.ceil(c.segs.length / 2 + 1) * T; void total; const ph = (((clockT - c.i * (T / 2)) % T) + T) % T; // carrying for the first half, going back for more in the second
      if (ph < T / 2) swing(h, seg.a, seg.b, 1, ph / (T / 2), q.c); else { swing(h, seg.b, seg.a, -1, (ph - T / 2) / (T / 2), q.c); q.c.y -= 5 * Math.sin(((ph - T / 2) / (T / 2)) * Math.PI); }
      const b = q.busy > 0; if (!b) { const s = Math.sin(t * 0.5 + i); idle.set(-9, SHO - 9 + s * 1.2, 13 + Math.cos(t * 0.37 + i) * 1.5).applyAxisAngle(UP, h.turn).add(h.base); for (const ax of ['x', 'y', 'z'] as const) q.m[ax] = damp(q.m[ax], idle[ax], 1.4, dt); }
      look.copy(b ? q.m : q.c).sub(h.base); const wantY = Math.atan2(look.x, look.z); let d = wantY - h.turn; while (d > Math.PI) d -= 6.28318; while (d < -Math.PI) d += 6.28318; h.turn += clamp(d * 0.9, -1.1, 1.1) * dt * (b ? 1.6 : 1);
      put(i, 1, h, q.c, Math.sin(t + i)); put(i, 0, h, q.m, Math.sin(t * 0.8 + i)); M.makeRotationY(h.turn).setPosition(h.base.x, h.base.y + Math.sin(t * 1.1 + i) * 0.12, h.base.z); iUp.setMatrixAt(i, M);
      foc.copy(player.distanceTo(h.base) < 75 ? player : b ? q.m : q.c); p1.set(0, 30.6, 2.2).applyAxisAngle(UP, h.turn).add(h.base); bone(p1, foc, UP, M); iHead.setMatrixAt(i, M); iEye.setMatrixAt(i, M);
    }
    for (const im of [iUp, iHead, iEye, i1, i2, iPalm]) im.instanceMatrix.needsUpdate = true;
  }; tick(0.01, 0, V(0, 0, 0)); void matte; void smooth; void HANDOFF; void whoosh; void last;
  return { post: api, update: tick };
}
