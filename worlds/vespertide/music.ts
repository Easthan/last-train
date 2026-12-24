/**
 * The score is a real peal. Each bell you wake takes a place in the row, and the row is rung in changes:
 * a plain hunt, where neighbours swap and no row repeats until it comes home. Round it, a slow harmony in D
 * that thins with depth, and a phrase of five notes that never finishes until Vesper gives the sixth.
 */
import { Vector3 } from 'three';
import { clamp, damp, midi, smooth, type WorldContext, type WorldMusic } from '../../src/core';
import type { Bells } from './bells';
import { BELLS, LISTENER, SEA } from './layout';
import { inAir } from './sea';

const CHORDS = [[38, 53, 57, 60, 64], [34, 53, 57, 62, 65], [41, 55, 60, 64, 69], [36, 55, 60, 64, 67], [43, 53, 58, 62, 69], [33, 52, 55, 60, 67]], BRIGHT = [[38, 54, 57, 62, 66], [43, 55, 59, 62, 69], [35, 54, 57, 62, 66], [45, 52, 57, 61, 69], [43, 54, 59, 62, 71], [38, 57, 62, 66, 69]];
const PHRASE = [62, 65, 69, 67, 74];
export function buildMusic(ctx: WorldContext, bells: Bells): WorldMusic {
  const A = ctx.audio, R = ctx.rng; let bus: AudioNode, lp: BiquadFilterNode, beds: { shelf: ReturnType<typeof A.bed>; deep: ReturnType<typeof A.bed>; press: ReturnType<typeof A.bed>; drip: number } | null = null;
  const now = { air: 0, shelf: 0, deep: 0, garden: 0, ear: 0, breath: 0, sky: 0, city: 0 }; let row: number[] = [], change = 0, place = 0, rest = 0;
  const bell = (n: number, t: number, g: number, pan = 0) => { const f = midi(n); A.fm(f, { at: t, dur: 5.5, gain: g, ratio: 2.76, index: 1.1, reverb: 0.55, pan, to: bus }); A.note(f / 2, { at: t, type: 'sine', gain: g * 0.55, attack: 0.01, dur: 1.4, release: 2.6, to: bus }); A.fm(f * 1.19, { at: t, dur: 2.2, gain: g * 0.2, ratio: 1.41, index: 0.7, to: bus }); };
  const voice = (n: number, t: number, d: number, g: number, cut: number) => { for (const de of [-7, 6]) A.note(midi(n), { at: t, type: 'sawtooth', detune: de, gain: g * 0.5, attack: d * 0.4, dur: d * 0.6, release: d * 0.55, cutoff: cut, q: 0.6, reverb: 0.5, to: bus, pan: de / 14 }); };
  const awake = () => PHRASE.map((n, i) => ({ n, i })).filter(({ i }) => bells.get(BELLS[i].id).awake);
  return {
    start() {
      lp = A.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; lp.Q.value = 0.4; const g = A.ac.createGain(); g.gain.value = 0.95; lp.connect(g).connect(A.music); bus = lp; ctx.track(() => { lp.disconnect(); g.disconnect(); });
      beds = { shelf: A.bed({ type: 'bandpass', cutoff: 900, q: 0.4, gain: 0 }), deep: A.bed({ cutoff: 120, q: 1.2, gain: 0.0 }), press: A.bed({ type: 'bandpass', cutoff: 260, q: 2.5, gain: 0 }), drip: 0 };
      // Harmony: one chord every eight seconds or so.
      A.clock(60, 1, (step, t) => {
        const c = (now.breath > 0.4 ? BRIGHT : CHORDS)[Math.floor(step / 8) % 6], s8 = step % 8;
        if (s8 === 0) { A.note(midi(c[0]), { at: t, type: 'sine', gain: 0.17 + 0.08 * now.deep, attack: 2, dur: 6, release: 4, to: bus }); const k = 0.018 + 0.016 * now.breath; for (let i = 1; i < (now.deep > 0.6 && now.breath < 0.4 ? 3 : 5); i++) voice(c[i] - (now.deep > 0.6 ? 12 : 0), t + i * 0.35, 8.5, k, 500 + 900 * now.shelf + 1500 * now.breath + 500 * now.air); }
        // Shelf: a harp of light. City: a lone low string. Garden: a warm pulse. Listener: breath and silence.
        if (now.shelf > 0.2 && R() < 0.72 * now.shelf) { const n = c[1 + R.int(0, 3)] + 12 * R.int(1, 2); A.pluck(midi(n), { at: t + (R() < 0.4 ? 0.5 : 0), gain: 0.13 * now.shelf, dur: 2.6, bright: 0.35, reverb: 0.6, pan: R.range(-0.6, 0.6), to: bus }); }
        if (now.garden > 0.2) { if (step % 2 === 0) A.note(midi(c[0]), { at: t, type: 'triangle', gain: 0.13 * now.garden, dur: 0.18, release: 0.7, cutoff: 260, to: bus }); if (R() < 0.4) A.fm(midi(c[2] + 12 + (R() < 0.3 ? 7 : 0)), { at: t + 0.5, dur: 2.4, gain: 0.04 * now.garden, ratio: 1, index: 2.4, attack: 0.05, reverb: 0.7, pan: R.range(-0.7, 0.7), to: bus }); }
        if (now.city > 0.3 && s8 === 4 && R() < 0.6) { const p = R.pick([[69, 67, 65], [74, 72, 69], [65, 67, 69], [77, 74, 72]]); p.forEach((n, i) => A.note(midi(n - (now.breath > 0.4 && n % 12 === 5 ? -1 : 0)), { at: t + i * 1.05, type: 'triangle', gain: 0.05 * now.city, attack: 0.25, dur: 0.9, release: 1.2, cutoff: 900, reverb: 0.7, to: bus })); }
        if (now.ear > 0.3 && s8 === 0) A.note(midi(86 + R.pick([0, 3, 7])), { at: t + 1, type: 'sine', gain: 0.02 * now.ear, attack: 2.5, dur: 3, release: 4, reverb: 0.9, to: bus });
      });
      // The changes.
      A.clock(() => 84 + 20 * now.breath, 2, (step, t) => {
        const up = awake(); if (up.length === 0) { if (step % 32 === 12) bell(50, t, 0.035 + 0.02 * now.air); return; } // the station's hum, waiting
        const six = bells.get('vesper').awake, n = up.length; if (row.length !== n) { row = up.map((_, i) => i); change = place = 0; rest = 0; } if (rest > 0) { rest--; return; }
        const who = up[row[place]]; if (who) { const at = BELLS[who.i].at, d = Math.hypot(at[0] - me.x, at[1] - me.y, at[2] - me.z); bell(who.n + (six && who.n === 65 ? 1 : 0) + (n > 3 ? 0 : 12 * (place % 2 ? 0 : 0)), t, (0.035 + 0.075 * (1 - smooth(15, 190, d)) + 0.03 * now.breath), clamp((at[0] - me.x) / 200, -0.6, 0.6)); }
        if (++place >= n) { place = 0; for (let i = change % 2; i + 1 < n; i += 2) [row[i], row[i + 1]] = [row[i + 1], row[i]]; change++; if (six) bell(38, t + 0.36, 0.1); rest = six ? 2 : n < 3 ? 13 - n * 2 : change % (2 * n) === 0 ? 14 : 3; }
      });
    },
    update(dt, p) {
      me.copy(p); const air = inAir(p) ? 1 : 0, e = (k: keyof typeof now, v: number, r = 0.6) => { now[k] = damp(now[k], v, r, dt); };
      e('air', air, 3); e('breath', bells.get('vesper').awake ? 1 : 0, 0.4); e('sky', smooth(SEA - 4, SEA + 4, p.y), 2); e('shelf', smooth(30, 95, p.y) * (1 - smooth(-20, 60, p.x)) * (1 - now.sky)); e('deep', smooth(-60, -160, p.y)); e('garden', smooth(-130, -175, p.y) * smooth(60, 130, p.z)); e('ear', 1 - smooth(60, 170, p.distanceTo(LISTENER.face))); e('city', smooth(-110, -80, p.y) * (1 - smooth(20, 60, p.y)) * (1 - smooth(170, 220, p.x)));
      if (!beds) return; const t = A.now; lp.frequency.setTargetAtTime(now.sky > 0.5 ? 9000 : air ? 6500 : 1150 + 900 * now.shelf, t, 0.12);
      beds.shelf.gain.setTargetAtTime(0.02 * now.shelf + 0.13 * now.sky, t, 0.3); beds.shelf.freq.setTargetAtTime(500 + 700 * now.sky + 200 * Math.sin(ctx.time * 0.4), t, 0.5); beds.deep.gain.setTargetAtTime((1 - air) * 0.2 * (0.5 + 0.5 * now.deep) + air * 0.05, t, 0.15); beds.press.gain.setTargetAtTime((1 - air) * 0.045 * Math.min(1, ctx.player.velocity.length() / 9) + air * 0.012, t, 0.2);
      // Air drips.
      if (air && now.sky < 0.5 && (beds.drip -= dt) < 0) { beds.drip = R.range(0.5, 2.6); A.note(R.range(900, 2100), { type: 'sine', gain: 0.018, attack: 0.002, dur: 0.05, release: 0.12, glide: R.range(1400, 3000), reverb: 0.8, pan: R.range(-0.8, 0.8), to: A.ambience }); }
    },
    departure() {
      // The unfinished sentence, rung down and then up; and the sixth note, if you earned it.
      const t = A.now + 0.2, up = [74, 69, 67, 65, 62], ans = [62, 65, 69, 67, 74]; up.forEach((n, i) => { A.fm(midi(n), { at: t + i * 0.42, dur: 5, gain: 0.13, ratio: 2.76, index: 1.2, reverb: 0.7 }); });
      ans.forEach((n, i) => { A.fm(midi(n + 12), { at: t + 2.7 + i * 0.52, dur: 5, gain: 0.1, ratio: 2, index: 1, reverb: 0.8 }); A.pluck(midi(n), { at: t + 2.7 + i * 0.52, dur: 3, gain: 0.2, reverb: 0.5 }); });
      const end = t + 5.8; for (const n of bells.get('vesper').awake ? [38, 50, 57, 62, 66, 74, 81] : [43, 55, 62, 67, 69]) A.note(midi(n), { at: end, type: 'triangle', gain: 0.07, attack: 0.6, dur: 4, release: 5, cutoff: 1800, reverb: 0.8 }); if (bells.get('vesper').awake) A.fm(midi(38), { at: end, dur: 12, gain: 0.3, ratio: 1.19, index: 1.5, reverb: 0.9 });
    },
  };
}
const me = new Vector3();
