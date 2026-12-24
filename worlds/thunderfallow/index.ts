import { Vector3 } from 'three';
import { buildPlatform, buildTrack, defineWorld, Rail, type TourStop } from '../../src/core';
import { makeKit, type Part, type TfKit } from './shared';
import { track } from './track';
import { buildGround } from './ground';
import { buildSea } from './sea';
import { buildWeather } from './weather';
import { buildWave } from './wave';
import { buildWood } from './glasswood';
import { buildFarm } from './farm';
import { buildPit } from './pit';
import { buildStorm } from './storm';
import { buildLife } from './life';
import { buildCircuit } from './circuit';
import { buildMusic } from './music';

export default defineWorld({
  async create(ctx) {
    const kit = makeKit(ctx), k: TfKit = kit, inn = new Rail(track.arrival), out = new Rail(track.departure);
    ctx.add(buildTrack(inn, { rail: '#8a6a52', sleeper: '#3d342e', bed: '#39434a' }), buildTrack(out, { rail: '#dcd6ff', glow: 2.2, sleeper: '#3d342e', bed: '#39434a' }));
    const weather = await buildWeather(k), parts: Part[] = [weather]; await ctx.breathe();
    for (const f of [buildGround, buildSea, buildFarm, buildWave, buildWood, buildPit, buildStorm]) { parts.push(await f(k)); await ctx.breathe(); }
    const circuit = await buildCircuit(k, parts, weather); parts.push(circuit); parts.push(await buildLife(k, weather)); const music = buildMusic(k, circuit, weather);
    const tour: TourStop[] = parts.flatMap((p) => p.tour ?? []); void buildPlatform; void Vector3;
    return { track, tour, music, update(dt, t) { kit.tick(dt); for (const p of parts) p.update?.(dt, t); }, onArrive() { circuit.arrived(); }, onDepart() { circuit.leaving(); } };
  },
});
