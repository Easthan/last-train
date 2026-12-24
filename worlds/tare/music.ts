/**
 * Tare's score. Two voices, one for each pan of the scale: the theme and its exact mirror, always moving
 * against each other. When a side of the city sinks its voice sinks and darkens, and the other climbs.
 * Height sets the key and the instruments, places add their own players, and the form never repeats exactly.
 */
import { Vector3 } from 'three';
import { clamp, damp, midi, rng, smooth, type WorldMusic } from '../../src/core';
import type { City } from './balance';
import { degree, FORM_BARS, harmonise, mirrored, MODES, plainBob, THEME, voiceLead, type Hour, type N } from './music-theme';
import { L, U } from './shared';

const HOURS: Hour[] = ['morning', 'gold', 'dusk', 'night'];
/** How each turn of the form is scored: who sings, how full it is, who carries the lines. Dynamics rise and fall over the six. */
const TURNS = [
  { theme: 1, mirror: 0, pad: 0.6, pulse: 1, high: 0, vel: 0.75 },
  { theme: 1, mirror: 1, pad: 0.9, pulse: 1, high: 0, vel: 0.9 },
  { theme: 1, mirror: 1, pad: 1.1, pulse: 0.8, high: 1, vel: 1.05 },
  { theme: 0, mirror: 1, pad: 0.35, pulse: 0, high: 0, vel: 0.7 },
  { theme: 1, mirror: 1, pad: 0.7, pulse: 1.2, high: 0.5, vel: 0.95 },
  { theme: 1, mirror: 0, pad: 0, pulse: 0.6, high: 0, vel: 0.65 },
];

