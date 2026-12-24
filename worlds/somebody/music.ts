/**
 * The score. One theme, three syllables and a home: some (E) - bo (G) - dy (D), and the B that answers.
 * Every region plays it its own way over the same eight slow bars of three, so that walking from one to another is a modulation, not a cut.
 * The whole answer is only heard once somebody is sitting in the chair.
 */
import type { Vector3 } from 'three';
import { clamp, midi, rng } from '../../src/core';
import type { WorldMusic } from '../../src/core/types';
import type { World } from './parts';

const BARS: { b: number; c: number[] }[] = [ // bass, and an open voicing above it
  { b: 40, c: [59, 64, 66, 67] }, { b: 36, c: [59, 62, 64, 67] }, { b: 43, c: [59, 62, 66, 69] }, { b: 42, c: [57, 62, 64, 66] },
  { b: 40, c: [59, 62, 64, 67] }, { b: 45, c: [57, 60, 64, 67] }, { b: 36, c: [55, 59, 64, 66] }, { b: 38, c: [57, 60, 64, 66] },
];
const HOME: { b: number; c: number[] }[] = [ // when it is answered at last
  { b: 40, c: [59, 64, 67, 71] }, { b: 36, c: [60, 64, 67, 71] }, { b: 43, c: [59, 62, 67, 71] }, { b: 38, c: [57, 62, 66, 69] },
  { b: 36, c: [60, 64, 67, 74] }, { b: 45, c: [60, 64, 67, 71] }, { b: 38, c: [57, 62, 66, 72] }, { b: 43, c: [59, 62, 67, 71] },
];
/** Melody as [sixteenth in the eight bars, midi, length in beats]. */
const THEME: [number, number, number][] = [[0, 64, 1], [4, 67, 1], [12, 74, 3], [24, 71, 4], [48, 64, 1], [52, 67, 1], [60, 76, 2], [68, 74, 1], [72, 71, 3], [84, 69, 2]];
const WHOLE: [number, number, number][] = [[0, 64, 1], [4, 67, 1], [8, 74, 3.5], [24, 71, 5], [44, 67, 1], [48, 64, 1], [52, 67, 1], [56, 76, 1], [60, 74, 3], [72, 78, 1], [76, 76, 1], [80, 74, 1], [84, 71, 3]];
/** Three formants of a mouth: some, bo, dy, and closed. */
const VOWEL = { some: [640, 1190, 2400], bo: [450, 800, 2620], dy: [300, 2250, 3000], hum: [260, 700, 2300] } as const;
type Layer = 'station' | 'stacks' | 'attempts' | 'pit' | 'orchard' | 'body' | 'choir' | 'open' | 'bloom';

