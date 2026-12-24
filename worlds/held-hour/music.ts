/**
 * The town has one tune, a slow waltz. While the sun is held it stops one note short of its end, every time.
 * The bars play it with your feet: every quarter hour is a pin on a music-box drum, forwards or backwards.
 * Let the pendulum go and the tune is allowed its last note.
 */
import type { Vector3 } from 'three';
import { midi, smooth, type WorldMusic } from '../../src/core';
import { BOWL, HALL } from './layout';
import { mod } from './hours';
import type { HH } from './kit';

/** [note, beats]; three beats a bar, twelve bars. The last note is the one that is missing. */
const TUNE: [number, number][] = [[69, 2], [74, 1], [78, 2], [76, 1], [74, 2], [71, 1], [69, 3], [67, 2], [71, 1], [74, 2], [73, 1], [76, 3], [69, 2], [74, 1], [78, 1], [79, 1], [81, 1], [83, 2], [81, 1], [78, 3], [79, 2], [76, 1], [73, 2], [76, 1], [74, 6]];
const BARS: number[][] = [[50, 57, 62, 66], [47, 54, 62, 66], [43, 55, 59, 62], [50, 57, 62, 66], [43, 55, 59, 62], [40, 55, 59, 64], [45, 55, 61, 64], [50, 57, 62, 66], [43, 59, 62, 67], [47, 57, 62, 66], [40, 55, 59, 67], [45, 55, 61, 67], [50, 57, 62, 66], [50, 57, 62, 66]];
/** The chord under each two hours of the day, and the scale its drum is pinned in. */
const DAY: number[][] = [[38, 50, 57, 64, 69], [38, 50, 57, 62, 69], [43, 55, 62, 66, 71], [43, 57, 62, 66, 74], [50, 57, 64, 66, 73], [45, 57, 61, 64, 73], [45, 57, 64, 69, 76], [47, 54, 62, 66, 73], [43, 54, 59, 66, 74], [45, 55, 62, 64, 71], [38, 50, 57, 66, 69], [38, 50, 57, 64, 66]];
const DRUM = Array.from({ length: 96 }, (_, i) => { const c = DAY[Math.floor(i / 8)], k = [2, 4, 3, 1, 4, 2, 3, 4][(i * 5 + (i >> 3)) % 8]; return c[k] + (i % 3 === 0 ? 24 : 12); });

