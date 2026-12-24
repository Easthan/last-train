/** Autumn: the long sunset. A bell, the tower that holds it up, and the leaves that answer. */
import { Mesh } from 'three';
import { fallenBell, pagoda, steps } from './autumn-pagoda';
import { foundry } from './autumn-foundry';
import { wood } from './autumn-wood';
import { join, pool } from './autumn-parts';
import type { Face } from './years';
export const autumn: Face = {
  async build(s) {
    await pagoda(s); await steps(s); await foundry(s); await s.breathe(); await wood(s); if (s.age > 0) { await s.breathe(); await fallenBell(s); } await s.breathe();
    const p = pool(s), m = new Mesh(join(p.flat), s.mats.flat); m.castShadow = m.receiveShadow = true; m.name = 'autumn stones'; s.add(m); if (p.lamp.length) { const l = new Mesh(join(p.lamp), s.mats.lamp); l.name = 'autumn lamps'; s.add(l); }
  },
};
