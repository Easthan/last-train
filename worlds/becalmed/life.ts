/** Everything that still lives here: glassfish, lantern crabs, the Harbourmaster, the Old Light, and the gulls. */
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { merge, paint, rng, smooth } from '../../src/core';
import { RAFT, WICK } from './layout';
import { buildCrabs } from './life-crabs';
import { buildFish } from './life-fish';
import { buildHarbourmaster } from './life-harbour';
import { buildWhale } from './life-whale';
import type { Kit, Part } from './parts';

export interface LifePart extends Part { /** Middle of the Old Light, now. */ whale: Vector3; /** 0 swimming its round, 0..1 through a breach. */ readonly breach: number; /** Call it up at a place. */ callWhale(at: Vector3): void; /** Middle of the Harbourmaster, now. */ harbour: Vector3; /** Gulls that have come unstuck. */ readonly gullsFree: number }

/** A gull with its wings out, about 1.5 m across, bill at -Z. Glass: g is how thin, r how frosted. */
function gull(): BufferGeometry {
  const P: number[] = [], I: number[] = [], prof = [[-0.36, 0.008], [-0.28, 0.035], [-0.2, 0.06], [-0.05, 0.085], [0.12, 0.065], [0.27, 0.03]], R = 7;
  for (const [z, r] of prof) for (let j = 0; j < R; j++) { const a = (j / R) * 6.283; P.push(Math.sin(a) * r, Math.cos(a) * r * 0.9 + (z < -0.15 ? 0.02 : 0), z); } for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + ((j + 1) % R); I.push(a, b, a + R, b, b + R, a + R); }
  for (const s of [-1, 1]) { const n = P.length / 3, L = 8; for (let i = 0; i <= L; i++) { const t = i / L, x = s * (0.05 + 0.75 * t), y = 0.03 + 0.17 * Math.sin(Math.min(1, t * 1.7) * 1.57) - 0.13 * t * t, c = 0.13 * Math.pow(1 - t, 0.55) + 0.012, z = -0.07 - 0.09 * Math.sin(t * 2.7) + 0.2 * t * t; P.push(x, y, z - c * 0.45, x, y + 0.022 * (1 - t), z, x, y - 0.006, z + c); } for (let i = 0; i < L; i++) for (let j = 0; j < 2; j++) { const a = n + i * 3 + j, b = a + 3; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  const t = P.length / 3; P.push(0, 0.02, 0.22, -0.1, 0.025, 0.42, 0, 0.03, 0.46, 0.1, 0.025, 0.42); I.push(t, t + 1, t + 2, t, t + 2, t + 3); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
  return merge([paint(g, (p, _n, o) => { const w = Math.abs(p.x); o.setRGB(0.52 + 0.4 * smooth(0.1, 0.02, w) + 0.3 * smooth(0.6, 0.8, w), 0.7 + 0.3 * smooth(0.05, 0.5, w), 0); })]);
}
function buildGulls(k: Kit) {
  const { ctx, state: st } = k, r = rng('gulls'), geo = ctx.stream.share(gull()), Y = new Vector3(0, 1, 0), M = new Matrix4(), q = new Quaternion(), q2 = new Quaternion(), S = new Vector3(), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
  interface Gull { p: Vector3; from: Vector3; yaw: number; bank: number; pitch: number; s: number; free: number; ring: number; w: number; a: number; hub: Vector3; h: number; order: number }
  const flock = (hub: Vector3, n: number, reach: number, y0: number, y1: number) => { const list: Gull[] = [], lean = r() * 6.28; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = reach * (0.35 + 0.65 * r()), p = new Vector3(hub.x + Math.cos(a) * d, r.range(y0, y1), hub.z + Math.sin(a) * d * 1.1); list.push({ p, from: p.clone(), yaw: lean + r.range(-0.8, 0.8), bank: r.range(-0.75, 0.75), pitch: r.range(-0.35, 0.3), s: r.range(1.5, 2.6), free: 0, ring: r.range(14, 30), w: r.range(0.24, 0.36) * r.sign(), a: r() * 6.28, hub, h: r.range(y0 + 4, y1 + 12), order: i }); } const m = new InstancedMesh(geo, k.mats.stand, n); m.castShadow = ctx.quality === 'high'; ctx.add(m); return { m, list, hub }; };
  const flocks = [flock(RAFT, ctx.quality === 'high' ? 18 : 10, 36, 15, 34), flock(WICK, ctx.quality === 'high' ? 14 : 8, 30, 34, 74)];
  const write = (f: (typeof flocks)[0], i: number) => { const g = f.list[i]; q.setFromAxisAngle(Y, g.yaw).multiply(q2.setFromAxisAngle(X, g.pitch)).multiply(q2.setFromAxisAngle(Z, g.bank)); f.m.setMatrixAt(i, M.compose(g.p, q, S.setScalar(g.s))); f.m.instanceMatrix.needsUpdate = true; };
  for (const f of flocks) { f.list.forEach((_, i) => write(f, i)); f.m.computeBoundingSphere(); f.m.boundingSphere!.radius += 50; }
  let loose = 0, wait = 4;
  return { get free() { return loose; }, update(dt: number, t: number) {
    const want = st.star > 0.5 ? 32 : st.freed >= 4 ? 18 : st.freed >= 3 ? 11 : st.freed >= 2 ? 6 : 0; wait -= dt; if (loose < want && wait < 0) { wait = 1.6 + 3 * r(); const f = flocks[loose % 2], g = f.list.find((x) => !x.free); if (g) g.free = 0.001; loose++; }
    for (const f of flocks) { const near = f.hub.distanceToSquared(ctx.camera.position) < 420 * 420; f.m.visible = near; f.list.forEach((g, i) => { if (!g.free) return; g.free = Math.min(1, g.free + dt / 7); g.a += g.w * dt; if (!near) return; const e = g.free * g.free * (3 - 2 * g.free), x = g.hub.x + Math.cos(g.a) * g.ring, z = g.hub.z + Math.sin(g.a) * g.ring, y = g.h + 3 * Math.sin(t * 0.31 + g.order * 2); g.p.set(g.from.x + (x - g.from.x) * e, g.from.y + (y - g.from.y) * e, g.from.z + (z - g.from.z) * e); const d = Math.sign(g.w), goal = Math.atan2(Math.sin(g.a) * d, -Math.cos(g.a) * d); let turn = goal - g.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); g.yaw += turn * Math.min(1, dt * 2 * e); g.bank += (d * 0.42 + 0.1 * Math.sin(t * 0.9 + g.order) - g.bank) * Math.min(1, dt); g.pitch += (0.08 * Math.cos(t * 0.31 + g.order * 2) - g.pitch) * Math.min(1, dt); write(f, i); }); }
  } };
}

export async function buildLife(k: Kit): Promise<LifePart> {
  const { ctx } = k, gulls = buildGulls(k); await ctx.breathe(); const whale = buildWhale(k); await ctx.breathe(); const master = buildHarbourmaster(k); await ctx.breathe(); const fish = await buildFish(k); await ctx.breathe(); const crabs = await buildCrabs(k);
  return {
    whale: whale.whale, get breach() { return whale.breach; }, callWhale: (at) => whale.rise(at), harbour: master.group.position, get gullsFree() { return gulls.free; },
    spots: { harbourmaster: master.start },
    update(dt, t) { fish.update(dt, t); crabs.update(dt, t); master.update(dt, t); whale.update(dt, t); gulls.update(dt, t); },
  };
}