export function buildMusic(w: HH): WorldMusic & { frame(): void; toll(n: number): void; ripple(): void } {
  const { ctx, H } = w, a = ctx.audio; let on = false, pin = 0, town = 1, sand = 0, hall = 0, high = 0, field = 0, garden = 0; let wind: ReturnType<typeof a.bed> | null = null, low: ReturnType<typeof a.bed> | null = null;
  const tuneAt: Map<number, [number, number]> = new Map(); { let b = 0; for (const [n, d] of TUNE) { tuneAt.set(b, [n, d]); b += d; } }
  const box = (n: number, at: number, g: number, pan = 0) => { a.pluck(midi(n), { at, gain: g, reverb: 0.55, dur: 2.2, pan }); a.fm(midi(n + 12), { at, gain: g * 0.16, ratio: 3.01, index: 0.9, dur: 0.9, pan, reverb: 0.4 }); };
  const toll = (n: number) => { for (let i = 0; i < n; i++) for (const [m, g, r] of [[38, 0.3, 1.41], [50, 0.14, 2.76], [57, 0.08, 1.2]] as const) a.fm(midi(m), { at: a.now + i * 2.6, dur: 7, gain: g, ratio: r, index: 2.2, reverb: 0.9 }); };
  return {
    toll, ripple() { [62, 66, 69, 74, 78, 81, 86, 90].forEach((n, i) => box(n, a.now + i * 0.09, 0.12, (i - 4) / 6)); },
    start() {
      on = true; pin = Math.floor(H.t * 4); wind = a.bed({ type: 'bandpass', cutoff: 420, q: 0.5, gain: 0.05 }); low = a.bed({ type: 'lowpass', cutoff: 90, q: 1, gain: 0.05 });
      a.clock(() => (w.released() ? 78 : 66), 2, (step, t) => {
        const free = w.released(), beat = step / 2, h = H.h, moving = Math.abs(H.speed) > 0.3, night = h > 20 || h < 5, c = DAY[Math.floor(h / 2) % 12];
        // The escapement. Held, it only ever says tick; freed, it answers itself.
        if (step % 2 === 0) { const tock = (beat | 0) % 2 === 1; if (free || !tock) { const f = tock ? 1500 : 2300; a.hit({ at: t, cutoff: f, q: 9, dur: 0.045, gain: 0.075 + 0.1 * hall, reverb: 0.15 + 0.5 * hall }); if (hall > 0.3) a.hit({ at: t + 0.01, cutoff: tock ? 140 : 190, filter: 'lowpass', dur: 0.22, gain: 0.34 * hall, reverb: 0.5 }); } }
        if (hall > 0.3 && step % 3 === 0) a.hit({ at: t, cutoff: 3600, q: 14, dur: 0.03, gain: 0.035 * hall, pan: 0.5 });
        if (moving) return;
        const at8 = step % 2 === 0, B = beat % (free ? 48 : 54), bar = Math.floor(B / 3), inBar = B % 3, waltz = (town + garden * 0.7) * (1 - hall);
        if (at8 && waltz > 0.12) {
          // Held: the tune runs to the bar before its end, and waits, and begins again.
          const last = free ? 42 : 36, q = Number.isInteger(B) ? tuneAt.get(B) : undefined; if (q && B < last) { box(q[0], t, 0.17 * waltz, 0.15); if (free && night) a.note(midi(q[0] - 12), { at: t, dur: q[1] * 0.6, gain: 0.05 * waltz, attack: 0.08, type: 'triangle', reverb: 0.5 }); }
          if (bar < (free ? 14 : 12) && Number.isInteger(B)) { const k = BARS[bar]; if (inBar === 0) a.pluck(midi(k[0]), { at: t, gain: 0.16 * waltz, reverb: 0.3, dur: 2.4 }); else a.pluck(midi(k[1 + ((bar + inBar) % 3)]), { at: t, gain: 0.06 * waltz, reverb: 0.4, pan: -0.3 }); }
          if (!free && B === 36) a.pad([45, 55, 62, 64].map(midi), { at: t, dur: 7, gain: 0.07 * waltz, cutoff: 700 });
        }
        if (step % 24 === 0) { const g = 0.05 + 0.1 * Math.max(sand, hall, field, high); a.pad(c.slice(0, 4).map((n) => midi(n + (high > 0.5 ? 12 : 0))), { at: t, dur: 9, gain: g, cutoff: 420 + 900 * (night ? 0.2 : high + 0.3), attack: 3 }); }
        // Out on the sand: hollow fifths, far bells under the dunes.
        if (sand > 0.2 && step % 12 === 0) { a.note(midi(c[0]), { at: t, dur: 5, attack: 1.4, release: 3, gain: 0.12 * sand, type: 'sine', reverb: 0.6 }); if (ctx.rng() < 0.6) a.fm(midi(c[2 + ctx.rng.int(0, 2)] + 12), { at: t + ctx.rng() * 3, dur: 4, gain: 0.05 * sand, ratio: 1.41, index: 1.4, pan: ctx.rng.range(-0.7, 0.7), reverb: 0.9 }); }
        if (field > 0.2 && step % 8 === 0 && ctx.rng() < 0.7) a.fm(midi(c[1 + ctx.rng.int(0, 3)] + 24), { at: t, dur: 5, gain: 0.05 * field, ratio: 2.0, index: 0.5, pan: ctx.rng.range(-0.8, 0.8), reverb: 1 });
        if (high > 0.3 && step % 6 === 0) a.note(midi(c[1 + ((step / 6) | 0) % 4] + 24), { at: t, dur: 3, attack: 0.9, release: 2.5, gain: 0.045 * high, type: 'sine', reverb: 0.9 });
        if (hall > 0.3 && at8) { const n = c[1 + (((beat | 0) * 3) % 4)]; a.pluck(midi(n - ((beat | 0) % 4 === 0 ? 12 : 0)), { at: t, gain: 0.1 * hall, reverb: 0.7, pan: Math.sin(beat) * 0.6, dur: 1.6 }); }
      });
    },
    update(_dt, p: Vector3) {
      const r = Math.hypot(p.x - BOWL.x, p.z - BOWL.z), ins = p.z < HALL.z1 && p.y < 146 ? 1 : 0; hall = ins; high = smooth(60, 150, p.y) * (1 - ins); sand = p.z > -130 && p.y < -4 ? smooth(-4, -22, p.y) : r < 176 && p.y < -10 ? 0.7 : 0; field = p.x < -215 && p.y > 30 ? 1 : 0;
      town = (1 - sand) * (1 - field) * (1 - high) * (1 - ins) * smooth(-140, -40, p.z) * (p.z < 190 ? 1 : 0.35); garden = (1 - ins) * (p.x > -110 ? 1 : 0.4) * smooth(-300, -200, p.z) * (1 - smooth(-140, -40, p.z)) + (p.z <= -200 && !ins ? 0.35 * (1 - high) * (1 - field) : 0);
      if (wind) wind.gain.setTargetAtTime((0.03 + 0.06 * field + 0.15 * high + 0.03 * sand + Math.min(0.14, Math.abs(H.speed) * 0.02)) * (1 - 0.7 * ins), a.now, 0.6); if (wind) wind.freq.setTargetAtTime(380 + 400 * high + Math.min(900, Math.abs(H.speed) * 90), a.now, 0.3); if (low) low.gain.setTargetAtTime(0.05 + 0.2 * ins + Math.min(0.4, Math.abs(H.speed) * 0.05), a.now, 0.3);
    },
    /** Every frame: pins passing under the comb as the hour is walked. */
    frame() { const k = Math.floor(H.t * 4); if (k === pin) return; const d = Math.sign(k - pin), n = Math.min(3, Math.abs(k - pin)); if (on && w.H.held && Math.abs(k - pin) < 40) for (let i = 1; i <= n; i++) { const s = mod(pin + i * d, 96); box(DRUM[s], a.now + i * 0.015, s % 4 === 0 ? 0.15 : 0.1, Math.sin(s) * 0.5); if (s % 4 === 0) a.hit({ cutoff: 900, q: 3, dur: 0.06, gain: 0.1 }); if (s === 0) toll(1); } pin = k; },
    departure() { let t = a.now + 0.2; const b = 60 / 96; TUNE.slice(12).forEach(([n, d]) => { box(n, t, 0.26); a.note(midi(n - 12), { at: t, dur: d * b, gain: 0.07, attack: 0.05, reverb: 0.6 }); t += d * b; }); t = a.now + 0.2; BARS.slice(6).forEach((c, i) => c.slice(i === 7 ? 0 : 1, 4).forEach((n, k) => a.pluck(midi(n), { at: t + i * 3 * b + k * b * 0.98, gain: 0.1, reverb: 0.6, dur: 2.5 }))); },
  };
}
