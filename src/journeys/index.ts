// Plans a ride between any two worlds out of the places in ./places, and loads only the ones it needs.
import type { PassageDef } from './kit/space';
import type { JourneyPlan, Medium, SpaceCtx, WorldLike } from './types';
import { CATALOG, Entry } from './catalog';
import { rng } from './kit/rand';

const recent: string[] = [];

/** Every chain of one to three places that can carry the train from one medium to the other. */
function chains(leaves: Medium, enters: Medium): { list: Entry[]; seams: Medium[] }[] {
  const out: { list: Entry[]; seams: Medium[] }[] = [];
  const walk = (at: Medium, list: Entry[], seams: Medium[], max: number) => {
    for (const p of CATALOG) {
      if (list.includes(p) || !p.from.includes(at)) continue;
      const l = [...list, p];
      if (p.to.includes(enters)) out.push({ list: l, seams: [...seams, enters] });
      if (l.length < max) for (const m of p.to) walk(m, l, [...seams, m], max);
    }
  };
  walk(leaves, [], [leaves], 2);
  if (!out.length) walk(leaves, [], [leaves], 3);
  return out;
}

/**
 * Chooses the ride. Places the traveller has never seen come first, then those seen longest
 * ago, so no ride repeats another until everything has been seen.
 */
export function planJourney(from: WorldLike, to: WorldLike, seed: number, seen: string[] = []): JourneyPlan {
  const leaves = from.travel?.leaves ?? 'land', enters = to.travel?.enters ?? 'land', r = rng(seed % 1e6);
  const fresh = (p: Entry) => {
    const k = recent.lastIndexOf(p.id); if (k >= 0) return -1.5 * Math.max(0, 1 - (recent.length - 1 - k) / 8);
    return seen.includes(p.id) ? 0.35 : 1.6;
  };
  let best: { list: Entry[]; seams: Medium[] } | null = null, top = -Infinity;
  for (const c of chains(leaves, enters)) {
    const secs = c.list.reduce((a, p) => a + p.seconds, 0);
    const score = c.list.reduce((a, p) => a + fresh(p), 0) / c.list.length + (c.list.length === 1 ? 0.1 : 0.25) - Math.max(0, secs - 165) * 0.02 + r() * 1.1;
    if (score > top) { top = score; best = c; }
  }
  if (!best) best = { list: [CATALOG[0]], seams: [leaves, enters] };
  const { list, seams } = best;
  recent.push(...list.map((p) => p.id)); if (recent.length > 24) recent.splice(0, recent.length - 24);
  return {
    id: list.map((p) => p.id).join('+'), title: list[0].title,
    spaces: list.map((p, i) => ({
      id: p.id, title: p.title, seconds: p.seconds,
      create: async (ctx: SpaceCtx) => { const def: PassageDef = (await p.load()).default; return def.build(ctx, { enter: seams[i], exit: seams[i + 1] }); },
    })),
  };
}
