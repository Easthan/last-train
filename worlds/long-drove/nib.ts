/** Nib, the calf. Follows you, flies beside the train, catches you when you fall, and has nothing growing on its back yet. */
import { Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { clamp, damp, smooth, type WorldContext } from '../../src/core';
import type { Kit } from './beast';
import { fromBuffer } from './herd';
import { Kine } from './kine';
import { hideMaterial } from './mats';
import { rails } from './ommer';
import { tree } from './flora';
import { Geo, mat, V } from './geo';
export type Foot = () => Vector3;
export function buildNib(kit: Kit) {
  const ctx: WorldContext = kit.ctx, low = ctx.quality === 'low', k = new Kine({ id: 'nib', len: 23, wide: 12.5, high: 2, deep: 4.6, seed: 5, relief: 0, hide: '#7f8fa8', belly: '#e9dccb', moss: '#9aa0a8', moss2: '#8a93a4', path: '#9aa0a8', song: '#fff0b8', roots: 0, eye: 1.05, fin: 11.5 }), h = hideMaterial('#fff0b8'), G = new Group(); h.U.uRow.value = 0.35; G.name = 'nib';
  const body = new Mesh(k.body(low ? 1.3 : 0.8, low), h.m); body.castShadow = true; G.add(body); const fins = [-1, 1].map((s) => { const f = new Mesh(k.fin(s), h.m), a = new Group(); a.position.set(s * k.joint.x, k.joint.y, k.joint.z); a.add(f); f.castShadow = true; G.add(a); return a; });
  const g = new Geo(); for (const s of [-1, 1]) g.tube([V(s * 1.5, k.top(s * 1.5, 7.6) - 0.2, 7.6), V(s * 2, 3, 7.4), V(s * 2.5, 3.9, 7.8)], [0.24, 0.18, 0.08], '#efe3c8', 6); const nubs = new Mesh(g.build(), kit.leaf); G.add(nubs);
  const tg = new Geo(), near = tree('coral', 1); fromBuffer(tg, near[0], mat(0, 0, 0, 0, 0.62)); for (let i = 0; i < 7; i++) { const s = tree('shrub', i % 2); fromBuffer(tg, s[0], mat(Math.sin(i * 2.4) * (1.2 + i * 0.16), 0, Math.cos(i * 2.4) * 2.6, i, 0.6)); s.forEach((q) => q.dispose()); } near.forEach((q) => q.dispose()); const sap = new Mesh(tg.build(), kit.leaf); sap.castShadow = true; sap.position.set(0, k.top(0, -1.5) - 0.05, -1.5); G.add(sap); ctx.add(G);
  const pos = V(-30, 20, 330), vel = V(0, 0, 0), q0 = new Quaternion(), want = new Vector3(), face = V(0, 0, 1), m = new Matrix4(), UP = V(0, 1, 0), tq = new Quaternion(); let grown = 0, beat = 0, joy = 0, railS = -1, sideK = -1, spin = 0;
  const all = rails.inn.length + rails.out.length, rp = (s: number, o = new Vector3()) => (s < rails.inn.length ? rails.inn.point(s, o) : rails.out.point(s - rails.inn.length, o)), rt = (s: number) => (s < rails.inn.length ? rails.inn.tangent(Math.max(0, s)) : rails.out.tangent(Math.min(rails.out.length, s - rails.inn.length)));
  interface Catch { a: Vector3; t: number; dur: number; to: Foot } let caught: Catch | null = null;
  const api = {
    group: G, planted: ctx.save.get<number>('seed', 0) === 2, pos, mode: 'follow' as 'follow' | 'catch' | 'ride' | 'train', back: k.top(0, 1) + 0.05,
    shout() { joy = 1; spin = 1; }, grow() { api.planted = true; joy = 1; }, catchPlayer(to: Foot) { if (caught) return; api.mode = 'catch'; caught = { a: ctx.player.position.clone(), t: 0, dur: 5.5, to }; ctx.player.frozen = true; },
    /** out: which way is open air from where the player stands. */
    update(dt: number, t: number, eye: Vector3, out: Vector3, onCaught: () => void) {
      grown = damp(grown, api.planted ? 1 : 0, 0.5, dt); sap.visible = grown > 0.02; sap.scale.setScalar(Math.max(0.01, grown)); joy = damp(joy, 0, 0.3, dt); spin = damp(spin, 0, 0.55, dt); h.U.uSing.value = joy; h.U.uBloom.value = 0.35 + (api.planted ? 0.3 : 0); let speed = vel.length(), direct = false;
      if (api.mode === 'catch' && caught) { const c = caught; c.t = Math.min(1, c.t + dt / c.dur); const e = smooth(0, 1, c.t), to = c.to(), low1 = Math.min(c.a.y, to.y) - 16, p = V(0, 0, 0).copy(c.a).lerp(to, e); p.y = (1 - e) ** 3 * c.a.y + 3 * (1 - e) ** 2 * e * low1 + 3 * (1 - e) * e * e * (to.y + 22) + e ** 3 * to.y; const d = p.clone().sub(ctx.player.position); ctx.player.position.copy(p); ctx.player.velocity.set(0, 0, 0); if (d.lengthSq() > 1e-5) face.lerp(d.normalize(), 1 - Math.exp(-3 * dt)).normalize(); const under = smooth(0, 0.12, c.t), off = smooth(0.95, 1, c.t); pos.lerp(p.clone().add(V(0, -api.back - off * 4, 0)), under > 0.98 ? 1 : 1 - Math.exp(-14 * dt * under - 0.02)); direct = true; speed = 22; if (c.t >= 1) { caught = null; api.mode = 'follow'; ctx.player.frozen = false; ctx.player.position.y += 0.15; vel.set(0, 0, 0); onCaught(); } }
      else if (api.mode === 'ride') { const f = ctx.player.forward(); pos.copy(ctx.player.position).add(V(0, -api.back - 0.05, 0)); face.lerp(f.setY(f.y * 0.7).normalize(), 1 - Math.exp(-4 * dt)).normalize(); direct = true; speed = ctx.player.velocity.length(); }
      else {
        if (api.mode === 'train') { // Keep station at the window the player is looking from.
          if (railS < 0) { let b = 1e9; for (let s = 0; s < all; s += 12) { const d = rp(s).distanceTo(eye); if (d < b) { b = d; railS = s; } } } let b = 1e9, bs = railS; for (let s = railS - 14; s <= railS + 40; s += 2) { const d = rp(clamp(s, 0, all)).distanceTo(eye); if (d < b) { b = d; bs = clamp(s, 0, all); } } railS = b > 60 ? -1 : bs; const T = rt(bs), R = V(-T.z, 0, T.x).normalize(), look = V(0, 0, -1).applyQuaternion(ctx.camera.quaternion).dot(R); if (Math.abs(look) > 0.35) sideK = damp(sideK, Math.sign(look), 0.7, dt); const near2 = smooth(all, all - 1, all - bs); void near2; want.copy(rp(bs)).addScaledVector(R, sideK * 14).addScaledVector(T, 9 + 5 * Math.sin(t * 0.31)).add(V(0, 4 + 2.4 * Math.sin(t * 0.7) + (1 - Math.abs(sideK)) * 16, 0)); pos.lerp(want, 1 - Math.exp(-2.6 * dt)); if (pos.distanceTo(want) > 160) pos.copy(want).addScaledVector(T, -60); face.lerp(T, 1 - Math.exp(-3 * dt)).normalize(); direct = true; speed = 16; }
        else { railS = -1; const a = t * 0.21, near3 = api.planted ? 19 : 25; want.copy(eye).addScaledVector(out, near3 + 4 * Math.sin(a * 1.7)).add(V(-out.z, 0, out.x).multiplyScalar(9 * Math.sin(a))).add(V(0, (api.planted ? 5 : 7) + 1.6 * Math.sin(t * 0.5), 0)); const d = want.clone().sub(pos), L = d.length(); if (L > 700) { pos.copy(want).add(V(0, -60, -120)); } d.multiplyScalar(Math.min(1, 26 / Math.max(L, 1)) * 0.55); vel.lerp(d, 1 - Math.exp(-0.9 * dt)); pos.addScaledVector(vel, dt); speed = vel.length(); const lookAt = speed > 2.2 ? vel.clone().normalize() : eye.clone().add(V(0, 1, 0)).sub(pos).normalize(); lookAt.y = clamp(lookAt.y, -0.5, 0.5); face.lerp(lookAt.normalize(), 1 - Math.exp(-1.5 * dt)).normalize(); }
      }
      void direct; m.lookAt(face, V(0, 0, 0), UP); tq.setFromRotationMatrix(m); q0.slerp(tq, 1 - Math.exp(-6 * dt)); G.position.copy(pos); G.quaternion.copy(q0); if (spin > 0.02 && api.mode === 'follow') G.rotateZ((1 - spin) * 12.566 * smooth(0, 0.3, spin)); beat += dt * (1.2 + clamp(speed / 20) * 3); const amp = 0.34 + 0.2 * clamp(speed / 20) + joy * 0.2; fins.forEach((f, i) => { f.rotation.z = (i ? 1 : -1) * (0.08 + amp * Math.sin(beat)); }); h.U.uFlex.value = 0;
    },
  }; return api;
}
