/** Sounds of the doorways, made from filtered noise and a few partials. */
import type { GateKind } from './gates';

let noiseBuf: AudioBuffer | null = null;
function noise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    last = last * 0.6 + w * 0.4;
    d[i] = last;
  }
  return (noiseBuf = b);
}

/** Partials (as ratios), root in Hz, noise band, and how watery or bright each kind is. */
const VOICE: Record<GateKind, { root: number; parts: number[]; band: number; q: number; gain: number }> = {
  ring: { root: 98, parts: [1, 1.5, 2.01, 3.02, 4.5], band: 900, q: 0.8, gain: 1 },
  iris: { root: 82, parts: [1, 1.49, 2.76, 5.4], band: 1500, q: 1.2, gain: 0.9 },
  mirror: { root: 392, parts: [1, 1.335, 2.0, 2.67, 4.02, 5.35], band: 5200, q: 2.5, gain: 0.55 },
  water: { root: 65, parts: [1, 2, 3.01], band: 420, q: 0.6, gain: 1.2 },
  cloud: { root: 147, parts: [1, 1.5, 2.25], band: 700, q: 0.4, gain: 0.7 },
  tunnel: { root: 49, parts: [1, 1.41, 2.1], band: 240, q: 0.7, gain: 1.3 },
  none: { root: 110, parts: [1, 1.5], band: 600, q: 0.4, gain: 0.35 },
};

/** A slow swell as a gate opens far ahead. */
export function gateOpening(ctx: AudioContext, out: AudioNode, kind: GateKind, seconds = 5): void {
  if (kind === 'none' || kind === 'tunnel') return;
  const v = VOICE[kind];
  const t = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05 * v.gain, t + seconds * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds * 1.5);
  g.connect(out);
  let live = v.parts.length;
  v.parts.forEach((p, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(v.root * 2 * p * 0.985, t);
    o.frequency.linearRampToValueAtTime(v.root * 2 * p, t + seconds);
    const a = ctx.createGain();
    a.gain.value = 1 / (i + 1.5);
    o.connect(a).connect(g);
    o.start(t + i * seconds * 0.09);
    o.stop(t + seconds * 1.55);
    o.onended = () => --live || g.disconnect();
  });
}

/** The doorway passing over the listener: a sweep from ahead to behind. */
export function gateCrossing(ctx: AudioContext, out: AudioNode, kind: GateKind, speed = 40): void {
  const v = VOICE[kind];
  const t = ctx.currentTime;
  const len = Math.max(1.1, Math.min(3, 70 / Math.max(10, speed)));
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = v.q;
  f.frequency.setValueAtTime(v.band * 0.4, t);
  f.frequency.exponentialRampToValueAtTime(v.band * 2.2, t + 0.12);
  f.frequency.exponentialRampToValueAtTime(v.band * 0.3, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.42 * v.gain, t + 0.09);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 2);
  src.stop(t + len + 0.05);
  src.onended = () => g.disconnect();
  v.parts.forEach((p, i) => {
    const o = ctx.createOscillator();
    o.type = i % 2 ? 'triangle' : 'sine';
    // Falls slightly, like anything that passes you.
    o.frequency.setValueAtTime(v.root * p * 1.03, t);
    o.frequency.exponentialRampToValueAtTime(v.root * p * 0.97, t + len * 1.6);
    const a = ctx.createGain();
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime((0.13 * v.gain) / (i + 1), t + 0.03 + i * 0.02);
    a.gain.exponentialRampToValueAtTime(0.0001, t + len * (1.9 - i * 0.15));
    o.connect(a).connect(out);
    o.start(t);
    o.stop(t + len * 2);
    o.onended = () => a.disconnect();
  });
}
