/** The score: one sea song taken to pieces by place, and put together again by what the player wakes. */
import { Vector3 } from 'three';
import { clamp, damp, midi, noise2, smooth, type AudioScope, type WorldMusic } from '../../src/core';
import { alive, breakerK, breakerX, CROWN, HEROES, RAFT, surface, WICK, WRECKS } from './layout';
import type { Kit } from './parts';
import { CHORDS, COUNTER, shift, steps, TUNE } from './score-tune';

const BPM = 63, BEAT = 60 / BPM, LAYERS = ['swell', 'raft', 'ghost', 'breaker', 'crown', 'wick', 'under', 'harp', 'flute', 'bells', 'choir', 'full'] as const;
type Layer = (typeof LAYERS)[number];
/** Instruments, all made from the scope's own voices. `to` is always a layer, so a layer's fade takes its echo with it. */
function band(A: AudioScope) {
  const m = midi;
  return {
    /** Wet finger on a glass: slow to speak, two rims that beat against each other. */
    glass(n: number, at: number, d: number, g: number, to: AudioNode) { const f = m(n), k = { at, dur: d, release: 2.2, to, attack: 0.55 }; A.note(f, { ...k, type: 'sine', gain: g }); A.note(f * 1.0025, { ...k, type: 'sine', gain: g * 0.55, attack: 0.9 }); A.note(f * 2.003, { ...k, type: 'sine', gain: g * 0.16, attack: 0.8 }); A.hit({ at, cutoff: f * 2, q: 26, dur: 0.7, attack: 0.3, gain: g * 0.28, to }); },
    /** Two reeds a hair apart, a bellows that leans into the note, and its wheeze. */
    reed(n: number, at: number, d: number, g: number, to: AudioNode, cut = 1500) { const f = m(n), k = { at, dur: d * 0.94, release: 0.16, to, attack: Math.min(0.16, d * 0.25) }; A.note(f, { ...k, type: 'sawtooth', cutoff: cut, gain: g * 0.5, detune: -7 }); A.note(f, { ...k, type: 'square', cutoff: cut * 0.8, gain: g * 0.42, detune: 8 }); },
    wheeze(at: number, d: number, g: number, to: AudioNode) { A.hit({ at, cutoff: 900, q: 0.7, dur: d, attack: d * 0.5, gain: g, to }); },
    bass(n: number, at: number, g: number, to: AudioNode) { A.pluck(m(n), { at, dur: 1.7, gain: g, bright: 0.22, to }); A.note(m(n), { at, type: 'sine', dur: 0.35, release: 0.4, gain: g * 0.32, to }); },
    harp(n: number, at: number, g: number, to: AudioNode) { A.pluck(m(n), { at, dur: 2.4, gain: g, bright: 0.62, to }); },
    flute(n: number, at: number, d: number, g: number, to: AudioNode) { const f = m(n); A.note(f, { at, type: 'triangle', dur: d * 0.92, attack: 0.09, release: 0.25, gain: g, cutoff: 2200, to }); A.note(f * 2, { at, type: 'sine', dur: d * 0.9, attack: 0.16, release: 0.2, gain: g * 0.12, to }); A.hit({ at, cutoff: f * 2, q: 3, dur: 0.16, attack: 0.02, gain: g * 0.4, to }); },
    bell(n: number, at: number, g: number, to: AudioNode, d = 3.4) { A.fm(m(n), { at, dur: d, ratio: 2.76, index: 1.1, gain: g, to }); A.fm(m(n) * 2.01, { at, dur: d * 0.5, ratio: 1.41, index: 0.5, gain: g * 0.3, to }); },
    choir(ns: number[], at: number, d: number, g: number, to: AudioNode, cut = 700) { A.pad(ns.map(m), { at, dur: d, attack: d * 0.4, release: d * 0.55, gain: g, cutoff: cut, type: 'sawtooth', voices: 2, reverb: 0, to }); },
  };
}

