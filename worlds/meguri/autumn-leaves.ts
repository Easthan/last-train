/** The bell's answer: a wave through every tree, leaves that leap up as it passes, and, once a ticket has gone into the bronze, a stair of leaves. */
import { DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3, type BufferGeometry, BufferAttribute, BufferGeometry as BG } from 'three';
import { type V3 } from '../../src/core';
import type { Collider } from '../../src/core/physics';
import { CX, CZ, ground, P, xz } from './layout';
import { curve, U } from './look';
import { leafShape } from './autumn-parts';
import type { Stage } from './years';

const HOLD = 46, FORM = 9, FALL = 15, WIDE = 3.4;
export interface BellSong { ring(ticket: boolean): void; busy(): boolean; stair: { points: Vector3[]; time(): number } }
/** gate: where the stair starts (bell-room balcony), dir: which way it leaves. */
export function makeSong(s: Stage, gate: Vector3, dir: Vector3, open: (on: boolean) => void): BellSong {
  const hi = s.ctx.quality === 'high', R = s.rnd, A = s.ctx.audio;
  // The way: out from the bell room, over the railway, a slow double bend, and in to the rim of the summit.
  const [ex, ez] = xz(225, 47), end: V3 = [ex, ground(ex, ez) + 0.12, ez], way = (d: number, r: number): V3 => { const [x, z] = xz(d, r); return [x, 0, z]; };
  const ctl: V3[] = [[gate.x, 0, gate.z], [gate.x + dir.x * 12, 0, gate.z + dir.z * 12], way(218.5, 212), way(217, 178), way(224, 146), way(233, 114), way(232, 82), [ex, 0, ez]]; const c = curve(ctl, 9), len = [0]; for (let i = 1; i < c.length; i++) len.push(len[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][2] - c[i - 1][2]));
  const L = len[len.length - 1], N = Math.round(L / 0.92), pts: Vector3[] = [], side: Vector3[] = []; let j = 0; for (let i = 0; i <= N; i++) { const d = (i / N) * L; while (j < len.length - 2 && len[j + 1] < d) j++; const t = (d - len[j]) / (len[j + 1] - len[j]), k = i / N, x = c[j][0] + (c[j + 1][0] - c[j][0]) * t, z = c[j][2] + (c[j + 1][2] - c[j][2]) * t; let y = gate.y + (end[1] - gate.y) * (k * 0.86 + 0.14 * k * k * (3 - 2 * k)); if (k > 0.8 && k < 0.985) y = Math.max(y, ground(x, z) + 0.5); pts.push(new Vector3(x, y, z)); }
  for (let i = 0; i <= N; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)]; side.push(new Vector3(b.z - a.z, 0, -(b.x - a.x)).normalize()); }
  // Something to stand on: a plain ramp in short pieces, let go one by one.
  const SEG = 6, cols: { c: Collider; k: number }[] = []; for (let i = 0; i < N; i += SEG) { const p: number[] = [], ix: number[] = [], e = Math.min(N, i + SEG), n = e - i; for (let q = i; q <= e; q++) for (const w of [-1, 1]) p.push(pts[q].x + side[q].x * w * WIDE * 0.56, pts[q].y, pts[q].z + side[q].z * w * WIDE * 0.56); for (let q = 0; q < n; q++) ix.push(q * 2, q * 2 + 2, q * 2 + 1, q * 2 + 1, q * 2 + 2, q * 2 + 3); const g = new BG(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); const col = s.ctx.physics.addGeometry(g, undefined, { tag: 'carpet' }); col.enabled = false; cols.push({ c: col, k: i / N }); s.onFree(() => s.ctx.physics.remove(col)); }
  // The leaves. Each has a place on the ground and a place in the stair.
  const n = hi ? 3300 : 1800, geo: BufferGeometry = leafShape('#ffffff', hi ? 7 : 5), im = new InstancedMesh(geo, undefined, n), home = new Float32Array(n * 3), goal = new Float32Array(n * 3), seed = new Float32Array(n * 4), I = new Matrix4(), per = n / N;
  for (let i = 0; i < n; i++) { im.setMatrixAt(i, I); const q = Math.min(N - 1, Math.floor(i / per)), f = i / per - q, edge = R() < 0.24, w = edge ? (R() < 0.5 ? -1 : 1) * (0.94 + 0.12 * R()) : ((f * 2.0 + R() * 0.45) % 1) * 2 - 1, b = R() * 0.92, a = pts[q], z = side[q]; goal[i * 3] = a.x + z.x * w * WIDE / 2 - z.z * b * 0.9; goal[i * 3 + 1] = a.y + (edge ? 0.12 + R() * 0.16 : 0.03 * R()) + b * 0.12; goal[i * 3 + 2] = a.z + z.z * w * WIDE / 2 + z.x * b * 0.9;
    const near = R() < 0.35, [hx, hz] = near ? xz(225 + (R() - 0.5) * 9, 246 + (R() - 0.5) * 40) : xz(225 + (R() - 0.5) * 62, 100 + R() * 240); home.set([hx, ground(hx, hz) + R() * (near ? 1 : 4), hz], i * 3); seed.set([q / N, R(), edge ? 1 : 0, Math.atan2(z.z, z.x) + (R() - 0.5) * 2.2], i * 4); }
  geo.setAttribute('aHome', new InstancedBufferAttribute(home, 3)); geo.setAttribute('aGoal', new InstancedBufferAttribute(goal, 3)); geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
  const u = { uBurst: { value: -1 }, uStair: { value: -1 }, uC: { value: gate.clone() }, uTire: { value: 0 }, uT: U.uT, uBig: { value: hi ? 1 : 1.55 } }, m = new MeshBasicMaterial({ side: DoubleSide });
  m.onBeforeCompile = (h) => { Object.assign(h.uniforms, u); h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aHome, aGoal; attribute vec4 aSeed; uniform float uBurst, uStair, uT, uTire, uBig; uniform vec3 uC; varying vec3 vLeaf;
      mat3 lr(vec3 a){ vec3 s=sin(a), c=cos(a); return mat3(c.y,0.,-s.y, 0.,1.,0., s.y,0.,c.y) * mat3(1.,0.,0., 0.,c.x,s.x, 0.,-s.x,c.x) * mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.); }`)
    .replace('#include <begin_vertex>', `float r1 = aSeed.y, r2 = fract(r1*17.31), r3 = fract(r1*91.7), d = length(aHome.xz - uC.xz);
      float b = uBurst < 0. ? -1. : uBurst - d/60.; float size = 0.; vec3 pos = aHome, spin = vec3(uT*(1.+r1*3.)+r2*40., uT*(1.3+r3)+r1*30., uT*r2*2.);
      if (b > 0.) { pos.y += (5.+17.*r1)*(1.-exp(-b*1.5)) - b*b*.32; float t2 = b*(.6+r2); pos.xz += normalize(aHome.xz-uC.xz+.01)*(5.*(1.-exp(-b)))+vec2(sin(t2*2.+r3*20.),cos(t2*1.7+r1*20.))*(1.+b*.7); size = smoothstep(0.,.35,b)*(1.-smoothstep(6.,9.,b))*(.35+.4*r3); }
      float glow = .0;
      if (uStair >= 0.) { float k = (uStair - 1.2 - aSeed.x*${FORM.toFixed(1)} - r2*1.1)/1.5; float e = clamp(k,0.,1.); e = e*e*(3.-2.*e); float f = uStair - ${HOLD.toFixed(1)} - aSeed.x*${FALL.toFixed(1)} - r3*.8;
        vec3 fly = pos; float sw = (1.-e)*e*4.; fly.xz += vec2(sin(r1*30.+uStair*3.), cos(r2*30.+uStair*3.))*sw*5.; vec3 to = aGoal; to.y += .035*sin(uT*2.2+aSeed.x*90.) + uTire*.22*sin(uT*13.+r1*60.)*aSeed.z;
        pos = mix(fly, to, e); vec3 lie = vec3(-1.5708+(r2-.5)*.34+(aSeed.z)*(.5+.35*sin(uT*1.6+r1*20.)), aSeed.w, r3*6.28); lie += uTire*.25*sin(uT*11.+vec3(r1,r2,r3)*50.); spin = mix(spin, lie, step(.98,e)+(1.-step(.98,e))*e*e); size = max(size, step(.0,k)*mix(.55,(aSeed.z>.5?.62:0.98)*uBig,e)); glow = e;
        if (f > 0.) { pos.y -= f*(1.4+r1) + f*f*.5; pos.xz += vec2(sin(f*2.+r1*20.),cos(f*1.7+r2*20.))*f*.9; spin += f*vec3(2.,1.4,1.7)*r2*2.; size *= 1.-smoothstep(5.,8.,f); glow *= 1.-smoothstep(0.,2.5,f); } }
      vec3 transformed = lr(spin)*(position*size) + pos;
      vec3 cA = mix(vec3(.62,.05,.03), vec3(.95,.24,.04), r2), cB = mix(vec3(.72,.12,.03), vec3(1.05,.50,.10), r3); float pulse = .5+.5*sin(uT*1.4 - aSeed.x*70.);
      vLeaf = mix(cA, cB*(.72+.5*pulse), glow) + glow*aSeed.z*vec3(.75,.36,.06)*(.6+.8*pulse); vLeaf *= .82+.3*color.r + position.z*2.;`);
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\n#ifndef USE_COLOR\nattribute vec3 color;\n#endif'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('#include <color_fragment>', 'diffuseColor.rgb = vLeaf;'); }; m.customProgramCacheKey = () => 'meg-song';
  im.material = m; im.frustumCulled = false; im.visible = false; im.name = 'bell leaves'; s.add(im);
  let t = -1, st = -1, warned = false, said = false; const p = s.ctx.player;
  const down = () => { open(false); st = -1; u.uStair.value = -1; for (const c of cols) c.c.enabled = false; };
  s.onFree(() => { U.uGust.value.set(0, 0, 0, 0); }); void CX; void CZ; void P;
  s.onTick((dt) => {
    if (t >= 0) { t += dt; u.uBurst.value = t; U.uGust.value.set(gate.x, gate.z, t * 60, t < 9 ? Math.exp(-t * 0.28) * 1.25 : 0); if (t > 16 && st < 0) { t = -1; u.uBurst.value = -1; im.visible = false; } }
    if (st >= 0) { st += dt; u.uStair.value = st; for (const c of cols) c.c.enabled = st > 2.2 + c.k * FORM && st < HOLD + 0.5 + c.k * FALL; u.uTire.value = Math.min(1, Math.max(0, (st - HOLD + 9) / 8));
      if (st > HOLD - 9 && !warned) { warned = true; if (near()) { s.ctx.hud.note('The leaves are tiring. Up, quickly.'); for (let i = 0; i < 5; i++) A.fm(740 - i * 90, { at: A.now + i * 0.16, dur: 1.2, gain: 0.05, ratio: 2.76, reverb: 0.7 }); } }
      if (near()) { const i = closest(); if (i > N * 0.45) { s.ctx.secret('stair', 'The stair of leaves'); if (!said) { said = true; s.ctx.hud.note('Everything that fell, once, going back up.'); } } }
      // Falling off is soft: the leaves come too.
      if (!p.grounded && p.velocity.y < -6.5 && lateral() < 26) p.velocity.y = -6.5; if (st > HOLD + FALL + 9) down(); }
  });
  const closest = () => { let b = 0, bd = 1e9; for (let i = 0; i <= N; i += 3) { const d = pts[i].distanceToSquared(p.position); if (d < bd) { bd = d; b = i; } } return b; }, near = () => { const i = closest(); return pts[i].distanceTo(p.position) < 5; }, lateral = () => { const q = pts[closest()]; return Math.hypot(q.x - p.position.x, q.z - p.position.z); };
  return { busy: () => t >= 0 && t < 5, stair: { points: pts, time: () => st }, ring(ticket) {
    t = 0; im.visible = true; const a = A.now, to = A.sfx; // A low bell: hum, prime, tierce, and slow beating between twins.
    for (const [f, g, d, r, ix] of [[58, 0.34, 15, 1, 0.4], [58.7, 0.2, 14, 1, 0.3], [116.4, 0.26, 10, 1.4, 1.4], [139, 0.16, 8, 2.02, 1.1], [175.5, 0.11, 6, 2.76, 1.6], [234, 0.08, 4.5, 1.51, 2], [351, 0.045, 3, 2.3, 2.4]]) A.fm(f, { at: a, dur: d, gain: g, ratio: r, index: ix, reverb: 1, to }); A.hit({ dur: 0.18, gain: 0.35, cutoff: 260, filter: 'lowpass', reverb: 0.6 }); A.hit({ at: a + 0.3, dur: 5, attack: 1.6, gain: 0.13, cutoff: 1500, q: 0.4, reverb: 0.3 });
    if (ticket) { for (const [i, f] of [311.1, 392, 466.2, 587.3].entries()) for (const k of [0, 1]) A.note(f * (k ? 1.004 : 0.985), { at: a + 0.55 + i * 0.03, dur: 2.6, attack: 0.5, release: 2.2, gain: 0.055, type: k ? 'triangle' : 'sawtooth', cutoff: 1500, glide: f * 1.006, reverb: 1, to }); st = 0; warned = said = false; open(true); for (let i = 0; i < 16; i++) A.fm(220 * Math.pow(2, [0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5)), { at: a + 2 + i * 0.5, dur: 2.2, gain: 0.04, ratio: 2, index: 1.2, reverb: 0.9, to }); }
  } };
}
