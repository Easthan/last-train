/** Morning: the hidden final stop. See CONCEPT.md. */
import { Vector3 } from 'three';
import { Color } from 'three';
import { defineWorld, Rail, rng, smooth, type EnvPreset, type TourStop, type V3 } from '../../src/core';
import { makeDome, makeUniforms, sleeping } from './look';
import { buildStation } from './station';
import { buildYard } from './yard';
import { buildEdge } from './edge';
import { Lights } from './lights';
import { makeCloudSea, makeLetters, makeLightRails, makeShafts, makeSteam, makeThreads } from './air';
import { makeAway } from './away';
import { buildGrounds } from './grounds';
import { makeMusic } from './music';
import { buildToy } from './toy';
import { placePeople, type Lamps } from './people';
import { arrival, departure, ground, H } from './plan';
import { PIVOTS } from './lamps';
import { LAMP_COLORS } from './skies';

const NIGHT: Partial<EnvPreset> = {
  zenith: '#0e1220', horizon: '#4d5872', ground: '#171a28', sunAzimuth: 215, sunElevation: 48, sunColor: '#a9b6de', sunIntensity: 0.95, sunSize: 0, sunGlow: 0, ambient: 1.5, skyLight: '#8d98b8', groundLight: '#66545c',
  fog: 0.0021, fogFalloff: 0.012, fogBase: 0, fogMax: 0.97, clouds: 0, stars: 0, aurora: 0, rain: 0, snow: 0, windX: 0.6, windZ: 1.5, rim: 1.1, exposure: 1.15, contrast: 1.04, saturation: 0.86, tint: '#fbf4ff', shadowTint: '#87899a', bloom: 0.75, vignette: 0.4,
};
const HALF: Partial<EnvPreset> = { zenith: '#1c2352', horizon: '#77719a', ground: '#3a3450', saturation: 0.95, sunIntensity: 1.15, sunColor: '#c4bcf0', ambient: 1.75, skyLight: '#9a9cd4', groundLight: '#6a5a80', fog: 0.0016, rim: 0.9 };
const ROSE: Partial<EnvPreset> = { zenith: '#36407e', horizon: '#ef9184', ground: '#7d5676', sunAzimuth: 0, sunElevation: -2.5, sunColor: '#ff9a5e', sunIntensity: 3, sunSize: 5, sunGlow: 0.6, ambient: 1.7, skyLight: '#d8a9bd', groundLight: '#7c6488', fog: 0.0015, clouds: 0.36, cloudColor: '#ffb48f', cloudShade: '#8c6a96', stars: 0.25, rim: 0.8, tint: '#fff2ea', shadowTint: '#958aa6', exposure: 1.05 };
const DAY: Partial<EnvPreset> = { zenith: '#4d8ad0', horizon: '#ffd0a2', ground: '#d6a08e', sunAzimuth: 0, sunElevation: 13, sunColor: '#ffcf8c', sunIntensity: 3.6, sunSize: 5, sunGlow: 0.42, ambient: 1.25, skyLight: '#c9c4e4', groundLight: '#b08a8c', fog: 0.0008, clouds: 0.4, cloudColor: '#ffe0bd', cloudShade: '#d49aa0', stars: 0, rim: 0.65, tint: '#fff5e8', shadowTint: '#9a8fa8', exposure: 1, contrast: 1.03, saturation: 1.05, bloom: 0.6, vignette: 0.3 };
const mixEnv = (a: Partial<EnvPreset>, b: Partial<EnvPreset>, t: number) => { const o: Record<string, unknown> = {}; for (const k of Object.keys(b) as (keyof EnvPreset)[]) { const y = b[k]!, x = a[k] ?? y; o[k] = typeof y === 'number' ? (x as number) + (y - (x as number)) * t : '#' + new Color(x).lerp(new Color(y), t).getHexString(); } return o as Partial<EnvPreset>; };
/** The dawn, in seconds. */
const D = { whistle: 6, chorus: 10, hands: 17, handsEnd: 45, rise: 13, sun: 40, board: 47, bloom: 50, end: 84 };

