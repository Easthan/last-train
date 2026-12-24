/** Tare: a city hung on scales. See CONCEPT.md. */
import { Group } from 'three';
import { buildTrack, defineWorld, matte, type TourStop } from '../../src/core';
import { Balance, type City, type Part } from './balance';
import { buildEast } from './east';
import { buildFar } from './far';
import { buildFolk } from './folk';
import { buildFulcrum } from './fulcrum';
import { makeMusic } from './music';
import { L, makeMats } from './shared';
import { Sky } from './sky';
import { inn, out, track } from './track';
import { buildWest } from './west';

export default defineWorld({
  async create(ctx) {
    const mats = makeMats(ctx), balance = new Balance(ctx, mats), sky = new Sky(ctx);
    const west = new Group(), east = new Group(); west.position.x = -L.panX; east.position.x = L.panX; west.name = 'west pan'; east.name = 'east pan'; ctx.add(west, east);
    const city: City = { ctx, mats, balance, west, east };
    const rail = { rail: '#a7793a', sleeper: '#4b3530', bed: '#8d8a78' } as never;
    ctx.add(buildTrack(inn, rail), buildTrack(out, rail)); void matte; await ctx.breathe();
    const parts: Part[] = [];
    for (const make of [buildFulcrum, buildWest, buildEast, buildFar, buildFolk]) { parts.push(await make(city)); await ctx.breathe(); }
    const tour: TourStop[] = parts.flatMap((p) => p.tour ?? []);
    // Down comes round to up: whoever falls out of the bottom of the city falls in at the top.
    ctx.player.killY = -400;
    const place = () => { west.position.y = balance.panY(-1); east.position.y = balance.panY(1); };
    return {
      track, tour, music: makeMusic(city),
      update(dt, time) {
        sky.update(); balance.update(dt, time); place(); const p = ctx.player;
        if (balance.live && !p.aboard) { p.killY = -400; if (p.position.y < -240) { p.position.set(Math.max(-24, Math.min(24, p.position.x * 0.1)), 316, 30); p.velocity.x *= 0.1; p.velocity.z *= 0.1; ctx.save.set('round', true); balance.sway(0.03); } }
        for (const q of parts) q.update?.(dt, time);
      },
      onArrive() { balance.live = true; balance.sway(0.035); },
      onDepart() { balance.live = false; if (balance.held) balance.take(); balance.sway(-0.09); },
    };
  },
});
