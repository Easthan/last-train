/** Carrying noon: lenses, the pools of sea they wake, the ships that float in them, and the star at the end of it. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, LatheGeometry, Material, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, TorusGeometry, UniformsLib, UniformsUtils, Vector2, Vector3 } from 'three';
import { at, clamp, damp, lerp, merge, noise2, paint, smooth, type V3 } from '../../src/core';
import { waterMaterial } from './glass';
import { CROWN, floor, HEROES, PAL, RAFT, SHAFT, slipDist, surface, trackAt } from './layout';
import type { Kit, Part } from './parts';
import { chimes } from './score';
import type { HeroName, ShipsPart } from './ships';
import { skinNow } from './skin';
import type { Pool } from './state';

interface Well extends Pool { tx: number; tz: number; tr: number; open: boolean; top: Mesh; pillar: Mesh }
interface Lens { name: string; label: string; ship: HeroName | null; at: Vector3; well: number; stops: { x: number; z: number; r: number }[]; stage: number; group: Group; ring: Group; beam: Mesh; shaft: Mesh; glint: Mesh; size: number }
const Solid = Mesh<BufferGeometry, Material | Material[]>;
const UP = new Vector3(0, 1, 0), ORDER: HeroName[] = ['tern', 'halcyon', 'letter', 'drowned'];
const SHIP: Record<HeroName, { name: string; r: number; said: string }> = {
  tern: { name: 'the Tern', r: 15, said: 'The Tern is afloat. The sun, which had stopped, goes down a little.' },
  halcyon: { name: 'the Halcyon', r: 31, said: 'The Halcyon is afloat. Her lamp finds the Crown.' },
  letter: { name: 'the Long Letter', r: 25, said: 'The Long Letter is afloat, with all her post still dry.' },
  drowned: { name: 'the Marguerite', r: 17, said: 'The Marguerite has come up from the bottom of the sea.' },
};

export interface MechPart extends Part { /** Put things as they would be after n ships and maybe the star, at once (tour, saves). */ force(ships: HeroName[], star: boolean): void; pool(i: number, x: number, z: number, r: number): void }

