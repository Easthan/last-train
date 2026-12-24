/** Whoever has come to stand beside the lamps. Filled by the passengers' side of the game. */
import type { EnvPreset, WorldContext } from '../../src/core';
export interface Lamps {
  /** Light lamp i (0..5, order of LAMPS). A sky given here is poured instead of the lamp's own. Safe to call twice. */
  lightLamp(i: number, sky?: Partial<EnvPreset>): void;
  isLit(i: number): boolean;
  readonly litCount: number;
  /** Called with the lamp's number when it is lit. Returns a remover. */
  onLit(fn: (i: number) => void): () => void;
  /** 'night' until all six are lit, 'breaking' for the 80 seconds of dawn, then 'day'. */
  readonly dawn: 'night' | 'breaking' | 'day';
  /** Seconds into the dawn, or -1. */
  readonly dawnTime: number;
  /** Called when the sun is up and the morning stays (at once if it already has). */
  onDawn(fn: () => void): () => void;
}
export function placePeople(_ctx: WorldContext, _lamps: Lamps): void { /* filled in elsewhere */ }
