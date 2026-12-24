import { clamp, lerp, Rng, rng } from './rand';
import type { Space } from './space';

/** Loudness of each voice, 0..1, at moments along the ride. */
export interface ScoreKey {
  u: number;
  /** slow warm chords */ pad?: number; /** wordless voices */ choir?: number; /** struck glass notes */ bell?: number;
  /** plucked figure that keeps time with the wheels */ pluck?: number; /** long low notes */ bass?: number; /** a lone melody */ lead?: number; /** soft drum */ drum?: number;
  /** air */ wind?: number; /** deep water */ water?: number; /** rock, engines, thunder */ rumble?: number; /** fine sparkle, rain, ice */ hiss?: number;
  /** 0 muffled, 1 open */ bright?: number;
}
export interface ScoreOpts {
  /** MIDI note of the home key, e.g. 50 = D3. */ root: number;
  /** Semitones of the scale. */ scale: number[];
  /** Chords as scale degrees of their roots, one per bar. */ chords: number[];
  /** Beats per minute. */ tempo: number; beats?: number;
  /** The tune as [scale degree, beats]; null degree rests. */ tune?: [number | null, number][];
  keys: ScoreKey[]; echo?: number;
}
const VOICES = ['pad', 'choir', 'bell', 'pluck', 'bass', 'lead', 'drum', 'wind', 'water', 'rumble', 'hiss'] as const;
type Voice = (typeof VOICES)[number];
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Generative music and air for one place, following the ride. Silent and free when there is no audio. */
export class Score {
  private g = {} as Record<Voice, GainNode>;
  private out: GainNode; private tone: BiquadFilterNode; private wet: GainNode;
  private nodes: AudioNode[] = []; private loops: AudioScheduledSourceNode[] = [];
  private next = 0; private beat = 0; private tuneAt = 0; private tuneLeft = 0; private r: Rng; private ctx: AudioContext; private gone = false;

