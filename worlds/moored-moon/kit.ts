/** What every region builder gets. Materials here are shared by the whole world and already take light from the fire. */
import { DoubleSide } from 'three';
import { matte, painted, shiny, type TourStop, type WorldContext } from '../../src/core';
import type { Tide } from './tide';
/** What a region builder hands back. tour: stops in walking order. */
export interface Part { tour?: TourStop[] }
export interface Kit { ctx: WorldContext; tide: Tide; mat: ReturnType<typeof materials>; /** Called every frame. */ tick(fn: (dt: number, t: number) => void): void; /** 0 day … 1 full eclipse or slack night. */ dark(): number }
export function materials(ctx: WorldContext, tide: Tide) {
  const S = ctx.stream, k = <T,>(m: T) => S.share(m);
  return {
    /** Vertex colours, smooth: for merge([paint(...)]) work. */ paint: k(tide.lit(painted())),
    /** Vertex colours, faceted: rock, basalt, cut stone. */ rock: k(tide.lit(painted({ flatShading: true }))),
    /** Vertex colours, both faces: cloth, leaves, shells you walk into. */ both: k(tide.lit(painted({ side: DoubleSide }))),
    /** Vertex colours with sky reflections: verdigris copper, moon iron, wet glass rock. Near things only. */ metal: k(tide.lit(shiny('#ffffff', { vertexColors: true, metalness: 0.55, roughness: 0.42 }))),
    /** Black glass. */ glass: k(tide.lit(shiny('#1a1420', { metalness: 0.2, roughness: 0.12 }))),
    plain: (c: string) => k(tide.lit(matte(c))),
  };
}
/** The five or six colours of this world. Fire is the only saturated one. */
export const PAL = { ash: '#cfc3b8', bone: '#e6dccd', dune: '#bfb0a8', plum: '#4b3a52', rock: '#3a2f3d', basalt: '#2a232e', glassRock: '#241d2b', verdigris: '#6fb3a0', verdigrisDark: '#3f7468', copper: '#a8643c', iron: '#39363f', ironLight: '#5c5762', rope: '#a58f6c', clay: '#b9694a', lamp: '#ffc27a' };
