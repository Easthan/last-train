/** The sun song: five verses, each a phrase. What has not been freed is a silence of the right length. */
import { Vector3 } from 'three';
import { clamp, midi, smooth, type WorldContext } from '../../src/core';
import { sing, type Vowel } from './sound';

export type VerseId = 'hall' | 'shout' | 'pit' | 'organ' | 'ear';
export const VERSES: VerseId[] = ['hall', 'shout', 'pit', 'organ', 'ear'];
// [note, beat, length] in eighths of a phrase of 16.
type N = [number, number, number];
const SONG: Record<VerseId, { tune: N[]; low: N[]; chord: number[]; dawn: number[] }> = {
  hall: { tune: [[62, 0, 3], [69, 3, 3], [67, 6, 2], [69, 8, 4], [65, 12, 4]], low: [[57, 0, 6], [60, 6, 6], [57, 12, 4]], chord: [38, 57, 62, 65], dawn: [41, 57, 60, 65] },
  shout: { tune: [[69, 0, 2], [72, 2, 2], [74, 4, 4], [72, 8, 3], [69, 11, 1], [67, 12, 4]], low: [[65, 0, 8], [64, 8, 4], [60, 12, 4]], chord: [41, 57, 60, 67], dawn: [36, 55, 60, 64] },
  pit: { tune: [[65, 0, 2], [67, 2, 2], [69, 4, 2], [74, 6, 4], [72, 10, 2], [70, 12, 4]], low: [[62, 0, 6], [65, 6, 6], [62, 12, 4]], chord: [34, 53, 58, 62], dawn: [38, 53, 57, 62] },
  organ: { tune: [[74, 0, 2], [76, 2, 2], [77, 4, 4], [76, 8, 2], [74, 10, 2], [72, 12, 4]], low: [[70, 0, 8], [67, 8, 4], [64, 12, 4]], chord: [43, 55, 58, 62], dawn: [34, 53, 58, 65] },
  ear: { tune: [[67, 0, 2], [69, 2, 2], [65, 4, 4], [64, 8, 4], [62, 12, 4]], low: [[60, 0, 4], [57, 4, 4], [61, 8, 4], [57, 12, 4]], chord: [45, 52, 57, 61], dawn: [36, 52, 58, 60] },
};
const DAWN_END: Record<number, number> = { 62: 65, 64: 67, 61: 64 };
export class Score {
  have = new Set<VerseId>(); dawn = false; /** 0..1 loudness of the phrase now, for the sky and the lake. */ level = 0; now: VerseId = 'hall'; note = 62; private near = { town: 0, shout: 0, pit: 0, lake: 0, bell: 0, ear: 0, sky: 0 }; private amb: Record<string, ReturnType<WorldContext['audio']['bed']>> = {}; private hits: { t: number; n: number }[] = [];
  constructor(private ctx: WorldContext, private places: Record<'town' | 'shout' | 'pit' | 'lake' | 'bell' | 'ear', { at: Vector3; r: number }>) {}
  /** One verse in its own voice, starting at t with eighths of e seconds. */
  phrase(v: VerseId, t: number, e: number, gain = 1, to?: AudioNode) {
    const a = this.ctx.audio, s = SONG[v], lift = (n: number) => (this.dawn && v === 'ear' ? DAWN_END[n] ?? n : n);
    s.tune.forEach(([n0, b, l]) => {
      const n = lift(n0), at = t + b * e, d = l * e * 0.92; this.hits.push({ t: at, n });
      if (v === 'hall') { a.note(midi(n), { at, dur: d, type: 'sawtooth', cutoff: 1900, q: 1.6, gain: 0.1 * gain, attack: 0.09, release: 0.35, reverb: 0.55, to }); a.note(midi(n) * 1.003, { at, dur: d, type: 'triangle', gain: 0.07 * gain, attack: 0.12, reverb: 0.4, to }); }
      else if (v === 'shout') { sing(a, midi(n), { at, dur: d, vowel: 'ah', gain: 0.13 * gain, attack: 0.12, reverb: 0.7, to, pan: -0.25 }); sing(a, midi(n - 5), { at: at + 0.02, dur: d, vowel: 'oh', gain: 0.07 * gain, attack: 0.16, reverb: 0.7, to, pan: 0.35 }); }
      else if (v === 'pit') { sing(a, midi(n - 12), { at, dur: d, vowel: 'mm', to2: 'oh', gain: 0.2 * gain, attack: 0.14, reverb: 0.6, to }); a.pluck(midi(n - 12), { at, gain: 0.14 * gain, dur: 2, bright: 0.2, reverb: 0.4, to }); }
      else if (v === 'organ') { [1, 2, 3].forEach((k) => a.note(midi(n) * k, { at, dur: d, type: 'sine', gain: (0.1 / k) * gain, attack: 0.07, release: 0.5, reverb: 0.7, to })); a.hit({ at, cutoff: 2800, dur: 0.07, gain: 0.03 * gain, to: to ?? a.music }); }
      else { sing(a, midi(n + 12), { at, dur: d, vowel: 'oo', gain: 0.09 * gain, attack: 0.1, vib: 7, reverb: 0.8, to }); a.fm(midi(n + 12), { at, dur: 1.8, ratio: 3, index: 0.9, gain: 0.05 * gain, reverb: 0.7, to }); }
    });
    s.low.forEach(([n, b, l]) => a.note(midi(lift(n) - 12), { at: t + b * e, dur: l * e, type: 'triangle', cutoff: 700, gain: 0.07 * gain, attack: 0.2, release: 0.5, reverb: 0.5, to }));
  }
  start() {
    const a = this.ctx.audio, r = this.ctx.rng, e = 60 / 74 / 2; this.amb = { wind: a.bed({ cutoff: 340, gain: 0.05, q: 1.2 }), high: a.bed({ type: 'bandpass', cutoff: 1900, q: 5, gain: 0.006 }), deep: a.bed({ cutoff: 85, gain: 0.0, q: 3 }) };
    a.clock(74, 2, (step, t) => {
      const cyc = step % 88, k = Math.min(4, Math.floor(cyc / 16)), b = cyc - k * 16, v = VERSES[k], on = this.have.has(v), n = this.near, S = SONG[v], ch = this.dawn ? S.dawn : S.chord, rest = cyc >= 80; this.now = v;
      if (b === 0 && !rest) { if (on) this.phrase(v, t, e, 0.85); a.pad(ch.map(midi), { at: t, dur: e * 15, gain: (on ? 0.1 : 0.05) + n.sky * 0.03 + (this.dawn ? 0.03 : 0), cutoff: on ? 950 : 380, type: 'sawtooth', attack: 2.2, release: 3 }); if (this.have.size >= 3 || this.dawn) a.note(midi(ch[0]), { at: t, dur: e * 12, type: 'sine', gain: 0.14, attack: 0.4, release: 1.5 }); if (!on) a.hit({ at: t + e * 2, dur: e * 9, attack: e * 3, cutoff: midi(S.tune[2][0]) * 2, q: 14, gain: 0.05, to: a.music, reverb: 0.9 }); }
      if (rest) { if (b === 16 && (this.dawn || this.have.size === 5)) a.fm(midi(this.dawn ? 53 : 50), { at: t, dur: 7, ratio: 1.41, index: 2.2, gain: 0.13, reverb: 0.9 }); return; }
      // Each place plays along with its own hands.
      const p = r(), tone = ch[1 + (step * 5 + (step >> 3)) % 3];
      if (n.town > 0.05 && step % 2 === 0 && p < 0.6) a.fm(midi(tone + 24), { at: t, dur: 0.9, ratio: 4, index: 0.7, gain: 0.05 * n.town, reverb: 0.35, pan: p - 0.3 });
      if (n.pit > 0.05 && ((step % 3 === 0 && p < 0.7) || step % 8 === 6)) { a.note(midi(tone), { at: t, dur: 0.09, type: 'sine', gain: 0.17 * n.pit, release: 0.5, reverb: 0.7, pan: 0.5 - p }); if (step % 8 === 4) a.fm(1500 + 300 * p, { at: t, dur: 0.25, ratio: 1.41, index: 1.8, gain: 0.03 * n.pit, reverb: 0.9 }); }
      if (n.lake > 0.05 && step % 4 === 0) a.note(midi(tone + 12), { at: t, dur: e * 5, type: 'sine', gain: 0.075 * n.lake, attack: 0.7, release: 1.8, reverb: 0.9, pan: (p - 0.5) * 1.2 });
      if (n.shout > 0.05 && step % 16 === 8) sing(a, midi(ch[1] - 12), { at: t, dur: e * 6, vowel: 'oh', to2: 'ah', gain: 0.1 * n.shout, attack: 1.2, release: 1.4, reverb: 0.95, glide: midi(ch[2] - 12) });
      if (n.ear > 0.05 && step % 6 === 0) sing(a, midi(tone + 12), { at: t + p * 0.2, dur: 0.6, vowel: 'mm', gain: 0.07 * n.ear, attack: 0.2, release: 0.8, reverb: 1, pan: (p - 0.5) * 1.6 });
      if (n.bell > 0.05 && step % 16 === 0) { a.fm(midi(ch[0] + 12), { at: t, dur: 6, ratio: 1.41, index: 1.6, gain: 0.1 * n.bell, reverb: 1 }); a.fm(midi(ch[0] + 31), { at: t + 0.02, dur: 3.5, ratio: 2.4, index: 0.8, gain: 0.04 * n.bell, reverb: 1 }); }
      if (step % 4 === (step >> 4) % 4 && p < 0.22 + n.sky * 0.4 + this.have.size * 0.05) a.pluck(midi(tone + 12 + (p < 0.1 ? 12 : 0)), { at: t, gain: 0.09, bright: 0.65, dur: 2.2, reverb: 0.8, pan: p * 3 - 0.4 });
      if (this.dawn && step % 4 === 2) a.pluck(midi(ch[1 + (step >> 2) % 3] + 12), { at: t, gain: 0.1, bright: 0.4, dur: 1.4, reverb: 0.4 });
    });
  }
  update(dt: number, p: Vector3) {
    const pl = this.places, n = this.near; for (const k of Object.keys(pl) as (keyof typeof pl)[]) n[k] = 1 - smooth(pl[k].r * 0.45, pl[k].r, Math.hypot(p.x - pl[k].at.x, p.z - pl[k].at.z)); n.sky = smooth(40, 130, p.y);
    const t = this.ctx.audio.now, gust = 0.5 + 0.5 * Math.sin(this.ctx.time * 0.31) * Math.sin(this.ctx.time * 0.117 + 1), in_ = this.ctx.game.inTrain ? 0.35 : 1; this.amb.wind?.gain.setTargetAtTime((0.05 + n.sky * 0.09 + n.bell * 0.05) * (0.5 + gust) * in_ * (1 - n.pit * 0.6), t, 0.6); this.amb.wind?.freq.setTargetAtTime(240 + gust * 260 + n.sky * 200, t, 0.8); this.amb.high?.gain.setTargetAtTime((0.004 + n.sky * 0.014) * gust * in_, t, 0.8); this.amb.high?.freq.setTargetAtTime(1500 + gust * 1300, t, 1.2); this.amb.deep?.gain.setTargetAtTime((n.pit * 0.35 + n.shout * 0.22) * in_, t, 1);
    let l = 0; while (this.hits.length && this.hits[0].t < t - 0.8) this.hits.shift(); for (const h of this.hits) if (h.t <= t) { l = Math.max(l, Math.exp(-(t - h.t) * 2.2)); this.note = h.n; } this.level += (clamp(l) - this.level) * Math.min(1, dt * 9);
  }
  /** As the train pulls out: the whole song at a run, five lines of it, each freezing in the air. */
  departure() { const a = this.ctx.audio, t = a.now + 0.4, e = 0.205; VERSES.forEach((v, i) => { const own = this.have.has(v); this.phrase(v, t + i * 16 * e, e, own ? 1.15 : 0.5, a.sfx); a.pad(SONG[v][this.dawn ? 'dawn' : 'chord'].map(midi), { at: t + i * 16 * e, dur: 15 * e, gain: 0.11, cutoff: 1100, attack: 0.5, release: 1.4 }); }); a.fm(midi(this.dawn ? 53 : 50), { at: t + 80 * e, dur: 8, ratio: 1.41, index: 2, gain: 0.2, reverb: 1 }); }
}
