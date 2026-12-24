import { Vector3 } from 'three';
import { buildTrack, defineWorld, type TourStop } from '../../src/core';
import { makeCloudSea, makeDrift, makeGrass, makeGround, makeSky } from './air';
import { arrival, buildField, departure, inn, out, P, SEA } from './layout';
import { makeMats, U } from './look';
import { makeStation } from './station';
import { makeTrestle } from './trestle';
import { makeLamps, makeRings, makeWoods } from './woods';
import { Years } from './years';
import { makeMusic } from './music';
import { spring } from './spring'; import { summer } from './summer'; import { autumn } from './autumn'; import { winter } from './winter';

export default defineWorld({
  async create(ctx) {
    await buildField(() => ctx.breathe()); U.uShift.value = 0;
    const mats = makeMats(ctx); await ctx.breathe();
    const years = new Years(ctx, mats, [spring, summer, autumn, winter]); ctx.track(() => years.dispose());
    makeGround(ctx); const sky = makeSky(ctx), sea = makeCloudSea(ctx), drift = makeDrift(ctx), grass = makeGrass(ctx); await ctx.breathe();
    ctx.add(buildTrack(inn, { sleeper: '#5c4433', bed: '#7d7468' }), buildTrack(out, { sleeper: '#5c4433', bed: '#7d7468' })); await ctx.breathe();
    makeStation(ctx, mats); await makeTrestle(ctx, mats); await makeWoods(ctx, mats); makeRings(ctx, mats); makeLamps(ctx, mats);
    ctx.player.killY = SEA - 8;
    (window as unknown as { __meguri: unknown }).__meguri = { years, sky, U };
    const g = P, face = (phi: number) => () => years.setPhi(phi);
    const tour: TourStop[] = [
      { name: 'platform', at: [-5.6, 1.3, -30], look: [-330, 120, -52] }, { name: 'cherry road', at: g(38, 288, 0.1), look: g(48, 246, 18) }, { name: 'cherry', at: g(45, 262, 0.1), look: g(48, 246, 20) },
      { name: 'listener', at: g(131, 224, 0.1), look: g(135, 180, 26), via: 'jump', before: face(2.3) }, { name: 'pagoda', at: g(225, 262, 0.1), look: g(225, 246, 30), via: 'jump', before: face(3.9) },
      { name: 'lake', at: g(318, 306, 0.1), look: g(312, 262, 2), via: 'jump', before: face(5.5) }, { name: 'summit', at: g(352, 50, 0.1), look: g(100, 30, 2), via: 'jump', before: face(6.1) },
    ];
    return { music: makeMusic(ctx, () => years.lap), track: { arrival, departure, platform: 'right' }, tour, update(dt, t) { const f = ctx.focus as Vector3; U.uT.value = t; years.update(dt, f, t); U.uShift.value = years.shift; sky.update(years.phi, years.shift); sea.update(); drift.update(sky.s); grass.update(f); } };
  },
});