export async function buildMech(kit: Kit): Promise<MechPart> {
  const { ctx, mats, state: st, parts } = kit, u = mats.u, heroes = (parts.ships as ShipsPart).heroes, ding = chimes(kit), v = new Vector3(), w = new Vector3(), q = new Quaternion();

  // ---------------------------------------------------------------- light you can see
  const lightMat = (kind: 'beam' | 'glint' | 'line' | 'halo', c: string, k: number) => {
    const m = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: true, defines: { LT_ADDITIVE: '' }, uniforms: { ...UniformsUtils.clone(UniformsLib.fog), uC: { value: new Color(c) }, uK: { value: k }, uT: { value: 0 } },
      vertexShader: `#include <common>\n#include <fog_pars_vertex>\nvarying vec2 vU; varying vec3 vW, vN; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 vU; varying vec3 vW, vN; uniform vec3 uC; uniform float uK, uT; void main(){ vec3 V = normalize(vW - cameraPosition); float a;
      ${kind === 'beam' ? 'float f = abs(dot(normalize(vN), V)); a = pow(f, 1.6) * (.55 + .45 * sin(vU.y * 34. - uT * 1.4 + vU.x * 12.6)) * smoothstep(0., .02, vU.y) * smoothstep(0., 3., distance(vW, cameraPosition));' : kind === 'line' ? 'a = .35 + .65 * pow(.5 + .5 * sin(vU.y * 60. + uT * 5.), 6.); a *= smoothstep(0., 8., distance(vW, cameraPosition));' : kind === 'glint' ? 'vec2 p = vU * 2. - 1.; float r = length(p); a = pow(max(1. - r, 0.), 4.) + .5 * pow(max(1. - abs(p.x), 0.), 24.) * max(1. - r, 0.) + .8 * pow(max(1. - abs(p.y), 0.), 34.) * pow(max(1. - r, 0.), 1.);' : 'vec2 p = vU * 2. - 1.; float r = length(p); float an = atan(p.y, p.x); a = pow(max(1. - r, 0.), 2.6) * (1. + .22 * sin(an * 9. + uT * .3) * sin(an * 5. - uT * .22)) + .25 * smoothstep(.02, .0, abs(r - .62)) * .3;'}
      gl_FragColor = vec4(uC * uK * a, 1.);\n#include <fog_fragment>\n}` });
    m.customProgramCacheKey = () => 'bc-light-' + kind; return m;
  };
  const tube = new CylinderGeometry(1, 1, 1, 14, 1, true); tube.translate(0, 0.5, 0); ctx.stream.share(tube); const card = ctx.stream.share(new PlaneGeometry(1, 1));
  /** Lay a tube from a to b. */
  const span = (m: Mesh, a: Vector3, b: Vector3, r: number) => { w.copy(b).sub(a); const l = w.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(UP, w.divideScalar(l || 1)); m.scale.set(r, l, r); };
  const cone = (() => { const g = new CylinderGeometry(3.2, 1, 1, 20, 1, true); g.translate(0, 0.5, 0); return ctx.stream.share(g); })();

  // ---------------------------------------------------------------- wells
  const topMat = ctx.stream.share(waterMaterial(u, 'top')), pilMat = ctx.stream.share(waterMaterial(u, 'pillar')), disc = ctx.stream.share(new CircleGeometry(1, 48)), wall = ctx.stream.share(new CylinderGeometry(1, 1, 1, 40, 1, true)); disc.rotateX(-Math.PI / 2); wall.translate(0, -0.5, 0);
  const wells: Well[] = Array.from({ length: 5 }, () => { const top = new Solid(disc, topMat), pillar = new Solid(wall, pilMat); top.renderOrder = 6; pillar.renderOrder = 3; top.visible = pillar.visible = false; ctx.add(top, pillar); return { p: new Vector3(0, -900, 0), r: 0, moving: false, vel: new Vector3(), tx: 0, tz: 0, tr: 0, open: false, top, pillar }; }); st.pools = wells;
  const level = (x: number, z: number, r: number) => { let s = 0; for (let i = 0; i < 6; i++) s += surface(x + Math.cos(i * 1.047) * r * 0.7, z + Math.sin(i * 1.047) * r * 0.7); return Math.min(6 + s / 8, (s + surface(x, z)) / 7) - 0.5; };
  const setWell = (i: number, x: number, z: number, r: number, now = false) => { const p = wells[i]; if (!p.open || now) { p.p.set(x, level(x, z, r), z); p.r = now ? r : 0.6; } p.open = r > 0; p.tx = x; p.tz = z; p.tr = r; };
  { // The Slip has a surface too.
    const g = new BufferGeometry(), P: number[] = [], N = 20, R = 8.6; const ring: [number, number][] = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI; ring.push([Math.cos(a) * R, -98 + Math.sin(a) * R]); } for (let i = 0; i <= N; i++) { const a = Math.PI + (i / N) * Math.PI; ring.push([Math.cos(a) * R, -158 + Math.sin(a) * R]); }
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; P.push(0, 0, -128, b[0], 0, b[1], a[0], 0, a[1]); } g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.computeVertexNormals(); const m = new Solid(g, topMat); m.position.y = -1.6; m.renderOrder = 6; ctx.add(m); }

  // ---------------------------------------------------------------- lenses
  const brass = (s: number) => { const l: BufferGeometry[] = [], P = (g: BufferGeometry, c: string) => paint(g, (p, n, o) => { o.set(c).multiplyScalar(0.8 + 0.25 * noise2(p.x * 3, p.y * 3 + p.z, 4) + 0.12 * n.y); }); for (const [r, t] of [[1.62, 0.09], [1.44, 0.05]]) l.push(P(new TorusGeometry(r, t, 8, 40), PAL.brass)); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; l.push(P(at(new CylinderGeometry(0.035, 0.05, 0.26, 6), Math.cos(a) * 1.74, Math.sin(a) * 1.74, 0, 0, 1, 0, a - Math.PI / 2), PAL.brass)); } const g = merge(l); g.scale(s, s, s); return g; };
  const yoke = (s: number) => { const l: BufferGeometry[] = [], P = (g: BufferGeometry, c: string) => paint(g, (p, n, o) => { o.set(c).multiplyScalar(0.8 + 0.3 * noise2(p.x * 4, p.y * 2 + p.z, 5) + 0.15 * n.y); });
    l.push(P(new LatheGeometry([[0.9, 0], [0.86, 0.1], [0.5, 0.2], [0.24, 0.42], [0.2, 0.7], [0.28, 0.78], [0, 0.8]].map(([a, b]) => new Vector2(a, b)), 18), PAL.timber)); const arm = new TorusGeometry(1.86, 0.085, 8, 26, Math.PI); arm.rotateZ(Math.PI); l.push(P(at(arm, 0, 2.62, 0), PAL.brass)); for (const k of [-1, 1]) l.push(P(at(new CylinderGeometry(0.13, 0.13, 0.36, 10), k * 1.8, 2.62, 0, 0, 1, 0, Math.PI / 2), PAL.brass)); const wh = new TorusGeometry(0.36, 0.035, 6, 20); l.push(P(at(wh, 0.62, 1.05, 0.32, 0.5), PAL.brass)); for (let i = 0; i < 3; i++) l.push(P(at(new CylinderGeometry(0.02, 0.02, 0.86, 5), 0.62, 1.05, 0.32, 0.5, 1, 0, (i * Math.PI) / 3), PAL.brass)); const g = merge(l); g.scale(s, s, s); return g; };
  const glassGeo = paint(new IcosahedronGeometry(1.42, 4), (p, _n, o) => o.setRGB(0, 0.75 + 0.25 * clamp(p.y), 0)); glassGeo.scale(1, 1, 0.16);
  // Real lens glass: the world upside down in it, bright at the edge, with the sun caught inside.
  const lensMat = ctx.stream.share(new ShaderMaterial({ side: DoubleSide, fog: true, uniforms: UniformsUtils.clone(UniformsLib.fog), vertexShader: `#include <common>\n#include <fog_pars_vertex>\nvarying vec3 vW, vN; varying vec2 vP; void main(){ vP = position.xy / 1.42; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 vW, vN; varying vec2 vP; void main(){ vec3 V = normalize(vW - cameraPosition), N = normalize(vN); if (dot(N, V) > 0.) N = -N; float r = length(vP); vec3 d = normalize(vec3(V.x, -V.y * 1.5 - .1, V.z) - N * r * .5); vec3 sea = mix(vec3(.01, .11, .11), vec3(.10, .42, .34), smoothstep(-.7, 0., d.y)); vec3 c = mix(sea, ltSkyColor(d), smoothstep(-.03, .03, d.y)); float F = .05 + .95 * pow(1. - abs(dot(N, V)), 4.); vec3 R = reflect(V, N); R.y = abs(R.y); c = mix(c * vec3(.9, 1., .95), ltSkyColor(R), F * .7); c += ltSunColor * pow(max(dot(R, ltSunDir), 0.), 90.) * 5. + ltSunColor * pow(max(dot(d, ltSunDir), 0.), 40.) * 1.2; c += vec3(.35, .8, .6) * smoothstep(.72, 1., r) * .5; gl_FragColor = vec4(c, 1.);\n#include <fog_fragment>\n}` }));
  const lenses: Lens[] = [];
  const makeLens = (name: string, label: string, ship: HeroName | null, p: V3, well: number, stops: Lens['stops'], size: number) => {
    const group = new Group(), ring = new Group(), a = new Vector3(...p), rm = new Solid(brass(size), mats.ship), gm = new Solid(glassGeo, lensMat), y = new Solid(yoke(size), mats.ship); gm.scale.setScalar(size); ring.add(rm, gm); ring.position.y = 2.62 * size; group.add(y, ring); group.position.copy(a); rm.castShadow = y.castShadow = true; ctx.add(group);
    const post = new CylinderGeometry(0.55 * size, 0.7 * size, 1.6 * size, 8); post.translate(a.x, a.y + 0.8 * size, a.z); ctx.physics.addGeometry(post, undefined, { tag: 'metal' });
    const beam = new Solid(tube, lightMat('beam', '#ffdf9c', 0.5)), shaft = new Solid(cone, lightMat('beam', '#ffe6b4', 0.16)), glint = new Solid(card, lightMat('glint', '#ffd890', 2.4)); beam.visible = false; beam.renderOrder = shaft.renderOrder = glint.renderOrder = 8; beam.frustumCulled = shaft.frustumCulled = false; ctx.add(beam, shaft, glint);
    const L: Lens = { name, label, ship, at: a.clone().setY(a.y + 2.62 * size), well, stops, stage: 0, group, ring, beam, shaft, glint, size }; lenses.push(L); return L;
  };
  const rs = parts.raft.spots.lens ?? [-60, 8, 30], bs = parts.breaker.spots.lens ?? [110, 50, 408], ws = parts.wick.spots.lens ?? [250, 70, -110], cs = parts.crown.spots.balcony ?? [-60, 62, -340], H = HEROES;
  makeLens('raft', 'the light', 'tern', rs, 0, [{ x: -44, z: -90, r: 10 }, { x: H.tern.at[0], z: H.tern.at[1], r: SHIP.tern.r }], 1);
  makeLens('breaker', 'the light', 'halcyon', bs, 1, [{ x: 172, z: 352, r: 12 }, { x: H.halcyon.at[0], z: H.halcyon.at[1], r: SHIP.halcyon.r }], 1.1);
  makeLens('wick', 'the light', 'letter', ws, 2, [{ x: 292, z: -168, r: 12 }, { x: H.letter.at[0], z: H.letter.at[1], r: SHIP.letter.r }], 1.45);
  const dx = H.drowned.at[0], dz = H.drowned.at[1], ux = dx + 27, uz = dz + 24; makeLens('under', 'the light', 'drowned', [ux, floor(ux, uz) + 0.05, uz], 3, [{ x: dx, z: dz, r: SHIP.drowned.r }], 1.05);
  const last = makeLens('crown', 'the light', null, cs, -1, [], 1.3); await ctx.breathe();

  // ---------------------------------------------------------------- ships
  const start = {} as Record<HeroName, number>, prog = { tern: 0, halcyon: 0, letter: 0, drowned: 0 } as Record<HeroName, number>, lines = {} as Record<HeroName, Mesh>;
  for (const n of ORDER) { start[n] = heroes[n].group.position.y; const m = new Solid(tube, lightMat('line', '#ff8a5a', 0.9)); m.visible = false; m.renderOrder = 8; m.frustumCulled = false; ctx.add(m); lines[n] = m; }
  const freed = (n: HeroName, quiet = false) => {
    if (st.ships[n]) return; st.ships[n] = true; st.freed = ORDER.filter((k) => st.ships[k]).length; lines[n].visible = true; if (quiet) return;
    ctx.save.set('ships', ORDER.filter((k) => st.ships[k])); ding.shipFree(heroes[n].group.position); ctx.hud.note(SHIP[n].said, 8); ringT = 0; ringK = 1.1; if (st.freed === 4) setTimeout(() => { if (!ctx.disposed) ctx.hud.note('Four lamps point at the Crown. One lens is left, high on its rim.', 9); }, 9000);
  };
  let ringT = 1e9, ringK = 0, wait = 0, onDeck = 0;

  // ---------------------------------------------------------------- the star
  const starMat = new ShaderMaterial({ fog: false, uniforms: { uT: { value: 0 }, uK: { value: 0.4 } }, vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vN, vV; uniform float uT, uK; float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5); } float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    void main(){ vec3 p = normalize(vP) * 2.6; float a = n(p + uT * .12), b = n(p * 2.3 - uT * .2 + a * 2.); float k = pow(1. - abs(b - .5) * 2., 5.); float rim = pow(1. - max(dot(vN, vV), 0.), 2.); vec3 crust = vec3(.05, .025, .03), fire = mix(vec3(1.4,.28,.05), vec3(3.4,2.1,1.0), k); vec3 c = mix(mix(crust, fire * .8, k * .9 + .12), fire * 1.6 + vec3(1.2,.8,.45), smoothstep(.2, 1., uK)); c += vec3(1.6,.7,.3) * rim * (.25 + uK); gl_FragColor = vec4(c, 1.); }` });
  const star = new Solid(ctx.stream.share(new IcosahedronGeometry(5, 5)), starMat), halo = new Solid(card, lightMat('halo', '#ffb26a', 0.5)); star.position.copy(st.starAt); halo.renderOrder = 9; ctx.add(star, halo); star.name = 'star'; let rise = -1, awake = 0;
  const wake = (quiet = false) => { if (rise >= 0) return; rise = quiet ? 1e3 : 0; if (!quiet) { ctx.save.set('star', true); ding.starWakes(); ctx.hud.note('Far below, the star opens its eye.', 7); } };

  // ---------------------------------------------------------------- using them
  const using: Record<string, () => void> = {};
  for (const L of lenses) {
    const p = L.group.position.clone(); p.y += 1.3;
    const next = () => (L.stage === 0 ? 0 : L.stage % L.stops.length), use = () => {
      if (L === last) { if (st.star > 0 || rise >= 0) return; if (st.freed < 4) { ding.turnLens(); ctx.hud.note(st.freed ? `${['', 'One lamp reaches', 'Two lamps reach', 'Three lamps reach'][st.freed]} this lens. It is waiting for four.` : 'The lens is cold. It is waiting for the lamps of four ships.', 7); return; } wake(); return; }
      const s = L.stops[next()], first = L.stage === 0; L.stage++; ding.turnLens(); setWell(L.well, s.x, s.z, s.r); if (first) { ding.melt(); if (!ctx.save.get('told', false)) { ctx.save.set('told', true); ctx.hud.note('Where the light lands, the glass is sea again. It goes all the way down.', 9); } }
    }; using[L.name] = use;
    ctx.interact({ at: p, radius: 3.4 * L.size, label: () => (L === last ? (st.star > 0 ? 'Look at the star' : 'Turn the last lens') : L.stage === 0 ? 'Open the shutter' : L.stops.length > 1 ? (next() === 1 ? `Swing the light to ${SHIP[L.ship!].name}` : 'Swing the light back') : 'The light is on her'), enabled: () => (L === last ? rise < 0 : L.stage === 0 || (L.stops.length > 1 && !wells[L.well].moving)), use });
  }
  // The noon glass: a small lens for the pocket.
  const has = () => ctx.save.get('glass', false), stand = new Group(), hand = 4; { const g = new Solid(brass(0.24), mats.ship), l = new Solid(glassGeo, lensMat), c = new Solid(paint(at(new LatheGeometry([[0.42, 0], [0.46, 0.06], [0.4, 0.12], [0.36, 0.7], [0.44, 0.78], [0.44, 0.84], [0, 0.86]].map(([a, b]) => new Vector2(a, b)), 14), 0, 0, 0), (p, _n, o) => o.set(PAL.timber).multiplyScalar(0.7 + 0.4 * noise2(Math.atan2(p.x, p.z) * 6, p.y * 2, 3))), mats.ship); l.scale.setScalar(0.24); g.position.y = l.position.y = 1.3; g.name = l.name = 'noon'; c.castShadow = true; stand.add(c, g, l); stand.position.set(-7.6, 1.2, 27.5); ctx.add(stand); const solid = new CylinderGeometry(0.42, 0.42, 0.85, 8); solid.translate(-7.6, 1.62, 27.5); ctx.physics.addGeometry(solid, undefined, { tag: 'wood' }); }
  const pocketGlint = new Solid(card, lightMat('glint', '#ffd890', 1.6)); pocketGlint.renderOrder = 8; ctx.add(pocketGlint);
  ctx.interact({ at: [-7.6, 2.5, 27.5], radius: 3, label: 'Take the noon glass', enabled: () => !has(), use() { ctx.save.set('glass', true); ding.turnLens(); ctx.hud.note('A small lens, warm from the sun. Point it at the glass and burn a way through.', 9); } });
  const ray = new Solid(tube, lightMat('beam', '#ffdf9c', 0.9)), sunRay = new Solid(cone, lightMat('beam', '#ffe6b4', 0.22)); ray.renderOrder = sunRay.renderOrder = 8; ray.visible = sunRay.visible = false; ray.frustumCulled = sunRay.frustumCulled = false; ctx.add(ray, sunRay); let rayT = 0; const hit = new Vector3();
  /** Where the look line meets the skin, from above or below. */
  const aim = (): string | null => {
    const e = v.copy(ctx.player.position).addScaledVector(UP, 1.55), d = ctx.player.forward(w), from = Math.sign(e.y - skinNow(st, e.x, e.z)); let t = 0, y = 0; const max = from > 0 ? 60 : 130;
    for (t = 1; t < max; t += 0.8) { const x = e.x + d.x * t, z = e.z + d.z * t; y = e.y + d.y * t; if (Math.sign(y - surface(x, z)) !== from) break; } if (t >= max) return from > 0 ? 'Point it at the glass.' : 'Point it up, at the ceiling of the sea.';
    hit.set(e.x + d.x * t, 0, e.z + d.z * t); const wall = ctx.physics.raycast(e.clone(), d.clone(), t - 1); if (wall) return 'Something is in the way of the light.';
    if (trackAt(hit.x, hit.z).d < 11 || slipDist(hit.x, hit.z) < 14) return 'Not so near the railway.'; if (Math.hypot(hit.x - CROWN.x, hit.z - CROWN.z) < SHAFT + 6) return 'The glass is too old here.';
    if (Math.hypot(hit.x - RAFT.x, hit.z - RAFT.z) < 40) return 'There are ships resting on this. Go further out.'; for (let i = 0; i < 4; i++) if (wells[i].r > 0 && Math.hypot(wells[i].p.x - hit.x, wells[i].p.z - hit.z) < wells[i].r * 1.9 + 4) return 'This is sea already.'; return null;
  };
  const burn = () => { const no = aim(); if (no) { ctx.hud.note(no, 4); return; } const p = wells[hand]; p.open = false; setWell(hand, hit.x, hit.z, 3.6); p.p.y = level(hit.x, hit.z, 3.6); ding.melt(); rayT = 3.2; };
  ctx.action({ label: 'Burn the glass', enabled: () => has() && !ctx.player.aboard && ctx.player.mode === 'walk', use: burn });

  // ---------------------------------------------------------------- buoys: small things the noon glass can wake
  const BUOYS: [number, number][] = [[-22, -52], [-24, -176], [-92, -206], [-40, -262], [48, -300], [112, -120], [130, -20], [-150, -150]], TUNE = [62, 65, 69, 74, 72, 69, 67, 62];
  const bGeo = ctx.stream.share((() => { const P = (g: BufferGeometry, c: string) => paint(g, (p, n, o) => { o.set(c).multiplyScalar(0.75 + 0.35 * noise2(p.x * 3 + p.z, p.y * 3, 6) + 0.12 * n.y); }), l = [P(new LatheGeometry([[0, -1.3], [0.5, -1.05], [0.95, -0.3], [1.02, 0.1], [0.9, 0.34], [0.3, 0.5], [0.24, 0.6]].map(([a, b]) => new Vector2(a, b)), 18), PAL.rust), P(new LatheGeometry([[1.04, -0.02], [1.08, 0.05], [1.04, 0.12]].map(([a, b]) => new Vector2(a, b)), 18), PAL.bone)]; for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; l.push(P(at(new CylinderGeometry(0.035, 0.05, 1.7, 6), Math.cos(a) * 0.34, 1.25, Math.sin(a) * 0.34, -a, 1, 0, 0.2), PAL.brass)); } l.push(P(at(new LatheGeometry([[0.34, 0], [0.26, 0.12], [0.2, 0.34], [0.06, 0.42], [0, 0.42]].map(([a, b]) => new Vector2(a, b)), 14), 0, 1.15, 0), PAL.brass), P(at(new TorusGeometry(0.22, 0.03, 6, 16), 0, 2.08, 0, 0, 1, Math.PI / 2), PAL.brass)); return merge(l); })());
  const lampGeo = ctx.stream.share(new IcosahedronGeometry(0.17, 2)), lampMat = ctx.stream.share(lightMat('halo', '#ff6a40', 3)); const lit = ctx.stream.share(new ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(5., 1.5, .55, 1.); }' }));
  const woke = new Set<number>(ctx.save.get<number[]>('buoys', [])), buoys = BUOYS.map(([x, z], i) => { const g = new Group(), m = new Solid(bGeo, mats.ship), l = new Solid(lampGeo, lit), h = new Solid(card, lampMat); m.castShadow = true; l.position.y = 2.28; g.add(m, l); h.renderOrder = 8; g.position.set(x, surface(x, z) - 0.55, z); g.rotation.set(0.75 * Math.sin(i * 2.4 + 1), i, 0.75 * Math.cos(i * 1.7)); l.visible = h.visible = false; ctx.add(g); ctx.add(h); return { g, l, h, x, z, k: woke.has(i) ? 1 : 0, t0: g.rotation.clone() }; });

  // ---------------------------------------------------------------- every frame
  const cam = ctx.camera, face = (m: Mesh, p: Vector3, s: number) => { m.position.copy(p); m.quaternion.copy(cam.quaternion); m.scale.setScalar(s); };
  const sunIn = new Vector3();
  { const g = heroes.drowned.group, l = new Vector3(), deck = heroes.drowned.deck.y; st.dry = (p) => { if (prog.drowned <= 0) return false; l.copy(p); g.worldToLocal(l); return Math.abs(l.x) < 3.4 && Math.abs(l.z) < 12.5 && l.y > deck - 1.6 && l.y < deck + 5; }; }
  // While she waits on her keel, a rope hangs over her side for anyone standing on the sea bed.
  { const g = heroes.drowned.group, at = g.position.clone().setY(g.position.y + 3), d = new Vector3(); ctx.interact({ at, radius: 9, label: 'Climb aboard the Marguerite', enabled: () => prog.drowned >= 0.1 && prog.drowned < 0.11 && !st.dry!(ctx.player.position), use: () => { g.updateMatrixWorld(true); d.copy(heroes.drowned.deck); d.y += 0.5; g.children[0].localToWorld(d); ctx.player.teleport(d, w.set(CROWN.x, d.y + 14, CROWN.z)); } }); }
  const update = (dt: number, t: number) => {
    for (const p of wells) {
      const ox = p.p.x, oz = p.p.z; if (p.open) { const ddx = p.tx - ox, ddz = p.tz - oz, d = Math.hypot(ddx, ddz); p.moving = d > 0.05; if (p.moving) { const s = Math.min(d, Math.max(0.6, Math.min(9, d * 0.9)) * dt); p.p.x += (ddx / d) * s; p.p.z += (ddz / d) * s; } p.p.y = damp(p.p.y, level(p.p.x, p.p.z, p.r), 3, dt); p.r = damp(p.r, p.tr, p.moving ? 0.6 : 1.1, dt); }
      p.vel.set((p.p.x - ox) / Math.max(dt, 1e-3), 0, (p.p.z - oz) / Math.max(dt, 1e-3));
      const on = p.r > 0.4; p.top.visible = p.pillar.visible = on; if (!on) continue; p.top.position.copy(p.p); p.top.position.y -= 0.14; p.top.scale.set(p.r + 0.9, 1, p.r + 0.9); const f = floor(p.p.x, p.p.z) - 2; p.pillar.position.set(p.p.x, p.p.y - 0.4, p.p.z); p.pillar.scale.set(p.r, p.p.y - f, p.r); p.pillar.renderOrder = st.under > 0.5 ? 7 : 3;
    }
    const sun = ctx.env.sunDir, night = st.star > 0.5; if (night) sunIn.copy(st.starAt); 
    for (const L of lenses) {
      const p = L.well >= 0 ? wells[L.well] : null, on = !!p && p.open; const dir = night ? v.copy(st.starAt).sub(L.at).normalize() : v.copy(sun); dir.y = Math.max(dir.y, 0.12); if (L.name === 'under') dir.set(0.2, 1, 0.1); dir.normalize();
      L.shaft.visible = on || (L === last && st.freed > 3 && rise < 0); if (L.shaft.visible) { L.shaft.position.copy(L.at); L.shaft.quaternion.setFromUnitVectors(UP, dir); L.shaft.scale.set(1.2 * L.size, L.name === 'under' ? 60 : 110, 1.2 * L.size); (L.shaft.material as ShaderMaterial).uniforms.uT.value = t; }
      const aimAt = on ? w.copy(p!.p) : L === last ? w.set(CROWN.x, -76, CROWN.z) : w.copy(L.at).addScaledVector(dir, -10); if (L.name === 'under' && on) aimAt.set(p!.p.x, -8, p!.p.z);
      L.beam.visible = on || (L === last && rise >= 0 && rise < 9); if (L.beam.visible) { const to = aimAt.clone(); span(L.beam, L.at, to, Math.min(1.25 * L.size, 1.8)); (L.beam.material as ShaderMaterial).uniforms.uT.value = t; aimAt.copy(to); }
      const want = v.copy(dir).add(w.copy(aimAt).sub(L.at).normalize().negate()).normalize(); q.setFromUnitVectors(_z, want); L.ring.quaternion.slerp(q, 1 - Math.exp(-2.2 * dt));
      const todo = L === last ? st.freed === 4 && rise < 0 : !st.ships[L.ship!], d = cam.position.distanceTo(L.at); L.glint.visible = todo && d > 14 && (L.name === 'under' ? st.under > 0.5 : st.under < 0.5); if (L.glint.visible) face(L.glint, L.at, (3 + d * 0.045) * (0.72 + 0.28 * Math.sin(t * 2.1 + L.size * 40)) * smooth(14, 40, d));
    }
    for (const n of ORDER) {
      const h = heroes[n], L = lenses[ORDER.indexOf(n)], p = wells[L.well], s = SHIP[n], g = h.group; const under = p.open && Math.hypot(p.p.x - g.position.x, p.p.z - g.position.z) < 4 && p.r > s.r * 0.72;
      if (!st.ships[n] && under) {
        const hold = n === 'drowned' && prog[n] >= 0.1 && prog[n] < 0.11; if (hold) { if (wait === 0) ctx.hud.note('The Marguerite is standing on her keel. She seems to be waiting for someone to come aboard.', 9); wait += dt; const on = st.dry!(ctx.player.position) && ctx.player.grounded; onDeck = on ? onDeck + dt : 0; }
        if (!hold || onDeck > 1.2 || wait > 75) prog[n] = Math.min(hold || prog[n] >= 0.1 ? 1 : 0.105, prog[n] + dt / (n === 'drowned' ? 24 : 9)); if (prog[n] >= (n === 'drowned' ? 0.97 : 0.55)) freed(n); } else if (st.ships[n]) prog[n] = Math.min(1, prog[n] + dt / 9);
      const k = prog[n], sea = under ? p.p.y : level(g.position.x, g.position.z, s.r), e = n === 'drowned' ? smooth(0.11, 0.95, k) : smooth(0, 0.8, k); g.position.y = lerp(start[n] + (n === 'drowned' ? 2.7 * smooth(0, 0.1, k) : 0), sea, e) + (k >= 1 ? 0.12 * Math.sin(t * 0.8 + n.length) : 0); h.set(n === 'drowned' ? (k < 0.1 ? smooth(0, 0.1, k) * 0.62 : lerp(0.62, 1, smooth(0.4, 1, k))) : k, t);
      if (lines[n].visible) { v.copy(g.position); v.y += n === 'tern' || n === 'drowned' ? 17 : 32; const m = lines[n].material as ShaderMaterial; m.uniforms.uT.value = t; m.uniforms.uK.value = 0.9 * (0.4 + st.dusk) * (night ? 0.45 : 1) * (1 - st.under); span(lines[n], v, last.at, 0.11 + cam.position.distanceTo(last.at) * 0.0004); }
    }
    // The star.
    if (rise >= 0) { rise += dt; const k = rise > 900 ? 1 : smooth(2.5, 34, rise); st.starAt.set(CROWN.x, lerp(-76, 205, k * k * (1.6 - 0.6 * k)) + (k >= 1 ? 2.5 * Math.sin(t * 0.3) : 0), CROWN.z); st.star = damp(st.star, k > 0.25 ? 1 : 0.35 * smooth(0, 4, rise), 0.6, dt); if (rise > 900 && st.star < 0.95) st.star = 1; if (k >= 1 && !awake) { awake = 1; if (rise < 900) ctx.hud.note('The sea remembers how to move.', 8); } if (rise > 40 && ringT > 11) { ringT = 0; ringK = 0.55; } }
    star.position.copy(st.starAt); star.rotation.y = t * 0.07; const pulse = 0.5 + 0.5 * Math.sin(t * 0.9), bright = Math.max(0.12 + 0.12 * pulse, st.star); starMat.uniforms.uT.value = t; starMat.uniforms.uK.value = bright; star.scale.setScalar(lerp(1, 1.9, st.star)); face(halo, st.starAt, lerp(34, 190, st.star)); (halo.material as ShaderMaterial).uniforms.uT.value = t; (halo.material as ShaderMaterial).uniforms.uK.value = lerp(0.3 + 0.2 * pulse, 1.5, st.star); halo.visible = star.visible = st.star > 0 || st.under > 0.5 || Math.hypot(cam.position.x - CROWN.x, cam.position.z - CROWN.z) < 110;
    ringT += dt; u.bcRing.value.set(ringT * 62, ringK * smooth(620, 300, ringT * 62), 0, 0);
    // The little lens.
    stand.children[1].visible = stand.children[2].visible = !has(); pocketGlint.visible = !has() && st.under < 0.5; if (pocketGlint.visible) face(pocketGlint, v.set(-7.6, 2.5, 27.5), 1.1 + 0.3 * Math.sin(t * 2.4));
    rayT -= dt; ray.visible = rayT > 0; if (rayT > 0) { const p = wells[hand].p; v.copy(cam.position).addScaledVector(UP, -0.42).addScaledVector(w.set(1, 0, 0).applyQuaternion(cam.quaternion), 0.34); span(ray, v.clone(), p, 0.09); (ray.material as ShaderMaterial).uniforms.uT.value = t; (ray.material as ShaderMaterial).uniforms.uK.value = 1.6 * smooth(0, 0.6, rayT); }
    sunRay.visible = wells[hand].r > 0.5; if (sunRay.visible) { sunRay.position.copy(wells[hand].p); sunRay.quaternion.setFromUnitVectors(UP, night ? v.copy(st.starAt).sub(sunRay.position).normalize() : v.copy(sun).setY(Math.max(sun.y, 0.25)).normalize()); sunRay.scale.set(1.5, 90, 1.5); (sunRay.material as ShaderMaterial).uniforms.uT.value = t; }
    buoys.forEach((b, i) => {
      const near = wells[hand].r > 1.5 && Math.hypot(wells[hand].p.x - b.x, wells[hand].p.z - b.z) < 5.5; if (near && !woke.has(i)) { woke.add(i); ctx.save.set('buoys', [...woke]); const n = ctx.audio.spot(b.g.position.clone(), { ref: 14, max: 200, reverb: 0.6 }); for (const d of [0.9, 1.5, 2.7]) ctx.audio.fm(440 * 2 ** ((TUNE[i] + 12 - 69) / 12), { at: ctx.audio.now + d, dur: 4, ratio: 2.76, index: 1.6, gain: 0.3, to: n }); if (woke.size === BUOYS.length) ctx.secret('channel', 'Every buoy in the channel is ringing again'); else if (woke.size === 1) ctx.hud.note(`A bell buoy, awake. There are ${BUOYS.length - 1} more.`, 6); }
      if (woke.has(i)) b.k = Math.min(1, b.k + dt / 2.2); const e = smooth(0, 1, b.k), sea = near ? wells[hand].p.y : surface(b.x, b.z); b.g.position.y = lerp(surface(b.x, b.z) - 0.55, sea + 0.25, e) + e * 0.06 * Math.sin(t * 1.3 + i); b.g.rotation.x = lerp(b.t0.x, 0.05 * Math.sin(t * 1.1 + i), e); b.g.rotation.z = lerp(b.t0.z, 0.05 * Math.cos(t * 0.9 + i), e); b.l.visible = b.h.visible = e > 0.4; if (b.h.visible) face(b.h, b.l.getWorldPosition(v), 3.4 + Math.sin(t * 3 + i) * 0.4);
    });
    // The air under the sea is thick: you drift down in it.
    if (!ctx.player.aboard) { const T = ctx.player.tuning, y = ctx.player.position.y, b = y < surface(ctx.player.position.x, ctx.player.position.z) - 4; T.maxFall = b ? 13 : 45; T.gravity = b ? 9 : 17; T.jump = b ? 6.6 : 6.2; }
  };
  const force = (ships: HeroName[], s: boolean) => { for (const n of ships) { const L = lenses[ORDER.indexOf(n)], a = L.stops[L.stops.length - 1]; L.stage = L.stops.length; setWell(L.well, a.x, a.z, a.r, true); prog[n] = 1; freed(n, true); } if (s) wake(true); };
  force(ctx.save.get<HeroName[]>('ships', []), ctx.save.get('star', false));
  // The makers' tour stops stand where the lenses now are: step back beside them.
  for (const L of lenses) for (const p of Object.values(parts)) for (const s of p.tour ?? []) if (Math.hypot(s.at[0] - L.group.position.x, s.at[2] - L.group.position.z) < 1.2 && Math.abs(s.at[1] - L.group.position.y) < 1) { const c = Math.atan2(s.look[2] - s.at[2], s.look[0] - s.at[0]) + 2.2; s.at = [s.at[0] + Math.cos(c) * 2.6, s.at[1], s.at[2] + Math.sin(c) * 2.6]; }
  const by = (L: Lens, a: number, d: number): V3 => [L.group.position.x + Math.cos(a) * d, L.group.position.y + 0.1, L.group.position.z + Math.sin(a) * d];
  return {
    spots: { underLens: by(lenses[3], 0.8, 2.6) }, update, force, pool: (i, x, z, r) => setWell(i, x, z, r, true),
    tour: [
      { name: 'under the drowned ship', at: by(lenses[3], 0.8, 3), look: [dx, -58, dz], via: 'jump' },
      { name: 'a pillar of noon', at: by(lenses[3], 0.8, 3.1), look: [dx, -40, dz], via: 'jump', before: () => force(['drowned'], false) },
    ],
  };
}
const _z = new Vector3(0, 0, 1);
