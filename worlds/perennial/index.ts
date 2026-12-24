/** The Perennial: old ships, planted. See CONCEPT.md. Regions live in regions/, the shared kit in lib/. */
import { Mesh, Vector3 } from 'three';
import { buildTrack, defineWorld, Rail, type TourStop } from '../../src/core';
import { Garden, type Region } from './lib/garden';
import { ARRIVAL, DEPARTURE, ENDS } from './lib/layout';
import { buildLine } from './regions/line';
import { buildQuay } from './regions/quay';
import { buildBridges } from './regions/bridges';
import { buildBarrow } from './regions/barrow';
import { buildShip } from './regions/ship';
import { buildFurnace } from './regions/furnace';
import { buildOrchard } from './regions/orchard';
import { buildDrum } from './regions/drum';
import { buildLife } from './regions/life';
import { makeScore } from './lib/score';

export default defineWorld({
  async create(ctx) {
    const inn = new Rail(ARRIVAL), out = new Rail(DEPARTURE), g = new Garden(ctx); await ctx.breathe();
    ctx.env.set(DAY); ctx.env.shadowRange = g.high ? 62 : 44; ctx.env.sun.shadow.normalBias = 0.12; ctx.env.sun.shadow.bias = -0.0008;
    const regions: Region[] = []; for (const b of [buildLine, buildQuay, buildBridges, buildBarrow, buildFurnace, buildShip, buildOrchard, buildDrum, buildLife]) { regions.push(await b(g, inn, out)); await ctx.breathe(); }
    g.onLight.push((d) => ctx.env.to(d ? DAY : NIGHT, 2.2));
    // Q, Y on a pad, or the round button: send the light away and call it back.
    const flip = () => { if (!g.held) return; g.setDay(!g.day); ctx.audio.fm(g.day ? 660 : 330, { dur: 2.4, gain: 0.1, ratio: 2.01, index: 1.4, reverb: 0.9, to: ctx.audio.sfx }); ctx.audio.fm(g.day ? 990 : 247, { at: ctx.audio.now + 0.18, dur: 3, gain: 0.08, ratio: 2.01, index: 1.2, reverb: 0.9, to: ctx.audio.sfx }); };
    const btn = document.createElement('button'); btn.className = 'round'; btn.setAttribute('aria-label', 'Send the daylight away or call it back'); btn.style.cssText = 'position:absolute;right:calc(22px + env(safe-area-inset-right));bottom:calc(118px + env(safe-area-inset-bottom));width:58px;height:58px;display:none;pointer-events:auto'; btn.onclick = flip; ctx.hud.root.appendChild(btn); ctx.track(() => btn.remove()); let icon = -1;
    let hinted = ctx.save.get('hinted', false), heldFor = 0;
    let aboard = false; const tour: TourStop[] = regions.flatMap((r) => r.tour ?? []);
    return { garden: g, track: { arrival: ARRIVAL, departure: DEPARTURE, platform: 'left' }, tour, music: makeScore(g),
      update(dt, t) {
        aboard = ctx.player.aboard; const outside = !aboard && ctx.game.travel.space === (ctx as unknown); if (outside && !ctx.game.inTrain && ctx.game.input.pressed.alt) flip(); if ((aboard || !g.held) && !g.day) g.setDay(true);
        const show = outside && g.held ? (g.day ? 1 : 2) : 0; if (show !== icon) { icon = show; btn.style.display = show ? '' : 'none'; btn.innerHTML = show === 1 ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M5.6 18.4l1.5-1.5M16.9 7.1l1.5-1.5"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.500 9.500z"/></svg>'; }
        if (g.held && !hinted && outside && (heldFor += dt) > 14) { hinted = true; ctx.save.set('hinted', true); const d = ctx.game.input.device; ctx.hud.note(d === 'touch' ? 'Tap the sun to send the light away. Some things open only in the dark.' : `Press ${d === 'pad' ? 'Y' : 'Q'} to send the light away. Some things open only in the dark.`, 9); }
        if (outside) ctx.player.killY = Math.max(-260, ctx.player.safe.y - 55); g.update(dt, ctx.focus, aboard); for (const r of regions) r.update?.(dt, t); },
      onArrive() { regions.forEach((r) => r.onArrive?.()); }, onDepart() { regions.forEach((r) => r.onDepart?.()); } };
  },
});
/** The planet hides the sun. What light there is comes from the Mirror, high in the east. */
const DAY = { zenith: '#0a1a26', horizon: '#4d5560', ground: '#5d6a6c', sunAzimuth: 78, sunElevation: 56, sunColor: '#ffe2b0', sunIntensity: 4.3, sunSize: 0, sunGlow: 0.05, ambient: 1.45, skyLight: '#7fa0b8', groundLight: '#a08074', fog: 0.00085, fogFalloff: 0.0012, fogBase: -40, fogMax: 0.82, clouds: 0, stars: 1.1, windX: 0, windZ: 0, rim: 0.8, exposure: 1.12, contrast: 1.05, saturation: 0.98, tint: '#fff8ec', shadowTint: '#6d8f9a', bloom: 0.55, vignette: 0.32 };
const NIGHT = { zenith: '#07121f', horizon: '#263a4c', ground: '#35505a', sunColor: '#9fc6e8', sunIntensity: 3.2, ambient: 0.95, skyLight: '#6b95b8', groundLight: '#5a5a78', fog: 0.0011, rim: 0.95, stars: 1.8, exposure: 1.2, tint: '#eaf6ff', shadowTint: '#5f7fa8', bloom: 0.85 };
void Mesh; void Vector3; void buildTrack; void ENDS;
