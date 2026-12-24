/** The bells, the air they open, and the handbell. */
import { Group, LatheGeometry, Mesh, Vector2, Vector3 } from 'three';
import { at, damp, merge, midi, paint, smooth, type WorldContext, fbm3 } from '../../src/core';
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { BELLS, STATION_DOME, type BellSite } from './layout';
import { inAir, seaU, type Mats } from './sea';

export interface Bell { site: BellSite; awake: boolean; r: number; /** seconds since it was last struck */ since: number; group: Group; swing: Group }
const BRONZE = (p: Vector3, n: Vector3, c: { set(x: string): unknown; lerp(a: never, t: number): unknown }) => { void p; void n; void c; };
void BRONZE;

/** A bell with its headstock. Mouth centre at the origin, crown up. */
export function bellGeometry(r: number, seed = 1) {
  const pts = [[0.02, 1.62], [0.3, 1.6], [0.44, 1.5], [0.52, 1.36], [0.55, 1.1], [0.6, 0.8], [0.68, 0.5], [0.8, 0.24], [0.94, 0.08], [1, 0], [0.96, -0.02], [0.9, 0.06], [0.76, 0.24], [0.64, 0.5], [0.55, 0.8], [0.49, 1.1], [0.46, 1.34], [0.36, 1.46], [0.02, 1.5]].map(([x, y]) => new Vector2(x * r, y * r));
  const body = paint(new LatheGeometry(pts, 40), (p, _n, c) => { const v = fbm3(p.x * 2.2 / r, p.y * 2.2 / r, p.z * 2.2 / r, 4, seed); c.set('#8a5a2a').lerp(new (c.constructor as never as { new(s: string): never })('#3f8f7c'), smooth(-0.15, 0.35, v) * 0.75); });
  const parts = [body]; for (const [y, k, t] of [[0.12, 0.93, 0.02], [0.3, 0.78, 0.014], [1.24, 0.545, 0.016], [1.32, 0.535, 0.012]]) parts.push(paint(at(new TorusGeometry(k * r, t * r, 6, 40), 0, y * r, 0, 0, 1, Math.PI / 2), '#c08a3e'));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; parts.push(paint(at(new SphereGeometry(0.035 * r, 6, 5), Math.sin(a) * 0.63 * r, 0.72 * r, Math.cos(a) * 0.63 * r), '#d9a552')); }
  return merge(parts);
}
export function buildBells(ctx: WorldContext, M: Mats) {
  const list: Bell[] = [], D = seaU.vtDome.value, L = seaU.vtLamp.value; const awakeN = () => list.filter((b) => b.awake && b.site.id !== 'vesper').length;
  D.forEach((d) => d.set(0, -9999, 0, 0)); L.forEach((d) => d.set(0, -9999, 0, 0));
  D[1].set(...STATION_DOME.at, STATION_DOME.r); L[1].set(STATION_DOME.at[0] + 8, 14, STATION_DOME.at[2], 0.75);
  const slot = (id: string) => (id === 'vesper' ? 0 : 2 + BELLS.findIndex((b) => b.id === id));
  const zones = BELLS.map((b) => ctx.env.zone(new Vector3(...b.dome.at), 0.1, 3, b.id === 'vesper' ? BREATH_ENV : AIR_ENV)); ctx.env.zone(STATION_DOME.at, STATION_DOME.r, 3, AIR_ENV); const handZone = ctx.env.zone(new Vector3(0, -9999, 0), 0.1, 0.1, AIR_ENV);
  for (const site of BELLS) {
    const g = new Group(); g.position.set(...site.at); const swing = new Group(); g.add(swing); let awake = !!ctx.save.get('bell:' + site.id, false); if (site.id === 'vesper') awake = false;
    if (site.id !== 'vesper') {
      const r = site.size, m = new Mesh(bellGeometry(r, site.midi), M.bronze); m.castShadow = true; const pivot = r * 1.62; m.position.y = -pivot; swing.position.y = pivot; const stock = new Mesh(merge([paint(at(new BoxGeometry(r * 2.1, r * 0.34, r * 0.42), 0, r * 0.14, 0), '#6b3f2a'), paint(at(new CylinderGeometry(r * 0.1, r * 0.1, r * 2.7, 8), 0, r * 0.1, 0, 0, 1, 0, Math.PI / 2), '#3b3a3c'), paint(at(new CylinderGeometry(r * 0.05, r * 0.06, r * 1.35, 6), 0, -r * 0.75, 0), '#2e2d30'), paint(at(new SphereGeometry(r * 0.17, 10, 8), 0, -r * 1.45, 0), '#4a4346')]), M.bronze); swing.add(m, stock); ctx.solid(g, { tag: 'metal' });
    }
    ctx.add(g); list.push({ site, awake, r: awake ? site.dome.r : 0, since: 99, group: g, swing });
  }
  const hand = { left: 0, r: 0, at: new Vector3(), have: !!ctx.save.get('hand', false) };
  const on: { rung: ((b: Bell) => void)[]; stilled: ((b: Bell) => void)[]; hand: (() => void)[] } = { rung: [], stilled: [], hand: [] };
  const toll = (f: number, g = 0.3, dur = 7, at?: Vector3) => { const to = at ? ctx.audio.spot(at, { ref: 26, max: 520, gain: 1, reverb: 0.5 }) : undefined; for (const [k, v, d] of [[0.5, 0.5, 1.2], [1, 0.7, 1], [1.183, 0.4, 0.8], [1.506, 0.25, 0.6], [2, 0.5, 0.55], [2.514, 0.16, 0.35], [3.01, 0.12, 0.25]]) ctx.audio.note(f * k, { type: 'sine', gain: g * v, attack: 0.004, dur: dur * d * 0.2, release: dur * d * 0.8, reverb: 0.35, to: to ?? ctx.audio.sfx }); ctx.audio.hit({ cutoff: f * 6, q: 1.5, dur: 0.06, gain: g * 0.5, to: to ?? ctx.audio.sfx }); };
  const get = (id: string) => list.find((b) => b.site.id === id)!;
  const ring = (b: Bell, quiet = false) => { b.since = 0; b.awake = true; if (b.site.id !== 'vesper') ctx.save.set('bell:' + b.site.id, true); if (!quiet) { toll(midi(b.site.midi), 0.34, b.site.id === 'vesper' ? 14 : 8); ctx.audio.hit({ filter: 'lowpass', cutoff: 300, dur: 2.6, gain: 0.35, attack: 0.3 }); } on.rung.forEach((f) => f(b)); };
  const still = (b: Bell) => { b.awake = false; b.since = 99; if (b.site.id !== 'vesper') ctx.save.set('bell:' + b.site.id, false); ctx.audio.hit({ filter: 'lowpass', cutoff: 420, dur: 3, gain: 0.3, attack: 0.8 }); on.stilled.forEach((f) => f(b)); };
  for (const b of list) if (b.site.id !== 'vesper') ctx.interact({ at: [b.site.at[0], b.site.at[1] + 0.5, b.site.at[2]], radius: b.site.size + 3.2, label: () => (b.awake ? `Still ${b.site.name}` : `Ring ${b.site.name}`), use: () => (b.awake ? still(b) : ring(b)) });
  const P = ctx.player, f = new Vector3(), spot = new Vector3(), aim = () => { P.forward(f); return spot.copy(P.position).setY(P.position.y + 1.62).addScaledVector(f, 0.35).add(new Vector3(-f.z, 0, f.x).multiplyScalar(0.55)); };
  ctx.interact({ at: new Vector3(), label: 'Ring the handbell', radius: 3, use() { hand.left = 13; toll(midi(86), 0.16, 3); ctx.audio.hit({ filter: 'lowpass', cutoff: 500, dur: 0.8, gain: 0.25 }); on.hand.forEach((x) => x()); }, enabled: () => hand.have && hand.left < 9 && !P.aboard && !inAirNoHand() }).at = aim;
  const inAirNoHand = () => { const w = D[7].w; D[7].w = 0; const r = inAir(P.position); D[7].w = w; return r; };
  return {
    list, get, ring, still, hand, on, toll, awakeN,
    update(dt: number) {
      list.forEach((b, i) => {
        b.since += dt; const R = b.site.dome.r, want = b.awake ? R : 0, big = b.site.id === 'vesper';
        // Air bursts out, then settles; water comes back slowly and then all at once.
        if (b.awake) b.r = big ? Math.min(want, b.r + (8 + b.r * 0.32) * dt) : damp(b.r, want, 0.75, dt); else b.r = Math.max(0, b.r - (big ? 20 + (R - b.r) * 0.3 : 4 + (R - b.r) * 0.6) * dt);
        const s = slot(b.site.id); D[s].set(...b.site.dome.at, b.r < 0.3 ? 0 : b.r); const lk = b.r / R; if (big) L[s].set(205, 60, -90, lk * 0.35); else L[s].set(b.site.at[0], b.site.at[1] + 1.5, b.site.at[2], lk * (1.1 + 0.5 * Math.exp(-b.since)));
        zones[i].radius = Math.max(0.1, b.r + 0.5); zones[i].strength = b.r > 1 ? 1 : 0; b.swing.rotation.z = Math.sin(b.since * 3.4) * 0.75 * Math.exp(-b.since * 0.22) * (b.since < 30 ? 1 : 0) + (b.awake ? Math.sin(ctx.time * 1.4 + i) * 0.04 : 0);
      });
      if (hand.left > 0) { hand.left -= dt; if (P.aboard) hand.left = 0; } hand.r = damp(hand.r, hand.left > 0 ? 7.5 : 0, hand.left > 0 ? 5 : 4, dt); if (hand.r > 0.3) { hand.at.copy(P.position).y += 1.4; D[7].set(hand.at.x, hand.at.y, hand.at.z, hand.r); L[7].set(hand.at.x + 0.3, hand.at.y + 0.6, hand.at.z, 0.7 * hand.r / 7.5); handZone.at.copy(hand.at); handZone.radius = hand.r + 2; handZone.feather = 1; } else { D[7].set(0, -9999, 0, 0); L[7].w = 0; handZone.radius = 0.1; handZone.at.y = -9999; }
    },
  };
}
export type Bells = ReturnType<typeof buildBells>;
/** Inside a dome: air, lamp-warm, clear, and every colour back. */
export const AIR_ENV = { skyLight: '#d9e2dc', groundLight: '#8a6a4c', ambient: 1.35, fog: 0.0008, saturation: 1.06, rim: 0.25, tint: '#fff6ea', contrast: 1.05, exposure: 1.04 };
/** The Long Breath: evening light falls all the way to the floor of the trench. */
export const BREATH_ENV = { skyLight: '#ffe7c0', groundLight: '#8a7156', ambient: 1.5, fog: 0.0009, saturation: 1.12, sunIntensity: 3.6, sunColor: '#ffd08a', sunElevation: 52, tint: '#fff3e0', zenith: '#8fd6c4', horizon: '#3f9aa0', ground: '#16424f', exposure: 1.08 };
