import { Group } from 'three';
import { buildPlatform, type Rail } from '../../src/core';
import { still, type City, type Part } from './balance';
import { arc, box, C, Kit, L } from './shared';
import { inn } from './track';
export async function buildFulcrum(city: City): Promise<Part> {
  const { ctx, mats } = city; buildPlatform(ctx as never, inn as Rail, 'right', { width: 14 });
  const k = new Kit(mats), g = new Group(); ctx.add(g);
  k.put(arc(L.well, L.plazaR, 0, 1.2), C.bone); k.put(box(24, 1.2, 10, 0, -0.6, 41), C.bone); for (const s of [-1, 1]) k.put(box(152, 1, 12, s * 114, -0.5, 0), C.bone);
  k.finish(g, still(city));
  return { tour: [{ name: 'plaza', at: [20, 0.1, 25], look: [0, 60, 0] }, { name: 'a', at: [30, 0.1, 0], look: [240, 0, 0] }, { name: 'b', at: [100, 0.1, 0], look: [240, 0, 0] }, { name: 'c', at: [185, 0.1, 0], look: [240, 0, 0] }, { name: 'd', at: [100, 0.1, 0], look: [-240, 0, 0] }] };
}
