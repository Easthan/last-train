/** Somebody: 150 metres of other people's front doors, sitting cross-legged with a hand held out to the railway. */
import { AdditiveBlending, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PointLight, SphereGeometry, Vector3 } from 'three';
import { at, clamp, damp, drawTexture, glow, matte, merge, paint, painted, rng, shiny, smooth } from '../../src/core';
import type { TourStop } from '../../src/core/types';
import { height, out, PAL, type P3 } from './layout';
import { beamGeo, drum, hoops, lathe, plates, rbox, truss, tube, type PlateOpts } from './kit';
import { armA, armB, CX, CZ, EYE, fingersA, fingersB, girth, HEAD, headF, headPoint, legs, palmA, palmB, ramp, S, torso, TOP, Y0, Y1 } from './body-shape';
import type { Built, World } from './parts';

const SKIN = [PAL.cream, PAL.cream, PAL.white, '#efd2c0', '#eec3b4', PAL.cream] as const, COAT = [PAL.mint, PAL.mint, '#7fbaa6', PAL.powder, '#a9d6c4', PAL.cream] as const, SLEEVE = [PAL.mint, '#7fbaa6', '#a9d6c4', PAL.powder, PAL.mint] as const, TROUSER = [PAL.powder, '#7695c0', '#6680ae', '#8aa3cb', PAL.powder, PAL.rose] as const;
const SEAT_Y = 60.5, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const CHAIR: P3 = [CX, SEAT_Y + 0.05, CZ + 3];
const beam2 = (color: string, opacity: number) => { const m = new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false }); m.defines = { ...m.defines, LT_ADDITIVE: '' }; return m; };
type F = (u: number, v: number, o: Vector3, grow?: number) => void;
const vOf = (y: number) => (y - Y0) / (Y1 - Y0), front = (u: number) => Math.abs(u - 0.75) * Math.PI * 2;

