/** The west of Tare: the Lantern Pan, and the stack beyond it with the Sounding House and the Skyhook. */
import type { City, Part } from './balance';
import { buildPan } from './west-pan';
import { buildStack } from './west-stack';
export async function buildWest(city: City): Promise<Part> {
  const pan = await buildPan(city); await city.ctx.breathe(); const stack = await buildStack(city);
  return { update(dt, t) { pan.update?.(dt, t); stack.update?.(dt, t); }, tour: [...(pan.tour ?? []), ...(stack.tour ?? [])] };
}
