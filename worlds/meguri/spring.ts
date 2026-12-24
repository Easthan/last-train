/** Spring: dawn, water on the steps, a village, and the Grandmother Cherry. */
import { SITES, xz } from './layout';
import { Bag, clearWoods } from './spring-kit';
import { buildPaddies } from './spring-paddies';
import { buildTree } from './spring-tree';
import { buildVillage, clearOfVillage } from './spring-village';
import type { Face } from './years';

export const spring: Face = {
  async build(s) {
    const bag = new Bag(s), C = SITES.cherry, [cx, cz] = xz(C.deg, C.r), a = (C.deg * Math.PI) / 180, down = s.age === 1 && !s.deed('bough'), reach = s.age === 0 ? 23 : s.age === 1 ? 22 : 13;
    const [vx, vz] = xz(SITES.village.deg, SITES.village.r), inTree = (x: number, z: number) => { const dx = x - cx, dz = z - cz; if (s.age === 0) { const lx = Math.sin(a) * dx - Math.cos(a) * dz, lz = Math.cos(a) * dx + Math.sin(a) * dz; if (lx > 0 && lx < 33 && lz > -4 && lz < 13) return true; } if (down) { const lx = Math.sin(a) * dx - Math.cos(a) * dz, lz = Math.cos(a) * dx + Math.sin(a) * dz, t = Math.min(1.12, Math.max(0, ((lx + 5.5) * -38.5 + (lz - 5.5) * 23) / (38.5 ** 2 + 23 ** 2))); if (Math.hypot(lx + 5.5 + 38.5 * t, lz - 5.5 - 23 * t) < 7.5) return true; } return false; }, keep = (x: number, z: number) => clearOfVillage(x, z) && Math.hypot(x - cx, z - cz) >= reach && !inTree(x, z);
    // Trees give way to the house rows, the stairs, the trunk that fell and the ground the great tree shades out.
    const shade = s.age < 0 ? 9 : s.age === 0 ? 13 : down ? 11 : 17; clearWoods(s, (x, z) => { if (!clearOfVillage(x, z) || Math.hypot(x - vx, z - vz) < 15) return true; const d = Math.hypot(x - cx, z - cz); return d < shade || (d < 52 && s.age >= 0 && inTree(x, z)); });
    await buildTree(s, bag); await s.breathe(); await buildVillage(s, bag); await s.breathe(); await buildPaddies(s, bag, keep); await bag.done();
  },
};
