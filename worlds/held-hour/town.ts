/** Evenfall, the station town: everyone's last evening, kept. */
import { Mesh, Vector3 } from 'three';
import type { TourStop } from '../../src/core';
import type { HH } from './kit';
import { HELD } from './layout';
import { solidBetween } from './hours';
import { setDetail, setLamps, Stones, townMat, paveMat } from './town-kit';
import { BAR, buildFixed, paving, VIA_Z, viaY } from './town-fixed';
import { between, house, plan, stalls } from './town-houses';
import { buildTower, DECK, TOP_Y } from './town-tower';
import { buildShell, buildWorkshop, SHOP } from './town-workshop';
export interface Part { update?(dt: number, time: number): void; tour?: TourStop[] }
export async function buildTown(w: HH): Promise<Part> {
  const { ctx, H } = w, still = townMat(null), flying = townMat(H); setLamps(H.h); setDetail(ctx.density);
  const pave = new Mesh(paving(), paveMat()); pave.receiveShadow = true; pave.userData.noCollide = true; ctx.add(pave);
  // What always stands, in two pieces: the canyon side and the town side.
  const fixed = new Stones(), groups = plan(ctx.density).near, sets = groups.map(() => new Stones()); buildFixed(w, fixed); await ctx.breathe();
  const tower = buildTower(w, sets[1]); await ctx.breathe(); buildShell(sets[1]); stalls(sets[1]); await ctx.breathe();
  for (let i = 0; i < 3; i++) { for (const h of groups[i]) { house(sets[i], h); await ctx.breathe(); } between(sets[i], groups[i], ctx.density >= 1); }
  // Whoever is standing on a plot when its house closes round them is let out at the front door.
  const plots = sets.flatMap((s) => s.bodies.map((g) => { g.computeBoundingBox(); return g.boundingBox!.clone(); })).filter((b) => b.max.x - b.min.x > 2 && b.max.y - b.min.y > 2 && b.max.z - b.min.z > 2); let shut = true;
  const letOut = () => { const on = H.h >= 8.3 && H.h <= 21.35; if (on && !shut) { const p = ctx.player.position; for (const b of plots) if (p.x > b.min.x - 0.3 && p.x < b.max.x + 0.3 && p.z > b.min.z - 0.3 && p.z < b.max.z + 0.3 && p.y > b.min.y - 1 && p.y < b.max.y) { p.x = b.min.x - 1.1; p.y = b.min.y + 0.1; break; } } shut = on; };
  const solids = sets.flatMap((s) => s.collide(ctx)); fixed.collide(ctx); solidBetween(ctx, H, solids, 8.3, 21.35); await ctx.breathe();
  // Fixed stone near the campanile is drawn with the rest of the town's.
  for (const s of sets) { fixed.fixed.push(...s.fixed); s.fixed.length = 0; } const side = fixed.fixed; const c = new Vector3(), east: typeof side = [], west: typeof side = []; for (const g of side) { g.computeBoundingBox(); (g.boundingBox!.getCenter(c).x > 6 ? east : west).push(g); } fixed.fixed.length = 0;
  for (const l of [west, east]) { fixed.fixed.push(...l); ctx.add(fixed.fixedMesh(still)); await ctx.breathe(); }
  for (const s of sets) { ctx.add(s.mesh(H, flying)); await ctx.breathe(); }
  const first = w.bars.add(BAR, { r: 4.3 }), shop = buildWorkshop(w), high = w.bars.list.find((b) => Math.abs(b.group.position.x - DECK.x) < 0.1 && b.group.position.y > 50)!;
  return {
    update() { setLamps(H.h); letOut(); shop.update(); const p = ctx.focus; first.group.visible = p.distanceToSquared(first.group.position) < 170 * 170; high.group.visible = p.distanceToSquared(high.group.position) < 60 * 60; },
    tour: [
      { name: 'evenfall', at: [-13, 1.35, -14], look: [30, 16, 10], via: 'jump', before: () => H.set(HELD) },
      { name: 'workshop', at: [SHOP.x - 4.2, SHOP.y + 0.3, SHOP.z], look: [SHOP.x + 1, SHOP.y + 1.5, SHOP.z], path: [[-17, 1.35, VIA_Z], [-5, viaY(0), VIA_Z], [30, viaY(30), VIA_Z], [38, 9.3, VIA_Z]] },
      { name: 'the square', at: [38, 9.3, 14], look: [47, 34, 21], path: [[38.5, 9.3, VIA_Z], [38.5, 9.3, -4]] },
      ...tower.tour,
    ],
  };
}
void TOP_Y;
