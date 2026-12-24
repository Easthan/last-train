/** Seeded randomness and noise. Use these, never Math.random, for anything placed in a world. */
export type Rng = (() => number) & {
  range(a: number, b: number): number; int(a: number, b: number): number;
  pick<T>(list: readonly T[]): T; sign(): number; gauss(): number;
};
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function rng(seed: number | string): Rng {
  let a = typeof seed === 'string' ? hash(seed) : seed >>> 0;
  const f = (() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  f.range = (x, y) => x + (y - x) * f();
  f.int = (x, y) => Math.floor(f.range(x, y + 1));
  f.pick = (l) => l[Math.floor(f() * l.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => (f() + f() + f() + f() - 2) / 1.0;
  return f;
}
const h2 = (x: number, y: number, s: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const h3 = (x: number, y: number, z: number, s: number) => h2(x + Math.imul(z, 7919), y + Math.imul(z, 104729), s);
const q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Smooth value noise, -1..1. */
export function noise2(x: number, y: number, seed = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), u = q(x - X), v = q(y - Y);
  const a = h2(X, Y, seed), b = h2(X + 1, Y, seed), c = h2(X, Y + 1, seed), d = h2(X + 1, Y + 1, seed);
  return (a + (b - a) * u + (c - a + (a - b - c + d) * u) * v) * 2 - 1;
}
export function noise3(x: number, y: number, z: number, seed = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = q(x - X), v = q(y - Y), w = q(z - Z);
  const l = (i: number) => {
    const a = h3(X, Y, Z + i, seed), b = h3(X + 1, Y, Z + i, seed), c = h3(X, Y + 1, Z + i, seed), d = h3(X + 1, Y + 1, Z + i, seed);
    return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
  };
  const a = l(0);
  return (a + (l(1) - a) * w) * 2 - 1;
}
/** Layered noise, about -1..1. */
export function fbm2(x: number, y: number, octaves = 5, seed = 0, gain = 0.5, lac = 2.03): number {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < octaves; i++) { s += a * noise2(x, y, seed + i); n += a; a *= gain; const t = x * 0.8 - y * 0.6; y = (x * 0.6 + y * 0.8) * lac; x = t * lac; }
  return s / n;
}
export function fbm3(x: number, y: number, z: number, octaves = 4, seed = 0): number {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < octaves; i++) { s += a * noise3(x, y, z, seed + i); n += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; }
  return s / n;
}
/** Sharp mountain ridges, 0..1. */
export function ridge2(x: number, y: number, octaves = 5, seed = 0): number {
  let s = 0, a = 1, n = 0, w = 1;
  for (let i = 0; i < octaves; i++) {
    let r = 1 - Math.abs(noise2(x, y, seed + i)); r *= r * w; w = Math.min(1, r * 1.6);
    s += r * a; n += a; a *= 0.5; const t = x * 0.8 - y * 0.6; y = (x * 0.6 + y * 0.8) * 2.03; x = t * 2.03;
  }
  return s / n;
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent easing towards a target. */
export const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
