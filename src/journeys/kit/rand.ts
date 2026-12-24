/** Seeded randomness and value noise. */
export type Rng = (() => number) & { range(a: number, b: number): number; int(a: number, b: number): number; pick<T>(a: readonly T[]): T; sign(): number };

export function rng(seed: number): Rng {
  let a = (seed * 2654435761) >>> 0 || 1;
  const f = (() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  f.range = (x, y) => x + (y - x) * f();
  f.int = (x, y) => Math.floor(x + (y - x + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

const h3 = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Value noise, 0..1. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = q(x - xi), v = q(y - yi), w = q(z - zi);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  return L(
    L(L(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), L(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    L(L(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), L(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}
export const noise2 = (x: number, y: number) => noise3(x, y, 7.31);

/** Fractal noise, roughly -1..1. */
export function fbm(x: number, y: number, z = 0, oct = 5): number {
  let a = 0.5, s = 0, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * (noise3(x * f + i * 17.1, y * f - i * 9.7, z * f + i * 3.3) * 2 - 1); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
/** Sharp mountain ridges, 0..1. */
export function ridge(x: number, y: number, oct = 5): number {
  let a = 0.5, s = 0, f = 1, n = 0, prev = 1;
  for (let i = 0; i < oct; i++) {
    let r = 1 - Math.abs(noise3(x * f + i * 11.3, y * f + i * 5.9, i * 1.7) * 2 - 1);
    r *= r; s += a * r * prev; n += a; prev = r; a *= 0.5; f *= 2.1;
  }
  return s / n;
}
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 to 1 and back to 0: rises over a..b, falls over c..d. */
export const bump = (a: number, b: number, c: number, d: number, x: number) => smooth(a, b, x) * (1 - smooth(c, d, x));
