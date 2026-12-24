/** All sound is made here, in code. Worlds play through their own bus, which fades and dies with them. */
import { Vector3 } from 'three';

export type Bus = 'music' | 'ambience' | 'sfx' | 'train';
export class AudioEngine {
  ac: AudioContext; master: GainNode; buses: Record<Bus, GainNode>; reverb: ConvolverNode; private noiseBuf: AudioBuffer;
  readonly listener = new Vector3(); readonly right = new Vector3(1, 0, 0);
  constructor() {
    this.ac = new AudioContext({ latencyHint: 'interactive' });
    const ac = this.ac; this.master = ac.createGain(); this.master.gain.value = 0.85;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 18; lim.ratio.value = 5; lim.attack.value = 0.004; lim.release.value = 0.22;
    this.master.connect(lim).connect(ac.destination);
    const mk = (v: number) => { const g = ac.createGain(); g.gain.value = v; g.connect(this.master); return g; };
    this.buses = { music: mk(0.7), ambience: mk(0.6), sfx: mk(0.8), train: mk(0.7) };
    this.reverb = ac.createConvolver(); this.reverb.buffer = impulse(ac, 3.2, 2.4); const rg = ac.createGain(); rg.gain.value = 0.9; this.reverb.connect(rg).connect(this.master);
    const n = ac.sampleRate * 3; this.noiseBuf = ac.createBuffer(1, n, ac.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const wake = () => { if (ac.state !== 'running') void ac.resume(); }; for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake);
    document.addEventListener('visibilitychange', () => { if (document.hidden) void ac.suspend(); else void ac.resume(); });
  }
  get noise() { return this.noiseBuf; }
  scope(fade = 1.5) { return new AudioScope(this, fade); }
  setVolume(b: Bus | 'master', v: number) { (b === 'master' ? this.master : this.buses[b]).gain.setTargetAtTime(v, this.ac.currentTime, 0.05); }
}
function impulse(ac: BaseAudioContext, sec: number, decay: number) {
  const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.7 - 0.55 * t); d[i] = lp * Math.pow(1 - t, decay) * (i < 200 ? i / 200 : 1); } }
  return b;
}
export const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], pentatonic: [0, 2, 4, 7, 9], minorPent: [0, 3, 5, 7, 10], hirajoshi: [0, 2, 3, 7, 8], wholeTone: [0, 2, 4, 6, 8, 10] } as const;

