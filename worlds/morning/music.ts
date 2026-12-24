/** One tune, taken apart. At night only its bones are heard; each lamp gives a voice back its part; at dawn everyone plays it at once. */
import type { Vector3 } from 'three';
import { midi, type WorldContext, type WorldMusic } from '../../src/core';
import { PIVOTS } from './lamps';
/** Eight bars of four, in half-beats: [step, note, length in half-beats]. */
export const TUNE: [number, number, number][] = [
  [0, 74, 4], [4, 78, 2], [6, 81, 2], [8, 83, 3], [11, 81, 1], [12, 78, 4], [16, 79, 2], [18, 78, 2], [20, 76, 2], [22, 71, 2], [24, 76, 6],
  [32, 74, 4], [36, 78, 2], [38, 81, 2], [40, 86, 3], [43, 85, 1], [44, 83, 4], [48, 81, 2], [50, 79, 2], [52, 78, 2], [54, 76, 2], [56, 74, 7],
];
const CH = [[50, 57, 62, 66], [47, 54, 62, 66], [43, 55, 59, 62], [45, 52, 61, 64], [50, 57, 62, 66], [43, 50, 59, 67], [45, 52, 57, 61], [50, 57, 62, 69]];
/** The same bars while there is no sky: open, unresolved. */
const NIGHT = [[38, 45, 52], [38, 45, 53], [36, 43, 50], [33, 45, 52], [38, 45, 52], [34, 41, 53], [36, 43, 52], [33, 40, 52]];
export interface Score extends WorldMusic { state: { lit: boolean[]; dawn: number; day: boolean }; bloom(): void; whistle(at: [number, number, number], low: number, gain?: number): void; lamp(i: number): void }
export function makeMusic(ctx: WorldContext): Score {
  const A = ctx.audio, near = [0, 0, 0, 0, 0, 0], state = { lit: [false, false, false, false, false, false], dawn: 0, day: false }; let edge = 0, high = 0, full = -1, step0 = 0, cur = 0, vault = 1; let wind: ReturnType<typeof A.bed> | null = null, hall: ReturnType<typeof A.bed> | null = null;
  const v = (i: number) => (state.lit[i] ? 0.45 + 0.75 * near[i] : 0);
  const cello = (n: number, t: number, d: number, g: number) => { for (const e of [-5, 5]) A.note(midi(n), { at: t, dur: d, attack: 0.35, release: 0.9, type: 'sawtooth', cutoff: 620, q: 1.2, detune: e, gain: g * 0.5, reverb: 0.5 }); };
  const reed = (n: number, t: number, d: number, g: number) => { A.note(midi(n), { at: t, dur: d, attack: 0.12, release: 0.35, type: 'square', cutoff: 900, gain: g * 0.4, reverb: 0.35, pan: -0.25 }); A.note(midi(n), { at: t, dur: d, attack: 0.2, release: 0.35, type: 'triangle', gain: g * 0.6, detune: 7, pan: -0.25 }); };
  const box = (n: number, t: number, g: number) => A.fm(midi(n + 12), { at: t, dur: 2.4, ratio: 3.98, index: 0.8, gain: g, reverb: 0.6, pan: 0.3 });
  const whistle = (at: [number, number, number], low: number, gain = 1) => { const L = A.engine.listener, d = Math.hypot(at[0] - L.x, at[1] - L.y, at[2] - L.z), t = A.now + d / 340, g = gain * 0.11 / (1 + d / 90), pan = Math.max(-0.8, Math.min(0.8, ((at[0] - L.x) * A.engine.right.x + (at[2] - L.z) * A.engine.right.z) / (d + 1))); for (const [q, w] of [[0, 1], [4, 0.8], [7, 0.75], [12, 0.4]]) { A.note(midi(low + q) * 0.97, { at: t, dur: 1.5, attack: 0.12, release: 1.5, glide: midi(low + q), type: 'triangle', gain: g * w, pan, reverb: 1.1, to: A.sfx }); } A.hit({ at: t, dur: 2, cutoff: 1800, q: 0.6, gain: g * 0.35, attack: 0.15, pan, reverb: 0.8 }); };
  const play = (step: number, t: number) => {
    const s = (cur = step - step0) % 64, bar = Math.floor(s / 8), beat = s % 8, loop = Math.floor((step - step0) / 64), n = state.lit.filter(Boolean).length, sp = 60 / tempo() / 2;
    if (full >= 0 || state.day) { // the whole tune, everybody
      const lead = state.day && full < 0 ? loop % 2 === 0 : true, big = full >= 0 ? 1 : 0.5; const c = CH[bar]; if (beat === 0) { A.pad(c.map(midi), { at: t, dur: 8 * sp, attack: 0.7, release: 2, gain: 0.17 * big + 0.05, cutoff: 1500 }); A.note(midi(c[0] - 12), { at: t, dur: 6 * sp, attack: 0.05, release: 1, type: 'triangle', gain: 0.22 * big + 0.04 }); if (big === 1) A.fm(midi(c[0] + 12), { at: t, dur: 5, ratio: 1.41, index: 1.4, gain: 0.07, reverb: 0.9 }); }
      const arp = c[[0, 2, 1, 3, 2, 3, 1, 2][beat]] + 12; if (big === 1 || s % 2 === 0) A.pluck(midi(arp), { at: t, dur: 1.6, gain: 0.13 * big + 0.03, bright: 0.45, reverb: 0.4, pan: (s % 4) / 6 - 0.25 });
      if (lead) for (const [q, m, l] of TUNE) if (q === s) { box(m, t, 0.09 * big + 0.02); cello(m - 12, t, l * sp * 0.95, 0.15 * big + 0.03); if (big === 1) { reed(m, t, l * sp * 0.9, 0.08); if (loop % 2) A.note(midi(m + 12), { at: t, dur: l * sp, attack: 0.08, release: 0.6, type: 'sine', gain: 0.07, reverb: 0.8 }); if (l >= 2) reed(m - (m % 12 === 2 || m % 12 === 9 ? 5 : 3), t, l * sp * 0.85, 0.04); } }
      if (s === 63 && full > 0) { full--; if (full === 0) { full = -1; state.day = true; } } return; }
    if (beat === 0 && bar % 2 === 0) { const c = NIGHT[bar]; A.pad(c.map(midi), { at: t, dur: 15 * sp, attack: 4, release: 6, gain: 0.1 + 0.012 * n, cutoff: 340 + n * 90 }); }
    if (!n) { if (s === 4 || s === 8 || s === 40) box(s === 4 ? 62 : s === 8 ? 66 : 57, t, 0.035); return; }
    if (v(0) && beat === 0) { A.fm(midi(50), { at: t, dur: 4.5, ratio: 1.41, index: 1.6, gain: 0.09 * v(0), reverb: 0.8 }); if (bar % 4 === 3) A.fm(midi(57), { at: t + sp * 4, dur: 4, ratio: 1.41, index: 1.2, gain: 0.05 * v(0), reverb: 0.8 }); }
    if (v(1) && [0, 3, 5].includes(beat)) A.pluck(midi(CH[bar][[1, 0, 0, 2, 0, 3][beat]] + 12), { at: t, dur: 2, gain: 0.13 * v(1), bright: 0.3, reverb: 0.5, pan: -0.3 });
    if (v(2) && (loop % 2 === 0 ? bar < 3 : bar > 3 && bar < 6)) for (const [q, m] of TUNE) if (q === s) box(m, t, 0.07 * v(2));
    if (v(3) && beat === 4 && bar % 2 === 1) reed(CH[bar][3] + 12, t, sp * 5, 0.11 * v(3));
    if (v(4)) { if (beat === 2 && bar % 2 === 0) A.note(midi(CH[bar][0] + 24), { at: t, dur: 0.5, attack: 0.02, release: 1.6, type: 'sine', glide: midi(CH[bar][0] + 25), gain: 0.07 * v(4), reverb: 1.2, pan: 0.4 }); if (beat === 0 && bar % 4 === 0) A.note(midi(26), { at: t, dur: 6, attack: 2, release: 4, type: 'sine', gain: 0.2 * v(4) }); }
    if (v(5) && beat === 0) cello(CH[bar][bar % 2 ? 2 : 1], t, sp * 7, 0.16 * v(5));
    if (n >= 4 && bar >= 4) for (const [q, m, l] of TUNE) if (q === s) reed(m - 12, t, l * sp * 0.8, 0.035 * n);
  };
  const tempo = () => (full >= 0 ? 74 : state.day ? 66 : 54 + state.lit.filter(Boolean).length * 2);
  return {
    state, whistle,
    start() { A.clock(tempo, 2, play); wind = A.bed({ type: 'bandpass', cutoff: 260, q: 0.5, gain: 0.05 }); hall = A.bed({ cutoff: 140, gain: 0.1 }); },
    update(_dt, p: Vector3) { PIVOTS.forEach((q, i) => { near[i] = Math.max(0, 1 - Math.hypot(p.x - q[0], p.y - q[1], p.z - q[2]) / 130); }); edge = Math.max(0, Math.min(1, (-p.z - 90) / 200)); high = Math.max(0, Math.min(1, (p.y - 20) / 50)); vault = Math.abs(p.x) < 112 && p.z > -88 && p.z < 190 ? 1 : 0; wind?.gain.setTargetAtTime(0.02 + 0.09 * Math.max(edge, high * 0.8), A.now, 0.8); wind?.freq.setTargetAtTime(240 + 260 * high + 160 * edge + 60 * Math.sin(ctx.time * 0.3), A.now, 1.2); hall?.gain.setTargetAtTime(0.05 + 0.09 * vault, A.now, 0.8); },
    /** Everyone comes in, from the top. */
    bloom() { full = 3; step0 += cur + 1; },
    lamp(i: number) { const r = [50, 57, 62, 66, 69, 74][i]; [0, 7, 12, 16, 19].forEach((q, k) => A.fm(midi(r + q), { at: A.now + 0.5 + k * 0.16, dur: 5, ratio: 2, index: 0.8, gain: 0.07, reverb: 1 })); A.note(midi(26), { dur: 1.2, attack: 0.02, release: 2.5, type: 'sine', gain: 0.35, reverb: 0.4 }); A.hit({ cutoff: 300, q: 0.4, dur: 4.5, attack: 1.2, gain: 0.12, reverb: 0.8 }); },
    departure() { const t = A.now + 0.3, b = 0.42, day = state.day || full >= 0; for (const [q, m, l] of TUNE.slice(11)) { box(m, t + (q - 32) * b, 0.12); cello(m - 12, t + (q - 32) * b, l * b, day ? 0.17 : 0.1); if (day) reed(m, t + (q - 32) * b, l * b * 0.9, 0.09); } (day ? CH.slice(4) : [CH[4], CH[1], CH[6], CH[1]]).forEach((c, i) => A.pad(c.map(midi), { at: t + i * 8 * b, dur: 8 * b, attack: 0.8, release: 2.5, gain: 0.2 })); },
  };
}