export function buildScore(k: Kit): WorldMusic {
  const { ctx, state: st } = k, A = ctx.audio, ac = A.ac, B = band(A), mel = steps(TUNE), ctr = steps(COUNTER), wt = Object.fromEntries(LAYERS.map((l) => [l, 0])) as Record<Layer, number>, bus = {} as Record<Layer, GainNode>, here = new Vector3(0, 0, 40);
  const ECHO: Record<Layer, number> = { swell: 0.95, raft: 0.22, ghost: 0.7, breaker: 0.8, crown: 1, wick: 0.6, under: 1, harp: 0.4, flute: 0.45, bells: 0.7, choir: 0.6, full: 0.35 };
  /** Evens the places out, so walking from one to the next is a change of colour and not of loudness. */
  const TRIM: Record<Layer, number> = { swell: 1.55, raft: 1.45, ghost: 1.3, breaker: 0.68, crown: 1.1, wick: 1.7, under: 0.85, harp: 1, flute: 1, bells: 1, choir: 1, full: 0.95 };
  // Two parked oscillators sing with one bow each: they slide from note to note instead of starting again.
  const voice = (type: OscillatorType, cut: number, vib: number, to: AudioNode) => { const o = ac.createOscillator(), o2 = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain(); o.type = type; o2.type = type; o2.detune.value = 6; l.frequency.value = 5.1; lg.gain.value = 0; l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); f.type = 'lowpass'; f.frequency.value = cut; f2.type = 'peaking'; f2.frequency.value = 1150; f2.gain.value = 7; f2.Q.value = 1.6; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(f2).connect(g).connect(to); for (const x of [o, o2, l]) x.start(); ctx.track(() => { for (const x of [o, o2, l]) { try { x.stop(ac.currentTime + 2); } catch { /* done */ } } });
    return (n: number, at: number, d: number, v: number, slide = 0.05) => { const h = midi(n); for (const x of [o, o2]) x.frequency.setTargetAtTime(h, at, slide); lg.gain.setTargetAtTime(0, at, 0.05); lg.gain.setTargetAtTime(vib, at + 0.35, 0.25); g.gain.setTargetAtTime(v, at, 0.12); g.gain.setTargetAtTime(v * 0.25, at + d * 0.9, 0.09); }; };
  let fiddle: ReturnType<typeof voice> | null = null, round = 0, started = false, duck = 0, own: GainNode | null = null;
  const beds: Record<string, ReturnType<AudioScope['bed']>> = {}; let hulls: GainNode | null = null, tension: { f: AudioParam[]; g: AudioParam } | null = null, whale: GainNode | null = null; const hull = new Vector3(), HULLS = [...WRECKS.map((w) => [w.x, w.z]), ...Object.values(HEROES).map((h) => [h.at[0], h.at[1]]), [RAFT.x - 20, RAFT.z - 20], [RAFT.x + 15, RAFT.z + 30], [RAFT.x - 10, RAFT.z + 55]];
  const R = Math.random, pickBus = (l: Layer) => bus[l], on = (l: Layer) => wt[l] > 0.02;
  const opera = () => { const s = k.parts.raft?.spots ?? {}; for (const n of Object.keys(s)) if (/opera|stage|theat/i.test(n)) return s[n]; return null; };

  /** What each place weighs, from where the player is. */
  const weigh = (p: Vector3, dt: number) => {
    const u = p.y < surface(p.x, p.z) - 3 ? 1 : 0, whole = st.star > 0.5 ? 1 : 0, dry = 1 - u, rr = Math.hypot(p.x - RAFT.x, (p.z - RAFT.z) / 1.35), rc = Math.hypot(p.x - CROWN.x, p.z - CROWN.z), rw = Math.hypot(p.x - WICK.x, p.z - WICK.z), o = opera(), od = o ? Math.hypot(p.x - o[0], (p.y - o[1]) * 1.6, p.z - o[2]) : 1e3;
    const raft = dry * smooth(105, 62, rr), crown = smooth(170, 105, rc) * (u ? 0.35 : 1), wick = dry * smooth(105, 48, rw), br = dry * breakerK(p.z) * smooth(95, 40, Math.abs(p.x - breakerX(p.z) - 8)), ghost = raft * smooth(24, 9, od), rest = 1 - Math.max(raft, crown, wick, br, u);
    const want: Record<Layer, number> = { swell: Math.max(0, rest) * (1 - 0.6 * whole) + crown * 0.25, raft: raft * (1 - 0.85 * ghost) * (1 - 0.8 * whole), ghost: ghost * (1 - whole), breaker: br * (1 - 0.5 * whole), crown: crown * (1 - 0.35 * whole), wick: wick * (1 - 0.5 * whole), under: u * (1 - 0.45 * whole), harp: st.ships.tern ? 0.75 : 0, flute: st.ships.halcyon ? 0.7 : 0, bells: st.ships.letter ? 0.6 : 0, choir: st.ships.drowned ? 0.7 : 0, full: whole * (u ? 0.45 : 0.85) };
    for (const l of LAYERS) { wt[l] = damp(wt[l], want[l], want[l] > wt[l] ? 0.7 : 0.5, dt); if (wt[l] < 0.004 && !want[l]) wt[l] = 0; bus[l].gain.setTargetAtTime(wt[l] * TRIM[l] * (duck > 0 ? 0.12 : 1), A.now, 0.25); }
  };
  const place = (l: Layer) => { const g = ac.createGain(), e = ac.createGain(); g.gain.value = 0; e.gain.value = ECHO[l]; g.connect(A.music); g.connect(e).connect(A.send); if (l === 'ghost') { const f = ac.createBiquadFilter(), i = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 780; f.Q.value = 0.55; i.gain.value = 1.5; i.connect(f).connect(g); ghostIn = i; } bus[l] = g; };
  let ghostIn: AudioNode | null = null;

  /** The song, whole: used far off in the opera, and in full voice when the star is up. */
  const whole = (s: number, at: number, to: AudioNode, v: number) => {
    const bar = Math.floor(s / 6), q = s % 6, [root, ch] = CHORDS[bar], n = mel.get(s), c = ctr.get(s);
    if (n) { B.reed(n.n, at, n.d * BEAT, 0.07 * v, to, 1900); B.flute(n.n + 12, at, n.d * BEAT, 0.035 * v, to); } if (c) B.flute(c.n, at, c.d * BEAT, 0.06 * v, to);
    if (q === 0) { B.bass(root, at, 0.3 * v, to); B.wheeze(at, 1.2, 0.006 * v, to); } if (q === 2 || q === 4) { for (const x of ch) B.harp(x, at + R() * 0.018, 0.045 * v, to); if (q === 4) B.bass(root + 7, at, 0.12 * v, to); }
    if (bar % 4 === 3 && q === 0) B.bell(ch[2] + 12, at, 0.02 * v, to);
  };
  const tick = (step: number, at: number) => {
    const awake = st.star > 0.5, LEN = awake ? 96 : 120; round = step % LEN; const s = round, bar = Math.floor(s / 6), q = s % 6, sung = s < 96, [root, ch] = sung ? CHORDS[bar] : CHORDS[15], n = sung ? mel.get(s) : undefined, c = sung ? ctr.get(s) : undefined;
    if (on('swell')) { // Only its bones: the note each bar stands on, and long air between.
      if (n?.first && (bar % 2 === 0 || bar === 3 || bar === 9 || bar === 15)) B.glass(n.n, at, BEAT * (bar % 4 === 3 ? 6 : 4.4), 0.085, pickBus('swell')); if (q === 0 && bar % 4 === 0) B.glass(root + 12, at + 0.4, BEAT * 9, 0.05, pickBus('swell')); if (n && bar >= 12 && !n.first) B.glass(n.n + 12, at, BEAT * 1.6, 0.022, pickBus('swell'));
      if (q === 3 && bar % 3 === 1) { const f = midi(ch[bar % 3] - 12); A.hit({ at, cutoff: f, q: 34, dur: 3.6, attack: 1.3, gain: 0.55, to: pickBus('swell') }); A.note(f, { at: at + 0.5, type: 'sine', attack: 0.9, dur: 1.6, release: 1.4, gain: 0.02, to: pickBus('swell') }); }
    }
    if (on('raft')) { const t = pickBus('raft'); if (n && !(bar > 7 && bar < 10 && round % 240 > 120)) B.reed(n.n, at, n.d * BEAT, 0.1, t); if (q === 0) { B.bass(root, at, 0.34, t); B.wheeze(at, BEAT * 2.6, 0.02, t); } if ((q === 2 || q === 4) && sung) for (const x of ch) B.reed(x, at, 0.32, 0.022, t, 1000); if (!sung && q === 0 && bar % 2) B.reed(62, at, BEAT * 3, 0.045, t, 900); }
    if (on('ghost') && ghostIn) { if (sung) whole(s, at, ghostIn, 0.85); if (s % 3 === 0) A.hit({ at: at + R() * 0.2, cutoff: 3400, q: 2, dur: 0.03, gain: 0.02, to: bus.ghost }); }
    if (on('breaker') && s % 24 === 0) { const [r2, c2] = CHORDS[sung ? bar : 9]; B.choir([r2 + 12, ...c2, c2[1] + 12], at, BEAT * 11.5, 0.2, pickBus('breaker'), 1100); B.choir([r2], at, BEAT * 12, 0.12, pickBus('breaker'), 260); B.glass(c2[2] + 12, at + BEAT * 5, BEAT * 5, 0.03, pickBus('breaker')); }
    if (on('crown')) { const f0 = midi(root + 12); if (q === 0 || (q === 3 && R() < 0.6)) { const h = [6, 7, 8, 9, 10, 12][Math.floor(R() * 6)]; A.fm(f0 * h, { at: at + R() * 0.1, dur: 5.5, attack: 0.05, ratio: 1.0, index: 0.4, gain: 0.022, pan: R() * 1.4 - 0.7, to: pickBus('crown') }); } if (n?.first) B.bell(n.n + 24, at, 0.018, pickBus('crown'), 5); if (s % 12 === 0) B.glass(root + 12, at, BEAT * 5.5, 0.07, pickBus('crown')); }
    if (fiddle && on('wick')) { if (n) fiddle(n.n, at, n.d * BEAT, 0.06, n.d < 1 ? 0.03 : 0.06); else if (!sung && q === 0) fiddle(bar === 16 ? 62 : 57, at, BEAT * 2.6, 0.02, 0.2); if (q === 0 && bar % 4 === 0) B.glass(root + 24, at, BEAT * 7, 0.02, pickBus('wick')); }
    // Below: a fourth and an octave down, at half the pace, as if heard through the whole depth of it.
    if (on('under')) { const z = Math.floor((step % 240) / 2); if (step % 2 === 0) { const m2 = z < 96 ? mel.get(z) : undefined, b2 = Math.floor(z / 6), t = pickBus('under'); if (m2) { const p = shift(m2.n, -10); B.glass(p, at, m2.d * BEAT * 2, 0.12, t); if (m2.first) A.note(midi(p - 12), { at, type: 'triangle', attack: 1.1, dur: m2.d * BEAT * 2, release: 2.5, cutoff: 420, gain: 0.07, to: t }); } if (z % 12 === 0 && z < 96) B.choir([CHORDS[b2][0], ...CHORDS[b2][1]].map((x) => shift(x, -3)), at, BEAT * 11, 0.13, t, 420); } }
    const live = !awake && sung; // Every ship set free leaves its instrument behind, wherever you go. Under water they follow the slow song.
    const low = wt.under > 0.5; if (live && !low) {
      if (on('harp') && !(s & 1) && !(bar % 4 === 3 && q > 2)) B.harp([ch[0], ch[1], ch[2]][q >> 1] + (bar % 2 ? 12 : 0), at + R() * 0.02, 0.1, pickBus('harp'));
      if (on('flute') && c) B.flute(c.n + 12, at, c.d * BEAT, 0.05, pickBus('flute')); if (on('bells') && q === 0 && bar % 2 === 0) B.bell(ch[(bar >> 1) % 3] + 12, at, 0.045, pickBus('bells')); if (on('choir') && s % 12 === 0) B.choir([root, ch[0], ch[1]], at, BEAT * 5.6, 0.16, pickBus('choir'), 560);
    } else if (live && step % 4 === 0) { const z = Math.floor((step % 240) / 2), c2 = CHORDS[Math.min(15, Math.floor(z / 6))][1]; if (on('harp')) B.harp(shift(c2[(step >> 2) % 3], -3), at, 0.1, pickBus('harp')); if (on('bells') && step % 24 === 0) B.bell(shift(c2[2], 4), at, 0.035, pickBus('bells')); if (on('choir') && step % 24 === 0) B.choir([shift(c2[0], -3), shift(c2[1], -10)], at, BEAT * 10, 0.13, pickBus('choir'), 400); if (on('flute') && step % 12 === 0) B.flute(shift(c2[1], -3), at, BEAT * 4, 0.04, pickBus('flute')); }
    if (awake && on('full')) { whole(s, at, bus.full, 1.15); if (s % 12 === 0) B.choir([root + 12, ...ch], at, BEAT * 5.7, 0.17, bus.full, 900); if (n?.first) B.glass(n.n + 12, at, BEAT * 2.6, 0.03, bus.full); if (!(s & 1)) B.harp(ch[(s >> 1) % 3] + 12, at, 0.05, bus.full); if (fiddle && n && wt.wick <= 0.02) fiddle(n.n, at, n.d * BEAT, 0.03); }
    ambience(at);
  };
  const ambience = (at: number) => {
    const u = wt.under > 0.4, amb = A.ambience;
    if (!u && R() < 0.055) { const f = 2400 + 2600 * R(), n = 1 + Math.floor(R() * 4); for (let i = 0; i < n; i++) A.hit({ at: at + i * (0.03 + 0.09 * R()), cutoff: f * (1 + 0.25 * R()), q: 22, dur: 0.07, gain: 0.16 * (0.4 + R()), pan: R() * 1.6 - 0.8, to: amb }); }
    // The sea under load: a long bending note, like a lake in winter.
    if (R() < (u ? 0.008 : 0.016)) { const f = 300 + 900 * R(), p = R() * 1.6 - 0.8; A.note(f, { at, type: 'sine', glide: f * (0.22 + 0.2 * R()), attack: 0.004, dur: 0.55 + R() * 0.5, release: 1.2, gain: 0.05, reverb: 0.9, pan: p, to: amb }); A.note(f * 2.31, { at, type: 'sine', glide: f * 0.6, attack: 0.003, dur: 0.3, release: 0.6, gain: 0.02, reverb: 0.8, pan: p, to: amb }); }
    if (tension && R() < 0.03) { const v = noise2(ctx.time * 0.1, 3), f = midi([62, 69, 74, 77][Math.floor(R() * 4)]) * 2; tension.f.forEach((x, i) => x.setTargetAtTime(f * (1 + i * 0.0021 + v * 0.004), at, 1.6)); tension.g.setTargetAtTime(u ? 0.004 : 0.004 + 0.012 * R(), at, 1.4); tension.g.setTargetAtTime(0.001, at + 3.5, 1.8); }
    if (hulls && R() < 0.06) { const f = 60 + 70 * R(), d = 0.4 + 0.9 * R(); A.note(f, { at, type: 'sawtooth', glide: f * (0.75 + 0.6 * R()), attack: 0.12, dur: d, release: 0.25, cutoff: 520 + 500 * R(), q: 9, gain: 0.22, to: hulls }); if (R() < 0.4) A.hit({ at: at + d, cutoff: 210, q: 3, dur: 0.16, gain: 0.35, to: hulls }); }
    if (u && R() < 0.09) { const f = 700 + 1300 * R(); A.note(f, { at, type: 'sine', glide: f * 1.7, attack: 0.002, dur: 0.05, release: 0.1, gain: 0.05, reverb: 1, pan: R() * 1.6 - 0.8, to: amb }); }
  };
  let songT = 6; const callAt = () => (k.parts.life as unknown as { whale?: Vector3 } | undefined)?.whale ?? CROWN;
  /** The Old Light answers in the song's own notes, but takes its time between them. */
  const whaleSings = (at: number) => { if (!whale) return; const ph = [[45, 50, 57], [57, 53, 50], [50, 52, 57, 55], [62, 57, 45]][Math.floor(R() * 4)]; let t = at; ph.forEach((n, i) => { const d = 1.5 + 1.1 * R(), f = midi(n), g = midi(ph[i + 1] ?? n - 5); A.note(f, { at: t, type: 'sine', glide: g, attack: 0.5, dur: d, release: 1, gain: 0.5, to: whale! }); A.note(f * 2.01, { at: t, type: 'triangle', glide: g * 2, attack: 0.7, dur: d, release: 0.9, gain: 0.14, cutoff: 900, to: whale! }); A.hit({ at: t, cutoff: f * 3, q: 7, dur: d, attack: 0.5, gain: 0.14, to: whale! }); t += d * (0.92 + 0.5 * R()); }); };

  const init = () => { if (bus.swell) return; LAYERS.forEach(place); own = ac.createGain(); own.connect(A.music); const e = ac.createGain(); e.gain.value = 0.6; own.connect(e).connect(A.send); };
  return {
    start() {
      if (started) return; started = true; init(); fiddle = voice('sawtooth', 2600, 11, bus.wick);
      beds.wind = A.bed({ type: 'bandpass', cutoff: 340, q: 0.55, gain: 0 }); beds.high = A.bed({ type: 'bandpass', cutoff: 1500, q: 1.4, gain: 0 }); beds.surf = A.bed({ cutoff: 520, q: 0.3, gain: 0 }); beds.deep = A.bed({ cutoff: 150, q: 0.9, gain: 0 });
      { const g = ac.createGain(), e = ac.createGain(), os = [0, 1].map(() => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = 587; o.connect(g); o.start(); return o; }); g.gain.value = 0; e.gain.value = 1.5; g.connect(A.ambience); g.connect(e).connect(A.send); tension = { f: os.map((o) => o.frequency), g: g.gain }; ctx.track(() => os.forEach((o) => { try { o.stop(ac.currentTime + 2); } catch { /* done */ } })); }
      hulls = A.spot(() => hull, { ref: 11, max: 75, gain: 0.55, to: A.ambience, reverb: 0.25 }); whale = A.spot(callAt, { ref: 42, max: 460, gain: 0.55, to: A.ambience, reverb: 0.8 });
      weigh(here, 4); A.clock(BPM, 2, tick);
    },
    update(dt, p) {
      here.copy(p); duck = Math.max(0, duck - dt); weigh(p, dt); const t = A.now, u = wt.under, gust = 0.5 + 0.5 * noise2(ctx.time * 0.13, 1), high = clamp((p.y - 8) / 70), sea = Math.max(alive(p.x, p.z), 0.16 * smooth(330, 560, Math.hypot(p.x, p.z + 80)));
      beds.wind.gain.setTargetAtTime((1 - u) * (0.1 + 0.2 * gust + 0.22 * high), t, 0.6); beds.wind.freq.setTargetAtTime(230 + 260 * gust + 260 * high, t, 0.8); beds.high.gain.setTargetAtTime((1 - u) * (0.012 + 0.04 * gust * gust + 0.05 * high), t, 0.7); beds.high.freq.setTargetAtTime(1200 + 900 * gust, t, 1.2);
      beds.surf.gain.setTargetAtTime((1 - u) * sea * (0.35 + 0.25 * Math.sin(ctx.time * 0.55) + 0.12 * Math.sin(ctx.time * 0.91)), t, 0.4); beds.deep.gain.setTargetAtTime(u * 0.5, t, 0.8);
      let b = 1e9; for (const h of HULLS) { const d = (h[0] - p.x) ** 2 + (h[1] - p.z) ** 2; if (d < b) { b = d; hull.set(h[0], p.y + 1, h[1]); } }
      songT -= dt; if (songT < 0) { const w = callAt(), near = w.distanceTo(p) < 420; songT = near ? 13 + 12 * R() : 6; if (near && (u > 0.3 || st.star > 0.5 || w.y > -8 || R() < 0.35)) whaleSings(t + 0.05); }
    },
    departure() {
      init(); duck = 12; const t0 = A.now + 0.15, b = 60 / 84, o = own!; let t = 0; for (const [n, d] of TUNE.slice(-10)) { const last = n === 62, D = d * b * (last ? 1.5 : 1); B.reed(n, t0 + t, D, 0.13, o); B.glass(n + 12, t0 + t, D * 1.2, 0.05, o); if (last) B.glass(n, t0 + t, 3, 0.06, o); t += d * b; }
      for (let i = 0; i < 4; i++) { const [r, c] = CHORDS[12 + i], at = t0 + i * 3 * b; B.bass(r, at, 0.36, o); if (i < 3) for (const j of [1, 2]) for (const x of c) B.harp(x, at + j * b, 0.07, o); } B.harp(62, t0 + 9 * b + 0.3, 0.1, o); B.harp(69, t0 + 9 * b + 0.55, 0.1, o); B.harp(74, t0 + 9 * b + 0.85, 0.1, o); B.bell(74, t0 + 9 * b, 0.07, o, 5); B.bell(86, t0 + 10.5 * b, 0.03, o, 4);
    },
  };
}

