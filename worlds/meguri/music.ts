/** Meguri's score: a slow plucked line over a held chord. Each season has its own tune-set and pace, and each century its own weight. */
import type { Vector3 } from 'three';
import { midi, rng, type WorldContext, type WorldMusic } from '../../src/core';
import { bearing, TAU } from './layout';

/** Spring, summer, autumn, winter: scale (semitones), root, seconds a chord lasts, chance of a note on each beat. */
const FACES = [
  { root: 62, scale: [0, 2, 4, 7, 9], chord: [0, 7, 14], every: 0.5, bright: 0.55 },
  { root: 60, scale: [0, 2, 5, 7, 9], chord: [0, 5, 12], every: 0.36, bright: 0.4 },
  { root: 57, scale: [0, 2, 3, 7, 8], chord: [0, 7, 15], every: 0.44, bright: 0.5 },
  { root: 52, scale: [0, 1, 5, 7, 8], chord: [0, 7, 12], every: 0.24, bright: 0.3 },
] as const;

export function makeMusic(ctx: WorldContext, lap: () => number): WorldMusic {
  const A = ctx.audio, r = rng('meguri-score'); let face = 0, step = 3;
  const tone = (f: (typeof FACES)[number], i: number) => midi(f.root + 12 + f.scale[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5));
  return {
    start() {
      const wind = A.bed({ type: 'bandpass', cutoff: 340, q: 0.5, gain: 0.05 }); void wind;
      A.clock(66, 2, (n, at) => {
        const f = FACES[face], old = lap() < 0, late = lap() > 0;
        if (n % 16 === 0) A.pad(f.chord.map((c) => midi(f.root - 12 + c)), { at, dur: 7, gain: 0.1, cutoff: late ? 520 : 780, type: 'triangle' });
        if (n % 16 === 8 && r() < 0.6) A.note(midi(f.root + 24 + f.scale[Math.floor(r() * 5)]), { at, type: 'sine', gain: 0.045, attack: 0.5, dur: 2.6, release: 2, reverb: 0.8 });
        const weight = n % 4 === 0 ? 1.4 : n % 2 === 0 ? 1 : 0.45;
        if (r() < f.every * weight) { step = Math.max(0, Math.min(9, step + Math.round((r() - 0.5) * 5))); const pan = (r() - 0.5) * 0.7; A.pluck(tone(f, step), { at, dur: 2.4, gain: 0.2, bright: f.bright * (old ? 0.7 : 1), pan, reverb: late ? 0.7 : 0.35 }); if (r() < 0.14) A.pluck(tone(f, step + 2), { at: at + 0.11, dur: 2, gain: 0.12, bright: f.bright, pan, reverb: 0.5 }); }
        if (n % 32 === 0) A.fm(midi(f.root - 12), { at, dur: 6, ratio: 1.41, index: 0.8, gain: 0.07, reverb: 0.7 });
      });
    },
    update(_dt: number, p: Vector3) { face = Math.floor(bearing(p.x, p.z) / (TAU / 4)) % 4; },
    /** Once round the year: one bar from every face, ending where it began. */
    departure() { const t = A.now + 0.2; [0, 1, 2, 3, 0].forEach((q, b) => { const f = FACES[q]; [0, 2, 4, 5].forEach((i, k) => A.pluck(tone(f, i + (b === 4 ? 5 : 0)), { at: t + b * 1.7 + k * 0.4, dur: 2.6, gain: 0.26, bright: 0.6, reverb: 0.5 })); A.pad(f.chord.map((c) => midi(f.root - 12 + c)), { at: t + b * 1.7, dur: 1.6, attack: 0.3, release: 1.6, gain: 0.1, type: 'triangle' }); }); },
  };
}