export function buildMusic(w: World): WorldMusic {
  const { ctx, story, near } = w, A = ctx.audio, ac = A.ac, r = rng('score'), L = {} as Record<Layer, GainNode>, lv = {} as Record<Layer, number>, all: Layer[] = ['station', 'stacks', 'attempts', 'pit', 'orchard', 'body', 'choir', 'open', 'bloom'];
  let duck: GainNode, started = false, singing: OscillatorNode[] = [], formant: BiquadFilterNode[] = [], breath: ReturnType<typeof A.bed> | null = null, wind: ReturnType<typeof A.bed>, gust: ReturnType<typeof A.bed>, works: ReturnType<typeof A.bed>, t = 0, ducked = 0; const keep: OscillatorNode[] = [];
  const on = (l: Layer) => lv[l] > 0.03;
  /** An endless quiet tone inside a layer, stopped with the world. */
  const drone = (f: number, type: OscillatorType, to: AudioNode, gain: number, cut = 400, wob = 0) => { const o = ac.createOscillator(), g = ac.createGain(), k = ac.createBiquadFilter(); o.type = type; o.frequency.value = f; k.type = 'lowpass'; k.frequency.value = cut; g.gain.value = gain; o.connect(k).connect(g).connect(to); o.start(); keep.push(o); if (wob) { const l = ac.createOscillator(), d = ac.createGain(); l.frequency.value = wob; d.gain.value = gain * 0.5; l.connect(d).connect(g.gain); l.start(); keep.push(l); } return o; };
  /** Felt on a tine: a soft body with a small bright edge. */
  const tine = (n: number, at: number, gain: number, to: AudioNode, dur = 1.8, rv = 0.35, det = 0) => { const f = midi(n) * Math.pow(2, det / 1200); A.fm(f, { at, dur, gain, ratio: 1, index: 0.7, attack: 0.012, reverb: rv, to }); A.fm(f * 2, { at, dur: 0.3, gain: gain * 0.22, ratio: 3.5, index: 0.8, reverb: rv, to }); };
  const box = (n: number, at: number, gain: number, to: AudioNode) => A.fm(midi(n + 12), { at, dur: 1.5, gain, ratio: 4.02, index: 0.55, reverb: 0.4, to });

  function choir() { // Eight throats, one mouth. Built the first time it is needed.
    if (singing.length) return; const mouth = ac.createGain(); mouth.gain.value = 0.2; [0, 1, 2].forEach((i) => { const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = VOWEL.hum[i]; f.Q.value = [6, 9, 11][i]; g.gain.value = [1.5, 0.9, 0.35][i]; mouth.connect(f).connect(g).connect(L.choir); formant.push(f); });
    const low = ac.createBiquadFilter(), lg = ac.createGain(); low.type = 'lowpass'; low.frequency.value = 330; lg.gain.value = 0.25; mouth.connect(low).connect(lg).connect(L.choir); const send = ac.createGain(); send.gain.value = 0.5; L.choir.connect(send).connect(A.send);
    for (let i = 0; i < 8; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = midi(BARS[0].c[i % 4] - (i > 3 ? 12 : 0)); o.detune.value = (i % 2 ? 7 : -7) + i; g.gain.value = i > 3 ? 0.13 : 0.16; o.connect(g).connect(mouth); o.start(); singing.push(o); keep.push(o); }
    const v = ac.createOscillator(), vg = ac.createGain(); v.frequency.value = 4.7; vg.gain.value = 9; v.connect(vg); for (const o of singing) vg.connect(o.detune); v.start(); keep.push(v);
  }
  const say = (v: keyof typeof VOWEL, at: number, slide = 0.12) => formant.forEach((f, i) => f.frequency.setTargetAtTime(VOWEL[v][i], Math.max(at, A.now), slide));

  function step(n: number, at: number) {
    const bar = Math.floor(n / 12) % 8, k = n % 12, song = Math.floor(n / 96), i96 = n % 96, seated = story.seated, H = (seated ? HOME : BARS)[bar], c = H.c, T = seated ? WHOLE : THEME;
    // The Waiting Room: a small waltz on tired tines, winding down and being wound again.
    if (on('station')) { const g = L.station; if (k === 0) tine(H.b, at, 0.1, g, 2.4, 0.2); if (k === 4 || k === 8) { const s = r.range(0, 0.03); tine(c[0], at + s, 0.035, g, 1.1); tine(c[2], at + s + 0.02, 0.03, g, 1.1); if (r() < 0.5) tine(c[3], at + s + 0.04, 0.022, g, 1.1); }
      if (song % 2 === 0) for (const [s, m, d] of T) if (s === i96) { tine(m, at, 0.11, g, 1.4 + d * 0.5); if (song % 4 === 2) box(m, at + 0.02, 0.03, g); } if (song % 2 && k % 4 === 0 && r() < 0.55) box(r.pick(c), at + r.range(0, 0.02), 0.032, g); if (i96 === 95) for (let i = 0; i < 5; i++) A.hit({ at: at + i * 0.075, dur: 0.03, cutoff: 3400, q: 3, gain: 0.018, to: g }); }
    // The Stacks: spoons, bowls, lids; a kitchen at work.
    if (on('stacks')) { const g = L.stacks, pat = [1, 0, 0.35, 0.5, 0, 0.7, 0.3, 0, 0.8, 0, 0.45, 0.3][k]; if (pat && (pat > 0.4 || r() < 0.7)) { const m = [c[0], c[2], c[1] + 12, c[3], c[2], c[1], c[0] + 12, c[2], c[3], c[1], c[2] + 12, c[0]][(k + bar * 5) % 12]; A.pluck(midi(m), { at: at + r.range(0, 0.008), gain: 0.15 * pat, dur: 0.9, bright: 0.75, reverb: 0.15, pan: (k % 5) * 0.2 - 0.4, to: g }); }
      if (k === 0 || k === 7) { A.note(midi(H.b), { at, dur: 0.32, gain: k ? 0.12 : 0.17, type: 'triangle', cutoff: 420, to: g }); A.hit({ at, dur: 0.12, cutoff: 150, q: 1.4, gain: 0.3, to: g }); } if (k === 4 || k === 10) A.hit({ at, dur: 0.16, cutoff: 2100, q: 0.6, gain: k === 4 ? 0.075 : 0.04, attack: 0.02, to: g }); if (k % 2 && r() < 0.6) A.hit({ at, dur: 0.045, cutoff: 6800, q: 0.8, gain: 0.03, to: g });
      if (k === 6 && r() < 0.5) A.fm(midi(c[3] + 12), { at, dur: 0.5, gain: 0.04, ratio: 2.76, index: 1.1, reverb: 0.25, to: g }); if (song % 2) for (const [s, m] of T) if (s === i96) A.pluck(midi(m + 12), { at, gain: 0.14, dur: 1.4, bright: 0.55, reverb: 0.3, to: g }); }
    // The Attempts: somebody learning the tune, starting again, stopping.
    if (on('attempts')) { const g = L.attempts, try_ = song % 3; for (let i = 0; i < THEME.length; i++) { const [s, m0] = THEME[i]; if (s !== i96 || (try_ === 1 && i > 3) || (try_ === 2 && i < 4) || (i > 6 && r() < 0.6)) continue; const wrong = i === 2 && try_ !== 2 ? r.pick([-1, -2, 1]) : i === 3 ? r.pick([0, 0, 1]) : 0, late = r.range(0.02, 0.22); tine(m0 + wrong, at + late, 0.1, g, 2.6, 0.7, r.range(-38, 24)); if (r() < 0.35) tine(m0 + wrong + (r() < 0.5 ? 0 : 1), at + late + 0.42, 0.05, g, 1.6, 0.7, r.range(-40, 40)); }
      if (k === 0 && bar % 4 === 0) A.pad([midi(c[0]), midi(c[1] - 0.18)], { at, dur: 6, gain: 0.05, cutoff: 700, type: 'triangle', to: g }); }
    // The Pit: anvils a long way down, and the furnace breathing.
    if (on('pit')) { const g = L.pit; if (k === 0) { A.note(midi(H.b - 12), { at, dur: 1.9, gain: 0.2, type: 'sine', to: g, release: 1 }); if (bar % 2 === 0) A.hit({ at, dur: 0.7, cutoff: 95, q: 1, gain: 0.45, reverb: 0.4, to: g }); } if ((k === 4 && bar % 2) || (k === 10 && r() < 0.35) || (k === 0 && bar % 4 === 2)) { const m = r.pick([c[0], c[1], c[2]]); A.fm(midi(m + 12), { at, dur: 1.7, gain: 0.055, ratio: 3.42, index: 2.6, reverb: 0.6, pan: r.range(-0.6, 0.6), to: g }); A.hit({ at, dur: 0.05, cutoff: 4200, q: 2, gain: 0.05, reverb: 0.4, to: g }); }
      if (k === 0 && bar % 2 === 0 && breath) { breath.gain.setTargetAtTime(0.2, at, 0.9); breath.gain.setTargetAtTime(0.05, at + 2.7, 1.1); breath.freq.setTargetAtTime(420, at, 0.9); breath.freq.setTargetAtTime(150, at + 2.7, 1.1); } if (song % 2) for (const [s, m] of T) if (s === i96) A.note(midi(m - 24), { at, dur: 1.2, gain: 0.12, type: 'sawtooth', cutoff: 360, release: 0.9, reverb: 0.4, to: g }); }
    // The Orchard: almost nothing. Glass, a whistle from very far away, the theme heard as if through a wall.
    if (on('orchard')) { const g = L.orchard; if (k % 4 === 0 && r() < 0.16) A.fm(midi(r.pick(c) + 24), { at, dur: 4.5, gain: 0.032, ratio: 1.41, index: 0.5, reverb: 0.9, pan: r.range(-0.7, 0.7), to: g }); if (n % 48 === 20) { const f = midi(r.pick([88, 91, 95, 98])); A.note(f, { at, dur: 2.6, gain: 0.012, attack: 0.9, type: 'sine', glide: f * r.pick([0.94, 1.06, 1.12]), release: 1.4, reverb: 0.9, to: g }); } if (song % 2 === 0 && i96 < 40) for (const [s, m] of T) if (s === i96) A.note(midi(m + 12), { at, dur: 1.6, gain: 0.028, attack: 0.25, type: 'sine', release: 1.6, reverb: 0.9, to: g }); }
    // Somebody: a building site the size of a heartbeat.
    if (on('body')) { const g = L.body; if (k === 0) { A.note(74, { at, dur: 0.5, gain: 0.34, type: 'sine', glide: 38, release: 0.3, to: g }); A.hit({ at, dur: 0.09, cutoff: 900, q: 1.2, gain: 0.12, reverb: 0.5, to: g }); A.note(midi(H.b - 12), { at, dur: 2.2, gain: 0.16, type: 'triangle', cutoff: 260, release: 0.8, to: g }); } if (k === 8) { A.note(66, { at, dur: 0.35, gain: bar % 2 ? 0.2 : 0.1, type: 'sine', glide: 40, release: 0.2, to: g }); A.fm(midi(c[bar % 4] + 12), { at, dur: 1.4, gain: 0.028, ratio: 3.42, index: 1.8, reverb: 0.7, pan: bar % 2 ? 0.5 : -0.5, to: g }); }
      if (k === 0 && bar % 2 === 0) A.pad([midi(H.b), ...c.slice(0, 3).map(midi)], { at, dur: 5.2, attack: 1.6, release: 2.6, gain: 0.12, cutoff: 1000, voices: 2, to: g }); if (song % 2 === 0) for (const [s, m, d] of T) if (s === i96) A.note(midi(m), { at, dur: d * 0.85, gain: 0.09, attack: 0.16, type: 'sawtooth', cutoff: 1050, release: 1.1, reverb: 0.5, to: g }); }
    // Open ground between them: the bare interval, now and then, so the walk is never quite silent.
    if (on('open')) { const g = L.open; if (k === 0 && bar % 4 === 0) A.pad([midi(H.b + 12), midi(c[1]), midi(c[3])], { at, dur: 7, attack: 3.2, release: 4, gain: 0.05, cutoff: 760, voices: 2, to: g }); if (song % 2 && (i96 === 0 || i96 === 4 || i96 === 12)) tine(i96 === 0 ? 64 : i96 === 4 ? 67 : 74, at, 0.055, g, 3.2, 0.7); if (k === 8 && r() < 0.14) box(r.pick(c), at, 0.022, g); }
    // The voice.
    if (on('choir') && singing.length) { if (k === 0) { singing.forEach((o, i) => o.frequency.setTargetAtTime(midi(c[i % 4] - (i > 3 ? 12 : 0)), at, 0.09)); L.choir.gain.setTargetAtTime(lv.choir * (0.75 + 0.25 * Math.sin((bar / 8) * 6.28)), at, 0.8); } if (i96 % 48 === 0) say('some', at); if (i96 % 48 === 4) say('bo', at); if (i96 % 48 === 12) say('dy', at, 0.2); if (i96 % 48 === 26) say('hum', at, 0.9); }
    // The answer.
    if (seated && on('bloom')) { const g = L.bloom; if (k === 0) { A.note(midi(H.b), { at, dur: 2.4, gain: 0.13, type: 'triangle', release: 0.9, to: g }); if (bar % 2 === 0) A.pad(c.map((m) => midi(m)), { at, dur: 5, attack: 1.4, release: 2.4, gain: 0.09, cutoff: 1500, voices: 2, to: g }); } for (const [s, m, d] of WHOLE) if (s === i96) { tine(m, at, 0.12, g, 2 + d * 0.5, 0.5); if (song % 2) tine(m + 12, at + 0.015, 0.045, g, 2.2, 0.6); if (d >= 3) box(m, at + 0.24, 0.026, g); } if (k % 2 === 0) A.pluck(midi(c[(k / 2) % 4] + (k > 6 ? 12 : 0)), { at, gain: 0.045, dur: 1.5, bright: 0.35, reverb: 0.4, to: g }); }
  }
  return {
    start() {
      if (started) return; started = true; duck = ac.createGain(); duck.connect(A.music); for (const l of all) { L[l] = ac.createGain(); L[l].gain.value = 0; L[l].connect(duck); lv[l] = 0; }
      drone(41.2, 'sawtooth', L.pit, 0.11, 170, 0.09); drone(41.5, 'sawtooth', L.pit, 0.09, 150); drone(61.9, 'triangle', L.pit, 0.05, 300, 0.13); drone(98, 'sine', L.orchard, 0.045, 300, 0.05); drone(98.35, 'sine', L.orchard, 0.04, 300); drone(147.2, 'sine', L.orchard, 0.012, 400, 0.07);
      breath = A.bed({ type: 'bandpass', cutoff: 180, q: 0.8, gain: 0.05, to: L.pit });
      wind = A.bed({ type: 'bandpass', cutoff: 320, q: 0.5, gain: 0.1 }); gust = A.bed({ type: 'bandpass', cutoff: 1100, q: 3.2, gain: 0.012 }); works = A.bed({ type: 'lowpass', cutoff: 95, q: 0.8, gain: 0.12 });
      ctx.track(() => { for (const o of keep) try { o.stop(); o.disconnect(); } catch { /* already gone */ } singing = []; formant = []; });
      story.watch((s) => { if (s.voice) choir(); });
      // Slows as the box runs down at the station, then someone winds it.
      let n = 0; A.clock(() => 66 * (1 - 0.13 * lv.station * Math.max(0, ((n % 96) - 60) / 36)), 4, (s, at) => { n = s; step(s, at); });
      let far = 0; A.clock(20, 1, (_s, at) => { if (--far > 0) return; far = r.int(1, 4); const near1 = clamp(near.body + near.pit), pan = r.range(-0.7, 0.7); if (near.orchard > 0.5) return; for (let i = 0; i < r.int(2, 4); i++) { A.fm(r.pick([311, 392, 466]) * r.range(0.98, 1.02), { at: at + i * 0.62, dur: 1.4, gain: 0.012 + 0.014 * near1, ratio: 3.42, index: 1.5, reverb: 0.8, pan, to: A.ambience }); } });
    },
    update(dt, p: Vector3) {
      if (!started) return; t += dt; ducked = Math.max(0, ducked - dt); duck.gain.setTargetAtTime(ducked > 0 ? 0.35 : 1.6, A.now, ducked > 0 ? 0.6 : 1.6);
      const top = Math.max(near.station, near.stacks, near.attempts, near.pit, near.orchard, near.body), s = story.seated ? 0.45 : 1, voice = story.voice ? clamp(near.body * 1.0 + (story.seated ? 0.5 : 0.12)) : 0;
      // One region leads; neighbours only colour it.
      const g = (v: number) => (top > 0 ? v * (0.35 + 0.65 * smooth01((v - top + 0.5) * 2)) : 0), want: Record<Layer, number> = { station: g(near.station) * 1.15 * s, stacks: g(near.stacks) * 1.1 * s, attempts: g(near.attempts) * 1.2, pit: g(near.pit) * 0.6, orchard: g(near.orchard), body: g(near.body) * 0.65 * (story.seated ? 0.6 : 1), choir: voice * 0.8, open: clamp(1 - top * 1.4) * (story.seated ? 0.4 : 0.9), bloom: story.seated ? 0.8 - 0.35 * near.orchard : 0 };
      for (const l of all) { lv[l] = want[l]; if (l !== 'choir' || !singing.length) L[l].gain.setTargetAtTime(want[l], A.now, 0.9); else if (want.choir < 0.03) L.choir.gain.setTargetAtTime(0, A.now, 0.9); }
      const high = clamp((p.y - 4) / 70), low = clamp(-p.y / 40), wv = 0.55 + 0.45 * Math.sin(t * 0.23) * Math.sin(t * 0.11 + 2); wind.gain.setTargetAtTime((0.07 + 0.12 * high) * (0.5 + wv) * (1 - 0.6 * low), A.now, 0.8); wind.freq.setTargetAtTime(260 + 260 * wv + 300 * high, A.now, 0.8); gust.gain.setTargetAtTime(0.004 + 0.018 * wv * wv * (0.4 + high), A.now, 1); gust.freq.setTargetAtTime(700 + 700 * wv, A.now, 1.4); works.gain.setTargetAtTime(0.05 + 0.12 * Math.max(near.body, near.pit), A.now, 1.2);
    },
    departure() {
      // Sixteen seconds: the theme, said properly, with somebody waving at the end of it.
      ducked = 17; const T0 = A.now + 0.35, q = 0.86, m = A.music, say2 = (b: number, n: number, d: number, g = 0.15) => { tine(n, T0 + b * q, g, m, 1.6 + d * q, 0.55); A.note(midi(n), { at: T0 + b * q, dur: d * q, gain: 0.035, attack: 0.2, type: 'triangle', release: 1.2, reverb: 0.5, to: m }); };
      const mel: [number, number, number][] = [[0, 64, 1], [1, 67, 1], [2, 74, 2.5], [5, 71, 2], [7, 64, 1], [8, 67, 1], [9, 76, 1.5], [10.5, 74, 1.5], [12, 78, 1], [13, 79, 1], [14, 74, 1], ...(story.seated ? [[15, 71, 4]] as [number, number, number][] : [[15, 69, 1], [16, 71, 3.5]] as [number, number, number][])]; mel.forEach(([b, n, d]) => { say2(b, n, d); if (b >= 7) box(n, T0 + b * q + 0.02, 0.028, m); });
      const ch: [number, number, number[]][] = [[2, 36, [55, 59, 64]], [5, 43, [59, 62, 67]], [8, 45, [60, 64, 67]], [10.5, 38, [57, 62, 66]], [13, 36, [60, 64, 67]], [15, story.seated ? 43 : 40, [59, 62, 67]]]; ch.forEach(([b, bass, c], i) => { const at = T0 + b * q; A.note(midi(bass), { at, dur: 2 * q, gain: 0.13, type: 'triangle', release: 1.4, to: m }); A.pad(c.map(midi), { at, dur: 1.9 * q, attack: 0.7, release: i === 5 ? 3.2 : 1.5, gain: 0.11, cutoff: 1250, voices: 2, to: m }); c.forEach((n, j) => A.pluck(midi(n), { at: at + 0.1 + j * 0.16, gain: 0.06, dur: 1.6, bright: 0.3, reverb: 0.4, to: m })); });
      if (singing.length) { say('some', T0); say('bo', T0 + q); say('dy', T0 + 2 * q, 0.2); say('some', T0 + 7 * q); say('bo', T0 + 8 * q); say('dy', T0 + 9 * q, 0.2); say('hum', T0 + 15 * q, 0.9); }
    },
  };
}
const smooth01 = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
