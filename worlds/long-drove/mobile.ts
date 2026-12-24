/** The carved herd over the hearth: each small beast hangs where its great one is swimming now. */
import { Group, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { matte, type WorldContext } from '../../src/core';
import type { Beast, Kit } from './beast';
import { Geo, V } from './geo';
import { Kine } from './kine';
export function mobile(ctx: WorldContext, kit: Kit, at: Vector3, beasts: Beast[]) {
  const G = new Group(); G.position.copy(at); ctx.add(G); const k = new Kine({ id: 'toy', len: 1.5, wide: 0.8, high: 0.13, deep: 0.3, seed: 1, relief: 0, hide: '#fff', belly: '#fff', moss: '#fff', moss2: '#fff', path: '#fff', song: '#fff' }), g = new Geo(); g.sheet(14, 24, (u, v, o) => { const z = 0.75 * (1 - 2 * v) * 0.99, w = k.halfWidth(z), x = Math.sin((u - 0.5) * Math.PI) * w * 0.999; o.set(x, k.top(x, z, false), z); }, '#e9dcc2'); g.sheet(14, 24, (u, v, o) => { const z = 0.75 * (1 - 2 * v) * 0.99, w = k.halfWidth(z), x = Math.sin((u - 0.5) * Math.PI) * w * 0.999; o.set(x, k.under(x, z), z); }, '#c9b596', true);
  for (const s of [-1, 1]) for (const [z, L] of [[0.22, 0.7], [-0.1, 0.45]]) g.sheet(5, 3, (u, v, o) => o.set(s * (0.25 + u * L), 0.02 - u * 0.06, z + (0.5 - v) * 0.24 * (1 - u * 0.7) - u * u * 0.16), '#dccaa8', s > 0, true); g.lit = 0; const geo = ctx.stream.share(g.build()), tint: Record<string, string> = { bower: '#ffb59c', tarn: '#8fe0d8', hush: '#6fa8d8', vane: '#ff8a78' }; void kit;
  const toys = beasts.map((b) => { const m = matte(tint[b.s.id]) as MeshLambertMaterial; m.emissive.set(tint[b.s.id]); m.emissiveIntensity = 0; const x = new Mesh(geo, m); x.scale.setScalar(0.62); G.add(x); const line = new Mesh(ctx.stream.share(new Geo().limb([0, 0, 0], [0, 1.6, 0], 0.008, 0.008, '#4b3a36', 3).build()), kit.leaf); G.add(line); return { b, x, m, line }; }); const o = new Mesh(geo, matte('#e4d5b4')); o.scale.setScalar(1.15); G.add(o);
  return { update(t: number, sung: string[]) { G.rotation.y = Math.sin(t * 0.13) * 0.12; for (const q of toys) { const p = q.b.group.position; q.x.position.copy(V(p.x, p.y * 1.4, p.z).multiplyScalar(1 / 210)).clampLength(0.9, 2.6); q.x.position.y = Math.max(-1.1, q.x.position.y); q.x.rotation.y = q.b.yaw; q.line.position.copy(q.x.position); q.m.emissiveIntensity = sung.includes(q.b.s.id) ? 0.9 : 0; } } };
}
