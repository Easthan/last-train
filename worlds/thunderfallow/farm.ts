import type { Part, TfKit } from './shared';
import { PLATEAU } from './shared';
export async function buildFarm(_k: TfKit): Promise<Part> { return { rods: [{ id: 'station', name: 'the station', at: [-15, 1.2, 60], raised: true, note: 55 }, { id: 'granary', name: 'the Granary', at: [-205, PLATEAU, 40], great: true, raised: true, note: 62 }] }; }
