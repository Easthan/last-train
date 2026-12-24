/**
 * "Till the Water Wakes", the song of this place, written out by hand. A slow waltz, 16 bars, D dorian leaning to F lydian.
 * [midi, beats]. Three beats to a bar. Everything heard in The Becalmed is made of this tune.
 */
export type Line = [number, number][];
export const TUNE: Line = [
  [62, 2], [65, 1], /* Dm */ [69, 2], [67, 1], /* Dm */ [69, 1.5], [72, 0.5], [69, 1], /* F */ [71, 2], [67, 1], /* G */
  [74, 2], [72, 1], /* Dm */ [69, 1.5], [67, 0.5], [64, 1], /* Am */ [67, 1], [69, 1], [71, 1], /* G */ [69, 3], /* Am */
  [69, 1], [72, 1], [77, 1], /* F */ [76, 2], [71, 1], /* F lydian */ [67, 1], [72, 1], [76, 1], /* C */ [74, 2], [69, 1], /* Dm */
  [71, 1.5], [72, 0.5], [74, 1], /* G */ [72, 1], [69, 1], [65, 1], /* F */ [64, 1], [67, 1], [64, 1], /* Am */ [62, 3], /* Dm */
];
/** The second voice, for when the song is whole again. */
export const COUNTER: Line = [
  [57, 3], [65, 1], [64, 1], [62, 1], [60, 2], [65, 1], [62, 2], [59, 1], [65, 3], [64, 1], [60, 1], [64, 1], [62, 1], [60, 1], [59, 1], [60, 1], [62, 1], [64, 1],
  [65, 2], [64, 1], [67, 2], [65, 1], [64, 2], [67, 1], [65, 1], [64, 1], [62, 1], [67, 1], [65, 1], [62, 1], [65, 2], [60, 1], [60, 1], [59, 1], [60, 1], [57, 3],
];
/** One chord a bar: bass, then the three notes over it. */
export const CHORDS: [number, number[]][] = [
  [38, [57, 62, 65]], [38, [57, 62, 65]], [41, [57, 60, 65]], [43, [59, 62, 67]], [38, [57, 62, 65]], [45, [57, 60, 64]], [43, [59, 62, 67]], [45, [57, 60, 64]],
  [41, [57, 60, 65]], [41, [59, 64, 65]], [36, [55, 60, 64]], [38, [57, 62, 65]], [43, [59, 62, 67]], [41, [57, 60, 65]], [45, [55, 60, 64]], [38, [57, 62, 65]],
];
/** Step (eighths) → the notes that begin there. */
export const steps = (l: Line) => { const m = new Map<number, { n: number; d: number; bar: number; first: boolean }>(); let b = 0; for (const [n, d] of l) { m.set(Math.round(b * 2), { n, d, bar: Math.floor(b / 3 + 1e-6), first: Math.abs(b % 3) < 1e-6 }); b += d; } return m; };
const W = [0, 2, 4, 5, 7, 9, 11];
/** Move by steps of the white-note scale, so a tune can go down a fourth and still belong. */
export const shift = (n: number, by: number) => { const o = Math.floor(n / 12), i = W.indexOf(n % 12), k = i + by; return (o + Math.floor(k / 7)) * 12 + W[((k % 7) + 7) % 7]; };
