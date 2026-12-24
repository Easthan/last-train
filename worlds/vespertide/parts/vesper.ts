/** Vesper, never rung; her chains; the scaffold inside her; and the Organ, the wall she was meant to answer. */
import { Group, Matrix4, Vector3 } from 'three';
import { damp, midi, type V3 } from '../../../src/core';
import type { Kit, Part } from '../kit';
import { VESPER } from '../layout';
import { bellMaterial, buildBell, lipLight, shellSolid } from './vesper-bell';
import { buildInside, clapper, insideMaterial, insideSolid, LOW, PIVOT, TOP } from './vesper-inside';
import { bridgeSolid, buildAnchors, buildBridge, buildCapstan, buildChains, CAPSTAN } from './vesper-chain';
import { buildGallery, buildOrgan, GAL, gallerySolid } from './vesper-organ';
import { Bag, polar, V } from './vesper-lib';

const HANG = 71;
export async function buildVesper(k: Kit): Promise<Part> {
  const { ctx, bells } = k, vesper = bells.get('vesper'), at = (x: number, y: number, z: number): V3 => [VESPER.x + x, VESPER.mouth + y, VESPER.z + z], place = new Matrix4().makeTranslation(VESPER.x, VESPER.mouth, VESPER.z);
  const bronze = bellMaterial(k), inner = insideMaterial(k);
  // ---- the bell, on a joint at her headstock so that she can rock
  const joints: Group[] = [], joint = (g: Group) => { g.position.set(VESPER.x, VESPER.mouth + HANG, VESPER.z); const o = new Group(); o.position.y = -HANG; g.add(o); joints.push(g); return o; };
  const body = new Group(), hold = joint(body); hold.add(await buildBell(k, bronze), lipLight(k)); await ctx.breathe(); const tongue = clapper(inner, ctx.quality === 'high'); tongue.position.y = PIVOT; hold.add(tongue); ctx.add(body);
  ctx.physics.addGeometry(shellSolid().geometry(), place, { tag: 'metal' }); await ctx.breathe(); ctx.physics.addGeometry(insideSolid().geometry(), place, { tag: 'wood' }); ctx.physics.addGeometry(bridgeSolid().geometry(), undefined, { tag: 'wood' }); ctx.physics.addGeometry(gallerySolid().geometry(), undefined, { tag: 'stone' }); await ctx.breathe();
  // ---- the rope that holds the tongue aside; slack once the wedge is out
  const REST_ANGLE = 0.2, tie = new Bag(), slack = new Bag(), y0 = TOP + 1.95; { const zr = Math.tan(REST_ANGLE) * (PIVOT - y0); tie.bar([0, y0, zr + 0.5], [0, y0 + 0.08, 8.5], 0.12, 0.12, 6, '#cdb184'); for (let i = 0; i < 4; i++) tie.bar([-0.75, y0 - 0.1 + i * 0.09, zr], [0.75, y0 - 0.1 + i * 0.09, zr + 0.06], 0.09, 0.09, 5, '#cdb184'); tie.beam([0, TOP + 2.35, 8.6], [0, TOP + 0.95, 8.6], 0.34, 0.16, '#c8452c', [1, 0, 0]); const L: Vector3[] = []; for (let i = 0; i <= 12; i++) L.push(V(Math.sin(i * 0.9) * 0.3, TOP + 1.7 - Math.min(1.65, i * 0.4), 8.2 - i * 0.3)); slack.tube(L, 0.11, 6, '#cdb184'); slack.beam([0.9, TOP + 0.1, 6.6], [1.7, TOP + 0.1, 5.7], 0.34, 0.16, '#c8452c'); } const taut = tie.mesh(inner, 'tie'), loose = slack.mesh(inner, 'slack'); hold.add(taut, loose);
  // ---- chains, yokes, capstan, organ
  ctx.add(...buildChains(k, bronze)); await ctx.breathe(); ctx.add(...buildAnchors(k)); await ctx.breathe(); ctx.add(buildCapstan(k, bronze)); await ctx.breathe(); ctx.add(...(await buildOrgan(k)));
  // Built with the world and shown when someone is near, so nothing pops while the train passes under the mouth.
  const near = (g: Group, at: V3, r: number) => { g.visible = false; ctx.add(g); ctx.stream.region(at, r, (c) => { g.visible = true; c.onFree(() => { g.visible = false; }); }); };
  const scaffold = new Group(); await buildInside(k, inner, joint(scaffold)); near(scaffold, at(0, 26, 0), ctx.quality === 'high' ? 105 : 80); await ctx.breathe();
  const gallery = new Group(); await buildBridge(k, gallery, inner); await buildGallery(k, gallery, k.M.facet); near(gallery, [276, GAL.y, 0], ctx.quality === 'high' ? 190 : 110);

  // ---- ringing
  let wind = -1, rock = 0, rocking = 0, angle = REST_ANGLE, strikes = 0; const spot = new Vector3(...at(0, 14, 0));
  const ask = () => { if (wind >= 0) return; if (vesper.awake) { bells.still(vesper); return; } const n = bells.awakeN(); if (n < 5) { ctx.hud.note(n === 0 ? 'The rope will not move. None of the 5 bells are awake.' : n === 1 ? 'The rope will not move. 1 of the 5 bells is awake.' : `The rope will not move. ${n} of the 5 bells are awake.`); ctx.audio.hit({ filter: 'lowpass', cutoff: 240, dur: 0.35, gain: 0.3 }); return; } wind = 0; ctx.audio.hit({ filter: 'bandpass', cutoff: 900, dur: 0.16, gain: 0.4 }); ctx.audio.hit({ filter: 'lowpass', cutoff: 130, dur: 2.4, gain: 0.45, attack: 0.9 }); };
  const label = () => (vesper.awake ? 'Let the sea come home' : bells.awakeN() < 5 ? 'Try the rope' : 'Let Vesper speak'), enabled = () => wind < 0;
  ctx.interact({ at: at(0, TOP + 0.9, 7.9), radius: 3.4, label, use: ask, enabled }); ctx.interact({ at: [CAPSTAN.x, CAPSTAN.y + 1.6, CAPSTAN.z], radius: 6.5, label, use: ask, enabled });
  bells.on.rung.push((b) => { if (b === vesper) { strikes = 0; rocking = 1; ctx.secret('breath', 'The Long Breath'); } });
  { const p = polar(3.75, 11.4, TOP + 1.3); ctx.interact({ at: at(...p), radius: 3.2, label: 'Read the scratches', use() { ctx.secret('names', 'Everyone who poured the bell, scratched where only the sea would read it'); ctx.hud.note('One stroke for each of them. The last row has one stroke, cut slowly.'); } }); }
  ctx.interact({ at: [GAL.back - 0.4, GAL.y + 1.6, 0], radius: 3, label: 'Follow the pegs', use() { ctx.hud.note('Five colours cross and never repeat. The sixth line is drilled, but nobody pegged it.'); [62, 65, 69, 67, 74].forEach((n, i) => ctx.audio.note(midi(n), { type: 'sine', gain: 0.1, attack: 0.01, dur: 0.4, release: 2, at: ctx.audio.ac.currentTime + i * 0.38, reverb: 0.4 })); } });
  const SWING = 0.41, W = 1.55;
  return {
    update(dt, t) {
      if (vesper.awake) {
        // Struck at since = 0; swings, and strikes again while it still has the reach.
        const s = vesper.since, A = SWING * Math.min(1, 1.12 * Math.exp(-s * 0.021)); angle = (wind >= 0 ? angle : A * Math.cos(s * W)); const half = Math.floor((s * W) / Math.PI); if (half > strikes && half < 7) { strikes = half; bells.toll(midi(38), 0.26 * Math.exp(-half * 0.22), 12, spot); rocking = Math.max(rocking, 0.7 * Math.exp(-half * 0.2)); }
        wind = -1;
      } else if (wind >= 0) {
        // The wedge is out: away from the wall, through, and into the far side of the bronze.
        wind += dt; const T = 3.1, u = Math.min(1, wind / T); angle = u < 0.55 ? REST_ANGLE + (-0.36 - REST_ANGLE) * (0.5 - 0.5 * Math.cos((u / 0.55) * Math.PI)) : -0.36 + (SWING + 0.36) * (1 - Math.cos(((u - 0.55) / 0.45) * Math.PI * 0.5)); if (u >= 1) bells.ring(vesper);
      } else angle = damp(angle, REST_ANGLE + Math.sin(t * 0.5) * 0.004, 0.9, dt);
      tongue.rotation.x = -angle; taut.visible = !vesper.awake && wind < 0 && Math.abs(angle - REST_ANGLE) < 0.03; loose.visible = !taut.visible;
      rocking *= Math.exp(-dt * 0.09); if (!vesper.awake) rocking *= Math.exp(-dt * 0.5); rock = 0.0075 * rocking * Math.sin(vesper.since * W + 0.6) + 0.0009 * Math.sin(t * 0.31); for (const j of joints) j.rotation.x = rock;
    },
    tour: [
      { name: 'inside vesper', at: at(...polar(5.35, 21.9, LOW + 0.02)), look: at(0, 40, 0), via: 'jump' },
      { name: 'ringers gallery', at: [276, GAL.y + 0.02, 14], look: [160, -34, -14], via: 'jump' },
    ],
  };
}
