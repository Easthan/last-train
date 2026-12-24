/** Everything in Vespertide that lives and moves. */
import type { Kit, Part } from '../kit';
import { buildCanticle } from './life-canticle';
import { buildCrabs } from './life-crabs';
import { buildRingers } from './life-ringers';
import { buildSwarm } from './life-swarm';
export async function buildLife(k: Kit): Promise<Part> {
  const c = buildCanticle(k); await k.ctx.breathe(); const parts: Part[] = [c]; parts.push(...(await buildSwarm(k))); await k.ctx.breathe(); parts.push(buildCrabs(k)); await k.ctx.breathe(); parts.push(buildRingers(k)); await k.ctx.breathe();
  (k.ctx as unknown as { vtLife: unknown }).vtLife = { canticle: c };
  return { update(dt, t) { for (let i = 0; i < parts.length; i++) parts[i].update!(dt, t); } };
}
