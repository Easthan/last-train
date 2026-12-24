/** The fleet: wrecks locked in the glass, and the four that can be set free. */
import { BufferAttribute, BufferGeometry, Color, Euler, Group, Matrix4, Mesh, Vector3 } from 'three';
import { clamp, glow, lerp, noise3, painted, smooth } from '../../src/core';
import { drown } from './glass';
import { buildShip, LINES, loft, shipGeometry, solidShip, type Kind, type Rigged } from './hull';
import { floor, HEROES, PAL, surface, WRECKS, type P3 } from './layout';
import type { Kit, Part } from './parts';
import { add, Bag, dim, drive, ink, lp, mix, mul, type Steps } from './ship-bag';
import { Fleet, solidGeometry, way } from './ship-walk';

export interface Hero { group: Group; /** 0 trapped (heeled over, sunk in the glass, grey and furled) .. 1 awake */ set(k: number, t: number): void; deck: Vector3 /* local standing spot on deck */ }
export type HeroName = 'tern' | 'halcyon' | 'letter' | 'drowned';
export interface ShipsPart extends Part { heroes: Record<HeroName, Hero> }

/** How each hero lies while it is trapped. */
const TRAPPED: Record<HeroName, { kind: Kind; heel: number; pitch: number; sink: number; deck: [number, number] }> = {
  tern: { kind: 'smack', heel: 0.42, pitch: 0.12, sink: 0.35, deck: [0, 7] }, halcyon: { kind: 'barque', heel: -0.3, pitch: -0.08, sink: 1.9, deck: [0, 10.4] },
  letter: { kind: 'packet', heel: 0.34, pitch: 0.12, sink: 0.9, deck: [0, 13.4] }, drowned: { kind: 'ketch', heel: 1.22, pitch: 0.05, sink: -1.55, deck: [0, 1.95] },
};
/** All the sails of a ship as one mesh that can roll itself up, and the pennant. First morph: furled and grey. Second: a breath of wind. */
function* wakingSails(rig: Rigged): Steps<BufferGeometry> {
  const red = ink(PAL.wake), deep = dim(red, 0.62), grey = ink('#8d8f84'), full = new Bag(), roll = new Bag(), gust = new Bag(); full.age = roll.age = gust.age = 0.08;
  const sheet = (nx: number, ny: number, F: (u: number, v: number) => P3, R: (u: number, v: number) => P3, W: (u: number, v: number) => P3) => { let n = 0; const ck = (p: P3): P3 => { const u = (n++ % (nx + 1)) / nx; return mix(red, deep, clamp(0.25 + 0.5 * noise3(p[0] * 0.4, p[1] * 0.4, p[2] * 0.4, 2) + ((u * nx) % 2 < 1 ? 0.3 : 0))); }; full.grid(nx, ny, (i, j) => F(i / nx, j / ny), ck); n = 0; roll.grid(nx, ny, (i, j) => R(i / nx, j / ny), grey); gust.grid(nx, ny, (i, j) => W(i / nx, j / ny), ck); };
  for (const s of rig.sails) { yield;
    const w = Math.hypot(s.c[1][0] - s.c[0][0], s.c[1][1] - s.c[0][1], s.c[1][2] - s.c[0][2]), r = 0.08 + w * 0.018, P = (u: number, v: number, g: number): P3 => { const p = lp(lp(s.c[0], s.c[1], u), lp(s.c[3], s.c[2], u), v), k = Math.sin(u * 3.1416) * Math.sin(v * 2.55) + g * 0.16 * Math.sin(u * 5 + v * 4) * v; const q = add(p, mul(s.belly, k)); q[1] += 0.06 * w * Math.sin(u * 3.1416) * v * v; return q; };
    sheet(10, 9, (u, v) => P(u, v, 0), (u, v) => { const h = lp(s.c[0], s.c[1], u), a = v * 11, q = r * (1.1 - v * 0.5) * (0.6 + 0.5 * Math.abs(Math.sin(u * 12.5))); return add(h, [Math.cos(a) * q * (s.belly[0] ? 1 : 0), -r + Math.sin(a) * q, Math.cos(a) * q * (s.belly[0] ? 0 : 1)]); }, (u, v) => P(u, v, 1));
  }
  const p = rig.pennant, wave = (u: number, v: number, g: number): P3 => [p[0] + 0.5 * Math.sin(u * 5 + g * 2.4) * u, p[1] + 0.3 - v * 0.95 * (1 - u * 0.75) - u * 0.4, p[2] - u * 5.2]; sheet(10, 2, (u, v) => wave(u, v, 0), (u, v) => [p[0] + 0.1 * v + 0.05 * Math.sin(u * 9), p[1] + 0.2 - u * 3 - v * 0.2, p[2] - 0.12 - 0.12 * v], (u, v) => wave(u, v, 1));
  const g = full.geometry(), a = roll.geometry(), b = gust.geometry(); g.morphAttributes.position = [a.getAttribute('position') as BufferAttribute, b.getAttribute('position') as BufferAttribute]; g.morphAttributes.color = [a.getAttribute('color') as BufferAttribute, b.getAttribute('color') as BufferAttribute]; g.boundingSphere!.radius += 3; return g;
}

