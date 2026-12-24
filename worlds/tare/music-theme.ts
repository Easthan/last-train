/**
 * The written part of Tare's score: one theme, its exact mirror, and the harmony under both.
 * A mode's notes read the same upside down only around one note (D in D dorian). Turning the theme
 * over at that note gives a true inversion, interval for interval, that never leaves the key.
 */
export interface Mode { name: string; steps: number[]; /** Sum of a degree and its mirror. */ mirror: number; /** Degree whose triad is diminished. */ dim: number }
/** All on D, bright to dark, as the city goes from morning to night. */
export const MODES: Record<'morning' | 'gold' | 'dusk' | 'night', Mode> = {
  morning: { name: 'lydian', steps: [0, 2, 4, 6, 7, 9, 11], mirror: 3, dim: 3 },
  gold: { name: 'major', steps: [0, 2, 4, 5, 7, 9, 11], mirror: 2, dim: 6 },
  dusk: { name: 'dorian', steps: [0, 2, 3, 5, 7, 9, 10], mirror: 0, dim: 5 },
  night: { name: 'aeolian', steps: [0, 2, 3, 5, 7, 8, 10], mirror: -1, dim: 1 },
};
export type Hour = keyof typeof MODES;
export const TONIC = 62;
export const degree = (m: Mode, d: number) => { const o = Math.floor(d / 7); return TONIC + o * 12 + m.steps[d - o * 7]; };

/** Sixteenths. 12 to a bar of three. */
export interface N { at: number; len: number; d: number }
const line = (bars: [number, number][][]): N[] => bars.flatMap((b, i) => { let t = i * 12; return b.map(([d, len]) => { const n = { at: t, len, d }; t += len; return n; }); });
/** Up a fifth, one more for longing, then down by steps: a weight lifted and set down. */
const A = line([[[0, 8], [4, 4]], [[5, 6], [4, 2], [2, 4]], [[3, 4], [2, 4], [0, 4]], [[1, 12]], [[2, 8], [6, 4]], [[7, 6], [6, 2], [4, 4]], [[5, 4], [3, 4], [1, 4]], [[0, 12]]]);
/** The middle opens on the high octave and lets itself down. */
const B = line([[[7, 8], [8, 4]], [[9, 6], [8, 2], [7, 4]], [[6, 4], [4, 4], [5, 4]], [[4, 12]], [[5, 8], [3, 4]], [[4, 4], [2, 4], [0, 4]], [[1, 8], [-1, 4]], [[0, 12]]]);
export const PHRASE = { A, B };
/** Fill the leaps with passing notes: the second time round. */
const adorn = (p: N[]): N[] => p.flatMap((n, i) => { const q = p[i + 1]; if (!q || n.len < 4 || Math.abs(q.d - n.d) < 2) return [n]; const mid = n.d + Math.sign(q.d - n.d) * Math.floor(Math.abs(q.d - n.d) / 2); return [{ ...n, len: n.len - 2 }, { at: n.at + n.len - 2, len: 2, d: mid }]; });
const shift = (p: N[], bars: number) => p.map((n) => ({ ...n, at: n.at + bars * 12 }));
/** A, A adorned, B, then six bars of rest. */
export const FORM_BARS = 30;
export const THEME: N[] = [...A, ...shift(adorn(A), 8), ...shift(B, 16)];
/** Four bars apart the two voices almost never rub. */
export const CANON_BARS = 4;
export const mirrored = (m: Mode, bars = CANON_BARS): N[] => shift(THEME, bars).map((n) => ({ ...n, d: m.mirror - n.d }));

/** One triad (root degree 0..6) for every bar: the path through the changes that best carries both voices. */
export function harmonise(m: Mode): number[] {
  const both = [...THEME, ...mirrored(m)], fit: number[][] = [];
  for (let b = 0; b < FORM_BARS; b++) fit.push([0, 1, 2, 3, 4, 5, 6].map((r) => {
    let s = r === m.dim ? -14 : r === 0 ? 1 : 0; for (const n of both) if (Math.floor(n.at / 12) === b) { const k = (((n.d - r) % 7) + 7) % 7, w = n.len * (n.at % 12 === 0 ? 1.6 : 1); s += w * (k === 0 ? 1.05 : k === 2 ? 1.1 : k === 4 ? 0.9 : k === 6 ? 0.1 : n.len <= 2 ? 0 : -1); } return s;
  }));
  for (const b of [0, 15, 23, 29]) fit[b][0] += 7;
  const step = (a: number, b: number) => { const k = (((b - a) % 7) + 7) % 7; return k === 0 ? -7 : k === 3 ? 3 : k === 5 ? 2 : k === 1 ? 1 : k === 4 ? 1 : 0; };
  let best = fit[0].slice(); const back: number[][] = [];
  for (let b = 1; b < FORM_BARS; b++) { const nx: number[] = [], bk: number[] = []; for (let r = 0; r < 7; r++) { let v = -1e9, w = 0; for (let q = 0; q < 7; q++) { const s = best[q] + step(q, r); if (s > v) { v = s; w = q; } } nx.push(v + fit[b][r]); bk.push(w); } best = nx; back.push(bk); }
  let r = best.indexOf(Math.max(...best)); const out = [r]; for (let b = back.length - 1; b >= 0; b--) out.unshift((r = back[b][r])); return out;
}
/** Three upper parts that move as little as they can from the last chord, plus the root below. */
export function voiceLead(m: Mode, root: number, prev: number[], centre: number): number[] {
  const pcs = [0, 2, 4].map((k) => degree(m, root + k) % 12); let best: number[] = [], cost = 1e9;
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (let o = -1; o <= 1; o++) {
    const x = centre + o * 12 - 6 + ((((pcs[a] - centre + 6) % 12) + 12) % 12), y = x + ((pcs[b] - pcs[a] + 12) % 12), z = y + ((pcs[c] - pcs[b] + 12) % 12), v = [x, y, z];
    const k = v.reduce((s, n, i) => s + Math.abs(n - (prev[i] ?? centre + i * 4)), 0) + 0.35 * Math.abs(y - centre - 3); if (k < cost) { cost = k; best = v; }
  }
  return best;
}
/** Bell ringers' plain bob minor on six: every row different until it comes back to rounds. */
export function plainBob(): number[][] {
  let r = [0, 1, 2, 3, 4, 5]; const rows = [r.slice()], sw = (...p: number[]) => { r = r.slice(); for (const i of p) [r[i], r[i + 1]] = [r[i + 1], r[i]]; rows.push(r.slice()); };
  for (let lead = 0; lead < 5; lead++) for (let i = 0; i < 12; i++) if (i % 2 === 0) sw(0, 2, 4); else if (i === 11) sw(2, 4); else sw(1, 3);
  return rows;
}
