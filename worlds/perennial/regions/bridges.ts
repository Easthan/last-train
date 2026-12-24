/** Every vine between wrecks. */
import type { Garden, Region } from '../lib/garden';
import { ENDS as E } from '../lib/layout';
export async function buildBridges(g: Garden): Promise<Region> {
  const { ctx } = g, b = async (id: string, kind: 'day' | 'night', a: [number, number, number], z: [number, number, number], bow: [number, number, number], width = 3.6) => { const m = (t: number, k: number): [number, number, number] => [a[0] + (z[0] - a[0]) * t + bow[0] * k, a[1] + (z[1] - a[1]) * t + bow[1] * k, a[2] + (z[2] - a[2]) * t + bow[2] * k]; g.bridge({ id, kind, points: [a, m(0.25, 0.75), m(0.5, 1), m(0.75, 0.75), z], width }); await ctx.breathe(); };
  await b('quay-barrow', 'day', E.quayNorth, E.barrowStern, [6, 5, -4]); await b('quay-drum', 'day', E.quaySouth, E.drumEast, [4, 6, 14]); await b('barrow-ship', 'day', E.barrowMid, E.shipEast, [8, 4, 0]);
  await b('barrow-furnace', 'day', E.barrowBow, E.furnaceEast, [0, 6, -16]); await b('furnace-ship', 'day', E.furnaceSouth, E.shipNorth, [-10, 5, 0]);
  await b('ship-orchard', 'night', E.shipStern, E.orchardNorth, [-12, -2, 10]); await b('orchard-drum', 'night', E.orchardEast, E.drumWest, [6, -5, 12]);
  return {};
}
