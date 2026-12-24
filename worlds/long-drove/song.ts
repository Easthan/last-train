/** The score. Every beast is a voice; a name is four notes; the more of them you have sung, the more of them sing. */
import type { Vector3 } from 'three';
import { clamp, damp, midi, rng, type WorldContext } from '../../src/core';
import { NAMES } from './herd';
export interface Hear { near: Record<string, number>; known: string[]; depth: number; height: number; riding: boolean; finale: boolean; rest: number }
const CH = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 69], [43, 55, 59, 62, 69], [45, 52, 57, 61, 64], [50, 57, 61, 66, 71], [52, 55, 59, 62, 66], [43, 50, 59, 62, 66], [45, 57, 62, 64, 69]];
export function buildSong(ctx: WorldContext, hear: () => Hear) {
  const A = ctx.audio, R = rng('song'); type Bed = ReturnType<typeof A.bed>; let h: Hear = hear(), wind: Bed | null = null, low: Bed | null = null, rush: Bed | null = null, tension = 0;
  /** A kine's voice: a long bend of low sound with breath in it. */
  const voice = (notes: number[], at = A.now, gain = 0.2, to?: AudioNode) => { notes.forEach((n, i) => { const t = at + i * 0.72, f = midi(n - 24), d = i === 3 ? 2.6 : 0.95; A.note(f * 0.97, { at: t, dur: d, gain, attack: 0.18, release: 1.2, type: 'sawtooth', cutoff: 520, glide: f, reverb: 0.8, to }); A.note(f * 2.005, { at: t + 0.03, dur: d, gain: gain * 0.4, attack: 0.25, release: 1.4, type: 'sine', reverb: 0.8, to }); A.note(f * 0.5, { at: t, dur: d, gain: gain * 0.7, attack: 0.2, release: 1, type: 'triangle', reverb: 0.3, to }); }); };
  /** Your own voice: a small whistle. */
  const whistle = (notes: number[], at = A.now) => notes.forEach((n, i) => { A.note(midi(n) * 0.985, { at: at + i * 0.34, dur: i === 3 ? 0.9 : 0.3, gain: 0.17, attack: 0.05, release: 0.35, type: 'sine', glide: midi(n), reverb: 0.55, to: A.sfx }); A.hit({ at: at + i * 0.34, dur: 0.3, gain: 0.02, cutoff: midi(n) * 2, q: 6 }); });
  const ring = (notes: number[], at = A.now, gain = 0.15) => notes.forEach((n, i) => { A.fm(midi(n), { at: at + i * 0.4, dur: 3.4, gain, ratio: 2.76, index: 1.5, reverb: 0.6, to: A.sfx }); });
  const lead: Record<string, (n: number, t: number, g: number) => void> = {
    bower: (n, t, g) => A.pluck(midi(n), { at: t, gain: g * 0.42, bright: 0.45, dur: 2.2, reverb: 0.5, pan: -0.35 }), tarn: (n, t, g) => A.fm(midi(n), { at: t, gain: g * 0.17, ratio: 1, index: 0.9, dur: 2.8, reverb: 0.8, pan: 0.35 }),
    hush: (n, t, g) => { A.note(midi(n), { at: t, gain: g * 0.18, type: 'triangle', attack: 0.12, dur: 1, release: 1.2, cutoff: 900, reverb: 0.7, pan: -0.15 }); A.note(midi(n - 12), { at: t, gain: g * 0.13, type: 'sine', attack: 0.15, dur: 1.2, release: 1.3, reverb: 0.5 }); }, vane: (n, t, g) => { A.note(midi(n), { at: t, gain: g * 0.075, type: 'square', cutoff: 2600, attack: 0.06, dur: 0.6, release: 0.9, reverb: 0.9, pan: 0.2 }); }, first: (n, t, g) => { A.fm(midi(n + 12), { at: t, gain: g * 0.13, ratio: 3.01, index: 0.8, dur: 4, reverb: 1 }); } };
  return { voice, whistle, ring,
    music: {
      start() {
        wind = A.bed({ type: 'bandpass', cutoff: 420, q: 0.5, gain: 0.06 }); low = A.bed({ cutoff: 110, gain: 0.05 }); rush = A.bed({ type: 'bandpass', cutoff: 900, q: 0.7, gain: 0 });
        A.clock(() => 58 + (h.riding ? 10 : 0) + (h.finale ? 6 : 0), 4, (step, t) => {
          const bar = Math.floor(step / 16), s = step % 16, c = CH[bar % CH.length], under = h.depth > 0.4, up = h.height > 0.4; if (bar % 2 === 0 && s === 0) A.pad(c.slice(0, under ? 3 : 5).map((n) => midi(n - (under ? 12 : 0))), { at: t, dur: 9.5, gain: under ? 0.1 : 0.085, cutoff: under ? 420 : up ? 1500 : 900, reverb: 0.55 } as never);
          if (s === 0 || (s === 10 && h.riding)) A.note(midi(c[0] - 12), { at: t, dur: 2.2, gain: 0.13, attack: 0.09, release: 1.4, type: 'sine' });
          if (h.riding && s % 4 === 2) A.hit({ at: t, filter: 'lowpass', cutoff: 150, dur: 0.24, gain: 0.13, to: A.music }); if (h.riding && s % 2 === 0) A.pluck(midi(c[(step / 2) % 5 | 0] + 12), { at: t, gain: 0.07 + 0.05 * tension, dur: 1.1, bright: 0.3, reverb: 0.4 });
          const voices = Object.keys(lead).filter((k) => (h.near[k] ?? 0) > 0.05); if (voices.length) { const who = voices[bar % voices.length], n = NAMES[who], g = clamp(0.25 + (h.near[who] ?? 0)); const rh = [0, 3, 6, 10]; const i = rh.indexOf(s); if (i >= 0 && bar % 4 !== 3) { const v = bar % 4 === 1 ? n[3 - i] : n[i]; lead[who](v - (under ? 12 : 0), t, g); if (h.finale && i % 2 === 0) lead[voices[(bar + 1) % voices.length]](v - 12, t + 0.02, g * 0.6); } if (bar % 4 === 3 && s % 4 === 0 && R() < 0.7) lead[who](c[2 + (s / 4) % 3 | 0] + 12, t, g * 0.6); }
          else if (s % 4 === 0 && R() < 0.34) A.pluck(midi(c[R.int(1, 4)] + 12), { at: t, gain: 0.16, dur: 2.6, bright: 0.25, reverb: 0.7, pan: R.range(-0.4, 0.4) });
          if (up && s % 8 === 4 && R() < 0.55) A.fm(midi(c[R.int(2, 4)] + 24), { at: t, gain: 0.04, ratio: 3.5, index: 0.5, dur: 3, reverb: 1, pan: R.range(-0.6, 0.6) }); if (h.rest > 0.2 && s === 8) A.note(midi(c[1] + 12), { at: t, dur: 2.4, gain: 0.06 * h.rest, attack: 0.7, release: 1.6, type: 'sine', reverb: 1 });
        });
      },
      update(dt: number, _p: Vector3) { h = hear(); tension = damp(tension, h.riding ? 1 : 0, 0.4, dt); const t = A.now; wind?.gain.setTargetAtTime(h.depth > 0.5 ? 0.015 : 0.045 + 0.05 * h.height, t, 0.6); wind?.freq.setTargetAtTime(360 + 380 * h.height + 120 * Math.sin(t * 0.23), t, 0.8); low?.gain.setTargetAtTime(0.04 + 0.13 * h.depth, t, 0.6); rush?.gain.setTargetAtTime(h.riding ? 0.06 : 0, t, 0.9); },
      /** All the names in a row, rising: the drovers' farewell. */
      departure() { const t = A.now + 0.1; ['hush', 'bower', 'tarn', 'vane'].forEach((k, i) => NAMES[k].forEach((n, j) => { const at = t + i * 1.28 + j * 0.32; A.pluck(midi(n), { at, gain: 0.27, dur: 2.6, bright: 0.5, reverb: 0.7 }); if (i > 1) A.pluck(midi(n - 12), { at, gain: 0.14, dur: 2.2, reverb: 0.6 }); })); A.pad([50, 57, 62, 66, 69, 74].map(midi), { at: t + 5, dur: 7, gain: 0.12 }); voice(NAMES.first, t + 5.2, 0.16); },
    } };
}