/** Short gestures for the mechanics, all in the song's own notes. */
export function chimes(k: Kit) {
  const A = k.ctx.audio, B = band(A), out = (v = 1) => { const g = A.ac.createGain(), e = A.ac.createGain(); g.gain.value = v; e.gain.value = 0.6; g.connect(A.sfx); g.connect(e).connect(A.send); setTimeout(() => { g.disconnect(); e.disconnect(); }, 14000); return g; };
  return {
    /** A great brass ring grinding round, and the glass answering. */
    turnLens() { const t = A.now, o = out(); for (let i = 0; i < 7; i++) { A.hit({ at: t + i * 0.13 * (1 + i * 0.03), cutoff: 1500 + i * 90, q: 9, dur: 0.06, gain: 0.3, to: o }); A.hit({ at: t + i * 0.13 * (1 + i * 0.03), cutoff: 260, q: 3, dur: 0.09, gain: 0.3, to: o }); } A.note(82, { type: 'sawtooth', dur: 0.9, attack: 0.25, release: 0.3, cutoff: 420, q: 6, glide: 98, gain: 0.12, to: o }); B.glass(74, t + 0.5, 1.4, 0.08, o); B.glass(81, t + 0.85, 1.6, 0.05, o); },
    /** Glass going soft: it sighs, slides up, and is water. */
    melt() { const t = A.now, o = out(); A.hit({ at: t, filter: 'bandpass', cutoff: 2800, q: 0.8, attack: 0.5, dur: 1.8, gain: 0.16, to: o }); A.hit({ at: t + 0.6, filter: 'lowpass', cutoff: 700, attack: 0.5, dur: 2.2, gain: 0.4, to: o }); [62, 65, 69, 71, 74].forEach((n, i) => A.note(midi(n) * 0.94, { at: t + i * 0.12, type: 'sine', glide: midi(n), attack: 0.2, dur: 0.9, release: 1.2, gain: 0.07, to: o })); for (let i = 0; i < 9; i++) { const f = 380 + 700 * Math.random(); A.note(f, { at: t + 0.9 + i * 0.11 * (1 + Math.random()), type: 'sine', glide: f * 1.8, attack: 0.004, dur: 0.06, release: 0.08, gain: 0.07, to: o }); } },
    /** A ship floats: a rising phrase, her own bell, and the water coming in. */
    shipFree(at: Vector3) {
      const t = A.now + 0.02, o = out(), here = A.spot(at.clone(), { ref: 45, max: 500, gain: 1 }); A.hit({ at: t, filter: 'lowpass', cutoff: 260, attack: 0.25, dur: 3.4, gain: 0.9, to: here }); A.hit({ at: t + 0.35, filter: 'bandpass', cutoff: 1300, q: 0.5, attack: 0.7, dur: 4.2, gain: 0.5, to: here }); A.hit({ at: t, cutoff: 3600, q: 5, dur: 0.25, gain: 0.5, to: here });
      [62, 65, 69, 72, 74, 77, 81].forEach((n, i) => { const a = t + 0.5 + i * 0.17; B.harp(n, a, 0.17, o); B.glass(n, a, 1.1 + (i === 6 ? 2 : 0), 0.045, o); if (i % 2 === 0) B.flute(n, a, 0.5, 0.05, o); }); B.reed(74, t + 1.72, 2.6, 0.06, o); B.reed(81, t + 1.72, 2.6, 0.05, o); B.bass(38, t + 1.72, 0.45, o); B.choir([50, 57, 62, 65, 69], t + 1.4, 3.6, 0.22, o, 1300);
      for (const d of [1.72, 2.12, 3.6, 4.0]) { B.bell(86, t + d, 0.09, o, 3.8); B.bell(74, t + d, 0.05, o, 3); }
    },
    /** The star opens its eye: the first five notes of the song, from the bottom of the sea to the top. */
    starWakes() { const t = A.now + 0.02, o = out(0.62); A.hit({ at: t, filter: 'lowpass', cutoff: 90, attack: 1.8, dur: 6, gain: 1, to: o }); A.note(36.7, { at: t, type: 'sine', attack: 2, dur: 4, release: 2.5, gain: 0.3, to: o }); [38, 53, 57, 67, 69, 74, 81, 86].forEach((n, i) => { const a = t + 0.6 + i * 0.42; B.glass(n, a, 4.4 - i * 0.2, 0.07, o); B.bell(n + 12, a, 0.035, o, 5); if (i > 3) B.harp(n, a, 0.14, o); }); B.choir([38, 50, 57, 62, 65, 69], t + 1.2, 4, 0.34, o, 1700); B.choir([62, 69, 74, 77], t + 3, 3.4, 0.18, o, 2400); },
  };
}