export default defineWorld({
  async create(ctx) {
    const u = makeUniforms(), mat = sleeping(u), hi = ctx.quality === 'high'; ctx.env.set(NIGHT); ctx.env.shadowRange = hi ? 80 : 45; ctx.player.killY = -60; ctx.add(makeDome(u)); await ctx.breathe();
    const st = await buildStation(ctx, u, mat), yard = await buildYard(ctx, u, mat), edge = await buildEdge(ctx, mat); await buildGrounds(ctx, mat, yard); await ctx.breathe();
    ctx.physics.addHeight(ground);
    const lights = new Lights(ctx, u, mat), steam = makeSteam(ctx, u, yard.steam), letters = makeLetters(ctx, u, [-152, 2, 262]), music = makeMusic(ctx); makeCloudSea(ctx, u); makeShafts(ctx, u); makeThreads(ctx, u, PIVOTS, LAMP_COLORS); makeLightRails(ctx, u, new Rail(departure), 392); const away = makeAway(ctx, mat, yard.eng[1], yard.coach, new Rail(departure)); await ctx.breathe();

    // ---- what is lit, and what follows from it
    let dawnT = -1, state: 'night' | 'breaking' | 'day' = 'night', wait = -1; const onDawn = new Set<() => void>(), fired = new Set<string>(); st.hands.set(245, 60);
    const envFor = (n: number) => (n ? mixEnv(NIGHT, HALF, Math.pow(n / 6, 0.8)) : NIGHT);
    lights.onLit((i) => { const n = lights.count; music.state.lit[i] = true; if (!quiet) music.lamp(i); if (state === 'night') { if (quiet) ctx.env.set(envFor(n)); else ctx.env.to(envFor(n), 9); } if (!quiet && n < 6) ctx.hud.note(['One lamp. A little sky.', 'Two of six.', 'Three. The far trains are stirring.', 'Four of six.', 'One lamp more.'][n - 1]); if (n === 6 && state === 'night') wait = quiet ? 3.2 : 11; });
    lights.onSwing = (i) => { ctx.audio.fm(110 + i * 14, { dur: 3.5, ratio: 1.5, index: 0.6, attack: 0.8, gain: 0.08, reverb: 0.8, to: ctx.audio.sfx }); };
    let quiet = false; const hush = (f: () => void) => { quiet = true; try { f(); } finally { quiet = false; } };
    const once = (k: string, f: () => void) => { if (!fired.has(k)) { fired.add(k); f(); } };
    const ease = (t: number) => t * t * (3 - 2 * t);
    const finish = () => { if (state === 'day') return; state = 'day'; dawnT = D.end; ctx.save.set('dawn', true); st.hands.solid(true); onDawn.forEach((f) => f()); };
    const pose = () => { // everything that is a plain function of the dawn's clock
      const t = dawnT; if (t < 0) return; u.uDawn.value = smooth(26, 72, t); lights.dawn = u.uDawn.value; u.uDome.value = 0.6 - 0.36 * smooth(0, 5, t) * (1 - smooth(7, 20, t)) + 0.4 * smooth(7, 20, t); if (t > 34) u.uDome.value = 1 - smooth(34, 62, t); steam.amount.value = 0.35 + 0.65 * smooth(D.chorus, D.chorus + 8, t) - 0.45 * smooth(66, 84, t);
      const h = ease(Math.min(1, Math.max(0, (t - D.hands) / (D.handsEnd - D.hands)))); st.hands.set(245 + 230 * h, 60 + 2760 * h); if (t >= D.board) st.board('FIRST TRAIN', smooth(D.board, D.board + 6, t)); };
    const startDawn = (at = 0) => { if (state === 'day') return; state = 'breaking'; dawnT = at; st.hands.solid(false); if (at === 0) { ctx.env.to({ sunIntensity: 0, sunGlow: 0 }, 6); music.state.dawn = 1; } };
    /** Straight to a moment of it: for the check, and for coming back on another day. */
    const jumpDawn = (t: number) => { lights.lamps.forEach((l) => { l.wake = Math.max(l.wake, t * 26); }); state = 'breaking'; dawnT = t; st.hands.solid(false); for (const k of ['whistle', 'env', 'env2', 'letters', 'bloom', 'chorus', 'name']) fired.add(k); ctx.env.set(NIGHT); ctx.env.set(HALF); ctx.env.set(t < D.sun ? mixEnv({ ...HALF, ...NIGHT, ...HALF, sunAzimuth: 0, sunElevation: -9, sunIntensity: 0, clouds: 0.2, cloudColor: '#8a7aa8', cloudShade: '#4a4a80', sunSize: 5, stars: 0 }, ROSE, smooth(13, 40, t)) : mixEnv(ROSE, { ...ROSE, ...DAY }, smooth(D.sun, D.end, t))); letters.time.value = Math.max(0, t - 26); away.jump(t >= D.end ? 70 : Math.max(0, t - 52)); music.state.day = t >= D.end; pose(); if (t >= D.end) finish(); };

    const lamps: Lamps = { lightLamp: (i, sky) => lights.light(i, sky), isLit: (i) => lights.lamps[i].lit, get litCount() { return lights.count; }, onLit: (f) => lights.onLit(f), get dawn() { return state; }, get dawnTime() { return dawnT; }, onDawn(f) { if (state === 'day') f(); else onDawn.add(f); return () => onDawn.delete(f); } };

    // ---- what was done on an earlier visit
    hush(() => { const l = ctx.save.get<boolean[]>('lit', []), a = ctx.save.get<number[]>('aim', []); l.forEach((on, i) => { if (on) { lights.light(i, undefined, true); if (a[i]) lights.swing(i, a[i], true); } }); if (ctx.save.get('dawn', false)) { for (let i = 0; i < 6; i++) lights.light(i, undefined, true); wait = -1; jumpDawn(D.end); } });

    // ---- the chorus: who whistles, and when
    const r = rng('chorus'), chorus = Array.from({ length: hi ? 34 : 20 }, (_, i) => { const p = yard.horns[(i * 7) % yard.horns.length] as V3; return { t: D.chorus + 1.2 + Math.hypot(p[0], p[2]) / 26 + r() * 5 + (i > 20 ? 9 : 0), p, n: r.pick([50, 52, 54, 55, 57, 59, 62, 45, 47]) }; }).sort((a, b) => a.t - b.t); let ci = 0;

    // ---- sounds that stay in one place
    const breathing = ([[5, 3, 20], [-15, 3, 30], [30, 3, 24], [-60, 3, 300]] as V3[]).map((p, i) => { const spot = ctx.audio.spot(new Vector3(...p), { ref: 7, max: 70, gain: 0.9 }); return { b: ctx.audio.bed({ cutoff: 210 + i * 30, q: 2, gain: 0, to: spot }), w: 0.9 + i * 0.13 }; });
    const hums = PIVOTS.map((p, i) => ctx.audio.bed({ type: 'bandpass', cutoff: 220 * [1, 1.125, 1.5, 1.333, 0.75, 1.25][i], q: 28, gain: 0, to: ctx.audio.spot(new Vector3(p[0], p[1] + 2, p[2]), { ref: 5, max: 60, gain: 1 }) }));
    const tick = ctx.audio.spot(new Vector3(0, 60, -72), { ref: 26, max: 320, gain: 0.8, reverb: 0.4 }); let tickT = 0;

    // ---- small things to do, and things kept quiet
    const LETTERS = ['“I got the last one after all. I will tell you everything in the morning.”', '“Save me the seat by the window. Any window.”', '“The clocks stopped at ten past eight and nobody here will say why.”', '“If this is late, it is only because I was.”', '“They keep asking who lights the lamps. I told them: whoever gets here first.”', '“I dreamed the train turned round.”']; let li = 0;
    ctx.interact({ at: [-154, 2.2, 262], radius: 2.8, label: 'Read a letter', use() { ctx.hud.note(LETTERS[li++ % LETTERS.length], 7); ctx.secret('letters', 'The post that waited for morning'); } });
    ctx.interact({ at: [-251.4, 27.6, 326], radius: 3.4, label: 'Look into the tank', use() { ctx.hud.note(state === 'day' ? 'A few of them have stayed in the water.' : 'So that is where the stars went.', 6); ctx.secret('stars', 'The stars were in the water'); } });
    // a toy train on the east gallery, that will still go round
    const toy = buildToy(ctx, mat, [98.5, 15.2, 56]);
    let dt0 = 0; const P = ctx.player.position, was = { hang: false, fallen: false, clock: false };

    placePeople(ctx, lamps);

    const instant = (...ids: number[]) => () => hush(() => ids.forEach((i) => lights.light(i, undefined, true)));
    const tour: TourStop[] = [
      { name: 'platform in the dark', at: [-8, 1.2, 46], look: [2, 34, -70] },
      { name: 'the first lamp', at: [-12.4, 1.2, -4], look: [-34, 9, -6], path: [[-9, 1.2, 10]], before: instant(0) },
      { name: 'west gallery', at: [-97, 15.2, 54], look: [0, 40, -40], path: [[-8, 1.2, -10], [-12.4, 1.2, -11.6], [-17, 2.4, -9.3], [-26, 4, -4.6], [-91, 15.2, 30], [-96, 15.2, 40]] },
      { name: 'the footbridge', at: [-5, 8, -27], look: [10, 34, -70], path: [[-93, 15.2, 31], [-88, 14.6, 28.4], [-30, 5, -2.4], [-14, 2, -11.3], [-26.5, 1.2, -20], [-26.8, 1.2, -28], [-13.5, 8, -28]], before: instant(5) },
      { name: 'the end of the line', at: [14, -0.6, -372], look: [2, 24, -120], path: [[-13.5, 8, -28], [-26.8, 1.2, -28], [-30, 1.2, -60], [-30, -0.6, -96], [-12, -0.6, -180], [-8, -0.6, -300], [6, -0.6, -360]], before: instant(2) },
      { name: 'the stop that fell off', at: [80, 9, -471], look: [0, 42, -90], path: [[8.6, -0.6, -376.4], [12.2, 0, -383.1], [16, 0.4, -388], [22, 1.2, -395.8], [77, 9, -466.8]] },
      { name: 'the slipway', at: [-205, -0.6, 300], look: [-140, 44, 205], via: 'jump', before: instant(4) },
      { name: 'signal tower, first deck', at: [-137, 40, 209], look: [40, 30, 60], path: [[-210.6, 0.4, 288.7], [-207, 2.6, 285.3], [-200, 6, 278.6], [-141, 40, 222.4], [-138, 40, 215]] },
      { name: 'signal cabin', at: [-133, 64, 208], look: [-20, 60, 60], via: 'jump', before: instant(3) },
      { name: 'the water tower', at: [-250, 27, 323], look: [-120, 30, 190], via: 'jump' },
      { name: 'the mail carriage', at: [-154, 1.2, 264.5], look: [-154, 2, 254], via: 'jump' },
      { name: 'the hanging train', at: [-1.2, H(80) - 2.35, 80], look: [-1.2, H(60) - 1.2, 60], via: 'jump' },
      { name: 'the great crane', at: [-20, 52.2, 96], look: [0, 46, -70], via: 'jump' },
      { name: 'the clock room', at: [16.6, 62, -83.4], look: [-6, 67.5, -74], via: 'jump' },
      { name: 'dawn, the chorus', at: [-8, 1.2, 62], look: [0, 32, -70], via: 'jump', before: () => hush(() => { lights.light(1, undefined, true); jumpDawn(24); }) },
      { name: 'dawn, the sun', at: [-3.4, 1.2, 20], look: [0, 9, -70], via: 'jump', before: () => hush(() => jumpDawn(50)) },
      { name: 'morning from the clock', at: [26, 39.5, -65.6], look: [-20, 44, 60], via: 'jump', before: () => hush(() => jumpDawn(D.end)) },
      { name: 'morning over the yard', at: [22, 52.2, 98.2], look: [6, 8, 420], via: 'jump' },
      { name: 'morning at the end', at: [6, -0.6, -340], look: [0, 6, -520], via: 'jump' },
    ];

    const instance = {
      track: { arrival, departure, platform: 'left' as const }, tour, music,
      onArrive() { ctx.player.killY = -60; if (state === 'night' && !lights.count) ctx.hud.note('There is no sky here. Nobody ever brought one.', 7); },
      onDepart() { if (lights.lamps[0].lit && lights.lamps[0].target === 2) lights.swing(0, 0); },
      update(dt: number, time: number) {
        u.uT.value = time; dt0 += dt; lights.tick(dt);
        if (wait > 0 && (wait -= dt) <= 0 && state === 'night') startDawn();
        if (state === 'breaking') { dawnT += dt; const t = dawnT; pose();
          if (t > 6.5) once('env', () => { ctx.env.set({ sunAzimuth: 0, sunElevation: -9, sunSize: 5, cloudColor: '#8a7aa8', cloudShade: '#4a4a80' }); });
          if (t > D.whistle) once('whistle', () => music.whistle([-90, 4, 420], 50, 2.6)); if (t > D.rise) once('chorus', () => ctx.env.to(ROSE, D.sun - D.rise)); if (t > D.board + 9) once('name', () => ctx.hud.caption('Morning', 'The first train leaves when you do.', 9)); if (t > 26) once('letters', () => { letters.time.value = 0; }); if (t > D.sun) once('env2', () => ctx.env.to(DAY, D.end - D.sun)); if (t > D.bloom - 1) once('bloom', () => music.bloom());
          while (ci < chorus.length && t > chorus[ci].t) { const c = chorus[ci++]; music.whistle(c.p, c.n, 1.5); }
          if (t >= D.end) { finish(); } }
        if (letters.time.value >= 0) letters.time.value += dt;
        { const f = ctx.focus, on = ctx.player.aboard ? 1 : 0; u.uNose.value.set(f.x, f.y + 2.2, f.z, on * 0.8 * (1 - u.uDawn.value)); } away.update(dt, state === 'day' || dawnT > 52 ? 1 : 0, ctx.player.aboard && state === 'day' ? ctx.focus : null, time);
        const run = state === 'night' ? 0 : state === 'day' ? 1 : smooth(D.hands - 2, D.hands + 3, dawnT) * (dawnT < D.handsEnd ? 6 : 1); for (const g of st.gears) g.rotation.z += dt * 0.18 * run * (g.userData.speed as number); st.pendulum.rotation.z = Math.sin(time * 1.35) * 0.16 * Math.min(1, run);
        if (run > 0 && (tickT -= dt) < 0) { tickT = run > 2 ? 0.17 : 1.163; ctx.audio.hit({ cutoff: run > 2 ? 900 : 1300, q: 5, dur: 0.06, gain: 0.35, to: tick }); ctx.audio.hit({ cutoff: 180, dur: 0.12, gain: 0.3, filter: 'lowpass', to: tick }); }
        const asleep = 1 - u.uDawn.value; breathing.forEach((o) => { const s = Math.sin(time * o.w); o.b.gain.setTargetAtTime(asleep * 0.5 * Math.max(0, s) ** 2, ctx.audio.now, 0.1); }); hums.forEach((o, i) => { if (lights.lamps[i].lit) o.gain.setTargetAtTime(0.9, ctx.audio.now, 1.5); }); toy.update(dt, time);
        if (dt0 > 0.25) { dt0 = 0; if (!ctx.player.aboard) { if (!was.hang && Math.abs(P.x + 1.2) < 1.6 && P.y > 84 && P.z < 82 && P.z > 60) { was.hang = true; ctx.secret('hanging', 'The train that sleeps hanging from the roof'); } if (!was.fallen && P.distanceTo(new Vector3(...edge.fallen)) < 11) { was.fallen = true; ctx.secret('fallen', 'The stop that fell off, and stayed tidy'); } if (!was.clock && P.y > 61 && P.y < 70 && P.z < -71 && P.z > -87 && Math.abs(P.x) < 31) { was.clock = true; ctx.secret('clock', 'Behind ten past eight'); } } }
      },
    };
    return Object.assign(instance, { lights });
  },
});