  constructor(a: { ctx: AudioContext; out: AudioNode }, private o: ScoreOpts, seed: number) {
    const c = (this.ctx = a.ctx); this.r = rng(seed + 77);
    this.out = c.createGain(); this.out.gain.value = 0; this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 4000; this.tone.Q.value = 0.3;
    // A small feedback echo pair stands in for a hall.
    const L = c.createDelay(2), Rr = c.createDelay(2), fb = c.createGain(), lp = c.createBiquadFilter(), pan1 = c.createStereoPanner(), pan2 = c.createStereoPanner();
    L.delayTime.value = 60 / o.tempo * 0.75; Rr.delayTime.value = 60 / o.tempo * 1.01; fb.gain.value = clamp(o.echo ?? 0.5, 0, 0.7); lp.type = 'lowpass'; lp.frequency.value = 2400; pan1.pan.value = -0.7; pan2.pan.value = 0.7;
    this.wet = c.createGain(); this.wet.gain.value = 0.55; this.wet.connect(L); L.connect(pan1).connect(this.tone); L.connect(Rr); Rr.connect(pan2).connect(this.tone); Rr.connect(lp).connect(fb).connect(L);
    this.tone.connect(this.out); this.out.connect(a.out);
    this.nodes.push(L, Rr, fb, lp, pan1, pan2, this.wet, this.tone, this.out);
    for (const v of VOICES) { const g = c.createGain(); g.gain.value = 0; g.connect(this.tone); if (!['wind', 'water', 'rumble', 'hiss', 'drum', 'bass'].includes(v)) g.connect(this.wet); this.g[v] = g; this.nodes.push(g); }
    const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = this.r() * 2 - 1;
    const air = (v: Voice, type: BiquadFilterType, f: number, q: number, lfo: number, depth: number, level: number) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; l.frequency.value = lfo; lg.gain.value = depth; g.gain.value = level;
      l.connect(lg).connect(b.frequency); s.connect(b).connect(g).connect(this.g[v]); s.start(0, this.r() * 2); l.start(); this.loops.push(s, l); this.nodes.push(b, lg, g);
    };
    air('wind', 'bandpass', 520, 1.1, 0.11, 260, 0.5); air('water', 'lowpass', 240, 2, 0.17, 90, 0.9); air('rumble', 'lowpass', 70, 1, 0.07, 20, 2.2); air('hiss', 'highpass', 5200, 0.5, 0.2, 900, 0.12);
  }
  static for(sp: Space, o: ScoreOpts): Score | null { const a = sp.ctx.audio; return (sp.score = a ? new Score(a, o, sp.ctx.seed) : null); }

  private note(deg: number) { const S = this.o.scale, n = S.length; return this.o.root + S[((deg % n) + n) % n] + 12 * Math.floor(deg / n); }
  private play(v: Voice, m: number, t: number, len: number, vol: number, kind: 'soft' | 'glass' | 'pluck' | 'voice' | 'flute' | 'sub') {
    const c = this.ctx, g = c.createGain(), pan = c.createStereoPanner(); pan.pan.value = (this.r() - 0.5) * 0.9; g.connect(pan).connect(this.g[v]);
    const f = hz(m), os: OscillatorNode[] = [];
    const osc = (type: OscillatorType, mul: number, det: number, a: number, to: AudioNode = g) => { const o = c.createOscillator(), k = c.createGain(); o.type = type; o.frequency.value = f * mul; o.detune.value = det; k.gain.value = a; o.connect(k).connect(to); o.start(t); o.stop(t + len + 0.1); os.push(o); return o; };
    g.gain.setValueAtTime(0, t);
    if (kind === 'soft' || kind === 'voice') {
      const at = len * 0.35; g.gain.linearRampToValueAtTime(vol, t + at); g.gain.linearRampToValueAtTime(vol * 0.8, t + len * 0.6); g.gain.linearRampToValueAtTime(0, t + len);
      const b = c.createBiquadFilter(); b.type = kind === 'voice' ? 'bandpass' : 'lowpass'; b.frequency.value = kind === 'voice' ? 750 : f * 3.2; b.Q.value = kind === 'voice' ? 1.6 : 0.5; b.connect(g);
      osc('sawtooth', 1, -7, 0.35, b); osc('sawtooth', 1, 8, 0.35, b); osc('triangle', 0.5, 0, 0.3, b);
    } else if (kind === 'glass') { g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + len); osc('sine', 1, 0, 0.7); osc('sine', 2.76, 0, 0.18); osc('sine', 5.4, 0, 0.06); }
    else if (kind === 'pluck') { g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); osc('triangle', 1, 0, 0.7); osc('sine', 2, 3, 0.25); }
    else if (kind === 'flute') { g.gain.linearRampToValueAtTime(vol, t + 0.12); g.gain.setValueAtTime(vol, t + Math.max(0.13, len - 0.25)); g.gain.linearRampToValueAtTime(0, t + len); const o = osc('sine', 1, 0, 0.8); osc('triangle', 1, 4, 0.25); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.value = f * 0.006; l.connect(lg).connect(o.frequency); l.start(t + 0.2); l.stop(t + len + 0.1); }
    else { g.gain.linearRampToValueAtTime(vol, t + 0.08); g.gain.linearRampToValueAtTime(0, t + len); osc('sine', 1, 0, 0.9); osc('triangle', 2, 0, 0.12); }
    os[0].onended = () => { g.disconnect(); pan.disconnect(); };
  }

  update(_dt: number, u: number) {
    if (this.gone) return;
    const K = this.o.keys, c = this.ctx, now = c.currentTime; let i = 0; while (i < K.length - 2 && u > K[i + 1].u) i++;
    const a = K[i], b = K[Math.min(i + 1, K.length - 1)], k = b.u > a.u ? clamp((u - a.u) / (b.u - a.u)) : 0, at = (n: keyof ScoreKey, d = 0) => lerp(a[n] ?? d, b[n] ?? d, k);
    for (const v of VOICES) this.g[v].gain.setTargetAtTime(at(v), now, 0.3);
    this.tone.frequency.setTargetAtTime(300 * 2 ** (at('bright', 0.6) * 5.6), now, 0.4);
    this.out.gain.setTargetAtTime(clamp(u / 0.04) * clamp((1 - u) / 0.04) * 0.8, now, 0.4);
    if (c.state !== 'running') return;
    if (this.next < now - 1) this.next = now + 0.1;
    const B = this.o.beats ?? 4, spb = 60 / this.o.tempo, r = this.r;
    while (this.next < now + 0.25) {
      const t = this.next, bar = Math.floor(this.beat / B), ch = this.o.chords[bar % this.o.chords.length], on = this.beat % B;
      if (on === 0) {
        if (at('pad') > 0.02) for (const d of [0, 2, 4, 6]) this.play('pad', this.note(ch + d), t, spb * B * 1.5, 0.07, 'soft');
        if (at('choir') > 0.02) for (const d of [4, 7, 9]) this.play('choir', this.note(ch + d), t, spb * B * 1.6, 0.16, 'voice');
        if (at('bass') > 0.02) this.play('bass', this.note(ch) - 12, t, spb * B * 0.95, 0.3, 'sub');
      }
      if (at('pluck') > 0.02) for (let h = 0; h < 2; h++) this.play('pluck', this.note(ch + [0, 4, 7, 2, 9, 4, 7, 11][(this.beat * 2 + h) % 8]) + 12, t + h * spb * 0.5, spb * 1.6, 0.11, 'pluck');
      if (at('bell') > 0.02 && r() < 0.55) this.play('bell', this.note(ch + r.pick([0, 2, 4, 7, 9])) + 24, t + (r() < 0.3 ? spb / 2 : 0), 3.2, 0.09, 'glass');
      if (at('drum') > 0.02 && (on === 0 || (on === 2 && r() < 0.6))) this.play('drum', this.o.root - 24, t, 0.35, on === 0 ? 0.6 : 0.3, 'sub');
      if (this.o.tune && at('lead') > 0.02) { if (this.tuneLeft <= 0) { const [d, n] = this.o.tune[this.tuneAt++ % this.o.tune.length]; this.tuneLeft = n; if (d !== null) this.play('lead', this.note(d) + 12, t, spb * n * 1.05, 0.13, 'flute'); } this.tuneLeft -= 1; }
      this.beat++; this.next += spb;
    }
  }
  dispose() {
    if (this.gone) return; this.gone = true; const n = this.ctx.currentTime; this.out.gain.cancelScheduledValues(n); this.out.gain.setTargetAtTime(0, n, 0.25);
    setTimeout(() => { this.loops.forEach((l) => { try { l.stop(); } catch { /* already stopped */ } l.disconnect(); }); this.nodes.forEach((x) => x.disconnect()); }, 1500);
  }
}