async function buildHero(kit: Kit, name: HeroName, fleet: Fleet): Promise<Hero> {
  const { ctx, mats } = kit, T = TRAPPED[name], l = LINES[T.kind], f = loft(l), H = HEROES[name], group = new Group(), body = new Group(); group.name = name; group.add(body); ctx.add(group);
  const [x, z] = H.at; group.position.set(x, name === 'drowned' ? floor(x, z) : surface(x, z), z); group.rotation.y = H.ry;
  const a = await drive(ctx, buildShip(T.kind, false, 'bare')); await ctx.breathe(); const far = (await drive(ctx, buildShip(T.kind, true, 'bare'))).hull.geometry(); await ctx.breathe();
  const mat = drown(painted(), mats.u), grey = new Color(name === 'drowned' ? '#b4c2b8' : '#7f8d87'), white = new Color('#ffffff'); fleet.add({ near: a.hull.geometry(), far, parent: body, mat });
  const sails = new Mesh(await drive(ctx, wakingSails(a.rig)), mats.cloth); sails.castShadow = true; sails.receiveShadow = true; sails.morphTargetInfluences = [1, 0]; body.add(sails); await ctx.breathe();
  const L = new Bag(); L.age = 0; const lamps: P3[] = [...a.rig.lamps, [-(f.half(f.z0 + l.L * 0.2) + 0.1), f.deckY(f.z0 + l.L * 0.2) + l.bw + 0.35, f.z0 + l.L * 0.2], [f.half(f.z0 + l.L * 0.2) + 0.1, f.deckY(f.z0 + l.L * 0.2) + l.bw + 0.35, f.z0 + l.L * 0.2], [0, f.deckY(f.z1) + l.bw + 0.5, f.z1 - 0.1]]; const r = 0.13 + l.B * 0.025; for (const p of lamps) L.lathe(p[0], p[1] - r, p[2], [[0.01, 0], [r * 0.8, r * 0.5], [r, r], [r * 0.7, r * 1.7], [0.01, r * 2]], 8, '#ffffff');
  for (const h of l.houses) if (h.h > 1.8) { const n = Math.max(1, Math.round(h.l / 1.5)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) L.box(s * (h.w * 0.492 + 0.05), f.deckY(h.z) - 0.04 + h.h * 0.62, h.z + ((i + 0.5) / n - 0.5) * h.l * 0.9, 0.05, 0.56, 0.48, '#ffffff'); }
  const flame = glow('#ffc47a', 1), lit = new Mesh(L.geometry(), flame), base = new Color('#ffc47a'); lit.visible = false; body.add(lit);
  // A solid double of it that carries whoever is aboard.
  const stand = new Mesh(solidShip(T.kind), mats.ship); stand.visible = false; body.add(stand);
  const set = (k: number, t: number) => {
    const up = smooth(0, 0.6, k), rise = smooth(0.08, 0.62, k), unf = smooth(0.42, 0.95, k), on = smooth(0.55, 0.85, k), w = smooth(0.35, 1, k), big = 12 / l.L, s = t * (0.55 + 0.35 * big);
    // It swings past upright and comes back, as a freed thing does.
    const over = Math.sin(clamp(k / 0.9) * 9.4) * (1 - k) * 0.25 * up;
    body.rotation.set(lerp(T.pitch, 0, up) + 0.018 * Math.sin(s * 0.83 + 1) * w, 0, T.heel * (1 - up) - Math.sign(T.heel) * over * 0.5 + (0.03 + 0.03 * big) * Math.sin(s) * w, 'YXZ');
    body.position.y = lerp(-T.sink, 0, rise) + 0.14 * Math.sin(s * 1.21 + 2) * w;
    mat.color.copy(grey).lerp(white, up); sails.morphTargetInfluences![0] = 1 - unf; sails.morphTargetInfluences![1] = unf * (0.5 + 0.5 * Math.sin(t * 1.7)); lit.visible = on > 0.01; flame.color.copy(base).multiplyScalar(2.6 * on * (0.93 + 0.07 * Math.sin(t * 7.3) * Math.sin(t * 3.1)));
  };
  set(0, 0); group.updateMatrixWorld(true); ctx.solid(stand, { moving: true, tag: 'wood' });
  const [dx, dz] = T.deck; return { group, set, deck: new Vector3(dx, f.deckY(dz) + 0.12, dz) };
}

