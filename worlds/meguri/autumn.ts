/** Autumn: the long sunset. A bell, the tower that holds it up, and the leaves that answer. */
import { fallenBell, pagoda } from './autumn-pagoda';
import { foundry } from './autumn-foundry';
import { wood } from './autumn-wood';
import type { Face } from './years';
export const autumn: Face = {
  async build(s) { await pagoda(s); await s.breathe(); await foundry(s); await s.breathe(); await wood(s); if (s.age > 0) { await s.breathe(); await fallenBell(s); } },
};