export async function build(w: World): Promise<Built> {
  const { ctx, story } = w, k = ctx.quality === 'high' ? 1 : 0.68, N = (n: number) => Math.max(4, Math.round(n * k)), enamel = ctx.stream.share(painted({ side: DoubleSide })), steel = ctx.stream.share(painted());
  // The skin, in groups that can be culled and collided with separately. Every list is made twice: as it is now, and the panels still to come.
  const doorOpen = (u: number, v: number) => v < vOf(12.5) && front(u) * 31 < 6.5, heart = (u: number, v: number) => { const y = Y0 + (Y1 - Y0) * v; return Math.hypot(front(u) * 30, (y - 65) * 1.05) < 10.5; };
  const eyeHole = new Vector3(), eyes = [-1, 1].map((s) => headPoint(s * EYE.x, EYE.y, EYE.z)), skull = headPoint(0, 23, 0);
  const inEye = (u: number, v: number) => { headF(u, v, eyeHole); return eyes.some((e) => Math.hypot(e.x - eyeHole.x, (e.y - eyeHole.y) * 1.25) < 3.9 && eyeHole.z > HEAD.z + 6) || Math.hypot(skull.x - eyeHole.x, skull.z - eyeHole.z) < 9.4 && eyeHole.y > HEAD.y + 15; };
  const lips = (u: number, v: number) => { headF(u, v, eyeHole); const x = eyeHole.x - HEAD.x, y = eyeHole.y - HEAD.y, d = Math.abs(y + 14.2 - 0.022 * x * x); return eyeHole.z > HEAD.z + 9 && Math.abs(x) < 6 && d < 1.9; };
  type Part = [F, PlateOpts]; const P = (f: F, nu: number, nv: number, colors: readonly string[], missing: number, more: Partial<PlateOpts> = {}): Part => [f, { nu: N(nu), nv: N(nv), wrap: true, colors, missing, thick: 0.45, lift: 0.2, gap: 0.035, edge: '#6f5a72', ...more }];
  const groups: { name: string; parts: Part[] }[] = [
    { name: 'body', parts: [P(torso, 46, 38, COAT, 0.13, { open: (u, v) => doorOpen(u, v) || heart(u, v) || v > 0.985, color: (u, v, r) => (v > 0.9 ? r.pick(SKIN) : Math.abs(front(u) * 30) < 1.6 && v < 0.8 ? PAL.cream : null) })] },
    { name: 'head', parts: [P(headF, 58, 42, SKIN, 0.045, { open: inEye, thick: 0.3, lift: 0.1, gap: 0.03, wide: 0.12, color: (u, v, r) => (lips(u, v) ? r.pick(['#e9b3a4', '#e2a598', '#edbfb0']) : null) })] },
    { name: 'legs', parts: [P(legs[0], 26, 12, TROUSER, 0.05), P(legs[1], 26, 12, TROUSER, 0.1), P(legs[2], 20, 20, TROUSER, 0.06), P(legs[3], 20, 20, TROUSER, 0.05)] },
    { name: 'armA', parts: [P(armA, 24, 34, SLEEVE, 0.09), P(palmA, 22, 9, SKIN, 0.02), ...fingersA.map((q) => P(q.f, 11, q.n, SKIN, 0, { thick: 0.25, lift: 0.08 }))] },
    { name: 'armB', parts: [P(armB, 24, 32, SLEEVE, 0.2), P(palmB, 18, 8, SKIN, 0.05), ...fingersB.map((q) => P(q.f, 10, q.n, SKIN, 0, { thick: 0.25, lift: 0.08 }))] },
  ];
  const later: Mesh[] = [], centre: Record<string, Vector3> = { body: V(CX, 60, CZ), head: HEAD, legs: V(-50, 15, -360), armA: V(5, 45, -300), armB: V(-150, 115, -370) };
  for (const g of groups) {
    const make = (invert: boolean) => merge(g.parts.map(([f, o], i) => plates(f, { ...o, invert, open: invert && g.name === 'body' ? (u, v) => doorOpen(u, v) || heart(u, v) || v > 0.985 : o.open }, rng(g.name + i))));
    const m = new Mesh(make(false), enamel); m.castShadow = m.receiveShadow = true; m.name = g.name; ctx.solid(m, { tag: 'metal' }); await ctx.breathe();
    const m2 = new Mesh(make(true), enamel); m2.visible = story.seated; m2.castShadow = true; ctx.add(m2); later.push(m2); await ctx.breathe();
    const bones: BufferGeometry[] = []; if (g.name === 'body') bones.push(...hoops(torso, N(16), 1, 0.55, '#6b6f8c', 18, 0.02, 0.95)); if (g.name === 'armA') bones.push(...hoops(armA, N(13), 0.9, 0.45, '#6b6f8c', 12)); if (g.name === 'armB') bones.push(...hoops(armB, N(14), 0.9, 0.45, '#6b6f8c', 12), ...hoops(palmB, 4, 0.8, 0.3, '#6b6f8c', 10)); if (g.name === 'legs') for (const l of legs.slice(0, 2)) bones.push(...hoops(l, N(6), 1, 0.5, '#6b6f8c', 12)); if (g.name === 'head') bones.push(...hoops(headF, N(8), 0.9, 0.35, '#6b6f8c', 16, 0.12, 0.9));
    if (bones.length) ctx.add(new Mesh(merge(bones), steel)); await ctx.breathe(); void centre;
  }
  { // Ears, props under the shins, scaffolding, and the collar the railway goes round.
    const g: BufferGeometry[] = [], r = rng('scaffold'); for (const s of [-1, 1]) { const e = headPoint(s * 17, -1, -1); g.push(tube([[0, 5.4, 0], [s * 2.6, 4.6, -1.5], [s * 3.4, 0.5, -2], [s * 1.9, -4, -0.6], [0, -5.4, 0.6]].map(([x, y, z]) => V(x, y, z).add(e)), 1.15, PAL.rose, 9, 18), tube([[0, 2.6, 0], [s * 1.6, 2, -0.6], [s * 1.7, -0.8, -0.8], [0, -2.6, 0]].map(([x, y, z]) => V(x, y, z).add(e)), 0.7, '#d98f86', 7, 12)); }
    for (const [x, z, y] of [[-28, -338, 14], [-60, -339, 14.5], [-46, -357, 5.5], [-74, -354, 8], [-14, -340, 14]]) { const h = height(x, z); g.push(...truss(V(x, h - 0.5, z), V(x, y, z), 2.2, Math.ceil((y - h) / 2.4), PAL.steel, 0.16), at(rbox(5, 0.6, 5, 0.15, PAL.signal), x, y, z)); }
    // The collar: struts from the back of the coat to the sleepers.
    for (let s = S.sh1 - 22; s < S.sh2 + 14; s += 6) { const p = out.point(s), u = out.up(s), t = out.tangent(s), sd = new Vector3().crossVectors(t, u); const a = p.clone().addScaledVector(u, -0.7); g.push(beamGeo(a.clone().addScaledVector(sd, -3), a.clone().addScaledVector(sd, 3), 0.5, PAL.steel)); const y = Math.max(76, a.y - 19), [gx, gz] = girth(y), an = Math.atan2(-(a.z - CZ) / gz, (a.x - CX) / gx), f = V(CX + Math.cos(an) * (gx - 1), y, CZ - Math.sin(an) * (gz - 1)); for (const q of [-2, 2]) g.push(beamGeo(a.clone().addScaledVector(sd, q), f, 0.42, PAL.steel)); const s2 = Math.min(S.sh2 + 14, s + 6), b = out.point(s2).addScaledVector(out.up(s2), -0.7); for (const q of [-2.6, 2.6]) g.push(beamGeo(a.clone().addScaledVector(sd, q), b.clone().addScaledVector(new Vector3().crossVectors(out.tangent(s2), out.up(s2)), q), 0.55, '#7f86a0')); }
    // Scaffold towers up the unfinished side, with yellow decks.
    for (const [x, z, top] of [[-96, -436, 92], [-50, -462, 100], [-122, -398, 84], [4, -444, 74]] as const) { const b = height(x, z); g.push(...truss(V(x, b - 1, z), V(x, top, z), 6, N(Math.round(top / 7)), '#a9aec0', 0.26)); for (let y = 16; y < top; y += 19) { const [gx, gz] = girth(Math.min(98, y)), d = V(CX - x, 0, CZ - z).normalize(), e = V(CX, y, CZ).add(V(-d.x * (gx + 1), 0, -d.z * (gz + 1))); g.push(at(rbox(8.4, 0.3, 8.4, 0.08, r() < 0.3 ? PAL.signal : PAL.cream), x, y, z)); g.push(beamGeo(V(x, y - 0.1, z), e, 2.4, '#cdb9a6', 0.22)); } }
    // Two cranes leaning in over the shoulders like people looking at a baby.
    for (const [x, z, h, ax, az] of [[-104, -462, 158, -66, -416], [36, -470, 142, -28, -428]] as const) { const b = height(x, z); g.push(...truss(V(x, b - 1, z), V(x, h, z), 5, N(18), PAL.butter, 0.34)); const d = V(ax - x, 0, az - z), tip = V(ax, h + 16, az), tail = V(x - d.x * 0.45, h - 3, z - d.z * 0.45); g.push(...truss(tail, V(x, h, z), 3, 4, PAL.butter, 0.28), ...truss(V(x, h, z), tip, 3, N(9), PAL.butter, 0.26), at(rbox(7, 5, 7, 0.4, PAL.cream), x, h, z), at(rbox(6, 4, 6, 0.4, PAL.brick), tail.x, tail.y - 2, tail.z), beamGeo(tip, V(tip.x, h - 8, tip.z), 0.16, PAL.ink), at(rbox(5, 3.4, 0.5, 0.2, PAL.rose), tip.x, h - 9.5, tip.z, 0.5, 1, 0, 0.12)); }
    const m = new Mesh(merge(g), steel); m.castShadow = m.receiveShadow = true; ctx.add(m); await ctx.breathe();
    for (const [x, z] of [[-28, -338], [-60, -339], [-46, -357], [-74, -354], [-14, -340]]) ctx.physics.addGeometry(ctx.stream.share(new CylinderGeometry(1.3, 1.3, 16, 6)), new Mesh().matrix.clone().makeTranslation(x, 8, z), { tag: 'metal' });
  }
  // The eyes: asleep until they are delivered; then they find you.
  const iris = drawTexture(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 20, 128, 128, 126); g.addColorStop(0, '#12303a'); g.addColorStop(0.36, '#1d5a62'); g.addColorStop(0.7, '#5fb7a4'); g.addColorStop(0.93, '#b9ecd8'); g.addColorStop(1, '#1f4650'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); const r = rng('iris'); for (let i = 0; i < 170; i++) { const a = r() * 6.283, l = r.range(60, 122); c.strokeStyle = r() < 0.2 ? 'rgba(255,205,90,.75)' : 'rgba(220,255,240,.22)'; c.lineWidth = r.range(0.8, 2.6); c.beginPath(); c.moveTo(128 + Math.cos(a) * 48, 128 + Math.sin(a) * 48); c.lineTo(128 + Math.cos(a) * l, 128 + Math.sin(a) * l); c.stroke(); } c.fillStyle = '#0a0f1c'; c.beginPath(); c.arc(128, 128, 46, 0, 7); c.fill(); });
  const white = ctx.stream.share(shiny('#fdf6ea', { roughness: 0.18, emissive: new Color('#6a5a48'), emissiveIntensity: 0.6 })), irisM = ctx.stream.share(new MeshBasicMaterial({ map: iris })), lidM = ctx.stream.share(matte('#ecc4b0', { side: DoubleSide })), glint = ctx.stream.share(glow('#ffffff', 2.4));
  const balls: Group[] = [], lids: Mesh[] = []; for (const e of eyes) {
    const b = new Group(); b.position.copy(e); const s = new Mesh(new SphereGeometry(EYE.r, 28, 18), white), i = new Mesh(new SphereGeometry(EYE.r + 0.06, 24, 8, 0, Math.PI * 2, 0, 0.56), irisM); i.geometry.rotateX(Math.PI / 2); { const p = i.geometry.getAttribute('position'), uv = i.geometry.getAttribute('uv'), R = Math.sin(0.56) * (EYE.r + 0.06); for (let j = 0; j < p.count; j++) uv.setXY(j, 0.5 + (p.getX(j) / R) * 0.5, 0.5 + (p.getY(j) / R) * 0.5); }
    const q = new Mesh(new CircleGeometry(0.42, 12), glint); q.position.set(-1.1, 1.3, EYE.r * 0.945); q.rotation.set(-0.3, -0.25, 0); b.add(s, i, q); ctx.add(b); balls.push(b);
    const lid = new Mesh(new SphereGeometry(EYE.r + 0.32, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidM); lid.position.copy(e); lid.castShadow = true; ctx.add(lid); lids.push(lid);
    const lash = new Mesh(merge(Array.from({ length: 11 }, (_, n) => { const a = Math.PI * (0.12 + (0.76 * n) / 10); return beamGeo(V(Math.cos(a) * (EYE.r + 0.2), 0.1, Math.sin(a) * (EYE.r + 0.2)), V(Math.cos(a) * (EYE.r + 1.5), -0.5, Math.sin(a) * (EYE.r + 1.6)), 0.24, PAL.ink); })), steel); lid.add(lash);
  }
  // Inside: a long way up, planked with other people's floorboards.
  ctx.stream.region([CX, 70, CZ], 250, async (c) => {
    const g: BufferGeometry[] = [], solid: BufferGeometry[] = [], r = rng('inside'), step = 0.36, wood = ['#c99f78', '#b98a68', '#d9b48c', '#a77b62', PAL.cream, PAL.mint]; let n = 0;
    const quad = (y0: number, y1: number, color: string) => { const a = ramp(y0, 0), b = ramp(y0, 1), d = ramp(y1, 0), e = ramp(y1, 1), P: number[] = []; const t = (...v: Vector3[]) => v.forEach((q) => P.push(q.x, q.y, q.z)); t(a, b, e, a, e, d); const l = [a, b, e, d].map((q) => q.clone().setY(q.y - 0.3)); t(l[0], l[2], l[1], l[0], l[3], l[2], a, l[0], l[1], a, l[1], b, d, e, l[2], d, l[2], l[3], a, d, l[3], a, l[3], l[0], b, l[1], l[2], b, l[2], e); const q = new BufferGeometry(); q.setAttribute('position', new CylinderGeometry().getAttribute('position').clone()); q.setAttribute('position', new (q.getAttribute('position').constructor as new (a: Float32Array, n: number) => never)(new Float32Array(P), 3)); q.computeVertexNormals(); return paint(q, color); };
    for (let y = 1.6; y < TOP - step * 0.5; y += step) {
      g.push(quad(y, y + step + (n % 2 ? 0 : 0.02), wood[r.int(0, wood.length - 1)])); if (n % 4 === 0 && y < TOP - 1.6) { const a = ramp(y, 0.03), b = ramp(y + step * 4, 0.03); g.push(beamGeo(a, a.clone().setY(a.y + 1.1), 0.12, PAL.steel)); if (!(y > SEAT_Y - 3.4 && y < SEAT_Y + 1.2)) { g.push(beamGeo(a.clone().setY(a.y + 1.08), b.clone().setY(b.y + 1.08), 0.13, y % 40 < 3 ? PAL.signal : PAL.cream)); solid.push(beamGeo(a.clone().setY(a.y + 0.7), b.clone().setY(b.y + 0.7), 0.1, '#fff', 0.8)); } const o1 = ramp(y, 1); if (n % 12 === 0) { const [gx, gz] = girth(Math.min(y, 100)), d = Math.atan2(-(o1.z - CZ) / gz, (o1.x - CX) / gx); if (y < 96) g.push(beamGeo(o1.clone().setY(o1.y - 0.2), V(CX + Math.cos(d) * (gx - 1), y + 2.4, CZ - Math.sin(d) * (gz - 1)), 0.28, '#6b6f8c')); } } n++; if (n % 40 === 0) await ctx.breathe();
    }
    // The room in the chest: a round floor hung on cables, with one chair.
    const fl = at(drum(4.6, 0.4, '#d9b48c', 24), CX, SEAT_Y - 0.2, CZ + 1), gang = beamGeo(V(CX, SEAT_Y - 0.14, CZ + 4.5), ramp(SEAT_Y, 0.4).setY(SEAT_Y - 0.14), 3, '#c99f78', 0.28); g.push(fl, gang); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0; g.push(beamGeo(V(CX + Math.cos(a) * 4.4, SEAT_Y, CZ + 1 + Math.sin(a) * 4.4), V(CX + Math.cos(a) * 15, 86, CZ + Math.sin(a) * 7), 0.14, PAL.ink)); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; if (Math.abs(a - Math.PI / 2) < 0.5) continue; const p = V(CX + Math.cos(a) * 4.4, SEAT_Y, CZ + 1 + Math.sin(a) * 4.4); g.push(beamGeo(p, p.clone().setY(SEAT_Y + 1), 0.1, PAL.cream)); solid.push(at(rbox(1.75, 1.2, 0.1, 0.02, '#fff'), p.x, SEAT_Y + 0.6, p.z, Math.PI / 2 - a)); }
    { const x = CX, z = CZ + 2.4, y = SEAT_Y; g.push(at(rbox(1.15, 0.5, 1.05, 0.14, PAL.signal), x, y + 0.36, z), at(rbox(1.15, 1.15, 0.34, 0.14, PAL.signal), x, y + 0.95, z - 0.5, 0, 1, -0.12), at(rbox(0.26, 0.42, 1, 0.1, '#e8ac22'), x - 0.68, y + 0.66, z), at(rbox(0.26, 0.42, 1, 0.1, '#e8ac22'), x + 0.68, y + 0.66, z)); for (const [a, b] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]]) g.push(at(drum(0.07, 0.3, '#8a5a44', 6), x + a, y + 0.12, z + b)); g.push(tube([[x - 1.9, y, z - 0.6], [x - 1.9, y + 1.5, z - 0.6], [x - 1.6, y + 2, z - 0.4], [x - 1.2, y + 1.9, z - 0.1]], 0.05, PAL.brick), at(lathe([[0.1, 0.3], [0.38, 0], [0.34, 0]], 12, PAL.cream), x - 1.1, y + 1.62, z), at(rbox(0.7, 0.5, 0.7, 0.06, '#8a5a44'), x + 1.6, y + 0.3, z - 0.1), at(lathe([[0.02, 0], [0.13, 0.01], [0.16, 0.2], [0.14, 0.2]], 10, PAL.white), x + 1.55, y + 0.56, z)); }
    // The neck comes out in a gallery behind the face.
    const deck = 114; for (let i = 0; i < 26; i++) { const a = -0.35 + (i / 26) * (Math.PI + 0.7), p = (rr: number, da = 0) => V(CX + Math.cos(a + da) * rr, deck, CZ + 6 + Math.sin(a + da) * rr * 0.92); const q = p(10.2), d = Math.max(0.6, 4.6 - 0); g.push(at(rbox(1.75, 0.3, d, 0.05, wood[i % 4]), q.x, deck - 0.16, q.z, Math.PI / 2 - a)); }
    for (const e of eyes) { for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; g.push(beamGeo(V(e.x + Math.cos(a) * 3.6, e.y + Math.sin(a) * 3.6, e.z - 2.4), V(HEAD.x + (e.x - HEAD.x) * 0.5 + Math.cos(a) * 0.9, e.y + 6 + Math.sin(a) * 0.9, HEAD.z - 6), 0.09, i % 3 ? PAL.ink : PAL.brick)); } g.push(at(drum(1.5, 0.6, PAL.butter, 14), e.x, e.y, e.z - EYE.r - 0.1, 0, 1, Math.PI / 2)); }
    // The crown: a deck, a nest, and a weather vane.
    g.push(at(drum(7.4, 0.35, '#d9b48c', 26), CX, TOP - 0.12, CZ + 6 + 0, 0, 1)); g.pop(); for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283, q = V(CX + Math.cos(a) * 9.4, TOP, CZ + 6 + Math.sin(a) * 9.4); g.push(at(rbox(2.02, 0.3, 3.7, 0.05, wood[i % 4]), q.x, TOP - 0.16, q.z, Math.PI / 2 - a)); if (i % 2 === 0) { const e = (rr: number, da: number, y: number) => V(CX + Math.cos(a + da) * rr, y, CZ + 6 + Math.sin(a + da) * rr); g.push(beamGeo(e(11.1, 0, TOP), e(11.1, 0, TOP + 1.1), 0.12, PAL.steel), beamGeo(e(11.1, 0, TOP + 1.08), e(11.1, 0.42, TOP + 1.08), 0.12, PAL.cream)); solid.push(beamGeo(e(11.1, 0, TOP + 0.6), e(11.1, 0.42, TOP + 0.6), 0.12, '#fff', 1)); } }
    for (let i = 0; i < 9; i++) { const a = 3.5 + i * 0.3, b = V(CX + Math.cos(a) * 11.6, TOP - 1, CZ + 6 + Math.sin(a) * 11.6); g.push(tube([b, b.clone().add(V(Math.cos(a) * 2, 4 + i % 3, Math.sin(a) * 2)), b.clone().add(V(Math.cos(a) * 5.5, 6 + (i % 3) * 1.4, Math.sin(a) * 5.5))], 0.13, PAL.steel, 5, 8), at(new SphereGeometry(0.42, 8, 6), b.x + Math.cos(a) * 5.5, TOP + 5 + (i % 3) * 1.4, b.z + Math.sin(a) * 5.5)); }
    { const p = NEST, tw: BufferGeometry[] = []; for (let i = 0; i < 46; i++) { const a = r() * 6.283, y = r.range(0, 0.4), R = 0.7 + y * 0.5; tw.push(beamGeo(V(p[0] + Math.cos(a) * R, p[1] + y, p[2] + Math.sin(a) * R), V(p[0] + Math.cos(a + r.range(0.5, 1)) * R, p[1] + y + r.range(-0.08, 0.1), p[2] + Math.sin(a + 0.8) * R), 0.045, r.pick([PAL.steel, PAL.butter, PAL.brick]))); } for (let i = 0; i < 3; i++) tw.push(at(paint(new SphereGeometry(0.2, 10, 8), PAL.powder), p[0] + (i - 1) * 0.3, p[1] + 0.2, p[2] + (i % 2) * 0.2, 0, [1, 1.3, 1])); g.push(...tw); }
    await ctx.breathe(); const m = new Mesh(merge(g), steel); m.castShadow = m.receiveShadow = true; c.solid(m, { tag: 'wood' }); const inv = new Mesh(merge(solid), steel); inv.visible = false; c.solid(inv);
    // Shafts of light through the gaps, and one lamp by the chair.
    const rays = beam2('#ffd9a8', 0.05); const rg: BufferGeometry[] = []; for (let i = 0; i < 12; i++) { const y = r.range(18, 88), a = r.range(2.2, 4), [gx, gz] = girth(y), s = V(CX + Math.cos(a) * gx, y, CZ - Math.sin(a) * gz), e = V(CX + r.range(4, 22), y - r.range(8, 20), CZ + r.range(-8, 8)), q = new CylinderGeometry(0.7, 1.6, 1, 8, 1, true); q.translate(0, -0.5, 0); q.scale(1, s.distanceTo(e), 1); q.applyQuaternion(new Mesh().quaternion.setFromUnitVectors(V(0, -1, 0), e.clone().sub(s).normalize())); q.translate(s.x, s.y, s.z); rg.push(q); } c.group.add(new Mesh(merge(rg), rays));
    const bulb = new Mesh(new SphereGeometry(0.16, 10, 8), glow('#ffd58a', 5)); bulb.position.set(CX - 1.1, SEAT_Y + 1.6, CZ + 2.4); c.group.add(bulb); const pl = new PointLight('#ffc27a', 260, 46, 1.7); pl.position.set(CX, SEAT_Y + 6, CZ); c.group.add(pl);
  });
  ctx.env.zone([CX, 56, CZ], 62, 44, { ambient: 1.15, fog: 0.0008, sunGlow: 0.6, bloom: 0.6 });

  let blink = 3, lid = story.eyes ? 0 : 1, fillT = story.seated ? 1 : 0, wasSeated = story.seated, looking = 0; const aim = V(0, 0, 0), want = V(0, 0, 0), tmp = V(0, 0, 0);
  story.watch((s) => { if (s.seated && !wasSeated) { wasSeated = true; fillT = 0.001; } if (s.seated) ctx.env.to(MORNING, looking ? 14 : 0.1); });
  // The third part is you.
  const seat = V(...CHAIR), stand = V(CX, SEAT_Y + 0.05, CZ + 4.6); let seated = 0;
  ctx.interact({ at: V(CX, SEAT_Y + 1, CZ + 2.6), radius: 3.6, label: () => (seated ? 'Stand up' : 'Sit down'), use() {
    const p = ctx.player; if (seated) { seated = 0; p.frozen = false; p.teleport(stand, [CX, SEAT_Y + 1.6, CZ + 40]); return; }
    seated = 1; looking = 1; p.teleport(V(CX, SEAT_Y - 0.25, CZ + 2.75), [CX - 0, SEAT_Y - 6, CZ + 120]); p.frozen = true;
    if (story.eyes && story.voice) { if (!story.seated) { ctx.hud.note('Parts outstanding: none.'); story.deliver('seated'); bloom(); } ctx.secret('seat', 'You are somebody'); } else ctx.hud.note(story.eyes || story.voice ? 'It fits you. One other part is still outstanding.' : 'It fits you. The eyes and the voice are still outstanding.');
  } });
  const bloom = () => { const A = ctx.audio, t = A.now; [40, 47, 52, 55, 59, 64, 67, 74, 71].forEach((n, i) => A.fm(440 * 2 ** ((n - 69) / 12), { at: t + i * 0.22, dur: 6, gain: 0.09, ratio: 1, index: 1.2, reverb: 0.8 })); A.hit({ at: t, cutoff: 90, dur: 2.4, gain: 0.5, filter: 'lowpass' }); };
  ctx.interact({ at: V(NEST[0], NEST[1] + 0.4, NEST[2]), radius: 3, label: 'Look in the nest', use() { ctx.secret('crown', 'Something else moved in first'); ctx.hud.note('Three blue eggs, in a nest of paperclips.'); } });

  const pathUp = (y0: number, y1: number): P3[] => { const o: P3[] = []; for (let y = y0; y < y1; y += 1.05) { const p = ramp(y, 0.52); o.push([p.x, p.y + 0.05, p.z]); } return o; };
  const p1 = ramp(24, 0.5), g = (x: number, z: number, u = 0.1): P3 => [x, height(x, z) + u, z];
  const tour: TourStop[] = [
    { name: 'at its feet', at: g(-52, -248), look: [-50, 84, -400], via: 'jump' }, { name: 'open hand', at: g(-24, -222), look: [2, 14, -262] },
    { name: 'belly', at: [CX + 4, 1.4, CZ + 8], look: [CX - 6, 62, CZ - 6], path: [g(-38, -300), g(-42, -330), g(-44, -348), g(-49, -372)] },
    { name: 'ribs', at: [p1.x, p1.y + 0.1, p1.z], look: [CX, 58, CZ], path: [g(CX + 8, CZ + 12, 0.4), ...pathUp(1.9, 24)] },
    { name: 'the chair', at: [CX, SEAT_Y + 0.1, CZ + 5], look: [-20, 30, -240], path: pathUp(24, SEAT_Y + 0.2) },
    { name: 'behind the eyes', at: (() => { const p = ramp(114.2, 0.6); return [p.x, p.y + 0.1, p.z] as P3; })(), look: [HEAD.x + 4, 127, -390], via: 'jump' }, { name: 'crown', at: [CX, TOP + 0.1, CZ + 15.4], look: [-10, 40, -140], path: [...pathUp(114.4, TOP - 0.4), [CX + 6, TOP, CZ + 13]] },
  ];
  return { tour, update(dt, t, p) {
    lid = damp(lid, story.eyes ? 0 : 1, 0.5, dt); if ((blink -= dt) < 0) blink = 3 + (Math.sin(t * 7.7) + 1) * 3; const bl = story.eyes ? 1 - Math.min(1, Math.abs(blink - 0.18) / 0.18) : 0, close = Math.max(lid, bl);
    want.copy(p); if (p.distanceTo(HEAD) < 30) want.set(0, 20, -160); aim.lerp(want, 1 - Math.exp(-1.8 * dt));
    for (let i = 0; i < 2; i++) { const e = eyes[i]; tmp.copy(aim).sub(e); const yaw = clamp(Math.atan2(tmp.x, tmp.z), -0.62, 0.62), pit = clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.5, 0.4); balls[i].rotation.set(-pit, yaw, 0, 'YXZ'); lids[i].rotation.x = -0.62 + close * 1.5 + Math.max(0, -pit) * 0.45 * (1 - close); }
    if (fillT > 0) { fillT = Math.min(1, fillT + dt / 12); for (let i = 0; i < later.length; i++) { const f = smooth(i * 0.15, i * 0.15 + 0.25, fillT), m = later[i]; m.visible = f > 0; m.scale.setScalar(1 + (1 - f) * 0.05); m.position.copy(centre[['body', 'head', 'legs', 'armA', 'armB'][i]]).multiplyScalar(-(1 - f) * 0.05); } }
  } };
}
export const NEST: P3 = [CX - 8.6, TOP + 0.05, CZ + 9];
/** What the sky does when the last part arrives. */
export const MORNING = { zenith: '#4f8fd6', horizon: '#ffe3b4', sunAzimuth: 128, sunElevation: 24, sunColor: '#fff0c8', sunIntensity: 3.9, clouds: 0.28, cloudColor: '#ffffff', cloudShade: '#c9b8d8', fog: 0.0007, groundLight: '#f0bfa0', ambient: 1.15, saturation: 1.08 } as const;