/** Where a hull sits on frozen waves: as high as the waves that hold its two ends and its middle. */
const berth = (x: number, z: number, ry: number, L: number) => { let y = surface(x, z) * 1.5, n = 1.5; for (const k of [-0.36, -0.18, 0.18, 0.36]) { y += surface(x + Math.sin(ry) * L * k, z + Math.cos(ry) * L * k); n++; } return Math.max(y / n, surface(x, z) - 0.6); };
export async function buildShips(kit: Kit): Promise<ShipsPart> {
  const { ctx, mats } = kit, fleet = new Fleet(kit), heroes = {} as Record<HeroName, Hero>, spots: Part['spots'] = {};
  for (const n of ['tern', 'halcyon', 'letter', 'drowned'] as const) { heroes[n] = await buildHero(kit, n, fleet); await ctx.breathe(); }
  let i = 0; for (const w of WRECKS) {
    const g = await shipGeometry(ctx, w.kind), m = new Matrix4().makeRotationFromEuler(new Euler(w.pitch, w.ry, w.heel, 'YXZ')).setPosition(w.x, berth(w.x, w.z, w.ry, LINES[w.kind].L) - w.sink * 0.8, w.z), l = LINES[w.kind], f = loft(l); fleet.add({ ...g, m }); ctx.physics.addGeometry(g.solid, m, { tag: 'wood' }); await ctx.breathe();
    // A plank up the low side, only there when you are.
    const s = w.heel > 0 ? -1 : 1, lz = w.kind === 'packet' ? 10.6 : w.kind === 'dredger' ? 1.8 : w.kind === 'smack' ? 1.2 : 9.5, W = (x: number, y: number, z: number): P3 => new Vector3(x, y, z).applyMatrix4(m).toArray() as P3;
    const rail = W(s * (f.half(lz) + 0.25), f.deckY(lz) + l.bw + 0.1, lz), out = W(s * (f.half(lz) + 3), f.deckY(lz), lz), dx = out[0] - rail[0], dz = out[2] - rail[2], q = Math.hypot(dx, dz) || 1; let foot: P3 = rail;
    for (let r = 2; r < 16; r += 0.5) { const x = rail[0] + (dx / q) * r, z = rail[2] + (dz / q) * r, y = surface(x, z); foot = [x, y - 0.06, z]; if (Math.abs(rail[1] - y) / r < 0.62) break; }
    const inn = W(s * (f.half(lz) - (w.kind === 'smack' ? 1.3 : 1.9)), f.deckY(lz) + 0.05, lz); spots['wreckfoot' + i] = [foot[0] + (dx / q) * 1.5, foot[1] + 0.4, foot[2] + (dz / q) * 1.5]; spots['wreck' + i++] = W(0, f.deckY(lz) + 0.2, lz);
    ctx.stream.region([rail[0], rail[1], rail[2]], ctx.quality === 'high' ? 85 : 45, (c) => { const b = new Bag(), so = new Bag(); way(b, so, foot, rail, { w: 1.6, rail: 0.7 }); way(b, so, rail, inn, { w: 1.6, rail: 0 }); const o = new Mesh(b.geometry(), mats.ship); o.castShadow = o.receiveShadow = true; o.userData.noCollide = true; c.group.add(o); const d = new Mesh(solidGeometry(so), mats.ship); d.visible = false; c.solid(d, { tag: 'wood' }); });
  }
  fleet.update(true); return { spots, heroes, update: () => fleet.update() };
}