export function makeMusic(city: City): WorldMusic {
  const { ctx, balance } = city, A = ctx.audio, phone = ctx.quality === 'low', roll = rng('tare-score');
  const book = Object.fromEntries(HOURS.map((h) => [h, { mirror: byStep(mirrored(MODES[h])), chords: harmonise(MODES[h]) }])) as Record<Hour, { mirror: Map<number, N>; chords: number[] }>, theme = byStep(THEME), bob = plainBob();
  // Where we are, smoothed. Each place is 0..1.
  const at = { fulcrum: 0, west: 0, east: 0, sounding: 0, sky: 0, archive: 0, bells: 0, beam: 0, fall: 0 }; let height = 0, lastY = NaN, tilt = 0, fest = 0, moving = false;
  let hour: Hour = 'gold', turn = 0, sixteenth = 0, part: number[] = [], slideUntil = 0;
  let beds: { wind: AudioParam; windF: AudioParam; whistle: AudioParam; whistleF: AudioParam; hum: AudioParam } | null = null, creakW: GainNode, creakE: GainNode, chainW: GainNode, chainE: GainNode;

  const wantHour = (): Hour => {
    const y = height, g = (a: number) => (hour === 'morning' || (hour === 'gold' && a < 40) || (hour === 'dusk' && a < -60) ? a - 5 : a + 5);
    return y > g(50) ? 'morning' : y > g(-20) ? 'gold' : y > g(-90) ? 'dusk' : 'night';
  };
  /** side -1 is the west voice, +1 the east. lift: how far its pan has risen, -1..1. */
  const sing = (side: -1 | 1, n: N, t: number, sec: number, vel: number, high: number) => {
    const m = MODES[hour], lift = side * -tilt, oct = lift > 0.45 ? 12 : lift < -0.45 ? -12 : 0, f = midi(degree(m, n.d) + oct), dur = (n.len / 4) * sec, pan = side * (0.62 - 0.35 * fest), bright = 1 + 0.55 * lift, v = 2.2 * vel * (n.at % 12 === 0 ? 1 : 0.84) * (oct > 0 ? 0.62 : oct < 0 ? 1.25 : 1);
    if (hour === 'morning') {
      A.fm(f * 2, { at: t, dur: Math.max(2.2, dur * 1.6), gain: 0.05 * v, ratio: 2, index: 0.9 * bright, pan, reverb: 0.75, attack: 0.012 });
      A.note(f, { at: t, dur, attack: 0.18, release: 0.9, gain: 0.05 * v, type: 'sine', pan, reverb: 0.5 });
    } else if (hour === 'gold') {
      // The west side is bowed, the east side is plucked and rung.
      if (side < 0) { A.note(f, { at: t, dur: dur * 0.95, attack: 0.11, release: 0.5, gain: 0.052 * v, type: 'sawtooth', cutoff: 1900 * bright, q: 0.9, pan, reverb: 0.45, detune: -4 }); A.note(f, { at: t + 0.02, dur: dur * 0.95, attack: 0.16, release: 0.6, gain: 0.05 * v, type: 'triangle', pan, detune: 5 }); }
      else { A.pluck(f, { at: t, dur: 2.4, gain: 0.24 * v, bright: clamp(0.45 * bright, 0.15, 0.85), pan, reverb: 0.4 }); if (n.len >= 6) A.fm(f, { at: t, dur: 2.6, gain: 0.03 * v, ratio: 3, index: 0.7 * bright, pan, reverb: 0.5 }); }
    } else if (hour === 'dusk') {
      if (side < 0) A.pluck(f, { at: t, dur: 2, gain: 0.27 * v, bright: clamp(0.34 * bright, 0.1, 0.7), pan, reverb: 0.35 });
      else { A.note(f, { at: t, dur: dur * 0.9, attack: 0.07, release: 0.4, gain: 0.075 * v, type: 'triangle', cutoff: 2400 * bright, pan, reverb: 0.45 }); A.note(f * 2, { at: t, dur: dur * 0.6, attack: 0.05, release: 0.4, gain: 0.012 * v, type: 'sine', pan, reverb: 0.4 }); }
    } else {
      A.note(f / 2, { at: t, dur, attack: 0.5, release: 1.8, gain: 0.085 * v, type: 'sine', pan, reverb: 0.7 }); if (n.at % 12 === 0) A.fm(f, { at: t, dur: 5, gain: 0.024 * v, ratio: 1.5, index: 0.8, pan, reverb: 1 });
    }
    if (high > 0.4 && n.len >= 6 && hour !== 'night' && oct <= 0) A.fm(f * 4, { at: t + 0.012, dur: 1.8, gain: 0.012 * high * v, ratio: 2.76, index: 0.6, pan: -pan, reverb: 0.9 });
  };

  const step = (s: number, t0: number) => {
    const sec = 60 / tempo(), in16 = sec / 4, beat = s % 12, raw = Math.floor(s / 12);
    // The dusk leans back on its off-beats.
    const t = t0 + (hour === 'dusk' ? (s % 2 ? in16 * 0.3 : s % 4 === 2 ? in16 * 0.38 : 0) : 0);
    ambience(raw, beat, t0);
    if (at.fall > 0.4) { if (s % 16 === 0) glide(t0); return; }
    if (t0 < silentUntil) return;
    places(raw, beat, s, t, in16);
    // Night runs the written lines at half speed.
    if (hour === 'night' && s % 2) return;
    const bar = Math.floor(sixteenth / 12), b16 = sixteenth % 12, T = TURNS[turn % TURNS.length];
    if (b16 === 0) {
      const h = wantHour(); if (h !== hour) { hour = h; part = []; }
      const M = MODES[hour], root = book[hour].chords[bar], low = hour === 'dusk' || hour === 'night'; part = voiceLead(M, root, part, low ? 55 : hour === 'morning' ? 64 : 58);
      const slow = sec * 3 * (hour === 'night' ? 2 : 1), rest = bar >= 27, party = fest > 0.5, held = bar > 0 && book[hour].chords[bar - 1] === root && !party;
      if (!held && (T.pad > 0 || rest || party)) {
        let len = 1; while (bar + len < FORM_BARS && len < 3 && book[hour].chords[bar + len] === root) len++;
        A.pad(part.map(midi), { at: t, dur: slow * len * 0.86, attack: slow * 0.42, release: slow * 0.75, gain: (party ? 0.15 : 0.11) * Math.max(T.pad, 0.5) * (hour === 'morning' ? 0.8 : 1), cutoff: (hour === 'morning' ? 2200 : hour === 'gold' ? 1350 : hour === 'dusk' ? 820 : 480) * (party ? 1.7 : 1), type: hour === 'morning' ? 'triangle' : 'sawtooth', voices: phone ? 1 : 2, reverb: 0.55 });
      }
      // The bass is the pendulum: down on one, answered a fifth above.
      const bass = 36 + ((degree(M, root) - 36) % 12), f = midi(bass);
      if (hour === 'night') A.note(f, { at: t, dur: slow * 0.7, attack: 0.9, release: 2.4, gain: 0.17, type: 'sine' });
      else if (T.pulse > 0 || party) { A.note(f, { at: t, dur: 0.9, attack: 0.02, release: 0.9, gain: 0.1 * Math.max(0.6, T.pulse), type: 'sine' }); A.pluck(f * 2, { at: t, dur: 1.8, gain: 0.13 * Math.max(0.5, T.pulse), bright: 0.18 }); }
    }
    if ((b16 === 4 || b16 === 8) && (hour === 'gold' || hour === 'dusk') && T.pulse > 0.5 && bar < 28 && at.west < 0.5) A.pluck(midi(part[b16 === 4 ? 0 : 1] ?? 57), { at: t, dur: 1.1, gain: 0.09 * T.pulse, bright: 0.38, reverb: 0.3 });
    const swell = T.vel * (0.86 + 0.2 * Math.sin((Math.PI * (bar % 8)) / 8)), a = theme.get(sixteenth), m = book[hour].mirror.get(sixteenth), swap = turn % 2 ? 1 : -1;
    if (fest > 0.5) { // At last, together: both sides sing the same line.
      if (a) { sing(-1, a, t, sec, 1.15, 0.5); sing(1, a, t, sec, 1.15, 0); if (a.len >= 6) A.fm(midi(degree(MODES[hour], a.d) + 12), { at: t, dur: 3, gain: 0.035, ratio: 2, index: 1.2, reverb: 0.8 }); A.note(midi(degree(MODES[hour], a.d) - 12), { at: t, dur: (a.len / 4) * sec, attack: 0.12, release: 0.6, gain: 0.07, type: 'sawtooth', cutoff: 700, reverb: 0.4 }); }
    } else {
      if (a && T.theme) sing(swap as 1, a, t, sec, swell, T.high); if (m && T.mirror) sing(-swap as 1, m, t, sec, swell * (T.theme ? 0.9 : 1), T.high);
    }
    if (++sixteenth >= FORM_BARS * 12) { sixteenth = 0; turn++; }
  };

  const places = (bar: number, b16: number, s: number, t: number, in16: number) => {
    const M = MODES[hour], chord = part.length ? part : [57, 62, 66], q = s % 4;
    if (at.fulcrum > 0.05 && b16 === 0) { // The great pendulum: tick at one end, tock at the other.
      const k = at.fulcrum, tick = bar % 2; A.hit({ at: t, cutoff: tick ? 1500 : 950, q: 7, dur: 0.09, gain: 0.32 * k, pan: tick ? 0.4 : -0.4, reverb: 0.6, to: A.ambience }); A.fm(midi(tick ? 45 : 38), { at: t, dur: 1.6, gain: 0.05 * k, ratio: 1.41, index: 1.2, pan: tick ? 0.4 : -0.4, reverb: 0.7, to: A.ambience });
    }
    if (at.west > 0.08) { // Lantern market: plucked strings against three, hand drums and a shaker.
      const k = 1.2 * at.west, busy = roll() < 0.22 ? 1 : 0, pat = [1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, busy]; if (pat[b16]) { const i = (b16 + bar * 2) % 4; A.pluck(midi(chord[i % 3] + (i === 3 ? 24 : 12)), { at: t, dur: 0.9, gain: 0.13 * k * (b16 === 0 ? 1.2 : 0.9), bright: 0.55, pan: -0.25 + 0.5 * (i / 3), reverb: 0.25 }); }
      if (b16 === 0 || (b16 === 7 && bar % 2)) A.note(98, { at: t, dur: 0.1, glide: 58, attack: 0.003, release: 0.16, gain: 0.26 * k, type: 'sine', to: A.music });
      if (b16 === 4 || b16 === 8 || (b16 === 10 && busy)) A.hit({ at: t, cutoff: 1900, q: 2.5, dur: 0.06, gain: 0.13 * k, pan: 0.3, reverb: 0.2, to: A.music }); if (q % 2 === 0) A.hit({ at: t, cutoff: 6800, filter: 'highpass', dur: 0.04, gain: 0.07 * k * (q ? 0.7 : 1), pan: -0.35, to: A.music });
    }
    if (at.east > 0.08 && (!phone || s % 2 === 0)) { // Garden water: broken chords that well up and run back.
      const k = 1.6 * at.east, w = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1][b16], n = chord[w % 3] + 12 * Math.floor(w / 3) + 12; if (roll() < 0.86) A.fm(midi(n), { at: t + roll() * 0.02, dur: phone ? 0.8 : 1.1, gain: 0.03 * k * (b16 === 0 ? 1.3 : 0.7 + 0.3 * Math.sin((bar + b16 / 12) * 0.9)), ratio: 1, index: 0.7, pan: (w - 3) * 0.17, reverb: 0.6 }); if (b16 % 5 === 0 && roll() < 0.3) A.note(1300 + roll() * 900, { at: t, dur: 0.05, glide: 2600 + roll() * 700, release: 0.08, gain: 0.02 * k, type: 'sine', reverb: 0.8 });
    }
    if (at.sounding > 0.08) { // The winch: a bowed drone, and rope paying out in the dark.
      const k = at.sounding; if (b16 === 0 && bar % 2 === 0) { A.note(midi(38), { at: t, dur: in16 * 20, attack: 1.2, release: 1.6, gain: 0.085 * k, type: 'sawtooth', cutoff: 320, q: 3, reverb: 0.5 }); A.note(midi(45), { at: t + 0.4, dur: in16 * 18, attack: 1.8, release: 1.6, gain: 0.05 * k, type: 'sawtooth', cutoff: 420, q: 2, reverb: 0.6, pan: 0.3 }); }
      if ([0, 3, 8].includes(b16)) A.hit({ at: t, cutoff: b16 === 3 ? 520 : 380, q: 14, attack: 0.06, dur: 0.34, gain: 0.5 * k, pan: b16 === 8 ? 0.35 : -0.3, reverb: 0.5, to: A.ambience }); if (b16 % 3 === 0) A.hit({ at: t, cutoff: 2600, q: 9, dur: 0.03, gain: 0.07 * k, reverb: 0.4, to: A.ambience });
    }
    if (at.sky > 0.08 && b16 === 0 && bar % 3 === 0) { const n = degree(M, [4, 8, 1, 4, 5, 8][(bar / 3) % 6]) + 24; for (const d of [-5, 6]) A.note(midi(n), { at: t, dur: in16 * 30, attack: 3, release: 4, gain: 0.034 * at.sky, type: 'sine', detune: d, reverb: 1, pan: d / 20 }); }
    if (at.archive > 0.08 && s % 2 === 0) { // Music boxes that remember a few bars of the theme, then run down.
      const k = 1.6 * at.archive, w = Math.floor(bar / 3), from = (w * 5) % 16, n = theme.get(((from + (bar % 3)) * 12 + b16) % (24 * 12)), late = (bar % 3) * 0.05 * (b16 / 12); if (n && bar % 3 < 2) { A.fm(midi(degree(M, n.d) + 24), { at: t + late, dur: 1.5, gain: 0.075 * k, ratio: 5.4, index: 0.35, pan: Math.sin(w * 2.4) * 0.6, reverb: 0.6 }); if (b16 === 0) A.fm(midi(chord[0] + 12), { at: t + late, dur: 1.3, gain: 0.03 * k, ratio: 5.4, index: 0.3, pan: Math.sin(w * 2.4) * 0.6, reverb: 0.6 }); }
    }
    if (at.bells > 0.08) { // Six bells, plain bob minor. Two rows, then the ringers' breath.
      const k = 1.45 * at.bells, i = Math.floor(s / 2), w = i % 13; if (s % 2 === 0 && w < 12) { const bell = bob[(Math.floor(i / 13) * 2 + (w >= 6 ? 1 : 0)) % bob.length][w % 6], f = midi(degree(M, 5 - bell)); A.fm(f, { at: t, dur: phone ? 1.5 : 2.5, gain: 0.06 * k, ratio: 1.41, index: 2.1, pan: (bell - 2.5) * 0.22, reverb: 0.7 }); if (!phone) A.note(f / 2, { at: t, dur: 0.5, attack: 0.01, release: 2, gain: 0.022 * k, type: 'sine', pan: (bell - 2.5) * 0.22 }); }
    }
    if (at.beam > 0.08 && b16 === 0 && bar % 4 === 0) { const f = bar % 8 ? [43, 50, 57, 69] : [38, 45, 57, 64]; A.pad(f.map(midi), { at: t, dur: in16 * 36, attack: in16 * 14, release: in16 * 16, gain: 0.1 * at.beam, cutoff: 1300, type: 'triangle', voices: phone ? 1 : 2, reverb: 0.8 }); }
  };

  /** Falling: one voice that goes down for ever. Each breath starts an octave above the last and fades in under it. */
  const glide = (t: number) => { const T = 60 / tempo() * 12, k = 0.6 + 0.4 * at.fall; A.note(midi(77), { at: t, dur: T, attack: T * 0.4, release: T * 0.25, glide: midi(41), gain: 0.1 * k, type: 'triangle', cutoff: 1400, reverb: 0.9 }); };
  const ambience = (bar: number, b16: number, t: number) => {
    if (b16 === 6 && roll() < 0.16) { const n = degree(MODES[hour], [0, 4, 1, 5][Math.floor(roll() * 4)]) - (hour === 'night' ? 12 : 0); A.fm(midi(n), { at: t + roll(), dur: 5, gain: 0.011, ratio: 1.41, index: 2.2, pan: roll() * 1.4 - 0.7, reverb: 1, to: A.ambience }); }
    // Cables and chains near the pans, more when the city moves.
    const busy = moving ? 0.5 : 0.09; for (const [c, h] of [[creakW, chainW], [creakE, chainE]] as const) { if (b16 % 4 === 0 && roll() < busy) A.hit({ at: t, cutoff: 210 + roll() * 260, q: 18, attack: 0.12 + roll() * 0.2, dur: 0.6 + roll() * 0.8, gain: 1.1, to: c, reverb: 0.1 }); if (b16 % 2 === 0 && moving && roll() < 0.7) A.hit({ at: t + roll() * 0.05, cutoff: 3200 + roll() * 1600, q: 12, dur: 0.05, gain: 0.5, to: h }); else if (b16 === 5 && roll() < 0.12) for (let i = 0; i < 3; i++) A.hit({ at: t + i * 0.09, cutoff: 3600, q: 12, dur: 0.05, gain: 0.3 - i * 0.07, to: h }); }
    if (moving && b16 === 0) A.fm(midi(26 + (bar % 3) * 2), { at: t, dur: 4.5, gain: 0.13, ratio: 1.41, index: 2.4, attack: 0.7, reverb: 0.7, to: A.ambience });
  };
  /** The city tips: two long slides, one for each side, one up and one down. */
  const slides = () => {
    const now = A.now; if (now < slideUntil) return; slideUntil = now + 9; const dir = Math.sign(balance.goal - tilt) || 1;
    for (const side of [-1, 1]) { const up = side * -dir > 0, a = up ? 50 : 69, b = up ? 69 : 50; A.note(midi(a), { at: now + 0.3, dur: 11, attack: 2.5, release: 2.5, glide: midi(b), gain: 0.055, type: 'sawtooth', cutoff: up ? 1300 : 600, q: 1.2, pan: side * 0.7, reverb: 0.7 }); if (!phone) A.note(midi(a - 12), { at: now + 0.3, dur: 11, attack: 3, release: 2.5, glide: midi(b - 12), gain: 0.05, type: 'triangle', pan: side * 0.7, reverb: 0.4 }); }
  };
  const tempo = () => (fest > 0.5 ? 84 : 74) - (hour === 'night' ? 6 : hour === 'dusk' ? 2 : 0);
  let silentUntil = 0;
  return {
    start() {
      const w = A.bed({ type: 'lowpass', cutoff: 420, q: 0.5, gain: 0 }), h = A.bed({ type: 'bandpass', cutoff: 900, q: 5, gain: 0 }), c = A.bed({ type: 'lowpass', cutoff: 130, q: 1.1, gain: 0 }); beds = { wind: w.gain, windF: w.freq, whistle: h.gain, whistleF: h.freq, hum: c.gain };
      const spot = (x: number, up: number, g: { position: Vector3 }) => { const v = new Vector3(); return A.spot(() => v.set(x, g.position.y + up, 0), { ref: 22, max: 150, gain: 0.8, reverb: 0.4, to: A.ambience }); };
      creakW = spot(-L.panX, 22, city.west); creakE = spot(L.panX, 22, city.east); chainW = spot(-L.panX + 30, 8, city.west); chainE = spot(L.panX - 30, 8, city.east);
      A.clock(tempo, 4, step);
    },
    update(dt, p) {
      const vy = isNaN(lastY) ? 0 : (p.y - lastY) / Math.max(dt, 0.02); lastY = p.y; const go = (k: keyof typeof at, v: number, rate = 0.8) => { at[k] = damp(at[k], v, rate, dt); };
      const r = Math.hypot(p.x, p.z), near = (x: number, y: number, a: number, b: number) => (1 - smooth(a, b, Math.hypot(p.x - x, p.z))) * (1 - smooth(22, 40, Math.abs(p.y - y))); height = p.y;
      if (Math.abs(vy) < 150) go('fall', smooth(-14, -22, vy), vy < -20 ? 2.5 : 1.2);
      go('fulcrum', (1 - smooth(38, 52, r)) * (p.y > -20 && p.y < 84 ? 1 : 0.3)); go('west', near(-L.panX, city.west.position.y, 40, 85)); go('east', near(L.panX, city.east.position.y, 40, 85));
      const stack = (s: number) => 1 - smooth(46, 66, Math.hypot(p.x - s * L.stackX, p.z)), low = 1 - smooth(-14, 6, p.y), high = smooth(16, 34, p.y); go('sounding', stack(-1) * low); go('sky', stack(-1) * high); go('archive', stack(1) * low); go('bells', stack(1) * high);
      go('beam', p.y > 78 && Math.abs(p.z) < 22 && Math.abs(p.x) < 262 ? 1 : 0); tilt = balance.tilt; fest = U.uFest.value; const was = moving; moving = balance.moving; if (moving && !was) slides();
      if (!beds) return; const t = A.now, up = smooth(20, 110, p.y), down = smooth(-10, -120, p.y), gust = 0.8 + 0.35 * Math.sin(t * 0.31) + 0.25 * Math.sin(t * 0.83 + 1), set = (a: AudioParam, v: number) => a.setTargetAtTime(v, t, 0.35);
      set(beds.wind, (0.035 + 0.06 * up + 0.05 * at.beam + 0.34 * at.fall) * gust); set(beds.windF, 380 + 420 * up + 900 * at.fall - 140 * down); set(beds.whistle, (0.012 + 0.03 * up + 0.05 * at.beam + 0.07 * at.fall) * gust); set(beds.whistleF, 640 + 260 * gust + 500 * at.fall); set(beds.hum, 0.03 + 0.05 * down - 0.02 * up);
    },
    departure() {
      // The scale at rest: one voice climbs from the bottom, one steps down from the top, and they end on the same note.
      const t = A.now + 0.15, low = [50, 52, 54, 55, 57, 59, 61, 62], top = [78, 76, 74, 71, 69, 67, 64, 62], beats = [0, 2, 3, 4, 6, 7, 8.2, 10], end = 12.6, q = 0.62; silentUntil = t + 11.5;
      low.forEach((_, i) => { const s = t + beats[i] * q, dur = ((beats[i + 1] ?? end) - beats[i]) * q, last = i === 7; for (const side of [-1, 1]) {
        const f = midi(side < 0 ? low[i] : top[i]), pan = side * 0.8 * (1 - i / 7), k = 0.85 + i * 0.03; A.note(f, { at: s, dur: dur * (last ? 1.2 : 0.96), attack: 0.08, release: last ? 3.2 : 0.45, gain: 0.075 * k, type: 'sawtooth', cutoff: side < 0 ? 1000 : 1700, pan, reverb: 0.5 });
        if (side < 0) A.pluck(f, { at: s, dur: 3, gain: 0.3 * k, bright: 0.45, pan, reverb: 0.55 }); else A.fm(f, { at: s, dur: last ? 6 : 3, gain: 0.085 * k, ratio: 2, index: 1.2, pan, reverb: 0.8 });
      } });
      for (const [b, c, d] of [[0, [38, 57, 62, 66], 3.6], [4, [43, 59, 62, 67], 1.7], [6, [45, 57, 61, 64], 1], [7, [43, 59, 62, 67], 1.1], [8.2, [45, 57, 61, 64], 1.6], [10, [38, 57, 62, 66], 3.6]] as [number, number[], number][]) A.pad(c.map(midi), { at: t + b * q, dur: d * q, attack: 0.35, release: b === 10 ? 3.8 : 0.8, gain: 0.15, cutoff: 1150, voices: phone ? 1 : 2, reverb: 0.6 });
      A.fm(midi(38), { at: t + 10 * q, dur: 7, gain: 0.13, ratio: 1.41, index: 1.6, reverb: 0.9 });
    },
  };
}
const byStep = (l: N[]) => new Map(l.map((n) => [n.at, n]));
