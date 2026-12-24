/** The Drowned Tower: walk the hour back, and the sand lifts you up the inside of it. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshLambertMaterial, PointLight, SphereGeometry, TorusGeometry, Vector2, Vector3, MeshBasicMaterial, AdditiveBlending } from 'three';
import { at, clamp, glow, lerp, merge, paint, smooth, type TourStop } from '../../src/core';
import { BOWL, HELD, NAVE, sandU } from './layout';
import type { HH } from './kit';
import { BRASS, brassMat, blueMat, column, DARKBRASS, gear, handGeo, IVORY, ROSE, VERDIGRIS, wheels } from './parts';
import { fallGeo, hash1, helix, ringWall, stoneMat, Far } from './glass-kit';
import { reliefTexture } from './glass-reliefs';

export const TOP = 44, LAND = -7, N0 = -Math.PI / 2;
const X = NAVE.x, Z = NAVE.z, RI = NAVE.r, FALL = { a: -0.62, r: 20.6 };
const fallAt = new Vector3(X + Math.cos(FALL.a) * FALL.r, 0, Z + Math.sin(FALL.a) * FALL.r);
export const raftY = (h: number) => sandU(h) - 1.5 + 0.38;

export async function buildTower(w: HH, fall: { m: import('three').ShaderMaterial }) {
  const { ctx, H } = w, far = new Far(), brass = brassMat(), stone = stoneMat(1.3, { flatShading: true }), smoothStone = stoneMat(0), G = new Group(); G.position.set(X, 0, Z); ctx.add(G);
  // ------------------------------------------------ the wall
  const n = 48, ys: number[] = [-52]; for (let y = -46; y < TOP; y += y < -8 ? 1.3 : 1.45) ys.push(y); ys.push(TOP);
  const rOut = (y: number) => 15 + 2.2 * smooth(-30, -50, y) + 0.5 * smooth(30, 44, y), row = (y: number) => { let j = 0; while (j < ys.length - 2 && ys[j + 1] <= y + 0.1) j++; return j; };
  const doorTop = row(-31), landRow = row(LAND + 0.4), wins: [number, number, number][] = [[24, 3, 3], [30, 8, 3], [18, 12, 3], [4, 7, 3], [44, 16, 2], [26, 17, 3], [10, 16, 3], [36, 18, 2]];
  const wr = (b: number) => landRow + (b - 4) * 2;
  const isWin = (k: number, j: number) => wins.some(([a, b, h]) => (k === a || k === a + 1) && j >= wr(b) && j < wr(b) + h * 2);
  // Openings: the great east door (sand lies in it), the north door on the landing, and the windows.
  const door = (k: number, j: number) => { const d = Math.min(k, n - k); return j >= 1 && (d <= 1 ? j < doorTop : false); }, open = (k: number, j: number) => door(k, j) || ((k === 36 || k === 35) && j >= landRow && j < landRow + 3) || isWin(k, j);
  const tide = (y: number) => smooth(-6, -12, y);
  const wall = ringWall(n, ys, () => RI, rOut, open, (k, j, inside) => { const y = (ys[j] + ys[j + 1]) / 2, v = hash1(k, j), band = j % 9 === 0; const c = band ? '#efd9b8' : inside ? (v > 0.7 ? '#cc8a6a' : v > 0.3 ? '#d09070' : '#d4987a') : v > 0.72 ? '#cd8462' : v > 0.34 ? '#cb7c5a' : '#d18c6a'; return [c, (0.93 + 0.11 * hash1(j, k)) * (1 + 0.16 * tide(y))]; });
  const wm = new Mesh(wall, stone); wm.castShadow = wm.receiveShadow = true; G.add(wm); ctx.physics.add(wm, { tag: 'stone' }); await ctx.breathe();
  // ------------------------------------------------ stairs: a short one within, a long one without
  const parts: BufferGeometry[] = [], solid = (g: BufferGeometry, tag = 'stone') => { const m = new Mesh(g); m.position.set(X, 0, Z); m.updateMatrixWorld(); ctx.track(g); return ctx.physics.addGeometry(g, m.matrixWorld, { tag }); };
  const inner = helix(10.3, RI + 0.1, N0 + 0.3, N0 + 1.95, LAND, LAND - 8.6, [IVORY, '#e2c39c'], 'none'), outer = helix(14.6, 17.9, N0 - 0.2, N0 - Math.PI * 2.5, LAND, TOP, [IVORY, '#e0a883'], 'out');
  parts.push(inner.steps, outer.steps); solid(inner.ramp); solid(outer.ramp); 
  const flat = (r0: number, r1: number, a0: number, a1: number, y: number, kerb: 'out' | 'none') => { const h = helix(r0, r1, a0, a1, y - 0.001, y, [IVORY, IVORY], kerb); parts.push(h.steps); solid(h.ramp); };
  flat(10.3, 15.2, N0 + 0.34, N0 - 0.34, LAND, 'none'); flat(14.6, 17.9, N0 + 0.26, N0 - 0.24, LAND, 'out');
  // End wall of the outer landing, so that nobody walks off it blind.
  const cap = at(new BoxGeometry(3.2, 1.7, 0.3), Math.cos(N0 + 0.27) * 16.3, LAND + 0.2, Math.sin(N0 + 0.27) * 16.3, -(N0 + 0.27)); solid(cap.clone()); parts.push(paint(cap, '#d98f6c'));
  // Corbels under the outer stair.
  const turns = Math.PI * 2.5 - 0.2; for (let i = 1; i < 46; i++) { const f = i / 46, a = N0 - 0.2 - turns * f, y = lerp(LAND, TOP, f) - 1.3; parts.push(paint(at(new CylinderGeometry(0.62, 0.12, 2.6, 6), Math.cos(a) * 15.9, y - 0.4, Math.sin(a) * 15.9, 0, [1.4, 1, 1]), i % 2 ? '#c67c5c' : IVORY)); }
  // Cornices, buttress shafts, the frame of the great door, sills.
  const ringY = (y: number, r: number, h: number, c: string) => parts.push(paint(at(new TorusGeometry(r, h, 6, 64), 0, y, 0, 0, [1, 1, 1], Math.PI / 2), c));
  ringY(-28, 15.4, 0.55, IVORY); ringY(-10.5, 15.1, 0.7, IVORY); ringY(TOP - 1.4, 15.8, 0.8, IVORY); ringY(TOP - 4, 15.4, 0.4, BRASS); for (const y of [-29.6, -19.9, -10]) ringY(y, RI - 0.1, 0.34, y === -19.5 ? BRASS : IVORY);
  for (const s of [-1, 1]) { const a = s * 0.262; parts.push(at(column(1.15, 17.5, '#d98f6c', 12), Math.cos(a) * 17.2, -47.5, Math.sin(a) * 17.2)); }
  for (let i = 0; i < 11; i++) { const t = ((i + 0.5) / 11) * Math.PI, a = Math.cos(t) * 0.262; parts.push(paint(at(new BoxGeometry(2.6, 1.7, 1.45), Math.cos(a) * 16, -29.9 + Math.sin(t) * 4.6, Math.sin(a) * 16, -a, 1, Math.PI / 2 - t), i % 2 ? '#e2a883' : IVORY)); }
  parts.push(paint(at(new CylinderGeometry(4, 4, 0.8, 28, 1, false, 0, Math.PI), 15.4, -30, 0, 0, 1, 0, Math.PI / 2), '#f0dcb8')); for (let i = 0; i < 7; i++) { const t = ((i + 0.5) / 7) * Math.PI; parts.push(paint(at(new BoxGeometry(0.3, 0.28, 3), 15.95, -30 + Math.sin(t) * 2.4, Math.cos(t) * 2.4, 0, 1, -t), BRASS)); } parts.push(paint(at(new BoxGeometry(2.2, 0.8, 9.4), 15.9, -30.3, 0), IVORY));
  for (const [k, b, h] of wins) { const a = ((k + 0.5) / n) * Math.PI * 2, y0 = ys[wr(b)], y1 = ys[wr(b) + h * 2]; for (const y of [y0 - 0.2, y1 + 0.2]) parts.push(paint(at(new BoxGeometry(1.2, 0.6, 4.6), Math.cos(a) * 15.4, y, Math.sin(a) * 15.4, -a), IVORY)); }
  await ctx.breathe();
  // ------------------------------------------------ lantern room
  const deckG = paint(new CylinderGeometry(15.7, 15.2, 0.9, 64, 1).translate(0, TOP - 0.45, 0), (p, nn, c) => { const r = Math.hypot(p.x, p.z); c.set(nn.y > 0.5 ? (r > 14 ? IVORY : '#d98f6c') : ROSE); }), inlay = [3.2, 7, 11.4].map((r) => paint(at(new TorusGeometry(r, 0.1, 4, 64), 0, TOP + 0.03, 0, 0, [1, 1, 0.5], Math.PI / 2), BRASS));
  solid(new CylinderGeometry(15.7, 15.2, 0.9, 40).translate(0, TOP - 0.45, 0)); parts.push(deckG, ...inlay); flat(14.8, 17.9, N0 - Math.PI * 2.5 + 0.02, N0 - Math.PI * 2.5 - 0.3, TOP, 'out');
  const gaps: [number, number][] = [[Math.PI, 0.17], [FALL.a, 0.12]], arc = (a: number, b: number) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; if (gaps.some(([g, d]) => arc(a, g) < d)) continue; if (i % 2 === 0) parts.push(paint(at(new LatheGeometry([[0.2, 0], [0.1, 0.2], [0.24, 0.5], [0.1, 0.85], [0.18, 1]].map(([p, q]) => new Vector2(p, q)), 7), Math.cos(a) * 15.2, TOP, Math.sin(a) * 15.2), IVORY)); parts.push(paint(at(new BoxGeometry(0.42, 0.16, 1.56), Math.cos(a) * 15.2, TOP + 1.05, Math.sin(a) * 15.2, -a), '#d98f6c')); solid(at(new BoxGeometry(0.3, 1.2, 1.6), Math.cos(a) * 15.2, TOP + 0.6, Math.sin(a) * 15.2, -a)); }
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; parts.push(at(column(0.75, 11, i % 2 ? '#d98f6c' : ROSE, 10), Math.cos(a) * 12.6, TOP, Math.sin(a) * 12.6)); solid(at(new CylinderGeometry(0.75, 0.75, 6, 8), Math.cos(a) * 12.6, TOP + 3, Math.sin(a) * 12.6)); }
  const lat = (pts: number[][], seg = 32) => new LatheGeometry(pts.map(([a, b]) => new Vector2(a, b)), seg);
  const dome = paint(lat([[14.6, 10.6], [14.9, 11.6], [13.6, 12.2], [13.4, 13.4], [12.6, 16], [10.6, 19], [7.4, 21.4], [3.6, 23], [2.6, 23.4], [2.4, 25.6], [3.3, 26], [2.2, 27.6], [0.7, 30], [0.4, 37], [0, 38]], 48), (p, _n, c) => { const a = Math.atan2(p.z, p.x), rib = Math.cos(a * 16) > 0.75; c.set(p.y < 12.4 ? IVORY : p.y > 25.6 ? BRASS : rib ? '#d8b36a' : VERDIGRIS).multiplyScalar(0.92 + 0.1 * Math.sin(p.y * 2)); }).translate(0, TOP, 0); parts.push(dome);
  parts.push(paint(lat([[12.6, 11.2], [11, 14.6], [8, 17.6], [3, 20], [0, 20.4]], 32).translate(0, TOP, 0), (p, _n, c) => c.set(p.y > TOP + 16 ? '#c8963e' : '#8f4a3c')));
  const tm = new Mesh(merge(parts), smoothStone); tm.castShadow = tm.receiveShadow = true; G.add(tm); await ctx.breathe();
  // ------------------------------------------------ dials and wheels, all turning with the hour
  const dials: [number, number][] = [[0.0, 35], [N0 + 0.01, 17.5], [Math.PI, 25], [Math.PI / 2, 29]], dg: BufferGeometry[] = [];
  for (const [a, y] of dials) { const face = paint(new CylinderGeometry(4.6, 4.6, 0.5, 48).rotateX(Math.PI / 2), IVORY), rim = paint(new TorusGeometry(4.7, 0.42, 8, 48).translate(0, 0, 0.2), BRASS), tk: BufferGeometry[] = []; for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; tk.push(paint(at(new BoxGeometry(i % 6 ? 0.14 : 0.34, i % 6 ? 0.6 : 1.1, 0.12), Math.sin(t) * 3.8, Math.cos(t) * 3.8, 0.28, 0, 1, 0, -t), '#3a2a3c')); } const f = merge([face, rim, ...tk]); f.rotateY(Math.PI / 2 - a); f.translate(Math.cos(a) * 15.5, y, Math.sin(a) * 15.5); dg.push(f); }
  // The weights in the shaft go down as the day goes on; their chains, the raft's guide rods, brackets.
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2; dg.push(paint(at(new CylinderGeometry(0.13, 0.13, TOP + 46, 6), Math.cos(a) * 12.4, (TOP - 46) / 2, Math.sin(a) * 12.4), DARKBRASS)); }
  const bm = new Mesh(merge(dg), brass); bm.receiveShadow = true; G.add(bm);
  const radial = (a: number, y: number, r = 16.1): { at: [number, number, number]; axis: [number, number, number] } => ({ at: [Math.cos(a) * r, y, Math.sin(a) * r], axis: [Math.cos(a), 0, Math.sin(a)] });
  const hands = wheels(H, handGeo(3.9, 0.5, 0.3), dials.map(([a, y]) => ({ ...radial(a, y, 16.2), rate: -1, phase: Math.PI })), blueMat()); G.add(hands);
  const big = gear(6, 36, 0.9, { spokes: 6, style: 'crescent' }), tooth = (Math.PI * 2) / 36;
  const wl = [{ ...radial(-0.72, -18, 16.6), rate: 5, phase: 0 }, { ...radial(0.62, -18, 16.6), rate: -5, phase: tooth / 2 }, { ...radial(2.2, -20, 16.4), rate: 4 }, { ...radial(2.9, -21, 16.4), rate: -4, phase: tooth / 2 }, { ...radial(-2.2, -20, 16.4), rate: 4 }];
  for (const [y, r, s] of [[12, 4, 1], [21, 5, 0.85], [31, 3, 1.1], [38.5, 6, 0.8]] as const) wl.push({ at: [Math.cos(y) * r, y, Math.sin(y) * r], axis: [0, 1, 0.001], rate: y % 2 ? 6 : -6, s } as never, { at: [-Math.cos(y) * r * 1.3, y + 1.4, -Math.sin(y) * r * 1.3], axis: [0, 1, 0.001], rate: y % 2 ? -8 : 8, s: s * 0.72 } as never);
  const wm2 = wheels(H, big, wl, brassMat({ side: DoubleSide })); wm2.castShadow = hands.castShadow = false; G.add(wm2); far.add(X, Z, 700, bm); far.add(X, Z, 450, hands, wm2);
  // ------------------------------------------------ the raft
  const raft = new Group(); raft.position.set(0, raftY(H.h), 0); G.add(raft); const rp: BufferGeometry[] = [];
  for (let i = -8; i <= 8; i++) { const x = i * 1.1, L = Math.sqrt(9.4 * 9.4 - x * x) * 2; if (L > 1) rp.push(paint(at(new BoxGeometry(1.05, 0.34, L), x, -0.17 + 0.012 * (i % 2), 0), i % 3 === 0 ? '#8a5a3a' : i % 3 === 1 ? '#a4785a' : '#96694a')); }
  rp.push(paint(at(new TorusGeometry(9.35, 0.24, 8, 56), 0, -0.02, 0, 0, 1, Math.PI / 2), BRASS)); for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * 6.283; rp.push(paint(at(new CylinderGeometry(0.75, 0.75, 1.6, 10), Math.cos(a) * 8.4, -0.95, Math.sin(a) * 8.4, -a, 1, 0, Math.PI / 2), i % 2 ? VERDIGRIS : '#4f8577')); }
  const lamps: BufferGeometry[] = []; for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * 6.283, x = Math.cos(a) * 8.5, z = Math.sin(a) * 8.5; rp.push(paint(at(new CylinderGeometry(0.06, 0.11, 2.3, 6), x, 1.15, z), DARKBRASS), paint(at(new TorusGeometry(0.3, 0.045, 5, 14), x, 2.55, z, -a), BRASS)); lamps.push(at(new SphereGeometry(0.21, 10, 8), x, 2.55, z)); }
  const rm = new Mesh(merge(rp), smoothStone); rm.receiveShadow = rm.castShadow = true; rm.userData.noCollide = true; raft.add(rm); const lm = new Mesh(merge(lamps), glow('#ffc070', 2.2)); lm.userData.noCollide = true; raft.add(lm);
  const lampL = new PointLight('#ffb060', 0, 34, 1.3); lampL.position.y = 4; raft.add(lampL);
  const hit = new Mesh(new CylinderGeometry(9.5, 9.5, 0.5, 32).translate(0, -0.25, 0), new MeshBasicMaterial()); hit.visible = false; raft.add(hit); ctx.physics.add(hit, { moving: true, tag: 'wood' }); w.bars.add([0, 0.12, 0], { r: 4.1, parent: raft });
  // ------------------------------------------------ reliefs, light, trickling sand
  const pos: number[] = [], uv: number[] = [], nor: number[] = []; for (let band = 0; band < 4; band++) { const y0 = [-38.6, -29.2, -19, -9.4][band]; for (let k = 0; k < 8; k++) { const s = band * 2 + (k % 2), mid = ((k + 0.5) / 8) * Math.PI * 2; if (band === 0 && (k === 0 || k === 7)) continue; if (band === 3 && (k === 5 || k === 6)) continue; for (let i = 0; i < 6; i++) { const P = (t: number, v: number) => { const a = mid + (t - 0.5) * 0.64; pos.push(Math.cos(a) * 12.86, y0 + v * 8.2, Math.sin(a) * 12.86); nor.push(-Math.cos(a), 0, -Math.sin(a)); uv.push(((s % 4) + 0.004 + t * 0.992) / 4, 1 - (Math.floor(s / 4) + 1 - v) / 2); }; const a = i / 6, b = (i + 1) / 6; P(a, 0); P(b, 0); P(b, 1); P(a, 0); P(b, 1); P(a, 1); } } }
  const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); rg.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); rg.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); const tex = reliefTexture(), rel = new Mesh(rg, new MeshLambertMaterial({ map: tex, side: DoubleSide, emissive: '#ffb070', emissiveMap: tex, emissiveIntensity: 0.32 })); rel.receiveShadow = true; G.add(rel); await ctx.breathe();
  const beams: BufferGeometry[] = [], col: number[] = []; for (const [k, b, h] of wins) { const a = ((k + 0.5) / n) * Math.PI * 2, y0 = ys[wr(b)], y1 = ys[wr(b) + h * 2], c = Math.cos(a), s = Math.sin(a); for (const off of [-1.1, 0, 1.1]) { const g = new BufferGeometry(), A = [c * 13 - s * off, y1, s * 13 + c * off], B = [c * 13 - s * off, y0, s * 13 + c * off], D = [-c * 11 - s * off * 2.4, y0 - 22, -s * 11 + c * off * 2.4], E2 = [-c * 11 - s * off * 2.4, y1 - 15, -s * 11 + c * off * 2.4]; g.setAttribute('position', new BufferAttribute(new Float32Array([...A, ...B, ...D, ...A, ...D, ...E2]), 3)); beams.push(g); col.push(1, 1, 0, 1, 0, 0); } }
  const bp = new Float32Array(beams.length * 18), bc = new Float32Array(beams.length * 18); beams.forEach((g, i) => { bp.set(g.getAttribute('position').array as Float32Array, i * 18); for (let v = 0; v < 6; v++) bc.fill(col[i * 6 + v], i * 18 + v * 3, i * 18 + v * 3 + 3); g.dispose(); });
  const bg = new BufferGeometry(); bg.setAttribute('position', new BufferAttribute(bp, 3)); bg.setAttribute('color', new BufferAttribute(bc, 3)); const beamMat = new MeshBasicMaterial({ vertexColors: true, color: '#ffb060', transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }), bmM = new Mesh(bg, beamMat); (beamMat as unknown as { defines: object }).defines = { LT_ADDITIVE: '' }; G.add(bmM);
  // Sand trickles in at the windows, and pours from a trough under the dome: step into it and it carries you down.
  const f = [...fallGeo(fallAt.x - X, fallAt.z - Z, 1.5, TOP + 1.2, -47, 2)]; for (const [a, y, r] of [[2.3, 14, 0.45], [-1.0, 24, 0.35], [0.7, 8, 0.4], [3.9, 33, 0.3]]) f.push(...fallGeo(Math.cos(a) * 11.6, Math.sin(a) * 11.6, r, y, -46, 2.4)); const uvs = f.map((g) => g.index ? g.toNonIndexed() : g); let cnt = 0; for (const g of uvs) cnt += g.getAttribute('position').count; const fg = new BufferGeometry(); for (const [key, sz] of [['position', 3], ['uv', 2]] as const) { const arr = new Float32Array(cnt * sz); let o = 0; for (const g of uvs) { arr.set(g.getAttribute(key).array as Float32Array, o); o += g.getAttribute(key).count * sz; } fg.setAttribute(key, new BufferAttribute(arr, sz)); } [...f, ...uvs].forEach((g) => g.dispose()); const fm = new Mesh(fg, fall.m); fm.renderOrder = 5; G.add(fm);
  const tr: BufferGeometry[] = [paint(at(new BoxGeometry(7.4, 0.3, 2.6), 17.6, 0.02, 0), '#a9713c'), paint(at(new BoxGeometry(7.4, 0.75, 0.24), 17.6, 0.35, 1.35), BRASS), paint(at(new BoxGeometry(7.4, 0.75, 0.24), 17.6, 0.35, -1.35), BRASS), paint(at(new BoxGeometry(5.6, 0.36, 2.4), 16.9, 0.2, 0), '#e8b878')]; const trough = merge(tr); trough.rotateY(-FALL.a); trough.translate(0, TOP, 0); solid(trough.clone(), 'sand'); 
  far.add(X, Z, 130, raft, rel, bmM); far.add(X, Z, 600, fm);
  // ------------------------------------------------ the stay
  const S = new Vector3(0, TOP, -9.4), post = merge([paint(at(new CylinderGeometry(1.9, 2.3, 0.5, 24), S.x, S.y + 0.25, S.z), IVORY), ...[-1, 1].map((s) => paint(at(new BoxGeometry(0.4, 2.9, 1.5), s * 1.25, S.y + 1.8, S.z), DARKBRASS)), ...[-1, 1].map((s) => paint(at(new TorusGeometry(0.8, 0.16, 8, 24), s * 1.5, S.y + 2.3, S.z, Math.PI / 2), BRASS)), trough]);
  solid(new BoxGeometry(2.9, 3.4, 1.9).translate(S.x, S.y + 1.7, S.z)); const pm = new Mesh(post, brass); pm.castShadow = true; G.add(pm);
  const steel = blueMat(), drum = new Group(); drum.position.set(S.x, S.y + 2.3, S.z); G.add(drum); drum.add(new Mesh(merge([at(new CylinderGeometry(0.62, 0.62, 2, 20), 0, 0, 0, 0, 1, 0, Math.PI / 2), ...[-0.7, -0.35, 0, 0.35, 0.7].map((x) => at(new TorusGeometry(0.68, 0.1, 6, 20), x, 0, 0, Math.PI / 2))]), steel));
  const lever = new Group(); lever.position.set(S.x + 1.9, S.y + 1.3, S.z + 0.3); lever.add(new Mesh(merge([at(new CylinderGeometry(0.08, 0.12, 1.9, 8), 0, 0.95, 0), at(new SphereGeometry(0.2, 12, 8), 0, 1.95, 0)]), steel)); G.add(lever); far.add(X, Z, 130, pm, drum, lever);
  // The chain itself runs away over the canyon to the pivot the pendulum hangs from.
  const from = new Vector3(X, TOP + 3, Z - 10.6), to = new Vector3(BOWL.x, BOWL.pivotY + 4, BOWL.z + 5), seg = 110, cp = new Float32Array((seg + 1) * 4 * 3), ci: number[] = []; for (let i = 0; i <= seg; i++) for (let j = 0; j < 4; j++) { cp.set([i / seg, j * Math.PI / 2, 0], (i * 4 + j) * 3); if (i < seg) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4); ci.push(a, b, b + 4, a, b + 4, a + 4); } }
  const cg = new BufferGeometry(); cg.setAttribute('position', new BufferAttribute(cp, 3)); cg.setAttribute('normal', new BufferAttribute(cp.slice(), 3)); cg.setIndex(ci); const cu = { uFrom: { value: from }, uTo: { value: to }, uLoose: { value: 0 } }, cm = new MeshLambertMaterial({ color: '#2450d8', emissive: '#1c46d0', emissiveIntensity: 0.55, side: DoubleSide });
  cm.onBeforeCompile = (s) => { Object.assign(s.uniforms, cu); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uFrom, uTo; uniform float uLoose;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(cos(position.y), sin(position.y), 0.);').replace('#include <begin_vertex>', `float u = position.x, L = uLoose; vec3 transformed = mix(uFrom, uTo, u); transformed.y -= 26.*4.*u*(1.-u); float fr = 1.-u; transformed.z -= L*L*fr*560.; transformed.y += fr*(190.*L*(1.-L) - 330.*L*L) - sin(u*22. - L*14.)*9.*L*(1.-L)*2.; float link = .34 + .16*step(.5, fract(u*330.)); transformed += vec3(cos(position.y), sin(position.y), 0.)*link*(1.-L*L);`); }; cm.customProgramCacheKey = () => 'hh-stay';
  const chain = new Mesh(cg, cm); chain.frustumCulled = false; ctx.add(chain); let slack = w.loosened('sand') ? 1 : 0; chain.visible = slack < 1;
  ctx.interact({ at: new Vector3(X + S.x + 1.9, S.y + 2.4, Z + S.z + 0.4), radius: 3.4, label: 'Loosen the stay', enabled: () => !w.loosened('sand'), use: () => { w.loosen('sand'); ctx.audio.fm(55, { dur: 3.5, gain: 0.3, ratio: 1.41, index: 6, reverb: 0.7 }); ctx.audio.fm(82.4, { at: ctx.audio.now + 0.25, dur: 4, gain: 0.2, ratio: 2.76, index: 4, reverb: 0.8 }); } });
  // ------------------------------------------------ each frame
  const feet = ctx.player, ear = new Vector3(); ctx.audio.bed({ type: 'bandpass', cutoff: 2400, q: 0.4, gain: 0.5, to: ctx.audio.spot(() => ear.set(fallAt.x, clamp(ctx.focus.y, -40, TOP), fallAt.z), { ref: 5, max: 70, gain: 0.5 }) });
  const tick = (dt: number) => {
    far.tick(ctx.focus);
    raft.position.y = raftY(H.h); const q = feet.position, near = !feet.aboard && (q.x - X) ** 2 + (q.z - Z) ** 2 < 5000; lampL.intensity = near ? 16 * (1 - 0.45 * smooth(6, 8, H.h) * (1 - smooth(18, 20, H.h))) * (1 + 0.04 * Math.sin(ctx.time * 7)) : 0; const day = Math.max(0, smooth(4.6, 7, H.h) * (1 - smooth(18.9, 20, H.h))); beamMat.opacity = 0.035 + 0.13 * day;
    const p = feet.position, dx = p.x - fallAt.x, dz = p.z - fallAt.z; if (!feet.aboard && feet.velocity.y < -6 && dx * dx + dz * dz < 9 && p.y < TOP) { feet.velocity.y = Math.max(feet.velocity.y, -13); feet.velocity.x -= dx * dt * 6; feet.velocity.z -= dz * dt * 6; }
    if (w.loosened('sand') && slack < 1) { slack = Math.min(1, slack + dt / (3 + 5 * (1 - slack))); drum.rotation.x -= dt * 26 * (1 - slack); if (slack >= 1) chain.visible = false; } cu.uLoose.value = slack; lever.rotation.x = -0.7 + 1.5 * smooth(0, 0.12, slack);
  }; tick(0);
  const tour: TourStop[] = [
    { name: 'tower-door', at: [X + 27, sandU(HELD) + 0.5, Z + 3], look: [X, -30, Z], via: 'jump', before: () => H.set(HELD) },
    { name: 'tower-raft', at: [X + 5.6, raftY(HELD) + 0.3, Z + 4.5], look: [X - 9, -26, Z - 6], path: [[X + 17, sandU(HELD) - 1, Z], [X + 12, sandU(HELD) - 1, Z]] },
    { name: 'tower-lantern', at: [X - 6, TOP + 0.1, Z + 6], look: [X + 8, TOP + 8, Z - 60], via: 'jump' },
  ];
  return { tick, tour };
}
