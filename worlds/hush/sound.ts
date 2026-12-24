/** Voices made from nothing: a small formant singer, and every sound that was ever frozen here. */
import { midi, type AudioScope } from '../../src/core';

const VOWELS = { oo: [[310, 1], [870, 0.35], [2250, 0.08]], oh: [[430, 1], [820, 0.6], [2700, 0.1]], ah: [[740, 1], [1180, 0.65], [2750, 0.24]], ee: [[290, 1], [2300, 0.3], [3000, 0.22]], mm: [[250, 1], [1000, 0.08], [2200, 0.02]] } as const;
export type Vowel = keyof typeof VOWELS;
export interface SingOpts { vowel?: Vowel; to2?: Vowel; at?: number; dur?: number; gain?: number; attack?: number; release?: number; vib?: number; glide?: number; to?: AudioNode; reverb?: number; pan?: number; breath?: number }
/** One sung note. */
export function sing(a: AudioScope, freq: number, o: SingOpts = {}) {
  const ac = a.ac, t = Math.max(ac.currentTime, o.at ?? 0), d = o.dur ?? 1, at = o.attack ?? 0.09, re = o.release ?? 0.25, end = t + d + re, src = ac.createGain(), out = ac.createGain(), v = o.gain ?? 0.2, trash: AudioNode[] = [src, out];
  const oscs = [-5, 6].map((det) => { const s = ac.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(freq * 0.97, t); s.frequency.exponentialRampToValueAtTime(freq, t + Math.min(0.12, d * 0.3)); if (o.glide) s.frequency.exponentialRampToValueAtTime(o.glide, t + d); s.detune.value = det; s.connect(src); return s; });
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.1 + Math.random() * 0.7; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib ?? 16, t + Math.min(d, 0.7)); lfo.connect(lg); oscs.forEach((s) => lg.connect(s.detune)); trash.push(lg);
  const F = VOWELS[o.vowel ?? 'ah'], G = VOWELS[o.to2 ?? o.vowel ?? 'ah'];
  F.forEach(([f, k], i) => { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.Q.value = 6 + i * 3; b.frequency.setValueAtTime(Math.max(f, i ? 0 : freq), t); b.frequency.linearRampToValueAtTime(Math.max(G[i][0], i ? 0 : freq), t + d); g.gain.value = k * 2.2; src.connect(b).connect(g).connect(out); trash.push(b, g); });
  if (o.breath) a.hit({ at: t, dur: d, attack: at, gain: o.breath * v, cutoff: F[1][0], q: 2, to: o.to ?? a.music, reverb: 0.4 });
  out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(v, t + at); out.gain.setValueAtTime(v, t + Math.max(at, d * 0.8)); out.gain.linearRampToValueAtTime(0.0001, end);
  let n: AudioNode = out; if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = o.pan; out.connect(p); n = p; trash.push(p); } n.connect(o.to ?? a.music); if (o.reverb) { const r = ac.createGain(); r.gain.value = o.reverb; n.connect(r).connect(a.send); trash.push(r); }
  for (const s of [...oscs, lfo]) { s.start(t); s.stop(end + 0.05); } lfo.onended = () => trash.forEach((x) => x.disconnect());
}
const ice = (a: AudioScope, t: number, to: AudioNode | undefined, n = 7, gain = 0.05) => { for (let i = 0; i < n; i++) { const k = Math.random(); a.fm(2200 + k * 3600, { at: t + Math.pow(k, 1.5) * 0.5, dur: 0.12 + Math.random() * 0.3, gain: gain * (0.4 + Math.random()), ratio: 2.76, index: 1.4, to, reverb: 0.5 }); a.hit({ at: t + Math.random() * 0.4, cutoff: 5200, q: 3, dur: 0.03, gain: gain * 1.2, to }); } };
/** Ice letting go of a sound. */
export const crackle = ice;
/** Your own call: a clear note, ice running outward, and the valley giving it back. */
export function callSound(a: AudioScope, n: number) {
  const t = a.now, f = midi(n); sing(a, f, { vowel: 'oo', to2: 'ah', dur: 0.85, gain: 0.3, attack: 0.05, release: 0.5, vib: 10, to: a.sfx, reverb: 0.6, breath: 0.25 }); a.fm(f * 2, { at: t + 0.05, dur: 2.4, gain: 0.05, ratio: 3.01, index: 1.1, to: a.sfx, reverb: 0.8 });
  for (let i = 0; i < 16; i++) a.fm(f * 4 * Math.pow(2, i / 24), { at: t + 0.06 + i * 0.045, dur: 0.22, gain: 0.018, ratio: 2.76, index: 0.9, to: a.sfx, reverb: 0.5 });
  [0.62, 1.35, 2.2].forEach((d, i) => sing(a, f, { at: t + d, vowel: 'oo', dur: 0.5, gain: 0.06 / (i + 1), release: 0.7, to: a.sfx, reverb: 0.9, pan: i % 2 ? 0.7 : -0.7 }));
}
type Play = (a: AudioScope, t: number, to: AudioNode) => void;
const S = (a: AudioScope, f: number, t: number, d: number, to: AudioNode, v: Vowel = 'ah', gain = 0.35, glide?: number) => sing(a, f, { at: t, dur: d, to, vowel: v, gain, glide, attack: 0.02, release: 0.08, vib: 4, reverb: 0.3 });
/** Speech without words: a run of syllables with the tune of a sentence. */
const say = (a: AudioScope, t: number, to: AudioNode, base: number, tune: number[], rate = 0.17) => tune.forEach((k, i) => S(a, base * Math.pow(2, k / 12), t + i * rate, rate * 0.62, to, (['ah', 'ee', 'oh', 'oo', 'ah'] as Vowel[])[(i * 3 + Math.round(base)) % 5], 0.42, base * Math.pow(2, (k - 1) / 12)));
export const SOUNDS: Record<string, Play> = {
  laugh: (a, t, to) => [0, 1, 2, 3, 4, 5].forEach((i) => S(a, 420 - i * 22, t + i * 0.15, 0.07, to, 'ah', 0.5 - i * 0.04, 360 - i * 22)),
  child: (a, t, to) => [0, 1, 2, 3, 4, 5, 6].forEach((i) => S(a, 700 + (i % 3) * 90, t + i * 0.12 + (i > 3 ? 0.2 : 0), 0.06, to, 'ee', 0.4, 620)),
  dog: (a, t, to) => [0, 0.34, 0.95].forEach((d) => { S(a, 310, t + d, 0.09, to, 'oh', 0.8, 170); a.hit({ at: t + d, cutoff: 700, dur: 0.12, gain: 0.3, to }); }),
  hammer: (a, t, to) => [0, 0.42, 0.84, 1.26].forEach((d) => { a.fm(1180, { at: t + d, dur: 0.7, ratio: 1.41, index: 2.4, gain: 0.2, to, reverb: 0.3 }); a.hit({ at: t + d, cutoff: 2600, dur: 0.05, gain: 0.4, to }); }),
  kettle: (a, t, to) => { a.note(1500, { at: t, dur: 1.4, glide: 2350, type: 'sine', gain: 0.16, attack: 0.5, to }); a.hit({ at: t, dur: 1.8, attack: 0.6, cutoff: 5200, gain: 0.15, to }); },
  hello: (a, t, to) => say(a, t, to, 210, [2, 7, 4]), bye: (a, t, to) => say(a, t, to, 190, [7, 5, 0], 0.3), chat: (a, t, to) => { say(a, t, to, 150, [0, 3, 1, 4, 2, -1]); say(a, t + 1.3, to, 260, [5, 3, 6, 2]); },
  ask: (a, t, to) => say(a, t, to, 290, [0, 1, 0, 4, 9]), call: (a, t, to) => say(a, t, to, 330, [0, 5, 4], 0.4), whisper: (a, t, to) => [0, 1, 2, 3, 4, 5].forEach((i) => a.hit({ at: t + i * 0.17, dur: 0.13, attack: 0.03, cutoff: 1500 + (i % 3) * 900, q: 2.5, gain: 0.35, to })),
  fiddle: (a, t, to) => [74, 77, 81, 79, 77, 74].forEach((n, i) => a.note(midi(n), { at: t + i * 0.17, dur: 0.15, type: 'sawtooth', cutoff: 2600, gain: 0.16, attack: 0.03, release: 0.08, to, reverb: 0.4 })),
  accordion: (a, t, to) => [[62, 69, 74], [65, 69, 77], [60, 67, 72]].forEach((c, i) => c.forEach((n) => a.note(midi(n), { at: t + i * 0.4, dur: 0.34, type: 'square', cutoff: 1500, gain: 0.07, attack: 0.05, to, reverb: 0.3 }))),
  glass: (a, t, to) => [88, 93, 90].forEach((n, i) => a.fm(midi(n), { at: t + i * 0.12, dur: 1.4, ratio: 2.7, index: 1, gain: 0.14, to, reverb: 0.5 })),
  steps: (a, t, to) => [0, 1, 2, 3, 4].forEach((i) => a.hit({ at: t + i * 0.36, cutoff: 1900, q: 0.4, dur: 0.16, gain: 0.35, to })), saw: (a, t, to) => [0, 1, 2, 3].forEach((i) => a.hit({ at: t + i * 0.45, cutoff: i % 2 ? 1500 : 2100, q: 1.5, dur: 0.38, attack: 0.15, gain: 0.3, to })),
  door: (a, t, to) => { a.note(190, { at: t, dur: 0.7, glide: 320, type: 'sawtooth', cutoff: 900, q: 8, gain: 0.12, to }); a.hit({ at: t + 0.85, cutoff: 130, filter: 'lowpass', dur: 0.3, gain: 0.8, to }); }, snore: (a, t, to) => [0, 1.1].forEach((d) => { a.note(78, { at: t + d, dur: 0.6, type: 'sawtooth', cutoff: 420, q: 5, gain: 0.3, attack: 0.25, to }); a.hit({ at: t + d + 0.65, dur: 0.4, cutoff: 900, attack: 0.1, gain: 0.12, to }); }),
  sneeze: (a, t, to) => { S(a, 260, t, 0.35, to, 'ah', 0.3, 390); a.hit({ at: t + 0.42, cutoff: 2400, dur: 0.28, gain: 0.7, to }); S(a, 330, t + 0.42, 0.1, to, 'oo', 0.5, 180); }, bell: (a, t, to) => [0, 0.5].forEach((d) => a.fm(1046, { at: t + d, dur: 2, ratio: 2.4, index: 2, gain: 0.18, to, reverb: 0.4 })),
  rain: (a, t, to) => { a.hit({ at: t, dur: 3, attack: 0.7, cutoff: 3200, q: 0.3, gain: 0.25, to }); for (let i = 0; i < 26; i++) a.note(900 + Math.random() * 1500, { at: t + Math.random() * 2.6, dur: 0.02, release: 0.05, type: 'sine', gain: 0.07, to }); },
  bird: (a, t, to) => [0, 0.2, 0.32, 0.75, 0.9].forEach((d, i) => a.note(2600 + (i % 2) * 900, { at: t + d, dur: 0.09, glide: 3600 - (i % 2) * 1200, type: 'sine', gain: 0.14, release: 0.05, to, reverb: 0.4 })), whistle: (a, t, to) => [311, 370, 466, 554].forEach((f) => a.note(f, { at: t, dur: 1.7, attack: 0.12, type: 'sawtooth', cutoff: 1700, gain: 0.12, release: 0.8, glide: f * 0.985, to, reverb: 0.7 })),
  lullaby: (a, t, to) => [69, 65, 67, 62].forEach((n, i) => sing(a, midi(n), { at: t + i * 0.55, dur: 0.48, vowel: 'mm', to2: 'oo', gain: 0.4, to, reverb: 0.5 })), heart: (a, t, to) => [0, 0.28, 1.2, 1.48, 2.4, 2.68].forEach((d, i) => a.note(i % 2 ? 44 : 52, { at: t + d, dur: 0.12, type: 'sine', gain: 0.9, glide: 34, release: 0.2, to })),
};
