/** The Quarry of Voices: a groove cut down through three hundred winters of sound. */
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, IcosahedronGeometry, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { at, fbm3, merge, paint, rng, scatter, smooth, type WorldContext } from '../../src/core';
import { PIT, STAIR, height } from './layout';
import { iceMat, plainMat } from './ice';
import { Kit, rock } from './parts';
import { waveform, type Voices } from './voices';
import type { Lamp } from './town';

/** Colour of the layer at a depth: new sound is pale, old sound is dark and warm. */
const LAYERS = ['#c4d9f4', '#8fc8ea', '#4fa6d8', '#3f7fd0', '#5a62cc', '#8a58c0', '#b4549c', '#d8606a', '#ea8a4e', '#f6b45a'].map((c) => new Color(c));
export function layer(d: number, out: Color) { const x = Math.max(0, Math.min(8.999, (d / PIT.depth) * 9)), i = Math.floor(x); return out.copy(LAYERS[i]).lerp(LAYERS[i + 1], smooth(0.35, 0.65, x - i)); }
const CA = -STAIR.a + 0.75;
export function buildQuarry(ctx: WorldContext, voices: Voices, lamps: Lamp[], onVerse: () => void) {
  const ice = ctx.stream.share(iceMat({ inner: 0.75, rim: 1.2, seam: 0.9, flatShading: true })), wood = ctx.stream.share(plainMat()), floor = PIT.rim - PIT.depth, forms = [0, 1, 2].map((i) => ctx.stream.share(paint(waveform(i * 7 + 60, 3.4, 0.95, 7), '#ffffff'))), W = (r: number, a: number, y: number) => new Vector3(PIT.x + Math.cos(a) * r, y, PIT.z + Math.sin(a) * r);
  // Old sounds still in the walls.
  ctx.stream.region([PIT.x, PIT.rim, PIT.z], 420, async (c) => {
    const r = rng('strata'), sets: Parameters<typeof scatter>[2][] = [[], [], []], q = new Quaternion(), col = new Color(), count = Math.round(300 * (0.4 + 0.6 * ctx.density)); for (let i = 0; i < count; i++) { const a = r() * Math.PI * 2, t = r.range(0.4, 9.1), rr = PIT.r - (Math.floor(t - a / (Math.PI * 2)) + a / (Math.PI * 2) + 0.985) * 12; if (rr < PIT.floor + 3 || rr > PIT.r - 2) continue; if (Math.abs(((a - STAIR.a + 9.42478) % 6.28318) - 3.14159) < 4.2 / rr + 0.02) continue; const d = PIT.rim - height(PIT.x + Math.cos(a) * (rr + 1.2), PIT.z + Math.sin(a) * (rr + 1.2)), y = PIT.rim - d - r.range(1.5, 7.2); q.setFromAxisAngle(new Vector3(0, 1, 0), -a + r.range(-0.7, 0.7)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), r.range(-0.35, 0.35))); layer(PIT.rim - y, col).multiplyScalar(r.range(0.8, 1.5)); sets[i % 3].push({ p: W(rr + 0.7, a, y), q: q.clone(), s: r.range(0.55, 1.35), color: '#' + col.getHexString() }); }
    sets.forEach((s, i) => { const m = scatter(forms[i], ice, s, false); c.group.add(m); });
  });
  // The hoist: a sled on a cable, from the rim to the floor.
  const A = W(PIT.r + 7, CA, PIT.rim + 0.7), B = W(PIT.floor - 3, CA, floor + 0.75), path = (u: number, o = new Vector3()) => { o.lerpVectors(A, B, u); o.y += Math.sin(u * Math.PI) * 13; return o; };
  { const k = new Kit(), dark = '#7a5a4a', y0 = PIT.rim; const put = (p: Vector3, h: number) => { for (const s of [-1, 1]) { const x = p.x - Math.sin(CA) * s * 2.6, z = p.z + Math.cos(CA) * s * 2.6; k.cyl(0.32, 0.22, h, x, p.y - 2, z, dark, { seg: 6 }); } k.box(0.5, 0.5, 6.4, p.x, p.y + h - 2.6, p.z, dark, { ry: -CA, loose: true }); k.cyl(0.9, 0.9, 0.4, p.x, p.y + h - 2.6, p.z, '#6c7186', { seg: 14, rx: Math.PI / 2, ry: -CA + Math.PI / 2, loose: true }); }; put(W(PIT.r + 11, CA, y0), 13); put(W(PIT.floor - 6, CA, floor), 9);
    k.box(9, 0.5, 5.4, W(PIT.r + 12, CA, 0).x, y0 + 0.12, W(PIT.r + 12, CA, 0).z, '#5a4438', { ry: -CA }); const cable: Vector3[] = []; for (let i = 0; i <= 30; i++) cable.push(path(i / 30).add(new Vector3(0, 3.9, 0))); for (let i = 0; i < 30; i++) { const a = cable[i], b = cable[i + 1], m = a.clone().add(b).multiplyScalar(0.5), d = b.clone().sub(a); for (const s of [-0.9, 0.9]) { const g = at(new ConeGeometry(0.05, d.length(), 3), 0, 0, 0); g.applyMatrix4(new Matrix4().compose(m, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1))); g.translate(-Math.sin(CA) * s, 0, Math.cos(CA) * s); k.add(paint(g, '#8f97b4'), true); } }
    // Work huts and spoil on the rim; stacked crates of cut sound that no train came for.
    const r = rng(31); for (let i = 0; i < 26; i++) { const a = r.range(-0.9, 0.9) - 0.1, rr = PIT.r + r.range(9, 26); if (Math.abs(a - STAIR.a) < 0.09 || Math.abs(a - CA) < 0.1) continue; const p = W(rr, a, 0), y = height(p.x, p.z); k.box(1.5, 1.1, 1.5, p.x, y - 0.1, p.z, i % 2 ? '#6a4d38' : '#7a5b40', { ry: r() * 6 }); k.box(1.56, 0.1, 1.56, p.x, y + 0.5, p.z, '#20263c', { ry: 0, loose: true }); }
    const s = new Mesh(merge(k.solid), wood), l = new Mesh(merge(k.loose), wood); s.castShadow = true; ctx.solid(s, { tag: 'wood' }); ctx.add(l);
  }
  const sk = new Kit(); sk.box(3.6, 0.3, 3.6, 0, -0.3, 0, '#6a4c38'); for (const x of [-1, 1]) for (const z of [-1, 1]) sk.box(0.12, 3.9, 0.12, x * 1.65, 0, z * 1.65, '#5a4a4a', { loose: true }); for (const s of [-1, 1]) sk.box(3.4, 0.09, 0.09, 0, 1.05, s * 1.68, '#8a6a4c').box(3.5, 0.14, 0.14, 0, 3.8, s * 1.68, '#5a4a4a', { loose: true }); sk.box(0.3, 0.4, 0.3, 0, 3.1, 0, '#ffbd6a', { lit: true });
  const sled = new Mesh(merge([...sk.solid, ...sk.loose, ...sk.lit]), wood); sled.rotation.y = -CA; sled.castShadow = true; let u = 0, goal = 0; sled.position.copy(A); ctx.solid(sled, { moving: true, tag: 'wood' }); const sledLamp: Lamp = { p: sled.position.clone(), c: '#ffb464' }; lamps.push(sledLamp);
  ctx.interact({ at: sled, radius: 4.2, label: () => (u < 0.5 ? 'Ride down' : 'Ride up'), enabled: () => u === goal, use() { goal = u < 0.5 ? 1 : 0; ctx.audio.hit({ cutoff: 300, dur: 0.5, gain: 0.5 }); } });
  for (const [p, v, s] of [[W(PIT.r + 14, CA + 0.03, PIT.rim + 1.4), 0, 'Send for the sled'], [W(PIT.floor - 8, CA + 0.05, floor + 1.2), 1, 'Send for the sled']] as const) ctx.interact({ at: p, radius: 4, label: s, enabled: () => u === goal && Math.abs(u - v) > 0.5, use() { goal = v; } });

  // The geode at the bottom, round the oldest sound of all.
  const R = 16.5, open = STAIR.a, gap = (a: number) => Math.abs(((a - open + 9.42478) % 6.28318) - 3.14159);
  /** Half a hollow stone: a lumpy ball without its bottom, broken open towards the stair. */
  const shell = (rad: number, amp: number, inside: boolean) => {
    const g0 = rock(new IcosahedronGeometry(rad, 5), amp, 0.16, 12, inside ? '#7a3f7e' : '#2c2540', inside ? '#ff9a5a' : '#7d6f9c').toNonIndexed(), P = g0.getAttribute('position'), Q = g0.getAttribute('color'), p: number[] = [], c: number[] = [];
    for (let i = 0; i < P.count; i += 3) { let cut = false, low = true; for (let j = i; j < i + 3; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j); if (gap(Math.atan2(z, x)) < 0.27 + 0.12 * fbm3(x, y, z, 2, 3) && y < 6.5) cut = true; if (y > -5) low = false; } if (cut || low) continue; for (const j of inside ? [i, i + 2, i + 1] : [i, i + 1, i + 2]) { p.push(P.getX(j), P.getY(j), P.getZ(j)); c.push(Q.getX(j), Q.getY(j), Q.getZ(j)); } }
    g0.dispose(); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals(); return g;
  };
  const geode = new Mesh(shell(R, 2.6, false), wood), lining = new Mesh(shell(R - 1.6, 2.2, true), ice); for (const m of [geode, lining]) { m.position.set(PIT.x, floor + 1.5, PIT.z); ctx.solid(m, { tag: 'stone' }); }
  { const r = rng('geode'), parts: Parameters<typeof scatter>[2] = [], cry = paint(at(merge([at(new ConeGeometry(0.5, 1.2, 6), 0, 3.1, 0), at(new ConeGeometry(0.5, 2.5, 6, 1, true).rotateX(Math.PI), 0, 1.25, 0)]), 0, 0, 0), '#ffffff'); for (let i = 0; i < 230; i++) { const y = r.range(-0.05, 1), a = r() * 6.283, s = Math.sqrt(1 - y * y); if (gap(a) < 0.5 && y < 0.6) continue; const dir = new Vector3(Math.cos(a) * s, y, Math.sin(a) * s), p = dir.clone().multiplyScalar(R - 0.1).add(new Vector3(PIT.x, floor + 1.5, PIT.z)); if (p.y < floor + 0.4) continue; const inw = dir.clone().negate().add(new Vector3(r.range(-0.3, 0.3), r.range(-0.3, 0.3), r.range(-0.3, 0.3))).normalize(); parts.push({ p, q: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), inw), s: [r.range(0.8, 2.6), r.range(0.7, 2.1), r.range(0.8, 2.6)], color: ['#ff9a4a', '#ff6f7a', '#c06af0', '#ffd08a'][r.int(0, 3)] }); } ctx.add(scatter(cry, ice, parts, false)); }
  lamps.push({ p: new Vector3(PIT.x, floor + 5, PIT.z), c: '#ff9a5a', r: 11 }, { p: W(PIT.r + 13, CA, PIT.rim + 4), c: '#ffb464' }, { p: W(PIT.r + 5, STAIR.a, PIT.rim + 3.4), c: '#ffb464' });
  voices.verse('pit', new Vector3(PIT.x, floor + 5.4, PIT.z), '#b07bff', 'The third verse. It is the oldest: they dug for it, and never knew it was theirs.', onVerse);
  ([['q1', 9, -0.2, 'saw', 'A saw, cutting somebody’s song out of the wall.'], ['q2', 34, 0.9, 'rain', 'Rain. Nobody alive here had ever heard it.'], ['q3', 58, 2.2, 'heart', 'Not a sound anyone made on purpose.'], ['q4', 82, 3.6, 'dog', 'A dog, from before there was a town.'], ['q5', 100, 4.6, 'fiddle', 'The other half of the tune.'], ['q6', 20, 2.9, 'laugh', 'Miners are funnier than you would think.']] as const).forEach(([id, inw, a, s, t]) => { const p = W(PIT.r - inw, a, 0); voices.add(id, [p.x, height(p.x, p.z) + 1.7, p.z], s, t); });
  // Stand still long enough and the bottom of the world has something to say.
  let still = 0, said = false; const c = new Vector3(PIT.x, floor, PIT.z);
  return { floor, sled, update(dt: number) {
    if (u !== goal) { u = goal > u ? Math.min(1, u + dt / 15) : Math.max(0, u - dt / 15); path(u * u * (3 - 2 * u), sled.position); sledLamp.p.copy(sled.position).setY(sled.position.y + 2.6); if (Math.random() < dt * 5) ctx.audio.fm(700 + Math.random() * 90, { dur: 0.2, ratio: 1.41, index: 2, gain: 0.03, to: ctx.audio.sfx, reverb: 0.5 }); }
    const p = ctx.player; if (!said && !ctx.game.inTrain && p.position.distanceTo(c) < 13 && Math.hypot(p.velocity.x, p.velocity.z) < 0.2) { still += dt; if (still > 9) { said = true; const a = ctx.audio, t = a.now; for (let i = 0; i < 7; i++) { a.note(48, { at: t + i * 1.25, dur: 0.16, type: 'sine', gain: 0.8, glide: 33, release: 0.3, to: a.sfx }); a.note(41, { at: t + 0.3 + i * 1.25, dur: 0.14, type: 'sine', gain: 0.55, glide: 30, release: 0.3, to: a.sfx }); } ctx.hud.note('Under the oldest sound there is another one. It is still going.', 8); ctx.secret('first', 'You kept still for the first sound'); } } else still = 0;
  } };
}
