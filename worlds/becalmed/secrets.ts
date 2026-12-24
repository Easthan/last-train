/** Small things to find, and what the crews wrote down. */
import { Vector3 } from 'three';
import { midi, type V3 } from '../../src/core';
import type { LifePart } from './life';
import type { Kit, Part } from './parts';
import { TUNE } from './score-tune';

export async function buildSecrets({ ctx, parts, state: st }: Kit): Promise<Part> {
  const P = ctx.player.position, A = ctx.audio, at = (part: string, spot: string, up = 1.2): V3 | null => { const s = parts[part]?.spots[spot]; return s ? [s[0], s[1] + up, s[2]] : null; };
  const place = (p: V3 | null, label: string, radius: number, use: () => void, enabled?: () => boolean) => { if (p) ctx.interact({ at: p, radius, label, use, enabled }); };
  const read = (p: V3 | null, label: string, text: string, secret?: [string, string], radius = 2.6) => place(p, label, radius, () => { ctx.hud.note(text, 10); if (secret) ctx.secret(...secret); });

  // The opera: sing, and the empty house answers.
  let busy = 0;
  place(at('raft', 'stage'), 'Sing to the empty house', 3, () => {
    if (ctx.time < busy) return; busy = ctx.time + 26; let t = A.now + 0.4; const line = TUNE.slice(0, 18);
    for (const [n, d] of line) { const s = d * 0.62; A.note(midi(n), { at: t, type: 'sine', attack: 0.09, dur: s * 0.9, release: 0.5, gain: 0.16, reverb: 0.9 }); A.note(midi(n) * 1.003, { at: t, type: 'triangle', attack: 0.12, dur: s * 0.9, release: 0.4, gain: 0.05, cutoff: 1400, reverb: 0.7 }); t += s; }
    for (let i = 0; i < 260; i++) { const k = i / 260, q = t + 0.7 + k * 5.5 + Math.random() * 0.2; A.hit({ at: q, cutoff: 900 + Math.random() * 1500, q: 1.1, dur: 0.035, gain: 0.10 * Math.sin(Math.min(1, k * 1.1) * 3.1) * (0.4 + Math.random()), reverb: 0.5, pan: Math.random() * 1.6 - 0.8 }); }
    setTimeout(() => { if (!ctx.disposed) { ctx.hud.note('Somewhere in the dark, two hundred empty seats applaud.', 7); ctx.secret('opera', 'An encore for nobody'); } }, 14000);
  });
  // The piano on the sea bed: every press is the next note of the song.
  let k = 0; place(at('under', 'piano', 0), 'Play a key', 2.6, () => { const [n] = TUNE[k % TUNE.length]; k++; for (const o of [0, -12]) A.pluck(midi(n + o), { gain: o ? 0.14 : 0.3, dur: 2.6, bright: 0.35, reverb: 0.8 }); A.fm(midi(n), { gain: 0.06, dur: 1.6, ratio: 1, index: 1.4, reverb: 0.6 }); if (k === 8) ctx.secret('piano', 'The song they were all humming'); });
  read(at('crown', 'pocket', 0.9), 'Look in the dinghy', '“The lamp was my mother’s. It has not gone out. I do not think it can, in here.”', ['dinghy', 'The lamp that cannot go out'], 5);
  read(at('wick', 'boats', 0), 'Unfold a paper boat', '“Day 212. No ship has moved. The children have started folding the log into a navy.”', ['boats', 'A navy of paper'], 3.4);
  read(at('wick', 'cave', 0.8), 'Look at the four pairs of boots', '“Left here on purpose. You go home barefoot from a thing like this.”', ['boots', 'Four pairs of boots'], 6.5);
  // Pages the crews left.
  read(at('wick', 'cottage', 1), 'Read the keeper’s note', '“Table is laid. We have only gone to tell them where the ships are.”', undefined, 3);
  read(at('raft', 'cabin', 1), 'Read the captain’s log', '“We did not mean to stop the sea. We only meant to catch the star before it reached the town.”', undefined, 3);
  read(at('raft', 'hold', 1), 'Read the chalk on the beam', '“Turn the big lenses to the sun. Water first, then ships, then her.”', undefined, 3);
  read(at('under', 'parlour', 0.8), 'Read the card on the table', '“Tea at four. It is always four.”', undefined, 4.5);
  read(at('crown', 'lip', 1), 'Read the rope tag', '“Going down to sit with her a while. Somebody should.”', undefined, 3);

  const life = parts.life as LifePart, whale = life.whale, harbour = life.harbour, v = new Vector3(); let ride = 0;
  return { spots: {}, update(dt) {
    if (ctx.player.aboard) return;
    if (whale && v.copy(whale).distanceTo(P) < 30) ctx.secret('whale', 'The Old Light went by, close enough to hear it think');
    if (harbour && Math.hypot(harbour.x - P.x, harbour.z - P.z) < 6 && P.y > harbour.y + 0.8 && ctx.player.grounded) { ride += dt; if (ride > 12) ctx.secret('harbour', 'Passenger on the Harbourmaster'); }
    if (st.star > 0.9) ctx.secret('star', 'The star that was caught');
  } };
}
