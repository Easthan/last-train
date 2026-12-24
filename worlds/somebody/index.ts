/** Somebody, Nearly. See CONCEPT.md for the idea and layout.ts for where things are. */
import { Vector3 } from 'three';
import { buildPlatform, buildTrack, defineWorld, smooth } from '../../src/core';
import { AT, BOUNDS, ground, height, inn, on, out, PAL, track } from './layout';
import { setDetail } from './kit';
import type { Built, Node, Story, World } from './parts';
import * as station from './station'; import * as stacks from './stacks'; import * as attempts from './attempts'; import * as pit from './pit'; import * as orchard from './orchard';
import * as somebody from './somebody'; import * as folk from './folk'; import * as scrap from './scrap'; import * as belongings from './belongings'; import * as carriers from './carriers'; import * as handlers from './handlers'; import { buildMusic } from './music';

const REACH: Record<Node, [number, number]> = { station: [40, 140], stacks: [80, 170], attempts: [120, 220], pit: [130, 230], orchard: [70, 140], body: [70, 190] };
export default defineWorld({
  async create(ctx) {
    setDetail(ctx.quality === 'high'); const watchers: ((s: Story) => void)[] = [];
    const story: Story = {
      eyes: ctx.save.get('eyes', false), voice: ctx.save.get('voice', false), seated: ctx.save.get('seated', false),
      deliver(part) { if (story[part]) return; story[part] = true; ctx.save.set(part, true); watchers.forEach((f) => f(story)); }, watch(f) { watchers.push(f); f(story); },
    };
    const near: World['near'] = { station: 0, stacks: 0, attempts: 0, pit: 0, orchard: 0, body: 0 };
    const w: World = { ctx, story, near, post: { send() {}, sendPlayer() {}, riding: () => false } };

    ctx.env.set({
      zenith: '#5a76b8', horizon: '#ffd2a8', ground: '#c79a92', sunAzimuth: -68, sunElevation: 15, sunColor: '#ffc98c', sunIntensity: 3.3, sunSize: 4.5, sunGlow: 0.5, ambient: 1.0, skyLight: '#b9c6ec', groundLight: '#d9a08e',
      fog: 0.00075, fogFalloff: 0.012, fogBase: 0, clouds: 0.42, cloudColor: '#ffe9d2', cloudShade: '#a79cc4', cloudScale: 0.8, cloudSpeed: 1.4, windX: 3, windZ: 0.8, rim: 0.55, saturation: 1, contrast: 1.12, shadowTint: '#7f7bb0', bloom: 0.5, vignette: 0.3,
    });
    ctx.stream.terrain({ height, color: ground, ...BOUNDS, view: 1000, tile: 150 });
    await ctx.breathe();
    const look = { rail: '#b8a08c', sleeper: '#6d5a63', bed: '#c9a398' }; ctx.add(buildTrack(inn, look), buildTrack(out, look));
    buildPlatform(ctx as never, inn, 'left', { color: PAL.cream, edge: PAL.signal, width: 8 });
    await ctx.breathe();

    const h = await handlers.build(w); w.post = h.post; const built: Built[] = [h];
    for (const m of [station, somebody, stacks, attempts, pit, orchard, belongings, carriers, folk, scrap]) { built.push(await m.build(w)); await ctx.breathe(); }
    const music = buildMusic(w), at = new Vector3(); let t10 = 0;
    const tour = built.flatMap((b) => b.tour ?? []);
    if (tour.length < 5) tour.unshift({ name: 'platform', at: [-6, 1.3, 30], look: [-50, 90, -400] }, ...(['stacks', 'attempts', 'pit', 'orchard', 'body'] as const).map((n) => ({ name: n, at: on(AT[n][0], AT[n][2] + 60, 0.2), look: [AT[n][0], 30, AT[n][2]] as [number, number, number], via: 'jump' as const })));
    return {
      track, tour, music,
      update(dt, t) {
        const p = ctx.focus; if ((t10 -= dt) < 0) { t10 = 0.1; for (const k in near) { const a = AT[k as Node], [r0, r1] = REACH[k as Node]; near[k as Node] = 1 - smooth(r0, r1, Math.hypot(p.x - a[0], p.z - a[2])); } }
        at.copy(p); for (const b of built) b.update?.(dt, t, at);
      },
    };
  },
});
