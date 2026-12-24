/** The moon: an iron casting 124 m across. */
import { IcosahedronGeometry, Mesh } from 'three';
import { displace, paint } from '../../src/core';
import type { Kit, Part } from './kit';
import { MOON_R } from './layout';
export async function buildMoon(k: Kit): Promise<Part> {
  const m = new Mesh(paint(displace(new IcosahedronGeometry(MOON_R, 24), 2.5, 0.05, 4), '#5b5560'), k.mat.rock); m.name = 'moon'; m.frustumCulled = false; k.ctx.add(m);
  k.tick(() => m.position.copy(k.tide.moon)); return {};
}
