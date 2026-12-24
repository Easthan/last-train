/** Small things your weight can move: a stair that folds down, a seesaw that reaches an island, the pads to the letter house, and the lifts. */
import { Group, Vector3 } from 'three';
import { at, midi, rng } from '../../src/core';
import { rides, still, type City, type Part } from './balance';
import { cloudTree, cushion } from './east-flora';
import { arc, balustrade, ball, bevel, box, C, cyl, hoop, Kit, L, ringPts, rod, turned } from './shared';
import { degree, MODES, THEME } from './music-theme';

const PI = Math.PI, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export async function buildMachines(city: City): Promise<Part> {
  const { ctx, mats, balance } = city, low = ctx.quality === 'low', r = rng('tare machines'), solid = still(city), ride = rides(city);
  const group = (n: string, x = 0, y = 0, z = 0) => { const g = new Group(); g.name = n; g.position.set(x, y, z); ctx.add(g); return g; };
  const lamp = (k: Kit, x: number, y: number, z: number, s = 1) => { k.add(at(turned([[0.02, -0.34], [0.2, -0.1], [0.24, 0.08], [0.1, 0.3]], 8), x, y, z, 0, s), C.lamp, 'lamp'); k.add(at(turned([[0.27, 0.22], [0.12, 0.38], [0.03, 0.56]], 8), x, y, z, 0, s), C.oldBrass); };

  // ---- 1. The folding stair, west bridge, south side: down to the Quiet House under the street.
  const SX = -96, HZ = 7.6, LEN = 27, DROP = 12.6, stair = group('folding stair', SX, -0.12, HZ), open = Math.asin(DROP / LEN);
  {
    const k = new Kit(mats); k.wall(box(3, 0.3, LEN, 0, -0.15, LEN / 2), 'wood'); const n = 34;
    for (let i = 0; i < n; i++) { k.push(0, 0, ((i + 0.5) * LEN) / n); k.add(at(box(3, 0.09, 0.72), 0, 0.06, 0, 0, 1, -open), i % 2 ? '#a57f56' : '#b58f63'); k.pop(); }
    for (const s of [-1, 1]) { k.add(box(0.22, 0.6, LEN, s * 1.5, -0.2, LEN / 2), C.teal); balustrade(k, [V(s * 1.5, 0, 0.6), V(s * 1.5, 0, LEN - 0.6)], 1.05, C.brass, 1.5); k.add(rod([s * 1.9, 0, 0], [s * 1.9, 0, -5.2], 0.28, 6), C.brass); }
    k.add(at(turned([[0.1, -2.2], [1.1, -0.9], [1.5, 0.1], [1.2, 0.9], [0.3, 1.4]], 12), 0, 0, -5.4), C.oldBrass); k.add(rod([-1.9, 0, -5.2], [1.9, 0, -5.2], 0.25, 6), C.brass); k.finish(stair, ride);
    const f = group('stair frame', SX, 0, HZ), q = new Kit(mats); q.put(bevel(5, 0.8, 2.6, 0.15, 0, -0.52, -0.9), '#cdb68c'); for (const s of [-1, 1]) { q.put(turned([[0.7, -0.4], [0.55, 0.5], [0.42, 1], [0.4, 5.2], [0.7, 5.6], [0.1, 7]], 9).translate(s * 2.6, 0, 0), C.porcelain); lamp(q, s * 2.6, 4.7, 0.9, 1.1); } q.add(rod([-2.6, 5.3, 0], [2.6, 5.3, 0], 0.2, 7), C.brass); q.finish(f, solid);
    balance.hook('quiet-stair', null, [SX + 3.4, 0, 4.9], PI, { label: 'Lend your weight to the folded stair', seconds: 4.5, set: (x) => { stair.rotation.x = -0.95 + (0.95 + open) * x; }, onLend: () => creak(V(SX, 0, HZ)) }); stair.rotation.x = -0.95;
    // The house.
    const hy = -0.12 - DROP, hz = HZ + Math.cos(open) * LEN + 8.2, h = group('quiet house', SX, hy, hz), w = new Kit(mats);
    w.put(arc(0.01, 9, 0, 0.5, 0, PI * 2, 28), '#d8c49c'); w.add(turned([[0.2, -13], [1.8, -8], [5.4, -4.4], [8.8, -1], [9.2, -0.4]], 14, 0.04), C.porcelain, 'window'); w.add(hoop(9.1, 0.22, 0, -0.25, 0, true, 30), C.brass); balustrade(w, ringPts(8.7, 0, -PI / 2 + 0.24, PI * 1.5 - 0.24, 26), 1.05, C.teal, 1.8);
    const R = 5.6, m = -PI / 2; w.put(arc(R - 0.3, R, 3.4, 3.4, m + 0.3, m + PI * 2 - 0.3, 18), (p, nn, o) => { o.set(Math.hypot(p.x + nn.x, p.z + nn.z) < R - 0.3 ? '#3f6f78' : '#dcb894'); }); w.add(turned([[R + 1.1, 3.1], [R + 0.9, 3.5], [3.6, 5.6], [1.4, 9], [0.2, 13]], 16, 0.05), '#a0564c'); w.add(arc(0.01, R, 3.45, 0.05, 0, PI * 2, 18), '#e9dcc0'); w.add(rod([0, 12, 0], [0, 88 + 14, 0], 0.16, 5), C.oldBrass);
    // Inside: forty small pegs, each with somebody's weight left hanging; one is empty.
    for (let i = 0; i < 40; i++) { const a = m + 0.55 + (i % 20) * 0.27, y = 2.6 - Math.floor(i / 20) * 1.15; if (i === 27) continue; const x = Math.cos(a) * (R - 0.55), z = Math.sin(a) * (R - 0.55), s = r.range(0.6, 1.05); w.add(rod([Math.cos(a) * (R - 0.3), y, Math.sin(a) * (R - 0.3)], [x, y, z], 0.03, 4), C.darkWood); w.add(at(turned([[0.02, -0.55], [0.17, -0.25], [0.24, 0], [0.18, 0.18], [0.04, 0.3], [0.03, 0.45]], 9, 0, true), x, y - 0.45 * s, z, 0, s), r.pick([C.vermilion, C.vermilion, '#c8452c', '#b8391f'])); }
    w.put(turned([[1.5, 0], [1.6, 0.25], [1.5, 0.42], [0.1, 0.44]], 16), '#8a5a48', 'stone', 'wood'); w.add(turned([[0.12, 0.44], [0.3, 0.6], [0.34, 0.9], [0.2, 1.1]], 9), C.teal); lamp(w, 0, 2.7, 0, 1.9); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; w.put(at(turned([[0.5, 0], [0.55, 0.2], [0.42, 0.34]], 10), Math.cos(a) * 2.9, 0, Math.sin(a) * 2.9), i % 2 ? C.rose : C.cloth); }
    for (let i = 0; i < 5; i++) { const a = PI * 0.15 + i * 0.55; w.push(Math.cos(a) * 7.3, 0, Math.sin(a) * 7.3); w.add(turned([[0.8, 0], [0.9, 0.4], [0.75, 0.55]], 10), C.porcelain); w.add(cushion(0.9, 0.7, 0.9, low ? 1 : 2, i + 3).translate(0, 0.9, 0), i % 2 ? C.rose : C.moss, 'leaf'); w.pop(); }
    w.finish(h, solid); ctx.interact({ at: [SX, hy + 1.3, hz], radius: 3, label: 'Count the hanging weights', use: () => { ctx.secret('quiet', 'Thirty-nine people never took theirs back'); [0, 7, 12, 16].forEach((x, i) => ctx.audio.fm(midi(50 + x), { at: ctx.audio.now + i * 0.25, dur: 4, gain: 0.08, reverb: 0.8, to: ctx.audio.sfx })); } });
    ctx.env.zone([SX, hy + 2, hz], 7.5, 2.5, { ambient: 2.0, skyLight: '#ffe6c8', exposure: 1.05 }); await ctx.breathe();
  }
  // ---- 2. The seesaw, east bridge, north side: out to the Singing Island.
  const EX = 96, PZ = -22, ARM = 14.4, saw = group('seesaw', EX, 4, PZ), up = Math.asin(4 / ARM);
  {
    const k = new Kit(mats); k.wall(box(3, 0.4, ARM * 2, 0, -0.2, 0), 'wood'); for (let i = 0; i < 24; i++) k.add(bevel(3, 0.3, 1.14, 0.05, 0, -0.15, -ARM + 0.6 + i * 1.2), i % 2 ? '#a57f56' : '#b58f63'); for (const s of [-1, 1]) { k.add(rod([s * 1.5, -0.4, -ARM], [s * 1.5, -1.6, 0], 0.22, 6), C.teal); k.add(rod([s * 1.5, -1.6, 0], [s * 1.5, -0.4, ARM], 0.22, 6), C.teal); balustrade(k, [V(s * 1.45, 0, -ARM + 0.3), V(s * 1.45, 0, ARM - 0.3)], 1.05, C.brass, 1.5); } k.finish(saw, ride); saw.rotation.x = -up;
    const p = group('seesaw post', EX, 0, PZ), q = new Kit(mats); q.add(turned([[0.2, -16], [1.4, -9], [2.2, -3], [1.2, 0], [0.9, 2.2]], 12, 0.05), C.porcelain); for (const s of [-1, 1]) { q.put(rod([s * 2.2, -3, 0], [s * 2.2, 5.6, 0], 0.4, 8), C.porcelain); q.add(at(cyl(0.9, 0.9, 0.5, 16), s * 2.2, 4, 0, 0, 1, 0, PI / 2), C.vermilion); q.add(rod([s * 2.2, 5.6, 0], [0, 60, 0], 0.07, 4), C.oldBrass); } q.add(rod([-2.2, -3, 0], [2.2, -3, 0], 0.4, 6), C.brass); q.finish(p, solid);
    const f = group('seesaw landing', EX, 0, -7.2), t = new Kit(mats); t.put(bevel(5, 0.8, 2, 0.15, 0, -0.42, 0), '#cdb68c'); for (const s of [-1, 1]) { t.put(turned([[0.6, -0.4], [0.45, 0.6], [0.36, 3.4], [0.6, 3.8], [0.1, 4.8]], 9).translate(s * 2.7, 0, 0), C.porcelain); lamp(t, s * 2.7, 5.5, 0, 1.1); } t.finish(f, solid);
    balance.hook('seesaw', null, [EX + 3.4, 0, -4.9], 0, { label: 'Lend your weight to the long plank', seconds: 4, set: (x) => { saw.rotation.x = up * (2 * x - 1); }, onLend: () => creak(V(EX, 2, PZ)) });
    // The island: bowls of stone that hold the first eight notes of the city's song.
    const iy = 7.9, iz = PZ - Math.cos(up) * ARM - 7.6, h = group('singing island', EX, iy, iz), w = new Kit(mats);
    w.put(arc(0.01, 8.2, 0, 0.5, 0, PI * 2, 28), '#93a86a', 'stone', 'earth'); w.add(turned([[0.2, -15], [1.5, -10], [3.6, -7], [7.4, -2], [8.6, -0.6], [8.4, 0.12], [7.9, 0.12]], 13, 0.05), C.bone); balustrade(w, ringPts(8, 0, PI / 2 + 0.26, PI * 2.5 - 0.26, 24), 1.05, C.brass, 1.8); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; w.add(rod([Math.cos(a) * 8.2, 0, Math.sin(a) * 8.2], [0, 26, 0], 0.09, 5), C.oldBrass); } w.add(rod([0, 26, 0], [0, 130, 0], 0.13, 5), C.oldBrass);
    w.push(-3.4, 0, -3.6); cloudTree(w, r, low, 7); w.pop(); for (let i = 0; i < 7; i++) { const a = PI + i * 0.5; w.add(cushion(1, 0.6, 0.9, low ? 1 : 2, i + 20).translate(Math.cos(a) * 6.8, 0.25, Math.sin(a) * 6.8), i % 3 ? C.moss : C.rose, 'leaf'); }
    const notes = THEME.slice(0, 8).map((n) => degree(MODES.gold, n.d)), bowls: { p: Vector3; t: number }[] = [];
    notes.forEach((m, i) => { const a = -0.1 + i * 0.44, x = Math.cos(a) * 4.3, z = Math.sin(a) * 4.3, s = 1.25 - (m - Math.min(...notes)) * 0.045; w.put(at(turned([[0.3, 0], [0.16, 0.3], [0.16, 0.6], [0.5, 0.85], [0.66, 1.15], [0.6, 1.17], [0.42, 0.95], [0.02, 0.86]], 14), x, 0, z, 0, s), i % 2 ? '#7fa3a5' : C.porcelain); w.add(hoop(0.64 * s, 0.04 * s, x, 1.16 * s, z, true, 18), C.brass); bowls.push({ p: V(x + EX, iy + 1.1, z + iz), t: 9 }); });
    w.finish(h, solid); let run = 0; bowls.forEach((b, i) => ctx.interact({ at: b.p, radius: 2, label: 'Strike the bowl', use: () => { ctx.audio.fm(midi(notes[i]), { dur: 4.5, gain: 0.2, ratio: 2.76, index: 1.1, reverb: 0.7, to: ctx.audio.sfx }); run = i === run ? run + 1 : i === 0 ? 1 : 0; if (run === notes.length) { run = 0; ctx.secret('song', 'The city hums it back'); notes.forEach((m, j) => { ctx.audio.fm(midi(m + 12), { at: ctx.audio.now + 1 + j * 0.34, dur: 3, gain: 0.1, reverb: 0.9, to: ctx.audio.sfx }); ctx.audio.fm(midi(2 * notes[0] - m - 12), { at: ctx.audio.now + 1 + j * 0.34, dur: 3, gain: 0.1, reverb: 0.9, to: ctx.audio.sfx }); }); balance.sway(0.03); } } })); await ctx.breathe();
  }
  // ---- 3. The letter house: its stepping stones hang out of reach until you hold them down.
  const pads = group('letter pads'); {
    const k = new Kit(mats), list: [number, number, number][] = [[7.5, 92.5, 20], [12.8, 97, 15], [14.6, 101.5, 8], [12.2, 106, 1.4], [8.4, 110.5, -3.6]];
    list.forEach(([x, y, z], i) => { k.add(turned([[0.2, -2], [1.6, -0.6], [2.3, -0.15], [2.3, 0], [0.01, 0.02]], 12).translate(x, y, z), i % 2 ? C.porcelain : C.bone); k.wall(cyl(2.3, 2.3, 0.3, 12, x, y - 0.15, z)); k.add(hoop(2.3, 0.1, x, y - 0.05, z, true, 16), C.brass); k.add(rod([x, y, z], [x, y + 34, z], 0.05, 4), C.oldBrass); lamp(k, x, y - 2.6, z, 1.2); }); k.finish(pads, ride); pads.position.y = 17;
    balance.hook('letter', null, [4.4, L.beamY, 21.4], PI, { label: 'Lend your weight to the stepping stones', seconds: 3.5, set: (x) => { pads.position.y = 17 * (1 - x); }, onLend: () => creak(V(8, 95, 15)) });
  }
  // ---- 4. The lifts: hang your weight on the other car and yours goes up.
  let y = 0, want = 0, hold = 0; const top = L.beamY, cars: Group[] = [], spots: [number, number][] = [[-2.6, 27], [2.6, 27]];
  for (const [i, [x, z]] of spots.entries()) {
    const g = group('lift', x, i ? top : 0, z), k = new Kit(mats); k.put(arc(0.01, 1.9, 0, 0.3, 0, PI * 2, 14), C.wood, 'stone', 'wood'); k.add(hoop(1.9, 0.09, 0, 0.02, 0, true, 18), C.brass); k.add(turned([[2, 2.7], [1.9, 2.95], [1, 3.6], [0.1, 4.1]], 14, 0.06), C.teal); k.add(turned([[0.1, -1.6], [1.2, -0.8], [1.9, -0.3]], 12), C.bone); for (let j = 0; j < 8; j++) { const a = (j / 8) * PI * 2 + 0.39; k.add(rod([Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85], [Math.cos(a) * 1.85, 2.75, Math.sin(a) * 1.85], 0.05, 5), C.brass); } lamp(k, 0, 2.4, 0, 0.9); k.finish(g, ride); cars.push(g);
    const sg = group('lift frame'), q = new Kit(mats); for (const e of [-1, 1]) q.add(rod([x + e * 0.2, 0, z + 2.3], [x + e * 0.2, 96, z + 2.3], 0.09, 5), C.oldBrass); q.add(rod([x, 96, z + 2.3], [x, 96, z - 6], 0.3, 6), C.teal); q.finish(sg);
  }
  { const g = group('landing'), k = new Kit(mats); k.put(box(9.6, 0.6, 1.2, 0, top - 0.3, 24.75), C.teal, 'stone', 'metal'); k.finish(g, solid); }
  const go = (w: number) => { if (w !== want || Math.abs(y - w) > 0.1) { want = w; hold = 5; } };
  balance.hook('lift-up', null, [-5.4, 0, 26.4], PI / 2, { label: 'Hang your weight on the far car, then step in', onLend: () => go(top) }); balance.hook('lift-down', null, [-5.2, top, 22.9], PI / 2, { label: 'Hang your weight on this car, then step in', onLend: () => go(0) });
  const creak = (p: Vector3) => { const s = ctx.audio.spot(p, { ref: 12, max: 120, reverb: 0.4 }); for (let i = 0; i < 7; i++) ctx.audio.hit({ at: ctx.audio.now + i * 0.5 + r() * 0.2, cutoff: 260 + r() * 500, q: 9, dur: 0.22, gain: 0.5, to: s }); };
  ctx.action({ label: 'Call your weight back', enabled: () => balance.light && !ctx.player.aboard, use: () => balance.take() });
  return {
    update(dt) {
      if (y !== want) {
        const p = ctx.player.position, aboard = cars.some((c) => Math.hypot(p.x - c.position.x, p.z - c.position.z) < 1.7 && Math.abs(p.y - c.position.y) < 1.2); hold = aboard ? Math.min(hold, 0.7) - dt : hold - dt;
        if (hold <= 0) { const d = want - y, v = Math.min(9, 0.6 + Math.sqrt(Math.abs(d)) * 2.2, 0.6 + Math.sqrt(Math.abs(top - Math.abs(d)) + 0.01) * 2.6) * dt; y = Math.abs(d) <= v ? want : y + Math.sign(d) * v; }
      }
      cars[0].position.y = y; cars[1].position.y = top - y;
    },
  };
}
