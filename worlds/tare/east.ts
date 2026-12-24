import type { City, Part } from './balance';
import { buildPan } from './east-pan';
import { buildStack } from './east-stack';
export async function buildEast(city: City): Promise<Part> {
  const pan = await buildPan(city); await city.ctx.breathe(); const stack = await buildStack(city);
  return { tour: [...(pan.tour ?? []), ...(stack.tour ?? [])], update(dt, t) { pan.update?.(dt, t); stack.update?.(dt, t); } };
}