export interface NoteOpts { at?: number; dur?: number; gain?: number; attack?: number; release?: number; type?: OscillatorType; cutoff?: number; q?: number; detune?: number; pan?: number; reverb?: number; to?: AudioNode; glide?: number }
/** One world's (or journey's) sound. ctx.audio in a world. Everything made through it is stopped on leaving. */
export class AudioScope {
  readonly ac: AudioContext; readonly music: GainNode; readonly ambience: GainNode; readonly sfx: GainNode; readonly send: GainNode;
  private live = new Set<AudioScheduledSourceNode>(); private timers = new Set<ReturnType<typeof setInterval>>(); private spots: { pos: () => Vector3; g: GainNode; pan: StereoPannerNode; ref: number; max: number; vol: number }[] = [];
  private dead = false;
  constructor(readonly engine: AudioEngine, private fade: number) {
    this.ac = engine.ac; const mk = (b: AudioNode) => { const g = this.ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, this.ac.currentTime, fade / 3); g.connect(b); return g; };
    this.music = mk(engine.buses.music); this.ambience = mk(engine.buses.ambience); this.sfx = mk(engine.buses.sfx); this.send = this.ac.createGain(); this.send.connect(engine.reverb);
  }
  get now() { return this.ac.currentTime; }
  private keep<T extends AudioScheduledSourceNode>(s: T, stop?: AudioNode[]): T { this.live.add(s); s.addEventListener('ended', () => { this.live.delete(s); s.disconnect(); stop?.forEach((n) => n.disconnect()); }); return s; }
  private out(g: AudioNode, o: NoteOpts, trash: AudioNode[]) {
    let n = g; if (o.pan) { const p = this.ac.createStereoPanner(); p.pan.value = o.pan; n.connect(p); n = p; trash.push(p); }
    n.connect(o.to ?? this.music); if (o.reverb) { const r = this.ac.createGain(); r.gain.value = o.reverb; n.connect(r).connect(this.send); trash.push(r); }
  }
  /** A plain synth note. freq in Hz (use midi(60)). */
  note(freq: number, o: NoteOpts = {}) {
    if (this.dead) return; const t = Math.max(this.now, o.at ?? 0), a = o.attack ?? 0.01, d = o.dur ?? 0.4, r = o.release ?? 0.3, g = this.ac.createGain(), osc = this.ac.createOscillator(), v = o.gain ?? 0.2;
    osc.type = o.type ?? 'triangle'; osc.frequency.setValueAtTime(freq, t); if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + d); if (o.detune) osc.detune.value = o.detune;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(v * 0.7, t + a, d * 0.5 + 0.01); g.gain.setTargetAtTime(0.0001, t + Math.max(a, d), r / 3);
    const trash: AudioNode[] = [g]; let n: AudioNode = osc; if (o.cutoff) { const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cutoff; f.Q.value = o.q ?? 0.7; osc.connect(f); n = f; trash.push(f); }
    n.connect(g); this.out(g, o, trash); this.keep(osc, trash); osc.start(t); osc.stop(t + Math.max(a, d) + r * 2.2);
  }
  /** Two-operator FM: bells, glass, electric keys. ratio 1.4 to 3.5 is metal, 1 or 2 is mellow. */
  fm(freq: number, o: NoteOpts & { ratio?: number; index?: number } = {}) {
    if (this.dead) return; const t = Math.max(this.now, o.at ?? 0), d = o.dur ?? 2, c = this.ac.createOscillator(), m = this.ac.createOscillator(), mg = this.ac.createGain(), g = this.ac.createGain(), v = o.gain ?? 0.16;
    c.frequency.value = freq; m.frequency.value = freq * (o.ratio ?? 2); mg.gain.setValueAtTime(freq * (o.index ?? 2), t); mg.gain.exponentialRampToValueAtTime(1, t + d * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.attack ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); m.connect(mg).connect(c.frequency); c.connect(g);
    const trash: AudioNode[] = [g, mg, m]; this.out(g, o, trash); this.keep(c, trash); this.keep(m); c.start(t); m.start(t); c.stop(t + d + 0.05); m.stop(t + d + 0.05);
  }
  /** Plucked string (Karplus-Strong), rendered once per note. */
  pluck(freq: number, o: NoteOpts & { bright?: number } = {}) {
    if (this.dead) return; const t = Math.max(this.now, o.at ?? 0), d = o.dur ?? 1.8, sr = this.ac.sampleRate, n = Math.floor(sr * d), b = this.ac.createBuffer(1, n, sr), x = b.getChannelData(0), N = Math.max(2, Math.round(sr / freq)), k = o.bright ?? 0.5;
    let lp = 0; for (let i = 0; i < N; i++) { lp += (Math.random() * 2 - 1 - lp) * (0.25 + 0.75 * k); x[i] = lp; } const decay = Math.pow(0.001, 1 / (freq * d)); for (let i = N; i < n; i++) x[i] = (x[i - N] * (0.5 + k * 0.3) + x[Math.max(0, i - N - 1)] * (0.5 - k * 0.3)) * decay;
    const s = this.ac.createBufferSource(), g = this.ac.createGain(); s.buffer = b; g.gain.value = o.gain ?? 0.35; s.connect(g); const trash: AudioNode[] = [g]; this.out(g, o, trash); this.keep(s, trash); s.start(t);
  }
  /** Slow warm chord of detuned voices. */
  pad(freqs: number[], o: NoteOpts & { voices?: number } = {}) {
    if (this.dead) return; const t = Math.max(this.now, o.at ?? 0), d = o.dur ?? 8, a = o.attack ?? 2.5, r = o.release ?? 3.5, f = this.ac.createBiquadFilter(), g = this.ac.createGain(), v = (o.gain ?? 0.16) / Math.sqrt(freqs.length); f.type = 'lowpass'; f.Q.value = o.q ?? 0.4;
    const cut = o.cutoff ?? 900; f.frequency.setValueAtTime(cut * 0.4, t); f.frequency.linearRampToValueAtTime(cut, t + a); f.frequency.linearRampToValueAtTime(cut * 0.35, t + d + r);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d)); g.gain.linearRampToValueAtTime(0.0001, t + Math.max(a, d) + r); f.connect(g);
    const trash: AudioNode[] = [f, g]; this.out(g, { reverb: 0.5, ...o }, trash); let last: OscillatorNode | null = null; const vs = o.voices ?? 2;
    for (const q of freqs) for (let i = 0; i < vs; i++) { const s = this.ac.createOscillator(); s.type = o.type ?? 'sawtooth'; s.frequency.value = q; s.detune.value = (i - (vs - 1) / 2) * 11 + (Math.random() - 0.5) * 4; s.connect(f); s.start(t); s.stop(t + Math.max(a, d) + r + 0.1); if (last) this.keep(last); last = s; }
    if (last) this.keep(last, trash);
  }
  /** Filtered noise hit: steps, drums, splashes, sparks. */
  hit(o: NoteOpts & { filter?: BiquadFilterType } = {}) {
    if (this.dead) return; const t = Math.max(this.now, o.at ?? 0), d = o.dur ?? 0.12, s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.engine.noise; f.type = o.filter ?? 'bandpass'; f.frequency.value = o.cutoff ?? 1200; f.Q.value = o.q ?? 0.9;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.gain ?? 0.2, t + (o.attack ?? 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f).connect(g); const trash: AudioNode[] = [f, g]; this.out(g, { to: this.sfx, ...o }, trash); this.keep(s, trash); s.start(t, Math.random() * 2); s.stop(t + d + 0.02);
  }
  /** Endless noise bed (wind, sea, engine). Change .gain and .freq over time with setTargetAtTime. */
  bed(o: { type?: BiquadFilterType; cutoff?: number; q?: number; gain?: number; to?: AudioNode } = {}) {
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.engine.noise; s.loop = true; f.type = o.type ?? 'lowpass'; f.frequency.value = o.cutoff ?? 500; f.Q.value = o.q ?? 0.6; g.gain.value = o.gain ?? 0.1;
    s.connect(f).connect(g).connect(o.to ?? this.ambience); s.start(0, Math.random() * 2); this.keep(s, [f, g]); return { source: s, filter: f, freq: f.frequency, gain: g.gain, out: g };
  }
  /** A place that sounds: returns a node to connect into; volume and panning follow the player. */
  spot(at: Vector3 | (() => Vector3), o: { ref?: number; max?: number; gain?: number; to?: AudioNode; reverb?: number } = {}): GainNode {
    const g = this.ac.createGain(), p = this.ac.createStereoPanner(); g.gain.value = 0; g.connect(p).connect(o.to ?? this.sfx); if (o.reverb) { const r = this.ac.createGain(); r.gain.value = o.reverb; g.connect(r).connect(this.send); }
    this.spots.push({ pos: typeof at === 'function' ? at : () => at, g, pan: p, ref: o.ref ?? 4, max: o.max ?? 80, vol: o.gain ?? 1 }); return g;
  }
  /** Steady clock for music: calls fn(step, exactTime) a little ahead of time. Returns stop(). */
  clock(bpm: number | (() => number), stepsPerBeat: number, fn: (step: number, at: number) => void): () => void {
    let step = 0, next = this.now + 0.1; const id = setInterval(() => { if (this.ac.state !== 'running') { next = this.now + 0.1; return; } if (next < this.now - 0.5) next = this.now + 0.05; while (next < this.now + 0.25) { try { fn(step++, next); } catch (e) { clearInterval(id); throw e; } next += 60 / (typeof bpm === 'function' ? bpm() : bpm) / stepsPerBeat; } }, 60);
    this.timers.add(id); return () => { clearInterval(id); this.timers.delete(id); };
  }
  /** Loop a sound file (the player's own audio slot). */
  async file(url: string, loop = true, to: AudioNode = this.music) { const b = await this.ac.decodeAudioData(await (await fetch(url)).arrayBuffer()); if (this.dead) return; const s = this.ac.createBufferSource(); s.buffer = b; s.loop = loop; s.connect(to); this.keep(s); s.start(); }
  update() {
    const L = this.engine.listener, R = this.engine.right, v = new Vector3(), t = this.now;
    for (const s of this.spots) { v.copy(s.pos()).sub(L); const d = v.length(), a = d > s.max ? 0 : (s.ref / Math.max(s.ref, d)) * (1 - (d / s.max) ** 2); s.g.gain.setTargetAtTime(a * s.vol, t, 0.08); s.pan.pan.setTargetAtTime(d > 0.5 ? Math.max(-0.85, Math.min(0.85, v.dot(R) / d)) : 0, t, 0.08); }
  }
  /** Quieten or bring back the whole scope. */
  level(v: number, seconds = 2) { for (const g of [this.music, this.ambience, this.sfx, this.send]) g.gain.setTargetAtTime(v, this.now, seconds / 3); }
  dispose() {
    if (this.dead) return; this.dead = true; this.timers.forEach(clearInterval); this.timers.clear(); this.spots = []; const t = this.now;
    for (const g of [this.music, this.ambience, this.sfx, this.send]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, this.fade / 4); }
    const kill = () => { this.live.forEach((s) => { try { s.stop(); } catch { /* not started */ } }); [this.music, this.ambience, this.sfx, this.send].forEach((g) => g.disconnect()); this.live.clear(); }; setTimeout(kill, this.fade * 1500);
  }
}
