/** Greatly Missed: a house where lost things have grown as large as they are missed. See CONCEPT.md. */
import { Group, Vector3 } from 'three';
import { buildTrack, defineWorld, Rail, type TourStop } from '../../src/core';
import { ARRIVAL, DEPARTURE, F, HALL, KITCHEN, PARLOUR } from './layout';
import { houseMaterial, type House, type Part } from './kit';
import { buildShell } from './shell';
import { buildLight } from './light';
import { build as giant } from './giant';
import { build as cat } from './cat';
import { build as smalls } from './smalls';
import { build as kitchen } from './kitchen';
import { build as hall } from './hall';
import { build as garden } from './garden';
import { build as under } from './under';
import { build as dollhouse } from './dollhouse';
import { build as parlour } from './parlour';

export type Place = 'garden' | 'hall' | 'parlour' | 'kitchen' | 'under' | 'chimney';
export function placeOf(p: Vector3): Place {
  if (p.y < -3) return 'under';
  if (p.z < PARLOUR.z0 - 14 || p.z > HALL.z1 + 6 || p.y > HALL.y1 + 5) return p.y < 335 && p.z < -300 ? 'chimney' : 'garden';
  return p.x < HALL.x1 + 6 ? 'hall' : p.x > KITCHEN.x0 - 6 ? 'kitchen' : 'parlour';
}
/** Which parts are drawn from where. */
const SEES: Record<Place, string[]> = {
  garden: ['garden', 'hall', 'smalls'], hall: ['hall', 'parlour', 'giant', 'cat', 'smalls', 'garden'], parlour: ['parlour', 'giant', 'cat', 'dollhouse', 'hall', 'kitchen', 'smalls'],
  kitchen: ['kitchen', 'parlour', 'giant', 'smalls'], under: ['under', 'smalls'], chimney: ['parlour', 'garden'],
};

export default defineWorld({
  async create(ctx) {
    const inn = new Rail(ARRIVAL), out = new Rail(DEPARTURE);
    const H: House = { ctx, mat: houseMaterial(), matBoth: houseMaterial({ side: 2 }), low: ctx.quality === 'low', awake: () => ctx.save.get('found:ticket', false), found: (id) => ctx.save.get(`found:${id}`, false) };
    ctx.track(H.mat); ctx.track(H.matBoth);
    const roots: Record<string, Group> = {}, live: { name: string; part: Part }[] = [];
    const place = (name: string, g: Group) => { (roots[name] ??= ctx.add(new Group())).add(g); };
    const shell = await buildShell(H); place('parlour', shell.parlour); place('kitchen', shell.kitchen); place('hall', shell.hall);
    for (const [name, make] of Object.entries({ parlour, giant, cat, dollhouse, kitchen, hall, garden, under, smalls })) { const part = await make(H); place(name, part.group); live.push({ name, part }); await ctx.breathe(); }
    ctx.add(buildTrack(inn, { rail: '#c79a4b', sleeper: '#6b4a30', bed: null }), buildTrack(out, { rail: '#c79a4b', sleeper: '#6b4a30', bed: null }));
    buildLight(H);
    let now: Place | null = null;
    const show = (p: Vector3) => { const w = placeOf(p); if (w === now) return; now = w; for (const k of Object.keys(roots)) roots[k].visible = SEES[w].includes(k); };
    show(new Vector3(0, 0, 0)); ctx.player.killY = -90;
    const tour: TourStop[] = [
      { name: 'platform', at: [-5, 1.3, 40], look: [-150, 80, -70] }, { name: 'rug', at: [-70, F, 60], look: [-150, 80, -70] }, { name: 'hearth', at: [-60, F, -220], look: [0, 30, -330] },
      { name: 'kitchen', at: [420, F, 215], look: [560, 70, 200], via: 'jump' }, { name: 'hall', at: [-400, F, 0], look: [-410, 90, 300], via: 'jump' }, { name: 'dolls', at: [150, F, -80], look: [190, 20, -165], via: 'jump' },
    ];
    return { track: { arrival: ARRIVAL, departure: DEPARTURE, platform: 'left' }, tour, update(dt, t) { const p = ctx.focus; show(p); for (const { name, part } of live) if (roots[name].visible) part.update?.(dt, t, p); } };
  },
});
