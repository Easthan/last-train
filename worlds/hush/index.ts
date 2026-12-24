/** Hush: a polar night where every sound freezes, and you walk on your own voice. See CONCEPT.md. */
import { Color, Vector3 } from 'three';
import { buildPlatform, clamp, defineWorld, fbm2, smooth, type TourStop } from '../../src/core';
import { buildBell, buildEar } from './bell';
import { Caller } from './call';
import { LAMPS, snowMat, pulseU, PULSES } from './ice';
import { buildLake } from './lake';
import { BELL, EAR, g, HALL, height, inn, LAKE, ORGAN, PIT, STAIR, track } from './layout';
import { Listeners } from './listeners';
import { buildQuarry, layer } from './quarry';
import { buildRoad } from './road';
import { Score } from './score';
import { buildShout, TOP } from './shout';
import { Sky } from './sky';
import { buildTown, type Lamp } from './town';
import { Voices } from './voices';
import { buildWild } from './wild';

export default defineWorld({
  async create(ctx) {
    for (let i = 0; i < PULSES; i++) pulseU.hS.value[i] = 0; pulseU.hDawn.value = 0;
    const low = ctx.quality === 'low', lamps: Lamp[] = [], c1 = new Color(), c2 = new Color(), dark = new Color('#39466e'), snow = new Color('#a9c1ea'), blue = new Color('#7d9ad4');
    ctx.stream.terrain({ height, minX: -820, maxX: 820, minZ: -1080, maxZ: 960, tile: 150, cell: low ? 3.75 : 2.5, view: low ? 760 : 980, material: snowMat(), color(x, z, h, slope, c) {
      const n = fbm2(x / 46, z / 46, 3, 8), rip = fbm2(x / 9 + n, z / 2.6, 2, 6); c.copy(snow).lerp(blue, clamp(0.35 - n * 0.7 + rip * 0.22)); if (slope > 0.26) c.lerp(dark, smooth(0.26, 0.42, slope) * 0.9);
      const r = Math.hypot(x - PIT.x, z - PIT.z); if (r < PIT.r + 2) { layer(PIT.rim - h, c1); const a = Math.atan2(z - PIT.z, x - PIT.x) / 6.28318, bands = 0.75 + 0.35 * Math.sin(h * 5 + 3 * fbm2(x / 12, z / 12, 2, 4) + a); c2.copy(c1).multiplyScalar(slope > 0.2 ? bands * 1.05 : 0.62); c.lerp(c2, smooth(PIT.r + 2, PIT.r - 3, r) * (slope > 0.2 ? 1 : 0.72)); }
    } });
    await ctx.breathe();
    const caller = new Caller(ctx), V3 = (x: number, y: number, z: number) => new Vector3(x, y, z), score = new Score(ctx, { town: { at: V3(-80, 0, 40), r: 190 }, shout: { at: V3(0, 0, 400), r: 330 }, pit: { at: V3(PIT.x, 0, PIT.z), r: 185 }, lake: { at: V3(LAKE.x, 0, LAKE.z), r: 250 }, bell: { at: V3(BELL.x, 0, BELL.z), r: 260 }, ear: { at: V3(EAR.x, 0, EAR.z), r: 130 } }), voices = new Voices(ctx, caller, score), sky = new Sky(ctx, score);
    buildPlatform(ctx as never, inn, 'left', { color: '#5b6482', edge: '#e8c98a' }); const road = buildRoad(ctx); await ctx.breathe();
    const got = () => { const n = score.have.size; if (n === 5) setTimeout(() => ctx.hud.note('The song is whole. Far off, the Long Bell stirs.', 9), 8500); else setTimeout(() => ctx.hud.note(`${n} of five verses. Listen: one silence in the song has filled.`, 6), 8500); };
    const town = buildTown(ctx, voices, lamps); await ctx.breathe(); const shout = buildShout(ctx, voices, got); await ctx.breathe(); const quarry = buildQuarry(ctx, voices, lamps, got); await ctx.breathe(); const lake = buildLake(ctx, caller, voices, lamps, () => score.level, got); await ctx.breathe();
    const sun = (quiet: boolean) => { const on = ctx.save.get('dawn', false); score.dawn = on; sky.setDawn(on, quiet ? 0 : 16); if (!quiet) setTimeout(() => ctx.hud.note(on ? 'And over the Shout, late, and a little embarrassed: the sun.' : 'The night comes back, kindly, because you asked.', 9), on ? 9000 : 3000); };
    const bell = buildBell(ctx, caller, voices, score, lamps, () => sun(false)); await ctx.breathe(); const ear = buildEar(ctx, caller, voices, lamps, got); await ctx.breathe();
    voices.verse('hall', V3(HALL.x + 2, town.hallY + 5.6, HALL.z), '#ffa45c', 'The first verse. They had only just opened their mouths.', got);
    // Secrets that are voices: a whistle over the platform, and a dog that was never called in.
    voices.add('whistle', [-22, 17.5, 96], 'whistle', 'The whistle of the last train out. Yours answers it.', { s: 1.5, color: '#9fe8ff', onFree: () => ctx.secret('whistle', 'The last whistle') });
    const dogs: [number, number][] = [[-134, 118], [-160, 146], [-190, 150], [-204, 124], [-222, 96]]; dogs.forEach(([x, z], i) => voices.add('d' + i, [x, height(x, z) + 1.1, z], 'dog', ['A dog, barking.', 'Still barking. It wants you to follow.', 'This way. This way.', 'Nearly there.', '“There you are. Good dog. Good dog.” They found each other, then.'][i], { s: 0.7, color: '#ffcf8a', onFree: i === 4 ? () => ctx.secret('dog', 'Somebody’s good dog') : undefined }));
    voices.build(); await ctx.breathe(); const beasts = new Listeners(ctx, caller); await ctx.breathe(); buildWild(ctx, lamps);
    if (ctx.save.get('dawn', false)) sun(true);

    // Lamplight goes to whichever lamps are nearest; a slot dims before it moves.
    const slots = Array.from({ length: LAMPS }, () => ({ lamp: null as Lamp | null, k: 0 })), flat = lamps.map((l) => ({ l, d: 0 })), verseLamps = [...voices.verses.values()].map((v) => ({ v, l: { p: v.at, c: v.color, r: 13 } as Lamp })); let sortT = 0; const want = new Set<Lamp>(), lc = new Color();
    const light = (dt: number, t: number, p: Vector3) => {
      if ((sortT -= dt) <= 0) { sortT = 0.25; want.clear(); for (const x of verseLamps) if (!x.v.free && x.l.p.distanceTo(p) < 90) want.add(x.l); for (const x of flat) x.d = x.l.p.distanceToSquared(p); flat.sort((a, b) => a.d - b.d); for (const x of flat) { if (want.size >= LAMPS || x.d > 110 * 110) break; want.add(x.l); } }
      for (let i = 0; i < LAMPS; i++) { const s = slots[i]; if (s.lamp && want.has(s.lamp)) s.k = Math.min(1, s.k + dt * 2.5); else { s.k -= dt * 4; if (s.k <= 0) { s.k = 0; s.lamp = null; for (const l of want) if (!slots.some((q) => q.lamp === l)) { s.lamp = l; break; } } } const U = pulseU.hL.value[i], C = pulseU.hC.value[i]; if (s.lamp) { U.set(s.lamp.p.x, s.lamp.p.y, s.lamp.p.z, s.lamp.r ?? 5); C.copy(lc.set(s.lamp.c)).multiplyScalar(s.k * (s.lamp.i ?? 1) * 1.25 * (0.95 + 0.05 * Math.sin(t * 9 + i * 3) * Math.sin(t * 5.3)) * (1 - sky.dawn * 0.45)); } else C.setRGB(0, 0, 0); }
    };
    const eye = V3(0, 0, 0); let taught = 0;
    const K = (x: number, y: number, z: number): [number, number, number] => [x, y, z], st = (al: number): [number, number, number] => g(PIT.x + Math.cos(STAIR.a) * al, PIT.z + Math.sin(STAIR.a) * al);
    const tour: TourStop[] = [
      { name: 'platform', at: [-6, 1.3, 40], look: [0, 60, 400] }, { name: 'the street', at: g(-30, 34), look: [HALL.x, 34, HALL.z], path: [g(-14, 34)] }, { name: 'song house', at: [HALL.x + 9, town.hallY + 0.3, HALL.z], look: [HALL.x, town.hallY + 6, HALL.z], path: [g(-90, 34), g(HALL.x + 21, HALL.z)] },
      { name: 'foot of the shout', at: g(-52, 150), look: [0, 70, 400], via: 'jump' }, { name: 'spine of the shout', at: K(0, 57.7, 384), look: [0, 130, 560], path: [g(-61, 157), K(-54, 4, 162), K(-48, 8, 168), K(-40, 11, 173), K(-32, 14, 177), K(-24, 17, 181), K(-16, 19, 184), K(-9, 21, 188), K(-4, 22, 192), K(0, 23, 202), K(0, 26, 230), K(0, 38, 300)] }, { name: 'crown of the shout', at: K(-3, TOP.y + 0.2, 568), look: [-40, 0, 0], path: [K(0, 95.3, 480), K(0, 140, 550)] },
      { name: 'quarry rim', at: g(PIT.x + Math.cos(-0.1) * 116.5, PIT.z + Math.sin(-0.1) * 116.5), look: [PIT.x - 20, -50, PIT.z], via: 'jump' }, { name: 'quarry stair', at: st(82), look: [PIT.x - 40, -46, PIT.z + 60] }, { name: 'geode', at: [PIT.x + 9.4, quarry.floor + 0.1, PIT.z - 3.4], look: [PIT.x, quarry.floor + 5, PIT.z] },
      { name: 'lake', at: K(LAKE.x - 100, LAKE.y + 0.1, LAKE.z + 20), look: [ORGAN.x, 30, ORGAN.z], via: 'jump', before() { caller.pulse(V3(LAKE.x - 40, LAKE.y + 1, LAKE.z + 20), 1.1, 200); } }, { name: 'inside the great pipe', at: K(ORGAN.x - 1, lake.base + 0.2, ORGAN.z + 0.6), look: [ORGAN.x, lake.topY, ORGAN.z], path: [K(LAKE.x + 90, LAKE.y, LAKE.z - 40), K(ORGAN.x - 9, lake.base, ORGAN.z + 5.8)] }, { name: 'top of the organ', at: K(ORGAN.x - 6.6, lake.topY - 0.3, ORGAN.z + 4), look: [LAKE.x - 40, 0, LAKE.z], via: 'jump' },
      { name: 'the ear', at: [ear.mouth.x + ear.dir.x * 30, height(ear.mouth.x + ear.dir.x * 30, ear.mouth.z + ear.dir.z * 30) + 0.1, ear.mouth.z + ear.dir.z * 30], look: [ear.mouth.x, ear.mouth.y + 14, ear.mouth.z], via: 'jump' }, { name: 'inside the ear', at: [ear.mouth.x - ear.dir.x * 20, ear.mouth.y + 3.6, ear.mouth.z - ear.dir.z * 20], look: [ear.end.x, ear.fy + 2, ear.end.z] },
      { name: 'the long bell', at: K(BELL.x + 21, BELL.top + 0.1, BELL.z + 27), look: [BELL.x, BELL.top + 22, BELL.z], via: 'jump' }, { name: 'under the bell', at: K(BELL.x + 1, BELL.top + 0.1, BELL.z + 3), look: [BELL.x, BELL.top + 16, BELL.z - 3], path: [K(BELL.x, BELL.top, BELL.z + 24)] }, { name: 'bell lookout', at: K(bell.lookout.x, bell.lookout.y + 0.2, bell.lookout.z), look: [40, 20, 200], via: 'jump' },
    ];
    return {
      track, tour, music: { start: () => score.start(), update: (dt, p) => score.update(dt, p), departure: () => score.departure() },
      update(dt, t) {
        const p = ctx.focus; caller.update(dt); voices.update(dt, t); sky.update(dt, t); beasts.update(dt, t); quarry.update(dt); lake.update(dt); bell.update(dt, t); shout.flash(score.level * (score.have.has('shout') ? 1 : 0.35), t); road.update(!ctx.game.travel || ctx.game.travel.state !== 'docked'); pulseU.hDawn.value = sky.dawn; pulseU.hBeat.value = score.level;
        light(dt, t, p);
        if (taught < 3 && !ctx.game.inTrain && ctx.game.travel.space === (ctx as unknown)) { taught += dt; if (taught >= 3 && !ctx.save.get('taught', false)) { const d = ctx.game.input.device; ctx.hud.note(d === 'touch' ? 'Tap the wave to call out. Your voice will freeze, and you can walk on it.' : `Press ${d === 'pad' ? 'Y' : 'Q'} to call out. Your voice will freeze, and you can walk on it.`, 9); } }
        if (caller.calls === 1) ctx.save.set('taught', true); eye.copy(p);
      },
      onArrive() { if (!score.have.size) ctx.hud.note('The wind is singing something. Parts of it are missing.', 8); },
    };
  },
});
