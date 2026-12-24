/** The Shout: a whole town's voice, thrown at the sky once and frozen as it left. Nine arches and the spine that joins them. */
import { BufferAttribute, BufferGeometry, Color, Mesh, TorusGeometry, Vector3 } from 'three';
import { at, merge, paint, rng, smooth, type WorldContext } from '../../src/core';
import { ARCHES, g, height } from './layout';
import { iceMat } from './ice';
import { ribbon } from './parts';
import type { Voices } from './voices';

const crown = (r: number) => r * 1.13 + 1.3, rAt = (z: number) => 19 * Math.pow(132 / 19, (z - 206) / 360);
export const TOP = new Vector3(0, crown(132), 566);
/** One arch: smooth inside, a waveform outside, thin at the edges like a blade. */
function arch(r: number, k: number, seg: number): BufferGeometry {
  const rnd = rng(k + 90), n = seg, amp = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return (0.25 + 0.75 * Math.pow(Math.abs(Math.sin(u * Math.PI * (5 + k * 1.5) + k)), 2)) * (0.35 + 0.65 * rnd()); }), P: number[] = [], C: number[] = [], I: number[] = [], w = 2.6 + r * 0.085, a0 = -0.16, a1 = Math.PI + 0.16, deep = new Color('#2a5c96'), mid = new Color('#5fb4c8'), tip = new Color('#e4f1f4'), c = new Color();
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, top = smooth(0.0, 0.3, Math.abs(a - Math.PI / 2)), spike = r * 0.13 + (i % 2 ? r * 0.3 * amp[i] * top : 0) - r * 0.05 * top, lean = Math.sin(a * 2) * r * 0.05, cx = Math.cos(a), sy = Math.sin(a);
    const ring: [number, number, Color][] = [[r, 0, deep], [r * 1.03, -w, mid], [r + r * 0.07, -w * 0.75, mid], [r + spike, 0, tip], [r + r * 0.07, w * 0.75, mid], [r * 1.03, w, mid]]; for (const [rr, z, col] of ring) { P.push(cx * rr, sy * rr, z + lean); c.copy(col).lerp(tip, 0.25 * amp[i]); C.push(c.r, c.g, c.b); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = i * 6 + j, b = i * 6 + ((j + 1) % 6); I.push(a, b, b + 6, a, b + 6, a + 6); }
  const f = new BufferGeometry(); f.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); f.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); f.setIndex(I); f.computeVertexNormals(); return f;
}
export function buildShout(ctx: WorldContext, voices: Voices, onVerse: () => void) {
  const mat = ctx.track(iceMat({ inner: 0.42, rim: 1.2, seam: 0.9 })), hair = ctx.track(iceMat({ inner: 1.1, rim: 1, seam: 0 }));
  ARCHES.forEach(({ z, r }, k) => { const m = new Mesh(arch(r, k, 72 + k * 10), mat); m.position.z = z; m.castShadow = k < 5; m.receiveShadow = true; ctx.solid(m, { tag: 'glass' }); });
  // Overtones: hair-thin arcs between the arches.
  const fine: BufferGeometry[] = []; for (let k = 0; k < 8; k++) for (let i = 1; i <= 3; i++) { const z = 206 + 45 * (k + i / 4), r = rAt(z) * (1.02 + 0.03 * Math.sin(k * 5 + i * 2)), arc = Math.PI * (0.55 + 0.4 * Math.abs(Math.sin(k * 3.7 + i))); fine.push(paint(at(new TorusGeometry(r, 0.09 + r * 0.0022, 4, 44, arc).rotateZ((Math.PI - arc) / 2 + Math.sin(k + i * 4) * 0.3), 0, 0, z), i === 2 ? '#aef0ff' : '#5aa8e8')); } const fm = new Mesh(merge(fine), hair); ctx.add(fm);
  // The spine. It begins as a causeway from the town and runs over every arch to the crown of the last.
  const g0 = g(-60, 158), line = [new Vector3(...g0).setY(g0[1] - 0.3), new Vector3(-48, 8, 168), new Vector3(-32, 14, 177), new Vector3(-16, 19.2, 184), new Vector3(-4, 22, 192), new Vector3(0, 23, 202)]; for (let z = 212; z <= 560; z += 22) line.push(new Vector3(0, crown(rAt(z)) + 0.1, z)); line.push(TOP.clone());
  const spine = ribbon(line, { width: (u) => 3.6 + 1.2 * u, thick: 1.5, crown: 0.5, ripple: 0.35, every: 1.5, color: (p, n, o) => o.set(n.y > 0.7 ? '#9fd6ee' : '#2f7fc4').multiplyScalar(0.85 + 0.25 * Math.abs(Math.sin(p.z * 2))) }); const sm = new Mesh(spine, mat); sm.castShadow = sm.receiveShadow = true; ctx.solid(sm, { tag: 'glass' });
  { const pts: BufferGeometry[] = [], n = 26; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, h = 1.6 + 5 * Math.pow(Math.abs(Math.sin(a * 3.5 + 0.4)), 2); if (Math.sin(a) < -0.72) continue; const s = at(new TorusGeometry(h, 0.32, 5, 7, 1.15), Math.cos(a) * 8.4, 0, Math.sin(a) * 8.4, -a); pts.push(paint(s, i % 2 ? '#bdf0ff' : '#5cb6e6')); } const disc = ribbon([new Vector3(0, 0, -9), new Vector3(0, 0, 9)], { width: 13.5, thick: 1.6, color: '#8fd0ee', every: 3 }); const m = new Mesh(merge([disc, ...pts]), mat); m.position.copy(TOP); m.position.z += 8; ctx.solid(m, { tag: 'glass' }); }
  voices.verse('shout', TOP.clone().add(new Vector3(0, 5.2, 11)), '#43f0d0', 'The second verse, from a hundred throats at once. The Shout remembers what it was for.', onVerse);
  // What was being said just before.
  ([['s1', -34, 172, 'call', '“On my count!”'], ['s2', 22, 176, 'child', '“Louder than the bells?” “Louder than everything.”'], ['s3', -26, 262, 'whisper', '“It won’t work.” “Shout anyway.”'], ['s4', 42, 330, 'laugh', 'The kind of laugh that comes after shouting.'], ['s5', -88, 452, 'bird', 'The last bird of that year, leaving.']] as const).forEach(([id, x, z, s, t]) => voices.add(id, [x, height(x, z) + 1.8, z], s, t)); voices.add('s6', [0.8, crown(rAt(392)) + 1.9, 392], 'hello', 'Somebody climbed up here before you, and said hello to the valley.');
  return { mat, hair, flash(level: number, t: number) { mat.u.hI.value.x = 0.36 + 0.5 * level + 0.06 * Math.sin(t * 0.6); hair.u.hI.value.x = 0.7 + level * 2.2; } };
}
